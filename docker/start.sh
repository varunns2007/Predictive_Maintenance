#!/usr/bin/env bash
set -euo pipefail

# Single-thread numeric BLAS guards for low-memory containers (e.g. Render 512MB)
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"
export MKL_NUM_THREADS="${MKL_NUM_THREADS:-1}"
export NUMEXPR_NUM_THREADS="${NUMEXPR_NUM_THREADS:-1}"
export INTELLIGENCE_SERVICE_URL="${INTELLIGENCE_SERVICE_URL:-http://127.0.0.1:8000}"
export FRONTEND_DIST_DIR="${FRONTEND_DIST_DIR:-/app/backend/public}"
export HOST="0.0.0.0"
export PORT="${PORT:-10000}"
export COMPACT_SEED="${COMPACT_SEED:-true}"

# SQLite storage: use /var/data when Render Persistent Disk is mounted, else ephemeral /app/backend/data
if [ -d "/var/data" ] && [ -w "/var/data" ]; then
  DB_DIR="/var/data"
else
  DB_DIR="/app/backend/data"
  mkdir -p "$DB_DIR"
fi

export DATABASE_URL="${DATABASE_URL:-file:${DB_DIR}/twinsense.db}"
echo "📦 Using SQLite DATABASE_URL=${DATABASE_URL}"

cd /app/backend
mkdir -p /app/backend/uploads

echo "🔄 Syncing Prisma SQLite schema..."
npx prisma db push --skip-generate

echo "🌱 Checking initial seed (preserves existing operational records)..."
node dist/scripts/ensureSeed.js

# Optional internal authenticated Mosquitto MQTT broker on 127.0.0.1:1883
if [ "${ENABLE_MQTT:-false}" = "true" ]; then
  export MOSQUITTO_AUTOSTART="true"
  MQTT_USER="${MQTT_USERNAME:-twinsense_iot}"
  MQTT_PASS="${MQTT_PASSWORD:-$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')}"
  mkdir -p /etc/mosquitto /var/lib/mosquitto
  touch /etc/mosquitto/passwd
  mosquitto_passwd -b /etc/mosquitto/passwd "$MQTT_USER" "$MQTT_PASS"
  cat > /etc/mosquitto/twinsense.conf <<EOF
listener 1883 127.0.0.1
allow_anonymous false
password_file /etc/mosquitto/passwd
persistence false
EOF
  export MQTT_BROKER_URL="mqtt://${MQTT_USER}:${MQTT_PASS}@127.0.0.1:1883"
  echo "📡 Internal authenticated Mosquitto MQTT enabled on 127.0.0.1:1883"
else
  export MOSQUITTO_AUTOSTART="false"
  export MQTT_BROKER_URL=""
  echo "📡 MQTT disabled (ENABLE_MQTT=false); virtual telemetry & REST ingestion active."
fi

echo "🚀 Launching TwinSense Supervisor (FastAPI :8000 internal + Express Gateway :${PORT})..."
exec /usr/bin/supervisord -n -c /etc/supervisor/conf.d/twinsense.conf
