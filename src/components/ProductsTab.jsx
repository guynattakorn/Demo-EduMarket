// components/ProductsTab.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ร้านของฉัน → แท็บ "สินค้าและโปรโมชัน" (v44 รวมแท็บสินค้ากับโปรโมชันเป็นช่องเดียว ให้ดูง่าย)
// บน: สินค้า แถวละชิ้น (รูป · ชื่อ · ราคา/เหลือกี่ชิ้น · โปรที่ใช้อยู่ · สวิตช์เปิดขาย) แตะแถว = หน้าแก้ไขสินค้า
// ล่าง: โปรโมชัน ปุ่มสร้าง 3 แบบ + การ์ดโปรสั้น ๆ (สวิตช์ · ลบ)
import { isNoCap } from "../config/constants.js";
import { isExpired, productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Nt, Pt } from "../utils/format.js";
import { ProductImage } from "./ProductImage.jsx";
import { promoValueText } from "./PromoChips.jsx";
import { voucherNeedText } from "../lib/deals.js";
import { Icon } from "./ui.jsx";
import { REVIEW_LABEL, reviewOf } from "../lib/product-review.js";

// v60: ไม่มีโค้ดส่วนลดแล้ว (ปุ่มสร้างโค้ดซ่อนไว้ แถว "code" เก็บไว้ให้ข้อมูลเก่าแสดงไอคอนได้)
// v61: โปรโมชันมี 2 แบบ ไม่มีโค้ดส่วนลด · "ซื้อครบลด" ลดให้เองตอนสั่ง ไม่ใช่คูปองให้เก็บ
const PROMO_TYPES = [
  ["discount", "ส่วนลดสินค้า", "%", "ลดราคาชิ้นที่เลือก"],
  ["voucher", "ซื้อครบลด", "cart", "ครบกี่ชิ้น ลดให้เอง"],
];

/** สวิตช์เปิด/ปิด ใช้ทั้งสินค้าและโปรโมชัน */
function Toggle({ on, onChange, label }) {
  return (
    <label className="switch pt-switch" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" role="switch" checked={on} onChange={onChange} aria-label={label} />
      <span className="switch-track" aria-hidden="true" />
    </label>
  );
}

