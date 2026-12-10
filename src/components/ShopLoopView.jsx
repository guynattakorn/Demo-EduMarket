// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v110: หน้า "สรุปผล" (เดิม Learning Loop) แบ่ง 2 หน้า ไม่มีแท็บ
// v127 หน้าร้าน: คอมเมนต์จากครู (บนสุด) → เงินทั้งร้าน → ยอดขาย (เลือกช่วงวันได้ แตะแท่งดูรายวัน) → ดูทีละสินค้า
//   ตัดแถบข้อมูลร้าน ข้อความเล็กสีจาง และหมายเหตุ "ยังไม่นับ…" ออก
//   หน้าสินค้า (ProductResult): ข้อเท็จจริงเป็นบล็อกจากบนลงล่าง แล้วจบด้วย AI วิเคราะห์
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีถาม AI แทนนักเรียน (คอมเมนต์ครูมีหน้าของครูเองแล้ว)
import { useEffect, useMemo, useState } from "react";
import { PRODUCT_SECS, ProductResult } from "./ProductResult.jsx";
import { HubBlocks } from "./HubBlocks.jsx";
import { ProfitCard } from "./ProfitCard.jsx";
import { VBars, baht, signedBaht } from "./LoopUI.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import { fromDateInput, salesSeries, shopMoney, shopOpenedMs, toDateInput } from "../lib/loop-data.js";
import { fmtNum } from "../lib/learning-loop.js";
import { commentsOf } from "../lib/coaching.js";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";

/** แถบหัวหน้า: ← ย้อนกลับ + ชื่อหน้า */
function PageBar({ title, onBack }) {
  return (
    <div className="lp-bar">
      <button type="button" className="lp-back" onClick={onBack} aria-label="ย้อนกลับ">
        <Icon name="back" size={20} /> <span className="lp-back-t">ย้อนกลับ</span>
      </button>
      <h1 title={title}>{title}</h1>
    </div>
  );
}

// v139: หน้าแรกเป็นบล็อก 2 คอลัมน์ (แบบหน้าแอดมิน) กดแล้วเปิดเรื่องนั้น · "ย้อนกลับ" กลับมาที่บล็อก
//   หน้าสินค้า: ย้อนกลับไปรายการสินค้า ไม่เด้งไปหน้าแรก
const SHOP_SECS = { comments: "คอมเมนต์จากครู", money: "สรุปกำไร-ขาดทุนและต้นทุน", sales: "ยอดขาย", products: "ดูทีละสินค้า" };

// v141 (เจ้าของร้าน): หน้าเดียว 4 แท็บ แทนบล็อกที่ต้องกดเข้าทีละหน้า
const OWNER_TABS = [
  ["sales", "ยอดขาย"],
  ["money", "กำไร"],
  ["products", "สินค้า"],
  ["comments", "คอมเมนต์ครู"],
];

