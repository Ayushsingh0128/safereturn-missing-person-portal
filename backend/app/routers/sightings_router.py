import io
import os
import tempfile
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from ..ai_engine import (
    cosine_similarity,
    detect_from_bytes,
    extract_unique_faces_from_video,
    similarity_to_confidence,
)
from ..auth import get_current_user
from ..mongo_db import get_db, new_id, save_image_to_gridfs, utc_now
from .cases_router import _resolve_coords

router = APIRouter(prefix="/api/sightings", tags=["Public Sightings"])

MATCH_SIMILARITY_THRESHOLD = 0.52


def _match_sighting_against_open_cases(db, sighting: dict, sighting_emb: list) -> list:
    open_cases = list(db.missing_cases.find({"status": {"$in": ["OPEN", "MATCH_PENDING"]}}, {"_id": 0}))
    created_matches = []
    for case in open_cases:
        sim = cosine_similarity(sighting_emb, case["face_embedding"])
        if sim >= MATCH_SIMILARITY_THRESHOLD:
            conf = similarity_to_confidence(sim)
            db.match_candidates.insert_one(
                {
                    "id": new_id(),
                    "case_id": case["id"],
                    "sighting_id": sighting["id"],
                    "similarity_score": round(sim, 4),
                    "confidence_percent": conf,
                    "status": "PENDING",
                    "reviewed_by": None,
                    "review_notes": None,
                    "created_at": utc_now(),
                    "reviewed_at": None,
                }
            )
            db.public_sightings.update_one({"id": sighting["id"]}, {"$set": {"status": "CANDIDATE"}})
            if case["status"] == "OPEN":
                db.missing_cases.update_one({"id": case["id"]}, {"$set": {"status": "MATCH_PENDING"}})
            db.case_timeline.insert_one(
                {
                    "id": new_id(),
                    "case_id": case["id"],
                    "event_type": "SIGHTING_MATCHED",
                    "title": "Potential Sighting Match Flagged",
                    "description": f"Sighting reported at {sighting['location']} ({sighting['city']}) matched with {conf}% confidence.",
                    "actor": "SafeReturn Matcher",
                    "created_at": utc_now(),
                }
            )
            created_matches.append(
                {
                    "case_id": case["id"],
                    "case_number": case["case_number"],
                    "person_name": case["person_name"],
                    "confidence_percent": conf,
                }
            )
    return created_matches


@router.get("")
def list_sightings(current_user: dict = Depends(get_current_user)):
    db = get_db()
    sightings = list(db.public_sightings.find({}, {"_id": 0}).sort("created_at", -1))
    return [
        {
            "id": s["id"],
            "reporter_name": "Anonymous" if s.get("is_anonymous") else s["reporter_name"],
            "reporter_phone": None if s.get("is_anonymous") else s.get("reporter_phone"),
            "location": s["location"],
            "city": s["city"],
            "latitude": s.get("latitude"),
            "longitude": s.get("longitude"),
            "notes": s.get("notes"),
            "source_type": s["source_type"],
            "photo_url": f"/uploads/{os.path.basename(s['photo_path'])}",
            "status": s["status"],
            "created_at": s["created_at"],
        }
        for s in sightings
    ]


