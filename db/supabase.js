require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const os = require('os');
const path = require('path');

const IS_VERCEL = Boolean(process.env.VERCEL);

const rawUrl = (process.env.SUPABASE_URL || '').trim();
// Strip trailing /rest/v1/ or / if accidentally included
const SUPABASE_URL = rawUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY && SUPABASE_URL.startsWith('https://'));

let supabase = null;
if (isCloudConfigured) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    console.log('[Database] Connecting to Supabase Cloud at:', SUPABASE_URL);
  } catch (err) {
    console.error('[Database] Supabase initialization failed, falling back to local:', err.message);
  }
} else {
  console.log('[Database] No Supabase credentials detected. Running in Local Storage Mode (data/local-db.json).');
  console.log('[Database] -> Set SUPABASE_URL and SUPABASE_ANON_KEY in .env to connect to Cloud Database.');
}

// Local Fallback Storage (Vercel filesystem is read-only outside /tmp)
const DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), 'edumarket-data') : path.join(__dirname, '..', 'data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'local-db.json');

// Seed data comes from src/data/seed.js (the same Mn() the frontend uses),
// compiled to CommonJS at db/seed-data.js by `npm run build`.
// v60: ข้อมูลตัวอย่างหลักอยู่ที่ database/demo-db.json (โพสต์ขายแก้ใน database/posts/ แล้วรัน npm run db:import)
//      ไม่มีไฟล์นั้น = ใช้ Mn() แบบเดิม
const DEMO_DB_PATH = path.join(__dirname, '..', 'database', 'demo-db.json');
function getSeedData() {
  if (fs.existsSync(DEMO_DB_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(DEMO_DB_PATH, 'utf8').replace(/^\uFEFF/, ''));
    } catch (e) {
      console.warn('[Database] database/demo-db.json อ่านไม่ได้ ใช้ข้อมูลตั้งต้นแทน:', e.message);
    }
  }
  const { Mn } = require('./seed-data');
  return Mn();
}

function getLocalState() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    const seed = getSeedData();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8').replace(/^\uFEFF/, '');
    // v111: ไม่เติมโปรโมชันตัวอย่างอีกแล้ว ข้อมูลมีเท่าที่บันทึกไว้จริง
    return JSON.parse(raw);
  } catch (e) {
    const seed = getSeedData();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

function saveLocalState(state) {
  if (IS_VERCEL && isCloudConfigured) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    // เขียนไฟล์ชั่วคราวแล้วเปลี่ยนชื่อ ไฟล์จะไม่เสียครึ่ง ๆ ถ้าเซิร์ฟเวอร์ดับกลางทาง
    const tmp = LOCAL_DB_PATH + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, LOCAL_DB_PATH);
  } catch (err) {
    if (!IS_VERCEL) throw err;
  }
}

/** เวลาแก้ไขล่าสุดของ data/local-db.json (db/store.js ใช้ดูว่ามีคนแก้ไฟล์จากข้างนอกไหม) */
function localMtime() {
  try {
    return fs.statSync(LOCAL_DB_PATH).mtimeMs;
  } catch (e) {
    return 0;
  }
}


// ---------------------------------------------------------------------------
// Table mappings: frontend state (camelCase) <-> Supabase rows (snake_case)
// `legacy` lists the columns that exist before supabase/upgrade-phase1-8.sql,
// so syncing keeps working (with fewer fields) on a database that was not upgraded yet.
// ---------------------------------------------------------------------------
const num = (v, d = 0) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const iso = (v) => v || new Date().toISOString();

/** preparation days before hand-over (old rows: preorder = 1 day) */
const leadDays = (p) => {
  const n = Number(p.leadDays);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : p.preorder ? 1 : 0;
};

