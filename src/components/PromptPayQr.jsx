// components/PromptPayQr.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v52: QR พร้อมเพย์มียอดเงิน ของร้าน 1 ร้าน + ปุ่มบันทึกรูป (เปิดในแอปธนาคารจากรูปได้) + ปุ่มแนบสลิป
import { useMemo, useState } from "react";
import { isDemoPromptpay, maskPromptpay, promptpayPayload } from "../lib/promptpay.js";
import { qrSvg } from "../lib/qr.js";
import { Nt } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";
import { Icon } from "./ui.jsx";

/** v146: บันทึกรูปลงเครื่อง · iPhone/แอปที่เพิ่มลงหน้าจอโหลดไฟล์ผ่านลิงก์ไม่ได้ → ใช้เมนูแชร์ (มี "บันทึกรูปภาพ")
 *  เครื่องที่แชร์ไฟล์ไม่ได้ (คอมพิวเตอร์) → ดาวน์โหลดตามปกติ */
async function saveBlob(blob, filename) {
  const file = typeof File === "function" ? new File([blob], filename, { type: blob.type || "image/png" }) : null;
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  if (touch && file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return; // ผู้ใช้ปิดเมนูแชร์เอง
    }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}

/** QR พร้อมเพย์ (SVG) */
/** v81: ร้านใส่รูป QR ของตัวเอง (image) → แสดงรูปนั้น ไม่มีรูปค่อยสร้าง QR จากเบอร์พร้อมเพย์ */
export function PromptPayQr({ id, amount, name, shopName, image, note }) {
  const qr = useMemo(() => {
    try {
      return qrSvg(promptpayPayload(id, amount));
    } catch {
      return null;
    }
  }, [id, amount]);
  const amt = Number(amount).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // v111: บันทึกรูป QR ที่ร้านอัปโหลดเอง — ดึงเป็น blob ก่อน (ข้ามโดเมนแล้ว download ใช้ไม่ได้) ไม่สำเร็จค่อยเปิดรูปในแท็บใหม่
  const saveImage = async () => {
    const fname = `QR-${shopName || "promptpay"}-${amount}บาท`;
    try {
      const res = await fetch(image);
      if (!res.ok) throw new Error("fetch");
      const blob = await res.blob();
      const ext = (blob.type.split("/")[1] || "png").replace("jpeg", "jpg");
      await saveBlob(blob, `${fname}.${ext}`);
    } catch {
      const a = document.createElement("a");
      a.href = image;
      a.download = fname;
      a.target = "_blank";
      a.rel = "noopener";
      a.click();
    }
  };
  if (image)
    return (
      <div className="ppq">
        {/* v140b: รูปที่ร้านอัปโหลดคือหน้า QR จากแอปธนาคารอยู่แล้ว (มีหัว Thai QR Payment ของมันเอง)
            จึงแสดงรูปตามจริง ไม่ใส่กรอบ/หัวสีกรมซ้อนอีกชั้น แล้วบอกยอดที่ต้องโอนไว้ใต้รูป */}
        <img className="ppq-photo is-full" src={image} alt={`QR พร้อมเพย์ของร้าน ${shopName || ""}`} />
        <div className="ppq-sum">
          <small>ยอดที่ต้องโอน</small>
          <strong className="ppq-amt tabular">{amt} บาท</strong>
          {/* v112: ข้อความใต้รูปที่ร้านพิมพ์เอง (เช่น ธนาคาร ชื่อบัญชี) · ร้านเก่ายังมีเลข/ชื่อบัญชี */}
          {(note || name || id) && <small className="ppq-to ppq-note">{note || [name, maskPromptpay(id)].filter(Boolean).join(" · ")}</small>}
        </div>
        <p className="ppq-demo">ใส่ยอด {amt} บาท เองตอนโอน</p>
        <button type="button" className="ppq-save" onClick={saveImage}>
          <Icon name="download" size={16} /> บันทึกรูป
        </button>
      </div>
    );
  if (!qr) return <p className="error">ร้านนี้ยังไม่มีพร้อมเพย์ที่ใช้ได้</p>;
  const demo = isDemoPromptpay(id);

  const save = () => {
    // วาด QR ลง canvas แล้วบันทึกเป็น PNG (ขาวล้วน ขอบกว้าง สแกนจากรูปในแอปธนาคารได้)
    const scale = 12;
    const c = document.createElement("canvas");
    c.width = c.height = qr.dim * scale;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#000";
    ctx.fill(new Path2D(qr.d));
    c.toBlob((blob) => blob && saveBlob(blob, `QR-${shopName || "promptpay"}-${amount}บาท.png`), "image/png");
  };

  return (
    <div className="ppq">
      <div className="ppq-card">
        <span className="ppq-brand">พร้อมเพย์</span>
        <svg className="ppq-img" viewBox={qr.viewBox} role="img" aria-label={`QR พร้อมเพย์ ${Nt(amount)} บาท`} shapeRendering="crispEdges">
          <rect width="100%" height="100%" fill="#fff" />
          <path d={qr.d} fill="#000" />
        </svg>
        <strong className="ppq-amt tabular">{Number(amount).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong>
        <small className="ppq-to">
          {[name, maskPromptpay(id)].filter(Boolean).join(" · ")}
        </small>
      </div>
      {demo && <p className="ppq-demo">ร้านตัวอย่าง: เบอร์นี้ไม่มีบัญชีจริง ห้ามโอนจริง ใช้ลองระบบเท่านั้น</p>}
      <button type="button" className="ppq-save" onClick={save}>
        <Icon name="download" size={16} /> บันทึกรูป QR
      </button>
    </div>
  );
}

/** ปุ่มแนบสลิป (รูป) คืน url ผ่าน onDone */
export function SlipPicker({ url, onDone, toast, label = "แนบสลิป" }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadImage(file, { maxSide: 1400, maxBytes: 400 * 1024 });
      if (res?.url) onDone(res.url);
    } catch (err) {
      toast?.(err?.message || "แนบสลิปไม่สำเร็จ");
    }
    setBusy(false);
  };
  return (
    <div className={"slip" + (url ? " has" : "")}>
      {url && <img className="slip-img" src={url} alt="สลิปที่แนบ" />}
      <label className={"slip-btn" + (url ? " is-line" : "") + (busy ? " is-busy" : "")}>
        <Icon name={url ? "refresh" : "image"} size={17} />
        {busy ? "กำลังแนบ…" : url ? "เปลี่ยนสลิป" : label}
        <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
      </label>
    </div>
  );
}
