import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 5000,
  DATABASE_URL: process.env.DATABASE_URL || 'file:./dev.db',
  JWT_SECRET: process.env.JWT_SECRET || 'super-secret-enterprise-key-2026',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  SIMULATOR_INTERVAL_MS: parseInt(process.env.SIMULATOR_INTERVAL_MS || '5000', 10),
};
