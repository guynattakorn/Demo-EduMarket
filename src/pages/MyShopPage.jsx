// pages/MyShopPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useState } from "react";
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { OrderList } from "../components/OrderList.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { ProductsTab } from "../components/ProductsTab.jsx";
import { LearningLoop } from "../components/LearningLoop.jsx";
import { ShopAnalysis } from "../components/ShopAnalysis.jsx";
import { ShopInsights } from "../components/ShopInsights.jsx";
import { ShopProfile } from "../components/ShopProfile.jsx";
import { SetupRoad } from "../components/SetupRoad.jsx";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";
import { approvalOf } from "../lib/shop-verify.js";
import { Button, Icon } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES } from "../config/constants.js";
import { Q } from "../state/context.js";
import { na } from "../state/selectors.js";
import { Nt, Pt, ct } from "../utils/format.js";

const TABS = [
  ["orders", "คำสั่งซื้อ"],
  ["inventory", "สินค้าและโปรโมชัน"],
  ["insights", "Learning Loop"],
];
// ตัวกรองคำสั่งซื้อ (v51: ไม่มียกเลิก สั่งแล้วคือซื้อเลย · v48: เอาช่อง "รีวิว" ออก เพราะรีวิวร้านอยู่ในหน้าร้านด้านบนแล้ว)
const ORDER_FILTERS = [
  ["pending", "ต้องส่ง"],
  ["delivered", "ส่งแล้ว"],
];

