# TwinSense Future AWS Production Deployment Architecture

## Target Production Topology
1. **Ingress & Edge IoT:**
   - Physical ESP32/PLC sensors publish TLS-encrypted MQTT telemetry to **AWS IoT Core** (replacing local Eclipse Mosquitto) with topic rules forwarding to **Amazon MSK** or an ingestion Lambda/ECS worker.
2. **Application & Intelligence Compute (Amazon ECS Fargate / EKS):**
   - **Frontend:** Built static Vite bundle served via **Amazon S3 + CloudFront** with WAF.
   - **Express Gateway (`:5000`):** Auto-scaled ECS Fargate service handling JWT auth, Socket.IO sticky sessions via **Amazon ElastiCache (Redis)** adapter, Prisma writes, and compliance/financial governance.
   - **Python FastAPI Intelligence (`:8000`):** Dedicated compute-optimized ECS Fargate service running scikit-learn/SHAP inference, NetworkX graph analysis, and SimPy multi-replication simulations, pulling versioned Joblib artifacts from **Amazon S3**.
3. **Persistence & Cryptographic Audit:**
   - **Amazon RDS for PostgreSQL 16** (with TimescaleDB or partitioned telemetry tables) following `docs/POSTGRESQL_MIGRATION_PATH.md`.
   - **Signed Audit Checkpoints:** Periodic HMAC/KMS-signed audit root hashes stored out-of-band in **Amazon QLDB / S3 Object Lock (WORM)** so audit logs achieve tamper-resistance in addition to SHA-256 tamper evidence.
4. **Secrets & Observability:**
   - Secrets managed in **AWS Secrets Manager** (`DATABASE_URL`, `JWT_SECRET`, `AUDIT_CHECKPOINT_SECRET`, Twilio credentials).
   - Centralized logs, health checks, and latency alarms via **Amazon CloudWatch**.
