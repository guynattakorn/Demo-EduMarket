// components/LearningLoop.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v110: ข้อมูลรอบขายของสินค้า + บล็อก AI วิเคราะห์ ใช้ในหน้าสรุปผลสินค้า (ProductResult.jsx)
import { useEffect, useMemo, useRef, useState } from "react";
import { Q } from "../state/context.js";
import { Button, Icon } from "./ui.jsx";
import { MISSING_LABEL, deriveRoundMetrics, fmtUnit, hasValue, lineRevenue } from "../lib/learning-loop.js";
import { liveRoundOf, roundLines } from "../lib/loop-data.js";
import { LoopHead, baht, signedBaht } from "./LoopUI.jsx";
import { authHeaders } from "../lib/auth-token.js";

function getDynamicQuickQuestions(tag) {
  if (tag === "สต็อกใกล้หมด") return ["รอบหน้าควรเตรียมกี่ชิ้นดี?", "ขายหมดเร็วแบบนี้ บอกอะไรเราบ้าง?", "สรุปบทเรียนสั้นๆ 3 ข้อสำหรับรอบหน้า"];
  if (tag === "ดันยอดสั่งซื้อ") return ["คนเห็นเยอะแต่สั่งน้อย น่าจะเป็นเพราะอะไร?", "รูปและคำอธิบายสินค้าควรปรับตรงไหน?", "สรุปบทเรียนสั้นๆ 3 ข้อสำหรับรอบหน้า"];
  return ["ทำไมยอดขายรอบนี้ถึงออกมาแบบนี้?", "คนที่ซื้อตรงกับกลุ่มที่ตั้งใจขายไหม?", "สรุปบทเรียนสั้นๆ 3 ข้อสำหรับรอบหน้า"];
}

/** เลือกชุดคำถามด่วนให้ตรงกับสถานการณ์ของสินค้า (ไม่แสดงบนหน้าจอ) */
function diagnoseProductAction(m, product) {
  const stock = product?.noCap ? Infinity : Number(product?.stock ?? 0);
  const isPreorder = Number(product?.leadDays || 0) > 0;
  if (!isPreorder && stock <= 2 && m.orderedQty > 0) return { tag: "สต็อกใกล้หมด" };
  if (hasValue(m.funnel.impressions) && m.funnel.impressions >= 15 && m.orderedQty <= 2) return { tag: "ดันยอดสั่งซื้อ" };
  return { tag: "ทั่วไป" };
}

/** คำนวณ Funnel จากข้อมูลจริง 100% (views + wishedBy/chat + orders) */
// v111: นับเฉพาะคนนอกร้านที่ทักมา (ข้อความของสมาชิกร้านเองไม่นับ เดิมเทียบแค่ ownerId ของสินค้าซึ่งไม่มีค่า)
function computeRealFunnel(state, shop, product, orderedQty) {
  const impressions = Number(product?.views || 0);
  const wishedCount = Array.isArray(product?.wishedBy) ? product.wishedBy.length : 0;
  const members = shop?.members || [];
  const chatBuyers = new Set();
  for (const msg of state?.messages || []) {
    if (msg.shopId === shop?.id && msg.from && msg.kind !== "system" && !members.includes(msg.from)) {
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
    const funnel = computeRealFunnel(data, shop, product, m.orderedQty);
    const audience = computeRealBuyerDemographics(data, shop.id, product.id);
    const pb = payback(m);
    // ใช้จุดคืนทุนเดียวกับหัวข้อ "รอบนี้เป็นยังไง" ไม่ให้สองที่พูดไม่ตรงกัน
    const diagnosis = diagnoseProductAction({ ...m, funnel, breakEvenQty: pb ? pb.target : m.breakEvenQty }, product);
    const lines = roundLines(data, round);
    return { round, saved: live.saved, m, funnel, audience, diagnosis, lines };
  }, [data, shop, product]);
}

