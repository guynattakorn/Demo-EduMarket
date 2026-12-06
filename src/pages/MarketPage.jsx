// pages/MarketPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useMemo, useState } from "react";
import { Avatar } from "../components/Avatar.jsx";
import { ProductCard } from "../components/ProductCard.jsx";
import { Button, EmptyState, Icon } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES, CATEGORIES, leadDaysOf } from "../config/constants.js";
import { productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Xu, soldCountMap } from "../state/selectors.js";
import { Nt } from "../utils/format.js";

const ALL = "ทั้งหมด";

const CAT_ICONS = {
  all: "M4 6h16M4 12h16M4 18h10",
  food: "M7 11h10l-1 8a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2l-1-8zM5 11h14M12 11V5l3-2",
  craft: "M12 3l2.2 5.3L20 10.5l-4.4 3.7L17 20l-5-3.1L7 20l1.4-5.8L4 10.5l5.8-2.2L12 3z",
  stationery: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  sale: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
  ready: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  wish: "M20 4c-3-3-6-1-8 1-2-2-5-4-8-1-6 6 8 16 8 16S26 10 20 4",
  myclass: "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6",
};

function CatSvg({ name }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={CAT_ICONS[name] || CAT_ICONS.all} />
    </svg>
  );
}

/** หน้า "ตลาดนัด" — Grab-style Clean White Header + Circular Monochrome SVG Categories + 4-Tab Sort Bar + Tight 2-Col Grid */
export function MarketPage() {
  const { data, user, role, cart, setCartOpen, setModal, logout, openMyOrders } = Q();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [sort, setSort] = useState("recommended"); // recommended | popular | price_asc | price_desc | rating
  const [readyToday, setReadyToday] = useState(false);
  const [onSale, setOnSale] = useState(false);
  const [wishedOnly, setWishedOnly] = useState(false);
  const [myClassOnly, setMyClassOnly] = useState(false);
  const [posterIdx, setPosterIdx] = useState(0);

  const isTeacher = role === "teacher";
  const myClassIds = useMemo(
    () => data.classes.filter((c) => c.teacherId === user.id).map((c) => c.id),
    [data.classes, user.id],
  );
  const soldMap = useMemo(() => soldCountMap(data), [data.orders]);
  const q = query.trim().toLowerCase();
  const shopOf = (p) => data.shops.find((s) => s.id === p.shopId);

  const products = useMemo(() => {
    const list = data.products.filter((p) => {
      if (p.active === false) return false;
      if (category !== ALL && p.category !== category) return false;
      const shop = shopOf(p);
      if (q && !`${p.name} ${shop?.name || ""} ${shop?.boothLocation || ""}`.toLowerCase().includes(q)) return false;
      if (myClassOnly && !myClassIds.includes(shop?.classId)) return false;
      if (readyToday && (leadDaysOf(p) > 0 || p.stock <= 0)) return false;
      if (onSale && productPricing(data, p).discount <= 0) return false;
      if (wishedOnly && !p.wishedBy.includes(user.id)) return false;
      return true;
    });

    if (sort === "popular") {
      return [...list].sort((a, b) => (soldMap.get(b.id) || 0) - (soldMap.get(a.id) || 0) || Xu(data, b.id) - Xu(data, a.id));
    }
    if (sort === "price_asc") {
      return [...list].sort((a, b) => productPricing(data, a).price - productPricing(data, b).price);
    }
    if (sort === "price_desc") {
      return [...list].sort((a, b) => productPricing(data, b).price - productPricing(data, a).price);
    }
    if (sort === "rating") {
      return [...list].sort((a, b) => Xu(data, b.id) - Xu(data, a.id) || (soldMap.get(b.id) || 0) - (soldMap.get(a.id) || 0));
    }
    // Recommended: prioritize photo-rich, high-engagement & discounted items first
    return [...list].sort((a, b) => {
      const imgDiff = Number(Boolean(b.image)) - Number(Boolean(a.image));
      if (imgDiff !== 0) return imgDiff;
      const scoreA = (soldMap.get(a.id) || 0) * 2 + (productPricing(data, a).discount > 0 ? 12 : 0) + Xu(data, a.id) * 2;
      const scoreB = (soldMap.get(b.id) || 0) * 2 + (productPricing(data, b).discount > 0 ? 12 : 0) + Xu(data, b.id) * 2;
      return scoreB - scoreA;
    });
  }, [data, category, q, myClassOnly, myClassIds, readyToday, onSale, wishedOnly, user.id, sort, soldMap]);

  const hasFilter = category !== ALL || readyToday || onSale || wishedOnly || myClassOnly || sort !== "recommended" || Boolean(q);
  const showInGridPoster = !hasFilter && products.length > 0;

  const posters = useMemo(() => {
    const active = data.products.filter((p) => p.active !== false && p.stock > 0);
    const saleItems = active.map((p) => ({ p, pr: productPricing(data, p) })).filter((x) => x.pr.discount > 0);
    const readyItems = active.filter((p) => leadDaysOf(p) === 0);
    const voucherPromo = (data.promotions || []).find((pr) => !pr.deleted && pr.active !== false && (pr.type === "code" || pr.type === "voucher"));
    const voucherShop = voucherPromo ? data.shops.find((s) => s.id === voucherPromo.shopId) : null;
    const list = [];
    if (saleItems.length > 0) {
      const firstGridId = products[0]?.id;
      const hero = saleItems.find((x) => x.p.id !== firstGridId && x.p.image)?.p || saleItems.find((x) => x.p.image)?.p || saleItems[0].p;
      list.push({
        id: "sale",
        tag: "ดีลเด็ดวันนี้",
        headline: `ลดสูงสุด 15%`,
        sub: `${saleItems.length} รายการ · เริ่ม ฿${Nt(Math.min(...saleItems.map((x) => x.pr.price)))}`,
        cta: "ดูโปรลด ›",
        image: hero.image,
        onClick: () => setOnSale(true),
      });
    }
    if (readyItems.length > 0) {
      const hero = readyItems.find((p) => p.id === "p19" && p.image) || readyItems.find((p) => p.image);
      list.push({
        id: "ready",
        tag: "รับที่บูธทันที",
        headline: "พร้อมส่งวันนี้",
        sub: `${readyItems.length} เมนูและของใช้ ไม่ต้องรอพรี`,
        cta: "ดูของพร้อมรับ ›",
        image: hero?.image,
        onClick: () => setReadyToday(true),
      });
    }
    if (voucherShop && voucherPromo) {
      const hero = active.find((p) => p.shopId === voucherShop.id && p.image);
      list.push({
        id: "voucher",
        tag: voucherPromo.code ? `โค้ด ${voucherPromo.code}` : "คูปองร้าน",
        headline: voucherShop.name,
        sub: voucherPromo.title || "รับส่วนลดเมื่อช้อปในร้าน",
        cta: "เข้าร้านเลย ›",
        image: hero?.image,
        onClick: () => setModal({ type: "store", id: voucherShop.id }),
      });
    }
    return list;
  }, [data, setModal]);

  const activePoster = posters[posterIdx % Math.max(1, posters.length)];
  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  const myActiveOrdersCount = useMemo(
    () => (isTeacher ? 0 : data.orders.filter((o) => o.buyer === user.id && ACTIVE_ORDER_STATUSES.includes(o.status)).length),
    [data.orders, user.id, isTeacher],
  );

  const resetAll = () => {
    setQuery("");
    setCategory(ALL);
    setSort("recommended");
    setReadyToday(false);
    setOnSale(false);
    setWishedOnly(false);
    setMyClassOnly(false);
  };

  const shortcuts = [
    {
      key: "all",
      label: "ทั้งหมด",
      active: category === ALL && !onSale && !readyToday && !wishedOnly,
      onClick: () => {
        setCategory(ALL);
        setOnSale(false);
        setReadyToday(false);
        setWishedOnly(false);
      },
    },
    {
      key: "food",
      label: "อาหาร & น้ำ",
      active: category === CATEGORIES[0],
      onClick: () => setCategory((c) => (c === CATEGORIES[0] ? ALL : CATEGORIES[0])),
    },
    {
      key: "craft",
      label: "แฮนด์เมด",
      active: category === CATEGORIES[1],
      onClick: () => setCategory((c) => (c === CATEGORIES[1] ? ALL : CATEGORIES[1])),
    },
    {
      key: "stationery",
      label: "เครื่องเขียน",
      active: category === CATEGORIES[2],
      onClick: () => setCategory((c) => (c === CATEGORIES[2] ? ALL : CATEGORIES[2])),
    },
    {
      key: "sale",
      label: "โปรลดราคา",
      active: onSale,
      onClick: () => setOnSale((v) => !v),
    },
    {
      key: "ready",
      label: "รับวันนี้",
      active: readyToday,
      onClick: () => setReadyToday((v) => !v),
    },
    ...(!isTeacher
      ? [
          {
            key: "wish",
            label: "ที่สนใจ",
            active: wishedOnly,
            onClick: () => setWishedOnly((v) => !v),
          },
        ]
      : [
          {
            key: "myclass",
            label: "ห้องของฉัน",
            active: myClassOnly,
            onClick: () => setMyClassOnly((v) => !v),
          },
        ]),
  ];

  const togglePriceSort = () => setSort((s) => (s === "price_asc" ? "price_desc" : "price_asc"));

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
                  onClick={openMyOrders}
                  aria-label={`คำสั่งซื้อของฉัน${myActiveOrdersCount > 0 ? ` (${myActiveOrdersCount} กำลังดำเนินการ)` : ""}`}
                  title="คำสั่งซื้อของฉัน"
                >
                  <Icon name="bag" size={20} />
                  {myActiveOrdersCount > 0 && <b className="badge-count">{myActiveOrdersCount}</b>}
                </button>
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
              onClick={logout}
              aria-label="ออกจากระบบ"
              title={`ออกจากระบบ (${user?.name || ""})`}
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
              placeholder="ค้นหาอาหาร ขนม ร้าน หรือบูธ..."
              aria-label="ค้นหาสินค้าหรือร้านค้า"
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
                className="m-desktop-pill"
                onClick={openMyOrders}
                aria-label={`คำสั่งซื้อของฉัน${myActiveOrdersCount > 0 ? ` (${myActiveOrdersCount})` : ""}`}
              >
                <Icon name="bag" size={17} />
                <span>คำสั่งซื้อ</span>
                {myActiveOrdersCount > 0 && <b className="m-desktop-badge tabular">{myActiveOrdersCount}</b>}
              </button>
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

      {/* Clean Circular Monochrome SVG Categories (Playbook 4.2 Color-Shape Decoupling) */}
      <nav className="m-icon-cats" aria-label="หมวดหมู่และตัวกรองด่วน">
        {shortcuts.map((sc) => (
          <button
            type="button"
            className={"m-icon-cat" + (sc.active ? " active" : "")}
            aria-pressed={sc.active}
            onClick={sc.onClick}
            key={sc.key}
          >
            <span className="m-icon-circle">
              <CatSvg name={sc.key} />
            </span>
            <span className="m-icon-label">{sc.label}</span>
          </button>
        ))}
      </nav>

      {/* 4-Column Inline Sort Bar */}
      <div className="m-sortbar" role="tablist" aria-label="เรียงลำดับสินค้า">
        <button
          type="button"
          role="tab"
          aria-selected={sort === "recommended"}
          className={sort === "recommended" ? "active" : ""}
          onClick={() => setSort("recommended")}
        >
          แนะนำ
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sort === "popular"}
          className={sort === "popular" ? "active" : ""}
          onClick={() => setSort("popular")}
        >
          ขายดี
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sort === "price_asc" || sort === "price_desc"}
          className={sort === "price_asc" || sort === "price_desc" ? "active" : ""}
          onClick={togglePriceSort}
        >
          ราคา {sort === "price_desc" ? "↓" : sort === "price_asc" ? "↑" : "⇅"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sort === "rating"}
          className={sort === "rating" ? "active" : ""}
          onClick={() => setSort("rating")}
        >
          คะแนน
        </button>
      </div>

      {/* Dense 2-Column Marketplace Grid (+ Full-Bleed In-Grid Poster Card in Slot 1) */}
      {products.length ? (
        <div className="pgrid" role="list">
          {showInGridPoster && activePoster && (
            <article className="promo-poster" role="listitem">
              <button type="button" className="promo-poster-hit" onClick={activePoster.onClick}>
                {activePoster.image && <img className="promo-poster-bg" src={activePoster.image} alt="" />}
                <div className="promo-poster-overlay" aria-hidden="true" />
                <span className="promo-poster-tag">{activePoster.tag}</span>
                <div className="promo-poster-foot">
                  <strong>{activePoster.headline}</strong>
                  <small>{activePoster.sub}</small>
                  <span className="promo-poster-cta">{activePoster.cta}</span>
                </div>
              </button>
              {posters.length > 1 && (
                <div className="promo-poster-dots" role="group" aria-label="สลับไฮไลต์">
                  {posters.map((ps, i) => (
                    <button
                      type="button"
                      className={"promo-poster-dot" + (i === posterIdx % posters.length ? " active" : "")}
                      aria-label={`ไฮไลต์ ${i + 1}: ${ps.headline}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setPosterIdx(i);
                      }}
                      key={ps.id}
                    />
                  ))}
                </div>
              )}
            </article>
          )}
          {products.map((p) => (
            <ProductCard p={p} observer={isTeacher} soldCount={soldMap.get(p.id) || 0} key={p.id} />
          ))}
        </div>
      ) : (
        <EmptyState>
          <span>ไม่พบสินค้าที่ตรงกับตัวกรอง</span>
          {hasFilter && (
            <div style={{ marginTop: 12 }}>
              <Button variant="outline small" onClick={resetAll}>
                ดูสินค้าทั้งหมด
              </Button>
            </div>
          )}
        </EmptyState>
      )}
    </div>
  );
}