export function ShopLoopView({ shop, readOnly = false, onExit = null, initialTab = null, sales = null, pendingCount = 0, onOrders = null, inventory = null }) {
  const { data, user, openNewProduct } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [page, setPage] = useState(null); // null | "comments" | "money" | "sales" | "products" | { product: id, sec }
  const [ownTab, setOwnTab] = useState(OWNER_TABS.some(([k]) => k === initialTab) ? initialTab : "sales");
  const money = useMemo(() => shopMoney(data, shop), [data, shop]);
  const week = useMemo(() => {
    const openMs = shopOpenedMs(data, shop);
    const from = fromDateInput(toDateInput(Math.max(openMs, Date.now() - 6 * 864e5)));
    const to = fromDateInput(toDateInput(Date.now()));
    return Number.isFinite(from) && Number.isFinite(to) ? salesSeries(data, shop.id, from, to).total : 0;
  }, [data, shop]);
  const comments = readOnly ? [] : commentsOf(data, shop.id);
  const unread = comments.filter((c) => !c.readAt).length;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page, ownTab]);
  // v141: เลิกพื้นเทาเรียบ ใช้พื้นหญ้าจาง ๆ แบบหน้าอื่นของแอป (การ์ดสีขาวอ่านง่ายอยู่แล้ว)

  if (readOnly && !products.length) return <EmptyState icon="chart">ร้านนี้ยังไม่มีสินค้า</EmptyState>;
  // v111: ร้านยังไม่มีสินค้า = กล่องว่างกล่องเดียว + ปุ่มเพิ่มสินค้า (ไม่โชว์บล็อกตัวเลขว่าง ๆ)
  if (readOnly && !products.length)
    return (
      <div className="lp-page">
        {onExit && <PageBar title="สรุปผล" onBack={onExit} />}
        <EmptyState
          icon="chart"
          action={
            openNewProduct && (
              <Button variant="black small" icon="plus" onClick={() => (freshDraftForNewProduct(user.id), openNewProduct())}>
                เพิ่มสินค้า
              </Button>
            )
          }
        >
          ยังไม่มีสินค้า
        </EmptyState>
      </div>
    );

  const picked = page?.product ? products.find((p) => p.id === page.product) : null;
  if (picked)
    return (
      <div className="lp-page">
        <PageBar title={page.sec ? PRODUCT_SECS[page.sec] : picked.name} onBack={() => setPage(page.sec ? { product: picked.id } : readOnly ? "products" : null)} />
        <ProductResult shop={shop} product={picked} readOnly={readOnly} sec={page.sec || null} onOpen={(sec) => setPage({ product: picked.id, sec })} />
      </div>
    );

  if (!readOnly) {
    const productList = products.length > 0 && (
      <section className="lp-card rs-plist" aria-label="ผลของแต่ละสินค้า">
        <h2 className="st-h">ผลของแต่ละสินค้า</h2>
        {products.map((p) => (
          <ProductRow product={p} money={money} onOpen={() => setPage({ product: p.id })} key={p.id} />
        ))}
      </section>
    );
    return (
      <div className="lp-page st-page">
        {onExit && <PageBar title="สรุปผลร้านค้า" onBack={onExit} />}
        <div className="st-tabs" role="tablist" aria-label="สรุปผลร้านค้า">
          {OWNER_TABS.map(([k, t]) => (
            <button type="button" role="tab" aria-selected={ownTab === k} className={"st-tab" + (ownTab === k ? " is-on" : "")} onClick={() => setOwnTab(k)} key={k}>
              {t}
              {k === "comments" && unread > 0 && <b className="st-badge tabular">{unread}</b>}
            </button>
          ))}
        </div>
        <div className="lp-groups st-body" role="tabpanel">
          {ownTab === "sales" && (
            <>
              <div className="bo-stats">
                <div className="bo-stat bo-sales">
                  <span className="bo-l">ยอดขายสะสมทั้งหมด (ตั้งแต่เปิดร้าน)</span>
                  <strong className="bo-n tabular">
                    {fmtNum(sales?.revenue || 0)} <small>บาท</small>
                  </strong>
                  <span className="bo-s">{sales?.sold ? `จากออเดอร์ที่ส่งมอบแล้ว ${fmtNum(sales.sold)} ชิ้น` : "ยังไม่มีออเดอร์ที่ส่งมอบแล้ว"}</span>
                </div>
                <button type="button" className={"bo-stat bo-todo" + (pendingCount ? " is-due" : "")} onClick={onOrders || undefined}>
                  <span className="bo-l">ต้องส่งของ</span>
                  <strong className="bo-n tabular">
                    {fmtNum(pendingCount)} <small>คำสั่งซื้อ</small>
                  </strong>
                  <span className="bo-s">{pendingCount ? "แตะเพื่อดูว่าต้องส่งอะไร" : "ไม่มีของค้างส่ง"}</span>
                </button>
              </div>
              <SalesBlock shop={shop} />
            </>
          )}
          {ownTab === "money" && <ProfitCard rows={money.rows} missing={money.missing} />}
          {ownTab === "products" && (
            <>
              {productList}
              {inventory}
            </>
          )}
          {ownTab === "comments" && <CommentsPage shop={shop} />}
        </div>
      </div>
    );
  }

  if (typeof page === "string" && SHOP_SECS[page])
    return (
      <div className="lp-page">
        <PageBar title={SHOP_SECS[page]} onBack={() => setPage(null)} />
        {page === "comments" && <CommentsPage shop={shop} onDone={() => setPage(null)} />}
        {page === "money" && (
          <div className="lp-groups">
            <ProfitCard rows={money.rows} missing={money.missing} />
          </div>
        )}
        {page === "sales" && (
          <div className="lp-groups">
            <SalesBlock shop={shop} />
          </div>
        )}
        {page === "products" && (
          <div className="lp-groups">
            <div className="lp-card rs-plist">
              {products.map((p) => (
                <ProductRow product={p} money={money} onOpen={() => setPage({ product: p.id })} key={p.id} />
              ))}
            </div>
          </div>
        )}
      </div>
    );

  const blocks = [
    !readOnly && { key: "comments", label: "คอมเมนต์จากครู", value: unread ? `ใหม่ ${fmtNum(unread)}` : `${fmtNum(comments.length)} ข้อความ`, art: "clip", tint: "t-vio" },
    { key: "money", label: money.missing.length && money.rows.length ? `กำไร-ขาดทุน (ไม่รวม ${fmtNum(money.missing.length)} สินค้า)` : "กำไร-ขาดทุน", value: money.rows.length ? signedBaht(money.net) : "ยังไม่ใส่ต้นทุน", art: "coin", tint: "t-amb" },
    { key: "sales", label: "ยอดขาย 7 วันล่าสุด", value: baht(week), art: "bars", tint: "t-sky" },
    { key: "products", label: "ดูทีละสินค้า", value: `${fmtNum(products.length)} รายการ`, art: "bag", tint: "t-tan" },
  ].filter(Boolean);
  if (blocks.length % 2) blocks[blocks.length - 1].wide = true;

  return (
    <div className="lp-page">
      {onExit && <PageBar title="สรุปผล" onBack={onExit} />}
      <div className="lp-groups">
        <HubBlocks items={blocks} onOpen={setPage} stack />
      </div>
    </div>
  );
}

