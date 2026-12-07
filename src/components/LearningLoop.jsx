// components/LearningLoop.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// Port ครบทั้ง 4 คอมโพเนนท์หลักจาก branch learnning-loop (edumarket_learning_loop.html)
// 1) แบนเนอร์สรุปผลภาษาคน + 4 การ์ดการเงิน + หลอดภาพจุดคุ้มทุน (Break-Even Milestone Bar)
// 2) ยอดการขาย & การมองเห็นสินค้า (Visibility & Sales Funnel 4 ขั้น)
// 3) เช็คกลุ่มลูกค้า (SVG Circular Match Score Donut + กลุ่มเป้าหมาย vs กลุ่มใหม่)
// 4) AI Gemini วิเคราะห์ 3 การ์ด (Hybrid On-Demand + Cache) + กล่องแชทถาม-ตอบเชิงลึก
import { useEffect, useMemo, useRef, useState } from "react";
import { Q } from "../state/context.js";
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

function diagnoseProductAction(m, product) {
  const unit = m.unit || "ชิ้น";
  const stock = Number(product?.stock ?? 0);
  const isPreorder = Number(product?.leadDays || 0) > 0;

  if (!isPreorder && stock <= 2 && m.orderedQty > 0) {
    return {
      tone: "warn",
      tag: "สต็อกใกล้หมด",
      title: stock === 0 ? "สินค้าหมดสต็อกแล้ว ระวังเสียโอกาสขาย" : `เหลือสต็อกแค่ ${fmtUnit(stock, unit)}`,
      hint: "ลองเติมสต็อกเพิ่ม หรือขยับราคาขึ้นเล็กน้อยเพื่อเพิ่มกำไรต่อชิ้น",
    };
  }
  if (hasValue(m.breakEvenQty) && m.soldQty < m.breakEvenQty) {
    const remain = Math.max(1, m.breakEvenQty - m.soldQty);
    return {
      tone: "warn",
      tag: "เร่งจุดคุ้มทุน",
      title: `อีก ${fmtUnit(remain, unit)} จะผ่านจุดคุ้มทุน`,
      hint: "ลองจัดโปรโมชันส่วนลด หรือปรับราคาให้เพื่อนตัดสินใจสั่งง่ายขึ้น",
    };
  }
  if (hasValue(m.funnel.impressions) && m.funnel.impressions >= 15 && m.orderedQty <= 2) {
    return {
      tone: "info",
      tag: "ดันยอดสั่งซื้อ",
      title: `มีคนเห็น ${fmtNum(m.funnel.impressions)} ครั้ง แต่สั่งแค่ ${fmtUnit(m.orderedQty, unit)}`,
      hint: "ลูกค้าเห็นสินค้าแล้วแต่ยังไม่กดสั่ง ลองปรับราคาหรือเพิ่มโปรโมชันดึงดูด",
    };
  }
  if (hasValue(m.breakEvenQty) && m.soldQty >= m.breakEvenQty) {
    return {
      tone: "good",
      tag: "ต่อยอดกำไร",
      title: `ผ่านจุดคุ้มทุนแล้ว (+${fmtUnit(m.soldQty - m.breakEvenQty, unit)})`,
      hint: "ลองทดลองปรับราคาหรือเติมสต็อกเพิ่ม แล้วดูผลเทียบก่อน-หลังได้เลย",
    };
  }
  return {
    tone: "info",
    tag: "เริ่มทดลอง",
    title: "ลองปรับราคา สต็อก หรือโปรโมชัน แล้วดูผลจริง",
    hint: "ทุกครั้งที่ลองปรับ ระบบจะปักหมุดเทียบยอดก่อน-หลังให้อัตโนมัติ",
  };
}

const DEFAULT_QUICK_QUESTIONS = [
  "ทำไมยอดขายตอนนี้ถึงออกมาแบบนี้?",
  "จุดไหนที่ทำให้เสียโอกาสทำกำไร?",
  "สรุปแนวทางปรับปรุง 3 ข้อ",
];

