// db/store.js
// v78: ข้อมูลตัวจริงอยู่ที่เซิร์ฟเวอร์ที่เดียว
//
// เดิม: ทุกเครื่องส่ง "ข้อมูลทั้งระบบ" ในเครื่องตัวเองมาทับเซิร์ฟเวอร์ (/api/sync) เครื่องที่ถือของเก่าจึงลบงานของคนอื่นได้
// ใหม่: เครื่องส่งมาแค่ action ที่ผู้ใช้กด ({ type, ..., __id, __at, __actor }) เซิร์ฟเวอร์รัน reducer ตัวเดียวกับแอป
//       (db/shared-state.js สร้างจาก src/state/reducer.js) ทีละ action ตามลำดับที่มาถึง แล้วบันทึกเฉพาะแถวที่เปลี่ยน
//       เช่น ผู้ซื้อสองคนกดซื้อชิ้นสุดท้ายพร้อมกัน คนที่สองจะถูกปฏิเสธเพราะเซิร์ฟเวอร์เห็นสต็อกจริง
const db = require('./supabase');
const shared = require('./shared-state');

const IS_VERCEL = Boolean(process.env.VERCEL);

let state = null;
let version = 0;
let localMtime = 0;
let queue = Promise.resolve();

// action ที่ทำไปแล้ว (__id -> ผ่านหรือไม่) กันส่งซ้ำตอนเน็ตหลุดแล้วเครื่องส่งใหม่ และให้เครื่องรู้ว่า action ไหนเสร็จแล้ว
const applied = new Map();
const APPLIED_MAX = 3000;
const APPLIED_SHARE = 400; // ส่งรายการล่าสุดเท่านี้ไปกับ /api/state

// action ที่เครื่องลูกข่ายส่งมาไม่ได้
const BLOCKED = new Set(['REPLACE_STATE']);

// v79: ตรวจสิทธิ์ที่เซิร์ฟเวอร์ (เดิมใครส่ง action อะไรมาก็ได้ เช่น นักเรียนส่ง DELETE_USER ตรงไปที่ /api/action)
// v85: ครูโฟกัสการสอน ห้อง/นักเรียนในห้อง/อนุมัติร้าน เป็นงานของแอดมิน (รายชื่อห้องมาจากฐานข้อมูลโรงเรียน)
const ADMIN_ONLY = new Set(['DELETE_USER', 'DELETE_CLASS', 'GRANT', 'MOCK', 'TEACHER_REVIEW', 'PRODUCT_REVIEW', 'CLASS', 'CLASS_REMOVE_STUDENT', 'SHOP_REVIEW', 'SHOP_REPORT_CLOSE']);
// action ที่ field user คือ "คนที่ถูกกระทำ" ไม่ใช่คนกด
const USER_IS_TARGET = new Set(['CLASS_REMOVE_STUDENT', 'GRANT']);

