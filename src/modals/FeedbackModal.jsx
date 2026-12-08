// modals/FeedbackModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useState } from "react";
import { Button, Field } from "../components/ui.jsx";
import { gradeOf } from "../lib/grades.js";
import { Q } from "../state/context.js";
import { St, ct } from "../utils/format.js";

/** ครูให้คะแนนร้านค้า + ความเห็น · v80: เคยให้แล้ว = เปิดคะแนนเดิมขึ้นมาแก้ (ไม่เพิ่มรายการซ้ำ) */
export function FeedbackModal({ shopId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const existing = gradeOf(data, shopId, user.id);
  const [score, setScore] = useState(existing ? existing.score : 80);
  const [text, setText] = useState(existing?.text || "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        dispatch({
          type: "FEEDBACK",
          item: {
            id: existing?.id || St("f"),
            shopId,
            teacherId: user.id,
            score: Number(score),
            text: text.trim(),
            date: ct(),
          },
        });
        toast(existing ? "แก้คะแนนแล้ว" : "ให้คะแนนร้านนี้แล้ว");
        setModal(null);
      }}
    >
      <Field label="คะแนน (เต็ม 100)">
        <input required type="number" min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} />
      </Field>
      <Field label="ความเห็น">
        <textarea required rows="5" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Button disabled={!text.trim()}>{existing ? "บันทึกคะแนนใหม่" : "ส่งถึงนักเรียน"}</Button>
    </form>
  );
}
