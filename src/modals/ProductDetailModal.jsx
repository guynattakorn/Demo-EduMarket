// modals/ProductDetailModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าสินค้าแบบเต็มจอ (แนวเดียวกับแอป SASOM): แถบบนมีปุ่มย้อนกลับ · รูปหลายรูปเลื่อนดูได้ + แถวรูปย่อ ·
// ชื่อ · ราคา/ขายแล้ว สองช่อง · รายละเอียดแบบพับได้ · แถวเมนู › · การ์ดร้าน · สินค้าอื่น · แถบล่าง หัวใจ | ใส่ตะกร้า | ซื้อเลย
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { PromoChips } from "../components/PromoChips.jsx";
import { ReviewList } from "../components/ReviewList.jsx";
import { Button, EmptyState, Field, Icon } from "../components/ui.jsx";
import { deliveryLabel, leadDaysOf, readyByDate } from "../config/constants.js";
import { stockLabel } from "../components/ProductCard.jsx";
import { livePromotions, productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Xu, bl, na, productSold } from "../state/selectors.js";
import { Nt, Pt, St, ct } from "../utils/format.js";

/** รูปทั้งหมดของสินค้า (สินค้าเก่ามีรูปเดียวใน image) */
export const imagesOf = (p) => (p?.images?.length ? p.images : p?.image ? [p.image] : []);

