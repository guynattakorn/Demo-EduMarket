// lib/coaching.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v85: ครูไม่ให้คะแนนร้านแล้ว เปลี่ยนเป็น "Coaching Timeline" = คอมเมนต์ต่อเนื่องตามเวลา
// data.feedback[]: { id, shopId, teacherId, text, date, editedAt, snapshot, readAt, readBy }
//   snapshot = ตัวเลขร้าน ณ วันที่คอมเมนต์ (ยอดขาย กำไร % ขายแล้วกี่ชิ้น) ใช้ดูพัฒนาการหลังปรับแผน
//   readAt/readBy = ทีมร้านกด "รับทราบแล้ว" · ข้อมูลเก่ามี score อยู่ แต่ไม่แสดงตัวเลขแล้ว
import { na } from "../state/selectors.js";

/** คอมเมนต์ทั้งหมดของร้าน ใหม่สุดก่อน */
export const commentsOf = (data, shopId) =>
  (data.feedback || []).filter((f) => f.shopId === shopId && String(f.text || "").trim()).sort((x, y) => String(y.date).localeCompare(String(x.date)));

/** ตัวเลขร้าน ณ ตอนนี้ (เก็บแนบไปกับคอมเมนต์) */
export function shopSnapshot(data, shopId) {
  const s = na(data, shopId);
  return {
    revenue: Math.round(s.revenue * 100) / 100,
    profit: Math.round(s.profit * 100) / 100,
    marginPct: s.revenue > 0 ? Math.round((s.profit / s.revenue) * 100) : null,
    sold: s.sold,
  };
}

const n0 = (v) => Number(v || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 });
/** "ยอดขาย 420 บาท · กำไร 35% · ขายแล้ว 12 ชิ้น" */
export const snapshotText = (snap) =>
  snap
    ? [`ยอดขาย ${n0(snap.revenue)} บาท`, snap.marginPct != null ? `กำไร ${snap.marginPct}%` : `กำไร ${n0(snap.profit)} บาท`, `ขายแล้ว ${n0(snap.sold)} ชิ้น`].join(" · ")
    : "";

/** วันที่ล่าสุดที่ร้านมีความเคลื่อนไหว (ออเดอร์ หรือ ปรับแผน) */
export function lastActivity(data, shopId) {
  let last = "";
  for (const o of data.orders || []) if (o.shopId === shopId && String(o.date) > last) last = String(o.date);
  for (const l of data.logs || []) if (l.shopId === shopId && String(l.date) > last) last = String(l.date);
  return last;
}

/**
 * สถานะคอมเมนต์ของร้าน
 * "waiting" = ยังไม่มีคอมเมนต์ หรือร้านมีความเคลื่อนไหวหลังคอมเมนต์ล่าสุด (ครูควรดูอีกรอบ)
 * "read"    = คอมเมนต์ล่าสุด ทีมร้านกดรับทราบแล้ว
 * "sent"    = คอมเมนต์แล้ว ยังไม่รับทราบ
 */
export function commentStatus(data, shopId) {
  const latest = commentsOf(data, shopId)[0];
  if (!latest) return "waiting";
  const act = lastActivity(data, shopId);
  if (act && act > String(latest.date)) return "waiting";
  return latest.readAt ? "read" : "sent";
}

export const COMMENT_LABEL = { waiting: "รอครูคอมเมนต์", sent: "คอมเมนต์แล้ว", read: "นักเรียนอ่านแล้ว ✓" };

/** ครูคนนี้คอมเมนต์ร้านนี้ได้ไหม (ครูประจำห้องของร้าน หรือแอดมิน) */
export function canCoach(data, actor, shop) {
  if (!actor || !shop) return false;
  if (actor.role === "admin") return true;
  if (actor.role !== "teacher") return false;
  const cls = (data.classes || []).find((c) => c.id === shop.classId);
  return Boolean(cls && cls.teacherId === actor.id);
}
