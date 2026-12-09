// components/LearningLoop.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v100: Learning Loop แบบหน้าแยกกลุ่ม (สรุปรอบนี้ · ข้อมูลการขายรอบนี้) ตามภาพใน EduMarket-learning-loop-latest.zip
import { useEffect, useMemo, useRef, useState } from "react";
import { Q } from "../state/context.js";
import { Art } from "./Art.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import {
  MISSING_LABEL,
  buildDefaultRoundFromProduct,
  deriveRoundMetrics,
  fmtBaht,
  fmtNum,
  fmtUnit,
  hasValue,
  saleModeLabel,
} from "../lib/learning-loop.js";
import { WEEK_FULL, dailyUnits, liveRoundOf, roundHistory, roundLines, slotUnits, topOf, weekdayUnits } from "../lib/loop-data.js";
import { LoopHead, LoopNote, MoneyBars, VBars, baht, signedBaht } from "./LoopUI.jsx";

function getDynamicQuickQuestions(tag) {
  if (tag === "สต็อกใกล้หมด") {
    return [
      "ควรเติมสต็อกเพิ่มกี่ชิ้นดี?",
      "ขยับราคาขึ้นอีก ฿5 จะคุ้มกว่าไหม?",
      "สรุปแผนจัดการสต็อก 3 ข้อ",
    ];
  }
  if (tag === "เร่งจุดคุ้มทุน") {
    return [
      "ทำยังไงให้ขายผ่านจุดคุ้มทุนไวขึ้น?",
      "ควรจัดโปรลดราคาหรือแถมดีกว่า?",
      "ต้นทุนจุดไหนที่ควรลดก่อน?",
    ];
  }
  if (tag === "ดันยอดสั่งซื้อ") {
    return [
      "คนดูเยอะแต่ยังไม่สั่ง ควรลดราคาหรือเปลี่ยนรูปดี?",
      "ควรตั้งราคาเท่าไหร่ให้เพื่อนตัดสินใจง่ายขึ้น?",
      "ช่วยเขียนคำอธิบายสินค้าให้น่าซื้อขึ้น",
    ];
  }
  return [
    "กลุ่มผู้ซื้อตอนนี้เป็นใคร ควรโปรโมตกลุ่มไหนเพิ่ม?",
    "ถ้าปรับราคาหรือเพิ่มโปร กำไรจะเปลี่ยนยังไง?",
    "สรุปแนวทางพัฒนา 3 ข้อจากยอดขายจริง",
  ];
}

function diagnoseProductAction(m, product) {
  const unit = m.unit || "ชิ้น";
  const stock = product?.noCap ? Infinity : Number(product?.stock ?? 0);
  const isPreorder = Number(product?.leadDays || 0) > 0;

  if (!isPreorder && stock <= 2 && m.orderedQty > 0) {
    return {
      tone: "warn",
      art: "box",
      tint: "t-amb",
      tag: "สต็อกใกล้หมด",
      title: stock === 0 ? "สินค้าหมดสต็อกแล้ว ระวังเสียโอกาสขาย" : `เหลือสต็อกแค่ ${fmtUnit(stock, unit)}`,
      hint: "ลองเติมสต็อกเพิ่ม หรือขยับราคาขึ้นเล็กน้อยเพื่อเพิ่มกำไรต่อชิ้น",
    };
  }
  if (hasValue(m.breakEvenQty) && m.soldQty < m.breakEvenQty) {
    const remain = Math.max(1, m.breakEvenQty - m.soldQty);
    return {
      tone: "warn",
      art: "coin",
      tint: "t-amb",
      tag: "เร่งจุดคุ้มทุน",
      title: `อีก ${fmtUnit(remain, unit)} จะผ่านจุดคุ้มทุน`,
      hint: "ลองจัดโปรโมชันส่วนลด หรือปรับราคาให้เพื่อนตัดสินใจสั่งง่ายขึ้น",
    };
  }
  if (hasValue(m.funnel.impressions) && m.funnel.impressions >= 15 && m.orderedQty <= 2) {
    return {
      tone: "info",
      art: "lens",
      tint: "t-sky",
      tag: "ดันยอดสั่งซื้อ",
      title: `มีคนเห็น ${fmtNum(m.funnel.impressions)} ครั้ง แต่สั่งแค่ ${fmtUnit(m.orderedQty, unit)}`,
      hint: "ลูกค้าเห็นสินค้าแล้วแต่ยังไม่กดสั่ง ลองปรับราคาหรือเพิ่มโปรโมชันดึงดูด",
    };
  }
  if (hasValue(m.breakEvenQty) && m.soldQty >= m.breakEvenQty) {
    return {
      tone: "good",
      art: "flag",
      tint: "t-lime",
      tag: "ต่อยอดกำไร",
      title: `ผ่านจุดคุ้มทุนแล้ว (+${fmtUnit(m.soldQty - m.breakEvenQty, unit)})`,
      hint: "ลองปรับราคาหรือเติมสต็อกเพิ่ม แล้วติดตามผลเทียบก่อน-หลังได้เลย",
    };
  }
  return {
    tone: "info",
    art: "bulb",
    tint: "t-sky",
    tag: "เริ่มทดลอง",
    title: "ลองปรับราคา สต็อก หรือโปรโมชัน แล้วดูผลจริง",
    hint: "ทุกครั้งที่แก้ราคาหรือสต็อก ระบบจะเทียบยอดก่อน-หลังให้อัตโนมัติ",
  };
}

