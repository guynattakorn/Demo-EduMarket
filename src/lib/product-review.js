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
