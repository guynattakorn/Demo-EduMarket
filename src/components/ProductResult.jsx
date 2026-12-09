// components/ProductResult.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v110: หน้า "สรุปผลสินค้า" — ข้อเท็จจริงเป็นบล็อกแยกเรียงจากบนลงล่าง แล้วจบด้วย AI วิเคราะห์
// 1 วางแผนไว้ยังไง · 2 ลูกค้าเห็นแล้วทำอะไรต่อ · 3 ขายได้เท่าไร · 4 ได้เงินคืนหรือยัง · 5 ขายดีช่วงไหน
// 6 ใครซื้อ · 7 ลูกค้าพูดถึงยังไง · 8 เทียบกับร้านอื่น · 9 เทียบกับรอบก่อน · 10 AI วิเคราะห์
import { useMemo } from "react";
import { AiBlock, payback, roundHeadline, useRoundData } from "./LearningLoop.jsx";
import { MarketCompare, marketRows, useMarket } from "./ShopAnalysis.jsx";
import { LoopHead, LoopNote, MoneyBars, VBars, baht, signedBaht } from "./LoopUI.jsx";
import { Icon } from "./ui.jsx";
import { WEEK_FULL, dailyUnits, roundHistory, slotUnits, topOf, weekdayUnits } from "../lib/loop-data.js";
import { fmtNum, fmtUnit, hasValue } from "../lib/learning-loop.js";
import { durationText, productFacts } from "../lib/result-facts.js";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";

const NA = "ยังไม่ได้กรอก";

