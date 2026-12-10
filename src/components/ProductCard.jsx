// components/ProductCard.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { isNoCap, leadDaysOf } from "../config/constants.js";
import { productPricing } from "../lib/pricing.js";
import { dealsOf } from "../lib/deals.js";
import { Q } from "../state/context.js";
import { Xu } from "../state/selectors.js";
import { Nt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { Icon } from "./ui.jsx";
import { REVIEW_LABEL, reviewOf } from "../lib/product-review.js";

export const stockLabel = (p) => (isNoCap(p) ? "รับจองไม่จำกัด" : p.stock <= 0 ? "หมด" : `เหลือ ${p.stock} ชิ้น`);
const LOW_STOCK = 3;

/** การ์ดสินค้าในตลาดนัด: รูป 1:1 · ชื่อ · ราคา · โปรโมชัน · จุดนัดรับ · เหลือกี่ชิ้น · ดาว */
export function ProductCard({ p, observer = false, soldCount, hot = false, showReview = false }) {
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


  // v111: สินค้าหมด = สต็อก 0 และไม่ใช่รับจองไม่จำกัด · เจ้าของร้านเปิดดูของตัวเองไม่นับยอดเข้าชม
  const soldOut = !isNoCap(p) && p.stock <= 0;
  const open = () => {
    if (!(shop?.members || []).includes(user?.id)) dispatch({ type: "VIEW", id: p.id });
    setModal({ type: "product", id: p.id });
  };

  return (
    <article className={"pcard" + (soldOut ? " is-out" : "")} role="listitem">
      <div className="pcard-media">
        <button type="button" className="pcard-image" onClick={open} aria-label={"ดู " + p.name}>
          <ProductImage p={p} />
        </button>
        {/* v131: "ซื้อครบลด" อยู่มุมล่างของรูป ไม่เพิ่มแถวในการ์ด การ์ดทุกหมวดจึงสูงเท่ากัน (เท่าหน้าอาหาร) */}
        {/* v133: ส่วนลดสินค้า (เช่น ลด 5 บาท) ก็อยู่บนรูปเหมือน "ซื้อครบลด" ทุกโพสต์ฟอร์แมตเดียวกัน */}
        {(discount || voucher) && !soldOut && (
          <span className="pcard-deals">
            {discount && <span className="pcard-deal">{discount.text}</span>}
            {voucher && <span className="pcard-deal">{voucher.text}</span>}
          </span>
        )}
        {soldOut && <span className="pcard-soldout">สินค้าหมด</span>}
        {/* v111: เจ้าของร้านเห็นสถานะตรวจของสินค้าที่ยังไม่ขึ้นตลาดนัด */}
        {showReview && reviewOf(p) !== "approved" && <span className={"pcard-review is-" + reviewOf(p)}>{REVIEW_LABEL[reviewOf(p)]}</span>}
        {hot && !soldOut && (
          <span className="pcard-hot">
            <Icon name="flame" size={13} /> คนสั่งเยอะ
          </span>
        )}
      </div>

      {/* v67: ทุกการ์ดมีแถวเท่ากันเป๊ะ (ชื่อ 2 บรรทัด · ราคา | ช่องส่วนลด · แถวโปร · จุดนัดรับ · เหลือ | ดาว) มีหรือไม่มีส่วนลดก็สูงเท่ากัน สีเดียวกัน */}
      <div className="pcard-body pc3">
        <button type="button" className="pc3-name" onClick={open}>
          <span className="line-clamp-2">{p.name}</span>
        </button>
        <div className="pc3-row pc3-price">
          {/* v135: มีส่วนลด = ราคาเดิมขีดฆ่า ตามด้วยราคาที่ลดแล้ว (เช่น 35 → 30 บาท) */}
          {discount && <del className="pc3-was tabular">{Nt(pricing.originalPrice)}</del>}
          <strong className={"tabular" + (discount ? " is-sale" : "")}>{Nt(pricing.price)} บาท</strong>
        </div>
        <div className="pc3-foot">
          <div className="pc3-row pc3-meta">
            <Icon name="store" size={13} />
            <span className="truncate">{shop?.name || "-"}</span>
          </div>
          <div className="pc3-row pc3-meta tabular">
            <span className="truncate">
              {soldCount > 0 ? `ขายแล้ว ${Nt(soldCount)} · ` : ""}{stockLabel(p)}
              {lead > 0 && p.stock > 0 ? ` · รอ ${lead} วัน` : ""}
            </span>
            <span className="pc3-star">{reviewCount > 0 ? `★ ${rating.toFixed(1)}` : "★ -"}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
