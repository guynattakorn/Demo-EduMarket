// components/LearningLoop.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// Learning Loop รายรอบขาย: 1) ก่อนขาย (แผน+เหตุผล+Snapshot) -> 2) หลังขาย (สั่ง vs ส่งมอบ + ผลจริง) -> 3) รอบถัดไป (What-If + บันทึกแผน)
import { useEffect, useMemo, useState } from "react";
import { Q } from "../state/context.js";
import { Button, EmptyState, Icon } from "./ui.jsx";
import {
  MISSING_LABEL,
  buildDefaultRoundFromProduct,
  buildRoundPrompt,
  computeCostSummary,
  computeRoundOrders,
  fmtBaht,
  fmtNum,
  fmtUnit,
  hasValue,
  parseNullableNumber,
  saleModeLabel,
  simulatePreorderPlan,
  simulateReadyPlan,
  snapshotDiffs,
  unitDetailOf,
  unitLabelOf,
} from "../lib/learning-loop.js";

const FOCUS_OPTIONS = [
  { id: "quantity", label: "ปรับจำนวนเตรียม / เพดาน" },
  { id: "price", label: "ปรับราคาขาย" },
  { id: "bottleneck", label: "แก้คอขวดการผลิต" },
  { id: "unit", label: "ปรับหน่วยขาย (ชิ้น/แพ็ก)" },
  { id: "keep", label: "คงแผนเดิมเพื่อวัดซ้ำ" },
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

/** แสดงค่าตัวเลขหรือป้าย "ยังไม่มีข้อมูล" (แยก 0 จริงออกจาก null ชัดเจน) */
function Val({ value, format = fmtNum, unit = "" }) {
  if (!hasValue(value)) {
    return <span className="ll-missing">{MISSING_LABEL}</span>;
  }
  return <span className="tabular">{unit ? fmtUnit(value, unit) : format(value)}</span>;
}

export function LearningLoop({ shop, initialProductId = null }) {
  const { data, user, dispatch, toast } = Q();
  const products = useMemo(() => data.products.filter((p) => p.shopId === shop.id), [data.products, shop.id]);
  const allRounds = useMemo(
    () => (data.sellingRounds || []).filter((r) => r.shopId === shop.id),
    [data.sellingRounds, shop.id],
  );

  // เลือกสินค้าเริ่มต้นที่มีรอบขายอยู่แล้วก่อน
  const defaultProductId = useMemo(() => {
    const withRound = products.find((p) => allRounds.some((r) => r.productId === p.id));
    return withRound?.id || products[0]?.id || "";
  }, [products, allRounds]);

  // เปิดมาจากหน้าวิเคราะห์: เริ่มที่สินค้าชิ้นเดียวกัน
  const [productId, setProductId] = useState(initialProductId && products.some((p) => p.id === initialProductId) ? initialProductId : defaultProductId);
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
  const [compareMode, setCompareMode] = useState(false);

  useEffect(() => {
    if (!productRounds.some((r) => r.id === roundId)) {
      setRoundId(productRounds[0]?.id || "");
    }
    if (productRounds.length < 2) setCompareMode(false);
  }, [productRounds, roundId]);

  const round = productRounds.find((r) => r.id === roundId) || productRounds[0] || null;

  if (!products.length) {
    return <EmptyState>ยังไม่มีสินค้าในร้าน เพิ่มสินค้าก่อนเริ่มสรุปรอบขาย</EmptyState>;
  }

  return (
    <div className="ll-wrap">
      {/* 1. Product Picker */}
      <div className="ll-product-bar" role="tablist" aria-label="เลือกสินค้าเพื่อดูสรุปรอบขาย">
        {products.map((p) => {
          const count = allRounds.filter((r) => r.productId === p.id).length;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === productId}
              className={"ll-prod-chip" + (p.id === productId ? " active" : "")}
              onClick={() => {
                setProductId(p.id);
                setCompareMode(false);
              }}
            >
              <span className="truncate">{p.name}</span>
              {count > 0 && <b className="ll-prod-count tabular">{count}</b>}
            </button>
          );
        })}
      </div>

      {/* 2. Round Switcher or Start First Round */}
      {!round ? (
        <section className="card ll-empty-card">
          <h3>ยังไม่มีแผนรอบขายของ “{product?.name}”</h3>
          <p className="muted">
            เริ่มเก็บรอบขายแรกจากข้อมูลสินค้าปัจจุบัน เพื่อเทียบแผนก่อนขายกับผลลัพธ์จริงและออกแบบรอบถัดไป
          </p>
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
          <div className="ll-round-bar">
            <div className="ll-round-tabs" role="tablist" aria-label="เลือกรอบขาย">
              {productRounds.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={!compareMode && r.id === round.id}
                  className={"ll-round-tab" + (!compareMode && r.id === round.id ? " active" : "")}
                  onClick={() => {
                    setRoundId(r.id);
                    setCompareMode(false);
                  }}
                >
                  รอบ {r.roundNo}
                  {r.status === "active" && <span className="ll-live-dot" aria-label="รอบปัจจุบัน" />}
                </button>
              ))}
            </div>
            {productRounds.length >= 2 && (
              <button
                type="button"
                className={"ll-compare-btn" + (compareMode ? " active" : "")}
                aria-pressed={compareMode}
                onClick={() => setCompareMode((v) => !v)}
              >
                เทียบข้ามรอบ
              </button>
            )}
          </div>

          {compareMode ? (
            <CrossRoundCompare rounds={productRounds} state={data} onSelect={(id) => { setRoundId(id); setCompareMode(false); }} />
          ) : (
            <RoundDetail
              key={round.id}
              round={round}
              product={product}
              state={data}
              user={user}
              dispatch={dispatch}
              toast={toast}
              onCreatedNext={(nextRoundId) => setRoundId(nextRoundId)}
            />
          )}
        </>
      )}
    </div>
  );
}

