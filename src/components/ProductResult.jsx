// components/ProductResult.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v127: หน้า "สรุปผลสินค้า" เหลือ 5 หัวข้อ
// 1 สรุปรายรับรายจ่าย · 2 แผนตอนตั้งร้าน เทียบกับของจริง · 3 ฟีดแบ็กจากลูกค้า · 4 ใครซื้อ (pie) · 5 AI วิเคราะห์
// หัวข้อที่ตัดออก (ขายได้เท่าไร ขายดีช่วงไหน รีวิว เทียบร้านอื่น เทียบรอบก่อน) ยังส่งเป็นข้อมูลให้ AI วิเคราะห์เหมือนเดิม
import { useMemo } from "react";
import { AiBlock, useRoundData } from "./LearningLoop.jsx";
import { marketRows, useMarket } from "./ShopAnalysis.jsx";
import { LoopHead, MoneyBars, Pie, baht } from "./LoopUI.jsx";
import { Icon } from "./ui.jsx";
import { WEEK_FULL, roundHistory, slotUnits, topOf, weekdayUnits } from "../lib/loop-data.js";
import { fmtNum, fmtUnit, hasValue } from "../lib/learning-loop.js";
import { productFacts } from "../lib/result-facts.js";
import { Q } from "../state/context.js";

const NA = "ยังไม่ได้กรอก";
const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** สรุปเทียบแผนกับของจริง: good = ตรง/ดีกว่าแผน (เขียว) · bad = แย่กว่าแผน (แดง) · info = ต่างแต่ไม่ได้บอกว่าดีหรือแย่ (เทา) */
function verdict(plan, real, { lowerIsBetter = false, neutral = false, fmt }) {
  if (!hasValue(plan) || !hasValue(real)) return null;
  const diff = r2(Number(real) - Number(plan));
  if (diff === 0) return { tone: "good", text: "ตรงตามแผน" };
  const text = `${diff < 0 ? "น้อยกว่า" : "มากกว่า"}แผน ${fmt(Math.abs(diff))}`;
  if (neutral) return { tone: "info", text };
  const better = lowerIsBetter ? diff < 0 : diff > 0;
  return { tone: better ? "good" : "bad", text };
}

