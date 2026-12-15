import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  PORT: parseInt(String(process.env.PORT || '5000'), 10),
  HOST: process.env.HOST || '0.0.0.0',
  DATABASE_URL: process.env.DATABASE_URL || 'file:./dev.db',
  JWT_SECRET: process.env.JWT_SECRET || 'super-secret-enterprise-key-2026',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  SIMULATOR_INTERVAL_MS: parseInt(process.env.SIMULATOR_INTERVAL_MS || '5000', 10),
  INTELLIGENCE_SERVICE_URL: process.env.INTELLIGENCE_SERVICE_URL || 'http://127.0.0.1:8000',
  FRONTEND_DIST_DIR: process.env.FRONTEND_DIST_DIR || '',
  MAX_TELEMETRY_ROWS: parseInt(process.env.MAX_TELEMETRY_ROWS || '4000', 10),
  REQUIRE_AUTH: process.env.REQUIRE_AUTH === 'true',
};