/** คำนวณ Funnel จากข้อมูลจริง 100% (views + wishedBy/chat + orders) */
function computeRealFunnel(state, shopId, product, orderedQty) {
  const impressions = Number(product?.views || 0);
  const wishedCount = Array.isArray(product?.wishedBy) ? product.wishedBy.length : 0;
  const chatBuyers = new Set();
  for (const msg of state?.messages || []) {
    if (msg.shopId === shopId && msg.from && msg.from !== product?.ownerId) {
      chatBuyers.add(msg.from);
    }
  }
  const inquiries = wishedCount + chatBuyers.size;
  const inquiriesPctNum = impressions > 0 ? Math.min(100, Math.round((inquiries / impressions) * 1000) / 10) : null;
  const convFromInqNum =
    inquiries > 0
      ? Math.min(100, Math.round((orderedQty / inquiries) * 1000) / 10)
      : impressions > 0
        ? Math.min(100, Math.round((orderedQty / impressions) * 1000) / 10)
        : null;
  return {
    impressions,
    wishedCount,
    chatCount: chatBuyers.size,
    inquiries,
    inquiriesPctNum,
    convFromInqNum,
    convFromInq: convFromInqNum !== null ? `${convFromInqNum}%` : MISSING_LABEL,
  };
}

/** คำนวณข้อมูลผู้ซื้อจริง 100% จาก orders + users + classes (เพศ ช/ญ และระดับชั้น ม.1-ม.6) */
function computeRealBuyerDemographics(state, shopId, productId) {
  const userMap = new Map((state?.users || []).map((u) => [u.id, u]));
  const classMap = new Map((state?.classes || []).map((c) => [c.id, c.name || ""]));
  const seenBuyers = new Set();
  const genderCounts = { F: 0, M: 0, O: 0, U: 0 };
  const gradeCounts = new Map();

  for (const o of state?.orders || []) {
    if (o.status === "cancelled") continue;
    if (shopId && o.shopId && o.shopId !== shopId) continue;
    if (!(o.items || []).some((it) => it.productId === productId)) continue;
    if (!o.buyer || seenBuyers.has(o.buyer)) continue;
    seenBuyers.add(o.buyer);

    const u = userMap.get(o.buyer);
    const g = u?.gender === "F" ? "F" : u?.gender === "M" ? "M" : u?.gender === "O" ? "O" : "U";
    genderCounts[g] += 1;

    let gradeLabel = "ไม่ระบุชั้น";
    if (u?.role === "teacher") {
      gradeLabel = "ครู";
    } else if (u?.grade) {
      gradeLabel = u.grade;
    } else if (u?.classId) {
      const cname = classMap.get(u.classId) || "";
      const hit = cname.match(/ม\.[1-6]/);
      if (hit) gradeLabel = hit[0];
    }
    gradeCounts.set(gradeLabel, (gradeCounts.get(gradeLabel) || 0) + 1);
  }

  const totalBuyers = seenBuyers.size;
  if (totalBuyers === 0) return null;

  const knownGender = genderCounts.F + genderCounts.M + genderCounts.O;
  const femalePct = knownGender > 0 ? Math.round((genderCounts.F / knownGender) * 100) : 0;
  const malePct = knownGender > 0 ? Math.round((genderCounts.M / knownGender) * 100) : 0;
  const otherPct = knownGender > 0 ? Math.max(0, 100 - femalePct - malePct) : 0;

  const gradeOrder = ["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6", "ครู", "ไม่ระบุชั้น"];
  const grades = [...gradeCounts.entries()]
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / totalBuyers) * 100),
    }))
    .sort((a, b) => b.count - a.count || gradeOrder.indexOf(a.label) - gradeOrder.indexOf(b.label));

  return {
    totalBuyers,
    knownGender,
    femaleCount: genderCounts.F,
    maleCount: genderCounts.M,
    otherCount: genderCounts.O,
    unknownGenderCount: genderCounts.U,
    femalePct,
    malePct,
    otherPct,
    grades,
  };
}

