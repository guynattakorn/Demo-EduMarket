// pages/MarketPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { isProductLive } from "../lib/product-review.js";
import { isShopOpen } from "../lib/shop-verify.js";
import { CATEGORY_PNG } from "../data/category-icons.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { Button, EmptyState, Icon } from "../components/ui.jsx";
import { CATEGORIES, categoryOf, isNoCap } from "../config/constants.js";
import { productPricing } from "../lib/pricing.js";
import { dealsOf } from "../lib/deals.js";
import { Q } from "../state/context.js";
import { Nt } from "../utils/format.js";
import { ProductCard, QuickAdd } from "../components/ProductCard.jsx";
import { soldCountMap } from "../state/selectors.js";

const ALL = "ทั้งหมด";

/** v123: สีแผ่นไอคอนหมวด (แนวไอคอนแอป Apple: แผ่นไล่สี + สัญลักษณ์ขาว · ไอคอนอยู่ใน data/category-icons.js) */
const CAT_TINT = {
  all: "c-all",
  อาหาร: "c-food",
  ของกินเล่น: "c-snack",
  เครื่องดื่ม: "c-drink",
  ขนม: "c-dessert",
  เครื่องเขียน: "c-stationery",
  งานฝีมือ: "c-craft",
  ของใช้: "c-goods",
  อื่นๆ: "c-more",
};

/** v139: แถวสินค้าเลื่อนแนวนอน + ลูกศร › ขวาพร้อมขอบจาง บอกว่ายังมีสินค้าต่อ (ซ่อนเมื่อเลื่อนสุดแล้ว) */
function ScrollRow({ className, children, ...rest }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  }, []);
  useEffect(() => {
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [check, children]);
  return (
    <div className={"scroll-row" + (more ? " has-more" : "")}>
      <div className={className} ref={ref} onScroll={check} {...rest}>
        {children}
      </div>
      {more && (
        <button type="button" className="scroll-row-next" onClick={() => ref.current?.scrollBy({ left: ref.current.clientWidth * 0.8, behavior: "smooth" })} aria-label="ดูสินค้าถัดไป">
          <Icon name="chevronRight" size={20} />
        </button>
      )}
    </div>
  );
}

