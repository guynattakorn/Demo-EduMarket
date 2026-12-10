// modals/RestockModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v144 เติมของ (รีสต็อก): บอกจำนวนที่ทำเพิ่ม → สต็อกเพิ่มทันที ยังอยู่รอบขายเดิม (ขายอีกรอบแบบเปลี่ยนราคา/ต้นทุน ใช้ "ลงขายอีกรอบ")
import { useState } from "react";
import { ProductImage } from "../components/ProductImage.jsx";
import { Button, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { Nt } from "../utils/format.js";

const QUICK = [5, 10, 20];

export function RestockModal({ productId }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const p = data.products.find((x) => x.id === productId);
  const [qty, setQty] = useState("");
  if (!p) return <p>ไม่พบสินค้านี้</p>;
  const stock = Math.max(0, Number(p.stock) || 0);
  const n = Math.round(Number(qty) || 0);
  const ok = n > 0 && n <= 9999;
  const step = (d) => setQty(String(Math.min(9999, Math.max(0, n + d))));
  const submit = (e) => {
    e.preventDefault();
    if (!ok) return;
    dispatch({ type: "PRODUCT_RESTOCK", productId: p.id, qty: n, user: user.id });
    toast(`เติม ${p.name} ${Nt(n)} ชิ้นแล้ว เหลือขาย ${Nt(stock + n)} ชิ้น`);
    setModal(null);
  };
  return (
    <form className="rk" onSubmit={submit}>
      <div className="rk-prod">
        <span className="rk-thumb">
          <ProductImage p={p} />
        </span>
        <span className="rk-prod-t">
          <strong className="truncate">{p.name}</strong>
          <small className={stock <= 0 ? "is-out" : ""}>{stock <= 0 ? "ตอนนี้สินค้าหมด" : `ตอนนี้เหลือ ${Nt(stock)} ชิ้น`}</small>
        </span>
      </div>

      <label className="rk-lbl" htmlFor="rk-qty">
        ทำเพิ่มกี่ชิ้น
      </label>
      <div className="rk-step">
        <button type="button" onClick={() => step(-1)} disabled={n <= 0} aria-label="ลดจำนวน">
          <Icon name="minus" size={18} />
        </button>
        <input id="rk-qty" inputMode="numeric" autoComplete="off" placeholder="0" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        <button type="button" onClick={() => step(1)} aria-label="เพิ่มจำนวน">
          <Icon name="plus" size={18} />
        </button>
      </div>
      <div className="rk-quick">
        {QUICK.map((q) => (
          <button type="button" className={n === q ? "is-on" : ""} onClick={() => setQty(String(q))} key={q}>
            +{q}
          </button>
        ))}
      </div>

      <p className={"rk-sum" + (ok ? " is-ok" : "")}>{ok ? `เติมแล้วจะมีขาย ${Nt(stock + n)} ชิ้น` : "ใส่จำนวนที่ทำเพิ่ม"}</p>
      <p className="rk-note">นับรวมในรอบขายเดิม ถ้าจะเปลี่ยนราคาหรือต้นทุน ให้ลงขายอีกรอบแทน</p>

      <Button type="submit" variant="primary rk-go" disabled={!ok}>
        เติมของ
      </Button>
    </form>
  );
}
