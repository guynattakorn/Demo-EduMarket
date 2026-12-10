// config/constants.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`

/** คีย์ localStorage ของ state ทั้งแอป (v78: เป็นแคชในเครื่องเท่านั้น ซิงก์ผ่าน src/lib/sync.js) */
export const Gu = "edu-marketplace-classroom-v2";

/** คู่มือเสริม (iframe) ที่เปิดจากหน้า "ปั้นร้าน" */
export const Ea = [
  { id: "profit-cost", title: "กำไรและต้นทุน", subtitle: "ต้นทุนต่อชิ้น ผลของสินค้าชำรุด และจุดคุ้มทุน", icon: "coin", color: "lime", src: "lessons/cost.html" },
  { id: "stock-plan", title: "การวางแผนสต็อก", subtitle: "ความต้องการซื้อแต่ละวัน การผลิตเกิน และการผลิตขาด", icon: "box", color: "lime", src: "lessons/stock.html" },
];

export const completedLessons = (progress = []) =>
  Ea.filter((lesson) => progress.includes(lesson.id)).length;

/** จุดนัดรับในโรงเรียนแบบสำเร็จรูป */
export const vl = ["โรงอาหารกลาง", "ศาลาหน้าเสาธง", "หน้าห้องพักครู", "ใต้ตึกเรียน 3"];

/** รอบเวลานัดรับแบบสำเร็จรูป */
export const ls = ["10:30", "12:00", "16:00"];

/** v92: หมวดหมู่สินค้า (แถบหมวดในตลาดนัด: ทั้งหมด + หมวดเหล่านี้) ชื่อสั้นให้อ่านง่าย */
// v145: ตัดหมวด "ของใช้" ออก (สินค้าเก่าในหมวดนี้ไปอยู่ "อื่นๆ" อัตโนมัติผ่าน normalizeCategory)
export const CATEGORIES = ["อาหาร", "ของกินเล่น", "เครื่องดื่ม", "ขนม", "เครื่องเขียน", "งานฝีมือ", "อื่นๆ"];
/** ชื่อหมวดเก่า → หมวดใหม่ */
const LEGACY_CAT = {
  "อาหารจานเดียว/ตามสั่ง": "อาหาร",
  "ของกินเล่น/ของทอด": "ของกินเล่น",
  "ขนม/เบเกอรี่": "ขนม",
  น้ำ: "เครื่องดื่ม",
  แฮนด์เมด: "งานฝีมือ",
};

/** v67: ความยาวสูงสุดตอนลงโพสต์ ให้การ์ดทุกใบหน้าตาเท่ากัน (ชื่อ 2 บรรทัดพอดี) */
/* v83: รับจองแบบไม่กำหนดจำนวนสูงสุด = product.noCap (สต็อกตั้งไว้สูงมาก ให้การเช็กสต็อกเดิมยังใช้ได้) */
export const NO_CAP_STOCK = 99999;
export const isNoCap = (p) => Boolean(p && p.noCap);
/* v130: ชื่อสินค้าไม่เกิน 20 ตัวอักษร ให้อยู่บรรทัดเดียวบนการ์ดตลาดนัด บล็อกทุกใบจึงสูงเท่ากัน
   นับเฉพาะตัวที่กินที่ในบรรทัด (สระบน-ล่างและวรรณยุกต์ไม่นับ) · NAME_MAX = เพดานจำนวนอักขระดิบกันวางข้อความยาว */
export const NAME_CELLS = 20;
export const NAME_MAX = 60;
export const DESC_MAX = 300;

/** หมวดของสินค้า — สินค้าเก่าที่ยังเป็นหมวดเดิม (อาหาร / น้ำ / ขนม / อาหาร & เครื่องดื่ม ฯลฯ) จัดเข้าหมวดใหม่จากชื่อสินค้า */
export function categoryOf(p) {
  const cat = p?.category || "";
  if (LEGACY_CAT[cat]) return LEGACY_CAT[cat];
  if (CATEGORIES.includes(cat)) return cat;
  if (!/อาหาร|เครื่องดื่ม|ขนม|น้ำ/.test(cat)) return "อื่นๆ";
  const name = p?.name || "";
  if (/ทอด|ฟราย|ป๊อป|ลูกชิ้น|ไส้กรอก|ปอเปี๊ยะ|ขนมจีบ|เกี๊ยว|มันฝรั่ง|ข้าวเกรียบ|นักเก็ต|ไก่จ๊อ|ทาโกะ/.test(name)) return "ของกินเล่น";
  if (/น้ำ(?!พริก)|ชา|กาแฟ|นม(?!ปัง)|โซดา|โกโก้|สมูท|ปั่น|ลาเต้|เครื่องดื่ม/.test(name)) return "เครื่องดื่ม";
  if (/ขนม|คุกกี้|เค้ก|บราวนี|ครัวซองต์|มัฟฟิน|วาฟเฟิล|โดนัท|ปัง|ทาร์ต|พุดดิ้ง|เยลลี่|ไอศกรีม|ข้าวเหนียวมะม่วง|ผลไม้|แตงโม|สังขยา/.test(name)) return "ขนม";
  return "อาหาร";
}

