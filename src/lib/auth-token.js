// lib/auth-token.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v146: token เข้าสู่ระบบที่เซิร์ฟเวอร์เซ็นให้ตอนล็อกอิน (db/session.js) แนบไปกับทุกคำขอที่เขียนข้อมูล
//       เซิร์ฟเวอร์รู้ว่าใครกดจาก token นี้เท่านั้น
const KEY = "edumarket_auth_token";

export function getToken() {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {}
}

/** มี token และยังไม่หมดอายุ (อ่านวันหมดอายุจากตัว token · ความถูกต้องของลายเซ็นตรวจที่เซิร์ฟเวอร์) */
export function hasValidToken() {
  const token = getToken();
  if (!token) return false;
  try {
    const body = token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(body));
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

/** header สำหรับ fetch: ใส่ Authorization เมื่อมี token */
export function authHeaders(extra = {}) {
  const token = getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}