/** แถวข้อมูล: ชื่อ ซ้าย · ค่า ขวา */
function Facts({ rows }) {
  return (
    <dl className="rs-facts">
      {rows.map(([k, v, cls]) => (
        <div className="rs-fact" key={k}>
          <dt>{k}</dt>
          <dd className={"tabular" + (v === NA ? " is-na" : "") + (cls ? " " + cls : "")}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** ตัวเลขใหญ่ 3–4 ช่อง */
function Stats({ items }) {
  return (
    <div className={"rs-stats n" + items.length}>
      {items.map(([label, value, cls]) => (
        <div className="rs-stat" key={label}>
          <strong className={"tabular" + (cls ? " " + cls : "")}>{value}</strong>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function Stars({ n }) {
  const r = Math.round(Number(n) || 0);
  return (
    <span className="rs-stars" aria-label={`${r} ดาว`}>
      {"★★★★★".slice(0, r)}
      <i>{"★★★★★".slice(r)}</i>
    </span>
  );
}

export function ProductResult({ shop, product, readOnly = false }) {
  const { data } = Q();
  const d = useRoundData(shop, product);
  const market = useMarket(shop, product);
  const facts = useMemo(() => productFacts(data, shop, product), [data, shop, product]);
  const history = useMemo(() => roundHistory(data, product), [data, product]);
  if (!d) return null;
  const { round, m, funnel, audience, lines } = d;
  const u = m.unit;
  const isPre = round.saleMode === "preorder";
  const V = m.cost.variablePerUnit;
  const F = m.cost.fixedCost;
  const prepared = isPre ? round.preorderPlan?.bookingCap : round.readyPlan?.preparedQty;
  const pb = payback(m);
  const fill = pb ? Math.min(100, Math.round((m.soldQty / Math.max(1, pb.target)) * 100)) : 0;

  /* 3 ขายได้เท่าไร เทียบกับที่เตรียม */
  let prepLine = null;
  if (hasValue(prepared)) {
    const gap = Number(prepared) - m.orderedQty;
    prepLine = isPre
      ? gap > 0
        ? `รับจองได้อีก ${fmtUnit(gap, u)} จากที่เปิดรับ ${fmtUnit(prepared, u)}`
        : `รับจองเต็ม ${fmtUnit(prepared, u)} แล้ว`
      : gap > 0
        ? `เตรียมไว้ ${fmtUnit(prepared, u)} ยังไม่มีคนสั่งอีก ${fmtUnit(gap, u)}`
        : gap < 0
          ? `มีคนสั่งเกินที่เตรียมไว้ ${fmtUnit(-gap, u)}`
          : `ขายหมดพอดีกับที่เตรียมไว้ ${fmtUnit(prepared, u)}`;
  }

  /* 2 ลูกค้าเห็นแล้วทำอะไรต่อ */
  const steps = [
    ["eye", "เห็นสินค้า", funnel.impressions, "ครั้ง"],
    ["heart", "กดถูกใจ", funnel.wishedCount, "คน"],
    ["chat", "ทักแชท", funnel.chatCount, "คน"],
    ["bag", "สั่งซื้อ", m.orderedQty, u],
    ["check", "รับของแล้ว", m.soldQty, u],
  ];
  const sMax = Math.max(1, ...steps.map((s) => s[2] || 0));
  const per100 = funnel.impressions >= 20 ? Math.round((m.orders.orderCount / funnel.impressions) * 100) : null;

  /* 5 ขายดีช่วงไหน */
  const daily = dailyUnits(lines, 7);
  const week = weekdayUnits(lines);
  const slots = slotUnits(lines);
  const topDays = topOf(week);
  const topSlots = topOf(slots);

  /* 9 รอบก่อน */
  const maxSold = Math.max(1, ...history.map((h) => h.sold));

  /* ข้อเท็จจริงเพิ่มที่ส่งให้ AI (นอกจากตัวเลขหลักของรอบ) */
  const extra = {
    leftover: hasValue(prepared) ? Number(prepared) - m.orderedQty : null,
    timing: { bestDays: topDays.map((t) => WEEK_FULL[t.day]), bestSlots: topSlots.map((s) => `${s.label} (${s.range})`) },
    buyers: { total: audience?.totalBuyers || 0, repeat: facts.repeatBuyers },
    reviews: { count: facts.reviews.length, avg: facts.rating, latest: facts.reviews.slice(0, 5).map((r) => ({ rating: r.rating, text: r.text || "" })) },
    service: { avgHoursOrderToDelivered: facts.avgHours, paidByPromptPay: facts.paidByQr, paymentNotReceived: facts.payIssues },
    market: market ? marketRows(market).map((r) => ({ topic: r.label(market.unit), ours: r.b.ours ?? null, others: r.b.median ?? null, verdict: r.v.text })) : [],
    rounds: history.map((h) => ({ no: h.no, price: h.price, sold: h.sold, net: h.net, current: h.isLive })),
  };

  return (
    <div className="lp-groups rs-page">
      {/* 1 */}
      <section className="lp-group">
        <LoopHead icon="flag" title="ตอนตั้งร้านวางแผนไว้ยังไง" sub={isPre ? "ขายแบบพรีออเดอร์" : "ขายแบบทำไว้ก่อนแล้วขาย"} />
        <div className="lp-card">
          <Facts
            rows={[
              ["ราคาขาย", `${fmtNum(m.price)} บาท/${u}`],
              [`ต้นทุนต่อ${u}`, hasValue(V) ? baht(V) : NA],
              ["ค่าใช้จ่ายครั้งเดียว", hasValue(F) ? baht(F) : NA],
              ["จุดคุ้มทุน", hasValue(m.breakEvenQty) ? fmtUnit(m.breakEvenQty, u) : NA],
              [isPre ? "เปิดรับจองสูงสุด" : "เตรียมไว้", hasValue(prepared) ? fmtUnit(prepared, u) : NA],
              ...(isPre && round.preorderPlan?.prepDays ? [["ต้องใช้เวลาทำ", `${fmtNum(round.preorderPlan.prepDays)} วัน`]] : []),
              ["ตั้งใจขายให้", round.targetAudience || NA],
            ]}
          />
        </div>
      </section>

      {/* 2 */}
      <section className="lp-group">
        <LoopHead icon="people" title="ลูกค้าเห็นแล้วทำอะไรต่อ" sub={`เห็น ${fmtNum(funnel.impressions)} ครั้ง · สั่ง ${fmtUnit(m.orderedQty, u)}`} />
        <div className="lp-card">
          <div className="lp-funnel">
            {steps.map(([ic, label, v, suf]) => (
              <div className="lp-frow" key={label}>
                <Icon name={ic} size={19} />
                <div>
                  <p>
                    <b>{label}</b>
                    <strong className="tabular">
                      {fmtNum(v || 0)} {suf}
                    </strong>
                  </p>
                  <span className="lp-track is-thin">
                    <i style={{ width: v ? `${Math.max(2, Math.round((v / sMax) * 100))}%` : 0 }} />
                  </span>
                </div>
              </div>
            ))}
          </div>
          {per100 !== null && (
            <p className="lp-foot">
              ทุก <b>100 ครั้ง</b> ที่มีคนเห็นสินค้า ได้ออเดอร์ <b>ราว {fmtNum(per100)} ออเดอร์</b>
            </p>
          )}
        </div>
      </section>

      {/* 3 */}
      <section className="lp-group">
        <LoopHead icon="bag" title="ขายได้เท่าไร" sub={prepLine || `สั่งแล้ว ${fmtUnit(m.orderedQty, u)}`} />
        <div className="lp-card">
          <Stats
            items={[
              ["สั่งแล้ว", fmtUnit(m.orderedQty, u)],
              ["ส่งมอบแล้ว", fmtUnit(m.soldQty, u)],
              ["ค้างส่ง", fmtUnit(m.orders.pendingUnits, u), m.orders.pendingUnits > 0 ? "is-warn" : ""],
            ]}
          />
          {facts.avgHours != null && (
            <p className="lp-foot">
              ตั้งแต่ลูกค้าสั่งจนส่งมอบ ใช้เวลาเฉลี่ย <b>{durationText(facts.avgHours)}</b> (นับจาก {fmtNum(facts.deliveredTimed)} ออเดอร์)
            </p>
          )}
        </div>
      </section>

      {/* 4 */}
      <section className="lp-group">
        <LoopHead icon="money" title="ได้เงินคืนหรือยัง" sub={roundHeadline(d)} />
        <div className="lp-card">
          {hasValue(m.totalCost) ? (
            <>
              <MoneyBars income={m.revenue} cost={m.totalCost} />
              {pb && (
                <div className={"lp-be " + (pb.remain === 0 ? "is-done" : "")}>
                  <strong>{pb.remain > 0 ? `ขายอีก ${fmtUnit(pb.remain, u)} ก็คืนทุน` : "คืนทุนแล้ว"}</strong>
                  <span className="lp-track">
                    <i style={{ width: `${Math.max(fill ? 3 : 0, fill)}%` }} />
                  </span>
                  <div className="lp-be-ax tabular">
                    <span>ขายแล้ว {fmtNum(m.soldQty)}</span>
                    <span>{pb.remain > 0 ? `คืนทุนที่ ${fmtUnit(pb.target, u)}` : "คืนทุนแล้ว"}</span>
                  </div>
                </div>
              )}
              {hasValue(V) && m.price > V && (
                <LoopNote>
                  ขาย 1 {u} ได้ {baht(m.price)} หักต้นทุน {baht(V)} เหลือ {baht(m.price - V)}
                </LoopNote>
              )}
              {hasValue(V) && m.price <= V && <p className="lp-neg tabular">ต้นทุน {baht(V)} สูงกว่าหรือเท่ากับราคา ขายแต่ละ{u}ไม่ได้กำไร</p>}
            </>
          ) : (
            <div className="lp-be is-na">
              <strong>ยังไม่ได้ใส่ต้นทุน</strong>
              <p>ใส่ต้นทุนก่อน ถึงจะรู้ว่ากำไรหรือขาดทุน</p>
            </div>
          )}
        </div>
      </section>

      {/* 5 */}
      <section className="lp-group">
        <LoopHead icon="clock" title="ขายดีช่วงไหน" sub={topDays.length ? `วัน${topDays.map((t) => WEEK_FULL[t.day]).join(" และ ")} · ช่วง${topSlots.map((s) => s.label).join(" และ ")}` : "ยังไม่มีคำสั่งซื้อ"} />
        <div className="lp-card">
          <p className="lp-sub-h">7 วันล่าสุด</p>
          <VBars data={daily} label={`สั่งต่อวัน (${u})`} />
          <hr className="lp-hr" />
          <p className="lp-sub-h">วันในสัปดาห์</p>
          <VBars data={week} label={`สั่งตามวัน (${u})`} />
          <hr className="lp-hr" />
          <p className="lp-sub-h">ช่วงเวลาที่สั่ง</p>
          <VBars data={slots.map((s) => ({ ...s, label: s.label }))} label={`สั่งตามช่วงเวลา (${u})`} />
        </div>
      </section>

      {/* 6 */}
      <section className="lp-group">
        <LoopHead icon="people" title="ใครซื้อ" sub={audience ? `${fmtNum(audience.totalBuyers)} คน · ซื้อซ้ำ ${fmtNum(facts.repeatBuyers)} คน` : "ยังไม่มีผู้ซื้อ"} />
        {audience && (
          <div className="lp-card">
            <Stats
              items={[
                ["ผู้ซื้อ", `${fmtNum(audience.totalBuyers)} คน`],
                ["ซื้อซ้ำ", `${fmtNum(facts.repeatBuyers)} คน`],
              ]}
            />
            <div className="lp-buyer-list">
              {audience.grades.map((g) => (
                <p className="tabular" key={g.label}>
                  <span>{g.label === "ครู" || g.label === "ไม่ระบุชั้น" ? g.label : `ชั้น ${g.label}`}</span>
                  <b>{fmtNum(g.count)} คน</b>
                </p>
              ))}
              {/* v111: ไม่มีใครกรอกเพศ = บอกตรง ๆ ว่าไม่มีข้อมูล */}
              <p className="tabular">
                <span>เพศ</span>
                {audience.knownGender > 0 ? (
                  <b>
                    หญิง {fmtNum(audience.femaleCount)} · ชาย {fmtNum(audience.maleCount)}
                    {audience.otherCount ? ` · อื่น ๆ ${fmtNum(audience.otherCount)}` : ""}
                  </b>
                ) : (
                  <b className="lp-muted">ไม่มีข้อมูลเพศ</b>
                )}
              </p>
            </div>
            {round.targetAudience && <LoopNote>ตอนตั้งร้านตั้งใจขายให้ {round.targetAudience}</LoopNote>}
          </div>
        )}
      </section>

      {/* 7 */}
      <section className="lp-group">
        <LoopHead icon="chat" title="ลูกค้าพูดถึงยังไง" sub={facts.reviews.length ? `${fmtNum(facts.reviews.length)} รีวิว · เฉลี่ย ${facts.rating} ดาว` : "ยังไม่มีรีวิว"} />
        {facts.reviews.length > 0 && (
          <div className="lp-card">
            {facts.reviews.slice(0, 3).map((r) => (
              <article className="rs-review" key={r.id}>
                <p className="rs-review-h">
                  <Stars n={r.rating} />
                  <small>{r.date ? Pt(r.date) : ""}</small>
                </p>
                {r.text && <p>{r.text}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 8 */}
      <section className="lp-group">
        <LoopHead icon="chart" title="เทียบกับร้านอื่น" sub={market ? `สินค้า${market.group.label}` : ""} />
        <div className="lp-card">
          <MarketCompare a={market} />
        </div>
      </section>

      {/* 9 */}
      {history.length > 1 && (
        <section className="lp-group">
          <LoopHead icon="trend" title="เทียบกับรอบก่อน" sub={`${fmtNum(history.length)} รอบ`} />
          <div className="lp-card">
            <div className="lp-rounds">
              <p className="lp-rounds-h">
                <span />
                <span>ขายได้</span>
                <span>กำไร</span>
              </p>
              {history.map((h) => (
                <div className={"lp-round" + (h.isLive ? " is-live" : "")} key={h.id}>
                  <span className="lp-round-n">
                    <b>รอบ {h.no}</b>
                    <small className="tabular">{h.isLive ? `ตอนนี้ · ${fmtNum(h.price)} บาท` : h.recorded ? `ราคา ${fmtNum(h.price)} บาท` : "ไม่มีบันทึก"}</small>
                  </span>
                  <span className="lp-round-bar">
                    <span className="lp-track">
                      <i style={{ width: h.sold ? `${Math.max(4, Math.round((h.sold / maxSold) * 100))}%` : 0 }} />
                    </span>
                    <b className="tabular">{fmtUnit(h.sold, u)}</b>
                  </span>
                  <strong className={"tabular " + (h.net == null ? "lp-muted" : h.net < 0 ? "is-neg" : "is-pos")}>{h.net == null ? "–" : signedBaht(h.net)}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10 */}
      <AiBlock shop={shop} product={product} d={d} extra={extra} readOnly={readOnly} />
    </div>
  );
}
