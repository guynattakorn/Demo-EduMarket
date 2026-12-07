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

const DEFAULT_QUICK_QUESTIONS = [
  "ทำไมยอดขายรอบนี้ถึงออกมาแบบนี้?",
  "จุดไหนที่ทำให้เสียโอกาสทำกำไร?",
  "สรุปบทเรียนสั้นๆ 3 ข้อสำหรับรอบหน้า",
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
  const { data, dispatch, toast } = Q();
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
  const productRounds = useMemo(
    () =>
      allRounds
        .filter((r) => r.productId === productId)
        .sort((a, b) => Number(b.roundNo || 0) - Number(a.roundNo || 0)),
    [allRounds, productId],
  );

  const [roundId, setRoundId] = useState(productRounds[0]?.id || "");
  useEffect(() => {
    if (!productRounds.some((r) => r.id === roundId)) {
      setRoundId(productRounds[0]?.id || "");
    }
  }, [productRounds, roundId]);

  const round = productRounds.find((r) => r.id === roundId) || productRounds[0] || null;

  if (!products.length) {
    return (
      <EmptyState icon="chart" hint="เพิ่มสินค้าในร้านก่อนเพื่อเริ่มติดตามและวิเคราะห์ผลรอบขาย">
        ยังไม่มีสินค้าสำหรับสรุปผล
      </EmptyState>
    );
  }

  return (
    <div className="ll-wrap">
      {/* Page Title & Shop Meta */}
      <div className="ll-hero-head">
        <div>
          <h2 className="ll-hero-title">Learning Loop • วิเคราะห์ผลรอบการขาย</h2>
          <p className="ll-hero-sub">สรุปยอดขายจริง การมองเห็นสินค้า ความตรงกลุ่มเป้าหมาย และคำแนะนำจาก AI Gemini</p>
        </div>
        {round && (
          <span className="ll-meta-pill tabular">
            ร้าน <strong>{shop.name}</strong> • รอบที่ {round.roundNo} ({round.id})
          </span>
        )}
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

      {/* Round Switcher or Start Round 1 */}
      {!round ? (
        <section className="card ll-empty-card">
          <h3>ยังไม่มีรอบขายของ “{product?.name}”</h3>
          <p className="muted">เริ่มเปิดรอบขายแรกจากข้อมูลสินค้าปัจจุบัน เพื่อแสดงกรวยการขาย หลอดจุดคุ้มทุน และวิเคราะห์ด้วย AI Gemini</p>
          <Button
            variant="black"
            icon="plus"
            onClick={() => {
              const created = buildDefaultRoundFromProduct(product, 1);
              dispatch({ type: "ROUND_CREATE", round: created });
              setRoundId(created.id);
              toast("เปิดรอบขายที่ 1 แล้ว");
            }}
          >
            เริ่มรอบขายที่ 1
          </Button>
        </section>
      ) : (
        <>
          {productRounds.length > 1 && (
            <div className="ll-round-tabs" role="tablist" aria-label="เลือกรอบขาย">
              {productRounds.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={r.id === round.id}
                  className={"ll-round-tab" + (r.id === round.id ? " active" : "")}
                  onClick={() => setRoundId(r.id)}
                >
                  รอบที่ {r.roundNo}
                  {r.status === "active" && <span className="ll-live-dot" aria-label="รอบปัจจุบัน" />}
                </button>
              ))}
            </div>
          )}

          <LearningLoopSections key={round.id} round={round} product={product} state={data} dispatch={dispatch} toast={toast} />
        </>
      )}
    </div>
  );
}

