// db/visibility.js
// v146: ข้อมูลที่ส่งให้แต่ละคน = เฉพาะที่คนนั้นควรเห็น (เดิมทุกคนได้ข้อมูลทั้งระบบ เปิด devtools ก็อ่านแชทของคนอื่นได้)
// เซิร์ฟเวอร์ยังเก็บและตรวจสิทธิ์ด้วยข้อมูลเต็มเหมือนเดิม ไฟล์นี้กรองเฉพาะ "ขาออก" ของ /api/state และ /api/action
//
// แอดมิน: เห็นทั้งหมด (ยกเว้นรหัสผ่าน)
// ทุกคน:   ตลาด ร้าน สินค้า รีวิว ประกาศ บทเรียน งานที่สั่ง = เห็นเหมือนเดิม
//          ออเดอร์ของคนอื่น = เห็นเพื่อนับยอดขาย แต่ไม่มีสลิป/QR/ชื่อบัญชี
// เฉพาะคนที่เกี่ยวข้อง:
//   แชท / นัดรับ        ผู้ซื้อ + เจ้าของร้าน (ครูประจำห้องของร้านเห็นว่ามีคนทัก แต่ไม่เห็นข้อความ)
//   การแจ้งเตือน         ผู้รับ
//   อีเมล               เจ้าของบัญชี
//   เบอร์โทร            เจ้าของบัญชี + คนที่แชท/ซื้อขายกัน + เพื่อนร่วมร้าน + ครูกับนักเรียนในห้อง
//   งานที่ส่ง / การบ้าน   เจ้าของงาน + ครูของห้อง
//   คำแนะนำจากครู       เจ้าของร้าน + ครู
//   รหัสชวนเข้าร้าน      เจ้าของร้าน + ครูประจำห้อง (คนอื่นเห็นรหัส = เข้าเป็นเจ้าของร้านได้)

let MOCK = { users: [], shops: [] };
try {
  MOCK = require('./mock-pictures');
} catch {}
const MOCK_USERS = new Set(MOCK.users);
const MOCK_SHOPS = new Set(MOCK.shops);
const hasImg = (s) => typeof s === 'string' && /^(\/|https?:\/\/|data:image\/)/.test(s);

/** v148: บัญชี/ร้านทดลองที่ยังไม่ได้ตั้งรูป ใส่รูปวาดเริ่มต้นให้ (assets/mock/) · ใครอัปโหลดรูปเองแล้วใช้รูปนั้น */
function withPictures(state) {
  if (!state || !Array.isArray(state.users)) return state;
  return {
    ...state,
    users: state.users.map((u) => (u && MOCK_USERS.has(u.id) && !hasImg(u.avatar) ? { ...u, avatar: `/assets/mock/avatar/${u.id}.svg` } : u)),
    shops: Array.isArray(state.shops)
      ? state.shops.map((s) => (s && MOCK_SHOPS.has(s.id) && !hasImg(s.logo) ? { ...s, logo: `/assets/mock/logo/${s.id}.svg` } : s))
      : state.shops,
  };
}

const stripAuth = (u) => {
  if (!u || (!('authPassword' in u) && !('authUsername' in u))) return u;
  const { authPassword, authUsername, ...rest } = u;
  return rest;
};