/** สัญลักษณ์ Gemini (4-point curved star) */
function GeminiMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="em-gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="100%" stopColor="#9B72CB" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.75 7.4 16.6 11.25 22 12C16.6 12.75 12.75 16.6 12 22C11.25 16.6 7.4 12.75 2 12C7.4 11.25 11.25 7.4 12 2Z"
        fill="url(#em-gemini-grad)"
      />
    </svg>
  );
}

/** v85: ป้าย "✦ วิเคราะห์โดย Gemini" ติดเฉพาะผลที่มาจาก Gemini API จริง (source === "gemini")
 *  ผลจากสูตรคำนวณ/fallback ได้ป้ายวิเคราะห์อัตโนมัติธรรมดา */
export function AiSourceBadge({ source, small = false }) {
  return source === "gemini" ? (
    <span className={"gm-badge" + (small ? " is-small" : "")}>
      <GeminiMark size={small ? 11 : 13} /> วิเคราะห์โดย Gemini
    </span>
  ) : (
    <span className={"ai-plain-badge" + (small ? " is-small" : "")}>วิเคราะห์อัตโนมัติ</span>
  );
}


/* =====================================================================
   v100: Learning Loop แบบใหม่ — หน้ากลุ่ม "สรุปรอบนี้" และ "ข้อมูลการขายรอบนี้"
   ===================================================================== */

/** ข้อมูลรอบนี้ของสินค้า 1 ชิ้น (ใช้ทั้งแถวในหน้าหลักและหน้ากลุ่ม) */
export function useRoundData(shop, product) {
  const { data } = Q();
  return useMemo(() => {
    if (!product) return null;
    const live = liveRoundOf(data, product);
    const round = live.round;
    const m = deriveRoundMetrics(data, round, product);
    const funnel = computeRealFunnel(data, shop.id, product, m.orderedQty);
    const audience = computeRealBuyerDemographics(data, shop.id, product.id);
    const pb = payback(m);
    // ใช้จุดคืนทุนเดียวกับหัวข้อ "รอบนี้เป็นยังไง" ไม่ให้สองที่พูดไม่ตรงกัน
    const diagnosis = diagnoseProductAction({ ...m, funnel, breakEvenQty: pb ? pb.target : m.breakEvenQty }, product);
    const lines = roundLines(data, round);
    return { round, saved: live.saved, m, funnel, audience, diagnosis, lines };
  }, [data, shop.id, product]);
}

/** จุดคืนทุนของรอบนี้จากเงินจริง: ยังขาดทุนอยู่ X บาท = ต้องขายอีก ceil(X ÷ ราคา) ชิ้น
 *  (ไม่มีต้นทุนรวม ใช้จุดคุ้มทุนจากแผนแทน) */
