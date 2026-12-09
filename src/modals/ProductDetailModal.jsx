// modals/ProductDetailModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าสินค้าแบบเต็มจอ (แนวเดียวกับแอป SASOM): แถบบนมีปุ่มย้อนกลับ · รูปหลายรูปเลื่อนดูได้ + แถวรูปย่อ ·
// ชื่อ · ราคา/ขายแล้ว สองช่อง · รายละเอียดแบบพับได้ · แถวเมนู › · การ์ดร้าน · สินค้าอื่น · แถบล่าง หัวใจ | ใส่ตะกร้า | ซื้อเลย
import { isProductLive } from "../lib/product-review.js";
import { isShopOpen } from "../lib/shop-verify.js";
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { dealsOf } from "../lib/deals.js";
import { ReviewList } from "../components/ReviewList.jsx";
import { Button, EmptyState, Field, Icon } from "../components/ui.jsx";
import { categoryOf, isNoCap, shopThreadKey } from "../config/constants.js";
import { productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Xu, bl, na, productSold } from "../state/selectors.js";
import { Nt, Pt, St, ct } from "../utils/format.js";

/** v111: ร้านนี้อยู่ในห้องที่ครูคนนี้สอนไหม (ดูห้องของร้าน หรือห้องของสมาชิกร้าน) */
export function teacherOwnsShop(data, user, shop) {
  if (!user || !shop) return false;
  const mine = new Set((data.classes || []).filter((c) => c.teacherId === user.id).map((c) => c.id));
  if (!mine.size) return false;
  if (shop.classId && mine.has(shop.classId)) return true;
  return (shop.members || []).some((m) => mine.has((data.users || []).find((u) => u.id === m)?.classId));
}

/** รูปทั้งหมดของสินค้า (สินค้าเก่ามีรูปเดียวใน image) */
export const imagesOf = (p) => (p?.images?.length ? p.images : p?.image ? [p.image] : []);