const TABLES = [
  {
    key: 'classes', table: 'classes', level: 0,
    toRow: (c) => ({ id: String(c.id), name: c.name, code: c.code, teacher_id: c.teacherId || null }),
    fromRow: (c) => ({ id: c.id, name: c.name, code: c.code, teacherId: c.teacher_id }),
    legacy: ['id', 'name', 'code', 'teacher_id'],
  },
  {
    key: 'users', table: 'users', level: 1,
    // v57: approval/registered_at = ครูที่สมัครเองรอแอดมินอนุมัติ (supabase/upgrade-v60-posts.sql)
    toRow: (u) => ({
      id: String(u.id), name: u.name, role: u.role, avatar: u.avatar || null, class_id: u.classId || null,
      approval: u.approval || null, registered_at: u.registeredAt || null, phone: u.phone || null,
      gender: u.gender || null, grade: u.grade || null, email: u.email || null,
      supervising_teacher_id: u.supervisingTeacherId || null,
    }),
    fromRow: (u) => ({
      id: u.id, name: u.name, role: u.role, avatar: u.avatar, classId: u.class_id,
      ...(u.approval ? { approval: u.approval } : {}),
      ...(u.registered_at ? { registeredAt: u.registered_at } : {}),
      ...(u.phone ? { phone: u.phone } : {}),
      ...(u.gender ? { gender: u.gender } : {}),
      ...(u.grade ? { grade: u.grade } : {}),
      ...(u.email ? { email: u.email } : {}),
      ...(u.supervising_teacher_id ? { supervisingTeacherId: u.supervising_teacher_id } : {}),
    }),
    legacy: ['id', 'name', 'role', 'avatar', 'class_id'],
  },
  {
    key: 'shops', table: 'shops', level: 2,
    toRow: (s) => ({
      id: String(s.id), name: s.name, tagline: s.tagline || '', emoji: s.emoji || '🏪', color: s.color || 'lime',
      class_id: s.classId || null, members: s.members || [],
      booth_location: s.boothLocation || null, open_hours: s.openHours || null, owner_id: s.ownerId || null,
      approval: s.approval || null, verify: s.verify || null, logo: s.logo || null,
    }),
    fromRow: (s) => ({
      id: s.id, name: s.name, tagline: s.tagline, emoji: s.emoji, color: s.color, classId: s.class_id, members: s.members || [],
      boothLocation: s.booth_location ?? undefined, openHours: s.open_hours ?? undefined, ownerId: s.owner_id ?? undefined,
      ...(s.approval ? { approval: s.approval } : {}),
      ...(s.verify ? { verify: s.verify } : {}),
      ...(s.logo ? { logo: s.logo } : {}),
    }),
    legacy: ['id', 'name', 'tagline', 'emoji', 'color', 'class_id', 'members'],
  },
  {
    key: 'products', table: 'products', level: 3,
    toRow: (p) => ({
      id: String(p.id), shop_id: p.shopId, name: p.name, description: p.description || '', price: num(p.price),
      cost: p.cost === null || p.cost === undefined || p.cost === '' ? null : num(p.cost), stock: num(p.stock),
      category: p.category || '', emoji: p.emoji || '📦', color: p.color || 'lime', image: p.image || null,
      views: num(p.views), wish_base: num(p.wishBase), wished_by: p.wishedBy || [],
      // preorder is kept for older databases: true when the product needs preparation days
      preorder: leadDays(p) > 0, lead_days: leadDays(p),
      active: p.active !== false, created_at: p.createdAt || undefined,
      // v60: จุดนัดรับที่ร้านกำหนดในโพสต์ + รูปทั้งหมด + แผนสินค้า
      pickup_place: p.pickupPlace || null, pickup_slots: p.pickupSlots || [], images: p.images || [],
      plan: p.plan || null,
    }),
    fromRow: (p) => ({
      id: p.id, shopId: p.shop_id, name: p.name, description: p.description, price: Number(p.price),
      cost: p.cost === null ? null : Number(p.cost), stock: p.stock, category: p.category, emoji: p.emoji, color: p.color,
      image: p.image, views: p.views, wishBase: p.wish_base, wishedBy: p.wished_by || [],
      leadDays: p.lead_days === null || p.lead_days === undefined ? (p.preorder ? 1 : 0) : Number(p.lead_days),
      createdAt: p.created_at, active: p.active !== false,
      pickupPlace: p.pickup_place || '', pickupSlots: p.pickup_slots || [], images: p.images || [],
      ...(p.plan ? { plan: p.plan } : {}),
    }),
    legacy: ['id', 'shop_id', 'name', 'description', 'price', 'cost', 'stock', 'category', 'emoji', 'color', 'image', 'views', 'wish_base', 'wished_by', 'preorder', 'created_at'],
  },
  {
    key: 'promotions', table: 'promotions', level: 4,
    toRow: (p) => ({
      id: String(p.id), shop_id: p.shopId, type: p.type, title: p.title || '', product_ids: p.productIds || [],
      discount_type: p.discountType || 'amount', value: num(p.value), min_spend: num(p.minSpend), min_qty: num(p.minQty), code: p.code || null,
      max_uses: num(p.maxUses), used_count: num(p.usedCount), expires_at: p.expiresAt || null, active: p.active !== false,
      deleted: Boolean(p.deleted), created_by: p.createdBy || null, created_at: iso(p.createdAt),
    }),
    fromRow: (p) => ({
      id: p.id, shopId: p.shop_id, type: p.type, title: p.title, productIds: p.product_ids || [], discountType: p.discount_type,
      value: Number(p.value), minSpend: Number(p.min_spend || 0), minQty: Number(p.min_qty || 0), code: p.code, maxUses: p.max_uses || 0, usedCount: p.used_count || 0,
      expiresAt: p.expires_at, active: p.active !== false, deleted: Boolean(p.deleted), createdBy: p.created_by, createdAt: p.created_at,
    }),
  },
  {
    key: 'orders', table: 'orders', level: 4, order: ['created_at', false],
    toRow: (o) => ({
      id: String(o.id), buyer_id: o.buyer || null, shop_id: o.shopId, items: o.items || [], status: o.status || 'awaiting',
      pickup: o.pickup || '', time: o.time || '', is_demo: Boolean(o.demo), created_at: iso(o.date),
      pickup_type: o.pickupType || 'meetup', subtotal: num(o.subtotal), discount_amount: num(o.discountAmount), total: num(o.total),
      promo_code: o.promoCode || null, voucher_id: o.voucherId || null, history: o.history || [], updated_at: o.updatedAt || null,
      lead_days: num(o.leadDays), ready_by: o.readyBy || null,
    }),
    fromRow: (o) => ({
      id: o.id, buyer: o.buyer_id, shopId: o.shop_id, items: o.items || [], status: o.status, pickup: o.pickup, time: o.time,
      date: o.created_at, demo: Boolean(o.is_demo), pickupType: o.pickup_type || 'meetup',
      subtotal: o.subtotal === null || o.subtotal === undefined ? undefined : Number(o.subtotal),
      discountAmount: Number(o.discount_amount || 0),
      leadDays: Number(o.lead_days || 0) || undefined, readyBy: o.ready_by || undefined,
      total: o.total === null || o.total === undefined ? undefined : Number(o.total),
      promoCode: o.promo_code || null, voucherId: o.voucher_id || null, history: o.history || [], updatedAt: o.updated_at || undefined,
    }),
    legacy: ['id', 'buyer_id', 'shop_id', 'items', 'status', 'pickup', 'time', 'is_demo', 'created_at'],
  },
  {
    key: 'chatAppointments', table: 'chat_appointments', level: 4,
    toRow: (a) => ({
      id: String(a.id || a.threadKey), thread_key: a.threadKey, shop_id: a.shopId, buyer_id: a.buyerId, location: a.location,
      time: a.time, proposed_by: a.proposedBy, confirmed: Boolean(a.confirmed), confirmed_by: a.confirmedBy || null, updated_at: iso(a.updatedAt),
    }),
    fromRow: (a) => ({
      id: a.id, threadKey: a.thread_key, shopId: a.shop_id, buyerId: a.buyer_id, location: a.location, time: a.time,
      proposedBy: a.proposed_by, confirmed: Boolean(a.confirmed), confirmedBy: a.confirmed_by, updatedAt: a.updated_at,
    }),
    conflict: 'thread_key',
  },
  {
    key: 'reviews', table: 'reviews', level: 5, order: ['created_at', false],
    toRow: (r) => ({ id: String(r.id), product_id: r.productId, user_id: r.userId || null, rating: num(r.rating, 5), text: r.text || '', created_at: iso(r.date) }),
    fromRow: (r) => ({ id: r.id, productId: r.product_id, userId: r.user_id, rating: r.rating, text: r.text, date: r.created_at }),
    legacy: ['id', 'product_id', 'user_id', 'rating', 'text', 'created_at'],
  },
  {
    key: 'notifications', table: 'notifications', level: 5, order: ['created_at', false],
    toRow: (n) => ({
      id: String(n.id), user_id: n.to, title: n.title, text: n.text || '', type: n.type || 'info', is_read: Boolean(n.read), created_at: iso(n.date),
      target_type: n.targetType || null, target_id: n.targetId || null, shop_id: n.shopId || null, buyer_id: n.buyerId || null,
      thread_key: n.threadKey || null, peer_id: n.peerId || null,
    }),
    fromRow: (n) => {
      const out = { id: n.id, to: n.user_id, title: n.title, text: n.text, type: n.type, read: Boolean(n.is_read), date: n.created_at };
      for (const [k, col] of [['targetType', 'target_type'], ['targetId', 'target_id'], ['shopId', 'shop_id'], ['buyerId', 'buyer_id'], ['threadKey', 'thread_key'], ['peerId', 'peer_id']])
        if (n[col]) out[k] = n[col];
      return out;
    },
    legacy: ['id', 'user_id', 'title', 'text', 'type', 'is_read', 'created_at'],
    // v112: ตารางบนเว็บจริงยังไม่มีคอลัมน์เป้าหมาย → เก็บซ้ำใน extra กันหาย (กดแจ้งเตือนแล้วเปิดแชทผิดห้อง)
    keepInExtra: ['targetType', 'targetId', 'shopId', 'buyerId', 'threadKey', 'peerId'],
  },
  {
    key: 'messages', table: 'messages', level: 5, order: ['created_at', true],
    toRow: (m) => ({
      id: String(m.id), from_user_id: m.from, to_user_id: m.to || null, text: m.text || '', created_at: iso(m.date),
      thread_key: m.threadKey || null, shop_id: m.shopId || null, buyer_id: m.buyerId || null, sender_name: m.senderName || null,
      image_url: m.imageUrl || null, context_product_id: m.contextProductId || null, context_order_id: m.contextOrderId || null, kind: m.kind || 'text',
    }),
    fromRow: (m) => {
      const out = { id: m.id, from: m.from_user_id, to: m.to_user_id, text: m.text, date: m.created_at };
      for (const [k, col] of [['threadKey', 'thread_key'], ['shopId', 'shop_id'], ['buyerId', 'buyer_id'], ['senderName', 'sender_name'], ['imageUrl', 'image_url'], ['contextProductId', 'context_product_id'], ['contextOrderId', 'context_order_id'], ['kind', 'kind']])
        if (m[col]) out[k] = m[col];
      return out;
    },
    legacy: ['id', 'from_user_id', 'to_user_id', 'text', 'created_at'],
    // v112: ห้องแชท/ชนิดข้อความต้องไม่หาย แม้ตารางจะยังไม่มีคอลัมน์ครบ (ข้อความนัดรับเคยหลุดไปห้อง shop:x:null)
    keepInExtra: ['threadKey', 'shopId', 'buyerId', 'kind', 'senderName', 'imageUrl', 'contextProductId', 'contextOrderId'],
  },
  {
    key: 'assignments', table: 'assignments', level: 5,
    toRow: (a) => ({ id: String(a.id), class_id: a.classId || null, teacher_id: a.teacherId || null, title: a.title, body: a.body || '', due: a.due || null, attachments: a.attachments || [] }),
    fromRow: (a) => ({ id: a.id, classId: a.class_id, teacherId: a.teacher_id, title: a.title, body: a.body, due: a.due, attachments: a.attachments || [] }),
    legacy: ['id', 'class_id', 'teacher_id', 'title', 'body', 'due'],
  },
  {
    key: 'contents', table: 'contents', level: 5,
    toRow: (c) => ({
      id: String(c.id), class_id: c.classId || null, title: c.title, category: c.category || '', body: c.body || '',
      attachments: c.attachments || [], teacher_id: c.teacherId || null,
      // Large legacy data-URL files are not copied to the cloud (they live in the browser only).
      file: c.file && !String(c.file.data || '').startsWith('data:') ? c.file : null,
    }),
    fromRow: (c) => ({ id: c.id, classId: c.class_id, title: c.title, category: c.category, body: c.body, attachments: c.attachments || [], teacherId: c.teacher_id, file: c.file || undefined }),
    noExtra: ['file'],
    legacy: ['id', 'class_id', 'title', 'category', 'body'],
  },
  {
    key: 'announcements', table: 'announcements', level: 5, order: ['created_at', false],
    toRow: (a) => ({ id: String(a.id), class_id: a.classId || null, teacher_id: a.teacherId || null, title: a.title, text: a.text || '', created_at: iso(a.date) }),
    fromRow: (a) => ({ id: a.id, classId: a.class_id, teacherId: a.teacher_id, title: a.title, text: a.text, date: a.created_at }),
  },
  {
    key: 'submissions', table: 'submissions', level: 6,
    toRow: (x) => ({ id: String(x.id), assignment_id: x.assignmentId, student_id: x.userId, body: x.text || '', grade: x.score === undefined || x.score === null ? null : String(x.score), feedback: x.feedback || null, created_at: iso(x.date) }),
    fromRow: (x) => {
      const out = { id: x.id, assignmentId: x.assignment_id, userId: x.student_id, text: x.body, date: x.created_at };
      if (x.grade !== null && x.grade !== undefined && x.grade !== '') out.score = Number(x.grade);
      if (x.feedback) out.feedback = x.feedback;
      return out;
    },
    legacy: ['id', 'assignment_id', 'student_id', 'body', 'grade', 'feedback', 'created_at'],
  },
  {
    key: 'feedback', table: 'shop_feedback', level: 5, order: ['created_at', false],
    toRow: (f) => ({ id: String(f.id), shop_id: f.shopId, teacher_id: f.teacherId || null, score: num(f.score), text: f.text || '', created_at: iso(f.date) }),
    fromRow: (f) => ({ id: f.id, shopId: f.shop_id, teacherId: f.teacher_id, score: f.score, text: f.text, date: f.created_at }),
  },
  {
    key: 'logs', table: 'logs', level: 5,
    toRow: (l) => ({ id: String(l.id), shop_id: l.shopId, product_id: l.productId || null, type: l.type, before_val: num(l.before), after_val: num(l.after), reason: l.reason || '', actor: l.actor || null, created_at: iso(l.date) }),
    fromRow: (l) => ({ id: l.id, shopId: l.shop_id, productId: l.product_id, type: l.type, before: Number(l.before_val), after: Number(l.after_val), reason: l.reason, actor: l.actor, date: l.created_at }),
    legacy: ['id', 'shop_id', 'product_id', 'type', 'before_val', 'after_val', 'reason', 'actor', 'created_at'],
  },
  {
    key: 'experiments', table: 'experiments', level: 5, order: ['created_at', false],
    toRow: (e) => ({
      id: String(e.id), shop_id: e.shopId || null, product_id: e.productId || null, product_name: e.productName || '',
      actor: e.actor || null, changes: e.changes || [], hypothesis: e.hypothesis || '', note: e.note || '',
      baseline: e.baseline || {}, created_at: iso(e.createdAt),
    }),
    fromRow: (e) => ({
      id: e.id, shopId: e.shop_id, productId: e.product_id, productName: e.product_name, actor: e.actor,
      changes: e.changes || [], hypothesis: e.hypothesis || '', note: e.note || '', baseline: e.baseline || {}, createdAt: e.created_at,
    }),
  },
  {
    key: 'homework', table: 'homework', level: 6, order: ['date', false],
    toRow: (h) => ({ id: String(h.id), content_id: h.contentId || null, user_id: h.userId || null, answer: h.answer || '', date: iso(h.date) }),
    fromRow: (h) => ({ id: h.id, contentId: h.content_id, userId: h.user_id, answer: h.answer || '', date: h.date }),
  },
  {
    key: 'shopReports', table: 'shop_reports', level: 5, order: ['created_at', false],
    toRow: (r) => ({
      id: String(r.id), shop_id: r.shopId || null, reporter_id: r.by || r.reporterId || null, reason: r.reason || '',
      detail: r.detail || '', status: r.status || 'open', resolved_by: r.closedBy || r.resolvedBy || null, resolved_at: r.closedAt || r.resolvedAt || null, created_at: iso(r.date || r.createdAt),
    }),
    fromRow: (r) => ({
      id: r.id, shopId: r.shop_id, reporterId: r.reporter_id, reason: r.reason, detail: r.detail,
      status: r.status || 'open', resolvedBy: r.resolved_by || undefined, resolvedAt: r.resolved_at || undefined, date: r.created_at,
    }),
  },
];