const thaiShortDate = (iso) => {
  if (!iso) return MISSING_LABEL;
  try {
    return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  } catch {
    return iso;
  }
};

/** สัญลักษณ์ Gemini (4-point curved star) */
function GeminiMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="em-gemini-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4E86F7" />
          <stop offset="55%" stopColor="#7B6EF6" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.75 7.4 16.6 11.25 22 12C16.6 12.75 12.75 16.6 12 22C11.25 16.6 7.4 12.75 2 12C7.4 11.25 11.25 7.4 12 2Z"
        fill="url(#em-gemini-grad)"
      />
    </svg>
  );
}

function Val({ value, format = fmtNum, unit = "" }) {
  if (!hasValue(value)) return <span className="ll-missing">{MISSING_LABEL}</span>;
  return <span className="tabular">{unit ? fmtUnit(value, unit) : format(value)}</span>;
}

export function LearningLoop({ shop, initialProductId }) {
  const { data, dispatch, toast, setModal, user } = Q();
  const products = useMemo(() => data.products.filter((p) => p.shopId === shop.id), [data.products, shop.id]);
  const allRounds = useMemo(
    () => (data.sellingRounds || []).filter((r) => r.shopId === shop.id),
    [data.sellingRounds, shop.id],
  );

  const defaultProductId = useMemo(() => {
    if (initialProductId && products.some((p) => p.id === initialProductId)) return initialProductId;
    const withRound = products.find((p) => allRounds.some((r) => r.productId === p.id));
    return withRound?.id || products[0]?.id || "";
  }, [products, allRounds, initialProductId]);

  const [productId, setProductId] = useState(defaultProductId);
  useEffect(() => {
    if (!products.some((p) => p.id === productId)) {
      setProductId(defaultProductId);
    }
  }, [products, productId, defaultProductId]);

  const product = products.find((p) => p.id === productId);
  const existingRecord = useMemo(
    () =>
      allRounds
        .filter((r) => r.productId === productId)
        .sort((a, b) => Number(b.roundNo || 0) - Number(a.roundNo || 0))[0] || null,
    [allRounds, productId],
  );

  // อัปเดตข้อมูลแบบเรียลไทม์ต่อเนื่องโดยไม่ต้องเปิด/ปิดรอบ
  const liveRecord = useMemo(() => {
    if (!product) return null;
    if (existingRecord) {
      return {
        ...existingRecord,
        status: "active",
        price: hasValue(product.price) ? Number(product.price) : existingRecord.price,
      };
    }
    return {
      ...buildDefaultRoundFromProduct(product, 1),
      id: `live-${product.id}`,
      status: "active",
      startedAt: null,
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
    <div className="ll-wrap">
      {/* Page Title & Shop Meta */}
      <div className="ll-hero-head">
        <div>
          <h2 className="ll-hero-title">Learning Loop • วิเคราะห์ยอดขายเรียลไทม์</h2>
          <p className="ll-hero-sub">อัปเดตยอดขายจริง การมองเห็นสินค้า กลุ่มลูกค้า และคำแนะนำจาก AI Gemini ต่อเนื่อง</p>
        </div>
        <span className="ll-meta-pill tabular">
          <span className="ll-live-dot" aria-hidden="true" />
          ร้าน <strong>{shop.name}</strong> • อัปเดตสด
        </span>
      </div>

      {/* Floating Pill Product Switcher */}
      <div className="ll-product-bar" role="tablist" aria-label="เลือกสินค้าเพื่อดูผล Learning Loop">
        {products.map((p) => {
          const latest = allRounds
            .filter((r) => r.productId === p.id)
            .sort((a, b) => Number(b.roundNo || 0) - Number(a.roundNo || 0))[0];
          const modeLabel = latest ? saleModeLabel(latest.saleMode) : Number(p.leadDays || 0) > 0 ? "พรีออเดอร์" : "พร้อมขาย";
          const isActive = p.id === productId;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={"ll-pill-tab" + (isActive ? " active" : "")}
              onClick={() => setProductId(p.id)}
            >
              <span className="truncate">{p.name}</span>
              <span className="ll-pill-mode">{modeLabel}</span>
            </button>
          );
        })}
      </div>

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
        />
      )}
    </div>
  );
}

