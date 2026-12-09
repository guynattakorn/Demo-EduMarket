// lib/setup-flow.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ปั้นร้าน: รายการขั้น (ใช้ทั้งหน้าภาพรวมและ Learning Loop) + แปลงแผนที่นักเรียนกรอกเป็นสินค้าและรอบขายจริง
import { St, ct } from "../utils/format.js";
import { NO_CAP_STOCK } from "../config/constants.js";

/** คำที่ใช้เรียกขั้นตอนตั้งร้านทั้งเว็บ: เรียนรู้ไปพร้อมกับตั้งร้านและขายจริง
 *  (คำว่า "บทเรียน" ใช้เฉพาะส่วน "บทเรียนจากอาจารย์" ที่อาจารย์โพสต์เพิ่ม — เจ้าของงานยืนยัน 7 ธ.ค. 2026) */
export const BUILD_TERM = "ปั้นร้าน";

/**
 * 6 ขั้น (หน้าจอใน setup/shell.js ใช้ id ชุดเดียวกัน)
 * learn = เรื่องที่จะได้รู้ / decide = สิ่งที่ต้องตัดสินใจให้ร้านเรา
 */
export const SETUP_STEPS = [
  {
    id: "s-prod",
    art: "bag",
    tint: "t-lime",
    title: "สินค้าและวิธีขาย",
    learn: "การขายในแอปมี 2 รูปแบบ ทำของไว้ก่อน กับ รับจองก่อน ต่างกันอย่างไร",
    decide: "ชื่อสินค้า วิธีขาย และกลุ่มลูกค้า",
  },
  {
    id: "s-cost",
    art: "flour",
    tint: "t-tan",
    title: "ต้นทุน",
    learn: "ต้นทุนที่จ่ายทุกชิ้น กับต้นทุนที่จ่ายครั้งเดียว",
    decide: "รายการต้นทุนจริงของสินค้าเรา",
  },
  {
    id: "s-price",
    art: "coin",
    tint: "t-amb",
    title: "ราคาและจุดคุ้มทุน",
    learn: "ตั้งราคาเท่านี้ ต้องขายกี่ชิ้นถึงจะเริ่มได้กำไร",
    decide: "ราคาขายต่อชิ้น",
  },
  {
    id: "s-qty",
    art: "box",
    tint: "t-amb",
    title: "จำนวนที่จะทำ",
    titlePre: "การรับจอง",
    learn: "ทำมากไปของเหลือ ทำน้อยไปเสียโอกาส",
    learnPre: "ประเมินว่าทำไหวกี่ชิ้น และต้องปิดรับจองวันไหน",
    decide: "จำนวนที่จะทำในรอบแรก",
    decidePre: "วันนัดรับ วันปิดรับจอง และจำนวนที่รับจองได้",
  },
  {
    id: "s-ad",
    art: "camera",
    tint: "t-vio",
    title: "หน้าประกาศ",
    learn: "คนซื้อเห็นแค่หน้าประกาศ ต้องบอกอะไรให้ครบ",
    decide: "รูป หมวด จุดนัดรับ ช่วงเวลา และรายละเอียด",
  },
  {
    id: "s-review",
    art: "clip",
    tint: "t-sky",
    title: "ตรวจแผนและลงขาย",
    learn: "ตัวเลขในแผนต้องไม่ขัดกันเอง",
    decide: "กดลงขายให้สินค้าขึ้นตลาดนัด",
  },
];

export const draftKey = (userId) => `edumarket-setup-draft:${userId}`;

/** อ่านแผนที่กำลังกรอกค้างไว้ของนักเรียนคนนี้ (เก็บในเครื่อง) */
export function readDraft(userId) {
  try {
    const raw = JSON.parse(localStorage.getItem(draftKey(userId)));
    return raw && raw.d ? raw : null;
  } catch {
    return null;
  }
}

/**
 * สถานะของแต่ละขั้นสำหรับหน้าภาพรวม
 * state: "todo" (ยังไม่เริ่ม) | "need" (ยังขาด n อย่าง) | "done" (ครบแล้ว) | "live" (ลงขายแล้ว)
 */
