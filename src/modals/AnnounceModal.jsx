// modals/AnnounceModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v102: ประกาศแบบ Google Classroom: แนบรูปได้สูงสุด 6 รูป + ไฟล์ PDF / Excel / ลิงก์ Canva · แก้ไขประกาศเดิมได้ (id)
//       ห้องที่ยังไม่มีนักเรียนก็โพสต์เตรียมไว้ได้ (นักเรียนที่เข้าห้องทีหลังจะเห็น)
//       ใช้ทั้งในหน้าต่าง (AnnounceModal) และกล่องโพสต์ด้านบนแท็บสตรีม (AnnounceForm)
// v111: กันกดโพสต์ซ้ำ + ปิดปุ่มโพสต์ระหว่างอัปโหลดไฟล์แนบ
import { useRef, useState } from "react";
import { AttachmentEditor, AttachmentList } from "../components/Attachments.jsx";
import { Button, Field, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { St, ct } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";

const MAX_IMAGES = 6;

export function AnnounceForm({ classId, id = null, onDone, onCancel = null, autoFocus = false }) {
  const { data, user, dispatch, toast } = Q();
  const existing = id ? (data.announcements || []).find((a) => a.id === id) : null;
  const cid = existing?.classId || classId;
  const cls = data.classes.find((c) => c.id === cid);
  const count = data.users.filter((u) => u.role === "student" && u.classId === cid).length;
  const [title, setTitle] = useState(existing?.title || "");
  const [text, setText] = useState(existing?.text || "");
  const [images, setImages] = useState(existing?.images || []);
  const [attachments, setAttachments] = useState(existing?.attachments || []);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const sent = useRef(false);

  const addImages = async (e) => {
    const files = [...(e.target.files || [])].slice(0, MAX_IMAGES - images.length);
    e.target.value = "";
    if (!files.length) return toast(`แนบรูปได้สูงสุด ${MAX_IMAGES} รูป`);
    setBusy(true);
    const added = [];
    for (const file of files) {
      try {
        const { url } = await uploadImage(file, { maxSide: 1600, quality: 0.78, maxBytes: 450 * 1024 });
        if (url) added.push({ id: St("img"), url });
      } catch (err) {
        toast(err.message);
      }
    }
    setBusy(false);
    setImages((list) => [...list, ...added].slice(0, MAX_IMAGES));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || busy || uploading || sent.current) return;
    sent.current = true;
    const item = { id: existing?.id || St("ann"), classId: cid, teacherId: existing?.teacherId || user.id, title: title.trim(), text: text.trim(), images, attachments, date: existing?.date || ct() };
    if (existing) item.editedAt = ct();
    dispatch({ type: "ANNOUNCE", item });
    toast(existing ? "แก้ประกาศแล้ว" : count ? `ส่งประกาศถึงนักเรียน ${count} คนแล้ว` : "โพสต์ประกาศแล้ว นักเรียนที่เข้าห้องจะเห็น");
    onDone?.();
  };

  return (
    <form className="stack announce-form" onSubmit={submit}>
      <p className="hint">
        {cls?.name} · {count ? `${count} คน` : "ยังไม่มีนักเรียนในห้อง"}
      </p>
      <Field label="หัวข้อ (ไม่บังคับ)">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      </Field>
      <Field label="ข้อความ">
        <textarea required rows="4" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} autoFocus={autoFocus} />
      </Field>
      <div className="field">
        <span>รูปภาพ ({images.length}/{MAX_IMAGES})</span>
        {images.length > 0 && (
          <div className="ann-thumbs">
            {images.map((im) => (
              <span className="ann-thumb" key={im.id}>
                <img src={im.url} alt="" />
                <button type="button" aria-label="ลบรูปนี้" onClick={() => setImages(images.filter((x) => x.id !== im.id))}>
                  <Icon name="close" size={14} />
                </button>
              </span>
            ))}
          </div>
        )}
        {images.length < MAX_IMAGES && (
          <label className={"btn outline small ann-addimg" + (busy ? " is-busy" : "")}>
            <Icon name="image" size={16} /> {busy ? "กำลังอัปโหลด…" : "เพิ่มรูป"}
            <input type="file" accept="image/*" multiple hidden onChange={addImages} disabled={busy} />
          </label>
        )}
      </div>
      <AttachmentEditor value={attachments} onChange={setAttachments} onBusy={setUploading} />
      <div className="ann-acts">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        )}
        <Button variant="black" disabled={!text.trim() || busy || uploading}>
          {existing ? "บันทึก" : "โพสต์ประกาศ"}
        </Button>
      </div>
    </form>
  );
}

/** หน้าต่างประกาศ (เปิดจากปุ่ม หรือเมนูแก้ไขของการ์ดประกาศ) */
export function AnnounceModal({ classId, id = null }) {
  const { setModal } = Q();
  return <AnnounceForm classId={classId} id={id} onDone={() => setModal(null)} />;
}

/** รูป + ไฟล์แนบของประกาศ (ใช้ทั้งฝั่งครูและนักเรียน) แตะรูปเพื่อขยาย */
export function AnnounceMedia({ item }) {
  const { setModal } = Q();
  const imgs = item.images || [];
  return (
    <>
      {imgs.length > 0 && (
        <div className={"ann-imgs n" + Math.min(imgs.length, 3)}>
          {imgs.map((im, i) => (
            <button type="button" key={im.id || i} onClick={() => setModal({ type: "image", src: im.url, alt: item.title || "รูปในประกาศ" })} aria-label={`ขยายรูปที่ ${i + 1}`}>
              <img src={im.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {item.attachments?.length > 0 && <AttachmentList items={item.attachments} />}
    </>
  );
}
