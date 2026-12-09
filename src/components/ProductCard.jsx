// components/ProductCard.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { pickupShort } from "../lib/pickup.js";
import { isNoCap, leadDaysOf } from "../config/constants.js";
import { productPricing } from "../lib/pricing.js";
import { dealsOf } from "../lib/deals.js";
import { Q } from "../state/context.js";
import { Xu } from "../state/selectors.js";
import { Nt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { Icon } from "./ui.jsx";

export const stockLabel = (p) => (isNoCap(p) ? "รับจองไม่จำกัด" : p.stock <= 0 ? "หมด" : `เหลือ ${p.stock} ชิ้น`);
const LOW_STOCK = 3;

function shortBooth(location) {
  if (!location) return "";
  const s = String(location).trim();
  const m = s.match(/บูธ\s*[A-Za-z0-9]+/);
  return m ? m[0] : s;
}

/** การ์ดสินค้าในตลาดนัด: รูป 1:1 · ชื่อ · ราคา · โปรโมชัน · จุดนัดรับ · เหลือกี่ชิ้น · ดาว */
export function ProductCard({ p, observer = false, soldCount }) {
  const { data, user, role, dispatch, setModal } = Q();
  const shop = data.shops.find((s) => s.id === p.shopId);
  const pricing = productPricing(data, p);
  const rating = Xu(data, p.id);
  const reviewCount = data.reviews.filter((r) => r.productId === p.id).length;
  const lead = leadDaysOf(p);

  // v61: การ์ดบอกครบในที่เดียว: ของอะไร ราคา ส่วนลด/ซื้อครบลด เหลือกี่ชิ้น นัดรับที่ไหน กี่ดาว
  const deals = dealsOf(data, p, pricing);
  const discount = deals.find((d) => d.kind === "discount");
  const voucher = deals.find((d) => d.kind === "voucher");

  // v60: จุดนัดรับที่ร้านกำหนดในโพสต์ (ไม่ระบุ = บูธของร้าน)
  const boothText = shortBooth(pickupShort(p, shop)) || shop?.name || "";

  const open = () => {
    dispatch({ type: "VIEW", id: p.id });
    setModal({ type: "product", id: p.id });
  };

  return (
    <article className={"pcard" + (p.stock <= 0 ? " is-out" : "")} role="listitem">
      <div className="pcard-media">
        <button type="button" className="pcard-image" onClick={open} aria-label={"ดู " + p.name}>
          <ProductImage p={p} />
        </button>
        {p.stock <= 0 && <span className="pcard-soldout">สินค้าหมด</span>}
      </div>

      {/* v67: ทุกการ์ดมีแถวเท่ากันเป๊ะ (ชื่อ 2 บรรทัด · ราคา | ช่องส่วนลด · แถวโปร · จุดนัดรับ · เหลือ | ดาว) มีหรือไม่มีส่วนลดก็สูงเท่ากัน สีเดียวกัน */}
      <div className="pcard-body pc3">
        <button type="button" className="pc3-name" onClick={open}>
          <span className="line-clamp-2">{p.name}</span>
        </button>
        <div className="pc3-row pc3-price">
          <strong className="tabular">{Nt(pricing.price)} บาท</strong>
          <span className={"pc3-slot" + (discount ? "" : " is-empty")}>{discount ? discount.text : ""}</span>
        </div>
        <div className="pc3-row pc3-deal">{voucher ? <span className="pc3-slot">{voucher.text}</span> : null}</div>
        <div className="pc3-foot">
          <div className="pc3-row pc3-meta">
            <Icon name="pin" size={13} />
            <span className="truncate">{boothText || "-"}</span>
          </div>
          <div className="pc3-row pc3-meta tabular">
            <span className="truncate">
              {stockLabel(p)}
              {lead > 0 && p.stock > 0 ? ` · รอ ${lead} วัน` : ""}
            </span>
            <span className="pc3-star">{reviewCount > 0 ? `★ ${rating.toFixed(1)}` : "★ -"}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