/** v140: ยอดขายสะสมของร้าน = ทุกออเดอร์ที่ส่งของแล้ว (รวมสินค้าที่ลบไปแล้ว) หักส่วนลดแบบเดียวกับกราฟยอดขาย */
export function shopSales(data, shop) {
  let revenue = 0;
  let sold = 0;
  for (const o of data.orders || []) {
    if (o.shopId !== shop.id || o.status !== "delivered") continue;
    for (const it of o.items || []) {
      revenue += lineRevenue(o, it);
      sold += Number(it.qty) || 0;
    }
  }
  return { revenue: Math.round(revenue * 100) / 100, sold };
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

/** v110: บล็อกสุดท้ายของหน้าสรุปผลสินค้า — AI วิเคราะห์จากข้อมูลทั้งหมดในแอป (extra = ข้อเท็จจริงเพิ่มจากหน้าสรุปผล) */
export function AiBlock({ shop, product, d, extra = {}, readOnly = false }) {
  const { data, dispatch, toast } = Q();
  const [aiBusy, setAiBusy] = useState(false);
  const [localAi, setLocalAi] = useState(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const lastQRef = useRef(null);
  const asked = chatHistory.filter((x) => x.role === "user").length;
  useEffect(() => {
    if (asked > 0) lastQRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [asked]);
  if (!d) return null;
  const { round, m, funnel, audience, diagnosis } = d;
  const experiments = (data.experiments || []).filter((e) => e.productId === product.id);

  const payload = () => ({
    roundId: round.id,
    roundNo: round.roundNo,
    productName: product.name,
    saleMode: round.saleMode,
    unitLabel: m.unit,
    // v140: ไม่มีแผนที่บันทึกไว้ = ส่ง null (ไม่เดาจากสต็อก)
    plan: d.saved
      ? { price: m.price, expectedDemand: round.saleMode === "preorder" ? null : m.targetSales, preparedQty: round.readyPlan?.preparedQty ?? null, bookingCap: round.preorderPlan?.bookingCap ?? null, targetAudience: round.targetAudience || null }
      : { price: m.price, expectedDemand: null, preparedQty: null, bookingCap: null, targetAudience: null },
    cost: { variablePerUnit: m.cost.variablePerUnit, fixedCost: m.cost.fixedCost, contributionPerUnit: m.cost.contributionPerUnit, breakEvenUnits: m.breakEvenQty, costsChecked: m.cost.costsChecked },
    orders: { orderedUnits: m.orderedQty, deliveredUnits: m.soldQty, pendingUnits: m.orders.pendingUnits, deliveredRevenue: m.revenue, orderCount: m.orders.orderCount },
    financial: { revenue: m.revenue, totalCost: m.totalCost, netProfit: m.netProfit, profitMarginPct: m.profitMarginPct },
    funnel: { impressions: funnel.impressions, wished: funnel.wishedCount, chatted: funnel.chatCount, inquiries: funnel.inquiries, convFromInq: funnel.convFromInq },
    audienceCheck: audience ? { totalBuyers: audience.totalBuyers, femalePct: audience.femalePct, malePct: audience.malePct, otherPct: audience.otherPct, grades: audience.grades } : null,
    product: { category: product.category || null, hasImage: Boolean(product.image), descriptionLength: String(product.description || "").length },
    ...extra,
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
      const res = await fetch("/api/ai/analyze-round", { method: "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ payload: payload(), forceRefresh }) });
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
      const res = await fetch("/api/ai/ask-round", { method: "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ payload: payload(), question: q, history: chatHistory }) });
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
  const aiRows = ai
    ? [
        ["check", "ทำได้ดี", ai.analysis.strengths],
        ["alert", "ต้องระวัง", ai.analysis.watchouts],
        ["plus", "รอบหน้าลองอะไร", ai.analysis.advice],
      ]
    : [];

  if (readOnly && !ai) return null;
  // v128: แยกเป็น 2 การ์ด · ผลวิเคราะห์ / ถาม AI (คำถามแนะนำย้ายมาอยู่การ์ดถาม AI)
  // คำถาม-คำตอบเรียงลงไปตามหน้า ไม่มีกล่องแชทที่เลื่อนซ้อนในหน้าอีกต่อไป · ไม่มีกรอบสีเขียว
  const pairs = [];
  chatHistory.forEach((msg) => {
    if (msg.role === "user") pairs.push({ q: msg.text, a: null });
    else if (pairs.length) pairs[pairs.length - 1].a = msg;
  });
  const askedSet = new Set(pairs.map((p) => p.q));
  const suggestions = quick.filter((q) => !askedSet.has(q));
  return (
    <>
      <section className="lp-group rs-ai">
        <header className="rs-ai-h">
          <LoopHead icon="ai" title="AI วิเคราะห์" />
          {!readOnly && (
            <Button variant={ai ? "outline small" : "black small"} disabled={aiBusy} onClick={() => runAnalysis(Boolean(ai))}>
              {aiBusy ? "กำลังคิด…" : ai ? "วิเคราะห์ใหม่" : "ให้ AI วิเคราะห์"}
            </Button>
          )}
        </header>
        <div className="lp-card">
          {ai ? (
            <>
              <AiSourceBadge source={ai.source} small />
              {ai.generatedAt && (
                <p className="lp-muted rs-ai-date">
                  วิเคราะห์เมื่อ {new Date(ai.generatedAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ตัวเลขอาจเปลี่ยนไปแล้ว กด "วิเคราะห์ใหม่" เพื่ออัปเดต
                </p>
              )}
              <div className="rs-ai-list">
                {aiRows.map(([ic, label, text]) => (
                  <div className={"rs-ai-row is-" + ic} key={label}>
                    <span className="rs-ai-ico" aria-hidden="true">
                      <Icon name={ic} size={17} />
                    </span>
                    <span>
                      <b>{label}</b>
                      <p>{text}</p>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="lp-muted">{aiBusy ? "AI กำลังอ่านตัวเลขของสินค้านี้…" : "กด \"ให้ AI วิเคราะห์\" เพื่อสรุปว่าอะไรทำได้ดี อะไรต้องระวัง และรอบหน้าควรลองอะไร"}</p>
          )}
        </div>
      </section>

      {!readOnly && (
        <section className="lp-group rs-ask">
          <LoopHead icon="chat" title="ถาม AI" />
          <div className="lp-card">
            {pairs.length > 0 && (
              <div className="rs-qa-list" aria-live="polite">
                {pairs.map((p, i) => (
                  <article className="rs-qa" key={i} ref={i === pairs.length - 1 ? lastQRef : null}>
                    <p className="rs-qa-q">{p.q}</p>
                    {p.a ? (
                      <div className={"rs-qa-a" + (p.a.source === "error" ? " is-error" : "")}>
                        {p.a.source !== "error" && <AiSourceBadge source={p.a.source} small />}
                        <p>{p.a.text}</p>
                      </div>
                    ) : (
                      <p className="rs-qa-a is-typing">กำลังคิดคำตอบ…</p>
                    )}
                  </article>
                ))}
              </div>
            )}
            {suggestions.length > 0 && (
              <div className="rs-sugg">
                <p className="rs-sugg-h">{pairs.length ? "ถามต่อ" : "ลองถาม"}</p>
                {suggestions.map((q) => (
                  <button type="button" className="rs-sugg-q" disabled={chatBusy} onClick={() => ask(q)} key={q}>
                    <span>{q}</span>
                    <Icon name="send" size={16} />
                  </button>
                ))}
              </div>
            )}
            <form
              className="rs-ask-form"
              onSubmit={(e) => {
                e.preventDefault();
                ask(chatInput);
              }}
            >
              <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="พิมพ์คำถามเกี่ยวกับสินค้านี้" aria-label="ถาม AI" disabled={chatBusy} />
              <button type="submit" className="rs-ask-send" disabled={chatBusy || !chatInput.trim()} aria-label="ส่งคำถาม">
                <Icon name="send" size={18} />
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
