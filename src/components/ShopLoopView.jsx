// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v107: Learning Loop หน้าเดียว (EduMarket-learning-loop-new.zip): ผลทั้งร้าน → ดูทีละสินค้า → รายละเอียดของสินค้าที่เลือก (สรุปผล & AI · การขาย · เทียบตลาด) → คอมเมนต์จากครู
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีปุ่มแก้สินค้า สร้างโปรโมชัน หรือถาม AI แทนนักเรียน (คอมเมนต์ครูมีหน้าของครูเองแล้ว)
import { useEffect, useMemo, useRef, useState } from "react";
import { RoundSalesPage, RoundSummaryPage } from "./LearningLoop.jsx";
import { MarketPage } from "./ShopAnalysis.jsx";
import { LoopHead, LoopNote, LoopRow, MoneyBars, VBars, baht, signedBaht } from "./LoopUI.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import { shopMoney, shopSalesDays } from "../lib/loop-data.js";
import { fmtNum } from "../lib/learning-loop.js";
import { commentsOf } from "../lib/coaching.js";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";

const VIEWS = [
  ["round", "สรุปผล & AI"],
  ["sales", "การขาย"],
  ["market", "เทียบตลาด"],
];

/** แถบหัวหน้า: ← ย้อนกลับ + ชื่อหน้า + เส้นเขียวมะนาว */
function PageBar({ title, onBack }) {
  return (
    <div className="lp-bar">
      <button type="button" className="lp-back" onClick={onBack}>
        <Icon name="back" size={20} /> ย้อนกลับ
      </button>
      <h1>{title}</h1>
    </div>
  );
}

/** v107: หน้าเดียวอ่านจากบนลงล่าง: ผลทั้งร้าน → ดูทีละสินค้า (การ์ดบอกผล) → รายละเอียดของสินค้าที่เลือก (3 แท็บ เนื้อหาแสดงเลย)
 *  readOnly = มุมมองครู (ไม่มีคอมเมนต์ ไม่มีปุ่มย้อนกลับ) */
