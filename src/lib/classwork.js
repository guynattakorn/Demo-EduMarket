// lib/classwork.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// งานที่อาจารย์มอบหมาย แบบ Google Classroom: งานของนักเรียน (submission) มีไฟล์ที่แนบ + ข้อความถึงครู
// turnedIn === false คือแนบไฟล์ไว้แต่ยังไม่กดส่ง (ครูยังไม่เห็น) งานเก่าที่ไม่มีช่องนี้ถือว่าส่งแล้ว

// v111: due อาจเป็น ISO เต็ม (2026-12-14T00:00:00.000Z) ตัดเหลือวันที่ก่อน กัน Invalid Date
/** สิ้นวันกำหนดส่ง (เวลาไทยในเครื่อง) · รับทั้ง "YYYY-MM-DD" และ ISO เต็ม ("2026-12-10T17:00:00.000Z")
 *  v146: เดิมตัด 10 ตัวแรกของ ISO ซึ่งเป็นวันที่แบบ UTC → งานที่กำหนดส่งหลัง 07:00 เวลาไทยถูกนับเลยกำหนดเร็วไป 1 วัน */
const endOfDay = (due) => {
  const s = String(due || "").trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00`) : new Date(s);
  if (Number.isNaN(d.getTime())) return NaN;
  d.setHours(23, 59, 59, 999);
  return d.getTime();
};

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

/** v102: เรียงห้องตามเลขจริง ม.<ชั้น>/<ห้อง> เช่น ม.1/2 → ม.4/1 → ม.4/2 → ม.4/10 → ม.5/1 (ชื่อที่ไม่มีรูปแบบนี้ต่อท้าย เรียงตามตัวอักษรไทย) */
const levelOf = (name) => {
  const m = String(name || "").match(/ม\.?\s*(\d+)\s*\/\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
};
export function sortClasses(classes) {
  return [...(classes || [])].sort((x, y) => {
    const a = levelOf(x.name), b = levelOf(y.name);
    if (a && b) return a[0] - b[0] || a[1] - b[1] || String(x.name).localeCompare(String(y.name), "th");
    if (a) return -1;
    if (b) return 1;
    return String(x.name || "").localeCompare(String(y.name || ""), "th");
  });
}

/** ห้องที่ครูเลือกล่าสุด (จำไว้ใน sessionStorage สลับแท็บแล้วไม่เด้งกลับห้องแรก) */
const CLASS_KEY = "edumarket_teacher_class";
export const lastClass = () => {
  try {
    return sessionStorage.getItem(CLASS_KEY) || "";
  } catch {
    return "";
  }
};
export const rememberClass = (id) => {
  try {
    sessionStorage.setItem(CLASS_KEY, id || "");
  } catch {}
};
