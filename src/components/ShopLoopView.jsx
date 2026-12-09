// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v100: Learning Loop แบบใหม่ — หน้าหลักเป็นแถวกลุ่มไม่กี่แถว กดแล้วเปิดเป็นอีกหน้า (มีปุ่มย้อนกลับ)
//   ภาพรวมทั้งร้าน · [เลือกสินค้า + สรุปผล & AI / เทียบตลาด] · สรุปรอบนี้ · ข้อมูลการขายรอบนี้ · ผลเทียบตลาด · คอมเมนต์จากครู
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีปุ่มแก้สินค้า สร้างโปรโมชัน หรือถาม AI แทนนักเรียน (คอมเมนต์ครูมีหน้าของครูเองแล้ว)
import { useEffect, useMemo, useState } from "react";
import { RoundSalesPage, RoundSummaryPage, roundHeadline, useRoundData } from "./LearningLoop.jsx";
import { MarketPage, useMarket } from "./ShopAnalysis.jsx";
import { LoopHead, LoopNote, LoopRow, MoneyBars, VBars, baht, signedBaht } from "./LoopUI.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import { shopMoney, shopSalesDays } from "../lib/loop-data.js";
import { fmtNum } from "../lib/learning-loop.js";
import { commentsOf } from "../lib/coaching.js";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";

const VIEWS = [
  ["rounds", "สรุปผล & AI"],
  ["analysis", "เทียบตลาด"],
];
const TITLES = { overview: "ภาพรวมทั้งร้าน", round: "สรุปรอบนี้", sales: "ข้อมูลการขายรอบนี้", market: "ผลเทียบตลาด", comments: "คอมเมนต์จากครู" };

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

