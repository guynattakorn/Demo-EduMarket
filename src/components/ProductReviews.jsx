// components/ProductReviews.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v81: แอดมินตรวจสินค้าที่นักเรียนลงขายใหม่ อนุมัติแล้วสินค้าถึงขึ้นตลาดนัด หรือบอกนักเรียนว่าต้องแก้อะไร
import { useState } from "react";
import { lastRoundOf } from "../lib/setup-flow.js";
import { REVIEW_LABEL, reviewOf } from "../lib/product-review.js";
import { Q } from "../state/context.js";
import { Nt, Pt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { Button } from "./ui.jsx";

// v111: ชิปเหตุผลขอให้แก้ที่ใช้บ่อย แตะแล้วเติมลงช่องเหตุผล
const QUICK_REASONS = ["รูปไม่ตรงกับสินค้า", "รูปไม่ชัด", "รายละเอียดไม่ครบ", "ราคาต่ำกว่าต้นทุน", "ไม่เหมาะกับการขายในโรงเรียน"];

const baht = (n) => (n == null || !Number.isFinite(Number(n)) ? "-" : `${Nt(Number(n))} บาท`);

/** การ์ดตรวจสินค้า 1 ชิ้น */
export function ProductReviewCard({ product }) {
  const { data, user, dispatch, toast, setModal } = Q();
  const state = reviewOf(product);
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
    ["หมวด", product.category || "-"],
    ["นัดรับ", [(product.pickupPlaces?.length ? product.pickupPlaces : [product.pickupPlace]).filter(Boolean).join(" / "), (product.pickupSlots || []).join(", ")].filter(Boolean).join(" · ") || "-"],
  ];
  // v111: ถอดสินค้าที่ขึ้นตลาดนัดแล้ว (ปิดการขาย) / ลบสินค้าถาวร
  const takeDown = () =>
    setModal({
      type: "confirm",
      title: "ถอดสินค้านี้จากตลาดนัด?",
      body: `${product.name} จะปิดการขาย ร้านเปิดขายใหม่เองได้`,
      confirmLabel: "ถอดจากตลาดนัด",
      action: () => {
        dispatch({ type: "PRODUCT_QUICK", id: product.id, patch: { active: false }, user: user.id });
        toast(`ถอด ${product.name} แล้ว`);
      },
    });
  const remove = () =>
    setModal({
      type: "confirm",
      title: "ลบสินค้านี้?",
      body: `ลบ "${product.name}" ถาวร ประวัติออเดอร์เดิมยังอยู่`,
      action: () => {
        dispatch({ type: "DELETE_PRODUCT", id: product.id, user: user.id });
        toast("ลบสินค้าแล้ว");
      },
    });
  const review = (approve) => {
    dispatch({ type: "PRODUCT_REVIEW", productId: product.id, user: user.id, approve, reason });
    toast(approve ? `${product.name} ขึ้นตลาดนัดแล้ว` : "ส่งเรื่องให้นักเรียนแก้แล้ว");
    setAsking(false);
    setReason("");
  };
  return (
    <article className={"sa-card pr-card is-" + state}>
      <header className="pr-head">
        <div className="truncate">
          <strong className="truncate">{product.name}</strong>
          {(product.submittedAt || product.createdAt) && <small>ส่งเมื่อ {Pt(product.submittedAt || product.createdAt)}</small>}
        </div>
        {state !== "pending" && <span className={"pr-state is-" + state}>{product.active === false && state === "approved" ? "ปิดการขาย" : REVIEW_LABEL[state]}</span>}
      </header>
      {/* v111: แตะรูปเพื่อดูขนาดเต็ม · v145: รูปแสดงครั้งเดียว (เอารูปเล็กบนหัวการ์ดออก) หลายรูปเรียงต่อไปทางขวา */}
      {images.length > 0 ? (
        <div className="pr-imgs">
          {images.map((src, i) => (
            <button type="button" className="pr-img" onClick={() => setModal({ type: "image", src, alt: `${product.name} รูปที่ ${i + 1}` })} aria-label={`ดูรูปที่ ${i + 1} ขนาดเต็ม`} key={src}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : (
        <div className="pr-imgs">
          <span className="pr-img pr-img-art">
            <ProductImage p={product} />
          </span>
        </div>
      )}
      {state === "rejected" && product.reviewReason && <p className="pr-reason">
          <b>เหตุผลที่ยังไม่ผ่าน</b>
          {product.reviewReason}
        </p>}
      <dl className="sa-info">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {product.description && <p className="pr-desc">{product.description}</p>}
      {state !== "pending" ? (
        <div className="sa-actions">
          {state === "approved" && product.active !== false && (
            <Button variant="outline small" onClick={takeDown}>
              ถอดจากตลาดนัด
            </Button>
          )}
          <Button variant="danger small" icon="trash" onClick={remove}>
            ลบสินค้า
          </Button>
        </div>
      ) : !asking ? (
        <div className="sa-actions">
          <Button variant="black small" onClick={() => review(true)}>
            อนุมัติ ขึ้นตลาดนัด
          </Button>
          <Button variant="outline small" onClick={() => setAsking(true)}>
            ขอให้แก้
          </Button>
          <Button variant="text small" icon="trash" onClick={remove}>
            ลบ
          </Button>
        </div>
      ) : (
        <div className="sa-ask">
          <div className="pr-quick" role="group" aria-label="เหตุผลที่ใช้บ่อย">
            {QUICK_REASONS.map((q) => (
              <button type="button" className={"pr-chip" + (reason.includes(q) ? " is-on" : "")} onClick={() => setReason((r) => (r.includes(q) ? r : r.trim() ? `${r.trim()} · ${q}` : q))} key={q}>
                {q}
              </button>
            ))}
          </div>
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

// v111: แท็บกรอง รอตรวจ | ขอให้แก้ | ขึ้นตลาดนัดแล้ว
const REVIEW_TABS = [
  ["pending", "รอตรวจ", "ไม่มีสินค้ารอตรวจ"],
  ["rejected", "ขอให้แก้", "ไม่มีสินค้าที่รอนักเรียนแก้"],
  ["approved", "ขึ้นตลาดนัดแล้ว", "ยังไม่มีสินค้าบนตลาดนัด"],
];

/** รายการสินค้าตามสถานะตรวจ (หน้าแอดมิน) */
export function ProductReviews() {
  const { data } = Q();
  const [tab, setTab] = useState("pending");
  const [query, setQuery] = useState("");
  const count = (k) => data.products.filter((p) => reviewOf(p) === k).length;
  const q = query.trim().toLowerCase();
  const list = data.products
    .filter((p) => reviewOf(p) === tab)
    .filter((p) => !q || `${p.name} ${data.shops.find((s) => s.id === p.shopId)?.name || ""}`.toLowerCase().includes(q))
    .sort((a, b) => new Date(b.submittedAt || b.createdAt || 0) - new Date(a.submittedAt || a.createdAt || 0));
  const empty = REVIEW_TABS.find(([k]) => k === tab)[2];
  return (
    <div className="pr-wrap">
      <div className="of-row pr-tabs" role="tablist" aria-label="สถานะตรวจสินค้า">
        {REVIEW_TABS.map(([k, label]) => (
          <button type="button" role="tab" aria-selected={tab === k} className={"of" + (tab === k ? " is-on" : "")} onClick={() => setTab(k)} key={k}>
            {label} <b className="tabular">{Nt(count(k))}</b>
          </button>
        ))}
      </div>
      {tab === "approved" && (
        <label className="ad-search pr-search">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาสินค้าหรือร้าน" aria-label="ค้นหาสินค้า" />
        </label>
      )}
      {list.length ? (
        <div className="sa-list">
          {list.map((p) => (
            <ProductReviewCard product={p} key={p.id} />
          ))}
        </div>
      ) : (
        <p className="sa-empty">{q ? "ไม่พบสินค้าที่ค้นหา" : empty}</p>
      )}
    </div>
  );
}
