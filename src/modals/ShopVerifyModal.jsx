// modals/ShopVerifyModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v81: บัญชีรับเงินของร้าน = เลขบัญชี + รูป QR พร้อมเพย์ เท่านั้น
// (ชื่อ ชั้น เลขที่ มีในระบบของโรงเรียนอยู่แล้ว ไม่ต้องกรอก · ไม่มีตัวเลือกบัญชีผู้ปกครอง)
import { useState } from "react";
import { Button, Field, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { uploadImage } from "../utils/upload.js";

/** เลขบัญชีธนาคาร / เบอร์พร้อมเพย์ / e-Wallet: ตัวเลข 10–15 หลัก */
export const validPayNo = (digits) => /^\d{10,15}$/.test(digits);

/** ช่องเลขบัญชี + รูป QR (ใช้ทั้งหน้าบัญชีรับเงิน และตอนเปิดร้านใหม่) */
export function PayFields({ no, setNo, qr, setQr, busy, setBusy }) {
  const { toast } = Q();
  const digits = no.replace(/\D/g, "");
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
      <Field label="เลขบัญชี">
        <input value={no} onChange={(e) => setNo(e.target.value)} inputMode="numeric" maxLength={20} placeholder="เลขบัญชีธนาคาร หรือเบอร์พร้อมเพย์" />
      </Field>
      {digits && !validPayNo(digits) && <small className="error">ตัวเลข 10–15 หลัก</small>}
      <div className="sv-qr">
        <span className="sv-qr-l">รูป QR พร้อมเพย์</span>
        {qr && <img src={qr} alt="QR พร้อมเพย์ของร้าน" />}
        <label className={"slip-btn" + (qr ? " is-line" : "") + (busy ? " is-busy" : "")}>
          <Icon name={qr ? "refresh" : "image"} size={17} />
          {busy ? "กำลังอัปโหลด…" : qr ? "เปลี่ยนรูป" : "ใส่รูป QR"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
      </div>
    </>
  );
}

export function ShopVerifyModal({ shopId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  const v = shop?.verify || {};
  const [no, setNo] = useState(v.promptpay || "");
  const [qr, setQr] = useState(v.qrImage || "");
  const [busy, setBusy] = useState(false);
  if (!shop) return null;

  const digits = no.replace(/\D/g, "");
  const ready = validPayNo(digits) && qr && !busy;

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    dispatch({ type: "SHOP_VERIFY", shopId: shop.id, user: user.id, verify: { promptpay: digits, qrImage: qr } });
    toast("บันทึกบัญชีรับเงินแล้ว");
    setModal(null);
  };

  return (
    <form className="stack sv-form" onSubmit={submit}>
      <PayFields no={no} setNo={setNo} qr={qr} setQr={setQr} busy={busy} setBusy={setBusy} />
      <Button variant="black full" disabled={!ready}>
        บันทึก
      </Button>
    </form>
  );
}
