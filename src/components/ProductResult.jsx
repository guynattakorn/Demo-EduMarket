// components/ProductResult.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v139: หน้า "สรุปผลสินค้า" = บล็อก 3 อัน (สรุปรายรับรายจ่าย · ฟีดแบ็กจากลูกค้า · ใครซื้อ) กดแล้วเปิดเรื่องนั้น + AI วิเคราะห์ใต้บล็อก
// หัวข้อที่ตัดออก (ขายได้เท่าไร ขายดีช่วงไหน รีวิว เทียบร้านอื่น เทียบรอบก่อน) ยังส่งเป็นข้อมูลให้ AI วิเคราะห์เหมือนเดิม
import { useMemo } from "react";
import { AiBlock, useRoundData } from "./LearningLoop.jsx";
import { marketRows, useMarket } from "./ShopAnalysis.jsx";
import { Pie, signedBaht } from "./LoopUI.jsx";
import { HubBlocks } from "./HubBlocks.jsx";
import { ProfitCard } from "./ProfitCard.jsx";
import { Icon } from "./ui.jsx";
import { WEEK_FULL, productMoney, roundHistory, roundWindows, slotUnits, topOf, weekdayUnits } from "../lib/loop-data.js";
import { deriveRoundMetrics, fmtNum, fmtUnit, hasValue } from "../lib/learning-loop.js";
import { productFacts } from "../lib/result-facts.js";
import { Q } from "../state/context.js";


// v139: หน้าสินค้าเป็นบล็อก 3 อัน (ตัดการ์ด "แผนตอนตั้งร้าน เทียบกับของจริง" ออก) · AI วิเคราะห์อยู่ใต้บล็อก
export const PRODUCT_SECS = { money: "สรุปรายรับรายจ่าย", feedback: "ฟีดแบ็กจากลูกค้า", buyers: "ใครซื้อ" };

export function ProductResult({ shop, product, readOnly = false, sec = null, onOpen = () => {} }) {
  const { data } = Q();
  const d = useRoundData(shop, product);
  const market = useMarket(shop, product);
  const facts = useMemo(() => productFacts(data, shop, product), [data, shop, product]);
  const history = useMemo(() => roundHistory(data, product), [data, product]);
  if (!d) return null;
  const { round, m, funnel, audience, lines } = d;
  const u = m.unit;
  const isPre = round.saleMode === "preorder";
  // v140: จำนวนที่เตรียม/รับจองมาจากแผนที่บันทึกไว้เท่านั้น (ไม่มีแผน = ไม่เดา) เทียบกับออเดอร์ของรอบล่าสุด
  const prepared = !d.saved ? null : isPre ? round.preorderPlan?.bookingCap : round.readyPlan?.preparedQty;
  const curRound = deriveRoundMetrics(data, roundWindows(data, product).at(-1), product);
  const money = productMoney(data, product);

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
    leftover: hasValue(prepared) ? Number(prepared) - curRound.orderedQty : null,
    // กำไรชุดเดียวกับที่นักเรียนเห็นในหน้าสรุปผล (คิดทีละรอบ ต้นทุน × ชิ้นที่ขายจริง)
    financial: { revenue: money.income, totalCost: money.cost, netProfit: money.net, profitMarginPct: money.net !== null && money.income > 0 ? Math.round((money.net / money.income) * 100) : null, costIsActual: money.costIsActual },
    timing: { bestDays: topDays.map((t) => WEEK_FULL[t.day]), bestSlots: topSlots.map((x) => `${x.label} (${x.range})`) },
    buyers: { total: audience?.totalBuyers || 0, repeat: facts.repeatBuyers },
    reviews: { count: facts.reviews.length, avg: facts.rating, latest: facts.reviews.slice(0, 5).map((r) => ({ rating: r.rating, text: r.text || "" })) },
    service: { avgHoursOrderToDelivered: facts.avgHours, paidByPromptPay: facts.paidByQr, paymentNotReceived: facts.payIssues },
    market: market ? marketRows(market).map((r) => ({ topic: r.label(market.unit), ours: r.b.ours ?? null, others: r.b.median ?? null, verdict: r.v.text })) : [],
    rounds: history.map((h) => ({ no: h.no, price: h.price, sold: h.sold, net: h.net, current: h.isLive })),
  };


  const feedbackCard = (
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
  );
  const buyersCard = (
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
  );

  if (sec)
    return (
      <div className="lp-groups rs-page">
        {sec === "money" && <ProfitCard rows={money.cost === null ? [] : [money]} />}
        {sec === "feedback" && feedbackCard}
        {sec === "buyers" && buyersCard}
      </div>
    );

  const blocks = [
    { key: "money", label: PRODUCT_SECS.money, value: money.cost === null ? "ยังไม่ใส่ต้นทุน" : signedBaht(money.net), art: "coin", tint: "t-amb" },
    { key: "feedback", label: PRODUCT_SECS.feedback, value: `สั่ง ${fmtUnit(m.orderedQty || 0, u)}`, art: "eye", tint: "t-sky" },
    { key: "buyers", label: PRODUCT_SECS.buyers, value: `${fmtNum(audience?.totalBuyers || 0)} คน`, art: "people", tint: "t-tan", wide: true },
  ];

  return (
    <div className="lp-groups rs-page">
      <HubBlocks items={blocks} onOpen={onOpen} stack />
      <AiBlock shop={shop} product={product} d={d} extra={extra} readOnly={readOnly} />
    </div>
  );
}

