// state/migrate.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { dmThreadKey, leadDaysOf, shopThreadKey } from "../config/constants.js";
import { Mn } from "../data/seed.js";

/** Migration ของ state เก่าใน localStorage ให้ตรงกับ seed ปัจจุบัน */
export function Qh(t) {
  if (!t.visualVersion) return t;
  let e = Mn();
  for (let l of t.users) {
    let n = e.users.find((i) => i.id === l.id);
    n &&
      ["student1", "student2", "student3", "student4"].includes(l.id) &&
      Object.assign(l, {
        name: n.name,
        classId: n.classId,
      });
  }
  for (let l of t.shops) {
    let n = e.shops.find((i) => i.id === l.id);
    n &&
      (Object.assign(l, {
        name: n.name,
        members: n.members,
        classId: n.classId,
      }),
      delete l.photo);
  }
  for (let l of t.products) {
    let n = e.products.find((i) => i.id === l.id);
    if (n) for (let i of ["name", "description", "category"]) l[i] = n[i];
    l.image?.startsWith("/assets/photos/") && delete l.image;
  }
  let a = t.orders.find((l) => l.id === "demo-visual-pickup");
  if (a?.status === "awaiting")
    for (let l of a.items) {
      let n = t.products.find((i) => i.id === l.productId);
      n && (n.stock += l.qty);
    }
  t.orders = t.orders.filter((l) => l.id !== "demo-visual-pickup");
  for (let l of t.orders)
    if (l.demo)
      for (let n of l.items) {
        let i = e.products.find((c) => c.id === n.productId);
        i && (n.name = i.name);
      }
  return (delete t.visualVersion, t);
}

/**
 * อัปเกรด state ทุกเวอร์ชันให้มีฟิลด์ใหม่ของ Phase 1–8 (idempotent — เรียกซ้ำได้)
 * ใช้กับข้อมูลจาก localStorage, data/local-db.json และ Supabase
 */
export function upgradeState(state) {
  const s = state;
  for (const key of ["promotions", "chatAppointments", "announcements", "feedback", "logs", "messages", "notifications", "submissions", "contents", "assignments", "reviews", "orders", "sellingRounds", "homework", "experiments"]) {
    if (!Array.isArray(s[key])) s[key] = [];
  }
  if (!s.progress || typeof s.progress !== "object") s.progress = {};

  // v112: ลบบทเรียนสำเร็จรูปจาก AI ชุดเดิม (ct1–ct4) ออกจากข้อมูลเดิมด้วย · ครูโพสต์สื่อการสอนเองได้ตามปกติ
  const AI_LESSON_IDS = new Set(["ct1", "ct2", "ct3", "ct4"]);
  s.contents = s.contents.filter((c) => !AI_LESSON_IDS.has(c.id));

  // v111: ข้อมูลทั้งหมดมาจาก Supabase 100% — ไม่เติมร้าน สินค้า โปรโมชัน รอบขาย หรือข้อมูลผู้ใช้ตัวอย่างอีกแล้ว
  // เหลือแค่เติมระดับชั้นจากชื่อห้องจริง (ม.1-ม.6) ให้นักเรียนที่ยังไม่มี
  const classNameMap = new Map((s.classes || []).map((c) => [c.id, c.name || ""]));
  (s.users || []).forEach((u) => {
    if (!u.grade && u.role === "student") {
      const match = (classNameMap.get(u.classId) || "").match(/ม\.[1-6]/);
      if (match) u.grade = match[0];
    }
  });

  (s.shops || []).forEach((shop) => {
    if (!Array.isArray(shop.members)) shop.members = [];
    if (shop.ownerId === undefined) shop.ownerId = shop.members[0] || null;
  });

  if (!Array.isArray(s.shops)) s.shops = [];
  if (!Array.isArray(s.products)) s.products = [];
  if (!Array.isArray(s.users)) s.users = [];
  if (!Array.isArray(s.classes)) s.classes = [];
  s.products.forEach((p) => {
    if (p.active === undefined) p.active = true;
    // "พรีออเดอร์" (preorder) became a delivery lead time in days
    if (p.leadDays === undefined) p.leadDays = leadDaysOf(p);
    delete p.preorder;
    if (!Array.isArray(p.wishedBy)) p.wishedBy = [];
  });

  s.orders.forEach((o) => {
    if (!o.pickupType) o.pickupType = "meetup";
    const subtotal = (o.items || []).reduce((sum, it) => sum + it.price * it.qty, 0);
    if (o.subtotal === undefined) o.subtotal = subtotal;
    if (o.discountAmount === undefined) o.discountAmount = 0;
    if (o.total === undefined) o.total = Math.max(0, o.subtotal - o.discountAmount);
  });

  // Legacy messages had only from/to — attach them to a shop thread (shopId + buyerId) when possible.
  const shopOf = (userId) => s.shops.find((sh) => sh.members.includes(userId));
  const roleOf = (userId) => s.users.find((u) => u.id === userId)?.role;
  // v112: ซ่อมข้อความนัดรับที่หลุดไปห้อง shop:<ร้าน>:null (บันทึกขึ้น Supabase แล้วห้องแชทหาย)
  // คนส่งไม่ใช่สมาชิกร้าน = ผู้ซื้อ · คนส่งเป็นสมาชิกร้าน = ลูกค้าคนล่าสุดที่คุยกับร้านนี้ก่อนข้อความนั้น
  const sorted = [...s.messages].sort((x, y) => String(x.date).localeCompare(String(y.date)));
  sorted.forEach((m) => {
    const broken = m.shopId && (!m.buyerId || /:(null|undefined)$/.test(m.threadKey || ""));
    if (!broken) return;
    const shop = s.shops.find((sh) => sh.id === m.shopId);
    let buyer = shop && !shop.members.includes(m.from) ? m.from : m.to && shop && !shop.members.includes(m.to) ? m.to : null;
    if (!buyer) {
      const prev = sorted.filter((x) => x !== m && x.shopId === m.shopId && x.buyerId && !/:(null|undefined)$/.test(x.threadKey || "") && String(x.date) <= String(m.date));
      buyer = prev.length ? prev[prev.length - 1].buyerId : null;
    }
    if (buyer) Object.assign(m, { buyerId: buyer, threadKey: shopThreadKey(m.shopId, buyer) });
  });
  s.messages.forEach((m) => {
    if (m.threadKey) return;
    const toShop = shopOf(m.to);
    const fromShop = shopOf(m.from);
    const studentsOnly = roleOf(m.from) !== "teacher" && roleOf(m.to) !== "teacher";
    if (studentsOnly && toShop && !toShop.members.includes(m.from)) {
      Object.assign(m, { shopId: toShop.id, buyerId: m.from, threadKey: shopThreadKey(toShop.id, m.from) });
    } else if (studentsOnly && fromShop && !fromShop.members.includes(m.to)) {
      Object.assign(m, { shopId: fromShop.id, buyerId: m.to, threadKey: shopThreadKey(fromShop.id, m.to) });
    } else {
      Object.assign(m, { shopId: null, buyerId: null, threadKey: dmThreadKey(m.from, m.to) });
    }
  });

  [...s.assignments, ...s.contents].forEach((item) => {
    if (!Array.isArray(item.attachments)) item.attachments = [];
  });
  return s;
}