function stateFor(raw, uid) {
  if (!raw || !Array.isArray(raw.users)) return raw;
  const state = withPictures(raw);
  const users = state.users;
  const me = users.find((u) => u && u.id === uid);
  if (!me) return { ...state, users: [] }; // ไม่น่าเกิด: server ตอบ account-removed ก่อนแล้ว
  if (me.role === 'admin') return { ...state, users: users.map(stripAuth) };

  const list = (k) => (Array.isArray(state[k]) ? state[k] : []);
  const myClassIds = new Set(me.role === 'teacher' ? list('classes').filter((c) => c && c.teacherId === uid).map((c) => c.id) : []);
  const shopById = new Map(list('shops').filter(Boolean).map((s) => [s.id, s]));
  const membersOf = (shopId) => {
    const s = shopById.get(shopId);
    if (!s) return [];
    return [...new Set([...(Array.isArray(s.members) ? s.members : []), s.ownerId].filter(Boolean))];
  };
  const isMember = (shopId) => membersOf(shopId).includes(uid);
  const teachesShop = (shopId) => {
    const s = shopById.get(shopId);
    return Boolean(s && s.classId && myClassIds.has(s.classId));
  };

  // คนที่เห็นเบอร์โทรของกันได้
  const contacts = new Set([uid]);
  const meetShop = (shopId) => membersOf(shopId).forEach((id) => contacts.add(id));

  // แชท
  const messages = [];
  for (const m of list('messages')) {
    if (!m) continue;
    if (m.shopId) {
      if (m.buyerId === uid || m.from === uid || m.to === uid || isMember(m.shopId)) {
        messages.push(m);
        if (m.buyerId === uid) meetShop(m.shopId);
        if (isMember(m.shopId) && m.buyerId) contacts.add(m.buyerId);
      } else if (teachesShop(m.shopId)) {
        // ครูใช้นับคนที่ทักร้าน (Learning Loop) ไม่ต้องเห็นข้อความ
        messages.push({ id: m.id, shopId: m.shopId, buyerId: m.buyerId, from: m.from, to: m.to, kind: m.kind, date: m.date, threadKey: m.threadKey, text: '' });
      }
    } else if (m.from === uid || m.to === uid) {
      messages.push(m);
      contacts.add(m.from === uid ? m.to : m.from);
    }
  }

  // ออเดอร์: ของคนอื่นเห็นได้เพื่อนับยอด แต่ตัดข้อมูลการจ่ายเงิน
  const orders = list('orders').map((o) => {
    if (!o) return o;
    if (o.buyer === uid) {
      meetShop(o.shopId);
      return o;
    }
    if (isMember(o.shopId)) {
      if (o.buyer) contacts.add(o.buyer);
      return o;
    }
    if (teachesShop(o.shopId)) return o;
    const p = o.payment && typeof o.payment === 'object' ? { method: o.payment.method, status: o.payment.status, amount: o.payment.amount } : o.payment;
    const history = Array.isArray(o.history) ? o.history.map((h) => ({ status: h?.status, date: h?.date })) : o.history;
    return { ...o, payment: p, history };
  });

  // เพื่อนร่วมร้าน · ครูกับนักเรียนในห้อง
  for (const s of shopById.values()) if (membersOf(s.id).includes(uid)) meetShop(s.id);
  if (me.role === 'student' && me.classId) {
    const cls = list('classes').find((c) => c && c.id === me.classId);
    if (cls?.teacherId) contacts.add(cls.teacherId);
  }
  if (me.role === 'teacher') users.forEach((u) => u && u.role === 'student' && myClassIds.has(u.classId) && contacts.add(u.id));

  const chatAppointments = list('chatAppointments').filter((a) => a && (a.buyerId === uid || isMember(a.shopId) || teachesShop(a.shopId)));
  const notifications = list('notifications').filter((n) => n && n.to === uid);

  const assignments = new Map(list('assignments').filter(Boolean).map((a) => [a.id, a]));
  const contents = new Map(list('contents').filter(Boolean).map((c) => [c.id, c]));
  const teaches = (item) => Boolean(item && (item.teacherId === uid || (item.classId && myClassIds.has(item.classId))));
  const submissions = list('submissions').filter((s) => s && (s.userId === uid || (me.role === 'teacher' && teaches(assignments.get(s.assignmentId)))));
  const homework = list('homework').filter((h) => h && (h.userId === uid || (me.role === 'teacher' && teaches(contents.get(h.contentId)))));
  const feedback = list('feedback').filter((f) => f && (f.teacherId === uid || isMember(f.shopId) || teachesShop(f.shopId)));

  const shops = list('shops').map((s) => {
    if (!s || !('inviteCode' in s) || isMember(s.id) || teachesShop(s.id)) return s;
    const { inviteCode, ...rest } = s;
    return rest;
  });

  const safeUsers = users.map((u) => {
    if (!u) return u;
    const out = stripAuth(u);
    if (u.id === uid) return out;
    const { email, phone, ...rest } = out;
    return contacts.has(u.id) && phone !== undefined ? { ...rest, phone } : rest;
  });

  return { ...state, users: safeUsers, messages, orders, chatAppointments, notifications, submissions, homework, feedback, shops };
}

/** ร้านจากรหัสชวน 8 หลัก (หน้าเข้าร่วมร้าน) · ส่งเฉพาะที่ต้องโชว์ ไม่ส่งรหัส */
function shopByInvite(state, code) {
  if (!/^\d{8}$/.test(String(code || ''))) return null;
  const s = (state?.shops || []).find((x) => x && !x.deleted && x.inviteCode === String(code));
  if (!s) return null;
  const { id, name, emoji, color, image, logo, members } = s;
  return { id, name, emoji, color, image, logo, members: Array.isArray(members) ? members : [] };
}

module.exports = { stateFor, shopByInvite, stripAuth };