@router.post("/{sighting_id}/dismiss")
def dismiss_sighting(sighting_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    sighting = db.public_sightings.find_one({"id": sighting_id})
    if not sighting:
        raise HTTPException(status_code=404, detail="Sighting not found")
    db.public_sightings.update_one({"id": sighting_id}, {"$set": {"status": "DISMISSED"}})
    return {"ok": True, "status": "DISMISSED"}


@router.post("/submit-image")
async def submit_image_sighting(
    location: str = Form(...),
    city: str = Form("New Delhi"),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    reporter_name: str = Form("Anonymous"),
    reporter_phone: Optional[str] = Form(None),
    reporter_email: Optional[str] = Form(None),
    is_anonymous: bool = Form(False),
    notes: Optional[str] = Form(None),
    photo: UploadFile = File(...),
):
    image_bytes = await photo.read()
    faces = detect_from_bytes(image_bytes)
    if not faces:
        raise HTTPException(
            status_code=400,
            detail="No face detected in the uploaded image. Please upload a clearer photo.",
        )

    db = get_db()
    lat, lon = _resolve_coords(city, latitude, longitude)
    created_sightings = []
    all_matches = []

    for face in faces:
        filename = f"sighting_{uuid.uuid4().hex}.jpg"
        save_image_to_gridfs(image_bytes, filename, photo.content_type or "image/jpeg")

        sighting_id = new_id()
        doc = {
            "id": sighting_id,
            "reporter_name": "Anonymous" if is_anonymous else reporter_name.strip(),
            "reporter_phone": None if is_anonymous else (reporter_phone.strip() if reporter_phone else None),
            "reporter_email": None if is_anonymous else (reporter_email.strip() if reporter_email else None),
            "is_anonymous": is_anonymous,
            "location": location.strip(),
            "city": city.strip(),
            "latitude": lat,
            "longitude": lon,
            "notes": notes,
            "source_type": "IMAGE",
            "photo_path": filename,
            "face_embedding": face["embedding"],
            "status": "UNMATCHED",
            "created_at": utc_now(),
        }
        db.public_sightings.insert_one(doc)
        matches = _match_sighting_against_open_cases(db, doc, face["embedding"])
        all_matches.extend(matches)
        created_sightings.append(sighting_id)

    return {
        "ok": True,
        "faces_processed": len(created_sightings),
        "potential_matches_flagged": len(all_matches),
        "message": "Sighting submitted and scanned against active missing person cases.",
    }


@router.post("/submit-video")
async def submit_video_sighting(
    location: str = Form(...),
    city: str = Form("New Delhi"),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    reporter_name: str = Form("Anonymous"),
    reporter_phone: Optional[str] = Form(None),
    reporter_email: Optional[str] = Form(None),
    is_anonymous: bool = Form(False),
    notes: Optional[str] = Form(None),
    video: UploadFile = File(...),
):
    suffix = "." + (video.filename.rsplit(".", 1)[-1] if "." in video.filename else "mp4")
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await video.read())
        tmp_path = tmp.name

    try:
        unique_faces = extract_unique_faces_from_video(tmp_path)
    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)

    if not unique_faces:
        raise HTTPException(
            status_code=400,
            detail="No clear faces could be extracted from the uploaded video.",
        )

    db = get_db()
    lat, lon = _resolve_coords(city, latitude, longitude)
    all_matches = []

    for face in unique_faces:
        filename = f"sighting_vid_{uuid.uuid4().hex}.jpg"
        buf = io.BytesIO()
        face["crop_pil"].save(buf, format="JPEG", quality=90)
        save_image_to_gridfs(buf.getvalue(), filename, "image/jpeg")

        sighting_id = new_id()
        doc = {
            "id": sighting_id,
            "reporter_name": "Anonymous" if is_anonymous else reporter_name.strip(),
            "reporter_phone": None if is_anonymous else (reporter_phone.strip() if reporter_phone else None),
            "reporter_email": None if is_anonymous else (reporter_email.strip() if reporter_email else None),
            "is_anonymous": is_anonymous,
            "location": location.strip(),
            "city": city.strip(),
            "latitude": lat,
            "longitude": lon,
            "notes": notes,
            "source_type": "VIDEO",
            "photo_path": filename,
            "face_embedding": face["embedding"],
            "status": "UNMATCHED",
            "created_at": utc_now(),
        }
        db.public_sightings.insert_one(doc)
        matches = _match_sighting_against_open_cases(db, doc, face["embedding"])
        all_matches.extend(matches)

    return {
        "ok": True,
        "faces_processed": len(unique_faces),
        "potential_matches_flagged": len(all_matches),
        "message": f"Extracted {len(unique_faces)} unique face(s) from video and scanned against active cases.",
    }
