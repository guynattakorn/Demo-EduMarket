// lib/deals.js
// v61: ข้อความโปรโมชันที่คนซื้อเห็น ใช้ร่วมกันทั้งการ์ดในตลาดนัด หน้าโพสต์ ร้าน และหน้าสั่งซื้อ
// มี 2 แบบเท่านั้น (ไม่มีโค้ดส่วนลด):
//   discount = ลดราคาสินค้าที่เลือก (ราคาใหม่ขึ้นทันที)
//   voucher  = ซื้อครบ N ชิ้นในร้านนี้ ลดให้เองตอนสั่งซื้อ (ไม่ต้องเก็บหรือกรอกอะไร)
//              ข้อมูลเก่าที่ตั้งเป็น "ซื้อครบ X บาท" (minSpend) ยังใช้ได้
import { livePromotions, productPricing } from "./pricing.js";
import { Nt } from "../utils/format.js";

export const offText = (p) => (p.discountType === "percent" ? `ลด ${Number(p.value)}%` : `ลด ${Nt(Number(p.value))} บาท`);

/** เงื่อนไขของโปรซื้อครบ */
export const voucherNeedText = (p) => (Number(p.minQty) > 0 ? `ซื้อครบ ${Nt(Number(p.minQty))} ชิ้น` : `ซื้อครบ ${Nt(Number(p.minSpend) || 0)} บาท`);
export const voucherText = (p) => `${voucherNeedText(p)} ${offText(p)}`;

/** ยังขาดอีกเท่าไรถึงจะได้โปรซื้อครบ (ข้อความสั้น) */
export function voucherGapText(p, qty, subtotal) {
  if (Number(p.minQty) > 0) return `อีก ${Nt(Math.max(0, Number(p.minQty) - qty))} ชิ้น`;
  return `อีก ${Nt(Math.max(0, (Number(p.minSpend) || 0) - subtotal))} บาท`;
}

/** โปรโมชันทั้งหมดที่ใช้กับสินค้าชิ้นนี้ได้ตอนนี้ [{ id, kind, text }] */
export function dealsOf(data, product, pricing = productPricing(data, product)) {
  const out = [];
  if (pricing.discount > 0) out.push({ id: pricing.promo?.id || "discount", kind: "discount", text: `ลด ${pricing.promo?.discountType === "percent" ? `${Number(pricing.promo.value)}%` : `${Nt(pricing.discount)} บาท`}` });
  for (const v of livePromotions(data, product.shopId).filter((p) => p.type === "voucher")) out.push({ id: v.id, kind: "voucher", text: voucherText(v) });
  return out;
}
