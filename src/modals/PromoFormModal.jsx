// modals/PromoFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useState } from "react";
import { promoValueText } from "../components/PromoChips.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { Button, EmptyState, Field, Icon } from "../components/ui.jsx";
import { unitDiscount } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Nt, St } from "../utils/format.js";

// v52: แต่ละปุ่มในแท็บสินค้าและโปรโมชันเปิดฟอร์มของตัวเอง (ไม่มีปุ่มเลือกประเภทซ้ำด้านบนแล้ว)
const INTRO = {
  discount: "เลือกสินค้า แล้วบอกว่าจะลดเท่าไร ราคาใหม่จะขึ้นในตลาดนัดทันที",
  voucher: "ลูกค้าซื้อของร้านเราครบกี่ชิ้น ระบบลดให้เองตอนสั่งซื้อ ไม่ต้องเก็บคูปองหรือกรอกโค้ด โปรนี้ขึ้นในโพสต์ทุกชิ้นของร้าน",
};

/** สร้างโปรโมชันของร้าน (2 แบบ: ลดราคาสินค้า / ซื้อครบกี่ชิ้นลด) พร้อมคำเตือนขายต่ำกว่าทุน · v61 ไม่มีโค้ดส่วนลดแล้ว */
export function PromoFormModal({ shopId, initialType = "discount" }) {
  const { data, user, dispatch, setModal, toast, modal } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  const products = data.products.filter((p) => p.shopId === shopId);
  // v111: แตะโปรในแท็บสินค้าและโปรโมชัน = แก้โปรเดิม (ไม่ส่งแจ้งเตือนซ้ำ)
  const editing = modal?.id ? (data.promotions || []).find((p) => p.id === modal.id && p.shopId === shopId && !p.deleted) : null;
  const type = (editing?.type || initialType) === "voucher" ? "voucher" : "discount";
  const [form, setForm] = useState(() => ({
    title: editing?.title || "",
    productIds: editing?.productIds || [],
    discountType: editing?.discountType || "amount",
    value: editing ? String(editing.value ?? "") : "",
    minQty: editing?.minQty ? String(editing.minQty) : "",
    expiresAt: editing?.expiresAt ? String(editing.expiresAt).slice(0, 10) : "",
    broadcast: !editing,
  }));
  // v111: วันหมดอายุเลือกย้อนหลังไม่ได้ (วันนี้ตามเวลาเครื่อง)
  const today = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  if (!shop) return <EmptyState>ไม่พบร้านค้า</EmptyState>;

  const value = Number(form.value) || 0;

  // Business learning guardrail: discounted price below unit cost.
  const lossWarnings =
    type === "discount"
      ? products
          .filter((p) => form.productIds.includes(p.id) && p.cost !== null && p.cost !== undefined && p.cost !== "")
          .map((p) => {
            const after = Math.round((p.price - unitDiscount({ discountType: form.discountType, value }, p.price)) * 100) / 100;
            return { p, after, loss: Math.round((Number(p.cost) - after) * 100) / 100 };
          })
          .filter((w) => w.after < Number(w.p.cost))
      : [];

  const errors = [];
  if (value <= 0) errors.push("ระบุมูลค่าส่วนลดมากกว่า 0");
  if (form.discountType === "percent" && value > 100) errors.push("ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 100%");
  if (type === "discount" && !form.productIds.length) errors.push("เลือกสินค้าอย่างน้อย 1 ชิ้น");
  const minQty = Math.round(Number(form.minQty) || 0);
  if (type === "voucher" && minQty < 2) errors.push("ซื้อครบอย่างน้อย 2 ชิ้น");
  if (form.expiresAt && form.expiresAt < today) errors.push("วันหมดอายุต้องไม่ก่อนวันนี้");

  const autoTitle =
    type === "discount"
      ? `${promoValueText({ discountType: form.discountType, value })} สินค้าที่ร่วมรายการ`
      : `ซื้อครบ ${minQty || "..."} ชิ้น ${promoValueText({ discountType: form.discountType, value })}`;

  const submit = (e) => {
    e.preventDefault();
    if (errors.length) return;
    const item = {
      id: editing?.id || St("promo"),
      shopId,
      type,
      title: form.title.trim() || autoTitle,
      productIds: type === "discount" ? form.productIds : [],
      discountType: form.discountType,
      value,
      minSpend: 0,
      minQty: type === "voucher" ? minQty : 0,
      code: null,
      maxUses: 0,
      expiresAt: form.expiresAt || null,
    };
    const broadcast = !editing && form.broadcast;
    dispatch({ type: "PROMO_SAVE", item, broadcast, summary: autoTitle, user: user.id });
    toast(editing ? "บันทึกโปรโมชันแล้ว" : broadcast ? "สร้างโปรโมชันและส่งแจ้งเตือนแล้ว" : "สร้างโปรโมชันแล้ว");
    setModal(null);
  };

  const off = (p) => Math.max(0, Math.round((p.price - unitDiscount({ discountType: form.discountType, value }, p.price)) * 100) / 100);
  const toggleProduct = (id) => set("productIds", form.productIds.includes(id) ? form.productIds.filter((x) => x !== id) : [...form.productIds, id]);
  // ข้อความเตือนขึ้นเฉพาะเมื่อกรอกแล้วผิด ช่องที่ยังว่างแค่ทำให้ปุ่มกดไม่ได้
  const typed = form.value !== "" && (type !== "voucher" || form.minQty !== "");
  const unit = (
    <div className="pf-unit" role="radiogroup" aria-label="ลดเป็น">
      {[
        ["amount", "บาท"],
        ["percent", "%"],
      ].map(([key, label]) => (
        <button type="button" role="radio" aria-checked={form.discountType === key} className={form.discountType === key ? "is-on" : ""} onClick={() => set("discountType", key)} key={key}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <form className="pf" onSubmit={submit}>
      <p className="pf-intro">{INTRO[type]}</p>

      {type === "discount" && (
        <section className="pf-sec">
          <h3>ลดสินค้าชิ้นไหน</h3>
          {products.length ? (
            <div className="pf-products">
              {products.map((p) => {
                const on = form.productIds.includes(p.id);
                return (
                  <button type="button" className={"pf-prod" + (on ? " is-on" : "")} aria-pressed={on} onClick={() => toggleProduct(p.id)} key={p.id}>
                    <span className="pf-prod-img">
                      <ProductImage p={p} />
                    </span>
                    <span className="pf-prod-name">{p.name}</span>
                    <span className="pf-prod-price tabular">
                      {on && value > 0 ? (
                        <>
                          <s>{Nt(p.price)}</s> <b>{Nt(off(p))} บาท</b>
                        </>
                      ) : (
                        `${Nt(p.price)} บาท`
                      )}
                    </span>
                    <span className="pf-check" aria-hidden="true">
                      {on && <Icon name="check" size={14} />}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState>ยังไม่มีสินค้าในร้าน</EmptyState>
          )}
        </section>
      )}

      <section className="pf-sec">
        <h3>ลดเท่าไร</h3>
        {type === "voucher" && (
          <label className="pf-line">
            <span>เมื่อซื้อครบ</span>
            <input type="number" min="2" step="1" inputMode="numeric" value={form.minQty} onChange={(e) => set("minQty", e.target.value)} placeholder="3" aria-label="ซื้อครบกี่ชิ้น" />
            <span>ชิ้น (รวมทุกอย่างในร้าน)</span>
          </label>
        )}
        <div className="pf-line">
          <span>ลด</span>
          <input type="number" min="1" step="1" inputMode="decimal" value={form.value} onChange={(e) => set("value", e.target.value)} aria-label="ลดเท่าไร" />
          {unit}
        </div>
      </section>

      <div className="pf-preview" aria-live="polite">
        <small>ลูกค้าจะเห็น</small>
        <strong>{form.title.trim() || autoTitle}</strong>
      </div>

      {lossWarnings.map((w) => (
        <div className="loss-warning" role="alert" key={w.p.id}>
          <Icon name="alert" size={16} /> {w.p.name}: ราคาหลังลด {Nt(w.after)} บาท ต่ำกว่าต้นทุน {Nt(Number(w.p.cost))} บาท ขาดทุนชิ้นละ {Nt(w.loss)} บาท
        </div>
      ))}

      <details className="pf-more">
        <summary>ตั้งค่าเพิ่มเติม (ไม่ต้องกรอกก็ได้)</summary>
        <div className="stack">
          <Field label="ตั้งชื่อโปรโมชันเอง">
            <input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder={autoTitle} maxLength={60} />
          </Field>
          <Field label="ใช้ได้ถึงวันที่">
            <input type="date" min={today} value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />
          </Field>
        </div>
      </details>

      {!editing && (
        <label className="pf-switch">
          <span>
            <strong>แจ้งเตือนเพื่อนในโรงเรียน</strong>
            <small>ส่งแจ้งเตือนโปรโมชันนี้ให้ทุกคน</small>
          </span>
          <input type="checkbox" role="switch" checked={form.broadcast} onChange={(e) => set("broadcast", e.target.checked)} />
        </label>
      )}

      {typed && errors.length > 0 && <small className="error">{errors[0]}</small>}
      <Button variant="black full" disabled={errors.length > 0}>
        {editing ? "บันทึกโปรโมชัน" : "สร้างโปรโมชัน"}
      </Button>
    </form>
  );
}