/** หน้า "ร้านของฉัน" (Seller Center) — เดิมชื่อ Ph */
export function MyShopPage() {
  const { data, user, setModal, activeShopId, setActiveShopId, shopTab, setShopTab, newProduct, openNewProduct, closeNewProduct } = Q();
  const myShops = data.shops.filter((s) => s.members.includes(user.id));
  const shop = myShops.find((s) => s.id === activeShopId) || myShops[0];
  const [rawTab, sub] = String(shopTab || "orders").split(":");
  const tab = rawTab === "promotions" ? "inventory" : rawTab; // v44: โปรโมชันรวมอยู่ในแท็บสินค้า
  const [orderFilter, setOrderFilter] = useState(sub && sub !== "reviews" ? sub : "pending");
  useEffect(() => {
    // แจ้งเตือนรีวิว ("orders:reviews") = เลื่อนไปที่รีวิวในหน้าร้านด้านบน
    if (sub === "reviews") requestAnimationFrame(() => document.querySelector(".sp-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    else if (sub) setOrderFilter(sub);
  }, [shopTab]);

  if (!shop)
    return (
      <div className="page-enter">
        <div className="page-head">
          <h1>ร้านของฉัน</h1>
        </div>
        <div className="card center shop-empty">
          <span className="shop-empty-icon" aria-hidden="true">
            <Icon name="store" size={28} />
          </span>
          <h2>ยังไม่มีร้านค้า</h2>
          <Button icon="plus" onClick={() => setModal({ type: "shopForm" })}>
            เปิดร้านใหม่
          </Button>
        </div>
      </div>
    );

  const stats = na(data, shop.id);
  const products = data.products.filter((p) => p.shopId === shop.id);
  const pending = data.orders.filter((o) => o.shopId === shop.id && ACTIVE_ORDER_STATUSES.includes(o.status));
  const selectTab = (key) => setShopTab(key);
  const addProduct = () => (freshDraftForNewProduct(user.id), openNewProduct());
  const orderCount = {
    pending: pending.length,
    delivered: data.orders.filter((o) => o.shopId === shop.id && o.status === "delivered").length,
  };
  const goOrders = (f) => (setShopTab("orders"), setOrderFilter(f));

  // กด "เพิ่มสินค้า" = หน้าตั้งร้านค้าใหม่ (เส้นทาง 6 ขั้นเดิมของปั้นร้าน) แทนฟอร์มเพิ่มสินค้าแบบเดิม
  if (newProduct)
    return (
      <div className="myshop lp-sub page-enter">
        <div className="lp-back-row">
          <button type="button" className="lp-back" onClick={closeNewProduct} aria-label="กลับไปร้านของฉัน">
            <Icon name="back" size={20} />
          </button>
          <h1>ตั้งร้านค้าใหม่</h1>
        </div>
        <SetupRoad shop={shop} />
      </div>
    );

  return (
    <div className="myshop page-enter">
      {/* Shop switcher */}
      <div className="shop-switcher">
        <div className="pill-row" role="tablist" aria-label="เลือกร้าน">
          {myShops.map((s) => (
            <button role="tab" aria-selected={s.id === shop.id} className={s.id === shop.id ? "selected" : ""} onClick={() => setActiveShopId(s.id)} key={s.id}>
              {s.name}
            </button>
          ))}
        </div>
        <Button variant="outline small" icon="plus" onClick={() => setModal({ type: "shopForm" })}>
          เปิดร้านใหม่
        </Button>
      </div>

      {/* v52: ร้านต้องให้ครูอนุมัติก่อนเปิดขาย */}
      <ApprovalBanner shop={shop} />

      {/* Block 1: หัวโปรไฟล์ร้านแบบเฟซบุ๊ก (ภาพปก · โลโก้ · ปุ่มเพิ่มสินค้า/แก้ไขร้าน · ข้อมูลร้าน · เจ้าของร้าน) */}
      <ShopProfile shop={shop} mine />

      {/* หลังร้าน (เห็นเฉพาะเจ้าของ): ตัวเลขสำคัญ 2 ตัว ตัวใหญ่ */}
      <section className="bo" aria-label="หลังร้าน">
        <div className="bo-head">
          <h2>หลังร้าน</h2>
          <span>
            <Icon name="eye" size={14} /> เห็นเฉพาะเจ้าของร้าน
          </span>
        </div>
        <div className="bo-stats">
          <div className="bo-stat bo-sales">
            <span className="bo-l">ยอดขายรวม</span>
            <strong className="bo-n tabular">
              {Nt(stats.revenue)} <small>บาท</small>
            </strong>
            <span className="bo-s">{stats.orders ? `จาก ${Nt(stats.orders)} คำสั่งซื้อที่ส่งของแล้ว` : "ยังไม่มีคำสั่งซื้อที่ส่งของแล้ว"}</span>
          </div>
          <button type="button" className={"bo-stat bo-todo" + (pending.length ? " is-due" : "")} onClick={() => goOrders("pending")}>
            <span className="bo-l">ต้องส่งของ</span>
            <strong className="bo-n tabular">
              {Nt(pending.length)} <small>คำสั่งซื้อ</small>
            </strong>
            <span className="bo-s">{pending.length ? "แตะเพื่อดูว่าต้องส่งอะไร" : "ไม่มีของค้างส่ง"}</span>
          </button>
        </div>
      </section>

      {/* Block 3: 3-Column Grab Merchant Style Menu Cards */}
      <div className="shop-menu-grid" role="tablist" aria-label="จัดการร้าน">
        {[
          { key: "orders", icon: "bag", label: "ออเดอร์", count: pending.length > 0 ? `${pending.length} รอส่ง` : `${orderCount.delivered} สำเร็จ`, badge: pending.length },
          { key: "inventory", icon: "box", label: "สินค้า & โปร", count: `${products.length} ชิ้น`, badge: 0 },
          { key: "insights", icon: "chart", label: "สรุปผล", count: "Learning Loop", badge: 0 },
        ].map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={"shop-menu-card" + (tab === item.key ? " is-active" : "")}
            onClick={() => selectTab(item.key)}
            key={item.key}
          >
            <span className="shop-menu-ico" aria-hidden="true">
              <Icon name={item.icon} size={19} />
              {item.badge > 0 && <b className="shop-menu-badge tabular">{item.badge}</b>}
            </span>
            <strong>{item.label}</strong>
            <small className="tabular">{item.count}</small>
          </button>
        ))}
      </div>

      {/* Block 4: tab content */}
      {tab === "orders" && (
        <div className="stack">
          <div className="of-row" role="tablist" aria-label="สถานะคำสั่งซื้อ">
            {ORDER_FILTERS.map(([key, label]) => (
              <button type="button" role="tab" aria-selected={orderFilter === key} className={"of" + (orderFilter === key ? " is-on" : "")} onClick={() => setOrderFilter(key)} key={key}>
                {label} <b className="tabular">{Nt(orderCount[key])}</b>
              </button>
            ))}
          </div>
          <OrderList
            sellerShop={shop.id}
            filter={(o) => (orderFilter === "pending" ? ACTIVE_ORDER_STATUSES.includes(o.status) : o.status === orderFilter)}
            empty={orderFilter === "pending" ? "ไม่มีของค้างส่ง" : "ไม่มีคำสั่งซื้อ"}
          />
        </div>
      )}
      {tab === "inventory" && <ProductsTab shop={shop} onAddProduct={addProduct} />}
      {tab === "insights" && <InsightsTab shop={shop} />}
    </div>
  );
}