export function ShopLoopView({ shop, readOnly = false, onExit = null }) {
  const { data } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [view, setView] = useState("rounds");
  const [page, setPage] = useState(null);
  const [selectedProductId, setSelectedProductId] = useState(() => products[0]?.id || "");
  const activeProductId = products.some((p) => p.id === selectedProductId) ? selectedProductId : products[0]?.id || "";
  const product = products.find((p) => p.id === activeProductId) || null;
  const round = useRoundData(shop, product);
  const market = useMarket(shop, view === "analysis" || page === "market" ? product : null);
  const comments = readOnly ? [] : commentsOf(data, shop.id);
  const unread = comments.filter((c) => !c.readAt).length;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  if (readOnly && !products.length) return <EmptyState icon="chart">ร้านนี้ยังไม่มีสินค้า</EmptyState>;

  const back = () => setPage(null);
  if (page)
    return (
      <div className="lp-page">
        <PageBar title={TITLES[page]} onBack={back} />
        {page === "overview" && <ShopOverview shop={shop} products={products} />}
        {page === "round" && product && <RoundSummaryPage shop={shop} product={product} readOnly={readOnly} />}
        {page === "sales" && product && <RoundSalesPage shop={shop} product={product} />}
        {page === "market" && product && <MarketPage shop={shop} product={product} />}
        {page === "comments" && <CommentsPage shop={shop} />}
      </div>
    );

  const latest = comments[0];
  return (
    <div className="lp-page">
      {onExit && <PageBar title="สรุปผล Learning Loop" onBack={onExit} />}
      <div className="lp-groups is-home">
        <div className="lp-list">
          <LoopRow icon="money" title="ภาพรวมทั้งร้าน" sub="ยอดขาย · รายรับ รายจ่าย ทุกสินค้า" onClick={() => setPage("overview")} />
        </div>

        {products.length > 0 ? (
          <>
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
                        <button key={p.id} type="button" role="tab" aria-selected={isActive} className={"ll2-prod-pill" + (isActive ? " active" : "")} onClick={() => setSelectedProductId(p.id)}>
                          {p.image ? (
                            <img src={p.image} alt="" className="ll2-prod-thumb" />
                          ) : (
                            <span className="ll2-prod-dot" aria-hidden="true">
                              <Icon name="bag" size={14} />
                            </span>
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
                    {readOnly && key === "rounds" ? "สรุปผล" : label}
                  </button>
                ))}
              </div>
            </div>

            {view === "rounds" ? (
              <div className="lp-list">
                <LoopRow icon="bag" title="สรุปรอบนี้" sub={roundHeadline(round)} onClick={() => setPage("round")} />
                <LoopRow icon="chart" title="ข้อมูลการขายรอบนี้" sub="กำไร ขาดทุน · ยอดรายวัน · แต่ละรอบ · วันขายดี" onClick={() => setPage("sales")} />
              </div>
            ) : (
              <div className="lp-list">
                <LoopRow icon="chart" title="ผลเทียบตลาด" sub={market?.headline?.title} onClick={() => setPage("market")} />
              </div>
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

/** กลุ่ม "ภาพรวมทั้งร้าน": ยอดขายของร้าน + รายรับ รายจ่าย ของร้าน */
function ShopOverview({ shop, products }) {
  const { data } = Q();
  const [pid, setPid] = useState("");
  const days = useMemo(() => shopSalesDays(data, shop.id, pid || null, 7), [data, shop.id, pid]);
  const allDays = useMemo(() => shopSalesDays(data, shop.id, null, 7), [data, shop.id]);
  const money = useMemo(() => shopMoney(data, shop), [data, shop]);
  const total = days.reduce((s, d) => s + d.value, 0);
  const allTotal = allDays.reduce((s, d) => s + d.value, 0);
  const top = days.reduce((a, d) => (!a || d.value > a.value ? d : a), null);
  const maxRow = Math.max(1, ...money.rows.map((r) => Math.max(r.income, r.cost)));
  const w = (v) => `${Math.min(100, Math.max(v > 0 ? 3 : 0, Math.round((v / maxRow) * 100)))}%`;

  return (
    <div className="lp-groups">
      <section className="lp-group">
        <LoopHead icon="chart" title="ยอดขายของร้าน" sub={allDays.length ? `${baht(allTotal)} · ${fmtNum(allDays.length)} วันล่าสุดที่ขายได้` : "ยังไม่มีวันที่ขายได้"} />
        <div className="lp-card">
          {products.length > 1 && (
            <div className="lp-pills" role="tablist" aria-label="เลือกสินค้า">
              {[{ id: "", name: "ทุกสินค้า" }, ...products].map((p) => (
                <button type="button" role="tab" aria-selected={pid === p.id} className={"lp-pillbtn" + (pid === p.id ? " is-on" : "")} onClick={() => setPid(p.id)} key={p.id || "all"}>
                  {p.name}
                </button>
              ))}
            </div>
          )}
          {days.length ? (
            <>
              <p className="lp-big tabular">
                {baht(total)} <small>รวม {fmtNum(days.length)} วัน</small>
              </p>
              <VBars data={days} fmt={(v) => fmtNum(v)} label="ยอดขายต่อวัน (บาท)" />
              {top && (
                <p className="lp-foot">
                  ขายได้มากที่สุดวันที่ <b>{top.label}</b> ({baht(top.value)})
                </p>
              )}
            </>
          ) : (
            <p className="lp-muted lp-empty">ยังไม่มีคำสั่งซื้อที่ส่งของแล้ว{pid ? "ของสินค้านี้" : ""}</p>
          )}
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="money" title="รายรับ รายจ่าย ของร้าน" sub={money.rows.length ? `รับ ${baht(money.income)} · จ่าย ${baht(money.cost)} · ${signedBaht(money.net)}` : "ยังไม่มีสินค้าที่กรอกต้นทุน"} />
        <div className="lp-card">
          <LoopNote>นับรอบขายนี้ของทุกสินค้า</LoopNote>
          {money.rows.length > 0 && <MoneyBars income={money.income} cost={money.cost} />}
          {money.rows.length > 0 && (
            <div className="lp-byprod">
              <p className="lp-byprod-h">
                <b>แยกตามสินค้า</b>
                <span>
                  <i className="is-in" /> รับ <i className="is-out" /> จ่าย
                </span>
              </p>
              {money.rows.map((r) => (
                <div className="lp-prow" key={r.id}>
                  <p>
                    <b className="truncate">{r.name}</b>
                    <strong className={"tabular " + (r.net < 0 ? "is-neg" : r.net > 0 ? "is-pos" : "")}>
                      {r.net < 0 ? "ขาดทุน" : r.net > 0 ? "กำไร" : "เท่าทุน"} {signedBaht(r.net)}
                    </strong>
                  </p>
                  <div className="lp-prow-bar">
                    <span className="lp-track">
                      <i className="is-in" style={{ width: w(r.income) }} />
                    </span>
                    <b className="tabular">{baht(r.income)}</b>
                  </div>
                  <div className="lp-prow-bar">
                    <span className="lp-track">
                      <i className="is-out" style={{ width: w(r.cost) }} />
                    </span>
                    <b className="tabular">{baht(r.cost)}</b>
                  </div>
                </div>
              ))}
            </div>
          )}
          {money.missing.length > 0 && <LoopNote>ยังไม่นับ: {money.missing.join(", ")} (ยังไม่กรอกต้นทุน)</LoopNote>}
        </div>
      </section>
    </div>
  );
}

/** กลุ่ม "คอมเมนต์จากครู": ข้อความทั้งหมดพร้อมวันที่ (ไม่มีคะแนน) */
function CommentsPage({ shop }) {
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
