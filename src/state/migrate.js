// state/migrate.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { DEFAULT_BOOTHS, DEFAULT_OPEN_HOURS, SAMPLE_PRODUCT_IMAGES, dmThreadKey, leadDaysOf, shopThreadKey } from "../config/constants.js";
import { Mn } from "../data/seed.js";
import { addExtraCatalog, addMarketExtras, addSamplePromotions } from "../data/market-shops.js";
import { addSampleSellingRounds, enrichExistingRounds } from "../data/sample-rounds.js";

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

  // ร้านตัวอย่างชุดใหม่ (8 ร้าน) — เติมครั้งเดียวให้ข้อมูลเก่าที่ยังไม่มี
  if (!s.marketShopsV1 && Array.isArray(s.shops) && Array.isArray(s.products)) {
    addMarketExtras(s);
    s.marketShopsV1 = true;
  }

  // สินค้าเพิ่มเติม 20 ชิ้นพร้อมภาพถ่ายจริง (p7–p26) — เติมครั้งเดียว
  if (!s.extraCatalogV1 && Array.isArray(s.shops) && Array.isArray(s.products)) {
    addExtraCatalog(s);
    s.extraCatalogV1 = true;
  }

  // โปรโมชันตัวอย่าง — เติมครั้งเดียวเฉพาะตอนที่ยังไม่มีโปรโมชันเลย
  if (!s.marketPromosV1 && Array.isArray(s.promotions)) {
    if (s.promotions.length === 0) addSamplePromotions(s);
    s.marketPromosV1 = true;
  }

  // ข้อมูลรอบขายตัวอย่างสำหรับ Learning Loop (พร้อมขาย 2 รอบ + พรีออเดอร์) — เติมครั้งเดียว
  if (!s.sellingRoundsV1 && Array.isArray(s.sellingRounds)) {
    addSampleSellingRounds(s);
    s.sellingRoundsV1 = true;
  }

  // เติม funnel & audienceCheck ให้รอบขายตัวอย่างเดิม (v2 — idempotent)
  if (!s.sellingRoundsV2 && Array.isArray(s.sellingRounds)) {
    enrichExistingRounds(s);
    s.sellingRoundsV2 = true;
  }

  // เติมเบอร์โทร เพศ และระดับชั้นให้ผู้ใช้เดิมที่ยังไม่มี (ดึงระดับชั้นจากชื่อห้อง ม.1-ม.6 อัตโนมัติ)
  const defaultDemoMeta = {
    student1: { gender: "F", grade: "ม.4", phone: "081-234-5601" },
    student2: { gender: "M", grade: "ม.4", phone: "081-234-5602" },
    student3: { gender: "F", grade: "ม.4", phone: "081-234-5603" },
    student4: { gender: "M", grade: "ม.5", phone: "081-234-5604" },
    student5: { gender: "F", grade: "ม.4", phone: "081-234-5605" },
    student6: { gender: "M", grade: "ม.4", phone: "081-234-5606" },
    student7: { gender: "F", grade: "ม.5", phone: "081-234-5607" },
    student8: { gender: "M", grade: "ม.5", phone: "081-234-5608" },
    student9: { gender: "F", grade: "ม.6", phone: "081-234-5609" },
    student10: { gender: "M", grade: "ม.6", phone: "081-234-5610" },
    student11: { gender: "F", grade: "ม.3", phone: "081-234-5611" },
    student12: { gender: "M", grade: "ม.3", phone: "081-234-5612" },
    teacher1: { gender: "F", phone: "089-100-0001" },
    teacher2: { gender: "M", phone: "089-100-0002" },
    admin1: { gender: "M", phone: "089-999-0000" },
  };
  const classNameMap = new Map((s.classes || []).map((c) => [c.id, c.name || ""]));
  (s.users || []).forEach((u) => {
    const demo = defaultDemoMeta[u.id];
    if (!u.gender && demo?.gender) u.gender = demo.gender;
    if (!u.phone && demo?.phone) u.phone = demo.phone;
    if (!u.grade && u.role === "student") {
      const cname = classNameMap.get(u.classId) || "";
      const match = cname.match(/ม\.[1-6]/);
      u.grade = match ? match[0] : demo?.grade || null;
    }
  });

  s.shops.forEach((shop, index) => {
    if (!Array.isArray(shop.members)) shop.members = [];
    if (shop.boothLocation === undefined)
      shop.boothLocation = DEFAULT_BOOTHS[shop.id] || `บูธ ${String.fromCharCode(65 + (index % 26))}${index + 1} ลานกิจกรรม`;
    if (shop.openHours === undefined) shop.openHours = DEFAULT_OPEN_HOURS;
    if (shop.ownerId === undefined) shop.ownerId = shop.members[0] || null;
  });

  s.products.forEach((p) => {
    if (p.active === undefined) p.active = true;
    // "พรีออเดอร์" (preorder) became a delivery lead time in days
    if (p.leadDays === undefined) p.leadDays = leadDaysOf(p);
    delete p.preorder;
    // Sample products get a real photo once (never over an uploaded photo)
    const sample = SAMPLE_PRODUCT_IMAGES[p.id];
    if (sample && (!p.image || p.image === "")) p.image = sample.image;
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