/** คืนเหตุผลที่ไม่อนุญาต หรือ null = ผ่าน (กติกาละเอียดของแต่ละ action อยู่ใน reducer อีกชั้น) */
function guard(state, action, actor) {
  const admin = actor.role === 'admin';
  // v111: แอดมินผ่านทุก action รวมถึงตอนสลับดูเป็นนักเรียน/ครู (action จะอยู่ในชื่อบัญชีที่กำลังดูแทน)
  //        กติกาละเอียดของแต่ละ action ยังอยู่ใน reducer
  if (admin) return null;
  // ห้ามอ้างว่าเป็นคนอื่น
  if (action.by && action.by !== actor.id) return 'not-allowed';
  if (action.user && action.user !== actor.id && !USER_IS_TARGET.has(action.type)) return 'not-allowed';
  if (ADMIN_ONLY.has(action.type) && !admin) return 'not-allowed';
  const item = action.item || {};
  switch (action.type) {
    case 'USER': {
      // แอดมินแก้ได้ทุกบัญชี · คนอื่นแก้ได้แค่บัญชีตัวเอง และเปลี่ยนบทบาท/ห้อง/สถานะอนุมัติเองไม่ได้
      if (admin) return null;
      const me = (state.users || []).find((u) => u.id === actor.id) || {};
      if (item.id !== actor.id) return 'not-allowed';
      for (const k of ['role', 'classId', 'approval', 'setupPassed']) if (k in item && item[k] !== me[k]) return 'not-allowed';
      return null;
    }
    case 'SHOP': {
      const shop = (state.shops || []).find((x) => x.id === item.id);
      return !shop || admin || (shop.members || []).includes(actor.id) ? null : 'not-allowed';
    }
    // v139: นำสมาชิกออก = ออกเองได้ หรือเจ้าของร้าน (ผู้สร้าง) นำคนอื่นออก · ลบร้าน = เจ้าของร้านเท่านั้น (แอดมินผ่านด้านบนแล้ว)
    case 'SHOP_MEMBER_REMOVE': {
      const shop = (state.shops || []).find((x) => x.id === action.shopId);
      if (!shop) return null;
      if (action.userId === actor.id) return null;
      return (shop.ownerId || (shop.members || [])[0]) === actor.id ? null : 'not-allowed';
    }
    case 'DELETE_SHOP': {
      const shop = (state.shops || []).find((x) => x.id === action.shopId);
      if (!shop) return null;
      return (shop.ownerId || (shop.members || [])[0]) === actor.id ? null : 'not-allowed';
    }
    case 'SHOP_INVITE_RESET': {
      const shop = (state.shops || []).find((x) => x.id === action.shopId);
      return shop && (shop.members || []).includes(actor.id) ? null : 'not-allowed';
    }
    case 'DELETE_PRODUCT': {
      // v85: ลบสินค้าได้เฉพาะแอดมิน หรือสมาชิกร้านเจ้าของสินค้า (ครูลบไม่ได้แล้ว)
      if (admin) return null;
      const prod = (state.products || []).find((p) => p.id === action.id);
      if (!prod) return null;
      const shop = (state.shops || []).find((x) => x.id === prod.shopId);
      return shop && (shop.members || []).includes(actor.id) ? null : 'not-allowed';
    }
    // v111: ร้านค้า: แก้สินค้า/โปรโมชันได้เฉพาะสมาชิกของร้านเจ้าของ
    case 'PRODUCT': {
      const old = (state.products || []).find((p) => p.id === item.id);
      if (old && !memberOf(state, actor, old.shopId)) return 'not-allowed';
      return memberOf(state, actor, item.shopId ?? old?.shopId) ? null : 'not-allowed';
    }
    case 'PRODUCT_RESTOCK': {
      const prod = (state.products || []).find((p) => p.id === action.productId);
      return !prod || memberOf(state, actor, prod.shopId) ? null : 'not-allowed';
    }
    case 'PRODUCT_QUICK': {
      const prod = (state.products || []).find((p) => p.id === action.id);
      return !prod || memberOf(state, actor, prod.shopId) ? null : 'not-allowed';
    }
    case 'SETUP_PUBLISH':
    case 'PLAN_RELIST': {
      const old = (state.products || []).find((p) => p.id === action.product?.id);
      if (old && !memberOf(state, actor, old.shopId)) return 'not-allowed';
      const shopId = action.product?.shopId ?? old?.shopId ?? action.round?.shopId;
      return memberOf(state, actor, shopId) ? null : 'not-allowed';
    }
    case 'PROMO_SAVE': {
      const old = (state.promotions || []).find((p) => p.id === item.id);
      if (old && !memberOf(state, actor, old.shopId)) return 'not-allowed';
      return memberOf(state, actor, item.shopId ?? old?.shopId) ? null : 'not-allowed';
    }
    case 'PROMO_TOGGLE':
    case 'PROMO_DELETE': {
      const promo = (state.promotions || []).find((p) => p.id === action.id);
      return !promo || memberOf(state, actor, promo.shopId) ? null : 'not-allowed';
    }
    case 'MESSAGE':
      return item.from && item.from !== actor.id ? 'not-allowed' : null;
    // v111: นัดรับ: เฉพาะผู้ซื้อหรือสมาชิกร้านในห้องแชทนั้น
    case 'APPOINTMENT_SET':
    case 'APPOINTMENT_CONFIRM': {
      const appt = (state.chatAppointments || []).find((x) => x.threadKey === action.threadKey);
      const buyerId = appt?.buyerId ?? action.buyerId;
      const shopId = appt?.shopId ?? action.shopId;
      if (action.user && action.user !== actor.id) return 'not-allowed';
      return actor.id === buyerId || memberOf(state, actor, shopId) ? null : 'not-allowed';
    }
    case 'REVIEW':
      return item.userId !== actor.id ? 'not-allowed' : null;
    case 'FEEDBACK': {
      // v85: คอมเมนต์ร้าน (Coaching Timeline) = ครูประจำห้องของร้านนั้น หรือแอดมิน และในชื่อตัวเอง
      if (item.teacherId !== actor.id) return 'not-allowed';
      if (admin) return null;
      const shop = (state.shops || []).find((x) => x.id === item.shopId);
      const cls = shop && (state.classes || []).find((c) => c.id === shop.classId);
      return actor.role === 'teacher' && cls && cls.teacherId === actor.id ? null : 'not-allowed';
    }
    case 'FEEDBACK_DELETE': {
      if (action.by !== actor.id) return 'not-allowed';
      const f = (state.feedback || []).find((x) => x.id === action.id);
      return !f || admin || f.teacherId === actor.id ? null : 'not-allowed';
    }
    case 'FEEDBACK_READ': {
      // รับทราบคอมเมนต์: สมาชิกของร้านนั้นเท่านั้น
      const shop = (state.shops || []).find((x) => x.id === action.shopId);
      return action.user === actor.id && shop && (shop.members || []).includes(actor.id) ? null : 'not-allowed';
    }
    // v102: งานฝั่งครู = แอดมิน หรือครูประจำห้องของรายการนั้นเท่านั้น (เดิมหลุดไปที่ default ใครยิงก็ได้)
    case 'ANNOUNCE':
    case 'ASSIGN':
    case 'CONTENT': {
      const table = { ANNOUNCE: 'announcements', ASSIGN: 'assignments', CONTENT: 'contents' }[action.type];
      const old = (state[table] || []).find((x) => x.id === item.id);
      // แก้ของเดิม: ต้องเป็นครูของห้องเดิม และย้ายไปห้องที่ตัวเองไม่ได้สอนไม่ได้
      if (old && !teaches(state, actor, old.classId)) return 'not-allowed';
      if (!admin && !old && item.teacherId !== actor.id) return 'not-allowed';
      return teaches(state, actor, item.classId ?? old?.classId) ? null : 'not-allowed';
    }
    case 'ANNOUNCE_DELETE':
    case 'ASSIGN_DELETE':
    case 'CONTENT_DELETE': {
      const table = { ANNOUNCE_DELETE: 'announcements', ASSIGN_DELETE: 'assignments', CONTENT_DELETE: 'contents' }[action.type];
      const old = (state[table] || []).find((x) => x.id === action.id);
      if (!old) return admin || actor.role === 'teacher' ? null : 'not-allowed';
      return teaches(state, actor, old.classId) ? null : 'not-allowed';
    }
    case 'GRADE': {
      const sub = (state.submissions || []).find((x) => x.id === action.id);
      const asg = sub && (state.assignments || []).find((x) => x.id === sub.assignmentId);
      if (!asg) return admin ? null : 'not-allowed';
      return teaches(state, actor, asg.classId) ? null : 'not-allowed';
    }
    // v146: งาน/การบ้านของนักเรียน = เจ้าของงานเท่านั้น (เดิมระบุตัวด้วย userId ที่ guard ไม่ได้ตรวจ → ส่ง/ยกเลิก/แก้งานของคนอื่นได้)
    case 'WORK_SAVE':
    case 'SUBMIT':
    case 'HOMEWORK_SAVE':
      return item.userId === actor.id ? null : 'not-allowed';
    case 'WORK_TURN_IN':
    case 'WORK_UNSUBMIT':
      return action.userId === actor.id ? null : 'not-allowed';
    // v146: รายงานร้านในชื่อตัวเองเท่านั้น
    case 'SHOP_REPORT':
      return item.by === actor.id ? null : 'not-allowed';
    // v146: รอบขาย (บันทึกผลจริง / ผลวิเคราะห์ / การทดลอง / ขายอีกรอบ) = สมาชิกร้านเจ้าของรอบนั้นเท่านั้น
    case 'ROUND_CREATE':
      return memberOf(state, actor, action.round?.shopId) ? null : 'not-allowed';
    case 'ROUND_RECORD_ACTUALS':
    case 'ROUND_SAVE_AI_COACH':
    case 'ROUND_SAVE_EXPERIMENT': {
      const round = (state.sellingRounds || []).find((r) => r.id === action.roundId);
      return !round || memberOf(state, actor, round.shopId) ? null : 'not-allowed';
    }
    case 'ROUND_RELIST': {
      const prod = (state.products || []).find((p) => p.id === action.productId);
      return !prod || memberOf(state, actor, prod.shopId) ? null : 'not-allowed';
    }
    default:
      return null;
  }
}