/**
 * v79: ฟิลด์ที่ยังไม่มีคอลัมน์ของตัวเอง (เช่น orders.payment, shops.inviteCode/followers, submissions.turnedIn/files)
 * เก็บในคอลัมน์ extra (jsonb) อัตโนมัติ = ฟิลด์ที่ toRow -> fromRow แล้วไม่ได้ค่าเดิมกลับมา
 * (supabase/upgrade-v79-extra.sql เพิ่มคอลัมน์นี้ให้ทุกตาราง)
 */
function rowWithExtra(def, item) {
  const row = def.toRow(item);
  const back = def.fromRow(row);
  const extra = {};
  for (const [k, v] of Object.entries(item)) {
    if (v === undefined || (def.noExtra && def.noExtra.includes(k))) continue;
    if (JSON.stringify(back[k]) !== JSON.stringify(v)) extra[k] = v;
  }
  for (const k of def.keepInExtra || []) if (item[k] !== undefined && item[k] !== null) extra[k] = item[k];
  row.extra = extra;
  return row;
}
const readRow = (def, row) => ({ ...def.fromRow(row), ...(row.extra && typeof row.extra === 'object' ? row.extra : {}) });

/** ข้อมูลระดับแอปที่ไม่ใช่แถวของตาราง (รอบขาย Learning Loop, ป้ายว่าเติมข้อมูลตัวอย่างแล้ว) -> ตาราง app_state */
const NOT_META = new Set(['schema', 'progress', 'deletedRecords', ...TABLES.map((t) => t.key)]);
const metaKeys = (state) => Object.keys(state || {}).filter((k) => !NOT_META.has(k));
// v112: ตารางที่อ่าน/เขียนไม่ได้ (เช่น chat_appointments ยังไม่ถูกสร้างบน Supabase) → เก็บทั้งชุดไว้ใน app_state แทน
const FALLBACK_PREFIX = '__table_';
// ใช้กับทุกตารางที่ "ยังไม่ถูกสร้าง" (promotions, announcements, chat_appointments, shop_feedback บนเว็บจริงตอนนี้)
const brokenTables = new Set();
// ตารางที่สร้างแล้วแต่ยังมีชุดสำรองค้างใน app_state → ย้ายเข้าตารางตอนบันทึกครั้งถัดไป แล้วลบชุดสำรอง
const pendingMove = new Set();

