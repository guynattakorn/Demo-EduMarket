// components/PromoChips.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v61: ไม่มีโค้ดส่วนลดแล้ว เหลือโปร "ซื้อครบกี่ชิ้นลด" ที่ลดให้เองตอนสั่งซื้อ (ไม่ต้องเก็บหรือกรอก)
import { livePromotions } from "../lib/pricing.js";
import { offText, voucherText } from "../lib/deals.js";
import { Q } from "../state/context.js";

export const promoValueText = offText;

/** ป้ายโปรซื้อครบของร้าน (ใช้ในหน้าร้าน) */
export function PromoChips({ shopId }) {
  const { data } = Q();
  const promos = livePromotions(data, shopId).filter((p) => p.type === "voucher");
  if (!promos.length) return null;
  return (
    <div className="promo-chips">
      {promos.map((p) => (
        <span className="promo-chip voucher" key={p.id}>
          {voucherText(p)} <small>ลดให้เองตอนสั่ง</small>
        </span>
      ))}
    </div>
  );
}
