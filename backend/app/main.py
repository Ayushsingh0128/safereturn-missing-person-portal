import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware

from .auth import hash_password
from .mongo_db import ensure_indexes, get_db, new_id, read_image_from_gridfs, utc_now
from .routers import analytics_router, auth_router, cases_router, matching_router, sightings_router
from .routers.cases_router import UPLOADS_DIR


def _seed_default_users():
    db = get_db()
    if not db.users.find_one({"username": "ayush"}):
        db.users.insert_one(
            {
                "id": new_id(),
                "username": "ayush",
                "full_name": "Ayush Singh",
                "email": "singhayush282005@gmail.com",
                "city": "Bhopal",
                "station_area": "Idgah Hills",
                "role": "Admin",
                "password_hash": hash_password("Ayush@123"),
                "is_active": True,
                "created_at": utc_now(),
            }
        )
    if not db.users.find_one({"username": "officer1"}):
        db.users.insert_one(
            {
                "id": new_id(),
                "username": "officer1",
                "full_name": "Inspector Aarav Sharma",
                "email": "officer1@safereturn.gov.in",
                "city": "New Delhi",
                "station_area": "Connaught Place PS",
                "role": "Officer",
                "password_hash": hash_password("abc"),
                "is_active": True,
                "created_at": utc_now(),
            }
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_indexes()
    _seed_default_users()
    yield


app = FastAPI(
    title="SafeReturn — Missing Person Recovery Portal",
    description="Missing Person Recovery & Reunification Platform powered by MongoDB Atlas, GridFS, and FaceNet512.",
    version="2.0.0",
    lifespan=lifespan,
)

cors_origins = [
    o.strip()
    for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/uploads/{filename}")
def serve_upload(filename: str):
    """Serve images from MongoDB GridFS (with local disk fallback)."""
    data = read_image_from_gridfs(filename)
    if data is None:
        local_path = os.path.join(UPLOADS_DIR, os.path.basename(filename))
        if os.path.exists(local_path):
            with open(local_path, "rb") as f:
                data = f.read()
    if data is None:
        raise HTTPException(status_code=404, detail="Image not found")
    return Response(content=data, media_type="image/jpeg")


app.include_router(auth_router.router)
app.include_router(cases_router.router)
app.include_router(sightings_router.router)
app.include_router(matching_router.router)
app.include_router(analytics_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "SafeReturn v2.0 (MongoDB + GridFS)"}
