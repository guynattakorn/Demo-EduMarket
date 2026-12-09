// lib/shop-verify.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v52: ร้านต้องยืนยันตัวตนกับครู และครูหรือแอดมินต้องกดอนุมัติก่อน ร้านถึงจะเปิดขายได้
// shop.approval: "pending" (ส่งข้อมูลแล้ว รอตรวจ) | "approved" | "rejected" · ไม่มีค่า = ยังไม่ได้ส่งข้อมูล
// shop.verify: { realName, room, studentNo, payName, promptpay, payOwner, submittedBy, submittedAt, reviewedBy, reviewedAt, reason }

// v81: เลิกใช้การอนุมัติร้านแล้ว ทุกร้านถือว่าเปิดได้ (ค่า shop.approval เก่ายังอยู่ในข้อมูล แต่ไม่มีผล)
export const approvalOf = () => "approved";
// ร้านเก่าที่ไม่มีค่า approval = อนุมัติแล้ว (ข้อมูลก่อน v52) · v78: ร้านที่สร้างใหม่ได้ "none" จนกว่าจะส่งข้อมูลและครูอนุมัติ
// v81: ร้านเปิดได้เลยโดยไม่ต้องรอครู (สินค้าแต่ละชิ้นให้แอดมินตรวจแทน · lib/product-review.js)
export const isShopOpen = (shop) => Boolean(shop);

/** ครูประจำห้องของร้าน หรือแอดมิน เป็นคนอนุมัติได้ */
export function canReviewShop(data, user, shop) {
  if (!user || !shop) return false;
  if (user.role === "admin") return true;
  if (user.role !== "teacher") return false;
  return data.classes.some((c) => c.id === shop.classId && c.teacherId === user.id);
}

export const APPROVAL_LABEL = {
  none: "ยังไม่ได้ยืนยันตัวตน",
  pending: "รอครูอนุมัติ",
  approved: "อนุมัติแล้ว",
  rejected: "ครูขอให้แก้ข้อมูล",
};

export const PAY_OWNER = {
  self: "บัญชีของนักเรียนเอง",
  parent: "บัญชีของผู้ปกครอง",
};
