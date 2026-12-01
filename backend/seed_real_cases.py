"""
CLI utility to populate SafeReturn MongoDB + GridFS with real face portraits
and FaceNet512 embeddings.
Usage:
    .\.venv\Scripts\python.exe seed_real_cases.py
"""
import urllib.request
import uuid

from app.ai_engine import cosine_similarity, detect_from_bytes, similarity_to_confidence
from app.mongo_db import ensure_indexes, get_db, new_id, save_image_to_gridfs, utc_now

HEADERS = {"User-Agent": "SafeReturnMajorProject/2.0 (Educational)"}

SAMPLE_CASES = [
    {
        "case_number": "MP-2026-2011",
        "person_name": "Vikramaditya Rao",
        "age": 34,
        "gender": "Male",
        "clothing_description": "Navy blazer, white shirt",
        "identifying_marks": "Beard, medium build",
        "last_seen_location": "Bandra Bandstand",
        "city": "Mumbai",
        "latitude": 19.0465,
        "longitude": 72.8195,
        "last_seen_date": "2026-11-23",
        "complainant_name": "Kavita Rao",
        "complainant_phone": "9820112233",
        "complainant_email": "kavita.rao@example.com",
        "status": "MATCH_PENDING",
        "priority": "HIGH",
        "img_url": "https://randomuser.me/api/portraits/men/32.jpg",
        "sighting_url": "https://randomuser.me/api/portraits/men/32.jpg",
        "sighting_location": "Juhu Beach Promenade",
    },
    {
        "case_number": "MP-2026-2012",
        "person_name": "Priya Deshmukh",
        "age": 29,
        "gender": "Female",
        "clothing_description": "Cream kurta and scarf",
        "identifying_marks": "Long dark hair",
        "last_seen_location": "Connaught Place Inner Circle",
        "city": "New Delhi",
        "latitude": 28.6315,
        "longitude": 77.2167,
        "last_seen_date": "2026-11-25",
        "complainant_name": "Anil Deshmukh",
        "complainant_phone": "9811223344",
        "complainant_email": "anil.d@example.com",
        "status": "OPEN",
        "priority": "CRITICAL",
        "img_url": "https://randomuser.me/api/portraits/women/44.jpg",
    },
    {
        "case_number": "MP-2026-2013",
        "person_name": "Rohan Kulkarni",
        "age": 24,
        "gender": "Male",
        "clothing_description": "Olive jacket, dark jeans",
        "identifying_marks": "Glasses, scar on left wrist",
        "last_seen_location": "Majestic Bus Terminal",
        "city": "Bengaluru",
        "latitude": 12.9767,
        "longitude": 77.5713,
        "last_seen_date": "2026-11-20",
        "complainant_name": "Sunita Kulkarni",
        "complainant_phone": "9900112244",
        "complainant_email": "sunita.k@example.com",
        "status": "OPEN",
        "priority": "HIGH",
        "img_url": "https://randomuser.me/api/portraits/men/75.jpg",
    },
]


def _download(url: str) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read()


def main():
    ensure_indexes()
    db = get_db()

    for item in SAMPLE_CASES:
        if db.missing_cases.find_one({"case_number": item["case_number"]}):
            print(f"Skipping existing {item['case_number']}")
            continue

        print(f"Downloading & indexing {item['person_name']}...")
        img_bytes = _download(item["img_url"])
        faces = detect_from_bytes(img_bytes)
        if not faces:
            print(f"  No face detected for {item['person_name']}, skipping.")
            continue

        fname = f"case_{uuid.uuid4().hex}.jpg"
        save_image_to_gridfs(img_bytes, fname, "image/jpeg")

        now = utc_now()
        case_id = new_id()
        db.missing_cases.insert_one(
            {
                "id": case_id,
                "case_number": item["case_number"],
                "person_name": item["person_name"],
                "age": item["age"],
                "gender": item["gender"],
                "clothing_description": item["clothing_description"],
                "identifying_marks": item["identifying_marks"],
                "last_seen_location": item["last_seen_location"],
                "city": item["city"],
                "latitude": item["latitude"],
                "longitude": item["longitude"],
                "last_seen_date": item["last_seen_date"],
                "complainant_name": item["complainant_name"],
                "complainant_phone": item["complainant_phone"],
                "complainant_email": item["complainant_email"],
                "photo_path": fname,
                "face_embedding": faces[0]["embedding"],
                "status": item["status"],
                "priority": item["priority"],
                "submitted_by": "ayush",
                "created_at": now,
                "updated_at": now,
            }
        )
        db.case_timeline.insert_one(
            {
                "id": new_id(),
                "case_id": case_id,
                "event_type": "REGISTERED",
                "title": "Case Registered",
                "description": f"Missing report filed for {item['person_name']} in {item['city']}.",
                "actor": "ayush",
                "created_at": now,
            }
        )

        if item.get("sighting_url"):
            s_bytes = _download(item["sighting_url"])
            s_faces = detect_from_bytes(s_bytes)
            if s_faces:
                sfname = f"sighting_{uuid.uuid4().hex}.jpg"
                save_image_to_gridfs(s_bytes, sfname, "image/jpeg")
                sim = cosine_similarity(faces[0]["embedding"], s_faces[0]["embedding"])
                conf = similarity_to_confidence(sim)
                sighting_id = new_id()
                db.public_sightings.insert_one(
                    {
                        "id": sighting_id,
                        "reporter_name": "Citizen Reporter",
                        "reporter_phone": "9820998877",
                        "location": item["sighting_location"],
                        "city": item["city"],
                        "latitude": item["latitude"] + 0.04,
                        "longitude": item["longitude"] + 0.01,
                        "notes": "Spotted near evening market.",
                        "source_type": "IMAGE",
                        "photo_path": sfname,
                        "face_embedding": s_faces[0]["embedding"],
                        "status": "CANDIDATE",
                        "created_at": now,
                    }
                )
                db.match_candidates.insert_one(
                    {
                        "id": new_id(),
                        "case_id": case_id,
                        "sighting_id": sighting_id,
                        "similarity_score": round(sim, 4),
                        "confidence_percent": conf,
                        "status": "PENDING",
                        "reviewed_by": None,
                        "review_notes": None,
                        "created_at": now,
                        "reviewed_at": None,
                    }
                )
                print(f"  Created matching sighting with {conf}% confidence!")

    print("Done seeding real cases into MongoDB + GridFS.")


if __name__ == "__main__":
    main()