/** แถบสถานะการอนุมัติร้าน (ไม่ขึ้นเมื่ออนุมัติแล้ว) */
function ApprovalBanner({ shop }) {
  const { setModal } = Q();
  const state = approvalOf(shop);
  if (state === "approved") return null;
  const open = () => setModal({ type: "shopVerify", shopId: shop.id });
  const text = {
    none: ["ร้านยังไม่เปิดขาย", "ยืนยันตัวตนกับครูก่อน ลูกค้าถึงจะเห็นร้านและสั่งซื้อได้"],
    pending: ["รอครูอนุมัติ", "ส่งข้อมูลแล้ว ร้านจะเปิดขายได้เมื่อครูหรือแอดมินกดอนุมัติ ระหว่างนี้เพิ่มสินค้าเตรียมไว้ได้"],
    rejected: ["ครูขอให้แก้ข้อมูล", shop.verify?.reason || "แก้ข้อมูลแล้วส่งใหม่"],
  }[state];
  return (
    <section className={"ab ab-" + state} role="status">
      <div>
        <strong>{text[0]}</strong>
        <p>{text[1]}</p>
      </div>
      {state !== "pending" ? (
        <Button variant="black small" onClick={open}>
          {state === "none" ? "ยืนยันตัวตน" : "แก้ข้อมูล"}
        </Button>
      ) : (
        <Button variant="outline small" onClick={open}>
          ดูข้อมูลที่ส่ง
        </Button>
      )}
    </section>
  );
}

/** สินค้าที่ควรดูแล (ย้ายมาจากหน้าแจ้งเตือนเดิม) */
function ShopAlerts({ shop }) {
  const { data, setTab, setLesson } = Q();
  // คู่มือเสริมที่ตรงกับปัญหา (id ตาม config/constants.js -> Ea)
  const GUIDE = { cost: "profit-cost", demand: "stock-plan", stock: "stock-plan" };
  const stale = (p) => {
    const sold = data.orders
      .filter((o) => o.status === "delivered" && o.items.some((it) => it.productId === p.id))
      .map((o) => new Date(o.date).getTime());
    const last = sold.length ? Math.max(...sold) : new Date(p.createdAt || ct()).getTime();
    return p.stock > 0 && Date.now() - last > 7 * 864e5;
  };
  const items = data.products.filter((p) => p.shopId === shop.id && p.active !== false && (p.stock < 5 || (p.cost ?? 0) > p.price || stale(p)));
  if (!items.length) return null;
  return (
    <section className="card">
      <h2 className="section-h">สินค้าที่ควรดูแล</h2>
      <div className="stack">
        {items.map((p) => {
          const lesson = (p.cost ?? 0) > p.price ? "cost" : stale(p) ? "demand" : "stock";
          return (
            <div className="alert-row" key={p.id}>
              <div>
                <strong>{p.name}</strong>
                <small>
                  {lesson === "cost"
                    ? "ราคาขายต่ำกว่าต้นทุนที่บันทึก"
                    : lesson === "demand"
                      ? "ขายไม่ออกเกิน 7 วัน"
                      : `เหลือ ${p.stock} ชิ้น`}
                </small>
              </div>
              <Button
                variant="link small"
                onClick={() => {
                  setTab("lessons");
                  setLesson(GUIDE[lesson]);
                }}
              >
                เปิดคู่มือ
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function InsightsTab({ shop }) {
  const { data } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  // "rounds" สรุปผล Learning Loop เรียลไทม์ (ค่าเริ่มต้น) | "analysis" เทียบตลาด
  const [view, setView] = useState("rounds");
  const [selectedProductId, setSelectedProductId] = useState(() => products[0]?.id || "");
  const activeProductId = products.some((p) => p.id === selectedProductId) ? selectedProductId : products[0]?.id || "";
  const feedback = data.feedback.filter((f) => f.shopId === shop.id);
  const VIEWS = [
    ["rounds", "สรุปผล & AI"],
    ["analysis", "เทียบตลาด"],
  ];
  return (
    <div className="stack insights-tab">
      {/* การ์ดควบคุมรวมก้อนเดียว: เลือกสินค้าในร้าน + สลับมุมมอง สรุปผล & AI / เทียบตลาด */}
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
                    {p.image ? (
                      <img src={p.image} alt="" className="ll2-prod-thumb" />
                    ) : (
                      <span className="ll2-prod-dot" aria-hidden="true">🛍️</span>
                    )}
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
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === "rounds" && <LearningLoop shop={shop} selectedProductId={activeProductId} hideProductPicker />}
      {view === "analysis" && (
        <ShopAnalysis
          shop={shop}
          selectedProductId={activeProductId}
          hideProductPicker
          onOpenRounds={(productId) => {
            if (productId) setSelectedProductId(productId);
            setView("rounds");
          }}
        />
      )}

      {feedback.length > 0 && (
        <section className="card teacher-feedback">
          <h2 className="section-h">ความเห็นจากครู</h2>
          {feedback.map((f) => (
            <div className="review" key={f.id}>
              <div>
                <strong>
                  {f.score}/100 · {Pt(f.date)}
                </strong>
                <p>{f.text}</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
