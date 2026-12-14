# CLAUSEGUARD Repository Audit (Pre-TwinSense Baseline)

**Audit Date:** 2026-12-14  
**Target Branch:** `feat/twinsense-transformation`  
**Database Backup:** `backend/prisma/backups/dev.db.clauseguard.bak`

## 1. Tech Stack Observed
- **Frontend (`frontend/`, port `3000`):** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Recharts, Leaflet / React-Leaflet, Axios, Lucide React.
- **Backend (`backend/`, port `5000`):** Node.js, Express, TypeScript (`ts-node-dev`), Prisma ORM (`@prisma/client` 5.10.2), SQLite (`backend/prisma/dev.db`), `jsonwebtoken`, `multer`, `pdf-parse`, `cors`, `dotenv`.
- **Containerization:** Root `docker-compose.yml` defines `backend` and `frontend` services.

## 2. Implementation Status Matrix

### Working Features
- **Express API & CORS (`backend/src/index.ts`):** Health check (`/api/health`), equipment list (`/api/equipment`), passport (`/api/passport/:equipmentId`), operators (`/api/operators`), predictive records (`/api/predictive/:equipmentId`), telemetry (`/api/telemetry`), violations (`/api/violations`), payments (`/api/payments`, `/api/payments/release`), audit logs (`/api/audit-logs`, `/api/audit/verify`), HITL clauses (`/api/clauses`, `/api/clauses/:id/confirm`, `/api/clauses/:id/reject`), contract upload (`/api/contracts/upload`), grounded query (`/api/agentic-ai/query`), reports (`/api/reports`, `/api/reports/generate`), notifications (`/api/notifications`), WhatsApp settings (`/api/settings/whatsapp`).
- **Telemetry Simulator (`backend/src/services/telemetrySimulator.ts`):** Polls every `5000ms` for `CRANE-MAX-101`, generating 19 channels with probabilistic overload (15%) and wind (8%) breaches.
- **Compliance Engine (`backend/src/services/complianceEngine.ts`):** Evaluates `weight` against `Math.min(mfgLimit, govLimit, contractLimit)` and wind speed against `45.0 km/h`; writes `Telemetry`, `Violation`, `Alert`, updates `Equipment`, logs SHA-256 `AuditLog`, and triggers financial holds on `High`/`Critical` breaches.
- **Explainable Risk Engine (`backend/src/services/riskEngine.ts`):** Deterministic 4-factor risk calculation (`Severity 0.35`, `Duration 0.25`, `HistoricalFreq 0.20`, `ContractTier 0.20`).
- **Financial Governance (`backend/src/services/financeGovernance.ts`):** Creates `PaymentHold` (`ON_HOLD`), updates `Invoice`, supports `adjudicatePaymentHold` (`UPHELD`, `RELEASED`, `MORE_EVIDENCE_REQUESTED`).
- **SHA-256 Audit Chain (`backend/src/services/auditChainService.ts`):** Links `AuditLog` entries via `previousHash` and `currentHash` starting from `GENESIS_HASH`, with `verifyChain()`.
- **Database Schema & Seed (`backend/prisma/schema.prisma`, `seed.ts`):** 24 models seeded with 9 roles, 1 user (`Varun`), 1 vendor, 100 operators, 1 location, 1 tower crane (`CRANE-MAX-101`), rules, clauses, invoices, and sample predictive/telemetry records.

### Incomplete, Broken, Duplicated, or Placeholder Features
1. **Frontend/Backend Adjudication URL Mismatch (Bug):** `frontend/src/services/api.ts` sends `POST /payments/adjudicate`, whereas `backend/src/index.ts` only defines `POST /api/payments/:id/adjudicate`.
2. **Unmounted & Duplicated Controllers:** `authController.ts`, `equipmentController.ts`, `riskController.ts`, `telemetryController.ts`, `violationController.ts`, `contractController.ts`, `reportController.ts`, and `aiController.ts` exist in `backend/src/controllers/`, yet `backend/src/index.ts` implements duplicate inline handlers and does not mount `/api/login`, `/api/logout`, `POST/PUT/DELETE /api/equipment`, or `/api/risk`.
3. **Authentication Unused (`authMiddleware.ts`, `AuthContext.tsx`):** `authenticateJWT` / `authorizeRoles` are not attached to routes, and frontend defaults to a static `System Administrator` user without requiring sign-in.
4. **PDF Upload Placeholder (`index.ts`, `clauseParser.ts`):** `POST /api/contracts/upload` accepts `multer` multipart file upload (`contractPdf`) but never parses the uploaded PDF bytes with `pdf-parse`; `parseContractPDF` falls back to `simulatedText` and a hardcoded `'DOC-NEW-101'` document ID. Clause extraction uses regex/keywords plus a hardcoded discretionary `Operating Hours` clause.
5. **Static `PredictiveAI` & Report Metadata Placeholders:** `PredictiveAI` rows are seeded statically in `seed.ts` without any ML training/inference pipeline. `reportGenerator.ts` writes `Report` rows with a `fileUrl` string without generating an actual PDF file.
6. **Compliance Engine Scope Limits:** Evaluates only scalar `Max Load` (`Math.min`) and hardcoded `windSpeed > 45.0`; ignores `loadChartJson` load-radius curves, `Maximum Radius`, lower limits, and arbitrary confirmed clauses.
7. **Audit Chain Concurrency Risk (`auditChainService.ts`):** Creates its own `PrismaClient` instance and executes `findFirst` + `create` without serialization/locking, which can produce broken `previousHash` chains under concurrent writes (e.g. simulator + HTTP requests).
8. **README vs Reality Discrepancy:** `README.md` describes 50 multi-sector assets and `/api/login` / `/api/risk` / `/api/assistant` endpoints, whereas the actual runtime has 1 crane (`CRANE-MAX-101`) and `/api/agentic-ai/query`.
9. **Baseline Build Issues:**
   - `backend`: `npm run build` (`tsc`) fails on `src/services/alertService.ts(9,7)` because `Alert.create` omits required `escalationLevel`.
   - `frontend`: `frontend/tsconfig.json` is missing, causing `npm run build` (`tsc && vite build`) to print `tsc` CLI help and exit 1 before invoking `vite build`.