export function payback(m) {
  if (hasValue(m.netProfit) && m.price > 0) {
    const remain = m.netProfit < 0 ? Math.ceil(-m.netProfit / m.price) : 0;
    return { remain, target: m.soldQty + remain };
  }
  if (hasValue(m.breakEvenQty)) return { remain: Math.max(0, m.breakEvenQty - m.soldQty), target: m.breakEvenQty };
  return null;
}

/** ประโยคสรุปรอบนี้ 1 บรรทัด เช่น "ขายอีก 7 แพ็ก ก็คืนทุน" */
export function roundHeadline(d) {
  if (!d) return "";
  const { m } = d;
  if (!m.orderedQty && !m.soldQty) return "ยังไม่มีคนสั่ง";
  const pb = payback(m);
  if (!pb) return `ขายแล้ว ${fmtUnit(m.soldQty, m.unit)} · ยังไม่ได้ใส่ต้นทุน`;
  if (pb.remain > 0) return `ขายอีก ${fmtUnit(pb.remain, m.unit)} ก็คืนทุน`;
  return hasValue(m.netProfit) && m.netProfit > 0 ? `คืนทุนแล้ว กำไร ${signedBaht(m.netProfit)}` : "คืนทุนแล้ว";
}

/** ผลเงินรอบนี้ 1 บรรทัด */
export function moneyHeadline(m) {
  if (!hasValue(m.totalCost)) return { title: "รอบนี้ยังไม่ได้ใส่ต้นทุน", sub: `เงินเข้า ${baht(m.revenue)}` };
  const net = Math.round((m.revenue - m.totalCost) * 100) / 100;
  return {
    title: net < 0 ? "รอบนี้ขาดทุน" : net > 0 ? "รอบนี้ได้กำไร" : "รอบนี้เท่าทุน",
    sub: `เงินเข้า ${baht(m.revenue)} · เงินออก ${baht(m.totalCost)} · ${signedBaht(net)}`,
    net,
  };
}