const isMissingTable = (error) =>
  error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|could not find the table/i.test(error.message || ''));
const isMissingColumn = (error) =>
  error && (error.code === '42703' || error.code === 'PGRST204' || /column .* (does not exist|of .* not found)|could not find the .* column/i.test(error.message || ''));
const warned = new Set();
const warnOnce = (key, msg) => {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(msg);
};

/**
 * Fetch full state from Supabase or Local Storage
 */
async function getState() {
  if (!supabase) {
    return getLocalState();
  }

  try {
    const results = await Promise.all([
      ...TABLES.map((t) => {
        let q = supabase.from(t.table).select('*');
        if (t.order) q = q.order(t.order[0], { ascending: t.order[1] });
        return q;
      }),
      supabase.from('student_progress').select('*'),
      supabase.from('app_state').select('*'),
    ]);
    const byKey = {};
    TABLES.forEach((t, i) => (byKey[t.key] = results[i]));
    const progressRes = results[TABLES.length];
    const metaRes = results[TABLES.length + 1];

    const critical = ['users', 'products', 'orders'].map((k) => byKey[k].error).find(Boolean);
    if (critical) {
      console.warn('[Supabase] Warning fetching tables, falling back to local:', critical);
      return getLocalState();
    }

    const state = { schema: 2, progress: {} };
    // v112: ตรวจใหม่ทุกครั้งที่โหลด (รัน SQL สร้างตารางแล้ว instance ที่ยังเปิดอยู่ต้องเลิกใช้ชุดสำรองทันที)
    brokenTables.clear();
    pendingMove.clear();
    for (const t of TABLES) {
      const { data, error } = byKey[t.key];
      if (error && isMissingTable(error)) brokenTables.add(t.key);
      if (error) {
        if (isMissingTable(error)) warnOnce('read:' + t.table, `[Supabase] Table "${t.table}" not found — run supabase/upgrade-phase1-8.sql`);
        else console.warn(`[Supabase] Could not read ${t.table}:`, error.message);
      }
      state[t.key] = (data || []).map((row) => readRow(t, row));
    }
    (progressRes.data || []).forEach((row) => {
      state.progress[row.student_id] = row.modules || [];
    });
    if (metaRes.error) warnOnce('read:app_state', '[Supabase] Table "app_state" not found — run supabase/upgrade-v79-extra.sql (รอบขายและป้ายข้อมูลตัวอย่างจะไม่ถูกเก็บ)');
    (metaRes.data || []).forEach((row) => {
      if (!row.key) return;
      if (row.key.startsWith(FALLBACK_PREFIX)) {
        // v112: รวมแถวจากตารางกับชุดสำรองใน app_state (ชุดสำรองใหม่กว่าเมื่อเขียนตารางไม่ได้)
        const key = row.key.slice(FALLBACK_PREFIX.length);
        if (!Array.isArray(row.value) || !Array.isArray(state[key])) return;
        if (!brokenTables.has(key)) pendingMove.add(key);
        const idOf = (x) => String(x.id || x.threadKey);
        const merged = new Map(state[key].map((x) => [idOf(x), x]));
        row.value.forEach((x) => {
          const cur = merged.get(idOf(x));
          if (!cur || String(x.updatedAt || '') > String(cur.updatedAt || '')) merged.set(idOf(x), x);
        });
        state[key] = [...merged.values()];
        return;
      }
      if (!NOT_META.has(row.key)) state[row.key] = row.value;
    });
    return state;
  } catch (err) {
    console.error('[Supabase] Error loading from cloud:', err.message);
    return getLocalState();
  }
}

