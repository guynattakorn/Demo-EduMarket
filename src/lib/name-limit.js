// lib/name-limit.js
// v130: นับความยาวชื่อสินค้าแบบ "ตัวที่กินที่ในบรรทัด" — สระบน-ล่าง ไม้หันอากาศ และวรรณยุกต์ไม่นับ
// เพื่อให้ชื่อไม่เกินหนึ่งบรรทัดบนการ์ดตลาดนัด (ชุดเดียวกับ setup/core.js)
const MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/;

export const textCells = (s) => [...String(s || "")].filter((c) => !MARK.test(c)).length;

/** ตัดให้เหลือไม่เกิน max ตัว (สระ/วรรณยุกต์ที่เกาะตัวสุดท้ายยังติดไปด้วย) */
export function clipCells(s, max) {
  let n = 0;
  let out = "";
  for (const c of String(s || "")) {
    if (!MARK.test(c)) {
      if (n >= max) break;
      n += 1;
    }
    out += c;
  }
  return out;
}

/** ใช้ใน onChange: พิมพ์/วางเกินก็ตัด แต่ชื่อเก่าที่ยาวอยู่แล้วยังลบให้สั้นลงได้ */
export function limitCells(next, prev, max) {
  if (textCells(next) <= max || textCells(next) < textCells(prev)) return next;
  return textCells(prev) <= max ? clipCells(next, max) : prev;
}
