// data/teacher-articles.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// เนื้อหาบทความของ "บทเรียนจากอาจารย์" ชุดตัวอย่าง (ผูกกับโพสต์ ct1–ct4 ของห้อง ม.4/1)
// บทเรียนที่อาจารย์โพสต์เองใช้ body + รูปที่อัปโหลด + การบ้าน จากฟอร์มโพสต์
//
// ชนิดของบล็อก
//   p     ย่อหน้า                         { x }
//   h     หัวข้อย่อย                       { x }
//   img   รูปถ่าย                          { src, cap }
//   flow  ภาพลำดับขั้น (ภาพประกอบ + ลูกศร)   { items: [[art, tint, label]], cap }
//   grid  การ์ดภาพประกอบ                   { items: [[art, tint, title, text]] }
//   funnel ภาพกรวย แคบลงทีละชั้น           { items: [[art, tint, label, text]], cap }
//   vs    เทียบแบบที่ควรเลี่ยงกับแบบที่ดีกว่า { bad: [h, x], good: [h, x] }
//   photoVs เทียบรูปดีกับรูปที่ยังไม่ดี       { src, bad, good }
//   ex    กล่องตัวอย่างสีฟ้า              { h, x }
//   tip   กล่องข้อคิดสีม่วง                { x }
// homework = { q, due (วันกำหนดส่ง YYYY-MM-DD), steps: [...] } แสดงท้ายบทความ นักเรียนเขียนคำตอบแล้วส่งให้อาจารย์ได้


export const TEACHER_ARTICLES = {}; // v112: เลิกใช้บทเรียนสำเร็จรูปจาก AI (ct1–ct4) แล้ว

/** ภาพหน้าปกตามหมวด (บทเรียนที่อาจารย์โพสต์เองแล้วไม่มีรูป) */
export const CATEGORY_COVER = {
  แนวคิดธุรกิจ: ["lens", "t-vio"],
  การตลาด: ["people", "t-sky"],
  "ภาพ & โปสเตอร์": ["camera", "t-vio"],
  "วิเคราะห์ & สะท้อนผล": ["bars", "t-sky"],
};

/** รวมโพสต์จาก state กับเนื้อหาบทความ: คืน { cover, image, minutes, blocks, homework } */
export function articleOf(content) {
  const known = TEACHER_ARTICLES[content.id];
  if (known && !content.editedAt) {
    // อาจารย์แก้แค่ชื่อ/หมวด: เนื้อหาบทความกับรูปเดิมยังอยู่
    // v111: การบ้านและวันกำหนดส่งอ่านจากข้อมูลจริงเท่านั้น (c.homework, c.hwDue) ไม่เติมโจทย์หรือวันส่งตัวอย่างให้
    const hw = content.homework?.trim();
    const homework = hw ? { q: hw, steps: hw === known.homework?.q ? known.homework.steps : [], due: content.hwDue || "" } : null;
    return { ...known, image: known.blocks.find((b) => b.t === "img")?.src || "", homework };
  }
  const paras = (content.body || "")
    .split(/\n\s*\n|\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => ({ t: "p", x }));
  const imgs = (content.images || []).map((src) => ({ t: "img", src, cap: "" }));
  // รูปแทรกหลังย่อหน้าแรก และกระจายระหว่างย่อหน้า
  const blocks = [];
  paras.forEach((b, i) => {
    blocks.push(b);
    if (imgs[i]) blocks.push(imgs[i]);
  });
  imgs.slice(paras.length).forEach((b) => blocks.push(b));
  const words = (content.body || "").length;
  return {
    cover: CATEGORY_COVER[content.category] || ["clip", "t-sky"],
    image: content.images?.[0] || "",
    minutes: Math.max(1, Math.round(words / 400)),
    blocks,
    homework: content.homework?.trim() ? { q: content.homework.trim(), steps: [], due: content.hwDue || "" } : null,
  };
}

/** วันกำหนดส่งแบบสั้น เช่น "14 ธ.ค." */
export const dueLabel = (due) => (due ? new Date(due + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short" }) : "");
/** เลยกำหนดส่งแล้วหรือยัง (นับถึงสิ้นวันกำหนดส่ง) */
export const isLate = (due) => Boolean(due) && new Date(due + "T23:59:59") < new Date();
