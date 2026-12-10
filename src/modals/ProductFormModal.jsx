// modals/ProductFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useState } from "react";
import { ProductImage } from "../components/ProductImage.jsx";
import { Button, Field, Icon } from "../components/ui.jsx";
import { CATEGORIES, DESC_MAX, MAX_LEAD_DAYS, NAME_CELLS, NAME_MAX, categoryOf, leadDaysOf } from "../config/constants.js";
import { limitCells, textCells } from "../lib/name-limit.js";
import { Q } from "../state/context.js";
import { St, ct } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";

/** ฟอร์มเพิ่ม/แก้ไขสินค้า (อัปโหลดรูปผ่าน /api/upload) — เดิมชื่อ i1 */
export function ProductFormModal({ id, shopId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const existing = data.products.find((p) => p.id === id);
  const [form, setForm] = useState(
    existing
      ? { ...existing, category: categoryOf(existing), cost: existing.cost ?? "", leadDays: leadDaysOf(existing), images: existing.images?.length ? existing.images : existing.image ? [existing.image] : [] }
      : {
          name: "",
          price: 25,
          stock: 10,
          category: CATEGORIES[0],
          description: "",
          emoji: "",
          color: "lime",
          leadDays: 0,
          cost: "",
          image: "",
          images: [],
          active: true,
        },
  );
  const [reason, setReason] = useState("");
  const [uploading, setUploading] = useState(false);
  const set = (key, value) => setForm({ ...form, [key]: value });

  const priceNum = Number(form.price);
  const hasCost = form.cost !== "" && form.cost !== null && form.cost !== undefined && Number.isFinite(Number(form.cost));
  const costNum = hasCost ? Number(form.cost) : null;
  const margin = hasCost && Number.isFinite(priceNum) && priceNum > 0 ? Math.round((priceNum - costNum) * 100) / 100 : null;
  const marginPct = margin !== null && priceNum > 0 ? Math.round((margin / priceNum) * 100) : null;

  const MAX_IMAGES = 6;
  const setImages = (images) => setForm((f) => ({ ...f, images, image: images[0] || "" }));
  const onImage = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, MAX_IMAGES - form.images.length));
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    const urls = [];
    for (const file of files) {
      try {
        const { url } = await uploadImage(file, { maxSide: 1280, quality: 0.72, maxBytes: 200 * 1024 });
        if (url) urls.push(url);
      } catch (err) {
        toast(err.message);
      }
    }
    setForm((f) => {
      const images = [...f.images, ...urls].slice(0, MAX_IMAGES);
      return { ...f, images, image: images[0] || "" };
    });
    setUploading(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        dispatch({
          type: "PRODUCT",
          user: user.id,
          reason: reason.trim() || "แก้ไขสินค้าจากหน้าร้าน",
          item: {
            ...form,
            id: id || St("p"),
            createdAt: existing?.createdAt || ct(),
            shopId,
            name: form.name.trim(),
            price: Number(form.price),
            stock: Number(form.stock),
            leadDays: Math.min(MAX_LEAD_DAYS, Math.max(0, Math.round(Number(form.leadDays) || 0))),
            cost: form.cost === "" || form.cost === null ? null : Number(form.cost),
          },
        });
        toast(id ? "บันทึกสินค้าแล้ว" : "ส่งให้แอดมินตรวจแล้ว สินค้าจะขึ้นตลาดนัดเมื่ออนุมัติ");
        setModal(null);
      }}
    >
      <div className="two-col">
        <div>
          <Field label="ชื่อสินค้า">
            <input required maxLength={NAME_MAX} value={form.name} onChange={(e) => set("name", limitCells(e.target.value, form.name, NAME_CELLS))} />
            <small className={"pe-count tabular" + (textCells(form.name) > NAME_CELLS ? " is-over" : "")}>{textCells(form.name)}/{NAME_CELLS} ตัวอักษร</small>
          </Field>
          <Field label="หมวดหมู่">
            <select value={form.category} onChange={(e) => set("category", e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div className="two-col">
            <Field label="ราคาขาย (บาท)">
              <input required type="number" min="1" max="99999" step="0.01" inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} />
            </Field>
            <Field label="สต็อก (ชิ้น)">
              <input required type="number" min="0" max="99999" step="1" inputMode="numeric" value={form.stock} onChange={(e) => set("stock", e.target.value)} />
            </Field>
          </div>
          <Field label="ต้นทุนต่อชิ้น (บาท)">
            <input type="number" min="0" max="99999" step="0.01" inputMode="decimal" required={true} value={form.cost ?? ""} onChange={(e) => set("cost", e.target.value)} placeholder="เช่น 15" />
          </Field>
          {margin !== null && (
            <div className={"pform-margin tabular" + (margin < 0 ? " is-loss" : margin === 0 ? " is-even" : " is-profit")} role="status">
              {margin < 0
                ? `ราคาขายต่ำกว่าต้นทุน ${Math.abs(margin)} บาท/ชิ้น`
                : margin === 0
                  ? "เท่าทุน (กำไร 0 บาท/ชิ้น)"
                  : `กำไรเบื้องต้น ${margin} บาท/ชิ้น (${marginPct}%)`}
            </div>
          )}
          <Field label="พร้อมส่งมอบใน (วัน)">
            <input
              type="number"
              min="0"
              max={MAX_LEAD_DAYS}
              step="1"
              inputMode="numeric"
              value={form.leadDays ?? 0}
              onChange={(e) => set("leadDays", e.target.value)}
            />
          </Field>
          <small className="hint lead-hint">
            {Number(form.leadDays) > 0 ? `ลูกค้าจะเห็นว่า "ส่งมอบใน ${Math.round(Number(form.leadDays))} วัน"` : "0 = พร้อมส่งทันที"}
          </small>
          <label className="checkbox">
            <input type="checkbox" checked={form.active !== false} onChange={(e) => set("active", e.target.checked)} /> เปิดขาย
          </label>
        </div>
        <div>
          <div className="field">
            <span>รูปสินค้า</span>
            <div className="pf-photos">
              {form.images.map((src, i) => (
                <div className={"pf-ph" + (i === 0 ? " is-cover" : "")} key={src + i}>
                  <button type="button" className="pf-ph-img" onClick={() => i > 0 && setImages([src, ...form.images.filter((_, j) => j !== i)])} aria-label={i === 0 ? "รูปหลัก" : "ตั้งเป็นรูปหลัก"}>
                    <img src={src} alt="" />
                  </button>
                  {i === 0 && <span className="pf-ph-cover">รูปหลัก</span>}
                  <button type="button" className="pf-ph-x" onClick={() => setImages(form.images.filter((_, j) => j !== i))} aria-label="ลบรูปนี้">
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ))}
              {form.images.length < MAX_IMAGES && (
                <label className={"pf-ph-add" + (uploading ? " is-busy" : "")}>
                  <Icon name="image" size={22} />
                  <span>{uploading ? "กำลังอัปโหลด" : form.images.length ? "เพิ่มรูป" : "เลือกรูป"}</span>
                  <input type="file" accept="image/*" multiple hidden onChange={onImage} disabled={uploading} />
                </label>
              )}
            </div>
          </div>
          <Field label="รายละเอียด">
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={DESC_MAX} />
          </Field>
        </div>
      </div>
      {id && (
        <Field label="หมายเหตุการปรับ (ไม่บังคับ)">
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} />
        </Field>
      )}
      <Button variant="black full" disabled={uploading || !form.name.trim()}>
        {uploading ? "กำลังอัปโหลดรูป…" : "บันทึก"}
      </Button>
      {id && existing && (
        <Button
          type="button"
          variant="danger full"
          icon="trash"
          style={{ marginTop: 8 }}
          onClick={() =>
            setModal({
              type: "confirm",
              title: "ลบสินค้านี้?",
              body: `ลบ "${existing.name}" ออกจากร้านและตลาดนัดถาวร (ประวัติออเดอร์เดิมยังอยู่)`,
              action: () => {
                dispatch({ type: "DELETE_PRODUCT", id: existing.id });
                toast("ลบสินค้าแล้ว");
              },
            })
          }
        >
          ลบสินค้านี้
        </Button>
      )}
    </form>
  );
}
