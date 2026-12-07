// lib/accounts.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v55: ครูที่สมัครเองต้องรอแอดมินอนุมัติ (users[].approval) · บัญชีเดิม/ที่แอดมินสร้าง = อนุมัติแล้ว
// นักเรียนสมัครแล้วเข้าแอปได้ทันที ไม่ต้องมีห้องเรียน แต่เปิดร้าน/ดูบทเรียนได้เมื่อใส่รหัสห้องจากครูแล้ว

export const teacherApprovalOf = (u) => u?.approval || "approved";
export const isActiveTeacher = (u) => u?.role === "teacher" && teacherApprovalOf(u) === "approved";

/** นักเรียนที่ยังไม่ได้เข้าห้องเรียน */
export const needsClass = (user, role) => role === "student" && !user?.classId;

/** แปลงรหัสห้อง / ลิงก์เชิญ ให้เป็นรหัสตัวพิมพ์ใหญ่ */
export const classCodeOf = (text) => String(text || "").trim().split("join=").pop().split("&")[0].toUpperCase();
