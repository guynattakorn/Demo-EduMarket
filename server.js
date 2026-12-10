require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const db = require('./db/supabase');
const { supabase, sb } = db;
const auth = require('./db/auth');
const session = require('./db/session'); // v146: ผู้กด = เจ้าของ token เท่านั้น
const visibility = require('./db/visibility'); // v146: ส่งให้แต่ละคนเฉพาะข้อมูลที่ควรเห็น
const store = require('./db/store');
const uploads = require('./db/uploads');
const aiCoach = require('./db/ai-coach');

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

// Server-side folders/files that must never be served as static files
// (credentials in data/, .env, server code, backups, source).
const PRIVATE_TOP_LEVEL = new Set(['data', 'database', 'db', 'scripts', 'supabase', 'node_modules', 'backup-original', 'src']);
const PRIVATE_FILES = new Set(['server.js', 'package.json', 'package-lock.json']);

function isPublicStaticPath(relPath) {
  const parts = relPath.split(/[\\/]+/).filter(Boolean);
  if (parts.some((part) => part.startsWith('.'))) return false;
  if (parts.length > 0 && PRIVATE_TOP_LEVEL.has(parts[0])) return false;
  if (parts.length === 1 && PRIVATE_FILES.has(parts[0])) return false;
  return true;
}

uploads.ensureUploadDir();

// v111: รหัสผ่าน (แฮช) อยู่ใน users[] ของ state ฝั่งเซิร์ฟเวอร์เท่านั้น ห้ามส่งให้เบราว์เซอร์
const inviteHits = new Map(); // v146: userId -> เวลาที่ค้นรหัสชวน (10 นาทีล่าสุด)

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Collects raw Buffers (so multi-byte Thai characters split across chunks stay intact)
// and stops reading once the limit is exceeded.
function parseBody(req, maxBytes = 10 * 1024 * 1024) {
  // Vercel serverless may pre-parse JSON into req.body
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch (err) {
        return Promise.reject(httpError(400, 'Invalid JSON body'));
      }
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8');
      try {
        return Promise.resolve(str ? JSON.parse(str) : {});
      } catch (err) {
        return Promise.reject(httpError(400, 'Invalid JSON body'));
      }
    }
    return Promise.resolve(req.body || {});
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let done = false;
    const fail = (err) => {
      if (done) return;
      done = true;
      reject(err);
    };
    req.on('data', chunk => {
      if (done) return;
      size += chunk.length;
      if (size > maxBytes) {
        chunks.length = 0;
        req.resume(); // drain the rest without buffering it
        return fail(httpError(413, 'Payload too large'));
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (done) return;
      done = true;
      const body = Buffer.concat(chunks).toString('utf8');
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(httpError(400, 'Invalid JSON body'));
      }
    });
    req.on('error', fail);
  });
}