async function upsertTable(def, items) {
  if (!Array.isArray(items) || items.length === 0) return;
  let error = await writeRows(def, items, items.map((it) => rowWithExtra(def, it)));
  // v112: ตาราง orders บนเว็บจริงยังใช้กติกาสถานะเก่า (ไม่มี "ready") → เขียนคอลัมน์เป็น "preparing" ส่วนสถานะจริงอยู่ใน extra
  if (error && /orders_status_check/.test(error.message || '') && def.key === 'orders') {
    warnOnce('status:orders', '[Supabase] orders_status_check ยังเป็นแบบเก่า — เก็บสถานะจริงไว้ใน extra. Run supabase/fix-live-v112.sql');
    const OLD = new Set(['awaiting', 'confirmed', 'preparing', 'delivered', 'cancelled']);
    error = await writeRows(
      def,
      items,
      items.map((it) => {
        const row = rowWithExtra(def, it);
        if (!OLD.has(row.status)) row.status = 'preparing';
        row.extra = { ...row.extra, status: it.status };
        return row;
      }),
    );
  }
  if (error && isMissingTable(error)) brokenTables.add(def.key);
  if (error) {
    if (isMissingTable(error)) warnOnce('write:' + def.table, `[Supabase] Table "${def.table}" not found — run supabase/fix-live-v112.sql`);
    else console.error(`[Supabase Sync Error] ${def.table}:`, error.message);
  }
}

