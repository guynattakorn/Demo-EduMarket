// components/ProductImage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useState } from "react";
import { initialOf } from "./Avatar.jsx";

const CATEGORY_STYLE = {
  "อาหาร & เครื่องดื่ม": {
    tone: "food",
    path: "M7 11h10l-1 8a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2l-1-8zM5 11h14M12 11V5l3-2",
  },
  "แฮนด์เมด": {
    tone: "craft",
    path: "M12 3l2.2 5.3L20 10.5l-4.4 3.7L17 20l-5-3.1L7 20l1.4-5.8L4 10.5l5.8-2.2L12 3z",
  },
  "เครื่องเขียน": {
    tone: "stationery",
    path: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  },
};

function categoryVisual(p) {
  const hay = `${p?.category || ""} ${p?.name || ""}`;
  if (p?.category === "อื่นๆ") return { tone: "neutral", path: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8" };
  if (/อาหาร|เครื่องดื่ม|ขนม|ชา|นม|กาแฟ|คุกกี้|วาฟเฟิล|ข้าว|ผลไม้|น้ำ/.test(hay)) return CATEGORY_STYLE["อาหาร & เครื่องดื่ม"];
  if (/แฮนด์เมด|ทำมือ|ถัก|กำไล|พวงกุญแจ|เทียน|สบู่|กระเป๋า|แคคตัส|ไหมพรม/.test(hay)) return CATEGORY_STYLE["แฮนด์เมด"];
  if (/เครื่องเขียน|สมุด|ปากกา|ดินสอ|สติกเกอร์|คั่นหนังสือ/.test(hay)) return CATEGORY_STYLE["เครื่องเขียน"];
  return { tone: "neutral", path: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8" };
}

/** รูปสินค้า (ถ้ายังไม่มีรูป แสดง Soft Category Editorial Placeholder แทนกล่องเทาว่างๆ) */
export function ProductImage({ p, large = false }) {
  const cat = categoryVisual(p);
  // v146: รูปเสีย/โหลดไม่ขึ้น → ใช้ตัวสำรองแบบเดียวกับสินค้าที่ไม่มีรูป (ไม่โชว์ไอคอนรูปแตก)
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [p?.image]);
  const hasImg = Boolean(p?.image) && !failed;
  return (
    <div className={"product-art" + (large ? " large" : "") + (!hasImg ? ` is-placeholder tone-${cat.tone}` : "")}>
      {hasImg ? (
        <img src={p.image} alt={p.name} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="product-placeholder" role="img" aria-label={p?.name || "สินค้า"}>
          <svg
            className="product-placeholder-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={cat.path} />
          </svg>
          <span className="product-placeholder-letter">{initialOf(p?.name)}</span>
        </div>
      )}
    </div>
  );
}
