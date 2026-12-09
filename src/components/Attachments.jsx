// components/Attachments.jsx
// สื่อการสอนของครู: PDF (อัปโหลดผ่าน /api/upload) และลิงก์ Canva
import { useState } from "react";
import { Q } from "../state/context.js";
import { St } from "../utils/format.js";
import { isXlsx, uploadPdf, uploadXlsx } from "../utils/upload.js";
import { Button, Icon } from "./ui.jsx";

export const isCanvaUrl = (url) => /^https:\/\/([\w-]+\.)*canva\.(com|link)\//i.test(String(url || "").trim());

/** ลิงก์ Canva แบบ embed (ใช้ได้กับลิงก์ .../view) */
export function canvaEmbedUrl(url) {
  try {
    const u = new URL(url);
    if (!/canva\.com$/i.test(u.hostname.replace(/^www\./, "")) || !/\/view/.test(u.pathname)) return null;
    u.searchParams.set("embed", "");
    return u.toString().replace("embed=", "embed");
  } catch {
    return null;
  }
}

/** ปุ่มเปิดสื่อแยกตามประเภท */
export function AttachmentList({ items }) {
  const { setModal } = Q();
  if (!items?.length) return null;
  return (
    <div className="attach-list">
      {items.map((a) =>
        a.type === "xlsx" ? (
          <a className={"attach-btn " + a.type} href={a.url} download={a.title + ".xlsx"} key={a.id}>
            <span className="attach-kind">Excel</span>
            <span className="truncate">{a.title}</span>
          </a>
        ) : a.type === "link" ? (
          // v111: ลิงก์ทั่วไป (ไม่ใช่ Canva) เปิดในแท็บใหม่
          <a className="attach-btn link" href={a.url} target="_blank" rel="noopener noreferrer" key={a.id}>
            <span className="attach-kind">ลิงก์</span>
            <span className="truncate">{a.title}</span>
          </a>
        ) : a.type === "image" ? (
          <button className="attach-btn image" onClick={() => setModal({ type: "image", src: a.url, alt: a.title })} key={a.id}>
            <Icon name="image" size={16} /> <span className="truncate">{a.title || "รูปภาพ"}</span>
          </button>
        ) : (
          <button className={"attach-btn " + a.type} onClick={() => setModal({ ...a, type: "media", mediaType: a.type })} key={a.id}>
            <span className="attach-kind">{a.type === "pdf" ? "PDF" : "Canva"}</span>
            <span className="truncate">{a.title}</span>
          </button>
        ),
      )}
    </div>
  );
}

/** ตัวแก้ไขรายการสื่อแนบในฟอร์มของครู
 *  v111: onBusy(true/false) แจ้งฟอร์มแม่ตอนกำลังอัปโหลด (ปิดปุ่มส่งไว้ก่อน) · แนบลิงก์ได้ทั้ง Canva และลิงก์ https ทั่วไป */
export function AttachmentEditor({ value, onChange, onBusy = null }) {
  const { toast } = Q();
  const [uploading, setUploadingRaw] = useState(false);
  const setUploading = (v) => (setUploadingRaw(v), onBusy?.(v));
  const [canvaOpen, setCanvaOpen] = useState(false);
  const [canvaTitle, setCanvaTitle] = useState("");
  const [canvaUrl, setCanvaUrl] = useState("");
  const items = value || [];

  // เลือกได้หลายไฟล์พร้อมกัน (ไฟล์จากเครื่อง เช่น ใบงานที่ทำไว้ใน Word/Canva แล้ว export เป็น PDF)
  const addPdf = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    const added = [];
    for (const file of files) {
      try {
        const xl = isXlsx(file);
        const res = xl ? await uploadXlsx(file) : await uploadPdf(file);
        added.push({ id: St("att"), type: xl ? "xlsx" : "pdf", title: file.name.replace(/\.(pdf|xlsx)$/i, ""), url: res.url });
      } catch (err) {
        toast(err.message);
      }
    }
    setUploading(false);
    if (added.length) {
      onChange([...items, ...added]);
      toast(`แนบไฟล์แล้ว ${added.length} ไฟล์`);
    }
  };
  const closeLink = () => {
    setCanvaTitle("");
    setCanvaUrl("");
    setCanvaOpen(false);
  };
  const addCanva = () => {
    const url = canvaUrl.trim();
    if (!/^https:\/\/\S+$/i.test(url)) return toast("ใส่ลิงก์ที่ขึ้นต้นด้วย https://");
    const canva = isCanvaUrl(url);
    const title = canvaTitle.trim() || (canva ? "สไลด์ Canva" : url.replace(/^https:\/\//i, "").slice(0, 60));
    onChange([...items, { id: St("att"), type: canva ? "canva" : "link", title, url }]);
    closeLink();
  };

  return (
    <div className="field attach-editor">
      <span>ไฟล์แนบ</span>
      {items.length > 0 && (
        <ul className="attach-editor-list">
          {items.map((a) => (
            <li key={a.id}>
              <span className={"attach-kind " + a.type}>{a.type === "pdf" ? "PDF" : a.type === "xlsx" ? "Excel" : a.type === "canva" ? "Canva" : a.type === "link" ? "ลิงก์" : "รูป"}</span>
              <span className="truncate">{a.title}</span>
              <button type="button" className="team-remove" aria-label={"ลบ " + a.title} onClick={() => onChange(items.filter((x) => x.id !== a.id))}>
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="attach-editor-actions">
        <label className={"btn outline small" + (uploading ? " is-busy" : "")}>
          <Icon name="file" size={16} /> {uploading ? "กำลังอัปโหลด…" : "อัปโหลดไฟล์จากเครื่อง (PDF / Excel)"}
          <input type="file" accept="application/pdf,.pdf,.xlsx" multiple hidden onChange={addPdf} disabled={uploading} />
        </label>
        <Button type="button" variant="outline small" icon="link" onClick={() => (canvaOpen ? closeLink() : setCanvaOpen(true))} aria-expanded={canvaOpen}>
          แนบลิงก์
        </Button>
      </div>
      {canvaOpen && (
        <div className="canva-form">
          <input value={canvaTitle} onChange={(e) => setCanvaTitle(e.target.value)} placeholder="ชื่อลิงก์ (ไม่บังคับ)" aria-label="ชื่อลิงก์" maxLength={60} />
          <input
            value={canvaUrl}
            onChange={(e) => setCanvaUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), canvaUrl.trim() && addCanva())}
            placeholder="https://"
            aria-label="ลิงก์"
            inputMode="url"
          />
          <div className="canva-acts">
            <Button type="button" variant="outline small" onClick={closeLink}>
              ยกเลิก
            </Button>
            <Button type="button" variant="black small" onClick={addCanva} disabled={!canvaUrl.trim()}>
              เพิ่มลิงก์
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
