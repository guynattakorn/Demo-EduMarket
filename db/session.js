// db/session.js
// v146: token เข้าสู่ระบบแบบเซ็นด้วยกุญแจลับของเซิร์ฟเวอร์ (HMAC-SHA256) ไม่ต้องเก็บในฐานข้อมูล ใช้ได้ทุก instance บน Vercel
// รูปแบบ: <payload base64url>.<ลายเซ็น base64url> · payload = { u: userId, iat, exp } (วินาที)
// เซิร์ฟเวอร์เชื่อผู้กดจาก token เท่านั้น (เดิมเชื่อ __actor ที่เครื่องส่งมาเอง ซึ่งปลอมได้)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const IS_VERCEL = Boolean(process.env.VERCEL);
const TTL_SECONDS = 90 * 24 * 60 * 60; // 90 วัน แล้วเข้าสู่ระบบใหม่

/** กุญแจลับ: ตั้ง AUTH_SECRET ใน .env / Vercel ดีที่สุด
 *  ไม่ได้ตั้ง → ใช้กุญแจ Supabase ฝั่งเซิร์ฟเวอร์ (ไม่เคยส่งไปเครื่องผู้ใช้) · เครื่องพัฒนา → ไฟล์ data/.auth-secret */
function loadSecret() {
  const fromEnv = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (fromEnv) return crypto.createHash('sha256').update('edumarket-session:' + fromEnv).digest();
  if (!IS_VERCEL) {
    const file = path.join(__dirname, '..', 'data', '.auth-secret');
    try {
      const saved = fs.readFileSync(file, 'utf8').trim();
      if (saved.length >= 32) return Buffer.from(saved, 'hex');
    } catch {}
    const fresh = crypto.randomBytes(32);
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, fresh.toString('hex'), { mode: 0o600 });
    } catch {}
    return fresh;
  }
  console.warn('[Session] ไม่มี AUTH_SECRET: token ใช้ได้เฉพาะ instance นี้ ตั้ง AUTH_SECRET ใน Vercel');
  return crypto.randomBytes(32);
}
const SECRET = loadSecret();

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const mac = (body) => crypto.createHmac('sha256', SECRET).update(body).digest();

/** ออก token ให้ผู้ใช้ที่เข้าสู่ระบบสำเร็จ */
function sign(userId) {
  const now = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ u: String(userId), iat: now, exp: now + TTL_SECONDS }));
  return `${body}.${b64(mac(body))}`;
}

/** ตรวจ token → userId หรือ null (ลายเซ็นผิด / หมดอายุ / รูปแบบเสีย) */
function verify(token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  let given;
  try {
    given = Buffer.from(sig, 'base64url');
  } catch {
    return null;
  }
  const want = mac(body);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!p || typeof p.u !== 'string' || !p.u) return null;
    if (typeof p.exp !== 'number' || p.exp < Math.floor(Date.now() / 1000)) return null;
    return p.u;
  } catch {
    return null;
  }
}

/** userId จาก header "Authorization: Bearer <token>" หรือ null */
function userFromRequest(req) {
  const h = String(req.headers?.authorization || '');
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m ? verify(m[1]) : null;
}

module.exports = { sign, verify, userFromRequest };
