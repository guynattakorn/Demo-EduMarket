// lib/learning-loop.js
// สูตรคำนวณและตัวช่วยวิเคราะห์ Learning Loop รายรอบขาย (พร้อมขาย + พรีออเดอร์)
// กฎสำคัญ: แยกค่าว่าง (null/undefined/"") = "ยังไม่มีข้อมูล" ออกจาก 0 จริงอย่างเคร่งครัด

export const MISSING_LABEL = "ยังไม่มีข้อมูล";

export const hasValue = (v) => v !== null && v !== undefined && v !== "" && !(typeof v === "number" && !Number.isFinite(v));

export function parseNullableNumber(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function fmtNum(n) {
  if (!hasValue(n)) return MISSING_LABEL;
  return new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(Number(n));
}

export function fmtBaht(n) {
  if (!hasValue(n)) return MISSING_LABEL;
  return `${fmtNum(n)} บาท`;
}

export function fmtUnit(n, unitLabel = "ชิ้น") {
  if (!hasValue(n)) return MISSING_LABEL;
  return `${fmtNum(n)} ${unitLabel}`;
}

export function unitLabelOf(round) {
  if (!round) return "ชิ้น";
  if (round.unitLabel) return round.unitLabel;
  return round.unitType === "pack" ? "แพ็ก" : "ชิ้น";
}

export function unitDetailOf(round) {
  const label = unitLabelOf(round);
  if (round?.unitType === "pack" && hasValue(round.piecesPerPack) && Number(round.piecesPerPack) > 0) {
    return `${label} (${fmtNum(round.piecesPerPack)} ชิ้น/แพ็ก)`;
  }
  return label;
}

export function saleModeLabel(mode) {
  return mode === "preorder" ? "พรีออเดอร์" : "พร้อมขาย";
}

/**
 * คำนวณสรุปต้นทุนและจุดคุ้มทุนในหน่วยขายเดียวกัน
 * - ต้นทุนผันแปรต่อหน่วย = ผลรวม (amount / coversUnits) ของรายการ type === "variable"
 * - ต้นทุนคงที่ต่อรอบ = ผลรวม amount ของรายการ type === "fixed"
 */
export function computeCostSummary(round, priceOverride = null) {
  const items = Array.isArray(round?.costItems) ? round.costItems : [];
  const price = hasValue(priceOverride) ? Number(priceOverride) : hasValue(round?.price) ? Number(round.price) : null;

  let variableTotal = 0;
  let hasVariable = false;
  let invalidVariable = false;
  let fixedTotal = 0;
  let hasFixed = false;

  for (const it of items) {
    if (!it || !hasValue(it.amount)) continue;
    const amt = Number(it.amount);
    if (it.type === "variable") {
      if (hasValue(it.coversUnits) && Number(it.coversUnits) > 0) {
        variableTotal += amt / Number(it.coversUnits);
        hasVariable = true;
      } else {
        invalidVariable = true;
      }
    } else if (it.type === "fixed") {
      fixedTotal += amt;
      hasFixed = true;
    }
  }

  const variablePerUnit = hasVariable && !invalidVariable ? Math.round(variableTotal * 100) / 100 : null;
  const fixedCost = hasFixed || items.length > 0 ? Math.round(fixedTotal * 100) / 100 : null;
  const contributionPerUnit =
    hasValue(price) && hasValue(variablePerUnit) ? Math.round((price - variablePerUnit) * 100) / 100 : null;

  let breakEvenUnits = null;
  let breakEvenStatus = "missing"; // "ok" | "zero" | "unprofitable" | "missing"
  if (hasValue(contributionPerUnit) && hasValue(fixedCost)) {
    if (contributionPerUnit <= 0) {
      breakEvenStatus = "unprofitable";
    } else if (fixedCost === 0) {
      breakEvenUnits = 0;
      breakEvenStatus = "zero";
    } else {
      breakEvenUnits = Math.ceil(fixedCost / contributionPerUnit);
      breakEvenStatus = "ok";
    }
  }

  return {
    price,
    variablePerUnit,
    fixedCost,
    contributionPerUnit,
    breakEvenUnits,
    breakEvenStatus,
    costsChecked: round?.costsChecked === true,
    itemCount: items.length,
  };
}

/**
 * นับยอดสั่งซื้อและส่งมอบแล้วแยกรอบ (เชื่อมด้วย productId + roundId หรือช่วงเวลารอบ)
 * แยก orderedUnits (สั่งซื้อทั้งหมดที่ไม่ยกเลิก) ออกจาก deliveredUnits (ส่งมอบแล้ว) ชัดเจน
 */
/** v127: เงินที่ได้จริงจากสินค้า 1 บรรทัดในออเดอร์ = ราคา × จำนวน − ส่วนลดของออเดอร์ที่แบ่งตามสัดส่วนมูลค่า
 *  (ส่วนลด "ซื้อครบ N ชิ้นลด" คิดทั้งออเดอร์) ใช้สูตรนี้ที่เดียวทุกหน้า: สรุปผล · ร้านของฉัน · หน้าครู · คอมเมนต์ครู */
export function lineRevenue(order, item, fallbackPrice = 0) {
  const qty = Number(item?.qty) || 0;
  const price = hasValue(item?.price) ? Number(item.price) : Number(fallbackPrice) || 0;
  const value = qty * price;
  const discount = Number(order?.discountAmount) || 0;
  if (!discount || !value) return value;
  const gross = (order.items || []).reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  return gross > 0 ? value - (discount * value) / gross : value;
}

export function computeRoundOrders(state, round) {
  const orders = Array.isArray(state?.orders) ? state.orders : [];
  if (!round) {
    return { orderedUnits: 0, deliveredUnits: 0, pendingUnits: 0, cancelledUnits: 0, orderCount: 0, deliveredRevenue: 0 };
  }

  const startMs = round.startedAt ? Date.parse(round.startedAt) : null;
  const endMs = round.closedAt ? Date.parse(round.closedAt) : null;

  // ถ้าเป็นรอบที่ปิดแล้วและมีผลสรุปอ้างอิงจากประวัติรอบ (เช่น demo รอบเก่าก่อนมีออเดอร์ในตาราง)
  let orderedUnits = 0;
  let deliveredUnits = 0;
  let cancelledUnits = 0;
  let orderCount = 0;
  let deliveredRevenue = 0;

  for (const o of orders) {
    if (o.shopId && round.shopId && o.shopId !== round.shopId) continue;
    const orderMs = o.date ? Date.parse(o.date) : null;
    let matchedOrder = false;

    for (const it of o.items || []) {
      if (it.productId !== round.productId) continue;

      const byRoundId = it.roundId ? it.roundId === round.id : false;
      const byTimeWindow =
        !it.roundId &&
        orderMs !== null &&
        (startMs === null || orderMs >= startMs) &&
        (endMs === null || orderMs <= endMs);

      // สำหรับรอบ active ปัจจุบัน ถ้าออเดอร์เก่าไม่มี roundId และไม่ติดช่วงรอบปิดก่อนหน้า ให้รวมเข้ากับรอบ active
      const fallbackActive = !it.roundId && round.status === "active" && startMs === null;

      if (!byRoundId && !byTimeWindow && !fallbackActive) continue;

      const qty = Number(it.qty) || 0;
      const linePrice = hasValue(it.price) ? Number(it.price) : Number(round.price || 0);

      if (o.status === "cancelled") {
        cancelledUnits += qty;
      } else {
        orderedUnits += qty;
        matchedOrder = true;
        if (o.status === "delivered") {
          deliveredUnits += qty;
          deliveredRevenue += lineRevenue(o, it, linePrice);
        }
      }
    }
    if (matchedOrder) orderCount++;
  }

  // ถ้ารอบมี seedOrderSummary (ข้อมูลคำสั่งซื้อย้อนหลังที่ถูก archive ไว้กับรอบ) ให้บวกเพิ่ม
  if (round.archivedOrders) {
    orderedUnits += Number(round.archivedOrders.orderedUnits || 0);
    deliveredUnits += Number(round.archivedOrders.deliveredUnits || 0);
    cancelledUnits += Number(round.archivedOrders.cancelledUnits || 0);
    orderCount += Number(round.archivedOrders.orderCount || 0);
    deliveredRevenue += Number(round.archivedOrders.deliveredRevenue || 0);
  }

  return {
    orderedUnits,
    deliveredUnits,
    pendingUnits: Math.max(0, orderedUnits - deliveredUnits),
    cancelledUnits,
    orderCount,
    deliveredRevenue: Math.round(deliveredRevenue * 100) / 100,
  };
}

/**
 * จำลองแผน "พร้อมขาย" สำหรับ What-If Comparator (เทียบแผนเดิม vs แผนทดลอง)
 */
export function simulateReadyPlan(round, { qty, price } = {}) {
  const plan = round?.readyPlan || {};
  const targetQty = hasValue(qty) ? Number(qty) : hasValue(plan.preparedQty) ? Number(plan.preparedQty) : null;
  const cost = computeCostSummary(round, price);
  const expected = hasValue(plan.expectedDemand) ? Number(plan.expectedDemand) : null;
  const unc = hasValue(plan.uncertaintyPct) ? Number(plan.uncertaintyPct) : null;

  const upfrontCash =
    hasValue(targetQty) && hasValue(cost.variablePerUnit) && hasValue(cost.fixedCost)
      ? Math.round((cost.fixedCost + cost.variablePerUnit * targetQty) * 100) / 100
      : null;

  const bufferUnits = hasValue(targetQty) && hasValue(expected) ? targetQty - expected : null;
  const lowDemand = hasValue(expected) && hasValue(unc) ? Math.max(0, Math.round(expected * (1 - unc / 100))) : null;
  const highDemand = hasValue(expected) && hasValue(unc) ? Math.round(expected * (1 + unc / 100)) : null;

  const leftoverAtLow = hasValue(targetQty) && hasValue(lowDemand) ? Math.max(0, targetQty - lowDemand) : null;
  const leftoverCostAtLow =
    hasValue(leftoverAtLow) && hasValue(cost.variablePerUnit)
      ? Math.round(leftoverAtLow * cost.variablePerUnit * 100) / 100
      : null;

  const missedAtHigh = hasValue(targetQty) && hasValue(highDemand) ? Math.max(0, highDemand - targetQty) : null;
  const profitIfSellAll =
    hasValue(targetQty) && hasValue(cost.contributionPerUnit) && hasValue(cost.fixedCost)
      ? Math.round((cost.contributionPerUnit * targetQty - cost.fixedCost) * 100) / 100
      : null;

  return {
    qty: targetQty,
    price: cost.price,
    upfrontCash,
    bufferUnits,
    breakEvenUnits: cost.breakEvenUnits,
    breakEvenStatus: cost.breakEvenStatus,
    contributionPerUnit: cost.contributionPerUnit,
    lowDemand,
    highDemand,
    leftoverAtLow,
    leftoverCostAtLow,
    missedAtHigh,
    profitIfSellAll,
  };
}

/**
 * จำลองแผน "พรีออเดอร์" สำหรับ What-If Comparator
 */
export function simulatePreorderPlan(round, { cap, price } = {}) {
  const plan = round?.preorderPlan || {};
  const bookingCap = hasValue(cap) ? Number(cap) : hasValue(plan.bookingCap) ? Number(plan.bookingCap) : null;
  const capacityQty = hasValue(plan.capacityQty) ? Number(plan.capacityQty) : null;
  const cost = computeCostSummary(round, price);

  const utilizationPct =
    hasValue(bookingCap) && hasValue(capacityQty) && capacityQty > 0
      ? Math.round((bookingCap / capacityQty) * 100)
      : null;

  const profitAtCap =
    hasValue(bookingCap) && hasValue(cost.contributionPerUnit) && hasValue(cost.fixedCost)
      ? Math.round((cost.contributionPerUnit * bookingCap - cost.fixedCost) * 100) / 100
      : null;

  const maxRevenueAtCap =
    hasValue(bookingCap) && hasValue(cost.price) ? Math.round(bookingCap * cost.price * 100) / 100 : null;

  const riskLevel =
    !hasValue(utilizationPct)
      ? "unknown"
      : utilizationPct > 100
        ? "over"
        : utilizationPct >= 90
          ? "tight"
          : "safe";

  return {
    bookingCap,
    capacityQty,
    price: cost.price,
    utilizationPct,
    breakEvenUnits: cost.breakEvenUnits,
    breakEvenStatus: cost.breakEvenStatus,
    contributionPerUnit: cost.contributionPerUnit,
    profitAtCap,
    maxRevenueAtCap,
    bottleneck: plan.bottleneck || "",
    riskLevel,
  };
}

/**
 * ตรวจความต่างระหว่าง Snapshot ตั้งต้น ณ ลงขาย กับค่าล่าสุดในรอบ
 */
export function snapshotDiffs(round) {
  const snap = round?.initialSnapshot;
  if (!snap) return [];
  const diffs = [];
  const unit = unitLabelOf(round);

  if (hasValue(snap.price) && hasValue(round.price) && Number(snap.price) !== Number(round.price)) {
    diffs.push({
      key: "price",
      label: "ราคาขาย",
      before: fmtBaht(snap.price),
      after: fmtBaht(round.price),
    });
  }
  if (
    round.saleMode === "ready" &&
    hasValue(snap.preparedQty) &&
    hasValue(round.readyPlan?.preparedQty) &&
    Number(snap.preparedQty) !== Number(round.readyPlan.preparedQty)
  ) {
    diffs.push({
      key: "preparedQty",
      label: "จำนวนที่เตรียมเปิดขาย",
      before: fmtUnit(snap.preparedQty, unit),
      after: fmtUnit(round.readyPlan.preparedQty, unit),
    });
  }
  if (
    round.saleMode === "preorder" &&
    hasValue(snap.bookingCap) &&
    hasValue(round.preorderPlan?.bookingCap) &&
    Number(snap.bookingCap) !== Number(round.preorderPlan.bookingCap)
  ) {
    diffs.push({
      key: "bookingCap",
      label: "เพดานรับจอง",
      before: fmtUnit(snap.bookingCap, unit),
      after: fmtUnit(round.preorderPlan.bookingCap, unit),
    });
  }
  return diffs;
}

/**
 * สร้างข้อความชวนคิดสำหรับ Step 3 จากตัวเลขจริงของรอบนั้น
 */
export function buildRoundPrompt(round, cost, orders) {
  const unit = unitLabelOf(round);
  if (round.saleMode === "preorder") {
    const cap = round.preorderPlan?.bookingCap;
    const capacity = round.preorderPlan?.capacityQty;
    const bottleneck = round.preorderPlan?.bottleneck;
    const util = hasValue(cap) && hasValue(capacity) && capacity > 0 ? Math.round((cap / capacity) * 100) : null;

    if (hasValue(cap) && orders.orderedUnits >= cap) {
      return `รับจองเต็มเพดาน ${fmtUnit(cap, unit)} แล้ว (ส่งมอบแล้ว ${fmtUnit(orders.deliveredUnits, unit)})${
        bottleneck ? ` ก่อนขยายเพดานรอบหน้า ลองทบทวนวิธีแก้คอขวดที่ "${bottleneck}" ก่อน` : " ลองเทียบว่าถ้ารอบหน้าขยับเพดานรับจองจะใช้กำลังผลิตกี่ %"
      }`;
    }
    return `ตั้งเพดานรับจอง ${fmtUnit(cap, unit)}${hasValue(util) ? ` (${util}% ของกำลังผลิต ${fmtUnit(capacity, unit)})` : ""} มีคนสั่ง ${fmtUnit(orders.orderedUnits, unit)} และส่งมอบแล้ว ${fmtUnit(orders.deliveredUnits, unit)}${
      bottleneck ? ` — ลองดูว่าข้อจำกัด "${bottleneck}" ยังทำให้ส่งทันตามกำหนดไหม` : ""
    }`;
  }

  // Ready-to-sell
  const prepared = round.readyPlan?.preparedQty;
  const expected = round.readyPlan?.expectedDemand;
  if (hasValue(prepared) && hasValue(expected)) {
    const diff = orders.orderedUnits - expected;
    const cmpText =
      diff === 0
        ? "ตรงกับที่คาดไว้พอดี"
        : diff < 0
          ? `ต่ำกว่าที่คาดไว้ ${fmtUnit(Math.abs(diff), unit)}`
          : `สูงกว่าที่คาดไว้ ${fmtUnit(diff, unit)}`;
    const altQty = Math.max(1, orders.orderedUnits || expected);
    if (altQty !== prepared) {
      return `เตรียม ${fmtUnit(prepared, unit)} มีคนสั่ง ${fmtUnit(orders.orderedUnits, unit)} (${cmpText}) ถ้ารอบหน้าขายในช่วงเวลาและทำเลใกล้เคียงกัน ลองเทียบแผนเตรียม ${fmtNum(altQty)} กับ ${fmtUnit(prepared, unit)} แล้วดูว่าเงินที่ต้องจ่ายก่อนขายและความเสี่ยงของเหลือเปลี่ยนเท่าไร`;
    }
    return `เตรียม ${fmtUnit(prepared, unit)} มีคนสั่ง ${fmtUnit(orders.orderedUnits, unit)} (${cmpText}) ลองปรับจำนวนหรือราคาด้านล่างเพื่อเทียบความเสี่ยงและจุดคุ้มทุนสำหรับรอบถัดไป`;
  }

  return `มีคนสั่งซื้อแล้ว ${fmtUnit(orders.orderedUnits, unit)} และส่งมอบแล้ว ${fmtUnit(orders.deliveredUnits, unit)} ลองใช้ตัวเทียบแผนด้านล่างเพื่อวางแผนรอบถัดไป`;
}

/**
 * สร้างรอบขายเริ่มต้นจากสินค้าเดิม (กรณีสินค้ายังไม่มีประวัติใน sellingRounds)
 */
export function buildDefaultRoundFromProduct(product, roundNo = 1) {
  const isPreorder = Number(product.leadDays || 0) > 0;
  const price = Number(product.price || 0);
  const cost = hasValue(product.cost) ? Number(product.cost) : null;
  const qty = Math.max(1, Number(product.stock || 10));

  return {
    id: `r-${product.id}-${roundNo}`,
    productId: product.id,
    shopId: product.shopId,
    roundNo,
    status: "active",
    startedAt: product.createdAt || new Date().toISOString(),
    closedAt: null,
    pickupDate: null,
    targetAudience: "",
    saleMode: isPreorder ? "preorder" : "ready",
    unitType: "piece",
    piecesPerPack: null,
    unitLabel: "ชิ้น",
    costsChecked: false,
    costItems: hasValue(cost)
      ? [{ id: `c-${product.id}-1`, name: "ต้นทุนต่อชิ้น (จากข้อมูลสินค้า)", type: "variable", amount: cost, coversUnits: 1 }]
      : [],
    price,
    readyPlan: isPreorder
      ? null
      : {
          expectedDemand: null,
          demandReason: "",
          uncertaintyPct: null,
          preparedQty: qty,
        },
    preorderPlan: isPreorder
      ? {
          capacityQty: qty,
          bottleneck: "",
          bookingCap: qty,
          closeDate: null,
          prepDays: Number(product.leadDays || 1),
        }
      : null,
    initialSnapshot: {
      capturedAt: product.createdAt || new Date().toISOString(),
      price,
      preparedQty: isPreorder ? null : qty,
      bookingCap: isPreorder ? qty : null,
    },
    actuals: {
      producedQty: null,
      leftoverQty: null,
      actualTotalCost: null,
      missedDemandCount: null,
      note: "",
      updatedAt: null,
    },
    nextExperiment: {
      focus: null,
      plannedPrice: null,
      plannedQty: null,
      plannedBottleneckFix: "",
      reason: "",
      savedAt: null,
    },
    funnel: null,
    audienceCheck: null,
  };
}

/**
 * รวมตัวเลขทั้งหมดสำหรับหน้า Learning Loop 4 คอมโพเนนท์ (จาก branch learnning-loop)
 * 1) Financial & Break-Even Milestone Bar
 * 2) Visibility & Sales Funnel
 * 3) Customer Segment Check
 * 4) AI Payload สำหรับ Gemini 3-Card Analysis + Q&A Chat
 */
export function deriveRoundMetrics(state, round, product) {
  const unit = unitLabelOf(round);
  const cost = computeCostSummary(round);
  const orders = computeRoundOrders(state, round);
  const diffs = snapshotDiffs(round);

  const isPreorder = round.saleMode === "preorder";
  const price = hasValue(round.price) ? Number(round.price) : Number(product?.price || 0);
  const targetSales = isPreorder
    ? hasValue(round.preorderPlan?.bookingCap)
      ? Number(round.preorderPlan.bookingCap)
      : null
    : hasValue(round.readyPlan?.expectedDemand)
      ? Number(round.readyPlan.expectedDemand)
      : null;

  const actualQty = isPreorder
    ? hasValue(round.preorderPlan?.bookingCap)
      ? Number(round.preorderPlan.bookingCap)
      : null
    : hasValue(round.readyPlan?.preparedQty)
      ? Number(round.readyPlan.preparedQty)
      : null;

  const soldQty = orders.deliveredUnits;
  const orderedQty = orders.orderedUnits;
  const revenue = orders.deliveredRevenue;

  // ต้นทุนรวม: ใช้ต้นทุนที่จ่ายจริง (actualTotalCost) ถ้ามี ไม่งั้นประมาณจากแผน (fixed + variable * qty)
  let totalCost = null;
  let costIsActual = false;
  let costDetail = MISSING_LABEL;
  if (hasValue(round.actuals?.actualTotalCost)) {
    totalCost = Number(round.actuals.actualTotalCost);
    costIsActual = true;
    costDetail = `ต้นทุนจ่ายจริง • จุดคุ้มทุน ${hasValue(cost.breakEvenUnits) ? fmtUnit(cost.breakEvenUnits, unit) : MISSING_LABEL}`;
  } else if (hasValue(cost.variablePerUnit) && hasValue(cost.fixedCost)) {
    const costUnits = isPreorder ? Math.max(soldQty, orderedQty) : Number(actualQty || soldQty || 0);
    totalCost = Math.round((cost.fixedCost + cost.variablePerUnit * costUnits) * 100) / 100;
    costDetail = isPreorder
      ? `ผันแปร ${fmtBaht(cost.variablePerUnit * costUnits)} + คงที่ ${fmtBaht(cost.fixedCost)} • คุ้มทุน ${fmtUnit(cost.breakEvenUnits, unit)}`
      : `ประมาณจาก ${fmtUnit(costUnits, unit)} • จุดคุ้มทุน ${fmtUnit(cost.breakEvenUnits, unit)}`;
  }

  const netProfit = hasValue(totalCost) ? Math.round((revenue - totalCost) * 100) / 100 : null;
  const profitMarginPct = hasValue(netProfit) && revenue > 0 ? Math.round((netProfit / revenue) * 100) : null;
  const breakEvenQty = cost.breakEvenUnits;
  const profitDiffFromBE = hasValue(breakEvenQty) ? soldQty - breakEvenQty : null;

  // Milestone Bar positions (clamp safely so pins don't clip edges)
  const barMax = Math.max(1, Number(actualQty || 0), Number(targetSales || 0), Number(breakEvenQty || 0), soldQty, orderedQty);
  const breakEvenPct = hasValue(breakEvenQty) ? Math.min(86, Math.max(12, Math.round((breakEvenQty / barMax) * 100))) : 50;
  const soldPct = Math.min(94, Math.max(8, Math.round((soldQty / barMax) * 100)));

  // Banner status copy
  const isProfitable = hasValue(netProfit) ? netProfit > 0 : hasValue(profitDiffFromBE) && profitDiffFromBE >= 0;
  const beatTarget = hasValue(targetSales) && soldQty >= targetSales;
  const bannerTone = isProfitable ? "profit" : hasValue(netProfit) && netProfit < 0 ? "loss" : "neutral";

  const bannerTitle = isProfitable
    ? beatTarget
      ? `รอบนี้ทำกำไรและทะลุเป้า! ส่งมอบจริง ${fmtUnit(soldQty, unit)} (สั่งซื้อ ${fmtUnit(orderedQty, unit)}) สูงกว่าเป้า ${fmtUnit(targetSales, unit)}`
      : `รอบนี้ผ่านจุดคุ้มทุนแล้ว! ส่งมอบจริง ${fmtUnit(soldQty, unit)} (สั่งซื้อ ${fmtUnit(orderedQty, unit)})`
    : `รอบนี้ส่งมอบแล้ว ${fmtUnit(soldQty, unit)} (สั่งซื้อ ${fmtUnit(orderedQty, unit)})${
        hasValue(breakEvenQty) && soldQty < breakEvenQty ? ` — เหลืออีก ${fmtUnit(breakEvenQty - soldQty, unit)} ถึงจุดคุ้มทุน` : ""
      }`;

  const bannerSub = hasValue(breakEvenQty)
    ? profitDiffFromBE >= 0
      ? `ผ่านจุดคุ้มทุน ${fmtUnit(breakEvenQty, unit)} มาแล้ว +${fmtUnit(profitDiffFromBE, unit)}${
          hasValue(netProfit) ? ` ทำกำไรสุทธิ ${netProfit >= 0 ? "+" : ""}${fmtBaht(netProfit)}` : ""
        }`
      : `จุดคุ้มทุนอยู่ที่ ${fmtUnit(breakEvenQty, unit)}${hasValue(netProfit) ? ` (สถานะปัจจุบัน ${fmtBaht(netProfit)})` : ""}`
    : "บันทึกต้นทุนครบถ้วนเพื่อคำนวณจุดคุ้มทุนและกำไรสุทธิของรอบนี้";

  const milestoneSummary = hasValue(breakEvenQty)
    ? `ขาย ${fmtUnit(breakEvenQty, unit)} แรกเพื่อคืนทุน${
        hasValue(totalCost) ? ` (${fmtBaht(totalCost)})` : ""
      } • ส่งมอบจริง ${fmtUnit(soldQty, unit)}${hasValue(netProfit) ? ` กำไรสุทธิ ${netProfit >= 0 ? "+" : ""}${fmtBaht(netProfit)}` : ""}`
    : `ส่งมอบแล้ว ${fmtUnit(soldQty, unit)} จากสั่งซื้อ ${fmtUnit(orderedQty, unit)}`;

  // 2) Visibility & Sales Funnel (use round.funnel if present, else derive gracefully from product.views/wishes)
  const impressions = hasValue(round.funnel?.impressions)
    ? Number(round.funnel.impressions)
    : hasValue(product?.views)
      ? Number(product.views)
      : null;
  const inquiries = hasValue(round.funnel?.inquiries)
    ? Number(round.funnel.inquiries)
    : hasValue(product?.wishBase)
      ? Number(product.wishBase) + (product?.wishedBy?.length || 0)
      : null;
  const inquiriesPctNum =
    hasValue(impressions) && impressions > 0 && hasValue(inquiries) ? Math.round((inquiries / impressions) * 1000) / 10 : null;
  const convFromInqNum =
    hasValue(inquiries) && inquiries > 0 ? Math.min(100, Math.round((orderedQty / inquiries) * 1000) / 10) : null;
  const convFromImpNum =
    hasValue(impressions) && impressions > 0 ? Math.round((orderedQty / impressions) * 1000) / 10 : null;
  const targetPct = hasValue(targetSales) && targetSales > 0 ? Math.round((soldQty / targetSales) * 100) : null;

  const funnel = {
    impressions,
    impressionsNote: round.funnel?.impressionsNote || "ยอดเข้าชมหน้าสินค้าในตลาดนัด EduMarket",
    inquiries,
    inquiriesPctNum,
    inquiriesPct: hasValue(inquiriesPctNum) ? `${inquiriesPctNum}% ของผู้มองเห็น` : MISSING_LABEL,
    soldQtyText: fmtUnit(soldQty, unit),
    soldSubText: `สั่งซื้อ ${fmtUnit(orderedQty, unit)} • ส่งมอบแล้ว ${fmtUnit(soldQty, unit)}${
      hasValue(actualQty) ? ` จากแผน ${fmtUnit(actualQty, unit)}` : ""
    }`,
    targetPct,
    convFromInqNum,
    convFromInq: hasValue(convFromInqNum) ? `${convFromInqNum}%` : MISSING_LABEL,
    convFromImp: hasValue(convFromImpNum) ? `${convFromImpNum}% จากการมองเห็นทั้งหมด` : MISSING_LABEL,
    insight:
      round.funnel?.insight ||
      (hasValue(inquiries) && orderedQty < inquiries
        ? `มีผู้สนใจ/แวะดู ${fmtNum(inquiries)} คน และสั่งซื้อจริง ${fmtUnit(orderedQty, unit)} ลองระบุเวลานัดรับและรูปสินค้าจริงให้ชัดขึ้นเพื่อปิดการขายเพิ่ม`
        : "เก็บข้อมูลการเข้าชมและยอดสั่งซื้อต่อเนื่องเพื่อวิเคราะห์อัตราปิดการขายในแต่ละขั้น"),
  };

  // 3) Customer Segment Check
  const audienceCheck = round.audienceCheck || null;

  return {
    unit,
    cost,
    orders,
    diffs,
    isPreorder,
    price,
    targetSales,
    actualQty,
    soldQty,
    orderedQty,
    revenue,
    totalCost,
    costIsActual,
    costDetail,
    netProfit,
    profitMarginPct,
    breakEvenQty,
    profitDiffFromBE,
    barMax,
    breakEvenPct,
    soldPct,
    bannerTone,
    bannerTitle,
    bannerSub,
    milestoneSummary,
    funnel,
    audienceCheck,
  };
}