function ProductRow({ product }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const active = product.active !== false;
  const pricing = productPricing(data, product);
  const promos = (data.promotions || []).filter((p) => p.shopId === product.shopId && !p.deleted && p.type === "discount" && (p.productIds || []).includes(product.id) && p.active !== false && !isExpired(p));
  const stockText = isNoCap(product) ? "รับจองไม่จำกัด" : product.stock <= 0 ? "สินค้าหมด" : `เหลือ ${Nt(product.stock)} ชิ้น`;
  const edit = () => setModal({ type: "productEdit", id: product.id });
  return (
    <div className={"pt-row" + (active ? "" : " is-off")}>
      <button type="button" className="pt-main" onClick={edit} aria-label={"แก้ไข " + product.name}>
        <span className="pt-thumb">
          <ProductImage p={product} />
        </span>
        <span className="pt-txt">
          <strong className="truncate">{product.name}</strong>
          <span className="pt-meta">
            <b className="tabular">{Nt(pricing.price)} บาท</b>
            {pricing.discount > 0 && <s className="tabular">{Nt(pricing.originalPrice)}</s>}
            <span className={product.stock <= 0 ? "is-out" : ""}>· {stockText}</span>
          </span>
          {/* v81: สินค้าที่ลงใหม่รอแอดมินตรวจก่อนขึ้นตลาดนัด */}
          {reviewOf(product) !== "approved" && (
            <span className={"pt-review is-" + reviewOf(product)}>{REVIEW_LABEL[reviewOf(product)]}</span>
          )}
          {/* v145: เหตุผลที่แอดมินไม่ให้ผ่าน แสดงเต็มเป็นบรรทัดแยก ไม่ตัดท้าย */}
          {reviewOf(product) === "rejected" && product.reviewReason && <span className="pt-reason">{product.reviewReason}</span>}
          {promos.length > 0 && (
            <span className="pt-promos">
              {promos.map((p) => (
                <span className="pt-promo" key={p.id}>
                  {promoValueText(p)}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="pt-edit" aria-hidden="true">
          <Icon name="edit" size={16} />
        </span>
      </button>
      <div className="pt-side">
        <Toggle
          on={active}
          label={(active ? "ปิดการขาย " : "เปิดขาย ") + product.name}
          onChange={(e) => {
            dispatch({ type: "PRODUCT_QUICK", id: product.id, patch: { active: e.target.checked }, user: user.id });
            toast(e.target.checked ? `เปิดขาย ${product.name} แล้ว` : `ปิดการขาย ${product.name} ชั่วคราว`);
          }}
        />
        <small>{active ? "เปิดขาย" : "ปิดอยู่"}</small>
        {/* v144 เติมของ: สินค้าที่มีจำนวนจำกัด (รับจองไม่จำกัดไม่ต้องเติม) */}
        {!isNoCap(product) && (
          <button type="button" className={"pt-restock" + (product.stock <= 0 ? " is-out" : "")} onClick={() => setModal({ type: "restock", productId: product.id })} aria-label={"เติมของ " + product.name}>
            <Icon name="plus" size={13} /> เติมของ
          </button>
        )}
      </div>
    </div>
  );
}

function PromoRow({ promo }) {
  const { data, dispatch, setModal, toast } = Q();
  const expired = isExpired(promo);
  const full = false;
  const on = promo.active !== false;
  const state = expired ? "หมดอายุ" : full ? "สิทธิ์เต็ม" : on ? "" : "ปิดอยู่";
  const names = (promo.productIds || []).map((id) => data.products.find((p) => p.id === id)?.name).filter(Boolean);
  const detail = [
    promoValueText(promo),
    promo.type === "discount" && names.length ? names.join(", ") : "",
    promo.type === "voucher" ? `${voucherNeedText(promo)} ในร้าน · ลดให้เองตอนสั่ง` : "",
    promo.expiresAt ? `ถึง ${Pt(promo.expiresAt)}` : "",
  ].filter(Boolean);
  const icon = PROMO_TYPES.find(([t]) => t === promo.type)?.[2] || "%";
  // v111: แตะโปรเพื่อแก้ไข
  const edit = () => setModal({ type: "promoForm", shopId: promo.shopId, promoType: promo.type, id: promo.id });
  return (
    <div className={"pt-prow t-" + promo.type + (on && !expired && !full ? "" : " is-off")}>
      <button type="button" className="pt-pmain" onClick={edit} aria-label={"แก้ไข " + promo.title}>
        <span className="pt-pbadge" aria-hidden="true">
          {icon === "%" ? "%" : <Icon name={icon} size={18} />}
        </span>
        <span className="pt-txt">
          <strong className="truncate">{promo.title}</strong>
          <span className="pt-meta line-clamp-2">{detail.join(" · ")}</span>
          {state && <span className="pt-state">{state}</span>}
        </span>
      </button>
      <div className="pt-side">
        <Toggle
          on={on}
          label={(on ? "ปิด " : "เปิด ") + promo.title}
          onChange={() => {
            dispatch({ type: "PROMO_TOGGLE", id: promo.id });
            toast(on ? "ปิดโปรโมชันแล้ว" : "เปิดใช้โปรโมชันแล้ว");
          }}
        />
        <button
          type="button"
          className="pt-del"
          aria-label={"ลบ " + promo.title}
          onClick={() =>
            setModal({
              type: "confirm",
              title: "ลบโปรโมชันนี้?",
              body: promo.title,
              action: () => {
                dispatch({ type: "PROMO_DELETE", id: promo.id });
                toast("ลบโปรโมชันแล้ว");
              },
            })
          }
        >
          <Icon name="trash" size={16} />
        </button>
      </div>
    </div>
  );
}

export function ProductsTab({ shop, onAddProduct }) {
  const { data, setModal } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const promos = (data.promotions || []).filter((p) => p.shopId === shop.id && !p.deleted && p.type !== "code").sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return (
    <div className="pt">
      <section className="pt-card" aria-label="สินค้า">
        <div className="pt-head">
          <h2>
            สินค้า <span>{products.length}</span>
          </h2>
          <button type="button" className="pt-add" onClick={onAddProduct}>
            <Icon name="plus" size={16} /> เพิ่มสินค้า
          </button>
        </div>
        {products.length ? (
          <div className="pt-list">
            {products.map((p) => (
              <ProductRow product={p} key={p.id} />
            ))}
          </div>
        ) : (
          <p className="pt-empty">ยังไม่มีสินค้า กดเพิ่มสินค้าเพื่อเริ่มขาย</p>
        )}
      </section>

      <section className="pt-card" aria-label="โปรโมชัน">
        <div className="pt-head">
          <h2>
            โปรโมชัน <span>{promos.length}</span>
          </h2>
        </div>
        <div className="pt-create">
          {PROMO_TYPES.map(([type, label, icon, hint]) => (
            <button type="button" className={"pt-new t-" + type} onClick={() => setModal({ type: "promoForm", shopId: shop.id, promoType: type })} key={type}>
              <span className="pt-pbadge" aria-hidden="true">
                {icon === "%" ? "%" : <Icon name={icon} size={17} />}
              </span>
              <span className="pt-new-txt">
                <b>{label}</b>
                <small>{hint}</small>
              </span>
              <Icon name="plus" size={15} />
            </button>
          ))}
        </div>
        {promos.length ? (
          <div className="pt-list">
            {promos.map((p) => (
              <PromoRow promo={p} key={p.id} />
            ))}
          </div>
        ) : (
          <p className="pt-empty">ยังไม่มีโปรโมชัน</p>
        )}
      </section>
    </div>
  );
}
