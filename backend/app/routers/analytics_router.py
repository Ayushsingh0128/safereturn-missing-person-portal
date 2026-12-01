import os
from collections import defaultdict
from fastapi import APIRouter, Depends

from ..auth import get_current_user
from ..mongo_db import get_db

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Geospatial"])


@router.get("/overview")
def get_analytics_overview(current_user: dict = Depends(get_current_user)):
    db = get_db()
    cases = list(db.missing_cases.find({}, {"_id": 0, "face_embedding": 0}))
    sightings = list(db.public_sightings.find({}, {"_id": 0, "face_embedding": 0}))
    candidates = list(db.match_candidates.find({}, {"_id": 0}))

    total_cases = len(cases)
    open_cases = sum(1 for c in cases if c["status"] == "OPEN")
    pending_cases = sum(1 for c in cases if c["status"] == "MATCH_PENDING")
    found_cases = sum(1 for c in cases if c["status"] == "FOUND")
    pending_verifications = sum(1 for m in candidates if m["status"] == "PENDING")

    city_stats = defaultdict(lambda: {"city": "", "open": 0, "found": 0, "pending": 0, "total": 0})
    for c in cases:
        entry = city_stats[c["city"]]
        entry["city"] = c["city"]
        entry["total"] += 1
        if c["status"] == "FOUND":
            entry["found"] += 1
        elif c["status"] == "MATCH_PENDING":
            entry["pending"] += 1
        else:
            entry["open"] += 1

    map_markers = []
    for c in cases:
        if c.get("latitude") is not None and c.get("longitude") is not None:
            map_markers.append(
                {
                    "id": c["id"],
                    "type": "CASE",
                    "title": f"{c['person_name']} ({c['case_number']})",
                    "subtitle": f"{c['last_seen_location']}, {c['city']}",
                    "status": c["status"],
                    "lat": c["latitude"],
                    "lng": c["longitude"],
                    "photo_url": f"/uploads/{os.path.basename(c['photo_path'])}",
                }
            )
    for s in sightings:
        if s.get("latitude") is not None and s.get("longitude") is not None:
            map_markers.append(
                {
                    "id": s["id"],
                    "type": "SIGHTING",
                    "title": f"Public Sighting ({s['source_type']})",
                    "subtitle": f"{s['location']}, {s['city']}",
                    "status": s["status"],
                    "lat": s["latitude"],
                    "lng": s["longitude"],
                    "photo_url": f"/uploads/{os.path.basename(s['photo_path'])}",
                }
            )

    confidence_buckets = [
        {"range": "45-60%", "count": sum(1 for m in candidates if 45 <= m["confidence_percent"] < 60)},
        {"range": "60-75%", "count": sum(1 for m in candidates if 60 <= m["confidence_percent"] < 75)},
        {"range": "75-90%", "count": sum(1 for m in candidates if 75 <= m["confidence_percent"] < 90)},
        {"range": "90-100%", "count": sum(1 for m in candidates if m["confidence_percent"] >= 90)},
    ]

    return {
        "kpis": {
            "total_cases": total_cases,
            "open_cases": open_cases,
            "match_pending_cases": pending_cases,
            "found_cases": found_cases,
            "total_sightings": len(sightings),
            "pending_verifications": pending_verifications,
            "resolution_rate": round((found_cases / total_cases) * 100, 1) if total_cases else 0.0,
        },
        "city_breakdown": sorted(city_stats.values(), key=lambda x: x["total"], reverse=True),
        "confidence_distribution": confidence_buckets,
        "map_markers": map_markers,
    }
