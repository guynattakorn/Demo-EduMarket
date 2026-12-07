// lib/classwork.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// งานที่อาจารย์มอบหมาย แบบ Google Classroom: งานของนักเรียน (submission) มีไฟล์ที่แนบ + ข้อความถึงครู
// turnedIn === false คือแนบไฟล์ไว้แต่ยังไม่กดส่ง (ครูยังไม่เห็น) งานเก่าที่ไม่มีช่องนี้ถือว่าส่งแล้ว

const endOfDay = (due) => new Date(`${due}T23:59:59`).getTime();

export const workOf = (data, assignmentId, userId) => data.submissions.find((s) => s.assignmentId === assignmentId && s.userId === userId);
export const isTurnedIn = (sub) => Boolean(sub) && sub.turnedIn !== false;
export const isPastDue = (due) => Boolean(due) && endOfDay(due) < Date.now();
export const isGraded = (sub) => isTurnedIn(sub) && sub.score !== undefined;
export const turnedInLate = (asg, sub) => isTurnedIn(sub) && Boolean(asg.due) && new Date(sub.date).getTime() > endOfDay(asg.due);

/** สถานะงาน: key: todo / missing / done · [สี, ข้อความ] ใช้กับ status-chip */
export function workStatus(asg, sub) {
  const pts = asg.points || 100;
  if (isGraded(sub)) return { key: "done", color: "green", label: `ได้ ${sub.score}/${pts}` };
  if (isTurnedIn(sub)) return { key: "done", color: "green", label: turnedInLate(asg, sub) ? "ส่งแล้ว (ช้า)" : "ส่งแล้ว" };
  if (isPastDue(asg.due)) return { key: "missing", color: "red", label: "เลยกำหนด" };
  return { key: "todo", color: "yellow", label: "ยังไม่ส่ง" };
}
