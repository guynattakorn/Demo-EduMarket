// lib/promptpay.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ข้อความ QR พร้อมเพย์ (Thai QR Payment / EMVCo) ใส่ยอดเงินในตัว สร้างในเครื่อง ไม่ผ่านผู้ให้บริการใด
// เงินโอนเข้าบัญชีพร้อมเพย์ของร้านโดยตรง แอปไม่ได้ถือเงิน

/** เบอร์ตัวอย่างของร้านในข้อมูลสาธิต: ไม่มีบัญชีจริง แอปธนาคารจะโอนไม่ได้ */
export const DEMO_PROMPTPAY = "0000000000";

const tlv = (tag, value) => tag + String(value.length).padStart(2, "0") + value;

function crc16(s) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** รับได้: เบอร์มือถือ 10 หลัก (ขึ้นต้น 0) หรือเลข e-Wallet 15 หลัก · ไม่รับเลขบัตรประชาชน (เพื่อความเป็นส่วนตัวของนักเรียน) */
export function promptpayKind(id) {
  const d = String(id || "").replace(/\D/g, "");
  if (/^0\d{9}$/.test(d)) return "phone";
  if (/^\d{15}$/.test(d)) return "ewallet";
  return null;
}

export const isDemoPromptpay = (id) => String(id || "").replace(/\D/g, "") === DEMO_PROMPTPAY;

/** แสดงผลแบบปิดบางส่วน เช่น 08x-xxx-1234 */
export function maskPromptpay(id) {
  const d = String(id || "").replace(/\D/g, "");
  if (!d) return "";
  if (isDemoPromptpay(d)) return "000-000-0000 (เบอร์ตัวอย่าง)";
  return d.length === 10 ? `${d.slice(0, 2)}x-xxx-${d.slice(6)}` : `xxxx-xxxx-${d.slice(-4)}`;
}

/** ข้อความ QR พร้อมเพย์แบบมียอดเงิน (dynamic) */
export function promptpayPayload(id, amount) {
  const d = String(id || "").replace(/\D/g, "");
  const kind = promptpayKind(d);
  if (!kind) throw new Error("เลขพร้อมเพย์ไม่ถูกต้อง");
  const account = kind === "phone" ? tlv("01", "0066" + d.slice(1)) : tlv("03", d);
  const amt = Number(amount);
  let s =
    tlv("00", "01") +
    tlv("01", amt > 0 ? "12" : "11") +
    tlv("29", tlv("00", "A000000677010111") + account) +
    tlv("53", "764") +
    (amt > 0 ? tlv("54", amt.toFixed(2)) : "") +
    tlv("58", "TH");
  s += "6304";
  return s + crc16(s);
}