/** แอดมิน หรือสมาชิกของร้านนี้ */
function memberOf(state, actor, shopId) {
  if (actor.role === 'admin') return true;
  const shop = shopId && (state.shops || []).find((x) => x.id === shopId);
  return Boolean(shop && (shop.members || []).includes(actor.id));
}

/** แอดมิน หรือครูที่เป็นครูประจำห้องนี้ */
function teaches(state, actor, classId) {
  if (actor.role === 'admin') return true;
  if (actor.role !== 'teacher' || !classId) return false;
  const cls = (state.classes || []).find((c) => c.id === classId);
  return Boolean(cls && cls.teacherId === actor.id);
}

/** ทำงานทีละงานตามลำดับ (กันสอง action แก้ข้อมูลพร้อมกัน) */
function run(task) {
  const p = queue.then(task);
  queue = p.catch(() => {});
  return p;
}

function migrate(raw) {
  if (!raw || raw.schema !== 2) return raw;
  return shared.upgradeState(shared.Qh(raw));
}

async function ensureLoaded() {
  // Vercel Serverless: อ่านข้อมูลสดจาก Supabase เสมอ เพื่อไม่ให้ค้างใน RAM ข้าม instance
  if (IS_VERCEL && db.isCloudConfigured) {
    state = migrate(await db.getState());
    version = Date.now();
    return;
  }
  // โหมดไฟล์: มีคนแก้ data/local-db.json จากข้างนอก (npm run db:import / db:reset) -> โหลดใหม่
  if (state && !db.isCloudConfigured && db.localMtime() !== localMtime) state = null;
  if (state) return;
  state = migrate(await db.getState());
  version = Date.now();
  if (!db.isCloudConfigured) localMtime = db.localMtime();
}

