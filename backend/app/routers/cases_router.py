import os
import random
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel

from ..ai_engine import detect_from_bytes
from ..auth import get_current_user
from ..mongo_db import get_db, new_id, save_image_to_gridfs, utc_now
from ..pdf_export import generate_case_pdf

router = APIRouter(prefix="/api/cases", tags=["Cases"])

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")

CITY_COORDS = {
    "New Delhi": (28.6139, 77.2090),
    "Delhi": (28.6139, 77.2090),
    "Mumbai": (19.0760, 72.8777),
    "Bengaluru": (12.9716, 77.5946),
    "Hyderabad": (17.3850, 78.4867),
    "Chennai": (13.0827, 80.2707),
    "Kolkata": (22.5726, 88.3639),
    "Pune": (18.5204, 73.8567),
    "Ahmedabad": (23.0225, 72.5714),
    "Jaipur": (26.9124, 75.7873),
    "Lucknow": (26.8467, 80.9462),
    "Noida": (28.5355, 77.3910),
    "Gurugram": (28.4595, 77.0266),
    "Chandigarh": (30.7333, 76.7794),
    "Haridwar": (29.9457, 78.1642),
    "Dehradun": (30.3165, 78.0322),
    "Patna": (25.5941, 85.1376),
    "Bhopal": (23.2599, 77.4126),
    "Indore": (22.7196, 75.8577),
}


def _resolve_coords(city: str, lat: Optional[float], lon: Optional[float]):
    if lat is not None and lon is not None:
        return lat, lon
    for k, v in CITY_COORDS.items():
        if k.lower() == city.strip().lower():
            return v
    return 20.5937, 78.9629


def _serialize_case(case: dict) -> dict:
    return {
        "id": case["id"],
        "case_number": case["case_number"],
        "person_name": case["person_name"],
        "age": case["age"],
        "gender": case["gender"],
        "height_cm": case.get("height_cm"),
        "clothing_description": case.get("clothing_description"),
        "identifying_marks": case.get("identifying_marks"),
        "last_seen_location": case["last_seen_location"],
        "city": case["city"],
        "latitude": case.get("latitude"),
        "longitude": case.get("longitude"),
        "last_seen_date": case["last_seen_date"],
        "complainant_name": case["complainant_name"],
        "complainant_phone": case["complainant_phone"],
        "complainant_email": case.get("complainant_email"),
        "photo_url": f"/uploads/{os.path.basename(case['photo_path'])}",
        "status": case["status"],
        "priority": case["priority"],
        "submitted_by": case["submitted_by"],
        "created_at": case["created_at"],
        "updated_at": case["updated_at"],
    }


@router.get("/public")
def list_public_cases(city: Optional[str] = None, q: Optional[str] = None):
    db = get_db()
    cases = list(db.missing_cases.find({"status": {"$in": ["OPEN", "MATCH_PENDING"]}}, {"_id": 0}))
    results = []
    for c in cases:
        if city and city.lower() != "all" and c["city"].lower() != city.lower():
            continue
        if q and q.lower() not in c["person_name"].lower() and q.lower() not in c["last_seen_location"].lower():
            continue
        results.append(
            {
                "id": c["id"],
                "case_number": c["case_number"],
                "person_name": c["person_name"],
                "age": c["age"],
                "gender": c["gender"],
                "clothing_description": c.get("clothing_description"),
                "identifying_marks": c.get("identifying_marks"),
                "last_seen_location": c["last_seen_location"],
                "city": c["city"],
                "latitude": c.get("latitude"),
                "longitude": c.get("longitude"),
                "last_seen_date": c["last_seen_date"],
                "photo_url": f"/uploads/{os.path.basename(c['photo_path'])}",
                "status": c["status"],
                "priority": c["priority"],
            }
        )
    return results


@router.post("/detect-face")
async def preview_detect_face(file: UploadFile = File(...)):
    image_bytes = await file.read()
    faces = detect_from_bytes(image_bytes)
    return {
        "face_count": len(faces),
        "faces": [
            {"index": i, "bbox": f["bbox"], "det_prob": f["det_prob"]}
            for i, f in enumerate(faces)
        ],
    }


