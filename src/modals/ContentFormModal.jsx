// modals/ContentFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v111: เมนู "สร้าง" เรียกสิ่งนี้ว่า "สื่อการสอน / บทความ" (ของที่ต้องส่งใช้ "งานมอบหมาย") · กันกดส่งซ้ำ · ปิดปุ่มส่งระหว่างอัปโหลด
import { useRef, useState } from "react";
import { AttachmentEditor } from "../components/Attachments.jsx";
import { Button, Field, Icon } from "../components/ui.jsx";
import { articleOf } from "../data/teacher-articles.js";
import { uploadImage } from "../utils/upload.js";
import { Q } from "../state/context.js";
import { St, ct } from "../utils/format.js";

const CATEGORIES = ["แนวคิดธุรกิจ", "การตลาด", "ภาพ & โปสเตอร์", "วิเคราะห์ & สะท้อนผล"];

/** ฟอร์มโพสต์สื่อการสอน / บทความ (contentForm) + แนบ PDF/Canva; ส่ง id มาด้วย = แก้ไขโพสต์เดิม — เดิมชื่อ o1 */
export function ContentFormModal({ classId, id }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const editing = id ? data.contents.find((c) => c.id === id) : null;
  const [title, setTitle] = useState(editing?.title || "");
  const [body, setBody] = useState(editing?.body || "");
  const [category, setCategory] = useState(editing?.category || CATEGORIES[0]);
  const [attachments, setAttachments] = useState(editing?.attachments || []);
  const [images, setImages] = useState(editing?.images || []);
  const [homework, setHomework] = useState(editing ? editing.homework ?? articleOf(editing).homework?.q ?? "" : "");
  const [hwDue, setHwDue] = useState(editing ? editing.hwDue ?? articleOf(editing).homework?.due ?? "" : "");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const sent = useRef(false);
  const cls = data.classes.find((c) => c.id === (editing?.classId || classId));
  const addImages = async (files) => {
    setBusy(true);
    try {
      const urls = [];
      for (const f of Array.from(files).slice(0, 8 - images.length)) urls.push((await uploadImage(f)).url);
      setImages((v) => [...v, ...urls.filter(Boolean)]);
    } catch {
      toast("อัปโหลดรูปไม่สำเร็จ ลองรูปอื่น");
    }
    setBusy(false);
  };
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || uploading || sent.current) return;
        if (!body.trim() && !attachments.length) return toast("ใส่เนื้อหาหรือแนบไฟล์ก่อน");
        sent.current = true;
        dispatch({
          type: "CONTENT",
          item: editing
            ? {
                ...editing,
                title: title.trim(),
                category,
                body,
                attachments,
                images,
                homework: homework.trim(),
                hwDue: homework.trim() ? hwDue : "",
                // แก้เนื้อหาหรือรูป = บทความสร้างจากที่อาจารย์เขียนใหม่ / แก้แค่ชื่อ หมวด การบ้าน = บทความเดิมยังอยู่
                ...(body !== editing.body || images.length !== (editing.images || []).length ? { editedAt: ct() } : {}),
              }
            : { id: St("ct"), classId, teacherId: user.id, title: title.trim(), category, body, attachments, images, homework: homework.trim(), hwDue: homework.trim() ? hwDue : "", date: ct() },
        });
        toast(editing ? "บันทึกการแก้ไขแล้ว" : "โพสต์แล้ว");
        setModal(null);
      }}
    >
      {cls && <p className="hint cr-form-class">ห้อง {cls.name}</p>}
      <Field label="ชื่อเรื่อง">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
      </Field>
      <Field label="หมวดหมู่">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="เนื้อหา">
        <textarea rows="6" value={body} onChange={(e) => setBody(e.target.value)} placeholder="เว้นบรรทัดระหว่างย่อหน้า รูปจะแทรกระหว่างย่อหน้าตามลำดับ" />
      </Field>
      <div className="field">
        <span>รูปอธิบาย {images.length > 0 && `(${images.length} รูป)`}</span>
        <div className="cf-images">
          {images.map((src, i) => (
            <span className="cf-img" key={src + i}>
              <img src={src} alt="" />
              <button type="button" aria-label="เอารูปนี้ออก" onClick={() => setImages((v) => v.filter((_, k) => k !== i))}>
                <Icon name="close" size={12} />
              </button>
            </span>
          ))}
          {images.length < 8 && (
            <label className="cf-add">
              <Icon name="image" size={18} />
              {busy ? "กำลังอัปโหลด" : "เพิ่มรูป"}
              <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => (addImages(e.target.files), (e.target.value = ""))} />
            </label>
          )}
        </div>
      </div>
      <Field label="คำถามท้ายบทความ (ไม่บังคับ)">
        <textarea rows="2" value={homework} onChange={(e) => setHomework(e.target.value)} placeholder="โจทย์ที่อยากให้นักเรียนตอบหลังอ่านจบ" maxLength={400} />
      </Field>
      {homework.trim() && (
        <Field label="กำหนดส่งคำตอบ">
          <input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} />
        </Field>
      )}
      <AttachmentEditor value={attachments} onChange={setAttachments} onBusy={setUploading} />
      <Button variant="black full" disabled={!title.trim() || busy || uploading}>
        {busy || uploading ? "รออัปโหลดไฟล์…" : editing ? "บันทึกการแก้ไข" : "โพสต์"}
      </Button>
    </form>
  );
}
