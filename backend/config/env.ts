import 'node:process';
import fs from 'node:fs';
import path from 'node:path';

// Load local .env file without requiring extra dotenv dependency
function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  DATABASE_PROVIDER: process.env.DATABASE_PROVIDER ?? 'sqlite',
  SQLITE_PATH: process.env.SQLITE_PATH ?? './data/quantumlab.db',
  DATABASE_URL: process.env.DATABASE_URL ?? '',
  REDIS_URL: process.env.REDIS_URL ?? '',
  JWT_SECRET: process.env.JWT_SECRET ?? 'dev_jwt_secret_change_in_production_minimum_32_chars_long',
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret_change_in_production_minimum_32_chars',
  ENVELOPE_MASTER_KEY:
    process.env.ENVELOPE_MASTER_KEY ??
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? '',
  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID ?? '',
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET ?? '',
  FACEBOOK_CLIENT_ID: process.env.FACEBOOK_CLIENT_ID ?? '',
  FACEBOOK_CLIENT_SECRET: process.env.FACEBOOK_CLIENT_SECRET ?? '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? '',
  S3_BUCKET: process.env.S3_BUCKET ?? '',
  S3_REGION: process.env.S3_REGION ?? 'us-east-1',
  ALERT_WEBHOOK_URL: process.env.ALERT_WEBHOOK_URL ?? '',
} as const;