/** จุดนัดเจอในโรงเรียน (ตัวเลือกสำเร็จรูป + "อื่นๆ (ระบุเอง)") */
export const MEETUP_POINTS = vl;
export const CUSTOM_OPTION = "__custom__";

/** รอบเวลานัดรับ */
export const PICKUP_TIMES = [
  { value: "07:30", label: "ก่อนเข้าเรียน 07:30" },
  { value: "10:30", label: "พักเช้า 10:30" },
  { value: "12:00", label: "พักเที่ยง 12:00" },
  { value: "16:00", label: "หลังเลิกเรียน 16:00" },
];
export const timeLabel = (value) => PICKUP_TIMES.find((t) => t.value === value)?.label || value;
/** v146: เวลาพร้อมหน่วย "น." เฉพาะเมื่อลงท้ายด้วยตัวเลขเวลา (กัน "นัดเวลาในแชท น." / "12:10 น. น.") */
export const timeText = (value) => {
  const label = String(timeLabel(value) ?? "").trim().replace(/\s*น\.?\s*$/, "");
  return /\d{1,2}[:.]\d{2}$/.test(label) ? `${label} น.` : label;
};

/** วิธีรับของภายในโรงเรียน */
export const PICKUP_TYPES = {
  booth: { label: "รับที่บูธ", short: "รับที่บูธ", icon: "store" },
  meetup: { label: "นัดเจอในโรงเรียน", short: "นัดเจอ", icon: "users" },
};

/** ค่าเริ่มต้นของบูธ/เวลาเปิดร้าน */
export const DEFAULT_BOOTHS = {
  s1: "ลานอเนกประสงค์",
  s2: "หน้าโรงอาหาร",
  s3: "ใต้ตึกเรียน 3",
};
export const DEFAULT_OPEN_HOURS = "พักเที่ยง 12:00–13:00 น.";

/** สถานะคำสั่งซื้อ (Phase 3) */
// v51: เหลือ 3 ขั้น รับออเดอร์ -> ทำเสร็จ -> ส่งมอบ (ออเดอร์เก่าที่เป็น preparing นับเป็นขั้นรับออเดอร์)
export const ORDER_STEPS = [
  { status: "confirmed", also: ["preparing"], label: "รับออเดอร์" },
  { status: "ready", label: "ทำเสร็จ" },
  { status: "delivered", label: "ส่งมอบ" },
];
export const ORDER_STATUS = {
  awaiting: { label: "รอร้านค้ายืนยัน", color: "yellow" },
  confirmed: { label: "รับออเดอร์แล้ว", color: "blue" },
  preparing: { label: "รับออเดอร์แล้ว", color: "blue" },
  ready: { label: "ทำเสร็จแล้ว", color: "lime" },
  delivered: { label: "ส่งมอบแล้ว", color: "green" },
  cancelled: { label: "ยกเลิกแล้ว", color: "red" },
};
export const ACTIVE_ORDER_STATUSES = ["awaiting", "confirmed", "preparing", "ready"];

/** Thread key ของห้องแชท: ร้านค้า + ผู้ซื้อ หรือ แชทตรงระหว่าง 2 คน */
export const shopThreadKey = (shopId, buyerId) => `shop:${shopId}:${buyerId}`;
export const dmThreadKey = (a, b) => `dm:${[a, b].sort().join(":")}`;

