// components/ProductCard.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { leadDaysOf } from "../config/constants.js";
import { livePromotions, productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Xu, productSold } from "../state/selectors.js";
import { Nt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { Icon } from "./ui.jsx";

export const stockLabel = (p) => (p.stock <= 0 ? "หมด" : `เหลือ ${p.stock} ชิ้น`);
const LOW_STOCK = 3;

function shortBooth(location) {
  if (!location) return "";
  const s = String(location).trim();
  const m = s.match(/บูธ\s*[A-Za-z0-9]+/);
  return m ? m[0] : s;
}

/** การ์ดสินค้าสไตล์ Dense High-Value Marketplace (ภาพ 1:1 ไม่โดนปุ่มบัง + แท็กในบรรทัด + ป้ายคูปอง + ราคา/ขายแล้ว + บรรทัดรับของ) */
export function ProductCard({ p, observer = false, soldCount }) {
  const { data, user, role, cart, addToCart, dispatch, setModal } = Q();
  const shop = data.shops.find((s) => s.id === p.shopId);
  const pricing = productPricing(data, p);
  const rating = Xu(data, p.id);
  const reviewCount = data.reviews.filter((r) => r.productId === p.id).length;
  const sold = soldCount !== undefined ? soldCount : productSold(data, p.id);
  const inCart = cart.find((c) => c.productId === p.id)?.qty || 0;
  const canQuickAdd = !observer && role === "student" && !shop?.members.includes(user.id) && p.stock > 0;
  const lead = leadDaysOf(p);

  // Priority rule (max 1 tag per card): Voucher/Code -> Low stock (<=3) -> Top seller
  const shopPromo = livePromotions(data, p.shopId).find((pr) => pr.type === "voucher" || pr.type === "code");
  const isTopSeller = sold >= 10 || (reviewCount > 0 && rating >= 4.8);
  const singleTag = shopPromo
    ? {
        text:
          shopPromo.type === "code"
            ? `โค้ด ${shopPromo.code}`
            : shopPromo.discountType === "percent"
              ? `คูปองลด ${Number(shopPromo.value)}%`
              : `คูปองลด ฿${Nt(Number(shopPromo.value))}`,
        tone: "is-voucher",
      }
    : p.stock > 0 && p.stock <= LOW_STOCK
      ? { text: stockLabel(p), tone: "is-low" }
      : isTopSeller
        ? { text: "ร้านแนะนำ", tone: "is-hot" }
        : null;

  const boothText = shortBooth(shop?.boothLocation) || shop?.name || "";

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
        {p.stock <= 0 ? (
          <span className="pcard-soldout">สินค้าหมด</span>
        ) : pricing.discount > 0 ? (
          <span className="pcard-corner-sale tabular">{pricing.label}</span>
        ) : null}
      </div>

      <div className="pcard-body">
        <button type="button" className="pcard-title line-clamp-2" onClick={open}>
          {p.name}
        </button>

        {singleTag && (
          <div className="pcard-deal-row">
            <span className={`pcard-deal-chip ${singleTag.tone}`}>{singleTag.text}</span>
          </div>
        )}

        <div className="pcard-price-row">
          <span className={"pcard-price" + (pricing.discount > 0 ? " is-sale" : "")}>
            <strong>฿{Nt(pricing.price)}</strong>
            {pricing.discount > 0 && <s>฿{Nt(pricing.originalPrice)}</s>}
          </span>
          <div className="pcard-price-right">
            {sold > 0 && <span className="pcard-sold-meta tabular">ขาย {Nt(sold)}</span>}
            {canQuickAdd && (
              <button
                type="button"
                className={"pcard-add-mini" + (inCart > 0 ? " in-cart" : "")}
                aria-label={inCart > 0 ? `เพิ่ม ${p.name} ลงตะกร้า (มี ${inCart} ชิ้น)` : `เพิ่ม ${p.name} ลงตะกร้า`}
                onClick={() => addToCart(p.id, 1)}
              >
                {inCart > 0 ? <span className="tabular">{inCart}</span> : <Icon name="plus" size={13} />}
              </button>
            )}
          </div>
        </div>

        <div className="pcard-meta-row">
          <span className="pcard-ship">
            {lead === 0 ? "รับวันนี้" : `${lead} วัน`}
          </span>
          {boothText && (
            <>
              <span className="pcard-dot-sep" aria-hidden="true">·</span>
              <span className="pcard-loc truncate">{boothText}</span>
            </>
          )}
          {reviewCount > 0 && (
            <span className="pcard-mini-rating tabular">
              <span className="pcard-star" aria-hidden="true">★</span>
              {rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
