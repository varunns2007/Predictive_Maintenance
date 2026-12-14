# TwinSense — AI-Powered Industrial Digital Twin & Decision Intelligence

**TwinSense** is a full-stack industrial digital twin, predictive maintenance, production bottleneck, discrete-event what-if simulation, and compliance-aware decision intelligence platform—built on and preserving the **CLAUSEGUARD** contractual governance, financial adjudication, and SHA-256 audit layer.

---

## Core Workflow

```
Industrial Telemetry (Virtual Sim + ESP32/MQTT)
  → Digital Twin Synchronization (Socket.IO + Three.js 3D Factory)
  → Anomaly Detection (Isolation Forest + Z-Score Deviations)
  → Predictive Maintenance (Calibrated Random Forest + SHAP)
  → Production Impact Analysis (NetworkX Dependency Graph)
  → What-If Simulation Laboratory (SimPy Discrete-Event Engine)
  → Compliance Validation & Multi-Objective Optimization (40/25/20/15)
  → Human Approval → Simulated Execution → Outcome Verification → SHA-256 Audit Chain
```

---

## Architecture & Tech Stack

| Layer | Port | Stack |
| :--- | :--- | :--- |
| **Frontend UI & 3D Twin** | `3000` | React 18, TypeScript, Vite, Tailwind CSS, React Router, Three.js, React Three Fiber, Drei, Recharts, Leaflet, Socket.IO Client |
| **Application Gateway & Governance** | `5000` | Node.js, Express, TypeScript, Prisma ORM, SQLite (with documented PostgreSQL path), Socket.IO, MQTT, JWT, SHA-256 Audit Chain |
| **Python Intelligence Service** | `8000` | FastAPI, Scikit-learn (Isolation Forest, Calibrated Random Forest), SHAP, NetworkX, SimPy, NumPy, Pandas, SciPy, Joblib |
| **IoT Broker (Optional / Docker)** | `1883` | Eclipse Mosquitto (`twinsense/+/telemetry`) |

---

## Industrial Environments

1. **Smart Manufacturing Factory (`manufacturing`, default):**
   - **Line A — Precision Drive Assembly:** `CNC-001` (120 u/hr) → `ASM-001` (100 u/hr) → `PKG-001` (110 u/hr) with finite buffers (`20`, `15`).
2. **Heavy Equipment Governance (`heavy-equipment`):**
   - **Tower Crane `CRANE-MAX-101`:** 19-channel telemetry, multidimensional load-radius envelope enforcement, HITL PDF contract rules, automated vendor invoice holds, and GIS map.

---

## Local Quick Start (No Paid External AI Services Required)

### 1. Python Intelligence Service (`:8000`)
```bash
cd intelligence
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python datasets/generate_datasets.py
.venv\Scripts\python training/train_models.py
.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 2. Node.js Express Backend (`:5000`)
```bash
cd backend
npm install
npx prisma db push
npx prisma db seed   # optional if dev.db already present
npm run dev
```

### 3. React Frontend (`:3000`)
```bash
cd frontend
npm install
npm run dev
```

### 4. Docker Compose (Full Stack + Mosquitto)
```bash
docker-compose up --build
```

---

## Running Automated Tests

```bash
# Python ML, SHAP, NetworkX, SimPy & Analytical Reference Tests
intelligence\.venv\Scripts\python.exe -m pytest intelligence\tests -v

# Backend Regression, Factory, Simulator, ML Fallback, Optimizer & Outcome Verification Tests
cd backend
npm run build
npm run test:all

# Frontend Typecheck & Production Build
cd frontend
npm run build
```

---

## Documentation
- [Repository Audit (CLAUSEGUARD Baseline)](docs/REPOSITORY_AUDIT.md)
- [PostgreSQL Production Migration Path](docs/POSTGRESQL_MIGRATION_PATH.md)
- [Future AWS Deployment Architecture](docs/AWS_DEPLOYMENT_ARCHITECTURE.md)