export function setupProgress(userId) {
  const draft = readDraft(userId);
  const sum = draft?.sum || null;
  const mode = sum?.mode || draft?.d?.mode || null;
  const atIndex = Math.max(0, SETUP_STEPS.findIndex((s) => s.id === (sum?.at || draft?.at)));
  const started = Boolean(sum?.started);
  const published = Boolean(sum?.published);
  const steps = SETUP_STEPS.map((step, index) => {
    const need = sum?.missing?.[step.id] || 0;
    let state = "todo";
    let note = "ยังไม่เริ่ม";
    if (step.id === "s-review") {
      if (published) [state, note] = ["live", "ลงขายแล้ว"];
      else if (started && sum.total === 0) [state, note] = ["done", "พร้อมลงขาย"];
      else if (started && index <= atIndex) [state, note] = ["need", `ยังขาดอีก ${sum.total} อย่าง`];
    } else if (started && need === 0 && (index <= atIndex || published)) [state, note] = ["done", "ใส่ครบแล้ว"];
    else if (started && need > 0 && index <= atIndex) [state, note] = ["need", `ยังขาด ${need} อย่าง`];
    const pre = mode === "pre";
    return {
      ...step,
      index,
      state,
      note,
      title: pre && step.titlePre ? step.titlePre : step.title,
      learn: pre && step.learnPre ? step.learnPre : step.learn,
      decide: pre && step.decidePre ? step.decidePre : step.decide,
    };
  });
  const doneCount = steps.filter((s) => s.state === "done" || s.state === "live").length;
  // ขั้นถัดไปที่ควรทำ: ข้อแรกที่ยังไม่ครบ
  const next = published ? null : steps.find((s) => s.state !== "done") || steps[steps.length - 1];
  return { steps, started, published, doneCount, next, name: sum?.name || "", mode, productId: sum?.productId || null };
}

const SLOT_TIME = { พักเช้า: "10:30", พักเที่ยง: "12:00", หลังเลิกเรียน: "16:00" };
/** ช่วงเวลานัดรับที่นักเรียนเลือก -> รอบเวลาของแอป (ใช้เทียบกับเวลาที่ลูกค้าเลือกจริง) */
export const slotTimes = (slots = []) => slots.map((s) => SLOT_TIME[s]).filter(Boolean);

/**
 * แปลงแผนจากปั้นร้าน (setup/lessons.js -> exportPlan) เป็นสินค้า + รอบขาย
 * รอบขายเก็บ "การตัดสินใจตอนปั้นร้าน" ทั้งหมดไว้ใน round.setup ให้ Learning Loop ย้อนมาเทียบกับผลขายจริง
 */