@router.get("")
def list_cases(
    status: Optional[str] = None,
    city: Optional[str] = None,
    q: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    query = {}
    if current_user.get("role", "").lower() != "admin":
        query["submitted_by"] = current_user["username"]
    if status and status != "ALL":
        query["status"] = status

    cases = list(db.missing_cases.find(query, {"_id": 0}).sort("created_at", -1))
    filtered = []
    for c in cases:
        if city and city != "ALL" and c["city"].lower() != city.lower():
            continue
        if q:
            ql = q.lower()
            if (
                ql not in c["person_name"].lower()
                and ql not in c["case_number"].lower()
                and ql not in c["last_seen_location"].lower()
            ):
                continue
        filtered.append(_serialize_case(c))
    return filtered


@router.post("")
async def create_case(
    person_name: str = Form(...),
    age: int = Form(...),
    gender: str = Form("Other"),
    height_cm: Optional[int] = Form(None),
    clothing_description: Optional[str] = Form(None),
    identifying_marks: Optional[str] = Form(None),
    last_seen_location: str = Form(...),
    city: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    last_seen_date: str = Form(...),
    complainant_name: str = Form(...),
    complainant_phone: str = Form(...),
    complainant_email: Optional[str] = Form(None),
    priority: str = Form("HIGH"),
    face_index: int = Form(0),
    photo: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    image_bytes = await photo.read()
    faces = detect_from_bytes(image_bytes)
    if not faces:
        raise HTTPException(
            status_code=400,
            detail="No clear face detected in the uploaded photo. Please upload a front-facing image.",
        )
    if face_index < 0 or face_index >= len(faces):
        face_index = 0

    selected_face = faces[face_index]
    filename = f"case_{uuid.uuid4().hex}.jpg"
    save_image_to_gridfs(image_bytes, filename, photo.content_type or "image/jpeg")

    lat, lon = _resolve_coords(city, latitude, longitude)
    case_num = f"MP-{datetime.now().year}-{random.randint(1000, 9999)}"
    now = utc_now()
    case_id = new_id()

    doc = {
        "id": case_id,
        "case_number": case_num,
        "person_name": person_name.strip(),
        "age": age,
        "gender": gender,
        "height_cm": height_cm,
        "clothing_description": clothing_description,
        "identifying_marks": identifying_marks,
        "last_seen_location": last_seen_location.strip(),
        "city": city.strip(),
        "latitude": lat,
        "longitude": lon,
        "last_seen_date": last_seen_date,
        "complainant_name": complainant_name.strip(),
        "complainant_phone": complainant_phone.strip(),
        "complainant_email": complainant_email.strip() if complainant_email else None,
        "photo_path": filename,
        "face_embedding": selected_face["embedding"],
        "status": "OPEN",
        "priority": priority,
        "submitted_by": current_user["username"],
        "created_at": now,
        "updated_at": now,
    }
    db = get_db()
    db.missing_cases.insert_one(doc)
    db.case_timeline.insert_one(
        {
            "id": new_id(),
            "case_id": case_id,
            "event_type": "REGISTERED",
            "title": "Case Registered",
            "description": f"Missing person report filed for {doc['person_name']} (Last seen: {doc['last_seen_location']}, {doc['city']}).",
            "actor": current_user["username"],
            "created_at": now,
        }
    )
    return _serialize_case(doc)


@router.get("/{case_id}")
def get_case_detail(case_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    case = db.missing_cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    timeline = list(db.case_timeline.find({"case_id": case_id}, {"_id": 0}).sort("created_at", -1))
    candidates = list(
        db.match_candidates.find({"case_id": case_id}, {"_id": 0}).sort("confidence_percent", -1)
    )

    linked_matches = []
    for cand in candidates:
        sighting = db.public_sightings.find_one({"id": cand["sighting_id"]}, {"_id": 0})
        if sighting:
            linked_matches.append(
                {
                    "candidate_id": cand["id"],
                    "confidence_percent": cand["confidence_percent"],
                    "status": cand["status"],
                    "sighting_photo_url": f"/uploads/{os.path.basename(sighting['photo_path'])}",
                    "location": sighting["location"],
                    "city": sighting["city"],
                    "reporter_name": "Anonymous" if sighting.get("is_anonymous") else sighting["reporter_name"],
                    "created_at": sighting["created_at"],
                }
            )

    return {
        "case": _serialize_case(case),
        "timeline": timeline,
        "matches": linked_matches,
    }


class NoteRequest(BaseModel):
    note: str
    status: Optional[str] = None


@router.post("/{case_id}/notes")
def add_case_note(case_id: str, payload: NoteRequest, current_user: dict = Depends(get_current_user)):
    db = get_db()
    case = db.missing_cases.find_one({"id": case_id})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if payload.status and payload.status in ("OPEN", "MATCH_PENDING", "FOUND", "CLOSED"):
        db.missing_cases.update_one(
            {"id": case_id},
            {"$set": {"status": payload.status, "updated_at": utc_now()}},
        )

    db.case_timeline.insert_one(
        {
            "id": new_id(),
            "case_id": case_id,
            "event_type": "NOTE_ADDED",
            "title": "Officer Investigation Note",
            "description": payload.note.strip(),
            "actor": current_user["username"],
            "created_at": utc_now(),
        }
    )
    return {"ok": True}


class CaseUpdateRequest(BaseModel):
    person_name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    city: Optional[str] = None
    last_seen_location: Optional[str] = None
    clothing_description: Optional[str] = None
    identifying_marks: Optional[str] = None
    priority: Optional[str] = None


@router.patch("/{case_id}")
def update_case(
    case_id: str,
    payload: CaseUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    case = db.missing_cases.find_one({"id": case_id})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    update_data = {
        k: (v.strip() if isinstance(v, str) else v)
        for k, v in payload.model_dump(exclude_unset=True).items()
        if v is not None
    }
    update_data["updated_at"] = utc_now()
    db.missing_cases.update_one({"id": case_id}, {"$set": update_data})
    db.case_timeline.insert_one(
        {
            "id": new_id(),
            "case_id": case_id,
            "event_type": "STATUS_UPDATED",
            "title": "Case Details Updated",
            "description": f"Updated fields: {', '.join(k for k in update_data if k != 'updated_at')}",
            "actor": current_user["username"],
            "created_at": utc_now(),
        }
    )
    updated = db.missing_cases.find_one({"id": case_id}, {"_id": 0})
    return _serialize_case(updated)


@router.delete("/{case_id}")
def delete_case(case_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    case = db.missing_cases.find_one({"id": case_id})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if current_user.get("role", "").lower() != "admin" and case["submitted_by"] != current_user["username"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this case")

    db.case_timeline.delete_many({"case_id": case_id})
    db.match_candidates.delete_many({"case_id": case_id})
    db.missing_cases.delete_one({"id": case_id})
    return {"ok": True}


@router.get("/{case_id}/pdf")
def download_case_pdf(case_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    case = db.missing_cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    timeline = list(db.case_timeline.find({"case_id": case_id}, {"_id": 0}).sort("created_at", 1))
    pdf_bytes = generate_case_pdf(case, timeline, UPLOADS_DIR)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{case["case_number"]}_dossier.pdf"'},
    )