/** เขียนแถวลงตาราง ถ้าตารางยังไม่มีคอลัมน์ครบ ถอยไปเขียนคอลัมน์พื้นฐาน + extra (เก็บทั้งรายการไว้ใน extra) */
async function writeRows(def, items, rows) {
  const conflict = def.conflict || 'id';
  let { error } = await supabase.from(def.table).upsert(rows, { onConflict: conflict });
  if (error && isMissingColumn(error) && /extra/.test(error.message || '')) {
    warnOnce('extra:' + def.table, `[Supabase] "${def.table}" has no "extra" column — some fields are not saved. Run supabase/upgrade-v79-extra.sql`);
    ({ error } = await supabase.from(def.table).upsert(rows.map(({ extra, ...r }) => r), { onConflict: conflict }));
  }
  if (error && isMissingColumn(error) && def.legacy) {
    warnOnce('cols:' + def.table, `[Supabase] "${def.table}" is missing new columns — syncing basic fields only. Run supabase/fix-live-v112.sql`);
    // v112: คอลัมน์ที่เขียนไม่ได้ต้องไม่หาย → เก็บทั้งรายการไว้ใน extra (อ่านกลับแล้ว extra ทับค่าจากคอลัมน์)
    const legacyRows = rows.map((r, i) => ({
      ...Object.fromEntries(def.legacy.map((c) => [c, r[c]])),
      extra: { ...JSON.parse(JSON.stringify(items[i])), ...(r.extra || {}) },
    }));
    ({ error } = await supabase.from(def.table).upsert(legacyRows, { onConflict: 'id' }));
    if (error && isMissingColumn(error) && /extra/.test(error.message || '')) {
      ({ error } = await supabase.from(def.table).upsert(legacyRows.map(({ extra, ...r }) => r), { onConflict: 'id' }));
    }
  }
  return error;
}