/** 4 คอมโพเนนท์หลักจาก branch learnning-loop */
function LearningLoopSections({ round, product, state, dispatch, toast }) {
  const m = useMemo(() => deriveRoundMetrics(state, round, product), [state, round, product]);
  const [aiBusy, setAiBusy] = useState(false);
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
    audienceCheck: m.audienceCheck
      ? {
          matchScore: m.audienceCheck.matchScore,
          targetLabel: m.audienceCheck.targetSide?.label,
          newLabel: m.audienceCheck.newSide?.label,
        }
      : null,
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
      dispatch({ type: "ROUND_SAVE_AI_COACH", roundId: round.id, aiCoach: json });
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
  const cachedAi = round.aiCoach?.analysis && typeof round.aiCoach.analysis.strengths === "string" ? round.aiCoach : null;
  const quickQuestions = cachedAi?.analysis?.quickQuestions?.length ? cachedAi.analysis.quickQuestions : DEFAULT_QUICK_QUESTIONS;

  // Circular Match Score Donut math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const matchScore = m.audienceCheck?.matchScore ?? 0;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, matchScore)) / 100) * circumference;

  // Avoid overlapping pins on narrow screens when breakEvenPct and soldPct are close
  const pinsClose = Math.abs(m.soldPct - m.breakEvenPct) < 22;

  return (
    <div className="ll-sections">
      {/* =====================================================================
          ส่วนที่ 1: แบนเนอร์สรุปผลภาษาคน & ตัวเลขการเงิน + หลอดภาพจุดคุ้มทุน
          ===================================================================== */}
      <section className={"card ll-banner-card is-" + m.bannerTone}>
        <div className="ll-banner-top">
          <div className="ll-banner-pill">
            <span>สรุปผลรอบที่ {round.roundNo}</span>
            <span aria-hidden="true">•</span>
            <span>{saleModeLabel(round.saleMode)}</span>
          </div>
          <span className="ll-price-pill tabular">
            ราคาขาย {fmtBaht(m.price)}/{m.unit}
          </span>
        </div>

        {m.diffs.length > 0 && (
          <div className="ll-snapshot-banner" role="note">
            <Icon name="info" size={15} />
            <div>
              <strong>มีการปรับแผนระหว่างรอบ</strong> (เทียบ ณ กดลงขาย):{" "}
              {m.diffs.map((d, i) => (
                <span key={d.key} className="tabular">
                  {i > 0 ? " · " : ""}
                  {d.label} <s>{d.before}</s> → <b>{d.after}</b>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="ll-banner-copy">
          <h3>{m.bannerTitle}</h3>
          <p>{m.bannerSub}</p>
        </div>

        {/* 4 Financial KPI Cards */}
        <div className="ll-fin-grid">
          <div className="ll-fin-card">
            <span className="ll-fin-label">ส่งมอบจริง vs เป้า</span>
            <strong className="ll-fin-val tabular">
              {fmtNum(m.soldQty)} <small>{m.unit}</small>
            </strong>
            <span className="ll-fin-sub tabular">
              สั่งซื้อ {fmtUnit(m.orderedQty, m.unit)} • เป้า {hasValue(m.targetSales) ? fmtUnit(m.targetSales, m.unit) : MISSING_LABEL}
            </span>
          </div>

          <div className="ll-fin-card">
            <span className="ll-fin-label">รายรับรวมรอบนี้</span>
            <strong className="ll-fin-val tabular">
              {fmtNum(m.revenue)} <small>บาท</small>
            </strong>
            <span className="ll-fin-sub tabular">
              {fmtUnit(m.soldQty, m.unit)} × {fmtBaht(m.price)}/{m.unit}
            </span>
          </div>

          <div className="ll-fin-card">
            <span className="ll-fin-label">{m.costIsActual ? "ต้นทุนรวมที่จ่ายจริง" : "ต้นทุนรวม (ประมาณจากแผน)"}</span>
            <strong className="ll-fin-val tabular">
              {hasValue(m.totalCost) ? (
                <>
                  {fmtNum(m.totalCost)} <small>บาท</small>
                </>
              ) : (
                <span className="ll-missing">{MISSING_LABEL}</span>
              )}
            </strong>
            <span className="ll-fin-sub tabular">{m.costDetail}</span>
          </div>

          <div className={"ll-fin-card " + (hasValue(m.netProfit) && m.netProfit >= 0 ? "is-profit" : hasValue(m.netProfit) ? "is-loss" : "")}>
            <span className="ll-fin-label">กำไรสุทธิรอบนี้</span>
            <strong className="ll-fin-val tabular">
              {hasValue(m.netProfit) ? (
                <>
                  {m.netProfit > 0 ? "+" : ""}
                  {fmtNum(m.netProfit)} <small>บาท</small>
                </>
              ) : (
                <span className="ll-missing">{MISSING_LABEL}</span>
              )}
            </strong>
            <span className="ll-fin-sub tabular">
              {hasValue(m.profitDiffFromBE)
                ? `${m.profitDiffFromBE >= 0 ? "ผ่านจุดคุ้มทุน +" : "ต่ำกว่าจุดคุ้มทุน "}${fmtUnit(Math.abs(m.profitDiffFromBE), m.unit)}${
                    hasValue(m.profitMarginPct) ? ` (กำไร ${m.profitMarginPct}%)` : ""
                  }`
                : MISSING_LABEL}
            </span>
          </div>
        </div>

        {/* Visual Break-Even Milestone Bar */}
        <div className="ll-milestone">
          <div className="ll-milestone-head">
            <strong>หลอดภาพจุดคุ้มทุน & ระยะทำกำไร</strong>
            <span className="ll-milestone-badge tabular">{m.milestoneSummary}</span>
          </div>

          <div className={"ll-milestone-stage" + (pinsClose ? " is-tight" : "")}>
            {hasValue(m.breakEvenQty) && (
              <div className="ll-pin is-be" style={{ left: `${m.breakEvenPct}%` }}>
                <span className="tabular">จุดคุ้มทุน {fmtUnit(m.breakEvenQty, m.unit)}</span>
                <i />
              </div>
            )}
            <div className="ll-pin is-sold" style={{ left: `${m.soldPct}%` }}>
              <span className="tabular">ส่งมอบ {fmtUnit(m.soldQty, m.unit)}</span>
              <i />
            </div>

            <div className="ll-zone-bar" role="img" aria-label={`จุดคุ้มทุน ${m.breakEvenQty ?? "-"} และส่งมอบจริง ${m.soldQty} ${m.unit}`}>
              <div className="ll-zone is-recover" style={{ width: `${m.breakEvenPct}%` }}>
                {m.breakEvenPct >= 26 ? "ช่วงถอนทุนคืน" : ""}
              </div>
              <div className="ll-zone is-profit" style={{ width: `${100 - m.breakEvenPct}%` }}>
                {100 - m.breakEvenPct >= 26 ? "โซนทำกำไร" : ""}
              </div>
            </div>

            <div className="ll-zone-axis tabular">
              <span>0 {m.unit}</span>
              <span>เป้า {hasValue(m.targetSales) ? fmtUnit(m.targetSales, m.unit) : "—"}</span>
              <span>แผน {hasValue(m.actualQty) ? fmtUnit(m.actualQty, m.unit) : fmtUnit(m.barMax, m.unit)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ส่วนที่ 2: ยอดการขาย & การมองเห็นสินค้า (Visibility & Sales Funnel)
          ===================================================================== */}
      <section className="card ll-card">
        <div className="ll-section-head">
          <div>
            <h3>ยอดการขาย & การมองเห็นสินค้า (Visibility & Sales Funnel)</h3>
            <p className="muted">วัดผลตั้งแต่จำนวนครั้งที่ลูกค้าเห็นสินค้า การสนใจ/ทักถาม ไปจนถึงปิดการขายจริง</p>
          </div>
          {hasValue(m.funnel.convFromInqNum) && (
            <span className="ll-conv-badge tabular">ปิดการขาย {m.funnel.convFromInq} จากคนสนใจ</span>
          )}
        </div>

        <div className="ll-funnel-grid">
          <div className="ll-funnel-step">
            <div className="ll-funnel-top">
              <span>การมองเห็นสินค้า (Reach)</span>
              <span className="ll-mini-tag">100%</span>
            </div>
            <strong className="ll-funnel-val tabular">
              <Val value={m.funnel.impressions} unit="ครั้ง" />
            </strong>
            <div className="ll-funnel-bar">
              <i className="is-reach" style={{ width: hasValue(m.funnel.impressions) ? "100%" : "0%" }} />
            </div>
            <small>{m.funnel.impressionsNote}</small>
          </div>

          <div className="ll-funnel-step">
            <div className="ll-funnel-top">
              <span>สนใจทักถาม / แวะดู</span>
              <span className="ll-mini-tag is-lime tabular">
                {hasValue(m.funnel.inquiriesPctNum) ? `${m.funnel.inquiriesPctNum}%` : "—"}
              </span>
            </div>
            <strong className="ll-funnel-val tabular">
              <Val value={m.funnel.inquiries} unit="คน" />
            </strong>
            <div className="ll-funnel-bar">
              <i
                className="is-engaged"
                style={{ width: `${hasValue(m.funnel.inquiriesPctNum) ? Math.min(100, Math.round(m.funnel.inquiriesPctNum * 3)) : 0}%` }}
              />
            </div>
            <small className="tabular">{m.funnel.inquiriesPct}</small>
          </div>

          <div className="ll-funnel-step is-highlight">
            <div className="ll-funnel-top">
              <span>ปิดการขายจริง (Sold)</span>
              {hasValue(m.funnel.targetPct) && <span className="ll-mini-tag is-emerald tabular">{m.funnel.targetPct}% ของเป้า</span>}
            </div>
            <strong className="ll-funnel-val tabular">{m.funnel.soldQtyText}</strong>
            <div className="ll-funnel-bar">
              <i className="is-sold" style={{ width: `${m.soldPct}%` }} />
            </div>
            <small className="tabular">{m.funnel.soldSubText}</small>
          </div>

          <div className="ll-funnel-step">
            <div className="ll-funnel-top">
              <span>อัตราปิดการขาย</span>
              {hasValue(m.funnel.convFromInqNum) && (
                <span className="ll-mini-tag is-emerald">{m.funnel.convFromInqNum >= 20 ? "สูงกว่าเกณฑ์" : "กำลังเก็บข้อมูล"}</span>
              )}
            </div>
            <strong className="ll-funnel-val is-emerald tabular">{m.funnel.convFromInq}</strong>
            <div className="ll-funnel-bar">
              <i
                className="is-conv"
                style={{ width: `${hasValue(m.funnel.convFromInqNum) ? Math.min(100, m.funnel.convFromInqNum) : 0}%` }}
              />
            </div>
            <small className="tabular">{m.funnel.convFromImp}</small>
          </div>
        </div>

        <div className="ll-insight-callout">
          <Icon name="search" size={16} />
          <div>
            <strong>วิเคราะห์ช่องทางขาย:</strong> {m.funnel.insight}
          </div>
        </div>
      </section>

      {/* =====================================================================
          ส่วนที่ 3: เช็คกลุ่มลูกค้า: ตรงกับเป้าหมายที่ตั้งไว้ไหม?
          ===================================================================== */}
      <section className="card ll-card">
        <div className="ll-section-head">
          <div>
            <h3>เช็คกลุ่มลูกค้า: ตรงกับเป้าหมายที่ตั้งไว้ไหม?</h3>
            <p className="muted">เปรียบเทียบกลุ่มลูกค้าที่วางแผนไว้กับผู้ซื้อจริงในรอบที่ {round.roundNo}</p>
          </div>
        </div>

        {m.audienceCheck ? (
          <div className="ll-audience-grid">
            {/* Circular Match Score Donut Gauge */}
            <div className="ll-donut-card">
              <div className="ll-donut-wrap">
                <svg className="ll-donut-svg" viewBox="0 0 96 96" aria-hidden="true">
                  <circle cx="48" cy="48" r={radius} fill="none" stroke="#dce6dc" strokeWidth="9" />
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="var(--success)"
                    strokeWidth="9"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="ll-donut-center">
                  <strong className="tabular">{matchScore}%</strong>
                  <span>ตรงเป้าหมาย</span>
                </div>
              </div>
              <div className="ll-donut-copy">
                <small>คะแนนความตรงกลุ่มเป้าหมาย</small>
                <strong>{matchScore >= 80 ? "ตรงตามแผนระดับสูง" : matchScore >= 60 ? "ตรงตามแผนปานกลาง" : "เริ่มพบกลุ่มลูกค้าใหม่"}</strong>
                <p>ลูกค้าส่วนใหญ่ตรงกับกลุ่มที่วางแผนไว้ และมีกลุ่มใหม่สนใจเพิ่ม</p>
              </div>
            </div>

            {/* 2-Column Comparison */}
            <div className="ll-seg-pair">
              <div className="ll-seg-card is-target">
                <div className="ll-seg-top">
                  <span>กลุ่มลูกค้าเป้าหมายที่ตั้งไว้</span>
                  <b className="ll-seg-badge is-emerald">{m.audienceCheck.targetSide?.statusBadge}</b>
                </div>
                <strong>{m.audienceCheck.targetSide?.label}</strong>
                <div className="ll-seg-stat is-emerald tabular">{m.audienceCheck.targetSide?.soldText}</div>
                <p>{m.audienceCheck.targetSide?.detail}</p>
              </div>

              <div className="ll-seg-card is-new">
                <div className="ll-seg-top">
                  <span>กลุ่มลูกค้าใหม่ที่ค้นพบเพิ่ม</span>
                  <b className="ll-seg-badge is-amber">{m.audienceCheck.newSide?.statusBadge}</b>
                </div>
                <strong>{m.audienceCheck.newSide?.label}</strong>
                <div className="ll-seg-stat is-amber tabular">{m.audienceCheck.newSide?.soldText}</div>
                <p>{m.audienceCheck.newSide?.detail}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="ll-audience-empty">
            <span className="ll-missing">{MISSING_LABEL}</span>
            <p className="muted">
              {round.targetAudience
                ? `กลุ่มเป้าหมายที่ตั้งไว้: "${round.targetAudience}" — ยังไม่มีการจำแนกกลุ่มผู้ซื้อจริงของรอบนี้`
                : "ยังไม่ได้ระบุกลุ่มเป้าหมายและข้อมูลผู้ซื้อจริงของรอบนี้"}
            </p>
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
                วิเคราะห์ผลรอบการขาย & ถาม-ตอบเชิงลึก
                <span className="ll-gemini-pill">
                  <GeminiMark size={12} />
                  Gemini
                </span>
              </strong>
              <small className="muted">วิเคราะห์จากตัวเลขจริงของ {product?.name} • แคชผลไว้กับรอบไม่เปลืองโควตา</small>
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
            <p>กดปุ่ม <strong>“ให้ AI ช่วยวิเคราะห์”</strong> ด้านบนเพื่อสรุปจุดแข็ง จุดที่ควรระวัง และคำแนะนำรอบถัดไปจากตัวเลขจริงของรอบนี้</p>
          </div>
        )}

        {/* Interactive AI Gemini Q&A Chat Box */}
        <div className="ll-chat-block">
          <div className="ll-chat-head">
            <strong>ถาม AI Gemini เกี่ยวกับผลรอบนี้</strong>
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
