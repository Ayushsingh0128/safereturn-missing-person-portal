# SafeReturn — Missing Person Recovery Portal

A full-stack civic and law-enforcement platform for reporting missing persons, collecting community sightings, and assisting officers with facial similarity matching and case coordination.

## Live Deployment

- **Live Web App (Vercel):** https://safereturn-portal.vercel.app
- **Backend API & Swagger Docs (Render):** https://safereturn-backend.onrender.com/docs

---

## Key Features

### Public Portal
- **Active Missing Person Notices:** Search by name, case number, city, location, or clothing, and filter by city and priority.
- **Quick-View & Printable Poster:** View full physical descriptions, last-seen OpenStreetMap pins, and print missing person posters.
- **Report a Sighting:** Submit photos (with numbered face-detection preview) or video clips (with inline video preview and automatic unique-face extraction), optionally anonymously, with address search and map pin-drop.

### Officer & Admin Recovery Desk
- **Role-Based Authentication:** JWT-secured login (email or username) with bcrypt password hashing, plus an **Officer Access Request** workflow requiring Admin approval.
- **Recovery Dashboard:** Live case KPIs, interactive OpenStreetMap case/sighting map with Nominatim address search, city breakdown, and batch sighting scan.
- **Case Management & PDF Dossier:** Register, edit, and delete cases, log investigation notes/timeline events, and download formatted **PDF Case Dossiers**.
- **Community Sightings Inbox:** Browse, filter, and manage all citizen-submitted leads.
- **Human-in-the-Loop Match Review:** Side-by-side comparison of registered cases and community sightings with confidence scores before confirming a match (triggers optional SMTP email notification).
- **Camera & Video Check:** Live webcam feed and CCTV snapshot scanning with bounding-box overlays and instant match alerts.
- **Photo Match Check:** Side-by-side 2-photo comparison tool displaying cosine similarity, L2 distance, 512-D embedding info, and inference latency.
- **Reports & Officer Admin:** City-wise and match-confidence analytics charts, plus officer creation and account activation/deactivation.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS v4, React Router, Lucide Icons, Leaflet (OpenStreetMap + Nominatim), Recharts |
| **Backend** | Python 3.11, FastAPI, Uvicorn, PyJWT, bcrypt, ReportLab |
| **AI / Vision** | PyTorch, `facenet-pytorch` (MTCNN + InceptionResnetV1 VGGFace2 512-D embeddings), Cosine Similarity, OpenCV, Pillow |
| **Database & Storage** | MongoDB Atlas (`pymongo`, `dnspython`) + GridFS for persistent image storage |
| **Hosting** | Vercel (Frontend), Render (Dockerized Backend), MongoDB Atlas (Database) |

---

## Local Development

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt
cp .env.example .env        # Add your MONGODB_URI and JWT_SECRET_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
