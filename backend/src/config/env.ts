import dotenv from 'dotenv';
import path from 'path';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isTest = nodeEnv === 'test';

if (!isTest) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

function required(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function num(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(key: string, fallback: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.toLowerCase());
}

function withDatabase(uri: string, database: string): string {
  const schemeEnd = uri.indexOf('://');
  if (schemeEnd < 0) return uri;
  const prefix = uri.slice(0, schemeEnd + 3);
  const rest = uri.slice(schemeEnd + 3);
  const queryIndex = rest.indexOf('?');
  const path = queryIndex >= 0 ? rest.slice(0, queryIndex) : rest;
  const query = queryIndex >= 0 ? rest.slice(queryIndex) : '';
  const slashIndex = path.indexOf('/');
  if (slashIndex < 0) return `${prefix}${path}/${database}${query}`;
  if (path.length === slashIndex + 1) return `${prefix}${path}${database}${query}`;
  return uri;
}

const isProd = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isTest,
  isProd,
  port: num('PORT', 4000),
  frontendOrigins: (process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  frontendOriginSuffixes: (process.env.FRONTEND_ORIGIN_SUFFIXES ?? '.vercel.app')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  mongoUri: withDatabase(
    process.env.MONGODB_URI ?? (isTest ? 'mongodb://127.0.0.1:27017/sunphora_test' : 'mongodb://127.0.0.1:27017/sunphora'),
    isTest ? 'sunphora_test' : 'sunphora',
  ),
  jwtAccessSecret: isTest ? 'test-access-secret' : required('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: isTest ? 'test-refresh-secret' : required('JWT_REFRESH_SECRET'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
  refreshTokenTtlDays: num('REFRESH_TOKEN_TTL_DAYS', 7),
  cookieSecure: bool('COOKIE_SECURE', isProd),
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  seedDemo: bool('SEED_DEMO', true),
  simEnabled: bool('SIM_ENABLED', true) && !isTest,
  simIntervalMs: num('SIM_INTERVAL_MS', 15000),
  simServiceKey: process.env.SIM_SERVICE_KEY ?? 'dev-sim-key',
  mqttEnabled: bool('MQTT_ENABLED', false),
  mqttUrl: process.env.MQTT_URL ?? 'mqtt://127.0.0.1:1883',
  mqttUsername: process.env.MQTT_USERNAME || undefined,
  mqttPassword: process.env.MQTT_PASSWORD || undefined,
  mqttTopicPrefix: process.env.MQTT_TOPIC_PREFIX ?? 'sunphora',
  rateLimitWindowMs: num('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  rateLimitMax: num('RATE_LIMIT_MAX', 600),
  authRateLimitMax: num('AUTH_RATE_LIMIT_MAX', 30),
};

export type Env = typeof env;
