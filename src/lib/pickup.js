// lib/pickup.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v60: ร้านเป็นคนกำหนดจุดนัดรับในโพสต์ (product.pickupPlace + product.pickupSlots)
//      ลูกค้าไม่ได้เลือกสถานที่เอง แค่เลือกช่วงเวลาที่ร้านเปิดให้รับ
//      โพสต์เก่าที่ยังไม่ระบุ = ใช้บูธของร้าน (shop.boothLocation) และเวลาเปิดร้าน (shop.openHours)

/** ช่วงเวลานัดรับที่ร้านเลือกได้ในโพสต์ -> เวลาที่บันทึกในออเดอร์ */
export const SLOT_TIMES = {
  ก่อนเข้าเรียน: "07:30",
  พักเช้า: "10:30",
  พักเที่ยง: "12:00",
  หลังเลิกเรียน: "16:00",
};
export const SLOT_NAMES = Object.keys(SLOT_TIMES);

/** เวลาแรกในข้อความเวลาเปิดร้าน เช่น "พักเที่ยง 12:00–13:00 น." -> "12:00" */
const firstTime = (text) => String(text || "").match(/\d{1,2}[:.]\d{2}/)?.[0]?.replace(".", ":") || "";

/** ข้อมูลนัดรับของโพสต์: สถานที่ + ช่วงเวลาที่เลือกได้ */
export function pickupOf(product, shop) {
  // v86: ร้านตั้งได้หลายจุด (product.pickupPlaces) ลูกค้าเลือก 1 จุดตอนสั่งซื้อ
  const listed = (product?.pickupPlaces?.length ? product.pickupPlaces : [product?.pickupPlace]).map((x) => String(x || "").trim()).filter(Boolean);
  const places = listed.length ? [...new Set(listed)] : [String(shop?.boothLocation || "").trim()].filter(Boolean);
  const place = places.join(" / ");
  const named = (product?.pickupSlots || []).filter(Boolean);
  const times = named.length
    ? named.map((name) => ({ name, value: SLOT_TIMES[name] || firstTime(name) || name, label: SLOT_TIMES[name] ? `${name} ${SLOT_TIMES[name]}` : name }))
    : shop?.openHours
      ? [{ name: shop.openHours, value: firstTime(shop.openHours) || "12:00", label: shop.openHours }]
      : [];
  return { place, places, times, fromShop: !listed.length };
}

/** ข้อความสั้นสำหรับการ์ดสินค้า */
export const pickupShort = (product, shop) => pickupOf(product, shop).place;