/** คำนวณข้อมูลผู้ซื้อจริง 100% จาก orders + users + classes (เพศ ช/ญ และระดับชั้น ม.1-ม.6) */
function computeRealBuyerDemographics(state, shopId, productId) {
  const userMap = new Map((state?.users || []).map((u) => [u.id, u]));
  const classMap = new Map((state?.classes || []).map((c) => [c.id, c.name || ""]));
  const seenBuyers = new Set();
  const genderCounts = { F: 0, M: 0, U: 0 };
  const gradeCounts = new Map();

  for (const o of state?.orders || []) {
    if (o.status === "cancelled") continue;
    if (shopId && o.shopId && o.shopId !== shopId) continue;
    if (!(o.items || []).some((it) => it.productId === productId)) continue;
    if (!o.buyer || seenBuyers.has(o.buyer)) continue;
    seenBuyers.add(o.buyer);

    const u = userMap.get(o.buyer);
    const g = u?.gender === "F" ? "F" : u?.gender === "M" ? "M" : "U";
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

  const knownGender = genderCounts.F + genderCounts.M;
  const femalePct = knownGender > 0 ? Math.round((genderCounts.F / knownGender) * 100) : 0;
  const malePct = knownGender > 0 ? 100 - femalePct : 0;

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
    unknownGenderCount: genderCounts.U,
    femalePct,
    malePct,
    grades,
  };
}

