// Reads settings from .env (in the project root) and the environment. No extra package needed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv();

// Where event data is saved. On a cloud server, point DATA_DIR at a persistent disk.
const DATA = path.resolve(ROOT, process.env.DATA_DIR || 'data');
fs.mkdirSync(DATA, { recursive: true });

// Running on a cloud host (Render, Railway) rather than the laptop.
const CLOUD = !!(process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.CLOUD === 'true');

// The public https address: set by hand, by start.sh tunnel, or by the cloud host.
function publicUrl() {
  const e = process.env;
  const raw = e.PUBLIC_URL || e.RENDER_EXTERNAL_URL || (e.RAILWAY_PUBLIC_DOMAIN ? 'https://' + e.RAILWAY_PUBLIC_DOMAIN : '');
  return /^https:\/\/[^\s]+$/.test(raw) ? raw.replace(/\/?$/, '/') : null;
}

// The Control key protects the Control app. Taken from .env, or made once and kept in data/.
function controlKey() {
  if (process.env.CONTROL_KEY) return process.env.CONTROL_KEY;
  const file = path.join(DATA, 'control-key.txt');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const key = crypto.randomBytes(4).toString('hex');
  fs.writeFileSync(file, key + '\n', { mode: 0o600 });
  return key;
}

const env = process.env;

// New Year countdown target. Default: midnight in India (IST) going into 2027.
function countdownTo() {
  const t = Date.parse(env.COUNTDOWN_TO || '2027-01-01T00:00:00+05:30');
  return Number.isFinite(t) ? t : Date.parse('2027-01-01T00:00:00+05:30');
}
const COUNTDOWN_TO = countdownTo();

module.exports = {
  COUNTDOWN_TO,
  COUNTDOWN_YEAR: new Date(COUNTDOWN_TO + 12 * 3600e3).getUTCFullYear(),
  ROOT,
  DATA,
  PORT: Number(env.PORT || 3000),
  LOGIN_CODE: String(env.LOGIN_CODE || '').replace(/\D/g, '').slice(0, 6) || null, // one code for everyone, no email
  PUBLIC_URL: publicUrl(),
  CLOUD,
  // Behind a cloud load balancer trust one proxy hop; on the laptop trust only the local tunnel.
  TRUST_PROXY: env.TRUST_PROXY || (CLOUD ? '1' : 'loopback'),
  KEY_FROM_ENV: !!env.CONTROL_KEY,
  ALLOWED_DOMAIN: (env.ALLOWED_DOMAIN || 'hash8.io').toLowerCase(),
  ROOM_SIZE: Number(env.ROOM_SIZE || 58),
  EVENT_NAME: env.EVENT_NAME || 'Eve Night',
  CONTROL_KEY: controlKey(),
  SMTP: env.SMTP_USER && env.SMTP_PASS ? {
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(env.SMTP_PORT || 465),
    secure: String(env.SMTP_SECURE || (Number(env.SMTP_PORT || 465) === 465)) === 'true',
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM || env.SMTP_USER
  } : null
};
