// modals/RelistModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ขายอีกรอบ: สินค้าเดิม ไม่ต้องสร้างใหม่ แก้รูป ราคา ต้นทุน ค่าใช้จ่าย และจำนวน (เหมือนแก้โพสต์) แล้วเปิดรอบขายใหม่
import { useState } from "react";
import { Art } from "../components/Art.jsx";
import { Button, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { uploadImage } from "../utils/upload.js";

/** รอบล่าสุดของสินค้า (ไม่มีบันทึกรอบ = รอบที่ 1) */
export function lastRoundOf(data, productId) {
  const rounds = (data.sellingRounds || []).filter((r) => r.productId === productId);
  return rounds.sort((x, y) => Number(y.roundNo || 0) - Number(x.roundNo || 0))[0] || null;
}

const costOf = (round, type) => {
  const items = (round?.costItems || []).filter((c) => c.type === type);
  if (!items.length) return null;
  return items.reduce((sum, c) => sum + Number(c.amount || 0) / (type === "variable" ? Number(c.coversUnits || 1) : 1), 0);
};
const str = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? "" : String(Math.round(Number(n) * 100) / 100));

export function RelistModal({ productId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const p = data.products.find((x) => x.id === productId);
  const round = p ? lastRoundOf(data, p.id) : null;
  const now = round?.roundNo || 1;
  const isPre = round ? round.saleMode === "preorder" : Number(p?.leadDays || 0) > 0;
  const [form, setForm] = useState(() => ({
    image: p?.image || "",
    price: str(round?.price ?? p?.price),
    unitCost: str(costOf(round, "variable") ?? p?.cost),
    otherCost: str(costOf(round, "fixed")),
    qty: str(isPre ? round?.preorderPlan?.bookingCap ?? p?.stock : round?.readyPlan?.preparedQty ?? p?.stock),
  }));
  const [busy, setBusy] = useState(false);
  if (!p) return <p>ไม่พบสินค้านี้</p>;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const n = (v) => (v === "" ? null : Number(v));
  const price = n(form.price);
  const unitCost = n(form.unitCost);
  const perUnit = price !== null && unitCost !== null ? price - unitCost : null;

  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const { url } = await uploadImage(file, { maxSide: 1280, quality: 0.72, maxBytes: 200 * 1024 });
      setForm((f) => ({ ...f, image: url }));
    } catch (err) {
      toast(err?.message || "อัปโหลดรูปไม่สำเร็จ");
    }
    setBusy(false);
  };

  const submit = (e) => {
    e.preventDefault();
    dispatch({ type: "ROUND_RELIST", productId: p.id, user: user.id, values: form });
    toast(`ลงขาย ${p.name} รอบที่ ${now + 1} แล้ว สินค้าขึ้นตลาดนัดแล้ว`);
    setModal(null);
  };

  const Num = ({ k, label, hint, unit = "บาท", required }) => (
    <label className="rl-field">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <div className="rl-input">
        <input type="number" inputMode="decimal" min="0" step="any" required={required} value={form[k]} onChange={set(k)} />
        <b>{unit}</b>
      </div>
    </label>
  );

  return (
    <form className="rl" onSubmit={submit}>
      {/* รูปสินค้าใหญ่ แตะเพื่อเปลี่ยน แบบแก้โพสต์ */}
      <label className={"rl-photo" + (busy ? " is-busy" : "")}>
        {form.image ? <img src={form.image} alt={p.name} /> : <Art name="bag" tint="t-lime" />}
        <span className="rl-photo-btn">
          <Icon name="image" size={16} />
          {busy ? "กำลังอัปโหลด" : form.image ? "เปลี่ยนรูป" : "ใส่รูปสินค้า"}
        </span>
        <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
      </label>

      <div className="rl-title">
        <strong>{p.name}</strong>
        <span className="em-pill is-mine">
          รอบที่ {now} → รอบที่ {now + 1}
        </span>
      </div>

      <div className="rl-grid">
        {Num({ k: "price", label: "ราคาขาย", hint: "ต่อชิ้น", required: true })}
        {Num({ k: "unitCost", label: "ต้นทุน", hint: "ต่อชิ้น" })}
        {Num({ k: "otherCost", label: "ค่าใช้จ่ายอื่น", hint: "ทั้งรอบ เช่น ค่าบรรจุภัณฑ์ ค่าเดินทาง" })}
        {Num({ k: "qty", label: isPre ? "รับจองได้" : "จำนวนที่ทำไว้ขาย", unit: "ชิ้น", required: true })}
      </div>

      {perUnit !== null && (
        <p className={"rl-sum" + (perUnit < 0 ? " is-bad" : "")}>
          {perUnit < 0 ? "ขาดทุน" : "เหลือ"} {Math.abs(Math.round(perUnit * 100) / 100)} บาท ต่อชิ้น จากราคาและต้นทุนที่ใส่
        </p>
      )}

      <Button variant="black full" icon="refresh" disabled={busy || !form.price || form.qty === ""}>
        ลงขายรอบที่ {now + 1}
      </Button>
      <p className="rl-note">ผลของรอบที่ {now} ยังดูได้ในร้านของฉัน → Learning Loop → บันทึกรอบขาย</p>
    </form>
  );
}
