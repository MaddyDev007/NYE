// Email OTP login for phones. Only the allowed domain can join. No passwords.
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const cfg = require('./config');

const CODE_TTL = 10 * 60 * 1000;   // a code works for 10 minutes
const RESEND_GAP = 30 * 1000;      // one new code per 30 seconds
const MAX_TRIES = 5;               // then wait for a new code
const pending = new Map();         // email -> { hash, exp, tries, sentAt }
const recentCodes = [];            // shown in Control only when mail is not set up

const FIXED = cfg.LOGIN_CODE && cfg.LOGIN_CODE.length === 6 ? cfg.LOGIN_CODE : null; // one shared code, no email
const transport = !FIXED && cfg.SMTP ? nodemailer.createTransport({
  host: cfg.SMTP.host, port: cfg.SMTP.port, secure: cfg.SMTP.secure,
  auth: { user: cfg.SMTP.user, pass: cfg.SMTP.pass }
}) : null;

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const cleanEmail = (e) => String(e || '').trim().toLowerCase();

function validEmail(email) {
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(email) && email.endsWith('@' + cfg.ALLOWED_DOMAIN);
}

function nameFromEmail(email) {
  return email.split('@')[0].split(/[._-]+/).filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ').slice(0, 40) || 'Guest';
}

async function requestCode(rawEmail) {
  const email = cleanEmail(rawEmail);
  if (!validEmail(email)) return { ok: false, error: `Please use your @${cfg.ALLOWED_DOMAIN} email.` };
  if (FIXED) return { ok: true, fixed: true };
  const now = Date.now();
  const old = pending.get(email);
  if (old && now - old.sentAt < RESEND_GAP) {
    return { ok: false, error: `Wait ${Math.ceil((RESEND_GAP - (now - old.sentAt)) / 1000)} seconds before asking for a new code.` };
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  pending.set(email, { hash: sha(email + ':' + code), exp: now + CODE_TTL, tries: 0, sentAt: now });
  if (transport) {
    try {
      await transport.sendMail({
        from: `"${cfg.EVENT_NAME}" <${cfg.SMTP.from}>`, to: email,
        subject: `${code} is your ${cfg.EVENT_NAME} code`,
        text: `Your code is ${code}. It works for 10 minutes.\n\nSee you at the party!`,
        html: `<div style="font-family:sans-serif;font-size:16px">Your <b>${cfg.EVENT_NAME}</b> code is<div style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:12px 0">${code}</div>It works for 10 minutes.</div>`
      });
    } catch (err) {
      pending.delete(email);
      console.error('[mail] could not send code:', err.message);
      return { ok: false, error: 'Could not send the email right now. Ask the event team.' };
    }
  } else {
    console.log(`[login] code for ${email}: ${code}  (mail is not set up, so it is shown here and in Control)`);
    recentCodes.unshift({ email, code, at: now });
    recentCodes.length = Math.min(recentCodes.length, 30);
  }
  return { ok: true, mailed: !!transport };
}

function verifyCode(rawEmail, rawCode) {
  const email = cleanEmail(rawEmail);
  const code = String(rawCode || '').replace(/\D/g, '');
  if (FIXED) {
    if (!validEmail(email)) return { ok: false, error: `Please use your @${cfg.ALLOWED_DOMAIN} email.` };
    if (code !== FIXED) return { ok: false, error: 'That code is not right. Try again.' };
    return { ok: true, email, name: nameFromEmail(email), token: crypto.randomBytes(24).toString('hex') };
  }
  const p = pending.get(email);
  if (!p || Date.now() > p.exp) return { ok: false, error: 'This code has expired. Ask for a new one.' };
  if (p.tries >= MAX_TRIES) return { ok: false, error: 'Too many wrong tries. Ask for a new code.' };
  if (sha(email + ':' + code) !== p.hash) { p.tries++; return { ok: false, error: 'That code is not right. Try again.' }; }
  pending.delete(email);
  return { ok: true, email, name: nameFromEmail(email), token: crypto.randomBytes(24).toString('hex') };
}

function codesForControl() {
  const now = Date.now();
  return transport || FIXED ? [] : recentCodes.filter((c) => now - c.at < CODE_TTL);
}

module.exports = { requestCode, verifyCode, codesForControl, mailReady: !!transport || !!FIXED, fixedCode: !!FIXED, nameFromEmail };