/** หน้า "ตลาดนัด" แสดงแต่ละร้านพร้อมแถบเลื่อนสินค้า */
export function MarketPage() {
  const { data, user, role, cart, setCartOpen, setModal, dispatch } = Q();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);

  const isTeacher = role === "teacher";
  const q = query.trim().toLowerCase();

  const shops = useMemo(
    () =>
      data.shops
        .filter(isShopOpen)
        .map((shop) => {
          const members = (shop.members || []).map((id) => data.users.find((member) => member.id === id)).filter(Boolean);
          const shopText = [shop.name, shop.boothLocation, ...members.map((member) => member.name)]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          const categoryProducts = data.products.filter(
            (product) =>
              product.shopId === shop.id &&
              isProductLive(product) &&
              (category === ALL || categoryOf(product) === category),
          );
          const products =
            q && !shopText.includes(q)
              ? categoryProducts.filter((product) =>
                  `${product.name} ${(product.pickupPlaces || []).join(" ")} ${product.pickupPlace || shop.boothLocation || ""}`.toLowerCase().includes(q),
                )
              : categoryProducts;
          return { shop, products, members };
        })
        .filter(({ products }) => products.length > 0),
    [data, category, q],
  );

  // v91: เลือกหมวด (ไม่ใช่ "ทั้งหมด") = แสดงสินค้าเรียงกันปกติ ไม่แยกเป็นร้าน · ขายดีขึ้นก่อน
  const byCategory = category !== ALL;
  const catProducts = useMemo(() => {
    if (!byCategory) return [];
    const sold = soldCountMap(data);
    return shops
      .flatMap(({ products }) => products)
      .sort((x, y) => (sold.get(y.id) || 0) - (sold.get(x.id) || 0));
  }, [shops, byCategory, data]);

  const hasFilter = category !== ALL || Boolean(q);
  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  // v111: ปุ่ม "คำสั่งซื้อของฉัน" บนแถบบน + จำนวนออเดอร์ที่ยังดำเนินการอยู่

  const resetAll = () => {
    setQuery("");
    setCategory(ALL);
  };

  // v133: กดหมวดเดิมซ้ำ ยังอยู่หมวดนั้น (กลับไปทุกร้านได้ทางปุ่ม "ร้านค้า" เท่านั้น)
  const pickCat = (c) => setCategory(c);
  const shortcuts = [
    {
      key: "all",
      label: "ร้านค้า", // v103: ปุ่มแรกของหมวด = ดูแยกเป็นร้าน (เดิมเขียนว่า "ทั้งหมด")
      active: category === ALL,
      onClick: () => {
        setCategory(ALL);
      },
    },
    ...CATEGORIES.map((c) => ({ key: c, label: c, active: category === c, onClick: () => pickCat(c) })),
  ];


  return (
    <div className="market page-enter">
      {/* Unified Clean White Top Zone: Brand scrolls away; Search stays sticky */}
      <header className="m-brand-header">
        <div className="m-brand-row">
          <a
            href="#"
            className="brand m-brand"
            onClick={(ev) => {
              ev.preventDefault();
              resetAll();
              window.scrollTo?.({ top: 0, behavior: "smooth" });
            }}
          >
            <span className="brand-mark">
              e<span>m</span>
            </span>
            <span className="brand-name">
              edu<span className="brand-thin">market</span>
            </span>
          </a>
          <div className="m-topbar-actions">
            {!isTeacher && (
              <>
                <button
                  type="button"
                  className="m-topbar-btn"
                  onClick={() => setCartOpen(true)}
                  aria-label={`ตะกร้าสินค้า ${cartCount} ชิ้น`}
                  title="ตะกร้าสินค้า"
                >
                  <Icon name="cart" size={21} />
                  {cartCount > 0 && <b className="badge-count">{cartCount}</b>}
                </button>
              </>
            )}
            <button
              type="button"
              className="m-topbar-btn m-topbar-logout"
              onClick={() => setModal({ type: "profile" })}
              aria-label={`โปรไฟล์ ${user?.name || ""}`}
              title="โปรไฟล์"
            >
              <Avatar name={user?.name} size="small" />
            </button>
          </div>
        </div>
      </header>

      <div className="m-search-sticky">
        <div className="m-search-wrap">
          <label className="m-search">
            <Icon name="search" size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาร้านหรือสินค้าภายในร้าน..."
              aria-label="ค้นหาร้านค้า"
              enterKeyHint="search"
            />
            {query && (
              <button type="button" className="market-search-clear" onClick={() => setQuery("")} aria-label="ล้างคำค้นหา">
                <Icon name="close" size={14} />
              </button>
            )}
          </label>
          {!isTeacher && (
            <div className="m-desktop-actions">
              <button
                type="button"
                className="m-desktop-pill is-cart"
                onClick={() => setCartOpen(true)}
                aria-label={`ตะกร้าสินค้า ${cartCount} ชิ้น`}
              >
                <Icon name="cart" size={17} />
                <span>ตะกร้า</span>
                {cartCount > 0 && <b className="m-desktop-badge tabular">{cartCount}</b>}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* หมวดสินค้าที่ร้านขาย: ใช้กรองร้านตามประเภทสินค้า */}
      <div className="m-cats-card">
      <nav className="m-icon-cats" aria-label="กรองร้านตามประเภทสินค้า">
        {shortcuts.map((sc) => (
          <button
            type="button"
            className={"m-icon-cat" + (sc.active ? " active" : "")}
            aria-pressed={sc.active}
            onClick={sc.onClick}
            key={sc.key}
          >
            <span className={"m-icon-circle m-cat-tile " + (CAT_TINT[sc.key] || "c-more")}>
              <img src={CATEGORY_PNG[sc.key] || CATEGORY_PNG["อื่นๆ"]} alt="" width="44" height="44" decoding="async" draggable="false" />
            </span>
            <span className="m-icon-label">{sc.label.split("/").map((part, i, all) => (i < all.length - 1 ? <span key={i}>{part}/<wbr /></span> : <span key={i}>{part}</span>))}</span>
          </button>
        ))}
      </nav>
      </div>

      {byCategory ? (
        <>
          {catProducts.length ? (
            <div className="pgrid m-cat-grid" role="list" aria-label={`สินค้าหมวด ${category}`}>
              {catProducts.map((p) => (
                <ProductCard p={p} observer={isTeacher} key={p.id} />
              ))}
            </div>
          ) : (
            <EmptyState>
              <span>ยังไม่มีสินค้าในหมวดนี้</span>
              <div style={{ marginTop: 12 }}>
                <Button variant="outline small" onClick={resetAll}>
                  ดูร้านทั้งหมด
                </Button>
              </div>
            </EmptyState>
          )}
        </>
      ) : (
      <>
      <div className="market-shop-sections" aria-label="ร้านค้าในตลาด">
        {shops.length ? (
          shops.map(({ shop, products, members }) => (
            <section className="market-shop-section" aria-label={`ร้าน ${shop.name}`} key={shop.id}>
              <div className="market-shop-heading">
                <button
                  type="button"
                  className="market-shop-brand"
                  aria-label={`เปิดร้าน ${shop.name}`}
                  onClick={() => setModal({ type: "store", id: shop.id })}
                >
                  <ShopLogo shop={shop} className="market-shop-logo" />
                  <span className="market-shop-copy">
                    <strong className="truncate">{shop.name}</strong>
                    <small className="truncate">{`${members.length} สมาชิก`}</small>
                  </span>
                </button>
                <button type="button" className="market-shop-more" onClick={() => setModal({ type: "store", id: shop.id })}>
                  ดูร้าน <span aria-hidden="true">›</span>
                </button>
              </div>
              <ScrollRow className="market-shop-products" role="list" aria-label={`สินค้าในร้าน ${shop.name}`}>
                {products.map((product) => {
                  const pricing = productPricing(data, product);
                  // v138: ป้ายบนรูปแบบเดียวกับการ์ดในหมวด (ลด N บาท / ซื้อครบลด) มุมซ้ายล่าง
                  const deals = dealsOf(data, product, pricing);
                  const discount = deals.find((d) => d.kind === "discount");
                  const voucher = deals.find((d) => d.kind === "voucher");
                  const soldOut = !isNoCap(product) && product.stock <= 0;
                  const openProduct = () => {
                    // v111: เจ้าของร้านเปิดดูสินค้าตัวเองไม่นับยอดเข้าชม
                    if (!(shop.members || []).includes(user?.id)) dispatch({ type: "VIEW", id: product.id });
                    setModal({ type: "product", id: product.id });
                  };
                  return (
                    <article className={"market-product" + (soldOut ? " is-out" : "")} role="listitem" key={product.id}>
                      <div className="market-product-media">
                      <button type="button" className="market-product-image" onClick={openProduct} aria-label={`ดู ${product.name}`}>
                        <ProductImage p={product} />
                        {(discount || voucher) && !soldOut && (
                          <span className="pcard-deals">
                            {discount && <span className="pcard-deal">{discount.text}</span>}
                            {voucher && <span className="pcard-deal">{voucher.text}</span>}
                          </span>
                        )}
                        {soldOut && <span className="market-product-soldout">สินค้าหมด</span>}
                      </button>
                      <QuickAdd p={product} shop={shop} />
                      </div>
                      <div className="market-product-details">
                        <div className="market-product-price">
                          {pricing.discount > 0 && <del className="pc3-was">{Nt(pricing.originalPrice)}</del>}
                          <strong className={pricing.discount > 0 ? "is-discounted is-sale" : ""}>{Nt(pricing.price)} บาท</strong>
                        </div>
                        <button type="button" className="market-product-name line-clamp-2" onClick={openProduct}>
                          {product.name}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </ScrollRow>
            </section>
          ))
        ) : (
          <EmptyState>
            <span>ไม่พบร้านที่ตรงกับการค้นหา</span>
            {hasFilter && (
              <div style={{ marginTop: 12 }}>
                <Button variant="outline small" onClick={resetAll}>
                  ดูร้านทั้งหมด
                </Button>
              </div>
            )}
          </EmptyState>
        )}
      </div>
      </>
      )}
    </div>
  );
}
