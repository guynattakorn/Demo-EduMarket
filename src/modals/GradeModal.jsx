// modals/GradeModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v85: queue = ลำดับงานที่จะตรวจต่อกัน กด "บันทึกและไปคนถัดไป" ได้เลยไม่ต้องปิด-เปิดทีละคน
import { useState } from "react";
import { Button, Chip, Field } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";
import { FileCard } from "./AssignmentPage.jsx";

/** ตรวจงานการบ้านและให้คะแนน (งานการบ้านยังให้คะแนนได้ตามปกติ) */
export function GradeModal({ id, back, queue = null }) {
  const { data, dispatch, setModal, toast } = Q();
  const sub = data.submissions.find((g) => g.id === id);
  const [score, setScore] = useState(sub?.score ?? "");
  const [text, setText] = useState(sub?.feedback || "");
  if (!sub) return null;
  const list = Array.isArray(queue) ? queue : [];
  const at = list.indexOf(id);
  const nextId = at >= 0 ? list[at + 1] : null;
  const prevId = at > 0 ? list[at - 1] : null;
  const student = data.users.find((g) => g.id === sub.userId);
  const save = (goNext) => {
    dispatch({ type: "GRADE", id, score: Number(score), feedback: text.trim() });
    toast(`ส่งคะแนนให้ ${student?.name || "นักเรียน"} แล้ว`);
    setModal(goNext && nextId ? { type: "grade", id: nextId, queue: list } : back || null);
  };
  const ok = String(score).trim() !== "" && text.trim();
  return (
    <div key={id}>
      <div className="grade-top">
        <Chip color="lime">
          {student?.name} · ส่ง {Pt(sub.date)}
        </Chip>
        {at >= 0 && list.length > 1 && (
          <small className="tabular grade-pos">
            คนที่ {at + 1} จาก {list.length}
          </small>
        )}
      </div>
      <h3>{data.assignments.find((g) => g.id === sub.assignmentId)?.title}</h3>
      {(sub.files || []).length > 0 && (
        <div className="wk-files">
          {sub.files.map((f) => (
            <FileCard file={f} key={f.id} />
          ))}
        </div>
      )}
      {sub.text && <div className="submitted-work pre-wrap">{sub.text}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <Field label="คะแนน (เต็ม 100)">
          <input type="number" required min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} />
        </Field>
        <Field label="ความเห็น">
          <textarea required value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="grade-acts">
          {prevId && (
            <Button type="button" variant="outline" onClick={() => setModal({ type: "grade", id: prevId, queue: list })}>
              ‹ คนก่อนหน้า
            </Button>
          )}
          <Button variant={nextId ? "outline" : "black"} disabled={!ok}>
            บันทึก
          </Button>
          {nextId && (
            <Button type="button" variant="black" disabled={!ok} onClick={() => save(true)}>
              บันทึกและไปคนถัดไป ›
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
