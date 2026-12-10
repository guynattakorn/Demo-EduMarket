// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v110: หน้า "สรุปผล" (เดิม Learning Loop) แบ่ง 2 หน้า ไม่มีแท็บ
// v127 หน้าร้าน: คอมเมนต์จากครู (บนสุด) → เงินทั้งร้าน → ยอดขาย (เลือกช่วงวันได้ แตะแท่งดูรายวัน) → ดูทีละสินค้า
//   ตัดแถบข้อมูลร้าน ข้อความเล็กสีจาง และหมายเหตุ "ยังไม่นับ…" ออก
//   หน้าสินค้า (ProductResult): ข้อเท็จจริงเป็นบล็อกจากบนลงล่าง แล้วจบด้วย AI วิเคราะห์
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีถาม AI แทนนักเรียน (คอมเมนต์ครูมีหน้าของครูเองแล้ว)
import { useEffect, useMemo, useState } from "react";
import { ProductResult } from "./ProductResult.jsx";
import { LoopHead, LoopRow, MoneyBars, VBars, baht } from "./LoopUI.jsx";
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

export function ShopLoopView({ shop, readOnly = false, onExit = null }) {
  const { data, user, openNewProduct } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [page, setPage] = useState(null); // null | "comments" | { product: id }
  const money = useMemo(() => shopMoney(data, shop), [data, shop]);
  const comments = readOnly ? [] : commentsOf(data, shop.id);
  const unread = comments.filter((c) => !c.readAt).length;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);
  // หน้าเต็มของนักเรียน: พื้นหลังสีเทาเรียบ อ่านตัวเลขและกราฟง่ายกว่าพื้นลายหญ้า
  useEffect(() => {
    if (!onExit) return;
    document.body.classList.add("lp-plain");
    return () => document.body.classList.remove("lp-plain");
  }, [onExit]);

  if (readOnly && !products.length) return <EmptyState icon="chart">ร้านนี้ยังไม่มีสินค้า</EmptyState>;
  // v111: ร้านยังไม่มีสินค้า = กล่องว่างกล่องเดียว + ปุ่มเพิ่มสินค้า (ไม่โชว์บล็อกตัวเลขว่าง ๆ)
  if (!products.length)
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

  if (page === "comments")
    return (
      <div className="lp-page">
        <PageBar title="คอมเมนต์จากครู" onBack={() => setPage(null)} />
        <CommentsPage shop={shop} onDone={() => setPage(null)} />
      </div>
    );

  const picked = page?.product ? products.find((p) => p.id === page.product) : null;
  if (picked)
    return (
      <div className="lp-page">
        <PageBar title={picked.name} onBack={() => setPage(null)} />
        <ProductResult shop={shop} product={picked} readOnly={readOnly} />
      </div>
    );

  return (
    <div className="lp-page">
      {onExit && <PageBar title="สรุปผล" onBack={onExit} />}
      <div className="lp-groups">
        {!readOnly && (
          <div className="lp-list">
            <LoopRow icon="chat" title="คอมเมนต์จากครู" badge={unread ? `ใหม่ ${unread}` : null} onClick={() => setPage("comments")} />
          </div>
        )}

        <section className="lp-group">
          <LoopHead icon="money" title="เงินทั้งร้าน" />
          <div className="lp-card">{money.rows.length > 0 ? <MoneyBars income={money.income} cost={money.cost} /> : <p className="lp-muted lp-empty">ยังไม่มีสินค้าที่กรอกต้นทุน</p>}</div>
        </section>

        <SalesBlock shop={shop} />

        <section className="lp-group">
          <LoopHead icon="bag" title="ดูทีละสินค้า" />
          <div className="lp-card rs-plist">
            {products.map((p) => (
              <ProductRow product={p} money={money} onOpen={() => setPage({ product: p.id })} key={p.id} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** แถวสินค้า 1 ชิ้น: รูป · ชื่อ · ป้ายกำไร/ขาดทุน · ลูกศร (ตัวเลขเดียวกับเงินทั้งร้าน) */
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

/** v127 ยอดขาย: เลือก "ตั้งแต่ – ถึง" ได้ (เริ่มได้ตั้งแต่วันร้านเปิด) เปิดมาเป็น 7 วันล่าสุด · ยอดรวมของช่วง · แตะแท่งดูวันนั้น */
function SalesBlock({ shop }) {
  const { data } = Q();
  const today = toDateInput(Date.now());
  const openMs = shopOpenedMs(data, shop);
  const open = toDateInput(openMs);
  const weekAgo = toDateInput(Math.max(openMs, Date.now() - 6 * 864e5));
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [picked, setPicked] = useState(null);
  const fMs = fromDateInput(from);
  const tMs = fromDateInput(to);
  const ok = Number.isFinite(fMs) && Number.isFinite(tMs);
  const series = useMemo(() => (ok ? salesSeries(data, shop.id, fMs, tMs) : null), [data, shop.id, fMs, tMs, ok]);
  useEffect(() => setPicked(null), [from, to]);
  const isDefault = from === weekAgo && to === today;
  const pick = picked !== null && series ? series.buckets[picked] : null;
  const openText = new Date(openMs).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
  return (
    <section className="lp-group">
      <LoopHead icon="chart" title="ยอดขาย" />
      <div className="lp-card">
        <div className="lp-range">
          <label>
            <span>ตั้งแต่ (ร้านเปิด {openText})</span>
            <input type="date" value={from} min={open} max={to || today} onChange={(e) => setFrom(e.target.value || weekAgo)} />
          </label>
          <label>
            <span>ถึง</span>
            <input type="date" value={to} min={from || open} max={today} onChange={(e) => setTo(e.target.value || today)} />
          </label>
        </div>
        {!isDefault && (
          <button type="button" className="lp-link" onClick={() => (setFrom(weekAgo), setTo(today))}>
            กลับไปดู 7 วันล่าสุด
          </button>
        )}
        {series && (
          <>
            <div className="lp-sum">
              <p>
                <span>{pick ? pick.full : "รวมช่วงนี้"}</span>
                <strong className="tabular">{baht(pick ? pick.value : series.total)}</strong>
              </p>
              {pick && (
                <p className="lp-sum-sub">
                  <span className="tabular">{fmtNum(pick.orders)} ออเดอร์ที่ส่งของแล้ว</span>
                  <button type="button" className="lp-link" onClick={() => setPicked(null)}>
                    ดูรวมทั้งช่วง
                  </button>
                </p>
              )}
            </div>
            <VBars data={series.buckets} fmt={(v) => fmtNum(v)} label="ยอดขาย (บาท)" picked={picked} onPick={setPicked} />
          </>
        )}
      </div>
    </section>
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
