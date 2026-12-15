# TwinSense — All-in-One Render Deployment Guide

This guide deploys the complete **TwinSense + CLAUSEGUARD** platform as **one Render Docker Web Service** with **one public HTTPS URL**.

---

## 1. Architecture Inside the Single Container

- **Process Manager:** `supervisord` ([docker/supervisord.conf](docker/supervisord.conf))
- **Public HTTP & WebSocket Gateway (`0.0.0.0:$PORT`):** Node.js + Express + Socket.IO (`node dist/index.js`)
  - Serves the compiled React + Vite + Three.js SPA (`express.static` + React Router fallback excluding `/api/*` and `/socket.io/*`).
  - Handles REST APIs, Prisma SQLite persistence, virtual factory simulator, CLAUSEGUARD compliance/financial governance, and SHA-256 audit chain.
- **Internal ML & Simulation Engine (`127.0.0.1:8000`):** Python FastAPI (`uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1`)
  - Runs lazy-loaded Joblib models (`isolation_forest_mfg`, `random_forest_ai4i`, `bearing_vibration_rf`, `trajectory_horizon_rf`), SHAP `TreeExplainer`, NetworkX production graph analysis, and SimPy discrete-event simulations.
  - Not exposed publicly.
- **Optional Internal MQTT Broker (`127.0.0.1:1883`):** Eclipse Mosquitto (disabled by default via `ENABLE_MQTT=false`; when `ENABLE_MQTT=true`, bound strictly to `127.0.0.1` with password authentication).

---

## 2. Measured Memory Profile & 512 MB Feasibility

Measured locally in production mode (`node dist/index.js` + single-worker `uvicorn --workers 1`, `OMP_NUM_THREADS=1`, `OPENBLAS_NUM_THREADS=1`, `MKL_NUM_THREADS=1`, `COMPACT_SEED=true`, lazy-loaded ML + lazy-imported `shap`):

| Stage | Python (`uvicorn`) | Node.js (`dist/index.js`) | Combined Working Set |
| :--- | :---: | :---: | :---: |
| **Idle (Booted, pre-ML/SHAP)** | `214.4 MB` | `85.3 MB` | **`299.7 MB`** |
| **Active Peak (ML + SHAP + NetworkX + SimPy)** | `430.8 MB` | `89.0 MB` | **`519.8 MB`** |

### 512 MB RAM Feasibility Verdict
- **Render Free / Starter (512 MB RAM):** **Marginal / Tight.** Idle boot (~300 MB) fits comfortably, **but** once `shap` (which loads `numba`/`llvmlite`), all 4 `.joblib` artifacts, and SimPy execute concurrently, memory reaches **~520 MB** (plus Linux/Supervisor overhead), creating OOM risk on 512 MB instances during heavy ML + SHAP bursts.
- **Recommended Render Plan:** **Starter is usable only for non-SHAP/light demos**; **Render Standard (2 GB RAM)** is recommended for reliable production demos of SHAP + SimPy + 3D Digital Twin together.

---

## 3. Render Dashboard Settings (Manual or `render.yaml`)

1. **Push your latest branch to GitHub:**
   ```bash
   git push origin main
   ```
2. **Create Web Service on Render:**
   - **New → Web Service** (or **New → Blueprint** using [render.yaml](render.yaml))
   - **Repository:** `https://github.com/varunns2007/Predictive_Maintenance`
   - **Branch:** `main`
   - **Runtime / Language:** `Docker`
   - **Dockerfile Path:** `./Dockerfile`
   - **Health Check Path:** `/api/health`

### Required Environment Variables

| Variable | Recommended Value | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables production runtime behavior |
| `PORT` | `10000` | Render default web port (`0.0.0.0:$PORT`) |
| `JWT_SECRET` | *(generated 32+ char secret)* | Used for JWT signing |
| `AUDIT_CHECKPOINT_SECRET` | *(generated 32+ char secret)* | Used for HMAC-SHA256 audit checkpoints |
| `OMP_NUM_THREADS` | `1` | Caps BLAS/OpenMP thread memory |
| `OPENBLAS_NUM_THREADS` | `1` | Caps OpenBLAS memory |
| `MKL_NUM_THREADS` | `1` | Caps MKL memory |
| `MALLOC_ARENA_MAX` | `2` | Reduces glibc arena fragmentation |
| `COMPACT_SEED` | `true` | Seeds compact initial dataset on fresh DB |
| `MAX_TELEMETRY_ROWS` | `2500` | Bounds SQLite telemetry growth |
| `SIMULATOR_INTERVAL_MS` | `5000` | Virtual factory tick interval |
| `ENABLE_MQTT` | `false` | Set `true` only if internal authenticated Mosquitto is needed |
| `REQUIRE_AUTH` | `false` | Set `true` to enforce JWT on `/api/*` endpoints |

### Persistent vs Ephemeral SQLite Storage
- **Render Free Tier (no persistent disk):** Leave disk unmounted; [docker/start.sh](docker/start.sh) stores SQLite at `/app/backend/data/twinsense.db` (resets on container restart/redeploy).
- **Render Paid Plan (persistent disk):** Mount a Render Disk at **`/var/data`**. [docker/start.sh](docker/start.sh) automatically detects `/var/data` and sets `DATABASE_URL=file:/var/data/twinsense.db`, applying `npx prisma db push --skip-generate` and seeding only if `Equipment` count is `0`.

---

## 4. Local Verification Commands

```bash
# Build unified Docker image (requires Docker Engine running)
docker build -t twinsense-allinone .

# Run single container exposing only port 10000
docker run --rm -p 10000:10000 \
  -e JWT_SECRET=local-test-secret \
  -e AUDIT_CHECKPOINT_SECRET=local-checkpoint-secret \
  twinsense-allinone

# Probe health & check container memory
curl http://localhost:10000/api/health
docker stats --no-stream
```

---

## 5. Troubleshooting

- **Python ML returns `UNAVAILABLE` right after boot:** Uvicorn may still be warming up for a few seconds; `Express` retries syncing model metadata automatically (`syncModelRegistryMetadata(6)`), or click `Run ML Inference` again once `/api/health` reports `intelligence.available: true`.
- **Container killed with OOM (Exit Code 137) on 512 MB plan:** Upgrade the Render plan to **2 GB RAM (Standard)**, confirm `OMP_NUM_THREADS=1` / `OPENBLAS_NUM_THREADS=1` / `MKL_NUM_THREADS=1` / `MALLOC_ARENA_MAX=2` are set, and keep `ENABLE_MQTT=false`.
- **Client-side route refresh returns 404:** Confirm `FRONTEND_DIST_DIR=/app/backend/public` contains `index.html` built by Stage 1 of [Dockerfile](Dockerfile).
- **SQLite data lost after redeploy:** Free Render containers use ephemeral storage; attach a paid Render Persistent Disk at `/var/data`.
