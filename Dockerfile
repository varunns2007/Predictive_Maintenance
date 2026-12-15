# ==================== STAGE 1: BUILD REACT FRONTEND ====================
FROM node:20-bookworm-slim AS frontend-builder
WORKDIR /build/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==================== STAGE 2: BUILD EXPRESS BACKEND ====================
FROM node:20-bookworm-slim AS backend-builder
WORKDIR /build/backend

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY backend/package*.json ./
RUN npm ci

COPY backend/prisma ./prisma
RUN npx prisma generate

COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

# Keep prisma CLI for safe startup schema sync (`npx prisma db push`), prune other devDeps if needed
RUN PRISMA_VER=$(node -p "require('./package.json').devDependencies.prisma || '^5.10.2'") && \
    npm prune --omit=dev && \
    npm install --no-save "prisma@${PRISMA_VER}"

# ==================== STAGE 3: ALL-IN-ONE RUNTIME IMAGE ====================
FROM python:3.11-slim-bookworm AS runtime

# Copy matching glibc Node.js 20 runtime & npm from node:20-bookworm-slim
COPY --from=backend-builder /usr/local/bin/node /usr/local/bin/node
COPY --from=backend-builder /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm && \
    ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Install Supervisor, Mosquitto (optional internal broker), OpenSSL (for Prisma), and libgomp1 (for scikit-learn/SHAP)
RUN apt-get update && apt-get install -y --no-install-recommends \
    supervisor \
    mosquitto \
    openssl \
    libgomp1 \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1 \
    PORT=10000

WORKDIR /app

# Install Python intelligence runtime dependencies (no pytest/dev deps)
COPY intelligence/requirements.prod.txt /app/intelligence/requirements.prod.txt
RUN pip install --no-cache-dir -r /app/intelligence/requirements.prod.txt

# Copy Python intelligence app + pre-trained Joblib artifacts (excludes raw CSV datasets)
COPY intelligence/app /app/intelligence/app
COPY intelligence/artifacts /app/intelligence/artifacts

# Copy compiled backend + production node_modules + generated Prisma client + compiled frontend SPA
COPY --from=backend-builder /build/backend/package.json /app/backend/package.json
COPY --from=backend-builder /build/backend/node_modules /app/backend/node_modules
COPY --from=backend-builder /build/backend/dist /app/backend/dist
COPY --from=backend-builder /build/backend/prisma/schema.prisma /app/backend/prisma/schema.prisma
COPY --from=frontend-builder /build/frontend/dist /app/backend/public

# Copy Supervisor & startup script (normalize LF line endings for cross-platform safety)
COPY docker/supervisord.conf /etc/supervisor/conf.d/twinsense.conf
COPY docker/start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh /etc/supervisor/conf.d/twinsense.conf && \
    chmod +x /app/start.sh

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-10000}/api/health" || exit 1

CMD ["/app/start.sh"]
