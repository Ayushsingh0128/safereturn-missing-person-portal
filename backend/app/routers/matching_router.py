import os
import time
from typing import Optional

import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel

from ..ai_engine import cosine_similarity, detect_from_bytes, similarity_to_confidence
from ..auth import get_current_user
from ..emailer import send_match_notification
from ..mongo_db import get_db, new_id, utc_now

router = APIRouter(prefix="/api/matching", tags=["AI Matching & Live Scan"])


@router.get("/candidates")
def list_match_candidates(
    status: Optional[str] = "PENDING",
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    query = {} if (not status or status == "ALL") else {"status": status}
    candidates = list(db.match_candidates.find(query, {"_id": 0}).sort("confidence_percent", -1))

    results = []
    for cand in candidates:
        case = db.missing_cases.find_one({"id": cand["case_id"]}, {"_id": 0})
        sighting = db.public_sightings.find_one({"id": cand["sighting_id"]}, {"_id": 0})
        if not case or not sighting:
            continue
        results.append(
            {
                "id": cand["id"],
                "similarity_score": cand["similarity_score"],
                "confidence_percent": cand["confidence_percent"],
                "status": cand["status"],
                "reviewed_by": cand.get("reviewed_by"),
                "review_notes": cand.get("review_notes"),
                "created_at": cand["created_at"],
                "case": {
                    "id": case["id"],
                    "case_number": case["case_number"],
                    "person_name": case["person_name"],
                    "age": case["age"],
                    "gender": case["gender"],
                    "city": case["city"],
                    "last_seen_location": case["last_seen_location"],
                    "last_seen_date": case["last_seen_date"],
                    "photo_url": f"/uploads/{os.path.basename(case['photo_path'])}",
                    "status": case["status"],
                    "complainant_phone": case["complainant_phone"],
                },
                "sighting": {
                    "id": sighting["id"],
                    "location": sighting["location"],
                    "city": sighting["city"],
                    "source_type": sighting["source_type"],
                    "reporter_name": "Anonymous" if sighting.get("is_anonymous") else sighting["reporter_name"],
                    "reporter_phone": None if sighting.get("is_anonymous") else sighting.get("reporter_phone"),
                    "notes": sighting.get("notes"),
                    "photo_url": f"/uploads/{os.path.basename(sighting['photo_path'])}",
                    "created_at": sighting["created_at"],
                },
            }
        )
    return results


@router.post("/run-scan")
def run_full_scan(
    threshold: float = Query(0.52, ge=0.30, le=0.95),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    open_cases = list(db.missing_cases.find({"status": {"$in": ["OPEN", "MATCH_PENDING"]}}, {"_id": 0}))
    sightings = list(db.public_sightings.find({"status": {"$in": ["UNMATCHED", "CANDIDATE"]}}, {"_id": 0}))

    new_candidates = 0
    for sighting in sightings:
        s_emb = sighting["face_embedding"]
        for case in open_cases:
            if db.match_candidates.find_one({"case_id": case["id"], "sighting_id": sighting["id"]}):
                continue

            sim = cosine_similarity(s_emb, case["face_embedding"])
            if sim >= threshold:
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
                        "title": "Batch Scan Match",
                        "description": f"Sighting at {sighting['location']} matched with {conf}% confidence.",
                        "actor": current_user["username"],
                        "created_at": utc_now(),
                    }
                )
                new_candidates += 1

    return {"ok": True, "new_candidates": new_candidates}


class VerifyMatchRequest(BaseModel):
    decision: str
    notes: Optional[str] = None


