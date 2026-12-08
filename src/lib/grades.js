// lib/grades.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
/** คะแนนล่าสุดที่ครูคนนี้ให้ร้านนี้ (data.feedback เรียงใหม่สุดก่อน) หรือ null */
export const gradeOf = (data, shopId, teacherId) =>
  (data.feedback || []).find((f) => f.shopId === shopId && f.teacherId === teacherId) || null;