async function handleRequest(req, res) {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const [rawPath] = req.url.split('?');
  const cleanUrl = rawPath.split('#')[0];

  // ----------------------------------------------------------------
  // REST API Endpoints
  // ----------------------------------------------------------------
  if (cleanUrl.startsWith('/api/')) {
    try {
      const authUser = () => session.userFromRequest(req);
      const needLogin = () => sendJson(res, 401, { ok: false, success: false, error: 'auth-required' });
      // 1. Health & Database Status Check
      if (cleanUrl === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          status: 'ok',
          database: db.isCloudConfigured ? 'supabase_cloud' : 'local_storage',
          timestamp: new Date().toISOString(),
        });
      }

      // 1.1 Authentication Endpoints
      if (cleanUrl === '/api/auth/login' && req.method === 'POST') {
        const { email, username, password } = await parseBody(req);
        const result = await auth.login(email || username, password);
        return sendJson(res, result.success ? 200 : 401, result);
      }

      if (cleanUrl === '/api/auth/register' && req.method === 'POST') {
        const body = await parseBody(req);
        const result = await auth.register(body);
        return sendJson(res, result.success ? 200 : 400, result);
      }

      if (cleanUrl === '/api/auth/account' && req.method === 'POST') {
        // v146: สร้างบัญชี/ตั้งรหัสผ่าน = แอดมินเท่านั้น (เดิมไม่ตรวจเลย ใครก็ตั้งรหัสผ่านใหม่ให้บัญชีแอดมินได้)
        const uid = authUser();
        if (!uid) return needLogin();
        const me = ((await store.snapshot()).state.users || []).find((u) => u.id === uid);
        if (me?.role !== 'admin') return sendJson(res, 403, { success: false, error: 'เฉพาะแอดมินเท่านั้น' });
        const result = await auth.upsertAccount(await parseBody(req));
        return sendJson(res, result.success ? 200 : 400, result);
      }

      if (cleanUrl === '/api/auth/accounts' && req.method === 'GET') {
        // v146: รายชื่อบัญชีทดลอง (มีรหัสผ่าน) เฉพาะเครื่องพัฒนา
        if (process.env.VERCEL || process.env.NODE_ENV === 'production') return sendJson(res, 200, []);
        return sendJson(res, 200, auth.getQuickAccounts());
      }

      // 2. Fetch full system state
      //    v78: จากข้อมูลตัวจริงในเซิร์ฟเวอร์ (db/store.js) + รายการ action ที่ทำไปแล้ว ให้เครื่องตัดคิวของตัวเอง
      if (cleanUrl === '/api/state' && req.method === 'GET') {
        // v146: ข้อมูลทั้งหมด (แชท อีเมล เบอร์โทร) อ่านได้เฉพาะคนที่ล็อกอินแล้ว
        const uid = authUser();
        if (!uid) return needLogin();
        const snap = await store.snapshot();
        if (!(snap.state.users || []).some((u) => u.id === uid)) return sendJson(res, 403, { ok: false, error: 'account-removed' });
        return sendJson(res, 200, { ...visibility.stateFor(snap.state, uid), __sync: { version: snap.version, applied: snap.applied } });
      }

      // v146: หน้าเข้าร่วมร้านด้วยรหัสชวน (รหัสของร้านอื่นไม่ได้ส่งไปกับข้อมูลแล้ว) · จำกัดครั้งต่อคนกันสุ่มรหัส
      if (cleanUrl === '/api/shop-invite' && req.method === 'GET') {
        const uid = authUser();
        if (!uid) return needLogin();
        const now = Date.now();
        const hits = (inviteHits.get(uid) || []).filter((t) => now - t < 10 * 60 * 1000);
        if (hits.length >= 30) return sendJson(res, 429, { ok: false, error: 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่' });
        hits.push(now);
        inviteHits.set(uid, hits);
        const code = new URL(req.url, 'http://x').searchParams.get('code');
        const shop = visibility.shopByInvite((await store.snapshot()).state, code);
        return sendJson(res, shop ? 200 : 404, shop ? { ok: true, shop } : { ok: false });
      }

      // 3. v78: ทุกการกดในแอป = action หนึ่งอัน เซิร์ฟเวอร์รันเองทีละอันตามลำดับ แล้วส่งข้อมูลล่าสุดกลับไป
      if (cleanUrl === '/api/action' && req.method === 'POST') {
        // v146: ผู้กดมาจาก token ที่เซิร์ฟเวอร์เซ็นเอง ไม่เชื่อ __actor ที่เครื่องส่งมา
        const uid = authUser();
        if (!uid) {
          req.resume();
          return needLogin();
        }
        const { action } = await parseBody(req);
        if (action && typeof action === 'object') action.__actor = uid;
        const result = await store.apply(action);
        if (result.removedUsers && result.removedUsers.length) auth.removeAccounts(result.removedUsers);
        return sendJson(res, result.status || 200, {
          ok: result.ok,
          rejected: Boolean(result.rejected),
          duplicate: Boolean(result.duplicate),
          error: result.error || null,
          state: { ...visibility.stateFor(result.state, uid), __sync: { version: result.version, applied: [] } },
        });
      }

      // 4. v78: ปิดแล้ว — เดิมเครื่องส่งข้อมูลทั้งระบบมาทับเซิร์ฟเวอร์ (ทำให้ข้อมูลของคนอื่นหาย)
      //    แอปเวอร์ชันเก่าที่ยังเปิดค้างอยู่จะได้คำตอบนี้แทน และไม่มีอะไรถูกเขียนทับ
      if (cleanUrl === '/api/sync' && req.method === 'POST') {
        req.resume();
        return sendJson(res, 410, { success: false, error: 'ระบบซิงก์เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่', reload: true });
      }

      // 5. File upload: { filename, mimeType, dataUrl } (or { filename, mimeType, base64 })
      //    -> { ok: true, url: "/uploads/<unique-filename>" }
      if (cleanUrl === '/api/upload' && req.method === 'POST') {
        if (!authUser()) {
          req.resume();
          return needLogin();
        }
        const body = await parseBody(req, uploads.MAX_UPLOAD_BODY_BYTES).catch((err) => {
          throw err.statusCode === 413 ? httpError(413, 'ไฟล์ต้องมีขนาดไม่เกิน 10 MB') : err;
        });
        const result = await uploads.saveUpload(body, supabase);
        return sendJson(res, 200, result);
      }

      // 6. Hybrid AI Coach for Learning Loop (Gemini Free Tier + Cache + Graceful Fallback)
      if (cleanUrl === '/api/ai/analyze-round' && req.method === 'POST') {
        if (!authUser()) {
          req.resume();
          return needLogin();
        }
        const body = await parseBody(req, 256 * 1024);
        if (!body || !body.payload) {
          return sendJson(res, 400, { ok: false, error: 'Missing round payload' });
        }
        const result = await aiCoach.analyzeRound(body.payload, { forceRefresh: Boolean(body.forceRefresh) });
        return sendJson(res, 200, result);
      }

      if (cleanUrl === '/api/ai/ask-round' && req.method === 'POST') {
        if (!authUser()) {
          req.resume();
          return needLogin();
        }
        const body = await parseBody(req, 256 * 1024);
        if (!body || !body.payload || !body.question) {
          return sendJson(res, 400, { ok: false, error: 'Missing payload or question' });
        }
        const result = await aiCoach.askRoundQuestion(body.payload, body.question, body.history || []);
        return sendJson(res, 200, result);
      }

      return sendJson(res, 404, { error: 'API endpoint not found' });
    } catch (err) {
      const status = err.statusCode || 500;
      if (status >= 500) console.error('[API Error]:', err);
      return sendJson(res, status, { ok: false, error: err.message });
    }
  }

  // ----------------------------------------------------------------
  // Uploaded files: /uploads/<name> -> data/uploads/<name>
  // ----------------------------------------------------------------
  if (cleanUrl.startsWith('/uploads/')) {
    const target = uploads.resolveUploadPath(cleanUrl);
    if (!target) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    let stat = null;
    try {
      stat = await fs.promises.stat(target.filePath);
    } catch (e) {
      stat = null;
    }
    if (!stat || !stat.isFile()) {
      // Local copy missing (e.g. fresh deploy) -> fall back to the Supabase Storage copy if any.
      const cloudUrl = uploads.cloudUrlFor(supabase, target.name);
      if (cloudUrl) {
        res.writeHead(302, { Location: cloudUrl });
        return res.end();
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(target.filePath).toLowerCase();
    const buf = await fs.promises.readFile(target.filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    return res.end(buf);
  }

  // ----------------------------------------------------------------
  // Static File Serving
  // ----------------------------------------------------------------
  let filePath = path.resolve(__dirname, '.' + (cleanUrl === '/' ? '/index.html' : cleanUrl));
  const relPath = path.relative(__dirname, filePath);

  // Never serve files outside the project or server-only files (passwords, .env, DB, source).
  if (relPath.startsWith('..') || path.isAbsolute(relPath) || !isPublicStaticPath(relPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }

  // SPA fallback for non-file requests
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(__dirname, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  try {
    const content = await fs.promises.readFile(filePath);
    const noStore = ext === '.html' || ext === '.css' || ext === '.js';
    res.writeHead(200, {
      'Content-Type': contentType,
      ...(noStore ? { 'Cache-Control': 'no-store' } : {}),
    });
    return res.end(content);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Server Error: ' + err.message);
  }
}

if (require.main === module) {
  const server = http.createServer(handleRequest);
  server.listen(PORT, () => {
    console.log('====================================================');
    console.log(`EduMarket is running at: http://localhost:${PORT}`);
    console.log(`Database Mode: ${db.isCloudConfigured ? '🟢 Supabase Cloud' : '🟡 Local Storage (data/local-db.json)'}`);
    console.log('API Endpoints available: /api/state, /api/action, /api/health, /api/auth/*, /api/upload');
    console.log('====================================================');
  });
}

module.exports = handleRequest;