@router.post("/candidates/{candidate_id}/verify")
def verify_match(
    candidate_id: str,
    payload: VerifyMatchRequest,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    cand = db.match_candidates.find_one({"id": candidate_id})
    if not cand:
        raise HTTPException(status_code=404, detail="Match candidate not found")
    if payload.decision not in ("CONFIRMED", "REJECTED"):
        raise HTTPException(status_code=400, detail="Decision must be CONFIRMED or REJECTED")

    now = utc_now()
    db.match_candidates.update_one(
        {"id": candidate_id},
        {
            "$set": {
                "status": payload.decision,
                "reviewed_by": current_user["username"],
                "review_notes": payload.notes,
                "reviewed_at": now,
            }
        },
    )

    case = db.missing_cases.find_one({"id": cand["case_id"]})
    sighting = db.public_sightings.find_one({"id": cand["sighting_id"]})

    if payload.decision == "CONFIRMED":
        if case:
            db.missing_cases.update_one(
                {"id": case["id"]},
                {"$set": {"status": "FOUND", "updated_at": now}},
            )
            _, email_note = send_match_notification(
                case.get("complainant_email"),
                case["person_name"],
                case["case_number"],
                sighting["location"] if sighting else "Reported Location",
                cand["confidence_percent"],
            )
            db.case_timeline.insert_one(
                {
                    "id": new_id(),
                    "case_id": case["id"],
                    "event_type": "MATCH_CONFIRMED",
                    "title": "Match Confirmed — Person Found",
                    "description": (
                        f"Officer {current_user['username']} verified {cand['confidence_percent']}% match. "
                        f"{email_note}. {payload.notes or ''}"
                    ).strip(),
                    "actor": current_user["username"],
                    "created_at": now,
                }
            )
        if sighting:
            db.public_sightings.update_one({"id": sighting["id"]}, {"$set": {"status": "CONFIRMED"}})
    else:
        if case:
            db.case_timeline.insert_one(
                {
                    "id": new_id(),
                    "case_id": case["id"],
                    "event_type": "MATCH_REJECTED",
                    "title": "Match Candidate Rejected",
                    "description": f"Officer {current_user['username']} rejected {cand['confidence_percent']}% candidate. {payload.notes or ''}".strip(),
                    "actor": current_user["username"],
                    "created_at": now,
                }
            )
        if sighting:
            db.public_sightings.update_one({"id": sighting["id"]}, {"$set": {"status": "DISMISSED"}})

    return {"ok": True, "status": payload.decision}


@router.post("/live-frame")
async def scan_live_frame(
    threshold: float = Query(0.52, ge=0.30, le=0.95),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    image_bytes = await file.read()
    faces = detect_from_bytes(image_bytes)
    if not faces:
        return {"faces": [], "matches": []}

    db = get_db()
    open_cases = list(db.missing_cases.find({"status": {"$in": ["OPEN", "MATCH_PENDING"]}}, {"_id": 0}))

    frame_results = []
    alerts = []

    for idx, face in enumerate(faces):
        best_match = None
        best_sim = -1.0
        for case in open_cases:
            sim = cosine_similarity(face["embedding"], case["face_embedding"])
            if sim > best_sim:
                best_sim = sim
                best_match = case

        conf = similarity_to_confidence(best_sim) if best_match else 0.0
        is_match = best_match is not None and best_sim >= threshold

        face_info = {
            "index": idx,
            "bbox": face["bbox"],
            "is_match": is_match,
            "confidence_percent": conf,
            "matched_case": {
                "id": best_match["id"],
                "case_number": best_match["case_number"],
                "person_name": best_match["person_name"],
                "city": best_match["city"],
                "photo_url": f"/uploads/{os.path.basename(best_match['photo_path'])}",
            }
            if is_match
            else None,
        }
        frame_results.append(face_info)
        if is_match:
            alerts.append(face_info)

    return {"faces": frame_results, "matches": alerts}


@router.post("/compare-two")
async def compare_two_faces(
    threshold: float = Query(0.52, ge=0.30, le=0.95),
    photo1: UploadFile = File(...),
    photo2: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    t0 = time.perf_counter()
    bytes1 = await photo1.read()
    bytes2 = await photo2.read()

    faces1 = detect_from_bytes(bytes1)
    faces2 = detect_from_bytes(bytes2)

    if not faces1:
        raise HTTPException(status_code=400, detail="No clear face detected in Photo A.")
    if not faces2:
        raise HTTPException(status_code=400, detail="No clear face detected in Photo B.")

    f1 = faces1[0]
    f2 = faces2[0]
    emb1 = np.asarray(f1["embedding"], dtype=np.float32)
    emb2 = np.asarray(f2["embedding"], dtype=np.float32)

    sim = cosine_similarity(f1["embedding"], f2["embedding"])
    l2_dist = float(np.linalg.norm(emb1 - emb2))
    conf = similarity_to_confidence(sim)
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)

    return {
        "is_match": sim >= threshold,
        "threshold": threshold,
        "cosine_similarity": round(sim, 4),
        "l2_distance": round(l2_dist, 4),
        "confidence_percent": conf,
        "inference_ms": elapsed_ms,
        "embedding_dim": len(f1["embedding"]),
        "detector": "MTCNN",
        "model": "InceptionResnetV1 (VGGFace2)",
        "photo1_face": {"bbox": f1["bbox"], "det_prob": f1["det_prob"], "total_faces": len(faces1)},
        "photo2_face": {"bbox": f2["bbox"], "det_prob": f2["det_prob"], "total_faces": len(faces2)},
    }