/** แถวสินค้า 1 ชิ้น: รูป · ชื่อ · ป้ายกำไร/ขาดทุน · ลูกศร (ตัวเลขเดียวกับการ์ดกำไร-ขาดทุน) */
function ProductRow({ product, money, onOpen }) {
  const r = money.rows.find((x) => x.id === product.id);
  const res = !r ? { text: "ยังไม่กรอกต้นทุน", cls: "is-na" } : r.net < 0 ? { text: `ขาดทุน ${baht(-r.net)}`, cls: "is-neg" } : r.net > 0 ? { text: `กำไร ${baht(r.net)}`, cls: "is-pos" } : { text: "เท่าทุน", cls: "" };
  return (
    <button type="button" className="rs-prow" onClick={onOpen}>
      {product.image ? (
        <img src={product.image} alt="" className="rs-prow-img" />
      ) : (
        <span className="rs-prow-img is-empty" aria-hidden="true">
          <Icon name="bag" size={20} />
        </span>
      )}
      <span className="rs-prow-t">
        <strong className="truncate">{product.name}</strong>
        <b className={"rs-chip tabular " + res.cls}>{res.text}</b>
      </span>
      <Icon name="chevronRight" size={22} />
    </button>
  );
}

/** v139 ยอดขาย: เลือกช่วงจาก dropdown มุมขวาบน (วันนี้ · 7 วันล่าสุด · เดือนนี้ · เลือกเอง)
 *  ช่องวันที่ "ตั้งแต่ – ถึง" ขึ้นเฉพาะตอนเลือกเอง · ยอดรวมของช่วง · แตะแท่งดูวันนั้น */