export function planToRecords(plan, { data, shop, user, image, images }) {
  const existingProduct = plan.productId ? data.products.find((p) => p.id === plan.productId) : null;
  const productId = existingProduct?.id || St("p");
  const isPre = plan.mode === "pre";
  const now = ct();
  // v83: รับจองไม่กรอกจำนวนสูงสุด = รับเท่าไรก็ได้
  const noCap = isPre && (plan.qty === null || plan.qty === undefined || plan.qty === "");
  const qty = noCap ? null : Math.max(0, Math.round(Number(plan.qty) || 0));
  const price = Number(plan.price);
  const cost = plan.variablePerUnit == null ? null : Math.round(Number(plan.variablePerUnit) * 100) / 100;

  const product = {
    ...(existingProduct || {}),
    id: productId,
    shopId: shop.id,
    name: plan.name,
    price,
    cost,
    stock: noCap ? NO_CAP_STOCK : qty,
    noCap,
    category: plan.category,
    description: plan.description,
    image: image || existingProduct?.image || "",
    images: images?.length ? images : existingProduct?.images || (image || existingProduct?.image ? [image || existingProduct.image] : []),
    emoji: existingProduct?.emoji || "",
    color: existingProduct?.color || shop.color || "lime",
    leadDays: isPre ? Math.max(1, Math.round(Number(plan.prepDays) || 1)) : 0,
    active: true,
    createdAt: existingProduct?.createdAt || now,
    pickupPlace: plan.place || "",
    pickupSlots: plan.slots || [],
    fromSetup: true,
  };

  const existingRound =
    (plan.roundId && (data.sellingRounds || []).find((r) => r.id === plan.roundId)) ||
    (data.sellingRounds || []).find((r) => r.productId === productId && r.status === "active");
  const roundId = existingRound?.id || `r-${productId}-1`;
  const costItems = (plan.costItems || []).map((it, i) => ({
    id: `c-${productId}-${i + 1}`,
    name: it.what ? `${it.label}: ${it.what}` : it.label,
    type: it.type,
    amount: it.amount,
    coversUnits: it.type === "variable" ? it.coversUnits : null,
  }));

  const round = {
    id: roundId,
    productId,
    shopId: shop.id,
    roundNo: existingRound?.roundNo || 1,
    status: "active",
    startedAt: existingRound?.startedAt || now,
    closedAt: null,
    pickupDate: isPre ? plan.pickupDate : null,
    targetAudience: (plan.who || []).join(", "),
    saleMode: isPre ? "preorder" : "ready",
    unitType: "piece",
    piecesPerPack: null,
    unitLabel: "ชิ้น",
    costsChecked: true,
    costItems,
    price,
    readyPlan: isPre ? null : { expectedDemand: null, demandReason: "", uncertaintyPct: null, preparedQty: qty },
    preorderPlan: isPre
      ? { capacityQty: qty, bottleneck: "", bookingCap: qty, openDays: plan.openDays ?? null, prepDays: plan.prepDays, openDate: null, closeDate: plan.closeDate || null }
      : null,
    initialSnapshot: { capturedAt: now, price, preparedQty: isPre ? null : qty, bookingCap: isPre ? qty : null },
    actuals: { producedQty: null, leftoverQty: null, actualTotalCost: null, missedDemandCount: null, note: "", updatedAt: null },
    nextExperiment: { focus: null, plannedPrice: null, plannedQty: null, plannedBottleneckFix: "", reason: "", savedAt: null },
    // การตัดสินใจและคำตอบจากทุกขั้น (ข้อมูลชุดที่ 2 ของ Learning Loop)
    setup: {
      by: user.id,
      savedAt: now,
      who: plan.who || [],
      fit: plan.fit || {},
      mode: plan.mode,
      source: plan.source || null, // v81: ทำเอง (make) หรือซื้อมาขาย (buy)
      variablePerUnit: cost,
      fixedCost: Number(plan.fixedCost) || 0,
      breakEvenUnits: plan.breakEvenUnits ?? null,
      qty,
      openDays: plan.openDays ?? null,
      category: plan.category,
      place: plan.place || "",
      slots: plan.slots || [],
      descriptionLength: (plan.description || "").length,
      hasImage: Boolean(image || existingProduct?.image),
    },
  };
  return { product, round };
}

/* ---------- หน้าแก้ไขสินค้า (ProductPlanEditor): ปรับได้ทุกค่าเหมือนตอนปั้นร้านครั้งแรก ----------
   ตัวเลือกชุดเดียวกับ setup/lessons.js (WHO, SLOTS) — ถ้าแก้ที่นั่นให้แก้ที่นี่ด้วย */
export const PLAN_WHO = ["เพื่อนในห้อง", "เพื่อนต่างห้องหรือต่างชั้น", "ครูและบุคลากร", "ผู้ปกครอง"];
export const PLAN_SLOTS = ["ก่อนเข้าเรียน", "พักเช้า", "พักเที่ยง", "หลังเลิกเรียน"];

/** รอบล่าสุดของสินค้า (ไม่มีบันทึกรอบ = null) */
export function lastRoundOf(data, productId) {
  const rounds = (data.sellingRounds || []).filter((r) => r.productId === productId);
  return rounds.sort((x, y) => Number(y.roundNo || 0) - Number(x.roundNo || 0))[0] || null;
}

/** จุดคุ้มทุน (สูตรเดียวกับ setup/core.js beCalc): ต้องขายกี่ชิ้นจึงได้เงินที่จ่ายไปคืน */
export function breakEven(P, V, F) {
  if (P == null || V == null || F == null) return null;
  const c = Math.round((P - V) * 100) / 100;
  if (c <= 0) return { none: true, c };
  if (F <= 0) return { units: 0, c };
  return { units: Math.ceil(F / c - 1e-9), c };
}

/** กด "เพิ่มสินค้า": ถ้าแผนที่ค้างอยู่เป็นของสินค้าที่ลงขายไปแล้ว (หรือกำลังแก้สินค้าเดิม) เริ่มแผนใหม่ให้
 *  แผนสินค้าใหม่ที่ยังทำไม่เสร็จเก็บไว้ทำต่อ (ผลเดียวกับปุ่ม "ลงขายสินค้าชิ้นใหม่" ใน setup/) */
export function freshDraftForNewProduct(userId) {
  const draft = readDraft(userId);
  if (draft && (draft.sum?.published || draft.d?.published || draft.d?.productId)) {
    try {
      localStorage.removeItem(draftKey(userId));
    } catch {
      /* ignore */
    }
  }
}
