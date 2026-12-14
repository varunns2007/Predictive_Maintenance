# Smart Equipment Compliance & Insurance Governance Engine

> **Tagline:** Automated Contract-to-Telemetry Alignment Platform  
> **Enterprise SaaS Solution** for autonomous equipment compliance, multi-factor risk scoring, automated financial governance (payment holds), and Agentic AI audit retrieval across 6 industrial sectors.

---

## 🚀 Key Platform Features

1. **Simulated IoT Telemetry Stream**: Continuous real-time data ingest (payload weight, temperature, vibration, GPS, pressure, fuel level, compressor status, motor status, engine hours) generated every 5 seconds across 50 fleet assets. No physical hardware required.
2. **AI Document Legal Clause Extractor**: Uploads Equipment Contracts & Insurance Policy PDFs, using natural language extraction to bind operational bounds as machine-readable JSON rules.
3. **Compliance Engine**: Real-time evaluation of incoming sensor telemetry against contractual JSON clauses, immediately identifying breaches (*Overload*, *Cold Chain Failure*, *Compressor Disabled*, *Unsafe Operation*, *Unauthorized Usage*).
4. **Multi-Factor Risk Engine (0–100 Scale)**: Weighted score calculation:
   - **30%** Overload Payload
   - **25%** Temperature Deviation
   - **15%** Structural Vibration
   - **10%** Maintenance Overdue
   - **20%** Historical Violations & Operator Rating
5. **Automated Financial Governance**: Automatic payment freeze workflow (`Pending` &rarr; `Under Review` &rarr; `Frozen`) when severe rule breaches occur, locking vendor invoices under review.
6. **Multi-Channel Alert System**: Generates SMS, Email, WhatsApp, Push, and Dashboard notifications on policy breaches.
7. **Agentic AI Retrieval Assistant**: RAG-enabled natural language assistant answering complex questions over stored telemetry, rule violations, payment holds, and insurance compliance.
8. **Interactive Leaflet GIS Map**: Full-screen real-time GIS map displaying 50 animated asset markers with color-coded operational status, trajectory feeds, and live telemetry popups.
9. **6 Specialized Dashboards & 7 User Roles**: Custom tailored views for *Operations Supervisor*, *Safety Officer*, *Insurance Auditor*, *Compliance Manager*, *Finance Team*, *Vendor*, and *System Administrator*.

---

## 🏗️ Architecture & Tech Stack

```
 ┌─────────────────────────────────────────────────────────────┐
 │                  React 18 + Vite + TailwindCSS               │
 │            (Recharts + Leaflet GIS + Lucide Icons)           │
 └──────────────────────────────┬──────────────────────────────┘
                                │ REST API
 ┌──────────────────────────────▼──────────────────────────────┐
 │                  Node.js + Express + TypeScript              │
 ├─────────────────────────────────────────────────────────────┤
 │ • Compliance Engine          • Financial Governance         │
 │ • Multi-Factor Risk Engine   • IoT Telemetry Simulator (5s) │
 │ • AI PDF Clause Parser       • Agentic RAG AI Assistant     │
 └──────────────────────────────┬──────────────────────────────┘
                                │ Prisma ORM
 ┌──────────────────────────────▼──────────────────────────────┐
 │                     SQLite / PostgreSQL                      │
 │   (User, Equipment, Telemetry, Violations, Contracts,       │
 │    Clauses, PaymentHold, Invoices, AuditLogs, Alerts)       │
 └─────────────────────────────────────────────────────────────┘
```

---

## 🔌 API Endpoints Summary

### Authentication
- `POST /api/login` - User login with JWT authentication
- `POST /api/logout` - Session invalidation

### Equipment Fleet
- `GET /api/equipment` - Retrieve list of 50 equipment items with filters
- `GET /api/equipment/:id` - Detailed view of asset, contract clauses & risk breakdown
- `POST /api/equipment` - Register new asset
- `PUT /api/equipment/:id` - Update asset status
- `DELETE /api/equipment/:id` - Remove asset

### Telemetry Stream
- `POST /api/telemetry` - Ingest REST telemetry payload (evaluates compliance)
- `GET /api/telemetry` - Fetch telemetry historical records

### Contracts & AI Clause Parsing
- `GET /api/contracts` - List active equipment contracts & insurance policies
- `POST /api/contracts` - Upload PDF contract and trigger AI JSON clause extraction

### Compliance & Risk
- `GET /api/violations` - Retrieve compliance violations audit log
- `GET /api/risk` - Fetch historical risk scores

### Financial Governance
- `GET /api/payments` - Retrieve invoices & payment holds
- `POST /api/payments/freeze` - Manually trigger payment hold
- `POST /api/payments/release` - Approve payment hold release

### Agentic AI Assistant
- `POST /api/assistant` - RAG natural language retrieval assistant query

---

## 💻 Local Quick Start Guide

### Prerequisites
- Node.js (v18+)

### 1. Setup Backend
```bash
cd backend
npm install
npx prisma db push
npx prisma db seed
npm run dev
```
*Backend server will start at `http://localhost:5000` and launch the automated 5s IoT telemetry background simulator.*

### 2. Setup Frontend
```bash
cd frontend
npm install
npm run dev
```
*Frontend application will run at `http://localhost:3000`.*

---

## 🐳 Docker Deployment

To run the entire platform with Docker Compose:

```bash
docker-compose up --build
```

---

## 🔒 Security & Data Integrity
- **Immutable Audit Log**: Every incoming telemetry violation, payment hold, and clause extraction is recorded in an append-only event trail.
- **RBAC**: Multi-role permission system enforcing proper data governance across Operations, Finance, Safety, and Insurance Auditors.