// v54: ปุ่มหัวใจ (corner) วางบนรูป มุมขวาล่าง
function Gallery({ product, corner }) {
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
        {corner}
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
        {corner}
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

/** ส่งข้อความหาผู้ขายจากหน้าสินค้า (แบบ Facebook Marketplace): พิมพ์หรือแตะคำถามสำเร็จรูป แล้วส่งได้ทันที */
const QUICK_ASK = ["ยังมีของอยู่ไหม", "นัดรับที่ไหนได้บ้าง", "ได้ของวันไหน"];
function AskSeller({ product, shop, own = false }) {
  const { user, dispatch, openChat, setModal } = Q();
  const [msg, setMsg] = useState(QUICK_ASK[0]);
  const [sent, setSent] = useState(false);
  const goChat = () => {
    setModal(null);
    openChat({ shopId: shop.id, contextProductId: product.id });
  };
  const send = (ev) => {
    ev.preventDefault();
    const text = msg.trim();
    if (!text) return;
    dispatch({
      type: "MESSAGE",
      item: {
        id: St("msg"),
        threadKey: shopThreadKey(shop.id, user.id),
        shopId: shop.id,
        buyerId: user.id,
        from: user.id,
        to: shop.ownerId || shop.members[0] || null,
        senderName: user.name,
        date: ct(),
        text,
        contextProductId: product.id,
      },
    });
    setSent(true);
  };
  return (
    <section className="pp-ask" aria-label="ส่งข้อความหาผู้ขาย">
      <h3 className="pp-ask-h">
        <span className="pp-ask-ic">
          <Icon name="chat" size={17} />
        </span>
        ส่งข้อความหาผู้ขาย
      </h3>
      {own ? (
        <p className="pp-own-note">สินค้าของร้านคุณ ลูกค้าจะเห็นช่องนี้และทักร้านได้จากตรงนี้</p>
      ) : sent ? (
        <div className="pp-ask-sent">
          <span>
            <Icon name="check" size={16} /> ส่งถึง {shop.name} แล้ว
          </span>
          <button type="button" className="pp-ask-go" onClick={goChat}>
            ดูแชท
          </button>
        </div>
      ) : (
        <>
          <div className="pp-ask-quick">
            {QUICK_ASK.map((q) => (
              <button type="button" className={msg === q ? "is-on" : ""} onClick={() => setMsg(q)} key={q}>
                {q}
              </button>
            ))}
          </div>
          <form className="pp-ask-form" onSubmit={send}>
            <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={300} aria-label="ข้อความถึงผู้ขาย" placeholder="พิมพ์ข้อความ" />
            <button type="submit" className="pp-ask-send" disabled={!msg.trim()}>
              ส่ง
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export function ProductDetailModal({ id }) {
  const { data, user, role, dispatch, setModal, cart, addToCart, setCartOpen, toast, openChat, buyNow: openBuyNow, modal, setTab, setClassFocus } = Q();
  const product = data.products.find((p) => p.id === id);
  const shop = data.shops.find((s) => s.id === product?.shopId);
  // v111: เปิดจากปุ่ม "เขียนรีวิว" ในออเดอร์ = กางแถวรีวิวไว้เลย
  const wantReview = Boolean(modal?.review);
  const [open, setOpen] = useState({ detail: !wantReview, review: wantReview });
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const scroller = useRef(null);
  const reviewForm = useRef(null);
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
  // v111: สลับสินค้าแล้วล้างร่างรีวิวเดิม
  useEffect(() => {
    scroller.current?.scrollTo?.({ top: 0 });
    setText("");
    setRating(5);
    setOpen({ detail: !wantReview, review: wantReview });
  }, [id]);
  // v111: เลื่อนลงไปที่ฟอร์มรีวิว
  useEffect(() => {
    if (!wantReview) return;
    const t = setTimeout(() => {
      reviewForm.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      reviewForm.current?.querySelector("textarea")?.focus?.({ preventScroll: true });
    }, 120);
    return () => clearTimeout(t);
  }, [id, wantReview]);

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
  const reviews = data.reviews.filter((r) => r.productId === id);
  const isMember = shop.members.includes(user.id);
  const canBuy = role === "student" && !isMember;
  // v85: ลบสินค้าได้เฉพาะแอดมินและสมาชิกร้าน (ครูไม่ได้ลบสินค้าแล้ว)
  const canDelete = role === "admin" || isMember;
  const deleteProduct = () =>
    setModal({
      type: "confirm",
      title: "ลบสินค้านี้?",
      body: `ลบ "${product.name}" ออกจากตลาดนัดและฐานข้อมูลถาวร (ประวัติออเดอร์เดิมยังอยู่)`,
      action: () => {
        dispatch({ type: "DELETE_PRODUCT", id: product.id });
        toast("ลบสินค้าแล้ว");
      },
    });
  // v53: หน้าสินค้าทุกอันมีช่องทักผู้ขาย + ปุ่มซื้อเหมือนกัน · สินค้าร้านตัวเองเห็นหน้าตาเดียวกันแต่กดไม่ได้ (ซื้อของร้านตัวเองไม่ได้)
  const showBuy = role === "student";
  const unavailable = !isProductLive(product) || product.stock < 1;
  // v111: ป้ายปุ่มซื้อบอกเหตุผลที่กดไม่ได้
  const buyLabel = product.active === false ? "ปิดการขาย" : !isProductLive(product) ? "ยังไม่เปิดขาย" : product.stock < 1 ? "สินค้าหมด" : "ซื้อเลย";
  // v111: ครูที่สอนห้องของร้านนี้ ลัดไปหน้าสรุปผลของร้าน
  const teachesShop = role === "teacher" && teacherOwnsShop(data, user, shop);
  const openShopResult = () => {
    setClassFocus({ shopId: shop.id });
    setTab("analytics");
    setModal(null);
  };
  const inCart = cart.find((c) => c.productId === id)?.qty || 0;
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);
  // v112: เลือกจำนวนได้ตั้งแต่หน้าสินค้า (เดิมต้องกดใส่ตะกร้าทีละชิ้นแล้วไปปรับในตะกร้า)
  const [qty, setQty] = useState(1);
  const maxQty = isNoCap(product) ? 99 : Math.max(1, product.stock);
  const clampQty = (n) => Math.min(maxQty, Math.max(1, n));
  const wished = product.wishedBy.includes(user.id);
  const deals = dealsOf(data, product, pricing);
  const toggle = (key) => setOpen((o) => ({ ...o, [key]: !o[key] }));

  // สินค้าอื่น: ร้านเดียวกันก่อน แล้วตามด้วยหมวดเดียวกัน
  const others = data.products.filter((p) => p.id !== product.id && isProductLive(p) && p.stock > 0 && isShopOpen(data.shops.find((s) => s.id === p.shopId)));
  const similar = [...others.filter((p) => p.shopId === shop.id), ...others.filter((p) => p.shopId !== shop.id && categoryOf(p) === categoryOf(product))].slice(0, 8);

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
    if (!isNoCap(product) && inCart + qty > product.stock) return toast(`เหลือ ${product.stock} ชิ้น (ในตะกร้ามี ${inCart} แล้ว)`);
    if (addToCart(id, qty)) setQty(1);
  };
  // v60: ซื้อเลย = หน้าสั่งซื้อของชิ้นนี้ชิ้นเดียว (ของในตะกร้าไม่ถูกสั่งไปด้วย) · v112: ตามจำนวนที่เลือก
  const buyNowClick = () => {
    if (unavailable) return;
    openBuyNow(id, qty);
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
          {canDelete && (
            <button type="button" className="pp-top-btn" onClick={deleteProduct} aria-label="ลบสินค้า" style={{ color: "var(--danger, #dc2626)" }}>
              <Icon name="trash" size={19} />
            </button>
          )}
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
          <Gallery
            product={product}
            key={product.id}
            corner={
              canBuy && (
                <button
                  type="button"
                  className={"pp-heart pp-photo-heart" + (wished ? " is-on" : "")}
                  aria-pressed={wished}
                  aria-label="สนใจสินค้านี้"
                  onClick={() => dispatch({ type: "WISH", id, user: user.id })}
                >
                  <Icon name="heart" size={20} />
                  <span className="tabular">{bl(product)}</span>
                </button>
              )
            }
          />

          <div className="pp-info">
            {(product.stock <= 0 || product.active === false) && (
              <div className="pp-chips">
                {product.stock <= 0 && <span className="status-chip red">สินค้าหมด</span>}
                {product.active === false && <span className="status-chip gray">ปิดการขาย</span>}
              </div>
            )}
            <h2 className="pp-name">{product.name}</h2>
            {/* v61: ราคา / เหลือ / ดาว ในแถวเดียว แล้วตามด้วยโปรโมชันทั้งหมดของชิ้นนี้ */}
            <div className="pp-stats is-3">
              <div>
                <small>ราคา</small>
                <strong className={"tabular" + (pricing.discount > 0 ? " is-sale-price" : "")}>
                  {Nt(pricing.price)} บาท
                  {pricing.discount > 0 && <s>{Nt(pricing.originalPrice)}</s>}
                </strong>
              </div>
              <div>
                <small>เหลือ</small>
                <strong className="tabular">{isNoCap(product) ? "ไม่จำกัด" : product.stock > 0 ? `${Nt(product.stock)} ชิ้น` : "หมด"}</strong>
              </div>
              <div>
                <small>รีวิว</small>
                <strong className="tabular">
                  {reviews.length ? (
                    <>
                      <span className="pp-star-ic">★</span> {Xu(data, product.id).toFixed(1)}
                    </>
                  ) : (
                    "-"
                  )}
                </strong>
              </div>
            </div>
            {deals.length > 0 && (
              <section className="pp-deals" aria-label="โปรโมชัน">
                <small>โปรโมชัน</small>
                <ul>
                  {deals.map((d) => (
                    <li key={d.id}>
                      <b>{d.kind === "discount" ? `${d.text} ชิ้นนี้` : d.text}</b>
                      <span>{d.kind === "discount" ? `จาก ${Nt(pricing.originalPrice)} เหลือ ${Nt(pricing.price)} บาท` : "นับรวมทุกชิ้นในร้านนี้ ลดให้เองตอนสั่งซื้อ"}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {showBuy && !unavailable && <AskSeller product={product} shop={shop} own={isMember} key={product.id} />}
          </div>
        </div>

        <div className="pp-sheet">
          <Row title="รายละเอียดสินค้า" open={open.detail} onToggle={() => toggle("detail")}>
            {product.description && <p className="pp-desc">{product.description}</p>}
            {/* v64: ไม่เขียนชื่อร้าน/หมวดแล้ว มีแค่ปุ่มไปหน้าร้าน */}
            <button type="button" className="pp-shop-btn" onClick={() => setModal({ type: "store", id: shop.id, back: { type: "product", id: product.id } })}>
              <Icon name="store" size={18} /> ดูหน้าร้าน <Icon name="chevronRight" size={16} />
            </button>
          </Row>

          <Row
            title="รีวิว"
            extra={reviews.length ? `★ ${Xu(data, product.id).toFixed(1)} (${reviews.length})` : "ยังไม่มีรีวิว"}
            open={open.review}
            onToggle={() => toggle("review")}
          >
            <ReviewList productId={id} />
            {canBuy && (
              <form
                ref={reviewForm}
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

          {isMember && <p className="pp-mine">สินค้าของร้านคุณ</p>}
          {teachesShop && (
            <div className="pp-teacher-go">
              <Button variant="outline full" icon="chart" onClick={openShopResult}>
                ดูสรุปผลและคอมเมนต์ร้านนี้
              </Button>
            </div>
          )}
          {role === "admin" && (
            <div style={{ padding: "12px 16px 4px" }}>
              <Button variant="danger full" icon="trash" onClick={deleteProduct}>
                ลบสินค้านี้ออกจากตลาด
              </Button>
            </div>
          )}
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

      {showBuy && (
        <footer className="pp-bar">
          {isMember && <p className="pp-own-bar">สินค้าของร้านคุณ ซื้อเองไม่ได้</p>}
          {/* v112: เลือกจำนวนก่อนใส่ตะกร้า/ซื้อเลย */}
          {!unavailable && !isMember && (
            <div className="pp-qty" role="group" aria-label="จำนวน">
              <button type="button" aria-label="ลดจำนวน" disabled={qty <= 1} onClick={() => setQty((n) => clampQty(n - 1))}>
                <Icon name="minus" size={16} />
              </button>
              <strong className="tabular" aria-live="polite">{qty}</strong>
              <button type="button" aria-label="เพิ่มจำนวน" disabled={qty >= maxQty} onClick={() => setQty((n) => clampQty(n + 1))}>
                <Icon name="plus" size={16} />
              </button>
            </div>
          )}
          <Button variant="outline" icon="cart" disabled={unavailable || isMember} onClick={addOne}>
            {inCart > 0 ? `ใส่ตะกร้า (${inCart})` : "ใส่ตะกร้า"}
          </Button>
          <Button variant="primary pp-buy-btn" disabled={unavailable || isMember} onClick={buyNowClick}>
            {buyLabel}
          </Button>
        </footer>
      )}
    </div>
  );
}