export function ShopLoopView({ shop, readOnly = false, onExit = null }) {
  const { data } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [view, setView] = useState("round");
  const [page, setPage] = useState(null);
  const money = useMemo(() => shopMoney(data, shop), [data, shop]);
  // เริ่มที่สินค้าตัวแรกที่กรอกต้นทุนแล้ว (มีผลให้ดู) ถ้าไม่มีเลยค่อยใช้ตัวแรก
  const firstId = (products.find((p) => money.rows.some((r) => r.id === p.id)) || products[0])?.id || "";
  const [selectedProductId, setSelectedProductId] = useState(firstId);
  const activeProductId = products.some((p) => p.id === selectedProductId) ? selectedProductId : firstId;
  const product = products.find((p) => p.id === activeProductId) || null;
  const comments = readOnly ? [] : commentsOf(data, shop.id);
  const unread = comments.filter((c) => !c.readAt).length;
  const detailRef = useRef(null);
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

  if (page === "comments")
    return (
      <div className="lp-page">
        <PageBar title="คอมเมนต์จากครู" onBack={() => setPage(null)} />
        <CommentsPage shop={shop} onDone={() => setPage(null)} />
      </div>
    );

  const pick = (id) => {
    setSelectedProductId(id);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const resultOf = (p) => {
    const r = money.rows.find((x) => x.id === p.id);
    if (!r) return { text: "ยังไม่กรอกต้นทุน", cls: "" };
    return r.net < 0 ? { text: `ขาดทุน ${signedBaht(r.net)}`, cls: "is-neg" } : r.net > 0 ? { text: `กำไร ${signedBaht(r.net)}`, cls: "is-pos" } : { text: "เท่าทุน", cls: "" };
  };
  const latest = comments[0];

  return (
    <div className="lp-page">
      {onExit && <PageBar title="สรุปผล Learning Loop" onBack={onExit} />}
      <div className="lp-groups">
        <ShopResult shop={shop} money={money} />

        {products.length > 0 ? (
          <>
            <section className="lp-group">
              <LoopHead icon="bag" title="ดูทีละสินค้า" sub="แตะสินค้าที่อยากดูรายละเอียด" />
              <div className="lp-pick" role="radiogroup" aria-label="เลือกสินค้า">
                {products.map((p) => {
                  const on = p.id === activeProductId;
                  const r = resultOf(p);
                  return (
                    <button type="button" role="radio" aria-checked={on} className={"lp-pcard" + (on ? " is-on" : "")} onClick={() => pick(p.id)} key={p.id}>
                      {p.image ? (
                        <img src={p.image} alt="" className="lp-pcard-img" />
                      ) : (
                        <span className="lp-pcard-img is-empty" aria-hidden="true">
                          <Icon name="bag" size={20} />
                        </span>
                      )}
                      <span className="lp-pcard-t">
                        <strong className="truncate">{p.name}</strong>
                        <small className={"tabular " + r.cls}>{r.text}</small>
                      </span>
                      <span className="lp-radio" aria-hidden="true">
                        {on && <Icon name="check" size={16} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {product && (
              <section className="lp-detail" ref={detailRef}>
                <div className="lp-detail-h">
                  <small>รายละเอียดของ</small>
                  <h2 className="truncate">{product.name}</h2>
                </div>
                <div className="insights-subnav three lp-tabs" role="tablist" aria-label={`รายละเอียดของ ${product.name}`}>
                  {VIEWS.map(([key, label]) => (
                    <button type="button" role="tab" aria-selected={view === key} className={view === key ? "active" : ""} onClick={() => setView(key)} key={key}>
                      {readOnly && key === "round" ? "สรุปผล" : label}
                    </button>
                  ))}
                </div>
                {view === "round" && <RoundSummaryPage shop={shop} product={product} readOnly={readOnly} />}
                {view === "sales" && <RoundSalesPage shop={shop} product={product} />}
                {view === "market" && <MarketPage shop={shop} product={product} />}
              </section>
            )}
          </>
        ) : (
          <EmptyState icon="chart" hint="เพิ่มสินค้าในร้านก่อน แล้วสรุปผลจะขึ้นที่นี่">
            ยังไม่มีสินค้าสำหรับสรุปผล
          </EmptyState>
        )}

        {!readOnly && (
          <div className="lp-list">
            <LoopRow
              icon="chat"
              title="คอมเมนต์จากครู"
              sub={comments.length ? `${fmtNum(comments.length)} ข้อความ · ล่าสุด ${Pt(latest.date)}` : "ยังไม่มีคอมเมนต์"}
              badge={unread ? `ใหม่ ${unread}` : null}
              onClick={() => setPage("comments")}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** ผลทั้งร้าน: เงินเข้า − เงินออก = ผล ของทุกสินค้า + ยอดขายรายวันของทั้งร้าน */
function ShopResult({ shop, money }) {
  const { data } = Q();
  const days = useMemo(() => shopSalesDays(data, shop.id, null, 7), [data, shop.id]);
  const total = days.reduce((s, d) => s + d.value, 0);
  return (
    <section className="lp-group">
      <LoopHead icon="money" title="ผลทั้งร้าน" sub="ทุกสินค้ารวมกัน" />
      <div className="lp-card">
        {money.rows.length > 0 ? <MoneyBars income={money.income} cost={money.cost} /> : <p className="lp-muted lp-empty">ยังไม่มีสินค้าที่กรอกต้นทุน</p>}
        <hr className="lp-hr" />
        <p className="lp-sub-row">
          <b>ยอดขายรายวัน</b>
          {days.length > 0 && <span className="tabular">รวม {baht(total)}</span>}
        </p>
        {days.length ? <VBars data={days} fmt={(v) => fmtNum(v)} label="ยอดขายต่อวัน (บาท)" /> : <p className="lp-muted lp-empty">ยังไม่มีคำสั่งซื้อที่ส่งของแล้ว</p>}
        {money.missing.length > 0 && <LoopNote>ยังไม่นับ: {money.missing.join(", ")} (ยังไม่กรอกต้นทุน)</LoopNote>}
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
