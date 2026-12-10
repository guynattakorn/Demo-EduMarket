// components/Avatar.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// รูปโปรไฟล์ / โลโก้ร้าน / รูปสินค้าสำรอง แบบตัวอักษรย่อ (แทนอีโมจิเดิม)
// v147: บัญชีที่มีรูป (users.avatar เป็นลิงก์รูป) โชว์รูป · ไม่มีรูป = ตัวอักษรย่อเหมือนเดิม
import { useContext } from "react";
import { Yp } from "../state/context.js";

const PREFIXES = /^(คุณครู|ครู|อาจารย์|อ\.|คุณ|ร้าน|ชมรม)\s*/;
// v111: ตัดอักขระที่มองไม่เห็น (zero-width, BOM) ออกก่อน · ชื่อที่มีตัวไทยใช้พยัญชนะไทยตัวแรกเสมอ
// (กันกรณี "ครูพลอย" แสดงเป็นตัวอังกฤษ เช่น W เมื่อชื่อมีอักษรละตินหรืออักขระแปลกปนอยู่ข้างหน้า)
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;
const THAI_CONSONANT = /[\u0E01-\u0E2E]/;
const LETTER = /[\p{L}\p{N}]/u;

/** ตัวอักษรย่อจากชื่อ: "ครูพลอย" → "พ", "เบล" → "บ", "mint" → "M" */
export function initialOf(name = "") {
  let s = String(name ?? "").replace(INVISIBLE, "").trim();
  for (let i = 0; i < 2; i++) {
    const stripped = s.replace(PREFIXES, "");
    if (!stripped || stripped === s) break;
    s = stripped;
  }
  const chars = Array.from(s);
  const thai = chars.find((ch) => THAI_CONSONANT.test(ch));
  if (thai) return thai;
  const ch = chars.find((c) => LETTER.test(c)) || "?";
  return ch.toUpperCase();
}

/** วงกลมตัวอักษรย่อของผู้ใช้ */
/** สีพื้นของรูปย่อตามชื่อ: แต่ละคนได้โทนอ่อนประจำตัว (เขียว ฟ้า ม่วง ส้ม เหลือง) */
const avTone = (name = "") => "av-" + ([...String(name)].reduce((n, ch) => n + ch.codePointAt(0), 0) % 5);

const isImg = (s) => typeof s === "string" && /^(\/|https?:\/\/|data:image\/)/.test(s);

/** id = รหัสผู้ใช้ (ใช้หารูปล่าสุดจากข้อมูลแอป) · ไม่ส่ง id = ตัวอักษรย่อจากชื่อ */
export function Avatar({ name, id, size = "", className = "" }) {
  const ctx = useContext(Yp);
  const src = id ? ctx?.data?.users?.find((u) => u.id === id)?.avatar : null;
  if (isImg(src))
    return (
      <span className={["avatar", "avatar-initial", "has-img", size, className].filter(Boolean).join(" ")} aria-hidden="true">
        <img src={src} alt="" loading="lazy" decoding="async" />
      </span>
    );
  return (
    <span className={["avatar", "avatar-initial", avTone(name), size, className].filter(Boolean).join(" ")} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}

/** โลโก้ร้าน: สี่เหลี่ยมตัวอักษรย่อ สีพื้นตามโทนที่ร้านเลือก */
export function ShopLogo({ shop, size = "", className = "" }) {
  if (shop?.logo)
    return (
      <span className={["shop-logo", "has-img", size, className].filter(Boolean).join(" ")} aria-hidden="true">
        <img src={shop.logo} alt="" />
      </span>
    );
  return (
    <span className={["shop-logo", "tone-" + (shop?.color || "lime"), size, className].filter(Boolean).join(" ")} aria-hidden="true">
      {initialOf(shop?.name || "ร")}
    </span>
  );
}
