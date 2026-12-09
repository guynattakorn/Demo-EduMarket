// components/LearningLoop.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// Modern Clean Realtime Learning Loop (Hero Financial Card + Art Action Banner + Unified Customer Insights + Gemini AI Coach)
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

export function LearningLoop({ shop, initialProductId, selectedProductId, hideProductPicker = false, readOnly = false }) {
  const { data, dispatch, toast, setModal, user } = Q();
  const products = useMemo(() => data.products.filter((p) => p.shopId === shop.id), [data.products, shop.id]);
  const allRounds = useMemo(
    () => (data.sellingRounds || []).filter((r) => r.shopId === shop.id),
    [data.sellingRounds, shop.id],
  );

  const defaultProductId = useMemo(() => {
    if (selectedProductId && products.some((p) => p.id === selectedProductId)) return selectedProductId;
    if (initialProductId && products.some((p) => p.id === initialProductId)) return initialProductId;
    const withRound = products.find((p) => allRounds.some((r) => r.productId === p.id));
    return withRound?.id || products[0]?.id || "";
  }, [products, allRounds, initialProductId, selectedProductId]);

  const [localProductId, setLocalProductId] = useState(defaultProductId);
  const productId = selectedProductId && products.some((p) => p.id === selectedProductId) ? selectedProductId : localProductId;
  useEffect(() => {
    if (!products.some((p) => p.id === localProductId)) {
      setLocalProductId(defaultProductId);
    }
  }, [products, localProductId, defaultProductId]);

  const product = products.find((p) => p.id === productId);
  const existingRecord = useMemo(
    () =>
      allRounds
        .filter((r) => r.productId === productId)
        .sort((a, b) => Number(b.roundNo || 0) - Number(a.roundNo || 0))[0] || null,
    [allRounds, productId],
  );

  const liveRecord = useMemo(() => {
    if (!product) return null;
    if (existingRecord) {
      return {
        ...existingRecord,
        status: "active",
        startedAt: null,
        archivedOrders: null,
        funnel: null,
        price: hasValue(product.price) ? Number(product.price) : existingRecord.price,
      };
    }
    return {
      ...buildDefaultRoundFromProduct(product, 1),
      id: `live-${product.id}`,
      status: "active",
      startedAt: null,
      archivedOrders: null,
      funnel: null,
    };
  }, [existingRecord, product]);

  if (!products.length) {
    return (
      <EmptyState icon="chart" hint="เพิ่มสินค้าในร้านก่อนเพื่อเริ่มดูสรุปผลแบบเรียลไทม์">
        ยังไม่มีสินค้าสำหรับสรุปผล
      </EmptyState>
    );
  }

  return (
    <div className="ll2-wrap">
      {/* Clear Labeled Shop Product Switcher */}
      {!hideProductPicker && products.length > 1 && (
        <div className="ll2-prod-card">
          <div className="ll2-prod-card-head">
            <span>สินค้าในร้าน ({products.length})</span>
            <small>แตะเพื่อดูรายสินค้า</small>
          </div>
          <div className="ll2-prod-bar" role="tablist" aria-label="เลือกสินค้าในร้าน">
            {products.map((p) => {
              const isActive = p.id === productId;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={"ll2-prod-pill" + (isActive ? " active" : "")}
                  onClick={() => setLocalProductId(p.id)}
                >
                  {p.image ? (
                    <img src={p.image} alt="" className="ll2-prod-thumb" />
                  ) : (
                    <span className="ll2-prod-dot" aria-hidden="true">🛍️</span>
                  )}
                  <span className="truncate">{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {liveRecord && (
        <LearningLoopSections
          key={product?.id || liveRecord.id}
          shop={shop}
          round={liveRecord}
          hasSavedRecord={Boolean(existingRecord)}
          product={product}
          state={data}
          user={user}
          setModal={setModal}
          dispatch={dispatch}
          toast={toast}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}

function LearningLoopSections({ shop, round, hasSavedRecord, product, state, setModal, dispatch, toast, readOnly = false }) {
  const m = useMemo(() => deriveRoundMetrics(state, round, product), [state, round, product]);
  const realFunnel = useMemo(
    () => (product ? computeRealFunnel(state, shop.id, product, m.orderedQty) : m.funnel),
    [state, shop.id, product, m.orderedQty, m.funnel],
  );
  const realAudience = useMemo(
    () => (product ? computeRealBuyerDemographics(state, shop.id, product.id) : null),
    [state, shop.id, product],
  );
  const diagnosis = useMemo(
    () => diagnoseProductAction({ ...m, funnel: realFunnel }, product),
    [m, realFunnel, product],
  );
  const productExperiments = useMemo(
    () => (state.experiments || []).filter((e) => e.productId === product?.id),
    [state.experiments, product?.id],
  );
  const latestExp = productExperiments[0] || null;

  const openEditProduct = () => {
    if (!product) return;
    setModal({ type: "productForm", shopId: shop.id, id: product.id });
  };

  const [aiBusy, setAiBusy] = useState(false);
  const [localAi, setLocalAi] = useState(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (chatHistory.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [chatHistory.length, chatBusy]);

  const buildAiPayload = () => ({
    roundId: round.id,
    roundNo: round.roundNo,
    productName: product?.name || "สินค้า",
    saleMode: round.saleMode,
    unitLabel: m.unit,
    plan: {
      price: m.price,
      expectedDemand: m.targetSales,
      preparedQty: round.readyPlan?.preparedQty ?? null,
      bookingCap: round.preorderPlan?.bookingCap ?? null,
    },
    cost: {
      variablePerUnit: m.cost.variablePerUnit,
      fixedCost: m.cost.fixedCost,
      contributionPerUnit: m.cost.contributionPerUnit,
      breakEvenUnits: m.breakEvenQty,
      costsChecked: m.cost.costsChecked,
    },
    orders: {
      orderedUnits: m.orderedQty,
      deliveredUnits: m.soldQty,
      pendingUnits: m.orders.pendingUnits,
      deliveredRevenue: m.revenue,
    },
    financial: {
      revenue: m.revenue,
      totalCost: m.totalCost,
      netProfit: m.netProfit,
      profitMarginPct: m.profitMarginPct,
    },
    funnel: {
      impressions: realFunnel.impressions,
      inquiries: realFunnel.inquiries,
      convFromInq: realFunnel.convFromInq,
    },
    audienceCheck: realAudience
      ? {
          totalBuyers: realAudience.totalBuyers,
          femalePct: realAudience.femalePct,
          malePct: realAudience.malePct,
          otherPct: realAudience.otherPct,
          grades: realAudience.grades,
        }
      : null,
    experiments: productExperiments.slice(0, 5).map((exp) => ({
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
      const res = await fetch("/api/ai/analyze-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: buildAiPayload(), forceRefresh }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.analysis) throw new Error(json.error || "วิเคราะห์ไม่สำเร็จ");
      setLocalAi(json);
      if (hasSavedRecord) {
        dispatch({ type: "ROUND_SAVE_AI_COACH", roundId: round.id, aiCoach: json });
      }
      toast(json.source === "gemini" ? "วิเคราะห์ด้วย Gemini แล้ว" : "สรุปผลด้วยโค้ชอัตโนมัติแล้ว");
    } catch {
      toast("เชื่อมต่อ AI ไม่ได้ชั่วคราว");
    } finally {
      setAiBusy(false);
    }
  };

  const askGemini = async (questionText) => {
    const q = String(questionText || "").trim();
    if (!q || chatBusy) return;
    const nextHistory = [...chatHistory, { role: "user", text: q }];
    setChatHistory(nextHistory);
    setChatInput("");
    setChatBusy(true);
    try {
      const res = await fetch("/api/ai/ask-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: buildAiPayload(), question: q, history: chatHistory }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.reply) throw new Error("fail");
      setChatHistory([...nextHistory, { role: "ai", text: json.reply, source: json.source }]);
    } catch {
      setChatHistory([...nextHistory, { role: "ai", text: "เชื่อมต่อ AI ไม่ได้ชั่วคราว ลองถามใหม่อีกครั้งนะครับ", source: "error" }]);
    } finally {
      setChatBusy(false);
    }
  };

  const cachedAi =
    localAi?.analysis && typeof localAi.analysis.strengths === "string"
      ? localAi
      : round.aiCoach?.analysis && typeof round.aiCoach.analysis.strengths === "string"
        ? round.aiCoach
        : null;
  const quickQuestions = cachedAi?.analysis?.quickQuestions?.length
    ? cachedAi.analysis.quickQuestions
    : getDynamicQuickQuestions(diagnosis.tag);

  const profitTone = !hasValue(m.netProfit) ? "neutral" : m.netProfit >= 0 ? "profit" : "loss";

  return (
    <div className="ll2-stack">
      {/* =====================================================================
          1. HERO FINANCIAL CARD (Fintech / Wongnai POS Calm Hierarchy)
          ===================================================================== */}
      <section className="ll2-card ll2-hero">
        <div className="ll2-hero-top">
          <div className="ll2-hero-title-group">
            <span className="ll2-live-chip">
              <i /> {saleModeLabel(round.saleMode)}
            </span>
            <strong className="ll2-prod-name truncate">{product?.name}</strong>
          </div>
          <span className="ll2-price-chip tabular">{fmtBaht(m.price)}/{m.unit}</span>
        </div>

        <div className="ll2-hero-main">
          <span className="ll2-hero-kicker">รายรับจากออเดอร์จริง</span>
          <div className="ll2-hero-figure">
            <strong className="tabular">฿{fmtNum(m.revenue)}</strong>
            <span className={"ll2-profit-pill tabular is-" + profitTone}>
              {hasValue(m.netProfit)
                ? `กำไร ${m.netProfit > 0 ? "+" : ""}฿${fmtNum(m.netProfit)}`
                : "ยังไม่ระบุต้นทุน"}
            </span>
          </div>
        </div>

        {/* Hairline 3-Column Strip (Zero Box-in-Box Clutter) */}
        <div className="ll2-metrics-strip">
          <div className="ll2-mcell">
            <span>ส่งมอบ</span>
            <strong className="tabular">{fmtNum(m.soldQty)} <small>{m.unit}</small></strong>
            <em className="tabular">สั่ง {fmtNum(m.orderedQty)}</em>
          </div>
          <div className="ll2-mcell">
            <span>ต้นทุนรวม</span>
            <strong className="tabular">{hasValue(m.totalCost) ? `฿${fmtNum(m.totalCost)}` : "—"}</strong>
            <em>{hasValue(m.totalCost) ? "ตามแผน" : "ยังไม่กรอก"}</em>
          </div>
          <div className="ll2-mcell">
            <span>จุดคุ้มทุน</span>
            <strong className="tabular">{hasValue(m.breakEvenQty) ? `${fmtNum(m.breakEvenQty)} ${m.unit}` : "—"}</strong>
            <em>
              {hasValue(m.breakEvenQty)
                ? m.soldQty >= m.breakEvenQty
                  ? "คุ้มทุนแล้ว"
                  : `อีก ${fmtNum(m.breakEvenQty - m.soldQty)} ${m.unit}`
                : "ยังไม่กรอก"}
            </em>
          </div>
        </div>

        {/* Sleek Integrated Break-Even Bar */}
        {hasValue(m.breakEvenQty) && (
          <div className="ll2-be">
            <div className="ll2-be-bar" role="img" aria-label={`จุดคุ้มทุน ${m.breakEvenQty} ส่งมอบ ${m.soldQty}`}>
              <div className="ll2-be-fill" style={{ width: `${Math.min(100, m.soldPct)}%` }} />
              <i className="ll2-be-pin" style={{ left: `${m.breakEvenPct}%` }} />
            </div>
            <div className="ll2-be-axis tabular">
              <span>0</span>
              <span>คุ้มทุน {fmtNum(m.breakEvenQty)} {m.unit}</span>
              <span>เป้า {hasValue(m.targetSales) ? fmtNum(m.targetSales) : fmtNum(m.barMax)} {m.unit}</span>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          2. ACTIONABLE DIAGNOSIS BANNER (Rebuild Art + Pastel Surface)
          ===================================================================== */}
      <section className={"ll2-banner is-" + diagnosis.tone}>
        <div className="ll2-banner-body">
          <Art name={diagnosis.art} tint={diagnosis.tint} size="sm" />
          <div className="ll2-banner-copy">
            <small>{diagnosis.tag}</small>
            <h3>{diagnosis.title}</h3>
            <p>{diagnosis.hint}</p>
          </div>
        </div>

        {!readOnly && <div className="ll2-banner-actions">
          <Button variant="black small" icon="edit" onClick={openEditProduct}>
            ปรับราคา / สต็อก
          </Button>
          <Button variant="outline small" icon="tag" onClick={() => setModal({ type: "promoForm", shopId: shop.id })}>
            สร้างโปรโมชัน
          </Button>
        </div>}

        {/* Conditional 1-line before/after result (only shown if student has tweaked price/stock) */}
        {latestExp && (() => {
          const deltaOrdered = m.orderedQty - Number(latestExp.baseline?.orderedQty || 0);
          const deltaRev = Math.round((m.revenue - Number(latestExp.baseline?.revenue || 0)) * 100) / 100;
          const changeText = (latestExp.changes || []).map((c) => `${c.label} ${c.before}→${c.after}`).join(" · ");
          const improved = deltaOrdered > 0 || deltaRev > 0;
          return (
            <div className="ll2-tweak-foot">
              <span className="tabular">
                หลังปรับ <b>{changeText}</b>:{" "}
                {improved ? (
                  <b className="is-good">สั่งเพิ่ม +{fmtNum(deltaOrdered)} {m.unit} (+{fmtBaht(deltaRev)})</b>
                ) : (
                  <span>สั่ง {fmtNum(latestExp.baseline?.orderedQty || 0)} → {fmtNum(m.orderedQty)} {m.unit}</span>
                )}
              </span>
              {!readOnly && <button
                type="button"
                className="ll2-mini-ai"
                disabled={chatBusy}
                onClick={() =>
                  askGemini(`หลังปรับ ${changeText} ยอดสั่งเปลี่ยนจาก ${latestExp.baseline?.orderedQty || 0} เป็น ${m.orderedQty} ${m.unit} ควรทำอะไรต่อ?`)
                }
              >
                ถาม AI
              </button>}
            </div>
          );
        })()}
      </section>

      {/* =====================================================================
          3. UNIFIED CUSTOMER INSIGHTS (Instagram Insights Clean Layout)
          ===================================================================== */}
      <section className="ll2-card ll2-ig">
        {/* Top 4-Icon Metric Strip (Like IG Post Insights) */}
        <div className="ll2-ig-icons">
          <div className="ll2-ig-icon-col">
            <Icon name="eye" size={20} />
            <strong className="tabular">{fmtNum(realFunnel.impressions)}</strong>
            <span>เห็นสินค้า</span>
          </div>
          <div className="ll2-ig-icon-col">
            <Icon name="heart" size={20} />
            <strong className="tabular">{fmtNum(realFunnel.wishedCount)}</strong>
            <span>ถูกใจ</span>
          </div>
          <div className="ll2-ig-icon-col">
            <Icon name="chat" size={20} />
            <strong className="tabular">{fmtNum(realFunnel.chatCount)}</strong>
            <span>ทักแชท</span>
          </div>
          <div className="ll2-ig-icon-col">
            <Icon name="bag" size={20} />
            <strong className="tabular">{fmtNum(m.orderedQty)}</strong>
            <span>สั่งซื้อ</span>
          </div>
        </div>

        <hr className="ll2-divider" />

        {/* Centered Ring Chart + Left/Right Split Labels (Like IG Reach Ring) */}
        <div className="ll2-sec-head">
          <h3>ผู้ซื้อจริง</h3>
        </div>

        {realAudience ? (() => {
          const r = 34;
          const circ = 2 * Math.PI * r;
          const fLen = realAudience.knownGender > 0 ? (realAudience.femalePct / 100) * circ : 0;
          const mLen = realAudience.knownGender > 0 ? (realAudience.malePct / 100) * circ : 0;
          const oLen = realAudience.knownGender > 0 ? (realAudience.otherPct / 100) * circ : 0;
          return (
            <>
              <div className="ll2-ig-hero">
                <strong className="tabular">{fmtNum(realAudience.totalBuyers)}</strong>
                <span>ผู้ซื้อทั้งหมด (คน)</span>
              </div>

              <div className="ll2-ig-ring-row">
                <div className="ll2-ig-side is-left">
                  <strong className="tabular">{fmtNum(realAudience.femaleCount)}</strong>
                  <span>หญิง ({realAudience.femalePct}%) <b className="dot-f" /></span>
                </div>

                <svg viewBox="0 0 88 88" className="ll2-ig-ring" role="img" aria-label={`หญิง ${realAudience.femalePct}% ชาย ${realAudience.malePct}% อื่นๆ ${realAudience.otherPct}%`}>
                  <circle cx="44" cy="44" r={r} fill="none" stroke="#eef0f3" strokeWidth="9" />
                  {oLen > 0 && (
                    <circle
                      cx="44"
                      cy="44"
                      r={r}
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="9"
                      strokeDasharray={`${oLen} ${circ - oLen}`}
                      strokeDashoffset={-(fLen + mLen)}
                      transform="rotate(-90 44 44)"
                    />
                  )}
                  {mLen > 0 && (
                    <circle
                      cx="44"
                      cy="44"
                      r={r}
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="9"
                      strokeDasharray={`${mLen} ${circ - mLen}`}
                      strokeDashoffset={-fLen}
                      transform="rotate(-90 44 44)"
                    />
                  )}
                  {fLen > 0 && (
                    <circle
                      cx="44"
                      cy="44"
                      r={r}
                      fill="none"
                      stroke="#ec4899"
                      strokeWidth="9"
                      strokeDasharray={`${fLen} ${circ - fLen}`}
                      transform="rotate(-90 44 44)"
                    />
                  )}
                </svg>

                <div className="ll2-ig-side is-right">
                  <strong className="tabular">{fmtNum(realAudience.maleCount)}</strong>
                  <span><b className="dot-m" /> ชาย ({realAudience.malePct}%)</span>
                </div>
              </div>

              {realAudience.otherCount > 0 && (
                <div className="ll2-ig-other tabular">
                  <b className="dot-o" /> อื่นๆ {fmtNum(realAudience.otherCount)} คน ({realAudience.otherPct}%)
                </div>
              )}

              <hr className="ll2-divider" />

              {/* Clean IG-style Key-Value Rows for Grade (ม.1–ม.6 / ครู) */}
              <div className="ll2-ig-kv-list">
                {realAudience.grades.map((gr) => (
                  <div className="ll2-ig-kv" key={gr.label}>
                    <span>ระดับชั้น {gr.label}</span>
                    <strong className="tabular">{fmtNum(gr.count)} คน <small>({gr.pct}%)</small></strong>
                  </div>
                ))}
              </div>
            </>
          );
        })() : (
          <p className="ll2-empty-note">ยังไม่มีออเดอร์จริงสำหรับวิเคราะห์ผู้ซื้อ</p>
        )}
      </section>

      {/* =====================================================================
          4. AI GEMINI COACH (Clean Soft-Indigo Surface + 1-Tap Prompts)
          ===================================================================== */}
      {(!readOnly || cachedAi) && <section className="ll2-card ll2-ai" aria-label="โค้ช AI">
        <div className="ll2-ai-head">
          <div className="ll2-ai-brand">
            <div>
              <h3>{readOnly ? "บทวิเคราะห์ล่าสุดของร้าน" : "โค้ช AI"}</h3>
              <small>วิเคราะห์จากตัวเลขจริงของ {product?.name}</small>
            </div>
            {cachedAi && <AiSourceBadge source={cachedAi.source} />}
          </div>
          {!readOnly && <Button
            type="button"
            variant={cachedAi ? "outline small" : "black small"}
            disabled={aiBusy}
            onClick={() => runAnalysis(Boolean(cachedAi))}
          >
            {aiBusy ? "กำลังคิด…" : cachedAi ? "วิเคราะห์ใหม่" : "ให้ AI สรุป"}
          </Button>}
        </div>

        {cachedAi && (
          <div className="ll2-ai-insights">
            <div className="ll2-ai-row">
              <i className="dot is-good" />
              <div>
                <small>จุดแข็ง</small>
                <p>{cachedAi.analysis.strengths}</p>
              </div>
            </div>
            <div className="ll2-ai-row">
              <i className="dot is-warn" />
              <div>
                <small>จุดที่ควรระวัง</small>
                <p>{cachedAi.analysis.watchouts}</p>
              </div>
            </div>
            <div className="ll2-ai-row">
              <i className="dot is-advice" />
              <div>
                <small>แนะนำต่อ</small>
                <p>{cachedAi.analysis.advice}</p>
              </div>
            </div>
          </div>
        )}

        {!readOnly && <>
        <div className="ll2-quick-qs">
          {quickQuestions.map((qq) => (
            <button
              key={qq}
              type="button"
              className="ll2-qchip"
              disabled={chatBusy}
              onClick={() => askGemini(qq)}
            >
              {qq}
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
          className="ll2-chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            askGemini(chatInput);
          }}
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="ถามเกี่ยวกับยอดขายหรือราคา..."
            aria-label="ถาม AI"
            disabled={chatBusy}
          />
          <Button type="submit" variant="black small" disabled={chatBusy || !chatInput.trim()}>
            ส่ง
          </Button>
        </form>
        </>}
      </section>}
    </div>
  );
}
