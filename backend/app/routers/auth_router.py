from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..auth import create_access_token, get_current_user, hash_password, require_admin, verify_password
from ..mongo_db import get_db, new_id, utc_now

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str
    password: str


class CreateUserRequest(BaseModel):
    username: str
    full_name: str
    email: str
    city: str = "Bhopal"
    station_area: str = "Idgah Hills"
    role: str = "Officer"
    password: str


@router.post("/login")
def login(payload: LoginRequest):
    db = get_db()
    identifier = payload.username.strip()
    user = db.users.find_one({"$or": [{"username": identifier}, {"email": identifier}]})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username/email or password")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated or awaiting Admin approval")

    token = create_access_token({"sub": user["username"], "role": user["role"]})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "username": user["username"],
            "full_name": user["full_name"],
            "email": user["email"],
            "city": user["city"],
            "station_area": user["station_area"],
            "role": user["role"],
        },
    }


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "id": current_user["id"],
        "username": current_user["username"],
        "full_name": current_user["full_name"],
        "email": current_user["email"],
        "city": current_user["city"],
        "station_area": current_user["station_area"],
        "role": current_user["role"],
    }


@router.get("/users")
def list_users(_: dict = Depends(require_admin)):
    db = get_db()
    users = list(db.users.find({}, {"_id": 0, "password_hash": 0}))
    return users


@router.post("/users")
def create_user(payload: CreateUserRequest, _: dict = Depends(require_admin)):
    db = get_db()
    uname = payload.username.strip()
    email = payload.email.strip()
    if db.users.find_one({"$or": [{"username": uname}, {"email": email}]}):
        raise HTTPException(status_code=400, detail="Username or email already exists")

    doc = {
        "id": new_id(),
        "username": uname,
        "full_name": payload.full_name.strip(),
        "email": email,
        "city": payload.city.strip(),
        "station_area": payload.station_area.strip(),
        "role": payload.role if payload.role in ("Admin", "Officer") else "Officer",
        "password_hash": hash_password(payload.password),
        "is_active": True,
        "created_at": utc_now(),
    }
    db.users.insert_one(doc)
    return {
        "id": doc["id"],
        "username": doc["username"],
        "full_name": doc["full_name"],
        "role": doc["role"],
    }


@router.post("/register-request")
def register_officer_request(payload: CreateUserRequest):
    """Public endpoint for new officers to request access (requires Admin approval)."""
    db = get_db()
    uname = payload.username.strip()
    email = payload.email.strip()
    if db.users.find_one({"$or": [{"username": uname}, {"email": email}]}):
        raise HTTPException(status_code=400, detail="Username or email already exists")

    doc = {
        "id": new_id(),
        "username": uname,
        "full_name": payload.full_name.strip(),
        "email": email,
        "city": payload.city.strip(),
        "station_area": payload.station_area.strip() or "Regional Station",
        "role": "Officer",
        "password_hash": hash_password(payload.password),
        "is_active": False,
        "created_at": utc_now(),
    }
    db.users.insert_one(doc)
    return {
        "ok": True,
        "message": "Access request submitted. An Administrator must approve your account before sign-in.",
    }


@router.patch("/users/{user_id}/toggle-active")
def toggle_user_active(user_id: str, current_admin: dict = Depends(require_admin)):
    db = get_db()
    user = db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user["id"] == current_admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
    new_state = not user.get("is_active", True)
    db.users.update_one({"id": user_id}, {"$set": {"is_active": new_state}})
    return {"ok": True, "is_active": new_state}