/** มุมมองเทียบข้ามรอบ (รอบ 1 vs รอบ 2 ...) */
function CrossRoundCompare({ rounds, state, onSelect }) {
  const ordered = [...rounds].sort((a, b) => Number(a.roundNo) - Number(b.roundNo));
  return (
    <section className="card ll-card">
      <div className="ll-card-head">
        <div>
          <h2>เทียบผลข้ามรอบขาย ({ordered.length} รอบ)</h2>
          <span className="ll-step-tag">ประวัติการทดลองของสินค้านี้ เรียงตามรอบ</span>
        </div>
      </div>
      <div className="ll-compare-list">
        {ordered.map((r) => {
          const unit = unitLabelOf(r);
          const orders = computeRoundOrders(state, r);
          const plannedQty = r.saleMode === "preorder" ? r.preorderPlan?.bookingCap : r.readyPlan?.preparedQty;
          const focusLabel = FOCUS_OPTIONS.find((f) => f.id === r.nextExperiment?.focus)?.label;
          return (
            <article className="ll-compare-row" key={r.id}>
              <div className="ll-compare-top">
                <div className="ll-compare-title">
                  <strong>
                    รอบ {r.roundNo} · {saleModeLabel(r.saleMode)}
                  </strong>
                  <span className={"ll-status-pill" + (r.status === "active" ? " is-active" : "")}>
                    {r.status === "active" ? "กำลังขาย" : "ปิดรอบแล้ว"}
                  </span>
                </div>
                <button type="button" className="ll-link-btn" onClick={() => onSelect(r.id)}>
                  ดูรายละเอียด ›
                </button>
              </div>

              <div className="ll-compare-grid">
                <div>
                  <small>ราคาขาย</small>
                  <b><Val value={r.price} format={fmtBaht} /></b>
                </div>
                <div>
                  <small>{r.saleMode === "preorder" ? "เพดานรับจอง" : "เตรียมขาย"}</small>
                  <b><Val value={plannedQty} unit={unit} /></b>
                </div>
                <div>
                  <small>สั่งซื้อ / ส่งมอบ</small>
                  <b className="tabular">
                    {fmtNum(orders.orderedUnits)} / {fmtNum(orders.deliveredUnits)} {unit}
                  </b>
                </div>
                <div>
                  <small>ของเหลือจริง</small>
                  <b><Val value={r.actuals?.leftoverQty} unit={unit} /></b>
                </div>
              </div>

              {r.nextExperiment?.reason && (
                <p className="ll-compare-note">
                  <strong>สิ่งที่ได้เรียนรู้ไปใช้รอบถัดไป{focusLabel ? ` (${focusLabel})` : ""}:</strong> {r.nextExperiment.reason}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** รายละเอียด Learning Loop 3 ขั้นของรอบที่เลือก */
function RoundDetail({ round, product, state, user, dispatch, toast, onCreatedNext }) {
  const unit = unitLabelOf(round);
  const cost = useMemo(() => computeCostSummary(round), [round]);
  const orders = useMemo(() => computeRoundOrders(state, round), [state, round]);
  const diffs = useMemo(() => snapshotDiffs(round), [round]);
  const promptText = useMemo(() => buildRoundPrompt(round, cost, orders), [round, cost, orders]);

  // --- Hybrid AI Coach (On-Demand + Cached on round.aiCoach) ---
  const [aiBusy, setAiBusy] = useState(false);
  const runAiCoach = async (forceRefresh = false) => {
    setAiBusy(true);
    try {
      const payload = {
        roundId: round.id,
        roundNo: round.roundNo,
        productName: product?.name || "สินค้า",
        saleMode: round.saleMode,
        unitLabel: unit,
        piecesPerPack: round.piecesPerPack ?? null,
        targetAudience: round.targetAudience || null,
        plan:
          round.saleMode === "preorder"
            ? {
                price: round.price,
                capacityQty: round.preorderPlan?.capacityQty ?? null,
                bookingCap: round.preorderPlan?.bookingCap ?? null,
                bottleneck: round.preorderPlan?.bottleneck || null,
                prepDays: round.preorderPlan?.prepDays ?? null,
              }
            : {
                price: round.price,
                expectedDemand: round.readyPlan?.expectedDemand ?? null,
                demandReason: round.readyPlan?.demandReason || null,
                uncertaintyPct: round.readyPlan?.uncertaintyPct ?? null,
                preparedQty: round.readyPlan?.preparedQty ?? null,
              },
        snapshotDiffs: diffs,
        cost: {
          variablePerUnit: cost.variablePerUnit,
          fixedCost: cost.fixedCost,
          contributionPerUnit: cost.contributionPerUnit,
          breakEvenUnits: cost.breakEvenUnits,
          costsChecked: cost.costsChecked,
        },
        orders: {
          orderedUnits: orders.orderedUnits,
          deliveredUnits: orders.deliveredUnits,
          pendingUnits: orders.pendingUnits,
          deliveredRevenue: orders.deliveredRevenue,
        },
        actuals: {
          producedQty: round.actuals?.producedQty ?? null,
          leftoverQty: round.actuals?.leftoverQty ?? null,
          actualTotalCost: round.actuals?.actualTotalCost ?? null,
          missedDemandCount: round.actuals?.missedDemandCount ?? null,
          note: round.actuals?.note || null,
        },
      };

      const res = await fetch("/api/ai/analyze-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload, forceRefresh }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.analysis) throw new Error(json.error || "ไม่สามารถวิเคราะห์ได้");
      dispatch({ type: "ROUND_SAVE_AI_COACH", roundId: round.id, aiCoach: json });
      toast(json.source === "gemini" ? "วิเคราะห์ด้วย Gemini AI แล้ว" : "สรุปผลด้วยโค้ชอัตโนมัติแล้ว");
    } catch (err) {
      toast("เชื่อมต่อ AI ไม่ได้ชั่วคราว แต่ตัวเลขและตารางเทียบยังใช้งานได้ปกติ");
    } finally {
      setAiBusy(false);
    }
  };

  // --- Step 2: Actuals Inline Form ---
  const [editingActuals, setEditingActuals] = useState(false);
  const [actForm, setActForm] = useState(() => ({
    producedQty: hasValue(round.actuals?.producedQty) ? String(round.actuals.producedQty) : "",
    leftoverQty: hasValue(round.actuals?.leftoverQty) ? String(round.actuals.leftoverQty) : "",
    actualTotalCost: hasValue(round.actuals?.actualTotalCost) ? String(round.actuals.actualTotalCost) : "",
    missedDemandCount: hasValue(round.actuals?.missedDemandCount) ? String(round.actuals.missedDemandCount) : "",
    note: round.actuals?.note || "",
  }));

  const saveActuals = (e) => {
    e.preventDefault();
    dispatch({
      type: "ROUND_RECORD_ACTUALS",
      roundId: round.id,
      actuals: {
        producedQty: parseNullableNumber(actForm.producedQty),
        leftoverQty: parseNullableNumber(actForm.leftoverQty),
        actualTotalCost: parseNullableNumber(actForm.actualTotalCost),
        missedDemandCount: parseNullableNumber(actForm.missedDemandCount),
        note: actForm.note,
      },
    });
    setEditingActuals(false);
    toast("บันทึกผลจริงของรอบนี้แล้ว");
  };

  // --- Step 3: Interactive What-If Comparator & Experiment Form ---
  const baseQty = round.saleMode === "preorder" ? round.preorderPlan?.bookingCap : round.readyPlan?.preparedQty;
  const suggestedQty =
    round.saleMode === "preorder"
      ? hasValue(baseQty)
        ? baseQty
        : 10
      : Math.max(1, orders.orderedUnits > 0 ? orders.orderedUnits : baseQty || 10);

  const [simQty, setSimQty] = useState(() =>
    hasValue(round.nextExperiment?.plannedQty) ? Number(round.nextExperiment.plannedQty) : Number(suggestedQty || 10),
  );
  const [simPrice, setSimPrice] = useState(() =>
    hasValue(round.nextExperiment?.plannedPrice) ? Number(round.nextExperiment.plannedPrice) : Number(round.price || 0),
  );
  const [expFocus, setExpFocus] = useState(round.nextExperiment?.focus || "quantity");
  const [expBottleneckFix, setExpBottleneckFix] = useState(round.nextExperiment?.plannedBottleneckFix || "");
  const [expReason, setExpReason] = useState(round.nextExperiment?.reason || "");

  const baseSim = useMemo(
    () =>
      round.saleMode === "preorder"
        ? simulatePreorderPlan(round, { cap: baseQty, price: round.price })
        : simulateReadyPlan(round, { qty: baseQty, price: round.price }),
    [round, baseQty],
  );
  const testSim = useMemo(
    () =>
      round.saleMode === "preorder"
        ? simulatePreorderPlan(round, { cap: simQty, price: simPrice })
        : simulateReadyPlan(round, { qty: simQty, price: simPrice }),
    [round, simQty, simPrice],
  );

  const handleSaveExperiment = (startNextRound) => {
    dispatch({
      type: "ROUND_SAVE_EXPERIMENT",
      roundId: round.id,
      user: user.id,
      startNextRound,
      experiment: {
        focus: expFocus,
        plannedPrice: parseNullableNumber(simPrice),
        plannedQty: parseNullableNumber(simQty),
        plannedBottleneckFix: expBottleneckFix,
        reason: expReason,
      },
    });
    if (startNextRound) {
      toast(`เปิดรอบขายที่ ${round.roundNo + 1} จากแผนทดลองแล้ว`);
      onCreatedNext("");
    } else {
      toast("บันทึกแผนทดลองสำหรับรอบถัดไปแล้ว");
    }
  };

  // Progress ratio for Step 2 visual bar
  const planTarget = round.saleMode === "preorder" ? round.preorderPlan?.bookingCap : round.readyPlan?.preparedQty;
  const maxBar = Math.max(1, Number(planTarget || 0), Number(round.readyPlan?.expectedDemand || 0), orders.orderedUnits);

  return (
    <div className="ll-stack">
      {/* ===================================================================
          STEP 1 — ก่อนขาย: แผนและเหตุผลที่ตั้งไว้
          =================================================================== */}
      <section className="card ll-card">
        <div className="ll-card-head">
          <div className="ll-head-main">
            <span className="la-step tabular" aria-hidden="true">
              1
            </span>
            <div>
              <h2>แผนและเหตุผลที่ตั้งไว้</h2>
              <span className="ll-step-tag">ก่อนขาย: สิ่งที่เราตั้งไว้ตอนเริ่มรอบนี้</span>
            </div>
          </div>
          <span className={"ll-status-pill" + (round.status === "active" ? " is-active" : "")}>
            {round.status === "active" ? "กำลังขาย" : "ปิดรอบแล้ว"}
          </span>
        </div>

        {/* Mode + Unit + Cost Check Chips */}
        <div className="ll-chip-row">
          <span className="ll-meta-chip">{saleModeLabel(round.saleMode)}</span>
          <span className="ll-meta-chip">หน่วย: {unitDetailOf(round)}</span>
          <span className="ll-meta-chip">เริ่ม {thaiShortDate(round.startedAt)}</span>
          <span className={"ll-meta-chip" + (cost.costsChecked ? " is-ok" : " is-warn")}>
            {cost.costsChecked ? "ตรวจต้นทุนครบแล้ว" : "ยังตรวจต้นทุนไม่ครบ"}
          </span>
        </div>

        {/* Immutable Snapshot Diff Warning */}
        {diffs.length > 0 && (
          <div className="ll-snapshot-banner" role="note">
            <Icon name="info" size={15} />
            <div>
              <strong>มีการปรับแผนระหว่างรอบ</strong> (เทียบภาพตั้งต้น ณ กดลงขาย):{" "}
              {diffs.map((d, i) => (
                <span key={d.key} className="tabular">
                  {i > 0 ? " · " : ""}
                  {d.label} <s>{d.before}</s> → <b>{d.after}</b>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Core Plan Numbers */}
        {round.saleMode === "ready" ? (
          <div className="ll-metric-grid">
            <div className="ll-metric">
              <span>ราคาขาย/{unit}</span>
              <strong><Val value={round.price} format={fmtBaht} /></strong>
            </div>
            <div className="ll-metric">
              <span>ยอดซื้อที่คาด</span>
              <strong><Val value={round.readyPlan?.expectedDemand} unit={unit} /></strong>
            </div>
            <div className="ll-metric">
              <span>เตรียมเปิดขาย</span>
              <strong><Val value={round.readyPlan?.preparedQty} unit={unit} /></strong>
            </div>
            <div className="ll-metric">
              <span>ช่วงไม่แน่นอน</span>
              <strong>
                {hasValue(round.readyPlan?.uncertaintyPct) ? (
                  <span className="tabular">±{fmtNum(round.readyPlan.uncertaintyPct)}%</span>
                ) : (
                  <span className="ll-missing">{MISSING_LABEL}</span>
                )}
              </strong>
            </div>
          </div>
        ) : (
          <div className="ll-metric-grid">
            <div className="ll-metric">
              <span>ราคาขาย/{unit}</span>
              <strong><Val value={round.price} format={fmtBaht} /></strong>
            </div>
            <div className="ll-metric">
              <span>กำลังผลิตที่ทำทัน</span>
              <strong><Val value={round.preorderPlan?.capacityQty} unit={unit} /></strong>
            </div>
            <div className="ll-metric">
              <span>เพดานรับจอง</span>
              <strong><Val value={round.preorderPlan?.bookingCap} unit={unit} /></strong>
            </div>
            <div className="ll-metric">
              <span>เวลาเตรียมของ</span>
              <strong><Val value={round.preorderPlan?.prepDays} unit="วัน" /></strong>
            </div>
          </div>
        )}

        {/* Cost & Break-even Strip */}
        <div className="ll-cost-strip">
          <div>
            <small>ผันแปร/{unit}</small>
            <b><Val value={cost.variablePerUnit} format={fmtBaht} /></b>
          </div>
          <div>
            <small>คงที่/รอบ</small>
            <b><Val value={cost.fixedCost} format={fmtBaht} /></b>
          </div>
          <div>
            <small>เหลือ/{unit}</small>
            <b className={hasValue(cost.contributionPerUnit) && cost.contributionPerUnit <= 0 ? "is-danger" : ""}>
              <Val value={cost.contributionPerUnit} format={fmtBaht} />
            </b>
          </div>
          <div>
            <small>จุดคุ้มทุน</small>
            <b>
              {cost.breakEvenStatus === "unprofitable" ? (
                <span className="is-danger">ไม่คุ้มทุน</span>
              ) : (
                <Val value={cost.breakEvenUnits} unit={unit} />
              )}
            </b>
          </div>
        </div>

        {/* Audience & Reasoning */}
        <div className="ll-reason-box">
          <div>
            <small>กลุ่มลูกค้าและการใช้งานที่ตั้งใจไว้</small>
            <p>{round.targetAudience ? round.targetAudience : <span className="ll-missing">{MISSING_LABEL}</span>}</p>
          </div>
          {round.saleMode === "ready" ? (
            <div>
              <small>เหตุผลที่ใช้ตั้งยอดคาด</small>
              <p>{round.readyPlan?.demandReason ? round.readyPlan.demandReason : <span className="ll-missing">{MISSING_LABEL}</span>}</p>
            </div>
          ) : (
            <div>
              <small>ขั้นตอนที่จำกัดกำลังผลิต (คอขวด)</small>
              <p>{round.preorderPlan?.bottleneck ? round.preorderPlan.bottleneck : <span className="ll-missing">{MISSING_LABEL}</span>}</p>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          STEP 2 — หลังขาย: เทียบแผนกับผลของรอบเดียวกัน
          =================================================================== */}
      <section className="card ll-card">
        <div className="ll-card-head">
          <div className="ll-head-main">
            <span className="la-step tabular" aria-hidden="true">
              2
            </span>
            <div>
              <h2>เทียบแผนกับผลของรอบนี้</h2>
              <span className="ll-step-tag">หลังขาย: ลูกค้าสั่งจริงเท่าไร เทียบกับที่เราเตรียมไว้</span>
            </div>
          </div>
          <span className="ll-round-id-tag tabular">รหัส {round.id}</span>
        </div>

        {/* Separate Ordered vs Delivered (Required by Brief) */}
        <div className="ll-order-split">
          <div className="ll-order-box">
            <small>สั่งซื้อในรอบนี้</small>
            <strong className="tabular">
              {fmtNum(orders.orderedUnits)} <span>{unit}</span>
            </strong>
            <span className="ll-sub-note">
              {orders.pendingUnits > 0 ? `รอส่งมอบ ${fmtUnit(orders.pendingUnits, unit)}` : "ส่งมอบครบทุกออเดอร์"}
            </span>
          </div>
          <div className="ll-order-box is-delivered">
            <small>ส่งมอบแล้ว</small>
            <strong className="tabular">
              {fmtNum(orders.deliveredUnits)} <span>{unit}</span>
            </strong>
            <span className="ll-sub-note">
              รายรับส่งมอบ {fmtBaht(orders.deliveredRevenue)}
            </span>
          </div>
        </div>

        {/* Visual Plan vs Actual Bars */}
        <div className="ll-bars">
          {hasValue(planTarget) && (
            <div className="ll-bar-row">
              <div className="ll-bar-label">
                <span>{round.saleMode === "preorder" ? "เพดานรับจองที่ตั้งไว้" : "จำนวนที่เตรียมเปิดขาย"}</span>
                <b className="tabular">{fmtUnit(planTarget, unit)}</b>
              </div>
              <div className="ll-bar-track">
                <i className="is-plan" style={{ width: `${Math.min(100, (planTarget / maxBar) * 100)}%` }} />
              </div>
            </div>
          )}
          {round.saleMode === "ready" && hasValue(round.readyPlan?.expectedDemand) && (
            <div className="ll-bar-row">
              <div className="ll-bar-label">
                <span>ยอดซื้อที่คาดไว้</span>
                <b className="tabular">{fmtUnit(round.readyPlan.expectedDemand, unit)}</b>
              </div>
              <div className="ll-bar-track">
                <i className="is-expected" style={{ width: `${Math.min(100, (round.readyPlan.expectedDemand / maxBar) * 100)}%` }} />
              </div>
            </div>
          )}
          <div className="ll-bar-row">
            <div className="ll-bar-label">
              <span>สั่งซื้อจริง (ไม่นับยกเลิก)</span>
              <b className="tabular">{fmtUnit(orders.orderedUnits, unit)}</b>
            </div>
            <div className="ll-bar-track">
              <i className="is-ordered" style={{ width: `${Math.min(100, (orders.orderedUnits / maxBar) * 100)}%` }} />
            </div>
          </div>
          <div className="ll-bar-row">
            <div className="ll-bar-label">
              <span>ส่งมอบแล้ว</span>
              <b className="tabular">{fmtUnit(orders.deliveredUnits, unit)}</b>
            </div>
            <div className="ll-bar-track">
              <i className="is-delivered" style={{ width: `${Math.min(100, (orders.deliveredUnits / maxBar) * 100)}%` }} />
            </div>
          </div>
        </div>

        {/* Post-Sale Actuals Grid (Strict null vs 0) */}
        <div className="ll-actuals-head">
          <div>
            <h3>ผลจริงหลังขาย</h3>
            <small className="muted">ช่องที่เว้นว่างจะแสดงว่า “{MISSING_LABEL}” แยกจากค่า 0 จริง</small>
          </div>
          <Button variant="outline small" onClick={() => setEditingActuals((v) => !v)}>
            {editingActuals ? "ปิดฟอร์ม" : "บันทึกผลจริง"}
          </Button>
        </div>

        {!editingActuals ? (
          <div className="ll-actuals-grid">
            <div className="ll-actual-cell">
              <small>จำนวนผลิตจริง</small>
              <strong><Val value={round.actuals?.producedQty} unit={unit} /></strong>
            </div>
            <div className="ll-actual-cell">
              <small>ของเหลือจริง</small>
              <strong><Val value={round.actuals?.leftoverQty} unit={unit} /></strong>
            </div>
            <div className="ll-actual-cell">
              <small>ต้นทุนที่จ่ายจริง</small>
              <strong><Val value={round.actuals?.actualTotalCost} format={fmtBaht} /></strong>
            </div>
            <div className="ll-actual-cell">
              <small>ผู้ขอซื้อหลังของหมด</small>
              <strong><Val value={round.actuals?.missedDemandCount} unit="คน" /></strong>
            </div>
          </div>
        ) : (
          <form className="ll-actuals-form" onSubmit={saveActuals}>
            <div className="ll-form-grid">
              <label className="ll-field">
                <span>จำนวนผลิตจริง ({unit})</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder={MISSING_LABEL}
                  value={actForm.producedQty}
                  onChange={(e) => setActForm({ ...actForm, producedQty: e.target.value })}
                />
              </label>
              <label className="ll-field">
                <span>ของเหลือจริง ({unit})</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder={MISSING_LABEL}
                  value={actForm.leftoverQty}
                  onChange={(e) => setActForm({ ...actForm, leftoverQty: e.target.value })}
                />
              </label>
              <label className="ll-field">
                <span>ต้นทุนจ่ายจริงรวม (บาท)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder={MISSING_LABEL}
                  value={actForm.actualTotalCost}
                  onChange={(e) => setActForm({ ...actForm, actualTotalCost: e.target.value })}
                />
              </label>
              <label className="ll-field">
                <span>ผู้ขอซื้อหลังของหมด (คน)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder={MISSING_LABEL}
                  value={actForm.missedDemandCount}
                  onChange={(e) => setActForm({ ...actForm, missedDemandCount: e.target.value })}
                />
              </label>
            </div>
            <label className="ll-field">
              <span>บันทึกเพิ่มเติมจากหน้างาน (ไม่บังคับ)</span>
              <input
                type="text"
                maxLength={160}
                placeholder="เช่น หมดก่อนพักเที่ยง หรือเหลือเพราะฝนตก"
                value={actForm.note}
                onChange={(e) => setActForm({ ...actForm, note: e.target.value })}
              />
            </label>
            <div className="ll-form-actions">
              <Button type="button" variant="outline small" onClick={() => setEditingActuals(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" variant="black small">
                บันทึกผลจริง
              </Button>
            </div>
          </form>
        )}
        {round.actuals?.note && !editingActuals && <p className="ll-note-line">หมายเหตุหน้างาน: {round.actuals.note}</p>}
      </section>

      {/* ===================================================================
          HYBRID AI COACH — On-Demand + Cached (Never Auto-Fires)
          =================================================================== */}
      <section className="card ll-card ll-ai-card" aria-label="ผู้ช่วย AI วิเคราะห์รอบขาย">
        <div className="ll-ai-head">
          <div className="ll-ai-title">
            <span className="ll-ai-badge" aria-hidden="true">
              <GeminiMark size={20} />
            </span>
            <div>
              <strong className="ll-ai-heading">
                โค้ช AI วิเคราะห์รอบนี้
                <span className="ll-gemini-pill">
                  <GeminiMark size={12} />
                  Gemini
                </span>
              </strong>
              <small className="muted">อ่านจากตัวเลขที่คำนวณแล้ว · แคชไว้กับรอบนี้ไม่เปลืองโควตา</small>
            </div>
          </div>
          <Button
            type="button"
            variant={round.aiCoach ? "outline small" : "black small"}
            disabled={aiBusy}
            onClick={() => runAiCoach(Boolean(round.aiCoach))}
          >
            {aiBusy ? "กำลังวิเคราะห์…" : round.aiCoach ? "วิเคราะห์ใหม่" : "ให้ AI ช่วยวิเคราะห์"}
          </Button>
        </div>

        {round.aiCoach?.analysis && (
          <div className="ll-ai-body">
            <p className="ll-ai-summary">{round.aiCoach.analysis.summary}</p>
            {round.aiCoach.analysis.strengths?.length > 0 && (
              <div className="ll-ai-group is-good">
                <small>สิ่งที่ทำได้ดี</small>
                <ul>
                  {round.aiCoach.analysis.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {round.aiCoach.analysis.risks?.length > 0 && (
              <div className="ll-ai-group is-risk">
                <small>จุดที่ควรระวัง / ข้อมูลที่ยังขาด</small>
                <ul>
                  {round.aiCoach.analysis.risks.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {round.aiCoach.analysis.nextQuestion && (
              <div className="ll-ai-question">
                <small>คำถามชวนคิดสำหรับรอบหน้า</small>
                <p>{round.aiCoach.analysis.nextQuestion}</p>
              </div>
            )}
            <div className="ll-ai-foot">
              <span className="ll-ai-source">
                <GeminiMark size={13} />
                {round.aiCoach.source === "gemini"
                  ? `วิเคราะห์โดย Gemini (${round.aiCoach.model})`
                  : "โหมดโค้ชอัตโนมัติ (ใส่ GEMINI_API_KEY ใน .env เพื่อเปิดใช้ Gemini AI)"}
              </span>
              {round.aiCoach.generatedAt && <span>{thaiShortDate(round.aiCoach.generatedAt)}</span>}
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================
          STEP 3 — รอบถัดไป: เลือกสิ่งที่จะทดลองเปลี่ยน (Interactive What-If)
          =================================================================== */}
      <section className="card ll-card">
        <div className="ll-card-head">
          <div className="ll-head-main">
            <span className="la-step tabular" aria-hidden="true">
              3
            </span>
            <div>
              <h2>เทียบแผนและเลือกสิ่งที่จะทดลอง</h2>
              <span className="ll-step-tag">รอบถัดไป: ลองปรับตัวเลขดูก่อน แล้วเลือกสิ่งที่จะเปลี่ยน</span>
            </div>
          </div>
        </div>

        <p className="ll-prompt-box">{promptText}</p>

        {/* Interactive What-If Controls */}
        <div className="ll-sim-controls">
          <div className="ll-sim-input">
            <label htmlFor="ll-sim-qty">
              {round.saleMode === "preorder" ? `ลองปรับเพดานรับจอง (${unit})` : `ลองปรับจำนวนเตรียมขาย (${unit})`}
            </label>
            <div className="ll-stepper">
              <button type="button" onClick={() => setSimQty((v) => Math.max(1, Number(v || 1) - 1))} aria-label="ลดจำนวน">
                −
              </button>
              <input
                id="ll-sim-qty"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={simQty}
                onChange={(e) => setSimQty(Math.max(1, Number(e.target.value) || 1))}
              />
              <button type="button" onClick={() => setSimQty((v) => Number(v || 0) + 1)} aria-label="เพิ่มจำนวน">
                +
              </button>
            </div>
            {orders.orderedUnits > 0 && (
              <button type="button" className="ll-preset-btn" onClick={() => setSimQty(orders.orderedUnits)}>
                ตั้งเท่ายอดสั่งรอบนี้ ({fmtUnit(orders.orderedUnits, unit)})
              </button>
            )}
          </div>

          <div className="ll-sim-input">
            <label htmlFor="ll-sim-price">ลองปรับราคาขาย (บาท/{unit})</label>
            <div className="ll-stepper">
              <button type="button" onClick={() => setSimPrice((v) => Math.max(1, Number(v || 1) - 1))} aria-label="ลดราคา">
                −
              </button>
              <input
                id="ll-sim-price"
                type="number"
                min="1"
                step="1"
                inputMode="decimal"
                value={simPrice}
                onChange={(e) => setSimPrice(Math.max(1, Number(e.target.value) || 1))}
              />
              <button type="button" onClick={() => setSimPrice((v) => Number(v || 0) + 1)} aria-label="เพิ่มราคา">
                +
              </button>
            </div>
          </div>
        </div>

        {/* 2-Column Side-by-Side Comparison: แผนเดิม vs แผนทดลอง */}
        <div className="ll-diff-table" role="region" aria-label="ตารางเทียบแผนเดิมกับแผนทดลอง">
          <div className="ll-diff-row is-head">
            <span>ตัวชี้วัด</span>
            <span>แผนรอบนี้</span>
            <span className="is-test">แผนทดลอง</span>
          </div>

          {round.saleMode === "ready" ? (
            <>
              <div className="ll-diff-row">
                <span>จำนวนเตรียม / ราคา</span>
                <b className="tabular">{fmtUnit(baseSim.qty, unit)} · {fmtBaht(baseSim.price)}</b>
                <b className="tabular is-test">{fmtUnit(testSim.qty, unit)} · {fmtBaht(testSim.price)}</b>
              </div>
              <div className="ll-diff-row">
                <span>เงินที่ต้องจ่ายก่อนขาย</span>
                <b><Val value={baseSim.upfrontCash} format={fmtBaht} /></b>
                <b className="is-test"><Val value={testSim.upfrontCash} format={fmtBaht} /></b>
              </div>
              <div className="ll-diff-row">
                <span>จุดคุ้มทุน</span>
                <b><Val value={baseSim.breakEvenUnits} unit={unit} /></b>
                <b className="is-test"><Val value={testSim.breakEvenUnits} unit={unit} /></b>
              </div>
              <div className="ll-diff-row">
                <span>
                  ของเหลือถ้ายอดต่ำกว่าคาด
                  {hasValue(baseSim.lowDemand) && <small> (ยอด {fmtUnit(baseSim.lowDemand, unit)})</small>}
                </span>
                <b><Val value={baseSim.leftoverAtLow} unit={unit} /></b>
                <b className="is-test"><Val value={testSim.leftoverAtLow} unit={unit} /></b>
              </div>
              <div className="ll-diff-row">
                <span>
                  เสียโอกาสถ้ายอดสูงกว่าคาด
                  {hasValue(baseSim.highDemand) && <small> (ยอด {fmtUnit(baseSim.highDemand, unit)})</small>}
                </span>
                <b><Val value={baseSim.missedAtHigh} unit={unit} /></b>
                <b className="is-test"><Val value={testSim.missedAtHigh} unit={unit} /></b>
              </div>
            </>
          ) : (
            <>
              <div className="ll-diff-row">
                <span>เพดานรับจอง / ราคา</span>
                <b className="tabular">{fmtUnit(baseSim.bookingCap, unit)} · {fmtBaht(baseSim.price)}</b>
                <b className="tabular is-test">{fmtUnit(testSim.bookingCap, unit)} · {fmtBaht(testSim.price)}</b>
              </div>
              <div className="ll-diff-row">
                <span>ใช้กำลังผลิตไปกี่ %</span>
                <b>{hasValue(baseSim.utilizationPct) ? <span className="tabular">{baseSim.utilizationPct}%</span> : <span className="ll-missing">{MISSING_LABEL}</span>}</b>
                <b className={"is-test" + (testSim.riskLevel === "over" ? " is-danger" : "")}>
                  {hasValue(testSim.utilizationPct) ? <span className="tabular">{testSim.utilizationPct}%</span> : <span className="ll-missing">{MISSING_LABEL}</span>}
                </b>
              </div>
              <div className="ll-diff-row">
                <span>จุดคุ้มทุน</span>
                <b><Val value={baseSim.breakEvenUnits} unit={unit} /></b>
                <b className="is-test"><Val value={testSim.breakEvenUnits} unit={unit} /></b>
              </div>
              <div className="ll-diff-row">
                <span>กำไรคาดการณ์เมื่อเต็มเพดาน</span>
                <b><Val value={baseSim.profitAtCap} format={fmtBaht} /></b>
                <b className="is-test"><Val value={testSim.profitAtCap} format={fmtBaht} /></b>
              </div>
            </>
          )}
        </div>

        {/* Decision Capture Form */}
        <div className="ll-decision-block">
          <h3>สิ่งที่จะทดลองเปลี่ยนในรอบถัดไป</h3>
          <div className="ll-focus-chips" role="radiogroup" aria-label="เลือกสิ่งที่จะทดลองเปลี่ยน">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={expFocus === opt.id}
                className={"ll-focus-chip" + (expFocus === opt.id ? " active" : "")}
                onClick={() => setExpFocus(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {round.saleMode === "preorder" && (
            <label className="ll-field">
              <span>แผนแก้คอขวดก่อนเพิ่มยอดรับจอง (ไม่บังคับ)</span>
              <input
                type="text"
                maxLength={140}
                placeholder="เช่น แบ่งเพื่อนช่วยปั๊มลายปก จะทำได้เพิ่มจาก 3 เป็น 5 ชิ้น/วัน"
                value={expBottleneckFix}
                onChange={(e) => setExpBottleneckFix(e.target.value)}
              />
            </label>
          )}

          <label className="ll-field">
            <span>เหตุผลที่เลือกแผนนี้ (เก็บไว้เทียบกับผลรอบใหม่)</span>
            <textarea
              rows={2}
              maxLength={240}
              placeholder="เช่น ลดจำนวนเตรียมจาก 24 เป็น 18 แพ็ก เพื่อลดเงินจ่ายก่อนขายและลดโอกาสของเหลือช่วงบ่าย"
              value={expReason}
              onChange={(e) => setExpReason(e.target.value)}
            />
          </label>

          <div className="ll-decision-actions">
            <Button type="button" variant="outline" onClick={() => handleSaveExperiment(false)}>
              บันทึกแผนทดลอง
            </Button>
            <Button type="button" variant="black" onClick={() => handleSaveExperiment(true)}>
              เปิดรอบที่ {round.roundNo + 1} จากแผนนี้
            </Button>
          </div>
          {round.nextExperiment?.savedAt && (
            <small className="ll-saved-hint">บันทึกล่าสุดเมื่อ {thaiShortDate(round.nextExperiment.savedAt)}</small>
          )}
        </div>
      </section>
    </div>
  );
}
