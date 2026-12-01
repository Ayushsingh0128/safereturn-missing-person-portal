# SafeReturn — Cloud Deployment Guide (MongoDB Atlas + Render/Railway + Vercel)

## Step 1: Set Up MongoDB Atlas (Free Tier)
1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
2. Under **Database Access**, create a database user (e.g., `safereturn_user`) and password.
3. Under **Network Access**, add `0.0.0.0/0` so your cloud backend can connect.
4. Click **Connect -> Drivers** and copy your connection string:
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

---

## Step 2: Deploy Backend (Railway or Render)
> **Note:** Because PyTorch + FaceNet512 uses ~900 MB RAM at inference time, **Railway** (free trial / starter) or a Render **Standard** instance is recommended over Render's 512 MB free tier.

1. Push `missing-person-ai-v2/` to a GitHub repository.
2. Create a new service pointing to `missing-person-ai-v2/backend` (using `Dockerfile` or `Procfile`).
3. Set these **Environment Variables**:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `MONGODB_DB_NAME` = `safereturn`
   - `JWT_SECRET_KEY` = any long random secret string
   - `CORS_ORIGINS` = `https://your-app.vercel.app,http://localhost:5173`
4. Once deployed, copy your backend URL (e.g., `https://safereturn-api.up.railway.app`).
5. *(Optional)* Run `python seed_real_cases.py` once with `MONGODB_URI` set to populate sample cases into Atlas.

---

## Step 3: Deploy Frontend (Vercel)
1. Import your GitHub repo on [Vercel](https://vercel.com) and set **Root Directory** to `missing-person-ai-v2/frontend`.
2. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://your-backend-url` (no trailing slash)
3. Click **Deploy**. `vercel.json` handles SPA routing automatically.
4. Copy your Vercel URL and make sure it's included in the backend's `CORS_ORIGINS` env variable.
