// pages/LearnPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// แท็บ "การบ้าน" ของนักเรียน: รายการงานที่อาจารย์โพสต์ (กดแล้วเป็นหน้างานโล่ง ๆ แบบ Google Classroom)
// v47: บทความที่มีงานผูกอยู่ไม่ขึ้นเป็นแถวแยกแล้ว เนื้อหาอยู่ในไฟล์แนบ (ใบความรู้ PDF) ของงานนั้น
// ตั้งร้าน/ลงขายสินค้าใหม่ และขายอีกรอบ ย้ายไปอยู่ในร้านของฉันแล้ว (ปุ่ม "เพิ่มสินค้า" และแท็บ "สินค้า")
import { RoadRow } from "../components/SetupRoad.jsx";
import { AnnounceMedia } from "../modals/AnnounceModal.jsx";
import { Icon } from "../components/ui.jsx";
import { articleOf, dueLabel, isLate } from "../data/teacher-articles.js";
import { workOf, workStatus } from "../lib/classwork.js";
import { Q } from "../state/context.js";
import { timeAgo } from "../utils/format.js";

/** ภาพประกอบของการบ้านจากอาจารย์ ตามหมวดที่อาจารย์เลือกตอนโพสต์ */
const POST_ART = {
  แนวคิดธุรกิจ: ["lens", "t-vio"],
  การตลาด: ["people", "t-sky"],
  "ภาพ & โปสเตอร์": ["camera", "t-vio"],
  "วิเคราะห์ & สะท้อนผล": ["bars", "t-sky"],
};

/** หน้า "การบ้าน" ของนักเรียน: ประกาศของห้อง + บทความทั้งหมดที่อาจารย์โพสต์ แสดงทันทีไม่ต้องกดเข้าหมวด */
export function LearnPage() {
  const { data, user, setModal } = Q();
  const cls = data.classes.find((c) => c.id === user.classId);
  // งานทั้งหมดของห้อง เรียงตามวันที่อาจารย์โพสต์ (เก่าก่อน = ลำดับของรายวิชา)
  // v81: ยังไม่มีห้องเรียนก็ดูการบ้านได้เลย (เห็นของทุกห้อง ชื่อซ้ำกันขึ้นครั้งเดียว)
  const mine = (x) => (cls ? x.classId === user.classId : true);
  const once = (list) => list.filter((x, i) => list.findIndex((y) => y.title === x.title) === i);
  const work = once(data.assignments.filter(mine)).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  // บทความที่ไม่มีงานผูก (อาจารย์โพสต์เป็นบทความล้วน) ยังขึ้นเป็นแถวบทความเหมือนเดิม
  const contents = once(data.contents.filter((c) => mine(c) && !work.some((a) => a.contentId === c.id || a.title === c.title)));
  const announcements = cls ? (data.announcements || []).filter((a) => a.classId === user.classId).slice(0, 3) : [];

  return (
    <div className="learn bh lp-lessons page-enter">
      {/* v81: ไม่มีแถบ "ยังไม่มีห้องเรียน" แล้ว ห้องเรียนจะมาจากฐานข้อมูลของโรงเรียน (ทีมหลังบ้านทำ) */}

      <h1 className="lp-title">การบ้านจากอาจารย์</h1>

      {announcements.length > 0 && (
        <div className="announce-list">
          {announcements.map((a) => (
            <div className="announce" key={a.id}>
              <span className="announce-icon" aria-hidden="true">
                <Icon name="megaphone" size={18} />
              </span>
              <div>
                {a.title && <strong>{a.title}</strong>}
                <p className="pre-wrap">{a.text}</p>
                <AnnounceMedia item={a} />
                <small>{timeAgo(a.date)}</small>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* บทความทั้งหมดของอาจารย์ (มีรูปอธิบาย + การบ้านท้ายบทความ) */}
      <section aria-label="การบ้านจากอาจารย์">
        {contents.length === 0 && work.length === 0 ? (
          <p className="bh-empty">
            อาจารย์ยังไม่ได้โพสต์ เมื่ออาจารย์โพสต์ การบ้านใหม่จะขึ้นที่นี่
          </p>
        ) : (
          <div className="bh-list bh-teacher">
            {work.map((a) => (
              <WorkRow key={a.id} asg={a} />
            ))}
            {contents.map((c) => (
              <ArticleRow key={c.id} content={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** แถวบทความของอาจารย์: ภาพเล็ก + ชื่อหัวข้อ + ป้ายการบ้านพร้อมกำหนดส่ง */
function ArticleRow({ content }) {
  const { data, user, setModal } = Q();
  const a = articleOf(content);
  const [art, tint] = POST_ART[content.category] || a.cover;
  const sent = (data.homework || []).some((h) => h.contentId === content.id && h.userId === user.id);
  const due = a.homework?.due;
  let note = "";
  let state = "todo";
  if (a.homework) {
    if (sent) (note = "ส่งแล้ว"), (state = "done");
    else if (isLate(due)) (note = `เลยกำหนด ${dueLabel(due)}`), (state = "need");
    else note = due ? `การบ้าน · ส่ง ${dueLabel(due)}` : "มีการบ้าน";
  }
  return <RoadRow art={art} tint={tint} title={content.title} state={state} note={note} onClick={() => setModal({ type: "content", id: content.id })} />;
}


/** แถวงานที่อาจารย์มอบหมาย กดแล้วเปิดหน้างาน (ภาพประกอบตามหมวดของบทความที่ผูกอยู่) */
function WorkRow({ asg }) {
  const { data, user, setModal } = Q();
  const lesson = asg.contentId ? data.contents.find((c) => c.id === asg.contentId) : null;
  const [art, tint] = (lesson && POST_ART[lesson.category]) || ["coin", "t-amb"];
  const st = workStatus(asg, workOf(data, asg.id, user.id));
  const state = st.key === "done" ? "done" : st.key === "missing" ? "need" : "todo";
  const note = st.key === "todo" ? (asg.due ? `งาน · ส่ง ${dueLabel(asg.due)}` : "งาน") : st.label;
  return <RoadRow art={art} tint={tint} title={asg.title} state={state} note={note} onClick={() => setModal({ type: "assignment", id: asg.id })} />;
}