/** 4 คอมโพเนนท์หลักจาก branch learnning-loop (อัปเดตเรียลไทม์ต่อเนื่อง + วงจรลองปรับก่อน-หลัง) */
function LearningLoopSections({ shop, round, hasSavedRecord, product, state, user, setModal, dispatch, toast }) {
  const m = useMemo(() => deriveRoundMetrics(state, round, product), [state, round, product]);
  const realAudience = useMemo(
    () => (product ? computeRealBuyerDemographics(state, shop.id, product.id) : null),
    [state, shop.id, product],
  );
  const diagnosis = useMemo(() => diagnoseProductAction(m, product), [m, product]);
  const productExperiments = useMemo(
    () => (state.experiments || []).filter((e) => e.productId === product?.id),
    [state.experiments, product?.id],
  );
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
      capacityQty: round.preorderPlan?.capacityQty ?? null,
      bottleneck: round.preorderPlan?.bottleneck || null,
      demandReason: round.readyPlan?.demandReason || null,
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
    actuals: {
      producedQty: round.actuals?.producedQty ?? null,
      leftoverQty: round.actuals?.leftoverQty ?? null,
      actualTotalCost: round.actuals?.actualTotalCost ?? null,
      missedDemandCount: round.actuals?.missedDemandCount ?? null,
    },
    funnel: {
      impressions: m.funnel.impressions,
      inquiries: m.funnel.inquiries,
      convFromInq: m.funnel.convFromInq,
      insight: m.funnel.insight,
    },
    audienceCheck: realAudience
      ? {
          totalBuyers: realAudience.totalBuyers,
          femalePct: realAudience.femalePct,
          malePct: realAudience.malePct,
          grades: realAudience.grades,
        }
      : null,
    experiments: productExperiments.slice(0, 5).map((exp) => ({
      date: exp.createdAt,
      changes: (exp.changes || []).map((c) => `${c.label} ${c.before} -> ${c.after}`).join(", "),
      hypothesis: exp.hypothesis,
      note: exp.note || null,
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
      toast(json.source === "gemini" ? "วิเคราะห์ด้วย Gemini AI แล้ว" : "สรุปผลด้วยโค้ชอัตโนมัติแล้ว");
    } catch {
      toast("เชื่อมต่อ AI ไม่ได้ชั่วคราว แต่ข้อมูลตัวเลขทั้งหมดยังใช้งานได้ปกติ");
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
      if (!res.ok || !json.ok || !json.reply) throw new Error(json.error || "ส่งคำถามไม่สำเร็จ");
      setChatHistory([...nextHistory, { role: "ai", text: json.reply, source: json.source }]);
    } catch {
      setChatHistory([
        ...nextHistory,
        { role: "ai", text: "ขออภัย ตอนนี้เชื่อมต่อ AI ไม่ได้ชั่วคราว ลองกดถามใหม่อีกครั้งนะครับ", source: "local_coach" },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  // Support both new 3-card shape {strengths, watchouts, advice} and any legacy cached shape
  const cachedAi =
    localAi?.analysis && typeof localAi.analysis.strengths === "string"
      ? localAi
      : round.aiCoach?.analysis && typeof round.aiCoach.analysis.strengths === "string"
        ? round.aiCoach
        : null;
  const quickQuestions = cachedAi?.analysis?.quickQuestions?.length ? cachedAi.analysis.quickQuestions : DEFAULT_QUICK_QUESTIONS;

  // Circular Gender Donut math (Real Buyers)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const femalePct = realAudience?.femalePct ?? 0;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, femalePct)) / 100) * circumference;

  // Avoid overlapping pins on narrow screens when breakEvenPct and soldPct are close
  const pinsClose = Math.abs(m.soldPct - m.breakEvenPct) < 22;

  return (
    <div className="ll-sections">
      {/* =====================================================================
          โฟกัสตอนนี้: 1 จุดที่ควรลองปรับ + ปุ่มลงมือทำทันที (See -> Tweak -> Compare)
          ===================================================================== */}
      <section className={"card ll-action-card is-" + diagnosis.tone}>
        <div className="ll-action-top">
          <span className="ll-action-tag">1 จุดที่ควรลองปรับตอนนี้ • {diagnosis.tag}</span>
        </div>
        <div className="ll-action-copy">
          <h3>{diagnosis.title}</h3>
          <p>{diagnosis.hint}</p>
        </div>
        <div className="ll-action-btns">
          <Button variant="primary small" icon="edit" onClick={openEditProduct}>
            ลองปรับราคา / สต็อก
          </Button>
          <Button variant="outline small" icon="tag" onClick={() => setModal({ type: "promoForm", shopId: shop.id })}>
            สร้างโปรโมชัน
          </Button>
        </div>
      </section>

      {/* =====================================================================
          ส่วนที่ 1: สรุปยอดเรียลไทม์ & จุดคุ้มทุน (กระชับ ตัดข้อความซ้ำซ้อน)
          ===================================================================== */}
      <section className="card ll-card ll-clean-sec">
        <div className="ll-clean-head">
          <div className="ll-banner-pill">
            <span>{saleModeLabel(round.saleMode)}</span>
            {hasValue(m.breakEvenQty) && (
              <>
                <span aria-hidden="true">•</span>
                <span>{m.soldQty >= m.breakEvenQty ? "ผ่านจุดคุ้มทุนแล้ว" : `อีก ${fmtUnit(m.breakEvenQty - m.soldQty, m.unit)} คุ้มทุน`}</span>
              </>
            )}
          </div>
          <span className="ll-price-pill tabular">{fmtBaht(m.price)}/{m.unit}</span>
        </div>

        <div className="ll-kpi4">
          <div className="ll-kpi4-box">
            <span>ส่งมอบแล้ว</span>
            <strong className="tabular">{fmtNum(m.soldQty)} <small>{m.unit}</small></strong>
            <em className="tabular">สั่ง {fmtNum(m.orderedQty)}</em>
          </div>
          <div className="ll-kpi4-box">
            <span>รายรับ</span>
            <strong className="tabular">฿{fmtNum(m.revenue)}</strong>
          </div>
          <div className="ll-kpi4-box">
            <span>ต้นทุน</span>
            <strong className="tabular">
              {hasValue(m.totalCost) ? `฿${fmtNum(m.totalCost)}` : <span className="ll-missing">{MISSING_LABEL}</span>}
            </strong>
          </div>
          <div className={"ll-kpi4-box " + (hasValue(m.netProfit) && m.netProfit >= 0 ? "is-profit" : hasValue(m.netProfit) ? "is-loss" : "")}>
            <span>กำไรสุทธิ</span>
            <strong className="tabular">
              {hasValue(m.netProfit) ? `${m.netProfit > 0 ? "+" : ""}฿${fmtNum(m.netProfit)}` : <span className="ll-missing">{MISSING_LABEL}</span>}
            </strong>
          </div>
        </div>

        {hasValue(m.breakEvenQty) && (
          <div className="ll-be-simple">
            <div className="ll-be-simple-head tabular">
              <span>จุดคุ้มทุน <b>{fmtUnit(m.breakEvenQty, m.unit)}</b></span>
              <span>ส่งมอบ <b>{fmtUnit(m.soldQty, m.unit)}</b></span>
            </div>
            <div className="ll-be-simple-bar" role="img" aria-label={`จุดคุ้มทุน ${m.breakEvenQty} ส่งมอบ ${m.soldQty}`}>
              <div className="ll-be-simple-recover" style={{ width: `${m.breakEvenPct}%` }} />
              <div className="ll-be-simple-fill" style={{ width: `${Math.min(100, m.soldPct)}%` }} />
              <i className="ll-be-simple-mark" style={{ left: `${m.breakEvenPct}%` }} />
            </div>
            <div className="ll-be-simple-axis tabular">
              <span>0</span>
              <span>คุ้มทุน {fmtNum(m.breakEvenQty)}</span>
              <span>เป้า {hasValue(m.targetSales) ? fmtNum(m.targetSales) : fmtNum(m.barMax)} {m.unit}</span>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          ส่วนที่ 2: เส้นทางลูกค้า (Funnel แนวนอน 3 ขั้น อ่านง่ายใน 3 วินาที)
          ===================================================================== */}
      <section className="card ll-card ll-clean-sec">
        <div className="ll-clean-head">
          <h3>เส้นทางลูกค้า</h3>
          {hasValue(m.funnel.convFromInqNum) && (
            <span className="ll-conv-badge tabular">ปิดการขาย {m.funnel.convFromInq}</span>
          )}
        </div>

        <div className="ll-funnel-rows">
          <div className="ll-frow">
            <div className="ll-frow-head">
              <span>1. เห็นสินค้า</span>
              <strong className="tabular"><Val value={m.funnel.impressions} unit="ครั้ง" /></strong>
            </div>
            <div className="ll-frow-track">
              <i className="is-reach" style={{ width: hasValue(m.funnel.impressions) ? "100%" : "0%" }} />
            </div>
          </div>

          <div className="ll-frow">
            <div className="ll-frow-head">
              <span>2. สนใจ / ทักถาม</span>
              <strong className="tabular">
                <Val value={m.funnel.inquiries} unit="คน" />
                {hasValue(m.funnel.inquiriesPctNum) && <small> ({m.funnel.inquiriesPctNum}%)</small>}
              </strong>
            </div>
            <div className="ll-frow-track">
              <i className="is-engaged" style={{ width: `${hasValue(m.funnel.inquiriesPctNum) ? Math.max(8, Math.min(100, Math.round(m.funnel.inquiriesPctNum * 2.5))) : 0}%` }} />
            </div>
          </div>

          <div className="ll-frow">
            <div className="ll-frow-head">
              <span>3. สั่งซื้อจริง</span>
              <strong className="tabular">
                {fmtUnit(m.orderedQty, m.unit)}
                {hasValue(m.funnel.convFromInqNum) && <small> ({m.funnel.convFromInq})</small>}
              </strong>
            </div>
            <div className="ll-frow-track">
              <i className="is-sold" style={{ width: `${m.orderedQty > 0 ? Math.max(8, Math.min(100, m.soldPct)) : 0}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ส่วนที่ 3: กลุ่มผู้ซื้อจริง (เพศ ช/ญ + ระดับชั้น ม.1–ม.6 จาก orders จริง 100%)
          ===================================================================== */}
      <section className="card ll-card ll-clean-sec">
        <div className="ll-clean-head">
          <h3>ผู้ซื้อจริง (เพศ & ระดับชั้น)</h3>
          {realAudience && <span className="ll-conv-badge tabular">{realAudience.totalBuyers} คน</span>}
        </div>

        {realAudience ? (
          <div className="ll-real-aud">
            {/* Gender Split */}
            <div className="ll-aud-clean">
              <div className="ll-aud-donut-sm">
                <svg className="ll-donut-svg" viewBox="0 0 96 96" aria-hidden="true">
                  <circle cx="48" cy="48" r={radius} fill="none" stroke="#3b82f6" strokeOpacity="0.35" strokeWidth="10" />
                  {realAudience.knownGender > 0 && (
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="#ec4899"
                      strokeWidth="10"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div className="ll-donut-center">
                  <strong className="tabular">{realAudience.totalBuyers}</strong>
                  <span>คน</span>
                </div>
              </div>

              <div className="ll-aud-list">
                <div className="ll-aud-row">
                  <i className="ll-aud-dot is-female" />
                  <div className="ll-aud-text">
                    <div className="ll-aud-top">
                      <span>หญิง</span>
                      <b className="tabular">{realAudience.femaleCount} คน ({realAudience.femalePct}%)</b>
                    </div>
                  </div>
                </div>
                <div className="ll-aud-row">
                  <i className="ll-aud-dot is-male" />
                  <div className="ll-aud-text">
                    <div className="ll-aud-top">
                      <span>ชาย</span>
                      <b className="tabular">{realAudience.maleCount} คน ({realAudience.malePct}%)</b>
                    </div>
                  </div>
                </div>
                {realAudience.unknownGenderCount > 0 && (
                  <div className="ll-aud-row">
                    <i className="ll-aud-dot is-unknown" />
                    <div className="ll-aud-text">
                      <div className="ll-aud-top">
                        <span>ไม่ระบุเพศ</span>
                        <b className="tabular">{realAudience.unknownGenderCount} คน</b>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Grade Breakdown (ม.1–ม.6 / ครู) */}
            <div className="ll-grade-bars">
              {realAudience.grades.map((gr) => (
                <div className="ll-frow" key={gr.label}>
                  <div className="ll-frow-head">
                    <span>{gr.label}</span>
                    <strong className="tabular">
                      {gr.count} คน <small>({gr.pct}%)</small>
                    </strong>
                  </div>
                  <div className="ll-frow-track">
                    <i className="is-sold" style={{ width: `${Math.max(8, gr.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="ll-audience-empty">
            <span className="ll-missing">ยังไม่มีข้อมูลผู้ซื้อ</span>
          </div>
        )}
      </section>

      {/* =====================================================================
          ส่วนที่ 4: AI Gemini วิเคราะห์ผล 3 การ์ด & ถาม-ตอบเชิงลึก
          ===================================================================== */}
      <section className="card ll-card ll-ai-section" aria-label="AI Gemini วิเคราะห์ผลและถามตอบ">
        <div className="ll-ai-head">
          <div className="ll-ai-title">
            <span className="ll-ai-badge" aria-hidden="true">
              <GeminiMark size={20} />
            </span>
            <div>
              <strong className="ll-ai-heading">
                วิเคราะห์ยอดขาย & ถาม-ตอบเชิงลึก
                <span className="ll-gemini-pill">
                  <GeminiMark size={12} />
                  Gemini
                </span>
              </strong>
              <small className="muted">วิเคราะห์จากตัวเลขจริงแบบเรียลไทม์ของ {product?.name}</small>
            </div>
          </div>
          <Button
            type="button"
            variant={cachedAi ? "outline small" : "black small"}
            disabled={aiBusy}
            onClick={() => runAnalysis(Boolean(cachedAi))}
          >
            {aiBusy ? "กำลังวิเคราะห์…" : cachedAi ? "วิเคราะห์ใหม่" : "ให้ AI ช่วยวิเคราะห์"}
          </Button>
        </div>

        {/* 3 Analysis Cards */}
        {cachedAi ? (
          <>
            <div className="ll-ai-3grid">
              <div className="ll-ai-box is-good">
                <small>จุดแข็งที่ทำได้ดี</small>
                <p>{cachedAi.analysis.strengths}</p>
              </div>
              <div className="ll-ai-box is-warn">
                <small>จุดที่ควรระวัง / โอกาสที่หลุดมือ</small>
                <p>{cachedAi.analysis.watchouts}</p>
              </div>
              <div className="ll-ai-box is-advice">
                <small>คำแนะนำจาก Gemini</small>
                <p>{cachedAi.analysis.advice}</p>
              </div>
            </div>
            <div className="ll-ai-foot">
              <span className="ll-ai-source">
                <GeminiMark size={13} />
                {cachedAi.source === "gemini"
                  ? `วิเคราะห์โดย Gemini (${cachedAi.model})`
                  : "โหมดโค้ชอัตโนมัติ (ออฟไลน์ / Fallback)"}
              </span>
              {cachedAi.generatedAt && <span>{thaiShortDate(cachedAi.generatedAt)}</span>}
            </div>
          </>
        ) : (
          <div className="ll-ai-idle">
            <p>กดปุ่ม <strong>“ให้ AI ช่วยวิเคราะห์”</strong> ด้านบนเพื่อสรุปจุดแข็ง จุดที่ควรระวัง และคำแนะนำจากตัวเลขจริง</p>
          </div>
        )}

        {/* Interactive AI Gemini Q&A Chat Box */}
        <div className="ll-chat-block">
          <div className="ll-chat-head">
            <strong>ถาม AI Gemini เกี่ยวกับยอดขายนี้</strong>
            <div className="ll-quick-qs">
              {quickQuestions.map((qq) => (
                <button
                  key={qq}
                  type="button"
                  className="ll-quick-q"
                  disabled={chatBusy}
                  onClick={() => askGemini(qq)}
                >
                  {qq}
                </button>
              ))}
            </div>
          </div>

          {(chatHistory.length > 0 || chatBusy) && (
            <div className="ll-chat-log" role="log" aria-live="polite">
              {chatHistory.map((msg, idx) => (
                <div className={"ll-chat-row " + (msg.role === "user" ? "is-user" : "is-ai")} key={idx}>
                  <div className="ll-chat-bubble">
                    {msg.role === "ai" && (
                      <span className="ll-chat-sender">
                        <GeminiMark size={12} /> AI Gemini
                      </span>
                    )}
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}
              {chatBusy && (
                <div className="ll-chat-row is-ai">
                  <div className="ll-chat-bubble is-typing">
                    <GeminiMark size={12} /> กำลังวิเคราะห์ข้อมูลของ {product?.name}…
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          <form
            className="ll-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              askGemini(chatInput);
            }}
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="พิมพ์คำถามที่อยากให้ AI Gemini ช่วยวิเคราะห์ เช่น ถ้าขายหมดทุกชิ้นจะได้กำไรกี่บาท..."
              aria-label="ถาม AI Gemini เกี่ยวกับรอบขายนี้"
              disabled={chatBusy}
            />
            <Button type="submit" variant="black small" disabled={chatBusy || !chatInput.trim()}>
              ส่งคำถาม
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
