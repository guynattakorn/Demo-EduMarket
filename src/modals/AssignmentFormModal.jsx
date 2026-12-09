// modals/AssignmentFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v111: บอกชื่อห้องที่กำลังสร้างงาน · กันกดส่งซ้ำ · ปิดปุ่มส่งระหว่างอัปโหลดไฟล์แนบ · เก็บวันที่โพสต์ (ใช้เรียงสตรีม)
import { useRef, useState } from "react";
import { AttachmentEditor } from "../components/Attachments.jsx";
import { Button, Field } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { St, ct } from "../utils/format.js";

/** ฟอร์มสร้าง/แก้ไขงาน (assignForm) + แนบ PDF/Canva/ลิงก์ — เดิมชื่อ r1 */
export function AssignmentFormModal({ classId, id }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const existing = data.assignments.find((a) => a.id === id);
  const cid = existing?.classId || classId;
  const cls = data.classes.find((c) => c.id === cid);
  const [title, setTitle] = useState(existing?.title || "");
  const [body, setBody] = useState(existing?.body || "");
  const [due, setDue] = useState(existing?.due ? String(existing.due).slice(0, 10) : new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10));
  const [attachments, setAttachments] = useState(existing?.attachments || []);
  const [uploading, setUploading] = useState(false);
  const sent = useRef(false);
  const ready = title.trim() && body.trim() && !uploading;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || sent.current) return;
        sent.current = true;
        dispatch({
          type: "ASSIGN",
          item: {
            id: existing?.id || St("a"),
            classId: cid,
            teacherId: existing?.teacherId || user.id,
            title: title.trim(),
            body: body.trim(),
            due,
            attachments,
            ...(existing ? {} : { date: ct() }),
          },
        });
        toast(existing ? "บันทึกงานแล้ว" : "มอบหมายงานแล้ว");
        setModal(null);
      }}
    >
      {cls && <p className="hint cr-form-class">ห้อง {cls.name}</p>}
      <Field label="ชื่องาน">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
      </Field>
      <Field label="รายละเอียด">
        <textarea required rows="5" value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
      <Field label="กำหนดส่ง">
        <input required type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <AttachmentEditor value={attachments} onChange={setAttachments} onBusy={setUploading} />
      <Button variant="black full" disabled={!ready}>
        {uploading ? "รออัปโหลดไฟล์…" : existing ? "บันทึก" : "มอบหมายงาน"}
      </Button>
    </form>
  );
}
