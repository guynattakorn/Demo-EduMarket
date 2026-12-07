// modals/ShopVerifyModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v52: นักเรียนยืนยันตัวตน + ใส่พร้อมเพย์ที่รับเงิน แล้วส่งให้ครูอนุมัติ (ร้านเปิดขายได้เมื่อครูหรือแอดมินอนุมัติ)
import { useState } from "react";
import { Button, Field } from "../components/ui.jsx";
import { PAY_OWNER, approvalOf } from "../lib/shop-verify.js";
import { promptpayKind } from "../lib/promptpay.js";
import { Q } from "../state/context.js";

export function ShopVerifyModal({ shopId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  const v = shop?.verify || {};
  const cls = data.classes.find((c) => c.id === (shop?.classId || user.classId));
  const [form, setForm] = useState({
    realName: v.realName || "",
    room: v.room || cls?.name || "",
    studentNo: v.studentNo || "",
    promptpay: v.promptpay || "",
    payName: v.payName || "",
    payOwner: v.payOwner || "self",
  });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  if (!shop) return null;

  const digits = form.promptpay.replace(/\D/g, "");
  const kind = promptpayKind(digits);
  const wasOpen = approvalOf(shop) === "approved";
  const ready = form.realName.trim() && form.room.trim() && form.payName.trim() && kind;

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    dispatch({ type: "SHOP_VERIFY", shopId: shop.id, user: user.id, verify: { ...form, promptpay: digits } });
    toast("ส่งให้ครูแล้ว ร้านจะเปิดขายได้เมื่อครูอนุมัติ");
    setModal(null);
  };

  return (
    <form className="stack sv-form" onSubmit={submit}>
      <p className="sv-lead">ครูจะเห็นข้อมูลนี้เพื่อยืนยันว่าใครเป็นคนรับเงินของร้าน ลูกค้าจะเห็นแค่ชื่อบัญชีตอนสแกนจ่าย</p>

      <fieldset className="sv-group">
        <legend>เราคือใคร</legend>
        <Field label="ชื่อ-นามสกุลจริง">
          <input required value={form.realName} onChange={set("realName")} maxLength={80} autoComplete="name" />
        </Field>
        <div className="two-col">
          <Field label="ชั้น / ห้อง">
            <input required value={form.room} onChange={set("room")} maxLength={20} placeholder="เช่น ม.4/1" />
          </Field>
          <Field label="เลขที่ (ถ้ามี)">
            <input value={form.studentNo} onChange={set("studentNo")} maxLength={6} inputMode="numeric" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="sv-group">
        <legend>รับเงินเข้าพร้อมเพย์ไหน</legend>
        <Field label="เบอร์มือถือที่ผูกพร้อมเพย์ (หรือเลข e-Wallet 15 หลัก)">
          <input required value={form.promptpay} onChange={set("promptpay")} inputMode="numeric" maxLength={18} placeholder="08xxxxxxxx" />
        </Field>
        {digits && !kind && <small className="error">เบอร์มือถือ 10 หลัก หรือเลข e-Wallet 15 หลัก (ไม่ใช้เลขบัตรประชาชน)</small>}
        <Field label="ชื่อบัญชี (ชื่อที่ขึ้นตอนโอน)">
          <input required value={form.payName} onChange={set("payName")} maxLength={80} />
        </Field>
        <div className="sv-owner" role="radiogroup" aria-label="บัญชีของใคร">
          {Object.entries(PAY_OWNER).map(([key, label]) => (
            <button type="button" role="radio" aria-checked={form.payOwner === key} className={form.payOwner === key ? "is-on" : ""} onClick={() => setForm((f) => ({ ...f, payOwner: key }))} key={key}>
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {wasOpen && <p className="sv-warn">ร้านจะปิดขายชั่วคราวจนกว่าครูจะอนุมัติข้อมูลใหม่</p>}
      <Button variant="black full" disabled={!ready}>
        ส่งให้ครูอนุมัติ
      </Button>
    </form>
  );
}
