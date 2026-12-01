from datetime import datetime, timezone
from typing import Optional
import uuid
from sqlmodel import SQLModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


class User(SQLModel, table=True):
    id: str = Field(default_factory=new_id, primary_key=True)
    username: str = Field(index=True, unique=True)
    full_name: str
    email: str
    city: str = "New Delhi"
    station_area: str = "Central Station"
    role: str = "Officer"  # "Admin" or "Officer"
    password_hash: str
    is_active: bool = True
    created_at: datetime = Field(default_factory=utc_now)


class MissingCase(SQLModel, table=True):
    id: str = Field(default_factory=new_id, primary_key=True)
    case_number: str = Field(index=True, unique=True)
    person_name: str = Field(index=True)
    age: int
    gender: str = "Other"
    height_cm: Optional[int] = None
    clothing_description: Optional[str] = None
    identifying_marks: Optional[str] = None
    last_seen_location: str
    city: str = Field(index=True)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    last_seen_date: str
    complainant_name: str
    complainant_phone: str
    complainant_email: Optional[str] = None
    photo_path: str
    face_embedding: str  # JSON list of 512 floats
    status: str = Field(default="OPEN", index=True)  # OPEN, MATCH_PENDING, FOUND, CLOSED
    priority: str = Field(default="HIGH")  # CRITICAL, HIGH, NORMAL
    submitted_by: str = Field(index=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class PublicSighting(SQLModel, table=True):
    id: str = Field(default_factory=new_id, primary_key=True)
    reporter_name: str = "Anonymous"
    reporter_phone: Optional[str] = None
    reporter_email: Optional[str] = None
    is_anonymous: bool = False
    location: str
    city: str = Field(default="Unknown", index=True)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    notes: Optional[str] = None
    source_type: str = "IMAGE"  # IMAGE, VIDEO, CCTV_SCAN
    photo_path: str
    face_embedding: str  # JSON list of 512 floats
    status: str = Field(default="UNMATCHED", index=True)  # UNMATCHED, CANDIDATE, CONFIRMED, DISMISSED
    created_at: datetime = Field(default_factory=utc_now)


class MatchCandidate(SQLModel, table=True):
    id: str = Field(default_factory=new_id, primary_key=True)
    case_id: str = Field(index=True)
    sighting_id: str = Field(index=True)
    similarity_score: float  # 0.0 to 1.0
    confidence_percent: float  # 0.0 to 100.0
    status: str = Field(default="PENDING", index=True)  # PENDING, CONFIRMED, REJECTED
    reviewed_by: Optional[str] = None
    review_notes: Optional[str] = None
    created_at: datetime = Field(default_factory=utc_now)
    reviewed_at: Optional[datetime] = None


class CaseTimelineEvent(SQLModel, table=True):
    id: str = Field(default_factory=new_id, primary_key=True)
    case_id: str = Field(index=True)
    event_type: str  # REGISTERED, SIGHTING_MATCHED, MATCH_CONFIRMED, MATCH_REJECTED, STATUS_UPDATED, NOTE_ADDED
    title: str
    description: str
    actor: str
    created_at: datetime = Field(default_factory=utc_now)