const RANGES = [
  ["today", "วันนี้"],
  ["week", "7 วันล่าสุด"],
  ["month", "เดือนนี้"],
  ["custom", "เลือกเอง"],
];
function SalesBlock({ shop }) {
  const { data } = Q();
  const today = toDateInput(Date.now());
  const openMs = shopOpenedMs(data, shop);
  const open = toDateInput(openMs);
  const clampFrom = (ms) => toDateInput(Math.max(openMs, ms));
  const now = new Date();
  const preset = {
    today: [clampFrom(Date.now()), today],
    week: [clampFrom(Date.now() - 6 * 864e5), today],
    month: [clampFrom(new Date(now.getFullYear(), now.getMonth(), 1).getTime()), today],
  };
  const [range, setRange] = useState("week");
  const [from, setFrom] = useState(preset.week[0]);
  const [to, setTo] = useState(today);
  const [picked, setPicked] = useState(null);
  const pickRange = (v) => {
    setRange(v);
    if (preset[v]) (setFrom(preset[v][0]), setTo(preset[v][1]));
  };
  const fMs = fromDateInput(from);
  const tMs = fromDateInput(to);
  const ok = Number.isFinite(fMs) && Number.isFinite(tMs);
  const series = useMemo(() => (ok ? salesSeries(data, shop.id, fMs, tMs) : null), [data, shop.id, fMs, tMs, ok]);
  useEffect(() => setPicked(null), [from, to]);
  const pick = picked !== null && series ? series.buckets[picked] : null;
  const openText = new Date(openMs).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
  return (
    <div className="lp-card">
      <div className="lp-sales-top">
        <p>
          <span>{pick ? pick.full : "รวมช่วงนี้"}</span>
          <strong className="tabular">{series ? baht(pick ? pick.value : series.total) : "-"}</strong>
        </p>
        <select aria-label="ช่วงเวลา" value={range} onChange={(e) => pickRange(e.target.value)}>
          {RANGES.map(([v, t]) => (
            <option value={v} key={v}>
              {t}
            </option>
          ))}
        </select>
      </div>
      {range === "custom" && (
        <div className="lp-range">
          <label>
            <span>ตั้งแต่ (ร้านเปิด {openText})</span>
            <input type="date" value={from} min={open} max={to || today} onChange={(e) => setFrom(e.target.value || preset.week[0])} />
          </label>
          <label>
            <span>ถึง</span>
            <input type="date" value={to} min={from || open} max={today} onChange={(e) => setTo(e.target.value || today)} />
          </label>
        </div>
      )}
      {series && (
        <>
          {pick && (
            <p className="lp-sum-sub">
              <span className="tabular">{fmtNum(pick.orders)} ออเดอร์ที่ส่งของแล้ว</span>
              <button type="button" className="lp-link" onClick={() => setPicked(null)}>
                ดูรวมทั้งช่วง
              </button>
            </p>
          )}
          <VBars data={series.buckets} fmt={(v) => fmtNum(v)} label="ยอดขาย (บาท)" picked={picked} onPick={setPicked} />
        </>
      )}
    </div>
  );
}

/** กลุ่ม "คอมเมนต์จากครู": ข้อความทั้งหมดพร้อมวันที่ (ไม่มีคะแนน) */
function CommentsPage({ shop, onDone }) {
  const { data, user, dispatch, toast } = Q();
  const list = commentsOf(data, shop.id);
  const unread = list.some((f) => !f.readAt);
  const nameOf = (id) => data.users.find((u) => u.id === id)?.name || "ครู";
  if (!list.length) return <EmptyState icon="chat">ครูยังไม่ได้คอมเมนต์ร้านนี้</EmptyState>;
  return (
    <div className="lp-groups">
      <div className="lp-com-top">
        <p className="tabular">
          {fmtNum(list.length)} ข้อความ · ล่าสุด {Pt(list[0].date)}
        </p>
        {unread && (
          <Button
            variant="black small"
            icon="check"
            onClick={() => {
              dispatch({ type: "FEEDBACK_READ", shopId: shop.id, user: user.id });
              toast("รับทราบแล้ว ครูจะเห็นว่าทีมอ่านแล้ว");
              onDone?.();
            }}
          >
            รับทราบแล้ว
          </Button>
        )}
      </div>
      <div className="lp-card">
        {list.map((f) => (
          <article className={"lp-com" + (f.readAt ? "" : " is-new")} key={f.id}>
            <p className="lp-com-meta">
              <b>{Pt(f.date)}</b>
              <span>{nameOf(f.teacherId)}</span>
              {!f.readAt && <i className="lp-pill is-lime">ใหม่</i>}
            </p>
            <p className="pre-wrap">{f.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
