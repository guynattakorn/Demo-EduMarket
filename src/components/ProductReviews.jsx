// components/ProductReviews.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v81: แอดมินตรวจสินค้าที่นักเรียนลงขายใหม่ อนุมัติแล้วสินค้าถึงขึ้นตลาดนัด หรือบอกนักเรียนว่าต้องแก้อะไร
import { useState } from "react";
import { lastRoundOf } from "../lib/setup-flow.js";
import { reviewOf } from "../lib/product-review.js";
import { Q } from "../state/context.js";
import { Nt, Pt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { Button } from "./ui.jsx";

const baht = (n) => (n == null || !Number.isFinite(Number(n)) ? "-" : `${Nt(Number(n))} บาท`);

/** การ์ดตรวจสินค้า 1 ชิ้น */
export function ProductReviewCard({ product }) {
  const { data, user, dispatch, toast } = Q();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const shop = data.shops.find((s) => s.id === product.shopId);
  const cls = data.classes.find((c) => c.id === shop?.classId);
  const r = lastRoundOf(data, product.id);
  const pre = r ? r.saleMode === "preorder" : Number(product.leadDays || 0) > 0;
  const fixed = (r?.costItems || []).filter((c) => c.type === "fixed").reduce((a, c) => a + Number(c.amount || 0), 0);
  const images = product.images?.length ? product.images : product.image ? [product.image] : [];
  const rows = [
    ["ร้าน", `${shop?.name || "-"} · ${cls?.name || "ยังไม่มีห้อง"}`],
    ["ราคา", baht(product.price)],
    ["ต้นทุนต่อชิ้น", baht(product.cost)],
    ["ต้นทุนครั้งเดียว", r ? baht(fixed) : "-"],
    ["วิธีขาย", pre ? `รับจอง ${product.noCap ? "ไม่จำกัดจำนวน" : `สูงสุด ${Nt(product.stock)} ชิ้น`}${r?.preorderPlan?.openDays ? ` · เปิดจอง ${r.preorderPlan.openDays} วัน · เตรียม ${r.preorderPlan.prepDays ?? 0} วัน` : r?.pickupDate ? ` · นัดรับ ${Pt(r.pickupDate)}` : ""}` : `พร้อมส่ง ${Nt(product.stock)} ชิ้น`],
    ["ได้ของมาจาก", r?.setup?.source === "buy" ? "ซื้อมาขายต่อ" : r?.setup?.source === "make" ? "ทำเอง" : "-"],
    ["หมวด", product.category || "-"],
    ["นัดรับ", [product.pickupPlace, (product.pickupSlots || []).join(", ")].filter(Boolean).join(" · ") || "-"],
  ];
  const review = (approve) => {
    dispatch({ type: "PRODUCT_REVIEW", productId: product.id, user: user.id, approve, reason });
    toast(approve ? `${product.name} ขึ้นตลาดนัดแล้ว` : "ส่งเรื่องให้นักเรียนแก้แล้ว");
    setAsking(false);
    setReason("");
  };
  return (
    <article className="sa-card pr-card is-pending">
      <header className="pr-head">
        <span className="pr-thumb">
          <ProductImage p={product} />
        </span>
        <div className="truncate">
          <strong className="truncate">{product.name}</strong>
          {(product.submittedAt || product.createdAt) && <small>ส่งเมื่อ {Pt(product.submittedAt || product.createdAt)}</small>}
        </div>
      </header>
      {images.length > 1 && (
        <div className="pr-imgs">
          {images.map((src) => (
            <img src={src} alt="" key={src} loading="lazy" />
          ))}
        </div>
      )}
      <dl className="sa-info">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {product.description && <p className="pr-desc">{product.description}</p>}
      {!asking ? (
        <div className="sa-actions">
          <Button variant="black small" onClick={() => review(true)}>
            อนุมัติ ขึ้นตลาดนัด
          </Button>
          <Button variant="outline small" onClick={() => setAsking(true)}>
            ขอให้แก้
          </Button>
        </div>
      ) : (
        <div className="sa-ask">
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="บอกนักเรียนว่าต้องแก้อะไร เช่น รูปไม่ตรงกับสินค้า" aria-label="สิ่งที่ต้องแก้" />
          <div className="sa-actions">
            <Button variant="black small" disabled={!reason.trim()} onClick={() => review(false)}>
              ส่งให้นักเรียนแก้
            </Button>
            <Button variant="text small" onClick={() => setAsking(false)}>
              ยกเลิก
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

/** รายการสินค้ารอตรวจ (หน้าแอดมิน) */
export function ProductReviews() {
  const { data } = Q();
  const waiting = data.products.filter((p) => reviewOf(p) === "pending");
  if (!waiting.length) return <p className="sa-empty">ไม่มีสินค้ารอตรวจ</p>;
  return (
    <div className="sa-list">
      {waiting.map((p) => (
        <ProductReviewCard product={p} key={p.id} />
      ))}
    </div>
  );
}
