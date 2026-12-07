// lib/phone.js
// v63: เบอร์โทรของผู้ใช้ (กรอกตอนสมัคร แก้ได้ในโปรไฟล์) ใช้กับปุ่มโทรในแชท
export const cleanPhone = (s) => String(s || "").replace(/\D/g, "").slice(0, 10);
/** เบอร์มือถือ/บ้านไทย ขึ้นต้น 0 ยาว 9–10 หลัก */
export const isPhone = (s) => /^0\d{8,9}$/.test(cleanPhone(s));
export const formatPhone = (s) => {
  const d = cleanPhone(s);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d.length === 9 ? `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}` : d;
};
export const phoneOfUser = (data, id) => {
  const p = data.users.find((u) => u.id === id)?.phone;
  return isPhone(p) ? cleanPhone(p) : "";
};