function Gallery({ product }) {
  const imgs = imagesOf(product);
  const [idx, setIdx] = useState(0);
  const track = useRef(null);
  const goTo = (i) => {
    setIdx(i);
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  if (imgs.length < 1)
    return (
      <div className="pp-gallery is-empty">
        <ProductImage p={product} large />
      </div>
    );
  return (
    <div className="pp-gallery">
      <div className="pp-stage">
        <div
          className="pp-track"
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            if (i !== idx) setIdx(i);
          }}
        >
          {imgs.map((src, i) => (
            <div className="pp-slide" key={src + i}>
              <img src={src} alt={`${product.name} รูปที่ ${i + 1}`} loading={i ? "lazy" : "eager"} />
            </div>
          ))}
        </div>
        {imgs.length > 1 && (
          <span className="pp-count tabular">
            {idx + 1}/{imgs.length}
          </span>
        )}
      </div>
      {imgs.length > 1 && (
        <div className="pp-thumbs" role="group" aria-label="รูปสินค้า">
          {imgs.map((src, i) => (
            <button type="button" className={i === idx ? "is-on" : ""} aria-label={`ดูรูปที่ ${i + 1}`} aria-pressed={i === idx} onClick={() => goTo(i)} key={src + i}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** แถวเมนูแบบพับได้ (ชื่ออยู่ซ้าย ลูกศรอยู่ขวา) */
function Row({ title, extra, open, onToggle, children }) {
  return (
    <div className={"pp-row" + (open ? " is-open" : "")}>
      <button type="button" className="pp-row-head" aria-expanded={!!open} onClick={onToggle}>
        <strong>{title}</strong>
        {extra && <span className="pp-row-extra">{extra}</span>}
        <Icon name="chevronRight" size={18} />
      </button>
      {open && <div className="pp-row-body">{children}</div>}
    </div>
  );
}

export function ProductDetailModal({ id }) {
  const { data, user, role, dispatch, setModal, cart, addToCart, setCartOpen, toast, openChat } = Q();
  const product = data.products.find((p) => p.id === id);
  const shop = data.shops.find((s) => s.id === product?.shopId);
  const [open, setOpen] = useState({ detail: true });
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const scroller = useRef(null);
  const close = () => setModal(null);

  useEffect(() => {
    const onKey = (ev) => ev.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);
  // เปิดสินค้าอื่นจากแถว "สินค้าอื่นที่น่าสนใจ": กลับไปบนสุด
  useEffect(() => {
    scroller.current?.scrollTo?.({ top: 0 });
  }, [id]);

  if (!product || !shop)
    return (
      <div className="pp" role="dialog" aria-modal="true">
        <header className="pp-top">
          <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
            <Icon name="back" size={22} />
          </button>
        </header>
        <EmptyState>ไม่พบสินค้า</EmptyState>
      </div>
    );

  const pricing = productPricing(data, product);
  const shopStats = na(data, shop.id);
  const sold = productSold(data, product.id);
  const reviews = data.reviews.filter((r) => r.productId === id);
  const isMember = shop.members.includes(user.id);
  const canBuy = role === "student" && !isMember;
  const unavailable = product.active === false || product.stock < 1;
  const inCart = cart.find((c) => c.productId === id)?.qty || 0;
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);
  const wished = product.wishedBy.includes(user.id);
  const lead = leadDaysOf(product);
  const hasPromo = livePromotions(data, shop.id).some((p) => p.type === "voucher" || p.type === "code");
  const toggle = (key) => setOpen((o) => ({ ...o, [key]: !o[key] }));

  // สินค้าอื่น: ร้านเดียวกันก่อน แล้วตามด้วยหมวดเดียวกัน
  const others = data.products.filter((p) => p.id !== product.id && p.active !== false && p.stock > 0);
  const similar = [...others.filter((p) => p.shopId === shop.id), ...others.filter((p) => p.shopId !== shop.id && p.category === product.category)].slice(0, 8);

  const share = async () => {
    const url = `${location.origin}/?product=${encodeURIComponent(product.id)}`;
    try {
      if (navigator.share) return await navigator.share({ title: product.name, text: `${product.name} ${Nt(pricing.price)} บาท · ${shop.name}`, url });
      await navigator.clipboard.writeText(url);
      toast("คัดลอกลิงก์สินค้าแล้ว");
    } catch (err) {
      if (err?.name !== "AbortError") toast("แชร์ไม่สำเร็จ");
    }
  };
  const addOne = () => {
    if (inCart >= product.stock) return toast(`ในตะกร้ามีครบ ${product.stock} ชิ้นแล้ว`);
    addToCart(id, 1);
  };
  const buyNow = () => {
    if (unavailable) return;
    if (!inCart && !addToCart(id, 1, { silent: true })) return;
    close();
    setCartOpen(true);
  };

  return (
    <div className="pp" role="dialog" aria-modal="true" aria-label={product.name}>
      <header className="pp-top">
        <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
          <Icon name="back" size={22} />
        </button>
        <div className="pp-top-acts">
          <button type="button" className="pp-top-btn" onClick={share} aria-label="แชร์">
            <Icon name="share" size={20} />
          </button>
          {canBuy && (
            <button type="button" className="pp-top-btn" onClick={() => openChat({ shopId: shop.id, contextProductId: product.id })} aria-label="แชทกับร้าน">
              <Icon name="chat" size={20} />
            </button>
          )}
          {role === "student" && (
            <button type="button" className="pp-top-btn" onClick={() => (close(), setCartOpen(true))} aria-label={`ตะกร้า ${cartCount} ชิ้น`}>
              <Icon name="cart" size={21} />
              {cartCount > 0 && <b className="tabular">{cartCount}</b>}
            </button>
          )}
        </div>
      </header>

      <div className="pp-scroll" ref={scroller}>
        <div className="pp-main">
          <Gallery product={product} key={product.id} />

          <div className="pp-info">
            <div className="pp-chips">
              <span className={"status-chip " + (product.stock <= 0 ? "red" : "green")}>{stockLabel(product)}</span>
              <span className={"status-chip " + (lead > 0 ? "lime" : "gray")}>{deliveryLabel(product)}</span>
              {pricing.discount > 0 && <span className="status-chip red">{pricing.label}</span>}
              {product.active === false && <span className="status-chip gray">ปิดการขาย</span>}
            </div>
            <h2 className="pp-name">{product.name}</h2>
            <div className="pp-stats">
              <div>
                <small>ราคา</small>
                <strong className="tabular">
                  {Nt(pricing.price)} บาท
                  {pricing.discount > 0 && <s>{Nt(pricing.originalPrice)}</s>}
                </strong>
              </div>
              <div>
                <small>ขายแล้ว</small>
                <strong className="tabular">{Nt(sold)} ชิ้น</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="pp-sheet">
          <Row title="รายละเอียดสินค้า" open={open.detail} onToggle={() => toggle("detail")}>
            <dl className="pp-spec">
              <div>
                <dt>ร้าน</dt>
                <dd>
                  <button type="button" className="pp-link" onClick={() => setModal({ type: "store", id: shop.id })}>
                    {shop.name} <Icon name="chevronRight" size={14} />
                  </button>
                </dd>
              </div>
              <div>
                <dt>หมวด</dt>
                <dd>{product.category || "-"}</dd>
              </div>
            </dl>
            {product.description && <p className="pp-desc">{product.description}</p>}
          </Row>

          <Row title="การรับสินค้า" open={open.pickup} onToggle={() => toggle("pickup")}>
            <div className="pdetail-pickup">
              <div>
                <Icon name="clock" size={19} />
                <div>
                  <strong>{lead > 0 ? `พร้อมส่งมอบใน ${lead} วัน` : "พร้อมส่งมอบทันที"}</strong>
                  <small>{lead > 0 ? `สั่งวันนี้ ได้ประมาณ ${Pt(readyByDate(lead))}` : "หลังร้านยืนยันคำสั่งซื้อ"}</small>
                </div>
              </div>
              {product.pickupPlace ? (
                <div>
                  <Icon name="pin" size={19} />
                  <div>
                    <strong>จุดนัดรับ</strong>
                    <small>
                      {product.pickupPlace}
                      {product.pickupSlots?.length ? ` · ${product.pickupSlots.join(", ")}` : ""}
                    </small>
                  </div>
                </div>
              ) : (
                <div>
                  <Icon name="store" size={19} />
                  <div>
                    <strong>รับที่บูธ</strong>
                    <small>
                      {shop.boothLocation || "ยังไม่ระบุบูธ"}
                      {shop.openHours ? ` · ${shop.openHours}` : ""}
                    </small>
                  </div>
                </div>
              )}
              <div>
                <Icon name="users" size={19} />
                <div>
                  <strong>นัดเจอในโรงเรียน</strong>
                  <small>เลือกจุดและเวลาในตะกร้า</small>
                </div>
              </div>
            </div>
          </Row>

          {hasPromo && (
            <Row title="โปรโมชันร้าน" open={open.promo} onToggle={() => toggle("promo")}>
              <PromoChips shopId={shop.id} />
            </Row>
          )}

          <Row
            title="รีวิว"
            extra={reviews.length ? `★ ${Xu(data, product.id).toFixed(1)} (${reviews.length})` : "ยังไม่มีรีวิว"}
            open={open.review}
            onToggle={() => toggle("review")}
          >
            <ReviewList productId={id} />
            {canBuy && (
              <form
                className="pp-review-form"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  dispatch({ type: "REVIEW", item: { id: St("review"), productId: id, userId: user.id, rating, text: text.trim(), date: ct() } });
                  setText("");
                  toast("ขอบคุณสำหรับรีวิว");
                }}
              >
                <div className="rating-picker" role="group" aria-label="คะแนนรีวิว">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button type="button" className={n <= rating ? "chosen" : ""} aria-label={n + " ดาว"} aria-pressed={rating === n} onClick={() => setRating(n)} key={n}>
                      ★
                    </button>
                  ))}
                </div>
                <Field label="เขียนรีวิว">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} required maxLength={500} placeholder="สินค้าและการนัดรับเป็นอย่างไรบ้าง?" />
                </Field>
                <Button variant="black small" disabled={!text.trim()}>
                  ส่งรีวิว
                </Button>
              </form>
            )}
          </Row>

          <button type="button" className="pdetail-shop-card pp-shop" onClick={() => setModal({ type: "store", id: shop.id })}>
            <ShopLogo shop={shop} size="small" />
            <div className="pdetail-shop-text">
              <strong className="truncate">{shop.name}</strong>
              <small className="truncate tabular">
                ★ {shopStats.reviewCount ? shopStats.rating.toFixed(1) : "–"} · ขายแล้ว {Nt(shopStats.sold)} ชิ้น
                {shop.boothLocation ? ` · ${shop.boothLocation}` : ""}
              </small>
            </div>
            <span className="pdetail-shop-link">ดูร้าน ›</span>
          </button>
          {isMember && <p className="pp-mine">สินค้าของร้านคุณ</p>}
        </div>

        {similar.length > 0 && (
          <section className="pp-more">
            <h3>สินค้าอื่นที่น่าสนใจ</h3>
            <div className="pp-more-row">
              {similar.map((p) => {
                const pr = productPricing(data, p);
                const s = data.shops.find((x) => x.id === p.shopId);
                const w = p.wishedBy.includes(user.id);
                return (
                  <article className="pp-card" key={p.id}>
                    <button type="button" className="pp-card-hit" onClick={() => setModal({ type: "product", id: p.id })}>
                      <span className="pp-card-img">
                        <ProductImage p={p} />
                      </span>
                      <strong className="truncate">{s?.name}</strong>
                      <span className="pp-card-name line-clamp-2">{p.name}</span>
                      <small>ราคา</small>
                      <b className="tabular">{Nt(pr.price)} บาท</b>
                    </button>
                    {role === "student" && !s?.members.includes(user.id) && (
                      <button
                        type="button"
                        className={"pp-card-heart" + (w ? " is-on" : "")}
                        aria-pressed={w}
                        aria-label={`สนใจ ${p.name}`}
                        onClick={() => dispatch({ type: "WISH", id: p.id, user: user.id })}
                      >
                        <Icon name="heart" size={16} />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {canBuy && (
        <footer className="pp-bar">
          <button
            type="button"
            className={"pp-heart" + (wished ? " is-on" : "")}
            aria-pressed={wished}
            aria-label="สนใจสินค้านี้"
            onClick={() => dispatch({ type: "WISH", id, user: user.id })}
          >
            <Icon name="heart" size={22} />
            <span className="tabular">{bl(product)}</span>
          </button>
          <Button variant="outline" icon="cart" disabled={unavailable} onClick={addOne}>
            {inCart > 0 ? `ใส่ตะกร้า (${inCart})` : "ใส่ตะกร้า"}
          </Button>
          <Button variant="black" disabled={unavailable} onClick={buyNow}>
            {unavailable ? "สินค้าหมด" : "ซื้อเลย"}
          </Button>
        </footer>
      )}
    </div>
  );
}
