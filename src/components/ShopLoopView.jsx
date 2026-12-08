// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v80: Learning Loop ของร้าน (เลือกสินค้า + สรุปผล / เทียบตลาด) ใช้ร่วมกันระหว่างหน้าร้านของฉัน และหน้าดูร้านของครู
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีปุ่มแก้สินค้า สร้างโปรโมชัน หรือถาม AI แทนนักเรียน
import { useState } from "react";
import { LearningLoop } from "./LearningLoop.jsx";
import { ShopAnalysis } from "./ShopAnalysis.jsx";
import { EmptyState } from "./ui.jsx";
import { Q } from "../state/context.js";

const VIEWS = [
  ["rounds", "สรุปผล & AI"],
  ["analysis", "เทียบตลาด"],
];

export function ShopLoopView({ shop, readOnly = false }) {
  const { data } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [view, setView] = useState("rounds");
  const [selectedProductId, setSelectedProductId] = useState(() => products[0]?.id || "");
  const activeProductId = products.some((p) => p.id === selectedProductId) ? selectedProductId : products[0]?.id || "";
  if (readOnly && !products.length) return <EmptyState icon="chart">ร้านนี้ยังไม่มีสินค้า</EmptyState>;
  return (
    <>
      {/* การ์ดควบคุมรวมก้อนเดียว: เลือกสินค้าในร้าน + สลับมุมมอง */}
      <div className="ll2-control-card">
        {products.length > 1 && (
          <div className="ll2-control-prods">
            <div className="ll2-prod-card-head">
              <span>สินค้าในร้าน ({products.length})</span>
              <small>แตะเพื่อดูรายสินค้า</small>
            </div>
            <div className="ll2-prod-bar" role="tablist" aria-label="เลือกสินค้าในร้าน">
              {products.map((p) => {
                const isActive = p.id === activeProductId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={"ll2-prod-pill" + (isActive ? " active" : "")}
                    onClick={() => setSelectedProductId(p.id)}
                  >
                    {p.image ? <img src={p.image} alt="" className="ll2-prod-thumb" /> : <span className="ll2-prod-dot" aria-hidden="true">🛍️</span>}
                    <span className="truncate">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="insights-subnav" role="tablist" aria-label="มุมมองของ Learning Loop">
          {VIEWS.map(([key, label]) => (
            <button type="button" role="tab" aria-selected={view === key} className={view === key ? "active" : ""} onClick={() => setView(key)} key={key}>
              {readOnly && key === "rounds" ? "สรุปผล" : label}
            </button>
          ))}
        </div>
      </div>

      {view === "rounds" && <LearningLoop shop={shop} selectedProductId={activeProductId} hideProductPicker readOnly={readOnly} />}
      {view === "analysis" && (
        <ShopAnalysis
          shop={shop}
          selectedProductId={activeProductId}
          hideProductPicker
          readOnly={readOnly}
          onOpenRounds={(productId) => {
            if (productId) setSelectedProductId(productId);
            setView("rounds");
          }}
        />
      )}
    </>
  );
}