/** แถว "แผน › จริง" 1 หัวข้อ */
function PlanRow({ title, plan, real, realLabel = "จริง", v }) {
  const icon = v ? (v.tone === "good" ? "check" : v.tone === "bad" ? "alert" : "info") : null;
  return (
    <div className="rs-pvr">
      <h3>{title}</h3>
      <div className={"rs-pvr-g" + (v ? "" : " no-v")}>
        <div className="rs-pvr-c is-plan">
          <small>แผน</small>
          <strong className="tabular">{plan ?? NA}</strong>
        </div>
        <Icon name="chevronRight" size={18} />
        <div className={"rs-pvr-c" + (real == null ? " is-na" : v?.tone === "bad" ? " is-bad" : "")}>
          <small>{realLabel}</small>
          <strong className="tabular">{real ?? NA}</strong>
        </div>
        {v && (
          <div className={"rs-pvr-v is-" + v.tone}>
            <Icon name={icon} size={18} />
            <span>
              <small>สรุป</small>
              <b>{v.text}</b>
            </span>
          </div>
        )}
      </div>
    </div>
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
  const target = isPre ? round.preorderPlan?.bookingCap : round.readyPlan?.expectedDemand;
  const act = round.actuals || {};

  /* 2 แผน เทียบกับของจริง */
  const unitBaht = (v) => `${fmtNum(r2(v))} บาท`;
  const unitQty = (v) => fmtUnit(v, u);
  const avgPrice = m.soldQty > 0 ? r2(m.revenue / m.soldQty) : null;
  const planCost = hasValue(V) && hasValue(F) && hasValue(prepared) ? r2(Number(F) + Number(V) * Number(prepared)) : null;
  const realUnitCost = hasValue(act.actualTotalCost) && (hasValue(act.producedQty) || hasValue(prepared)) ? r2(Number(act.actualTotalCost) / Math.max(1, Number(hasValue(act.producedQty) ? act.producedQty : prepared))) : null;
  const realMade = hasValue(act.producedQty) ? Number(act.producedQty) : isPre ? null : hasValue(prepared) ? Number(prepared) : null;
  const realBooked = isPre ? m.orderedQty : null;
  const planRows = [
    { title: "ราคาขาย", plan: unitBaht(m.price), real: avgPrice != null ? unitBaht(avgPrice) : null, realLabel: "จริง (เฉลี่ย)", v: verdict(m.price, avgPrice, { neutral: true, fmt: unitBaht }) },
    { title: `ต้นทุนต่อ${u}`, plan: hasValue(V) ? unitBaht(V) : null, real: realUnitCost != null ? unitBaht(realUnitCost) : null, v: verdict(V, realUnitCost, { lowerIsBetter: true, fmt: unitBaht }) },
    { title: "ต้นทุนรวม", plan: planCost != null ? unitBaht(planCost) : null, real: hasValue(m.totalCost) ? unitBaht(m.totalCost) : null, realLabel: m.costIsActual ? "จริง" : "จริง (ประมาณ)", v: verdict(planCost, m.totalCost, { lowerIsBetter: true, fmt: unitBaht }) },
    isPre
      ? { title: "เปิดรับจอง", plan: hasValue(prepared) ? unitQty(prepared) : null, real: unitQty(realBooked), realLabel: "จองจริง", v: verdict(prepared, realBooked, { fmt: unitQty }) }
      : { title: "เตรียมของ", plan: hasValue(prepared) ? unitQty(prepared) : null, real: realMade != null ? unitQty(realMade) : null, v: verdict(prepared, realMade, { neutral: true, fmt: unitQty }) },
    { title: "ขายได้ (เทียบเป้า)", plan: hasValue(target) ? unitQty(target) : null, real: unitQty(m.soldQty), v: verdict(target, m.soldQty, { fmt: unitQty }) },
  ];

  /* 3 ฟีดแบ็กจากลูกค้า */
  const steps = [
    ["eye", "เห็นสินค้า", funnel.impressions, "ครั้ง"],
    ["heart", "กดถูกใจ", funnel.wishedCount, "คน"],
    ["chat", "ทักแชท", funnel.chatCount, "คน"],
    ["bag", "สั่งซื้อ", m.orderedQty, u],
    ["check", "รับของแล้ว", m.soldQty, u],
  ];
  const sMax = Math.max(1, ...steps.map((x) => x[2] || 0));

  /* 4 ใครซื้อ (สีตามลำดับคงที่ ไม่สลับตามอันดับ) */
  const GRADE_COLORS = ["#e5604d", "#3a6fd8", "#e0a033", "#1f9e8a", "#8a5cd6", "#d8558f", "#7a8597", "#a3a9b3"];
  const genderItems = audience
    ? [
        { label: "หญิง", value: audience.femaleCount, color: "#3a6fd8" },
        { label: "ชาย", value: audience.maleCount, color: "#e0a033" },
        ...(audience.otherCount ? [{ label: "อื่น ๆ", value: audience.otherCount, color: "#8a5cd6" }] : []),
      ]
    : [];
  const gradeOrder = ["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6", "ครู", "ไม่ระบุชั้น"];
  const gradeItems = audience
    ? [...audience.grades]
        .sort((a, b) => gradeOrder.indexOf(a.label) - gradeOrder.indexOf(b.label))
        .map((g) => ({ label: g.label === "ครู" || g.label === "ไม่ระบุชั้น" ? g.label : `ชั้น ${g.label}`, value: g.count, color: GRADE_COLORS[Math.max(0, gradeOrder.indexOf(g.label))] }))
    : [];

  /* ข้อมูลที่ไม่ได้แสดงแล้ว แต่ยังส่งให้ AI วิเคราะห์ */
  const week = weekdayUnits(lines);
  const slots = slotUnits(lines);
  const topDays = topOf(week);
  const topSlots = topOf(slots);
  const extra = {
    leftover: hasValue(prepared) ? Number(prepared) - m.orderedQty : null,
    timing: { bestDays: topDays.map((t) => WEEK_FULL[t.day]), bestSlots: topSlots.map((x) => `${x.label} (${x.range})`) },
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
        <LoopHead icon="money" title="สรุปรายรับรายจ่าย" />
        <div className="lp-card">
          {hasValue(m.totalCost) ? (
            <MoneyBars income={m.revenue} cost={m.totalCost} />
          ) : (
            <div className="lp-be is-na">
              <strong>ยังไม่ได้ใส่ต้นทุน</strong>
              <p>ใส่ต้นทุนก่อน ถึงจะรู้ว่ากำไรหรือขาดทุน</p>
            </div>
          )}
        </div>
      </section>

      {/* 2 */}
      <section className="lp-group">
        <LoopHead icon="flag" title="แผนตอนตั้งร้าน เทียบกับของจริง" />
        <div className="lp-card rs-pvrs">
          {planRows.map((r) => (
            <PlanRow {...r} key={r.title} />
          ))}
        </div>
      </section>

      {/* 3 */}
      <section className="lp-group">
        <LoopHead icon="people" title="ฟีดแบ็กจากลูกค้า" />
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
        </div>
      </section>

      {/* 4 */}
      <section className="lp-group">
        <LoopHead icon="people" title="ใครซื้อ" />
        <div className="lp-card">
          {audience ? (
            <>
              <p className="lp-sub-h">เพศ</p>
              {audience.knownGender > 0 ? <Pie items={genderItems} /> : <p className="lp-muted">ไม่มีข้อมูลเพศ</p>}
              <hr className="lp-hr" />
              <p className="lp-sub-h">ชั้นเรียน</p>
              <Pie items={gradeItems} />
            </>
          ) : (
            <p className="lp-muted lp-empty">ยังไม่มีผู้ซื้อ</p>
          )}
        </div>
      </section>

      {/* 5 */}
      <AiBlock shop={shop} product={product} d={d} extra={extra} readOnly={readOnly} />
    </div>
  );
}