/** หน้า "สรุปรอบนี้": รอบนี้เป็นยังไง · ทำอะไรต่อดี · ลูกค้า · สรุปผลโดย AI */
export function RoundSummaryPage({ shop, product, readOnly = false }) {
  const { data, dispatch, toast, setModal } = Q();
  const d = useRoundData(shop, product);
  const [aiBusy, setAiBusy] = useState(false);
  const [localAi, setLocalAi] = useState(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [openAi, setOpenAi] = useState(null);
  const [showBuyers, setShowBuyers] = useState(false);
  const chatEndRef = useRef(null);
  useEffect(() => {
    if (chatHistory.length > 0) chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [chatHistory.length, chatBusy]);
  if (!d) return null;
  const { round, m, funnel, audience, diagnosis } = d;
  const experiments = (data.experiments || []).filter((e) => e.productId === product.id);

  const payload = () => ({
    roundId: round.id,
    roundNo: round.roundNo,
    productName: product.name,
    saleMode: round.saleMode,
    unitLabel: m.unit,
    plan: { price: m.price, expectedDemand: m.targetSales, preparedQty: round.readyPlan?.preparedQty ?? null, bookingCap: round.preorderPlan?.bookingCap ?? null },
    cost: { variablePerUnit: m.cost.variablePerUnit, fixedCost: m.cost.fixedCost, contributionPerUnit: m.cost.contributionPerUnit, breakEvenUnits: m.breakEvenQty, costsChecked: m.cost.costsChecked },
    orders: { orderedUnits: m.orderedQty, deliveredUnits: m.soldQty, pendingUnits: m.orders.pendingUnits, deliveredRevenue: m.revenue },
    financial: { revenue: m.revenue, totalCost: m.totalCost, netProfit: m.netProfit, profitMarginPct: m.profitMarginPct },
    funnel: { impressions: funnel.impressions, inquiries: funnel.inquiries, convFromInq: funnel.convFromInq },
    audienceCheck: audience ? { totalBuyers: audience.totalBuyers, femalePct: audience.femalePct, malePct: audience.malePct, otherPct: audience.otherPct, grades: audience.grades } : null,
    experiments: experiments.slice(0, 5).map((exp) => ({
      date: exp.createdAt,
      changes: (exp.changes || []).map((c) => `${c.label} ${c.before} -> ${c.after}`).join(", "),
      hypothesis: exp.hypothesis,
      beforeOrdered: Number(exp.baseline?.orderedQty || 0),
      afterOrdered: m.orderedQty,
      deltaOrdered: m.orderedQty - Number(exp.baseline?.orderedQty || 0),
      beforeRevenue: Number(exp.baseline?.revenue || 0),
      afterRevenue: m.revenue,
      deltaRevenue: Math.round((m.revenue - Number(exp.baseline?.revenue || 0)) * 100) / 100,
    })),
  });

  const runAnalysis = async (forceRefresh = false) => {
    setAiBusy(true);
    try {
      const res = await fetch("/api/ai/analyze-round", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload: payload(), forceRefresh }) });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.analysis) throw new Error(json.error || "fail");
      setLocalAi(json);
      if (d.saved) dispatch({ type: "ROUND_SAVE_AI_COACH", roundId: round.id, aiCoach: json });
      toast(json.source === "gemini" ? "วิเคราะห์ด้วย Gemini แล้ว" : "สรุปผลอัตโนมัติแล้ว");
    } catch {
      toast("เชื่อมต่อ AI ไม่ได้ชั่วคราว");
    } finally {
      setAiBusy(false);
    }
  };
  const ask = async (text) => {
    const q = String(text || "").trim();
    if (!q || chatBusy) return;
    const next = [...chatHistory, { role: "user", text: q }];
    setChatHistory(next);
    setChatInput("");
    setChatBusy(true);
    try {
      const res = await fetch("/api/ai/ask-round", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload: payload(), question: q, history: chatHistory }) });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.reply) throw new Error("fail");
      setChatHistory([...next, { role: "ai", text: json.reply, source: json.source }]);
    } catch {
      setChatHistory([...next, { role: "ai", text: "เชื่อมต่อ AI ไม่ได้ชั่วคราว ลองถามใหม่อีกครั้ง", source: "error" }]);
    } finally {
      setChatBusy(false);
    }
  };

  const ai =
    localAi?.analysis && typeof localAi.analysis.strengths === "string"
      ? localAi
      : round.aiCoach?.analysis && typeof round.aiCoach.analysis.strengths === "string"
        ? round.aiCoach
        : null;
  const quick = ai?.analysis?.quickQuestions?.length ? ai.analysis.quickQuestions : getDynamicQuickQuestions(diagnosis.tag);

  const pb = payback(m);
  const beKnown = Boolean(pb);
  const be = pb?.target || 0;
  const fill = beKnown ? Math.min(100, Math.round((m.soldQty / Math.max(1, be)) * 100)) : 0;
  const funnelRows = [
    ["eye", "เห็นสินค้า", funnel.impressions, ""],
    ["heart", "ถูกใจ", funnel.wishedCount, ""],
    ["chat", "ทักแชท", funnel.chatCount, ""],
    ["bag", "สั่งซื้อ", m.orderedQty, ` ${m.unit}`],
  ];
  const fMax = Math.max(1, ...funnelRows.map((r) => r[2] || 0));
  const per100 = funnel.impressions >= 20 ? Math.round((m.orders.orderCount / funnel.impressions) * 100) : null;
  const aiRows = ai
    ? [
        ["check", "ทำได้ดี", ai.analysis.strengths],
        ["alert", "ต้องระวัง", ai.analysis.watchouts],
        ["plus", "ลองทำต่อ", ai.analysis.advice],
      ]
    : [];

  return (
    <div className="lp-groups">
      <section className="lp-group">
        <LoopHead icon="bag" title="รอบนี้เป็นยังไง" sub={roundHeadline(d)} />
        <div className="lp-card">
          <div className="lp-prod-top">
            <strong className="truncate">{product.name}</strong>
            <span className="lp-chip tabular">
              {fmtNum(m.price)} บาท/{m.unit}
            </span>
          </div>
          <LoopNote>นับเฉพาะรอบขายนี้ (รอบที่ {round.roundNo || 1}) ยอดรวมทุกรอบดูที่แท็บเทียบตลาด</LoopNote>
          {beKnown ? (
            <div className={"lp-be " + (pb.remain === 0 ? "is-done" : "")}>
              <strong>{roundHeadline(d)}</strong>
              {hasValue(m.netProfit) && <p className="tabular">{m.netProfit < 0 ? `ตอนนี้ยังขาดทุน ${baht(-m.netProfit)}` : m.netProfit > 0 ? `ตอนนี้กำไร ${baht(m.netProfit)}` : "ตอนนี้เท่าทุนพอดี"}</p>}
              <span className="lp-track">
                <i style={{ width: `${Math.max(fill ? 3 : 0, fill)}%` }} />
              </span>
              <div className="lp-be-ax tabular">
                <span>ขายแล้ว {fmtNum(m.soldQty)}</span>
                <span>{pb.remain > 0 ? `คืนทุนที่ ${fmtUnit(be, m.unit)}` : "คืนทุนแล้ว"}</span>
              </div>
            </div>
          ) : (
            <div className="lp-be is-na">
              <strong>ยังไม่ได้ใส่ต้นทุน</strong>
              <p>ใส่ต้นทุนก่อน ถึงจะรู้ว่าขายกี่{m.unit}จึงคืนทุน</p>
            </div>
          )}
          <div className="lp-sold">
            <Icon name="bag" size={20} />
            <span>
              ขายแล้ว {m.orders.pendingUnits > 0 && <b className="lp-pill tabular">รอส่ง {fmtNum(m.orders.pendingUnits)}</b>}
            </span>
            <strong className="tabular">{fmtUnit(m.soldQty, m.unit)}</strong>
          </div>
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="flag" title="ทำอะไรต่อดี" sub={diagnosis.hint} />
        <div className="lp-card">
          <div className="lp-next">
            <Art name={diagnosis.art} tint={diagnosis.tint} size="sm" />
            <div>
              <small>{diagnosis.tag}</small>
              <strong>{diagnosis.title}</strong>
            </div>
          </div>
          {!readOnly && (
            <div className="lp-acts">
              <Button variant="black small" icon="edit" onClick={() => setModal({ type: "productForm", shopId: shop.id, id: product.id })}>
                ปรับราคา / สต็อก
              </Button>
              <Button variant="outline small" icon="tag" onClick={() => setModal({ type: "promoForm", shopId: shop.id })}>
                สร้างโปรโมชัน
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="people" title="ลูกค้า" sub={`เห็น ${fmtNum(funnel.impressions)} ครั้ง · สั่ง ${fmtUnit(m.orderedQty, m.unit)}`} />
        <div className="lp-card">
          <div className="lp-funnel">
            {funnelRows.map(([ic, label, v, suf]) => (
              <div className="lp-frow" key={label}>
                <Icon name={ic} size={19} />
                <div>
                  <p>
                    <b>{label}</b>
                    <strong className="tabular">
                      {fmtNum(v || 0)}
                      {suf}
                    </strong>
                  </p>
                  <span className="lp-track is-thin">
                    <i style={{ width: v ? `${Math.max(2, Math.round((v / fMax) * 100))}%` : 0 }} />
                  </span>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="lp-buyers" onClick={() => setShowBuyers((v) => !v)} aria-expanded={showBuyers} disabled={!audience}>
            <Icon name="users" size={19} />
            <span>
              ผู้ซื้อเป็นใคร <b className="lp-pill is-lime tabular">{fmtNum(audience?.totalBuyers || 0)} คน</b>
            </span>
            {audience && <Icon name={showBuyers ? "chevronDown" : "chevronRight"} size={18} />}
          </button>
          {showBuyers && audience && (
            <div className="lp-buyer-list">
              {audience.knownGender > 0 && (
                <p className="tabular">
                  หญิง {fmtNum(audience.femaleCount)} คน · ชาย {fmtNum(audience.maleCount)} คน{audience.otherCount ? ` · อื่น ๆ ${fmtNum(audience.otherCount)} คน` : ""}
                </p>
              )}
              {audience.grades.map((g) => (
                <p className="tabular" key={g.label}>
                  <span>{g.label === "ครู" || g.label === "ไม่ระบุชั้น" ? g.label : `ระดับชั้น ${g.label}`}</span>
                  <b>{fmtNum(g.count)} คน</b>
                </p>
              ))}
            </div>
          )}
          {per100 !== null && (
            <p className="lp-foot">
              ทุก <b>100 ครั้ง</b> ที่มีคนเห็นสินค้า ได้ออเดอร์ <b>ราว {fmtNum(per100)} ออเดอร์</b>
            </p>
          )}
        </div>
      </section>

      {(!readOnly || ai) && (
        <section className="lp-group">
          <LoopHead icon="ai" title="สรุปผลโดย AI" sub="ทำได้ดี · ต้องระวัง · ลองทำต่อ" />
          <div className="lp-card">
            <div className="lp-ai-top">
              {ai ? <AiSourceBadge source={ai.source} small /> : <span className="lp-muted">ยังไม่ได้ให้ AI สรุปรอบนี้</span>}
              {!readOnly && (
                <Button variant={ai ? "outline small" : "black small"} disabled={aiBusy} onClick={() => runAnalysis(Boolean(ai))}>
                  {aiBusy ? "กำลังคิด…" : ai ? "วิเคราะห์ใหม่" : "ให้ AI สรุป"}
                </Button>
              )}
            </div>
            {aiRows.map(([ic, label, text], i) => (
              <button type="button" className={"lp-ai-row" + (openAi === i ? " is-open" : "")} key={label} onClick={() => setOpenAi(openAi === i ? null : i)} aria-expanded={openAi === i}>
                <Icon name={ic} size={20} />
                <span>
                  <b>{label}</b>
                  <small>{text}</small>
                </span>
                <Icon name={openAi === i ? "chevronDown" : "chevronRight"} size={18} />
              </button>
            ))}
            {!readOnly && (
              <>
                <div className="lp-qs">
                  {quick.map((q) => (
                    <button type="button" className="lp-q" disabled={chatBusy} onClick={() => ask(q)} key={q}>
                      {q}
                    </button>
                  ))}
                </div>
                {(chatHistory.length > 0 || chatBusy) && (
                  <div className="ll2-chat-log" role="log" aria-live="polite">
                    {chatHistory.map((msg, idx) => (
                      <div className={"ll2-chat-row " + (msg.role === "user" ? "is-user" : "is-ai")} key={idx}>
                        <div className="ll2-bubble">
                          {msg.role === "ai" && msg.source !== "error" && <AiSourceBadge source={msg.source} small />}
                          <p>{msg.text}</p>
                        </div>
                      </div>
                    ))}
                    {chatBusy && (
                      <div className="ll2-chat-row is-ai">
                        <div className="ll2-bubble is-typing">กำลังวิเคราะห์…</div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                )}
                <form
                  className="lp-ask"
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(chatInput);
                  }}
                >
                  <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="ถาม AI เกี่ยวกับยอดขายหรือราคา..." aria-label="ถาม AI" disabled={chatBusy} />
                  <Button type="submit" variant="black small" disabled={chatBusy || !chatInput.trim()}>
                    ส่ง
                  </Button>
                </form>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

/** หน้า "ข้อมูลการขายรอบนี้": กำไร/ขาดทุน · ยอดรายวัน · แต่ละรอบ · วันและช่วงที่ขายดี */
export function RoundSalesPage({ shop, product }) {
  const { data } = Q();
  const d = useRoundData(shop, product);
  const history = useMemo(() => roundHistory(data, product), [data, product]);
  if (!d) return null;
  const { m, lines } = d;
  const money = moneyHeadline(m);
  const V = m.cost.variablePerUnit;
  const F = m.cost.fixedCost;
  const daily = dailyUnits(lines, 7);
  const dailySum = daily.reduce((s, x) => s + x.value, 0);
  const week = weekdayUnits(lines);
  const slots = slotUnits(lines);
  const topDays = topOf(week);
  const topSlots = topOf(slots);
  const live = history.find((h) => h.isLive);
  const past = history.filter((h) => !h.isLive && h.recorded);
  const best = past.reduce((a, h) => (!a || h.sold > a.sold ? h : a), null);
  const maxSold = Math.max(1, ...history.map((h) => h.sold));
  const dayText = topDays.map((t) => WEEK_FULL[t.day]).join(" และ ");
  const slotText = topSlots.map((s) => s.label).join(" และ ");

  return (
    <div className="lp-groups">
      <section className="lp-group">
        <LoopHead icon="money" title={money.title} sub={money.sub} />
        <div className="lp-card">
          {hasValue(m.totalCost) ? <MoneyBars income={m.revenue} cost={m.totalCost} /> : <LoopNote>ใส่ต้นทุนของสินค้านี้ก่อน ถึงจะคิดกำไรขาดทุนได้</LoopNote>}
          {hasValue(V) && m.price > 0 && (
            <div className="lp-unit">
              <p>
                <b>ขาย 1 {m.unit} ได้กำไรเท่าไหร่</b>
                <small className="tabular">ราคา {baht(m.price)}</small>
              </p>
              {m.price > V ? (
                <>
                  <span className="lp-split">
                    <i className="is-out" style={{ width: `${Math.round((V / m.price) * 100)}%` }} />
                    <i className="is-gain" style={{ width: `${100 - Math.round((V / m.price) * 100)}%` }} />
                  </span>
                  <p className="lp-split-l tabular">
                    <span>
                      <i className="is-out" /> ต้นทุน {baht(V)}
                    </span>
                    <span>
                      <i className="is-gain" /> กำไร {baht(m.price - V)}
                    </span>
                  </p>
                </>
              ) : (
                <p className="lp-neg tabular">ต้นทุน {baht(V)} สูงกว่าหรือเท่ากับราคา ขายแต่ละ{m.unit}ไม่ได้กำไร</p>
              )}
              {F > 0 && <LoopNote>ยังไม่รวมค่าใช้จ่ายครั้งเดียว {baht(F)}</LoopNote>}
            </div>
          )}
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="chart" title={`ขายได้วันละกี่${m.unit}`} sub={`7 วันล่าสุด · รวม ${fmtUnit(dailySum, m.unit)}`} />
        <div className="lp-card">
          <VBars data={daily} label={`สั่งต่อวัน (${m.unit})`} />
        </div>
      </section>

      {history.length > 0 && (
        <section className="lp-group">
          <LoopHead icon="trend" title="แต่ละรอบขายได้เท่าไหร่" sub={`${fmtNum(history.length)} รอบ · รอบนี้ ${fmtUnit(live?.sold || 0, m.unit)}`} />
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
                    <b className="tabular">{fmtUnit(h.sold, m.unit)}</b>
                  </span>
                  <strong className={"tabular " + (h.net == null ? "lp-muted" : h.net < 0 ? "is-neg" : "is-pos")}>{h.net == null ? "–" : signedBaht(h.net)}</strong>
                </div>
              ))}
            </div>
            {best && live && (
              <p className="lp-foot">
                รอบนี้ขายได้ <b>{live.sold > best.sold ? "มากกว่า" : live.sold === best.sold ? "เท่ากับ" : "น้อยกว่า"}</b> รอบ {best.no} ที่ขายดีที่สุดก่อนหน้า (รอบนี้ยังขายต่อได้)
              </p>
            )}
          </div>
        </section>
      )}

      <section className="lp-group">
        <LoopHead icon="clock" title="ขายดีวันไหน ช่วงไหน" sub={topDays.length ? `วัน${dayText} · ช่วง${slotText}` : "ยังไม่มีคำสั่งซื้อในรอบนี้"} />
        <div className="lp-card">
          <VBars data={week} label={`สั่งตามวัน (${m.unit})`} />
          <hr className="lp-hr" />
          <p className="lp-sub-h">ขายดีช่วงไหนของวัน</p>
          <VBars data={slots} label={`สั่งตามช่วงเวลา (${m.unit})`} />
          {topDays.length > 0 && (
            <p className="lp-foot">
              ขายดีที่สุดวัน<b>{dayText}</b> ช่วง<b>{slotText}</b> ({topSlots.map((s) => s.range).join(", ")}) ลองเตรียมของให้พอในช่วงนี้
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
