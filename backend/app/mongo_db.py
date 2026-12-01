import os
import uuid
from datetime import datetime, timezone
from typing import Optional

import gridfs
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

MONGODB_URI = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DB_NAME = os.environ.get("MONGODB_DB_NAME", "safereturn")

_client: Optional[MongoClient] = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=8000)
    return _client


def get_db():
    return get_client()[MONGODB_DB_NAME]


def get_fs() -> gridfs.GridFS:
    return gridfs.GridFS(get_db())


def ensure_indexes():
    db = get_db()
    db.users.create_index("username", unique=True)
    db.users.create_index("email", unique=True)
    db.missing_cases.create_index("case_number", unique=True)
    db.missing_cases.create_index("status")
    db.public_sightings.create_index("status")
    db.match_candidates.create_index("case_id")
    db.match_candidates.create_index("status")
    db.case_timeline.create_index("case_id")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


def save_image_to_gridfs(data: bytes, filename: str, content_type: str = "image/jpeg") -> str:
    """Save image bytes into MongoDB GridFS and return the filename key."""
    fs = get_fs()
    fs.put(data, filename=filename, content_type=content_type)
    return filename


def read_image_from_gridfs(filename: str) -> Optional[bytes]:
    """Read image bytes from MongoDB GridFS by filename."""
    fs = get_fs()
    grid_out = fs.find_one({"filename": filename})
    if grid_out is not None:
        return grid_out.read()
    return None