function remember(id, ok) {
  if (!id) return;
  applied.delete(id);
  applied.set(id, ok);
  if (applied.size > APPLIED_MAX) applied.delete(applied.keys().next().value);
}

async function commit(next) {
  const prev = state;
  state = next;
  version += 1;
  try {
    await db.persistState(prev, next);
  } catch (err) {
    console.error('[Store] บันทึกข้อมูลไม่สำเร็จ:', err.message);
  }
  if (!db.isCloudConfigured) localMtime = db.localMtime();
  return prev;
}

const removedUserIds = (prev, next) => {
  const keep = new Set((next.users || []).map((u) => u.id));
  return (prev.users || []).map((u) => u.id).filter((id) => !keep.has(id));
};

/** ข้อมูลปัจจุบัน + action ล่าสุดที่ทำไปแล้ว (เครื่องใช้ตัดคิวของตัวเอง) */
function snapshot() {
  return run(async () => {
    await ensureLoaded();
    return { state, version, applied: recentApplied() };
  });
}

function recentApplied() {
  const ids = [...applied.keys()];
  return ids.slice(-APPLIED_SHARE);
}

/**
 * รัน action หนึ่งอัน
 * คืน { ok, status, error, rejected, duplicate, version, state, removedUsers }
 */
function apply(action) {
  return run(async () => {
    await ensureLoaded();
    const base = { version, state };
    if (!action || typeof action.type !== 'string' || BLOCKED.has(action.type)) {
      return { ...base, ok: false, status: 400, error: 'invalid-action' };
    }
    if (action.__id && applied.has(action.__id)) {
      return { ...base, ok: applied.get(action.__id), duplicate: true };
    }
    // ผู้กดต้องยังมีบัญชีอยู่ (บัญชีที่แอดมินลบแล้วทำอะไรต่อไม่ได้)
    const actor = (state.users || []).find((u) => u.id === action.__actor);
    if (!actor) return { ...base, ok: false, status: 403, error: 'account-removed' };
    const denied = guard(state, action, actor);
    if (denied) {
      remember(action.__id, false);
      return { ...base, ok: false, status: 403, error: denied };
    }

    let next;
    try {
      next = shared.Up(state, action);
    } catch (err) {
      console.error('[Store] action error', action.type, err.message);
      remember(action.__id, false);
      return { ...base, ok: false, status: 400, error: 'action-failed' };
    }
    if (next === state) {
      // reducer ไม่ยอม (เช่น สต็อกไม่พอ ร้านปิด สิทธิ์ไม่ถึง) -> ไม่มีอะไรเปลี่ยน
      remember(action.__id, false);
      return { ...base, ok: false, rejected: true };
    }
    remember(action.__id, true);
    const prev = await commit(next);
    return { ok: true, version, state, removedUsers: removedUserIds(prev, next) };
  });
}

/** แก้ข้อมูลจากฝั่งเซิร์ฟเวอร์เอง (เช่น ครูสมัครใหม่รออนุมัติ) · fn คืน false = ไม่เปลี่ยน */
function mutate(fn) {
  return run(async () => {
    await ensureLoaded();
    const next = structuredClone(state);
    if (fn(next) === false) return { ok: false, state };
    await commit(next);
    return { ok: true, state };
  });
}

module.exports = { snapshot, apply, mutate };
