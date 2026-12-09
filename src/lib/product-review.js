// lib/product-review.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v81: นักเรียนเปิดร้านและลงขายได้เองโดยไม่ต้องรอครู แต่สินค้าที่ลงใหม่ทุกชิ้นต้องให้แอดมินตรวจก่อนขึ้นตลาดนัด
// product.review: "pending" (รอแอดมินตรวจ) | "approved" | "rejected" (ขอให้แก้ · เหตุผลอยู่ใน reviewReason)
// สินค้าเก่าที่ไม่มีค่า review = อนุมัติแล้ว

export const reviewOf = (product) => product?.review || "approved";

/** ขึ้นตลาดนัดได้ไหม (ยังไม่นับสต็อก) */
export const isProductLive = (product) => Boolean(product) && product.active !== false && reviewOf(product) === "approved";

export const REVIEW_LABEL = {
  pending: "รอแอดมินตรวจ",
  approved: "ขึ้นตลาดนัดแล้ว",
  rejected: "แอดมินขอให้แก้",
};

/** นักเรียนคนนี้ผ่านการลงขายครั้งแรกแล้วหรือยัง (ใช้พับเนื้อหาในปั้นร้าน) */
export function hasPassedSetup(data, user) {
  if (!user) return false;
  if (user.setupPassed) return true;
  // ข้อมูลก่อน v81: เคยลงขายจากปั้นร้านแล้ว และสินค้านั้นขึ้นตลาดนัดอยู่
  return (data.sellingRounds || []).some(
    (r) => r.setup?.by === user.id && reviewOf((data.products || []).find((p) => p.id === r.productId)) === "approved",
  );
}

/* v82: รับจองเปิดวันที่แอดมินอนุมัติ (= วันที่ 1) เปิดไว้ openDays วัน → ปิดรับจองวันที่ openDays
   แล้วเตรียมของ prepDays วัน → นัดรับวันถัดไป (วันที่ openDays + prepDays + 1) · วันที่เป็นเวลาไทย */
const isoDay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
const plusDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export function preorderDates(openDate, openDays, prepDays) {
  const o = Number(openDays), d = Math.max(0, Number(prepDays) || 0);
  if (!openDate || !(o >= 1)) return { closeDate: null, pickupDate: null };
  const closeDate = plusDays(openDate, o - 1);
  return { closeDate, pickupDate: plusDays(closeDate, d + 1) };
}
/** ใส่วันเปิด/ปิดรับจอง/นัดรับให้รอบขายแบบรับจอง (รอบที่ยังไม่มีวันเปิด ใช้วันนี้) */
export function stampPreorder(round, nowMs) {
  if (!round || round.saleMode !== "preorder" || !round.preorderPlan) return;
  const pp = round.preorderPlan;
  if (!(Number(pp.openDays) >= 1)) return; // รอบเก่าที่ตั้งวันนัดรับเอง ไม่แตะ
  pp.openDate = pp.openDate || isoDay(nowMs);
  const { closeDate, pickupDate } = preorderDates(pp.openDate, pp.openDays, pp.prepDays);
  pp.closeDate = closeDate;
  round.pickupDate = pickupDate;
}