/**
 * v73: upsert ไม่เคยลบแถว ห้องเรียน/บัญชีที่แอดมินลบจึงกลับมาทุกครั้งที่ดึงข้อมูล
 * reducer จด id ที่ลบไว้ใน state.deletedRecords [{ table: 'classes' | 'users', id }] แล้วลบที่ Supabase ตรงนี้
 * (คอลัมน์ที่อ้างถึงตั้ง ON DELETE SET NULL / CASCADE ไว้แล้วใน supabase/schema.sql)
 */
const DELETABLE = { classes: 'classes', users: 'users', products: 'products' };
async function applyDeletes(records) {
  if (!supabase || !Array.isArray(records) || !records.length) return;
  for (const key of Object.keys(DELETABLE)) {
    const ids = [...new Set(records.filter((r) => r && r.table === key && r.id).map((r) => String(r.id)))];
    if (!ids.length) continue;
    const { error } = await supabase.from(DELETABLE[key]).delete().in('id', ids);
    if (error) console.error(`[Supabase Delete Error] ${key}:`, error.message);
  }
}

/**
 * Sync entire state to Supabase Cloud and the local cache.
 * Tables are written in foreign-key order (classes -> users -> shops -> products -> orders -> …).
 */
async function syncFullState(state) {
  // Always update local cache
  saveLocalState(state);

  if (!supabase) {
    return { mode: 'local' };
  }

  try {
    const levels = [...new Set(TABLES.map((t) => t.level))].sort((a, b) => a - b);
    for (const level of levels) {
      await Promise.all(TABLES.filter((t) => t.level === level).map((t) => upsertTable(t, state[t.key])));
    }

    await applyDeletes(state.deletedRecords);

    if (state.progress && typeof state.progress === 'object') {
      const progressRows = Object.entries(state.progress).map(([student_id, modules]) => ({
        student_id,
        modules: modules || [],
        updated_at: new Date().toISOString(),
      }));
      if (progressRows.length > 0) {
        const { error } = await supabase.from('student_progress').upsert(progressRows, { onConflict: 'student_id' });
        if (error) console.error('[Supabase Sync Error] Progress:', error.message);
      }
    }
    const metaRows = metaKeys(state).map((key) => ({ key, value: state[key] === undefined ? null : state[key], updated_at: new Date().toISOString() }));
    if (metaRows.length) {
      const { error } = await supabase.from('app_state').upsert(metaRows, { onConflict: 'key' });
      if (error) warnOnce('write:app_state', `[Supabase] Could not save app_state (${error.message}) — run supabase/upgrade-v79-extra.sql`);
    }
    return { mode: 'cloud', synced: true };
  } catch (err) {
    console.error('[Supabase Full Sync Exception]:', err.message);
    return { mode: 'cloud', error: err.message };
  }
}

