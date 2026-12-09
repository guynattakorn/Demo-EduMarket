// modals/ShopVerifyModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v112: บัญชีรับเงินของร้าน = รูป QR/บัญชี + ข้อความใต้รูป (เอาช่องเลขบัญชีออก)
// ร้านอัปรูปบัญชีหรือ QR แล้วพิมพ์รายละเอียดใต้รูปเอง (เช่น ธนาคาร ชื่อบัญชี) ลูกค้าโอนตามรูป
import { useState } from "react";
import { Button, Field, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { uploadImage } from "../utils/upload.js";

/** รูป QR/บัญชี + ข้อความใต้รูป (ใช้ทั้งหน้าบัญชีรับเงิน และตอนเปิดร้านใหม่) */
export function PayFields({ qr, setQr, note, setNote, busy, setBusy }) {
  const { toast } = Q();
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadImage(file, { maxSide: 1000, maxBytes: 300 * 1024 });
      if (res?.url) setQr(res.url);
    } catch (err) {
      toast(err?.message || "อัปโหลดรูปไม่สำเร็จ");
    }
    setBusy(false);
  };
  return (
    <>
      <div className="sv-qr">
        <span className="sv-qr-l">รูปบัญชี / QR พร้อมเพย์</span>
        {qr && <img src={qr} alt="บัญชีรับเงินของร้าน" />}
        <label className={"slip-btn" + (qr ? " is-line" : "") + (busy ? " is-busy" : "")}>
          <Icon name={qr ? "refresh" : "image"} size={17} />
          {busy ? "กำลังอัปโหลด…" : qr ? "เปลี่ยนรูป" : "ใส่รูปบัญชี / QR"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
      </div>
      <Field label="ข้อความใต้รูป (เช่น ธนาคาร ชื่อบัญชี)">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={200} placeholder="เช่น ธนาคารกสิกร · ชื่อบัญชี น้ำฝน" />
      </Field>
    </>
  );
}

export function ShopVerifyModal({ shopId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  const v = shop?.verify || {};
  const [qr, setQr] = useState(v.qrImage || "");
  const [note, setNote] = useState(v.payNote || "");
  const [busy, setBusy] = useState(false);
  if (!shop) return null;

  const ready = Boolean(qr) && !busy;

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    dispatch({ type: "SHOP_VERIFY", shopId: shop.id, user: user.id, verify: { qrImage: qr, payNote: note.trim() } });
    toast("บันทึกบัญชีรับเงินแล้ว");
    setModal(null);
  };

  return (
    <form className="stack sv-form" onSubmit={submit}>
      <PayFields qr={qr} setQr={setQr} note={note} setNote={setNote} busy={busy} setBusy={setBusy} />
      <Button variant="black full" disabled={!ready}>
        บันทึก
      </Button>
    </form>
  );
}
