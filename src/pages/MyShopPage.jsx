// pages/MyShopPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useState } from "react";
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { OrderList } from "../components/OrderList.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { ProductsTab } from "../components/ProductsTab.jsx";
import { ShopLoopView } from "../components/ShopLoopView.jsx";
import { ShopInsights } from "../components/ShopInsights.jsx";
import { ShopProfile } from "../components/ShopProfile.jsx";
import { SetupRoad } from "../components/SetupRoad.jsx";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";
import { Button, Icon, StatusChip } from "../components/ui.jsx";
import { commentsOf, snapshotText } from "../lib/coaching.js";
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
  const unreadComments = commentsOf(data, shop.id).filter((f) => !f.readAt).length;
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
          { key: "insights", icon: "chart", label: "สรุปผล", count: "Learning Loop", badge: unreadComments },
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
      {tab === "insights" && <InsightsTab shop={shop} onGo={selectTab} />}
    </div>
  );
}


/** v81: ร้านเปิดได้เลยไม่ต้องรอครู แถบนี้ขึ้นเฉพาะเมื่อยังไม่ได้ใส่บัญชีพร้อมเพย์ (v92: ไม่ใส่ = ลูกค้าซื้อไม่ได้ เพราะจ่ายได้แค่โอน) */
function ApprovalBanner({ shop }) {
  const { setModal } = Q();
  if (shop.verify?.promptpay) return null;
  return (
    <section className="ab ab-none" role="status">
      <div>
        <strong>ยังขายไม่ได้ ต้องใส่บัญชีพร้อมเพย์ก่อน</strong>
        <p>ใส่เลขบัญชีและรูป QR พร้อมเพย์ของร้าน ลูกค้าจ่ายได้แค่การโอน ถ้ายังไม่ใส่ ลูกค้าจะกดซื้อไม่ได้</p>
      </div>
      <Button variant="black small" onClick={() => setModal({ type: "shopVerify", shopId: shop.id })}>
        ใส่บัญชีรับเงิน
      </Button>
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
    return (p.noCap || p.stock > 0) && Date.now() - last > 7 * 864e5;
  };
  const items = data.products.filter((p) => p.shopId === shop.id && p.active !== false && ((!p.noCap && p.stock < 5) || (p.cost ?? 0) > p.price || stale(p)));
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

function InsightsTab({ shop, onGo }) {
  return (
    <div className="stack insights-tab">
      <TeacherComments shop={shop} onGo={onGo} />
      <ShopLoopView shop={shop} />
    </div>
  );
}

/** v85: คอมเมนต์ล่าสุดจากครู (บนสุดของสรุปผล) + ปุ่มรับทราบ + ทางลัดไปปรับสินค้า · ดูประวัติทั้งหมดได้ */
function TeacherComments({ shop, onGo }) {
  const { data, user, dispatch, toast } = Q();
  const list = commentsOf(data, shop.id);
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const latest = list[0];
  const unread = list.some((f) => !f.readAt);
  const nameOf = (id) => data.users.find((u) => u.id === id)?.name || "ครู";
  return (
    <section className={"card tcm" + (unread ? " is-new" : "")} aria-label="คอมเมนต์จากครู">
      <div className="tcm-h">
        <h2 className="section-h">คอมเมนต์จากครู</h2>
        {unread ? <StatusChip color="yellow">ใหม่</StatusChip> : <StatusChip color="green">รับทราบแล้ว</StatusChip>}
      </div>
      <p className="tcm-who">
        <strong>{nameOf(latest.teacherId)}</strong> · {Pt(latest.date)}
      </p>
      <p className="pre-wrap tcm-text">{latest.text}</p>
      {latest.snapshot && <small className="coach-snap tabular">ตอนครูคอมเมนต์: {snapshotText(latest.snapshot)}</small>}
      <div className="tcm-acts">
        {unread && (
          <Button
            variant="black small"
            icon="check"
            onClick={() => {
              dispatch({ type: "FEEDBACK_READ", shopId: shop.id, user: user.id });
              toast("รับทราบแล้ว ครูจะเห็นว่าทีมอ่านแล้ว");
            }}
          >
            รับทราบแล้ว
          </Button>
        )}
        <Button variant="outline small" icon="box" onClick={() => onGo("inventory")}>
          ไปปรับสินค้า / โปรโมชัน
        </Button>
        {list.length > 1 && (
          <Button variant="link small" onClick={() => setAll((v) => !v)}>
            {all ? "ซ่อนประวัติ" : `ดูคอมเมนต์ทั้งหมด (${list.length})`}
          </Button>
        )}
      </div>
      {all && (
        <ol className="coach-list">
          {list.slice(1).map((f) => (
            <li className="coach-item" key={f.id}>
              <div className="coach-meta">
                <strong>{nameOf(f.teacherId)}</strong>
                <small>{Pt(f.date)}</small>
              </div>
              <p className="pre-wrap">{f.text}</p>
              {f.snapshot && <small className="coach-snap tabular">{snapshotText(f.snapshot)}</small>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