/**
 * v78: บันทึกเฉพาะแถวที่เปลี่ยน (db/store.js เรียกหลังรันแต่ละ action)
 * โหมดไฟล์ = เขียน data/local-db.json · โหมด Supabase = upsert แถวที่เปลี่ยน/เพิ่ม และลบแถวที่หายไป ของทุกตาราง
 */
async function persistState(prev, next) {
  saveLocalState(next);
  if (!supabase) return { mode: 'local' };

  const rowsById = (def, items) => {
    const map = new Map();
    for (const it of items || []) {
      if (!it) continue;
      map.set(String(def.toRow(it).id), JSON.stringify(it));
    }
    return map;
  };
  const levels = [...new Set(TABLES.map((t) => t.level))].sort((a, b) => a - b);
  const plan = TABLES.map((def) => {
    const before = rowsById(def, prev && prev[def.key]);
    const changed = (next[def.key] || []).filter((it) => it && before.get(String(def.toRow(it).id)) !== JSON.stringify(it));
    const after = new Set((next[def.key] || []).filter(Boolean).map((it) => String(def.toRow(it).id)));
    const removed = [...before.keys()].filter((id) => !after.has(id));
    return { def, changed, removed };
  });

  // v112: ตารางที่เพิ่งสร้าง → เขียนทุกแถว (รวมที่เคยอยู่ในชุดสำรอง app_state)
  const moving = [...pendingMove].filter((k) => !brokenTables.has(k));
  plan.forEach((p) => {
    if (moving.includes(p.def.key)) p.changed = (next[p.def.key] || []).filter(Boolean);
  });

  try {
    for (const level of levels) {
      await Promise.all(plan.filter((p) => p.def.level === level).map((p) => upsertTable(p.def, p.changed)));
    }
    for (const key of moving) {
      if (brokenTables.has(key)) continue;
      const { error } = await supabase.from('app_state').delete().eq('key', FALLBACK_PREFIX + key);
      if (!error) pendingMove.delete(key);
    }
    // ลบลูกก่อนแม่ (ระดับมากไปน้อย)
    for (const level of [...levels].reverse()) {
      await Promise.all(
        plan
          .filter((p) => p.def.level === level && p.removed.length)
          .map(async (p) => {
            const { error } = await supabase.from(p.def.table).delete().in('id', p.removed);
            if (error && !isMissingTable(error)) console.error(`[Supabase Delete Error] ${p.def.table}:`, error.message);
          }),
      );
    }

    const metaRows = metaKeys(next)
      .filter((k) => JSON.stringify(next[k]) !== JSON.stringify(prev && prev[k]))
      .map((key) => ({ key, value: next[key] === undefined ? null : next[key], updated_at: new Date().toISOString() }));
    // v112: ตารางที่เขียนไม่ได้ → เก็บทั้งชุดใน app_state
    for (const key of brokenTables) {
      if (JSON.stringify(next[key] || []) === JSON.stringify((prev && prev[key]) || [])) continue;
      metaRows.push({ key: FALLBACK_PREFIX + key, value: next[key] || [], updated_at: new Date().toISOString() });
    }
    if (metaRows.length) {
      const { error } = await supabase.from('app_state').upsert(metaRows, { onConflict: 'key' });
      if (error) warnOnce('write:app_state', `[Supabase] Could not save app_state (${error.message}) — run supabase/upgrade-v79-extra.sql`);
    }

    const progressRows = Object.entries(next.progress || {})
      .filter(([id, modules]) => JSON.stringify(modules || []) !== JSON.stringify((prev && prev.progress && prev.progress[id]) || []))
      .map(([student_id, modules]) => ({ student_id, modules: modules || [], updated_at: new Date().toISOString() }));
    if (progressRows.length) {
      const { error } = await supabase.from('student_progress').upsert(progressRows, { onConflict: 'student_id' });
      if (error) console.error('[Supabase Sync Error] Progress:', error.message);
    }
    return { mode: 'cloud', synced: true };
  } catch (err) {
    console.error('[Supabase Persist Exception]:', err.message);
    return { mode: 'cloud', error: err.message };
  }
}

module.exports = {
  persistState,
  localMtime,
  supabase,
  sb: supabase,
  isCloudConfigured,
  getState,
  syncFullState,
  saveLocalState,
  getLocalState,
  // v140: ใช้แปลงข้อมูลเป็นแถว Supabase ตอนสร้างชุดทดลอง (scripts/mock/build-mock.js)
  TABLES,
  rowWithExtra,
};