/** รูปถ่ายจริงของสินค้าตัวอย่าง (assets/products, ที่มาใน CREDITS.md) — ใส่ให้เฉพาะสินค้าตัวอย่างที่ยังไม่เคยมีรูป */
export const SAMPLE_PRODUCT_IMAGES = {
  p1: { name: "แซนด์วิชไข่ อิ่มก่อนเรียน", image: "/assets/products/sandwich.jpg" },
  p2: { name: "กำไลลูกปัด สีของเธอ", image: "/assets/products/bracelet.jpg" },
  p3: { name: "สมุดโน้ต ไอเดียเล็ก ๆ", image: "/assets/products/notebook.jpg" },
  p4: { name: "ส้มสดใส น้ำส้มคั้น", image: "/assets/products/orange-juice.jpg" },
  p5: { name: "สติกเกอร์ วันเรียนแสนดี", image: "/assets/products/stickers.jpg" },
  p6: { name: "บราวนี ช็อกเต็มคำ", image: "/assets/products/brownie.jpg" },
  p7: { name: "เค้กกล้วยหอมทองครีมชีส", image: "/assets/products/banana-cake.jpg" },
  p8: { name: "คุกกี้ข้าวโอ๊ตแครนเบอร์รี่", image: "/assets/products/oatmeal-cookie.jpg" },
  p9: { name: "ขนมปังปิ้งสังขยาใบเตยแท้", image: "/assets/products/pandan-toast.jpg" },
  p10: { name: "จานรองแก้วเรซิ่น ลายหินอ่อนทอง", image: "/assets/products/resin-coaster.jpg" },
  p11: { name: "กริ๊บต๊อก (Griptok) ลายท้องฟ้าคราม", image: "/assets/products/sky-griptok.jpg" },
  p12: { name: "พวงกุญแจชิบะดินโพลิเมอร์", image: "/assets/products/cactus-clay.jpg" },
  p13: { name: "ชีทสรุปชีวะ ม.4: เซลล์และพันธุศาสตร์", image: "/assets/products/colored-pencils.jpg" },
  p14: { name: "ชีทสรุปเคมี: ตารางธาตุและพันธะเคมี", image: "/assets/products/highlighter.jpg" },
  p15: { name: "แพลนเนอร์รายเดือน B5 พิมพ์สี่สี", image: "/assets/products/notebook.jpg" },
  p16: { name: "เซ็ตกระดาษโน้ต Memo Pad ลายเบเกอรี่", image: "/assets/products/bookmark.jpg" },
  p17: { name: "ชานมไต้หวันบราวน์ชูการ์ไข่มุก", image: "/assets/products/brown-sugar-boba.jpg" },
  p18: { name: "ชาเขียวมะลิส้มยูซุสดชื่น", image: "/assets/products/yuzu-green-tea.jpg" },
  p19: { name: "นมสดสตอเบอร์รี่เกาหลี", image: "/assets/products/strawberry-milk.jpg" },
  p20: { name: "เคสใส่ยาดมหงส์ไทย ไหมพรมรูปเป็ด", image: "/assets/products/duck-inhaler-case.jpg" },
  p21: { name: "พวงกุญแจดอกทิวลิปไหมพรม", image: "/assets/products/tulip-keychain.jpg" },
  p22: { name: "กระเป๋าเหรียญไหมพรมถักมีซับใน", image: "/assets/products/crochet-basket.jpg" },
  p23: { name: "วาฟเฟิลช็อกโกแลตชิป กรอบนอกนุ่มใน", image: "/assets/products/choc-waffle.jpg" },
  p24: { name: "ซอฟต์คุกกี้สมอร์ ช็อกมาร์ชแมลโลว์", image: "/assets/products/smores-cookie.jpg" },
  p25: { name: "ปังกระเทียมครีมชีส เกาหลีโฮมเมด", image: "/assets/products/garlic-cream-bread.jpg" },
  p26: { name: "พวงกุญแจหัวใจไหมพรม มินิมอล", image: "/assets/products/tote-bag.jpg" },
};

/** เวลาเตรียมของ: สินค้าพร้อมส่งมอบภายในกี่วันหลังสั่ง (0 = พร้อมส่งทันที). ข้อมูลเก่าที่เป็น "พรีออเดอร์" = 1 วัน */
export const MAX_LEAD_DAYS = 30;
export const leadDaysOf = (p) => {
  const n = Number(p?.leadDays);
  if (Number.isFinite(n) && n >= 0) return Math.min(MAX_LEAD_DAYS, Math.round(n));
  return p?.preorder ? 1 : 0;
};
export const deliveryLabel = (p) => {
  const n = leadDaysOf(p);
  return n === 0 ? "พร้อมส่งทันที" : n === 1 ? "ส่งมอบพรุ่งนี้" : `ส่งมอบใน ${n} วัน`;
};
/** วันที่พร้อมส่งมอบ (ISO) นับจาก from */
export const readyByDate = (days, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

