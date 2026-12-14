# TwinSense PostgreSQL Production Migration Path

## Current State
- **Prototype Database:** SQLite (`backend/prisma/dev.db`) managed via Prisma ORM (`@prisma/client`).
- **Why SQLite Now:** Zero external service dependencies for local development, fast deterministic regression testing via isolated `.db` file copies, and reversible schema iteration.

## Migration Steps to PostgreSQL
1. **Provision PostgreSQL 16 (or TimescaleDB extension for high-frequency telemetry):**
   - Update `DATABASE_URL` in `.env`:
     ```env
     DATABASE_URL="postgresql://twinsense:CHANGE_ME@postgres:5432/twinsense?schema=public"
     ```
2. **Update Prisma Datasource (`backend/prisma/schema.prisma`):**
   - Change `provider = "sqlite"` to `provider = "postgresql"`.
   - Convert large JSON `String` columns (`loadChartJson`, `detailsJson`, `snapshotJson`, `latestTelemetryJson`) to `Json` (`JSONB` in Postgres) only after updating service serialization helpers or keep `String` for strict backwards compatibility during phase-1 cutover.
3. **Create Clean Migration History:**
   ```bash
   npx prisma migrate dev --name init_postgres
   ```
4. **Data Transfer (`CRANE-MAX-101` + Manufacturing Factory + Audit Chain):**
   - Run an export script reading all SQLite records in dependency order (`Role` -> `User` -> `Factory` -> `ProductionLine` -> `Equipment` -> `MachineDependency` -> `SensorDefinition` -> `Contract` -> `ExtractedClause` -> `Telemetry` -> `Violation` -> `PaymentHold` -> `AuditLog`) and inserting into PostgreSQL inside transactions.
   - Verify SHA-256 audit chain integrity post-migration using `GET /api/audit/verify`.
5. **Concurrency & Indexing Enhancements:**
   - Replace in-process `AuditChainService` write mutex with PostgreSQL `SERIALIZABLE` transaction or `SELECT ... FOR UPDATE` on a singleton `AuditChainHead` row.
   - Add composite indexes on `Telemetry(equipmentId, timestamp DESC)` and `AuditLog(timestamp ASC)`.
6. **Enable PostgreSQL Service in `docker-compose.yml`:**
   - Activate the commented/profiled `postgres` service and point `backend` `DATABASE_URL` to it.
