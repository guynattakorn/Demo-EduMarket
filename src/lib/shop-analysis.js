// lib/shop-analysis.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// Learning Loop ในร้านของฉัน: วิเคราะห์ ไม่ใช่แค่โชว์ตัวเลข
//   1) เทียบกับตลาด  — ตัวเลขของเราอยู่ตรงไหนเมื่อเทียบกับสินค้าของร้านอื่นในหมวดเดียวกัน
//   2) หาสาเหตุ      — โยงผลขายจริงกลับไปหาสิ่งที่ตั้งไว้ตอนทำปั้นร้าน
//   3) รอบถัดไป      — สิ่งที่ลองทำได้ทันที พร้อมผลที่คำนวณจากตัวเลขของร้านเราเอง
// ข้อมูล 3 ชุดที่ใช้: โปรไฟล์ร้าน/สมาชิก (users, shops, classes) + แผนจากปั้นร้าน (sellingRounds[].setup, costItems…)
// + ผลขายจริง (orders, reviews, products.views, actuals) — ทุกตัวเลขคำนวณจากข้อมูลในแอป ไม่มีค่ามาตรฐานจากภายนอก
import { categoryOf, timeLabel } from "../config/constants.js";
import { computeCostSummary, computeRoundOrders, hasValue } from "./learning-loop.js";
import { slotTimes } from "./setup-flow.js";

/** เปิดดูน้อยกว่านี้ยังไม่สรุป "คนดูแล้วกดสั่ง" (ตัวอย่างน้อยเกินไป) */
export const MIN_VIEWS = 10;
/** ต้องมีสินค้าของร้านอื่นอย่างน้อยเท่านี้จึงจะเทียบได้ */
export const MIN_PEERS = 3;
/** คำสั่งซื้อขั้นต่ำก่อนสรุปเรื่องกลุ่มคนซื้อหรือช่วงเวลานัดรับ */
const MIN_ORDERS = 5;

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
export const fmt = (n, digits = 1) =>
  n === null || n === undefined || !Number.isFinite(Number(n))
    ? "–"
    : new Intl.NumberFormat("th-TH", { maximumFractionDigits: digits }).format(Number(n));
const baht = (n) => `${fmt(n, 2)} บาท`;
const median = (sorted) => {
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** ตัวเลขจริงของสินค้าหนึ่งชิ้น (ใช้สูตรเดียวกันกับสินค้าของเราและของร้านอื่น) */
export function productFacts(state, p) {
  let orderCount = 0;
  let units = 0;
  let deliveredUnits = 0;
  let revenue = 0;
  let cancelled = 0;
  const buyers = [];
  const times = [];
  for (const o of state.orders || []) {
    const lines = (o.items || []).filter((it) => it.productId === p.id);
    if (!lines.length) continue;
    const qty = lines.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
    if (o.status === "cancelled") {
      cancelled++;
      continue;
    }
    orderCount++;
    units += qty;
    buyers.push(o.buyer);
    if (o.time) times.push(o.time);
    if (o.status === "delivered") {
      deliveredUnits += qty;
      revenue += lines.reduce((sum, it) => sum + Number(it.price || 0) * (Number(it.qty) || 0), 0);
    }
  }
  // คำสั่งซื้อย้อนหลังที่เก็บไว้กับรอบขาย (รอบที่ปิดไปแล้ว)
  for (const r of state.sellingRounds || []) {
    if (r.productId !== p.id || !r.archivedOrders) continue;
    orderCount += Number(r.archivedOrders.orderCount || 0);
    units += Number(r.archivedOrders.orderedUnits || 0);
    deliveredUnits += Number(r.archivedOrders.deliveredUnits || 0);
    revenue += Number(r.archivedOrders.deliveredRevenue || 0);
  }
  const reviews = (state.reviews || []).filter((r) => r.productId === p.id);
  const views = Number(p.views) || 0;
  const price = Number(p.price) || 0;
  const cost = hasValue(p.cost) ? Number(p.cost) : null;
  return {
    id: p.id,
    name: p.name,
    shopId: p.shopId,
    category: p.category,
    views,
    wishes: (Number(p.wishBase) || 0) + (p.wishedBy || []).length,
    orderCount,
    units,
    deliveredUnits,
    revenue: r2(revenue),
    cancelled,
    conv: views > 0 ? (orderCount / views) * 100 : null,
    rating: reviews.length ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length : null,
    reviewCount: reviews.length,
    reviews,
    price,
    cost,
    marginPct: cost !== null && price > 0 ? ((price - cost) / price) * 100 : null,
    leadDays: Number(p.leadDays) || 0,
    descLen: String(p.description || "").trim().length,
    hasImage: Boolean(p.image),
    daysListed: p.createdAt ? Math.max(0, Math.floor((Date.now() - Date.parse(p.createdAt)) / 864e5)) : null,
    stock: p.noCap ? null : Number(p.stock) || 0,
    buyers,
    times,
  };
}

/** กลุ่มที่ใช้เทียบ: สินค้าของร้านอื่นในหมวดเดียวกัน (ถ้ามีไม่ถึง 3 รายการ ใช้ทั้งตลาดนัด) */
export function peerGroup(state, product) {
  const others = (state.products || []).filter((p) => p.id !== product.id && p.shopId !== product.shopId && p.active !== false);
  const same = others.filter((p) => categoryOf(p) === categoryOf(product));
  const byCategory = same.length >= MIN_PEERS;
  const list = byCategory ? same : others;
  return {
    scope: byCategory ? "category" : "market",
    label: byCategory ? `หมวด ${categoryOf(product)}` : "ทั้งตลาดนัด",
    products: list,
    shopCount: new Set(list.map((p) => p.shopId)).size,
  };
}

/** ตำแหน่งของเราในกลุ่ม: แบ่งกลุ่มเป็น 3 ส่วนเท่า ๆ กัน -> สูง / ปานกลาง / ต่ำ */
function compare(ours, peers) {
  const list = peers.filter((p) => p.value !== null && p.value !== undefined && Number.isFinite(p.value)).sort((a, b) => a.value - b.value);
  const values = list.map((p) => p.value);
  if (ours === null || ours === undefined || !Number.isFinite(ours) || values.length < MIN_PEERS)
    return { verdict: "na", n: values.length, peers: list, median: median(values), min: values[0] ?? null, max: values[values.length - 1] ?? null };
  const below = values.filter((v) => v < ours).length;
  const equal = values.filter((v) => v === ours).length;
  const position = (below + equal / 2) / values.length;
  const med = median(values);
  // เท่ากับหรือใกล้ค่ากลางมาก (ห่างไม่เกิน 2%) = ใกล้เคียง เช่น รีวิว 4.5 กับค่ากลาง 4.5 ไม่นับว่า "ต่ำกว่า"
  // และจะบอกว่าต่ำกว่า/สูงกว่าได้ ก็ต่อเมื่อตัวเลขต่ำกว่า/สูงกว่าค่ากลางจริง
  const near = Math.abs(ours - med) <= Math.abs(med) * 0.02 + 1e-9;
  const verdict = near ? "mid" : position >= 2 / 3 && ours > med ? "high" : position <= 1 / 3 && ours < med ? "low" : "mid";
  return {
    verdict,
    n: values.length,
    peers: list,
    median: median(values),
    min: values[0],
    max: values[values.length - 1],
    rank: values.filter((v) => v > ours).length + 1,
    of: values.length + 1,
  };
}

const VERDICT_TEXT = {
  high: { high: "สูง", mid: "ปานกลาง", low: "ต่ำกว่าเกณฑ์" },
  neutral: { high: "สูงกว่าส่วนใหญ่", mid: "ใกล้ค่ากลาง", low: "ต่ำกว่าส่วนใหญ่" },
};
/** สีของป้ายผล: สิ่งที่ยิ่งสูงยิ่งดีใช้ ดี/กลาง/ควรดู ส่วนราคาไม่มีดีหรือแย่ในตัวเอง */
const tone = (better, verdict) =>
  verdict === "na" ? "na" : better === "neutral" ? "info" : verdict === "high" ? "good" : verdict === "low" ? "bad" : "mid";

function buildBenchmarks(facts, peerFacts, group, unit = "ชิ้น", early = false) {
  // ร้านอื่นไม่ระบุชื่อ: ส่งออกแค่ค่าตัวเลข (ยอดคนดูและต้นทุนของร้านอื่นไม่ใช่ข้อมูลสาธารณะ)
  const peersOf = (pick, ok = () => true) => peerFacts.filter(ok).map((f) => ({ value: pick(f) }));
  const groupText = group.scope === "category" ? "ในหมวดเดียวกัน" : "ในตลาดนัด";
  const defs = [
    {
      key: "conv",
      label: "คนดูแล้วกดสั่ง",
      how: "จำนวนคำสั่งซื้อ หารด้วย จำนวนครั้งที่มีคนเปิดดูประกาศ",
      unit: "%",
      digits: 1,
      better: "high",
      ours: facts.views >= MIN_VIEWS ? facts.conv : null,
      thin: facts.views < MIN_VIEWS ? `มีคนเปิดดู ${fmt(facts.views, 0)} ครั้ง ยังน้อยเกินไปที่จะเทียบ ต้องมีอย่างน้อย ${MIN_VIEWS} ครั้ง` : null,
      peers: peersOf(
        (f) => f.conv,
        (f) => f.views >= MIN_VIEWS,
      ),
    },
    {
      key: "views",
      label: "คนเปิดดูประกาศ",
      how: "จำนวนครั้งที่มีคนกดเข้ามาดูหน้าประกาศตั้งแต่ลงขาย",
      unit: "ครั้ง",
      digits: 0,
      better: "high",
      ours: facts.views,
      // เพิ่งลงขายและยังไม่มีคำสั่งซื้อ: ยังเร็วเกินไปที่จะตัดสินว่าคนเห็นมากหรือน้อย
      thin: early ? "เพิ่งลงขาย ยังเร็วเกินไปที่จะเทียบจำนวนคนดูกับร้านที่ขายมานานกว่า" : null,
      peers: peersOf((f) => f.views),
    },
    {
      key: "price",
      label: "ราคาขาย",
      how: `ราคาต่อ${unit}ที่ตั้งไว้ตอนนี้`,
      unit: "บาท",
      digits: 2,
      better: "neutral",
      ours: facts.price,
      peers: peersOf((f) => f.price),
    },
    {
      key: "margin",
      label: `กำไรต่อ${unit} เทียบกับราคา`,
      how: `ราคาขาย ลบ ต้นทุนต่อ${unit} แล้วคิดเป็นกี่ % ของราคา`,
      unit: "%",
      digits: 0,
      better: "high",
      ours: facts.marginPct,
      thin: facts.marginPct === null ? `ยังไม่ได้ใส่ต้นทุนต่อ${unit}` : null,
      peers: peersOf((f) => f.marginPct),
    },
    {
      key: "rating",
      label: "คะแนนรีวิว",
      how: "คะแนนเฉลี่ยจากรีวิวของคนที่ซื้อไปแล้ว เต็ม 5",
      unit: "ดาว",
      digits: 1,
      better: "high",
      ours: facts.reviewCount ? facts.rating : null,
      thin: facts.reviewCount ? null : "ยังไม่มีรีวิว",
      peers: peersOf(
        (f) => f.rating,
        (f) => f.reviewCount > 0,
      ),
    },
    {
      key: "sold",
      label: "ขายแล้ว",
      how: "จำนวนที่ส่งมอบสำเร็จแล้ว นับรวมทุกรอบขาย",
      unit,
      digits: 0,
      better: "high",
      ours: facts.deliveredUnits,
      thin: early ? "เพิ่งลงขาย ยังเร็วเกินไปที่จะเทียบยอดขายกับร้านที่ขายมานานกว่า" : null,
      peers: peersOf((f) => f.deliveredUnits),
    },
  ];
  return defs.map((d) => {
    const c = compare(d.ours, d.peers);
    if (d.thin) c.verdict = "na"; // มีตัวเลข แต่ยังไม่ควรตัดสิน
    const verdictText = c.verdict === "na" ? "ยังเทียบไม่ได้" : VERDICT_TEXT[d.better === "neutral" ? "neutral" : "high"][c.verdict];
    const value = `${fmt(d.ours, d.digits)}${d.unit === "%" ? "%" : " " + d.unit}`;
    const mid = `${fmt(c.median, d.digits)}${d.unit === "%" ? "%" : " " + d.unit}`;
    let sentence;
    if (c.verdict === "na") sentence = d.thin || `มีสินค้าของร้านอื่น${groupText}ให้เทียบแค่ ${c.n} รายการ ยังน้อยเกินไป`;
    else if (d.better === "neutral")
      sentence = `${d.label} ${value} ของร้านเรา ${c.verdict === "high" ? "สูงกว่า" : c.verdict === "low" ? "ต่ำกว่า" : "ใกล้เคียงกับ"}สินค้าส่วนใหญ่${groupText} ค่ากลางของกลุ่มคือ ${mid}`;
    else
      sentence = `${d.label} ${value} ของร้านเรา เมื่อเทียบกับสินค้า ${c.n} รายการ${groupText} ถือว่า${c.verdict === "low" ? "" : "อยู่ในเกณฑ์ "}${verdictText} ค่ากลางของกลุ่มคือ ${mid}`;
    return { ...d, ...c, verdictText, tone: tone(d.better, c.verdict), sentence };
  });
}

const WHO_GROUP = { เพื่อนในห้อง: "same", เพื่อนต่างห้องหรือต่างชั้น: "other", ครูและบุคลากร: "staff" };
const GROUP_LABEL = { same: "เพื่อนในห้องเดียวกับร้าน", other: "เพื่อนต่างห้องหรือต่างชั้น", staff: "ครูและบุคลากร" };

/** ใครซื้อจริง: ใช้ห้องเรียนและบทบาทจากข้อมูลลงทะเบียนของผู้ซื้อ */
function buyerMix(state, shop, facts) {
  const users = new Map((state.users || []).map((u) => [u.id, u]));
  const mix = { same: 0, other: 0, staff: 0 };
  let known = 0;
  for (const id of facts.buyers) {
    const u = users.get(id);
    if (!u) continue;
    known++;
    if (u.role === "teacher" || u.role === "admin") mix.staff++;
    else if (shop.classId && u.classId === shop.classId) mix.same++;
    else mix.other++;
  }
  const top = Object.entries(mix).sort((a, b) => b[1] - a[1])[0];
  return { mix, known, top: known ? top[0] : null, topCount: known ? top[1] : 0 };
}

/**
 * วิเคราะห์สินค้าหนึ่งชิ้นของร้าน
 * คืนค่า { facts, group, benchmarks, findings, actions, headline, sources, round, prev }
 */
export function analyzeProduct(state, shop, product) {
  const facts = productFacts(state, product);
  const group = peerGroup(state, product);
  const peerFacts = group.products.map((p) => productFacts(state, p));

  const rounds = (state.sellingRounds || []).filter((r) => r.productId === product.id).sort((a, b) => Number(a.roundNo || 0) - Number(b.roundNo || 0));
  const round = [...rounds].reverse().find((r) => r.status === "active") || rounds[rounds.length - 1] || null;
  const prevRound = round ? [...rounds].reverse().find((r) => Number(r.roundNo || 0) < Number(round.roundNo || 0)) || null : null;
  const setup = round?.setup || null;
  const costSum = round ? computeCostSummary(round, product.price) : null;
  const V = costSum?.variablePerUnit ?? facts.cost; // ต้นทุนต่อหน่วยขาย
  const F = costSum && hasValue(costSum.fixedCost) ? costSum.fixedCost : null; // ต้นทุนครั้งเดียว
  const perUnit = V !== null && V !== undefined ? r2(facts.price - V) : null; // กำไรต่อหน่วยขาย
  const breakEvenAt = (price) => (V === null || V === undefined || F === null || price - V <= 0 ? null : F === 0 ? 0 : Math.ceil(F / (price - V) - 1e-9));
  const breakEven = breakEvenAt(facts.price);
  const roundOrders = round ? computeRoundOrders(state, round) : null;
  // ตัวเลขของรอบนี้: ถ้าสินค้ามีรอบขายเดียว คำสั่งซื้อทั้งหมดของสินค้าคือของรอบนี้
  const single = rounds.length <= 1;
  const rUnits = single ? facts.units : (roundOrders?.orderedUnits ?? 0);
  const rRevenue = single ? facts.revenue : (roundOrders?.deliveredRevenue ?? 0);
  const unit = round?.unitLabel || "ชิ้น";
  // ต้นทุนของเราใช้ตัวเดียวกับในแผน (รายการต้นทุนของรอบขาย) เพื่อให้ตัวเลขทั้งหน้าตรงกัน
  if (V !== null && V !== undefined) {
    facts.cost = V;
    facts.marginPct = facts.price > 0 ? ((facts.price - V) / facts.price) * 100 : null;
  }
  // เพิ่งลงขาย: คนดูยังไม่ถึงเกณฑ์ ยังไม่มีคำสั่งซื้อ และลงขายมาไม่ถึง 3 วัน
  const early = facts.views < MIN_VIEWS && facts.orderCount === 0 && facts.daysListed !== null && facts.daysListed < 3;
  const benchmarks = buildBenchmarks(facts, peerFacts, group, unit, early);
  const bm = Object.fromEntries(benchmarks.map((b) => [b.key, b]));
  const isPre = round ? round.saleMode === "preorder" : facts.leadDays > 0;
  const planned = round ? (isPre ? round.preorderPlan?.bookingCap : round.readyPlan?.preparedQty) : null;
  const actuals = round?.actuals || {};
  const who = setup?.who?.length ? setup.who : round?.targetAudience ? [round.targetAudience] : [];
  const buyers = buyerMix(state, shop, facts);
  const medianLead = median(peerFacts.map((f) => f.leadDays).sort((a, b) => a - b));

  const findings = [];
  const actions = [];
  const addAction = (a) => {
    if (!actions.some((x) => x.id === a.id)) actions.push(a);
  };

  const fewData = facts.views < MIN_VIEWS && facts.orderCount === 0;
  const newListing = facts.daysListed !== null && facts.daysListed < 3;

  // ---- ข้อมูลยังน้อย
  if (fewData) {
    findings.push({
      id: "few-data",
      tone: "info",
      seen: `ยังมีข้อมูลน้อย มีคนเปิดดู ${fmt(facts.views, 0)} ครั้ง และยังไม่มีคำสั่งซื้อ`,
      plan: [],
      causes: [newListing ? (facts.daysListed === 0 ? "เพิ่งลงขายวันนี้" : `เพิ่งลงขายได้ ${facts.daysListed} วัน`) : "ยังมีคนเห็นประกาศน้อย"],
      check: `ต้องมีคนเปิดดูอย่างน้อย ${MIN_VIEWS} ครั้ง แอปจึงจะเทียบกับร้านอื่นได้อย่างเชื่อถือได้`,
    });
    addAction({
      id: "share",
      from: "few-data",
      focus: "keep",
      title: "พาคนเข้ามาดูประกาศก่อน",
      how: "บอกกลุ่มคนที่เราตั้งใจขายว่าลงขายแล้ว แล้วส่งลิงก์สินค้าให้ (ปุ่มแชร์อยู่ในหน้าสินค้า)",
      effect: who.length ? `กลุ่มที่เลือกไว้ตอนปั้นร้าน: ${who.join(", ")}` : null,
      button: null,
    });
  }

  // ---- ขายขาดทุนทุกชิ้น
  if (perUnit !== null && perUnit <= 0) {
    findings.push({
      id: "loss",
      tone: "bad",
      seen: perUnit < 0 ? `ขายหนึ่ง${unit}ขาดทุน ${baht(Math.abs(perUnit))}` : `ราคาขายเท่ากับต้นทุนต่อ${unit}พอดี ขายเท่าไรก็ไม่มีกำไร`,
      plan: [
        { label: "ราคาขาย", value: baht(facts.price) },
        { label: `ต้นทุนต่อ${unit}`, value: baht(V) },
      ],
      causes: [`ราคาที่ตั้งไว้ไม่ครอบคลุมต้นทุนต่อ${unit} ยิ่งขายมากยิ่งขาดทุนมาก`],
      check: "เปิดรายการต้นทุนดูว่ามีรายการไหนใส่ผิด หรือมีรายการไหนลดได้",
    });
    addAction({
      id: "fix-loss",
      from: "loss",
      focus: "price",
      title: "แก้ราคาหรือต้นทุนก่อนขายต่อ",
      how: `เปิดตัวช่วยคำนวณในขั้นราคา เลื่อนราคาจนเส้นกำไรข้ามศูนย์ หรือกลับไปลดต้นทุนต่อ${unit}`,
      effect: `ตอนนี้ทุก${unit}ที่ขายได้ ${perUnit < 0 ? `ขาดทุน ${baht(Math.abs(perUnit))}` : "ไม่มีกำไร"}`,
      button: { type: "setup", at: "s-price", label: "เปิดตัวช่วยคำนวณราคา" },
    });
  }

  // ---- คนดูเยอะ แต่กดสั่งน้อย (ดูสาเหตุจากสิ่งที่ตั้งไว้ตอนปั้นร้าน)
  // เข้าเงื่อนไขเมื่ออยู่กลุ่มล่างของตลาด หรือมีคนดูมากกว่าร้านส่วนใหญ่แต่ยังสั่งน้อยกว่าค่ากลาง
  const convLow = bm.conv.verdict === "low";
  const convUnderMid = bm.conv.verdict !== "na" && bm.conv.median !== null && facts.conv < bm.conv.median;
  if (convLow ? bm.views.verdict !== "low" : convUnderMid && bm.views.verdict === "high") {
    const causes = [];
    const plan = [{ label: "ราคาที่ตั้งไว้", value: baht(facts.price) }];
    if (who.length) plan.push({ label: "กลุ่มคนซื้อที่เลือกไว้", value: who.join(", ") });
    if (bm.price.verdict === "high") {
      causes.push(`ราคา ${baht(facts.price)} สูงกว่าสินค้าส่วนใหญ่ใน${group.label} ซึ่งค่ากลางอยู่ที่ ${baht(bm.price.median)}${who.length ? ` อาจสูงเกินกว่าที่ ${who.join(", ")} พร้อมจ่าย` : ""}`);
      const beMid = breakEvenAt(bm.price.median);
      addAction({
        id: "compare-price",
        from: "funnel",
        focus: "price",
        title: "ลองเทียบราคาใหม่ในตัวช่วยคำนวณ",
        how: `เลื่อนราคาลงมาใกล้ค่ากลางของกลุ่ม (${baht(bm.price.median)}) แล้วดูว่าจุดคุ้มทุนเปลี่ยนไปเท่าไร ก่อนตัดสินใจเอง`,
        effect:
          breakEven !== null && beMid !== null
            ? `ที่ราคา ${baht(bm.price.median)} ต้องขาย ${fmt(beMid, 0)} ${unit}ถึงจะคืนทุน จากตอนนี้ ${fmt(breakEven, 0)} ${unit}`
            : beMid === null && V !== null && V !== undefined && bm.price.median <= V
              ? `ระวัง ราคากลางของกลุ่ม (${baht(bm.price.median)}) ไม่สูงกว่าต้นทุนต่อ${unit}ของเรา (${baht(V)}) ถ้าจะลดราคาต้องลดต้นทุนด้วย`
              : null,
        button: { type: "setup", at: "s-price", label: "เปิดตัวช่วยคำนวณราคา" },
      });
    }
    if (!facts.hasImage || facts.descLen < 40) {
      const lacks = [!facts.hasImage ? "ยังไม่มีรูปสินค้า" : null, facts.descLen < 40 ? `รายละเอียดมีแค่ ${facts.descLen} ตัวอักษร` : null].filter(Boolean);
      plan.push({ label: "หน้าประกาศ", value: lacks.join(" และ ") });
      causes.push(`หน้าประกาศยังตอบคำถามของคนซื้อไม่ครบ (${lacks.join(" และ ")}) คนเข้ามาดูแล้วจึงยังไม่มั่นใจพอจะสั่ง`);
      addAction({
        id: "fix-listing",
        from: "funnel",
        focus: "keep",
        title: "เติมหน้าประกาศให้ครบ",
        how: [!facts.hasImage ? "ใส่รูปที่เห็นของชัด" : null, facts.descLen < 40 ? "เขียนรายละเอียดให้ครบ 4 อย่างจากขั้นหน้าประกาศ: ของคืออะไร จุดเด่น ได้กี่ชิ้น นัดรับที่ไหนเมื่อไร" : null].filter(Boolean).join(" และ"),
        effect: `ตอนนี้มีคนดู ${fmt(facts.views, 0)} ครั้ง แต่สั่ง ${fmt(facts.orderCount, 0)} ครั้ง`,
        button: { type: "setup", at: "s-ad", label: "แก้หน้าประกาศ" },
      });
    }
    if (isPre && medianLead !== null && facts.leadDays > medianLead) {
      plan.push({ label: "เวลารอของ", value: `${facts.leadDays} วัน` });
      causes.push(`ต้องรอของ ${facts.leadDays} วัน นานกว่าสินค้าส่วนใหญ่ในกลุ่ม (ค่ากลาง ${fmt(medianLead, 0)} วัน)`);
    }
    if (bm.rating.verdict === "low") causes.push(`คะแนนรีวิว ${fmt(facts.rating, 1)} ต่ำกว่าสินค้าส่วนใหญ่ในกลุ่ม คนที่เข้ามาดูอาจลังเล`);
    if (!causes.length) causes.push("ข้อมูลในแอปยังชี้ไม่ได้ว่าเพราะอะไร ราคา หน้าประกาศ และรีวิวอยู่ในเกณฑ์ใกล้เคียงกับร้านอื่น");
    findings.push({
      id: "funnel",
      tone: convLow ? "bad" : "warn",
      seen: `มีคนเปิดดู ${fmt(facts.views, 0)} ครั้ง แต่สั่งซื้อ ${fmt(facts.orderCount, 0)} ครั้ง (${fmt(facts.conv, 1)}%) ${
        convLow ? `ต่ำกว่าสินค้าส่วนใหญ่ใน${group.label}` : `ต่ำกว่าค่ากลางของ${group.label} (${fmt(bm.conv.median, 1)}%)`
      }`,
      plan,
      causes,
      check: "ถามคนที่เข้ามาดูแต่ยังไม่สั่ง 3 คน ว่าติดตรงไหน: ราคา ไม่แน่ใจว่าของเป็นอย่างไร หรือรับของไม่สะดวก",
    });
  }

  // ---- คนเห็นน้อย
  if (!fewData && bm.views.verdict === "low" && !newListing) {
    findings.push({
      id: "reach",
      tone: "warn",
      seen: `มีคนเปิดดูประกาศ ${fmt(facts.views, 0)} ครั้ง น้อยกว่าสินค้าส่วนใหญ่ใน${group.label} (ค่ากลาง ${fmt(bm.views.median, 0)} ครั้ง)`,
      plan: [
        { label: "ชื่อสินค้า", value: product.name },
        { label: "รูปสินค้า", value: facts.hasImage ? "มีรูปแล้ว" : "ยังไม่มีรูป" },
        ...(who.length ? [{ label: "กลุ่มคนซื้อที่เลือกไว้", value: who.join(", ") }] : []),
      ],
      causes: [
        facts.hasImage
          ? "ในตลาดนัดคนเห็นแค่รูปกับชื่อก่อนจะกดเข้ามา รูปหรือชื่ออาจยังไม่บอกว่าของเราน่าสนใจตรงไหน"
          : "ประกาศยังไม่มีรูป ในตลาดนัดคนเห็นรูปเป็นอย่างแรก จึงถูกเลื่อนผ่าน",
        who.length ? `กลุ่มที่ตั้งใจขาย (${who.join(", ")}) อาจยังไม่รู้ว่าเราลงขายแล้ว` : "คนที่น่าจะซื้ออาจยังไม่รู้ว่าเราลงขายแล้ว",
      ],
      check: `เปิดตลาดนัด ดูประกาศที่ขายดีใน${group.label} แล้วเทียบรูปกับชื่อของเรา ว่าของเขาบอกอะไรที่ของเรายังไม่ได้บอก`,
    });
    addAction({
      id: "reach",
      from: "reach",
      focus: "keep",
      title: "ทำให้คนเห็นและอยากกดเข้ามาดู",
      how: `${facts.hasImage ? "ถ่ายรูปใหม่ให้เห็นของชัด พื้นหลังเรียบ" : "ใส่รูปสินค้า"} ใส่จุดเด่นไว้ในชื่อ แล้วส่งลิงก์ให้กลุ่มที่ตั้งใจขาย`,
      effect: bm.conv.verdict !== "na" ? `ถ้าคนดูแล้วกดสั่งในอัตราเดิม (${fmt(facts.conv, 1)}%) คนดูเพิ่มทุก 100 ครั้ง จะได้คำสั่งซื้อเพิ่มราว ${fmt(facts.conv, 0)} ครั้ง` : null,
      button: { type: "setup", at: "s-ad", label: "แก้รูปและชื่อ" },
    });
  }

  // ---- ของหมด / รับจองเต็ม และมีคนมาขอซื้อแล้วไม่มีของ (ค่าเสียโอกาส)
  const missed = hasValue(actuals.missedDemandCount) ? Number(actuals.missedDemandCount) : null;
  const full = hasValue(planned) && Number(planned) > 0 && rUnits >= Number(planned); // ของหมด หรือรับจองเต็ม
  const missedPos = missed !== null && missed > 0; // รู้แน่ว่ามีคนอยากได้มากกว่าที่ทำ
  const perfect = full && missed === 0; // ขายหมด และบันทึกไว้ว่าไม่มีใครมาขอเพิ่ม
  if (missedPos || full) {
    const lostMoney = missedPos && perUnit > 0 ? r2(missed * perUnit) : null;
    const seenFull = isPre ? `รับจองเต็ม ${fmt(planned, 0)} ${unit}แล้ว` : `ของหมด มีคนสั่งครบ ${fmt(planned, 0)} ${unit}ที่ทำไว้`;
    findings.push({
      id: "too-few",
      tone: missedPos ? "warn" : perfect ? "good" : "info",
      seen: missedPos
        ? full
          ? `${seenFull} และยังมีคนมาขอซื้ออีก ${fmt(missed, 0)} คนที่เราไม่มีของให้`
          : `มีคนมาขอซื้อ ${fmt(missed, 0)} คน แต่เราไม่มีของให้`
        : perfect
          ? `${seenFull} และไม่มีคนมาขอซื้อเพิ่ม`
          : seenFull,
      plan: [
        ...(hasValue(planned) ? [{ label: isPre ? "รับจองสูงสุดที่ตั้งไว้" : "จำนวนที่ตั้งใจทำ", value: `${fmt(planned, 0)} ${unit}` }] : []),
        ...(isPre && setup?.capChecks?.length ? [{ label: "เรื่องที่คิดตอนประเมินว่าทำไหว", value: `${setup.capChecks.length} จาก 4 เรื่อง` }] : []),
      ],
      causes: missedPos
        ? [
            isPre
              ? "จำนวนที่รับจองได้ถูกจำกัดด้วยจำนวนที่เราประเมินว่าทำไหว มีคนอยากได้มากกว่านั้น"
              : "ทำไว้น้อยกว่าจำนวนคนที่อยากซื้อจริง ส่วนที่ขาดคือกำไรที่ควรได้แต่ไม่ได้ (ค่าเสียโอกาส)",
            ...(lostMoney !== null ? [`ค่าเสียโอกาสรอบนี้ ${fmt(missed, 0)} × ${baht(perUnit)} = ${baht(lostMoney)}`] : []),
          ]
        : perfect
          ? ["จำนวนที่ตั้งไว้พอดีกับจำนวนคนที่อยากซื้อ"]
          : [isPre ? "รับจองครบจำนวนที่ประเมินว่าทำไหวแล้ว ยังไม่รู้ว่ามีคนอยากได้เพิ่มอีกไหม" : "ขายหมดตามจำนวนที่ทำไว้ ยังไม่รู้ว่ามีคนมาขอซื้อเพิ่มอีกไหม"],
      check:
        missed === null
          ? "จดจำนวนคนที่มาขอซื้อแล้วไม่มีของ แล้วบันทึกในผลหลังขาย จะคิดค่าเสียโอกาสเป็นตัวเงินได้"
          : missedPos
            ? "ดูว่าคนที่มาขอทีหลังมาช่วงไหน จะได้รู้ว่าของหมดเร็วแค่ไหน"
            : null,
    });
    if (!perfect)
      addAction({
        id: "make-more",
        from: "too-few",
        focus: isPre ? "bottleneck" : "quantity",
        title: missedPos ? (isPre ? "รอบหน้าหาทางทำได้มากขึ้น" : "รอบหน้าทำเพิ่ม") : "เช็กก่อนว่ามีคนอยากได้เพิ่มไหม",
        how: !missedPos
          ? "จดจำนวนคนที่มาขอซื้อแล้วไม่มีของ แล้วใช้ตัวเลขนั้นตัดสินใจว่าจะทำเพิ่มเท่าไร"
          : isPre
            ? "กลับไปดู 4 เรื่องที่ใช้ประเมินว่าทำไหวกี่ชิ้น (เวลาว่าง ทำได้ครั้งละกี่ชิ้น เวลารอ ของที่ทำพลาด) ว่าเรื่องไหนขยับได้ เช่น ชวนเพื่อนในทีมมาช่วย"
            : `ลองเทียบแผนที่ทำเพิ่มอีก ${fmt(missed, 0)} ${unit} เท่ากับจำนวนคนที่มาขอซื้อแล้วไม่มีของ`,
        effect:
          missedPos && V !== null && V !== undefined && perUnit > 0
            ? `ทำเพิ่ม ${fmt(missed, 0)} ${unit} ต้องเตรียมเงินเพิ่ม ${baht(r2(missed * V))} ถ้าขายหมดจะได้กำไรเพิ่ม ${baht(r2(missed * perUnit))}`
            : missedPos && isPre && shop.members?.length > 1
              ? `ร้านเรามีทีม ${shop.members.length} คน (จากข้อมูลร้าน)`
              : null,
        button: missed === null ? { type: "rounds", label: "บันทึกผลหลังขาย" } : { type: "rounds", label: "เทียบแผนรอบถัดไป" },
      });
  }

  // ---- ทำมากไป: ของเหลือ
  const leftover = hasValue(actuals.leftoverQty) ? Number(actuals.leftoverQty) : null;
  if (leftover !== null && leftover > 0) {
    const lossMoney = V !== null && V !== undefined ? r2(leftover * V) : null;
    const made = hasValue(actuals.producedQty) ? Number(actuals.producedQty) : hasValue(planned) ? Number(planned) : null;
    const net = !isPre && made !== null && V !== null && V !== undefined ? r2(rRevenue - V * made - (F || 0)) : null;
    findings.push({
      id: "too-many",
      tone: "warn",
      seen: `ของเหลือ ${fmt(leftover, 0)} ${unit}${lossMoney !== null ? ` คิดเป็นเงินที่จ่ายไปแล้วแต่ขายไม่ได้ ${baht(lossMoney)}` : ""}`,
      plan: [
        { label: "จำนวนที่ตั้งใจทำ", value: hasValue(planned) ? `${fmt(planned, 0)} ${unit}` : "ยังไม่มีข้อมูล" },
        ...(setup?.fit?.left ? [{ label: "ถ้าเหลือ เก็บไว้ขายวันอื่นได้ไหม", value: setup.fit.left === "keep" ? "เก็บได้" : "เก็บไม่ได้" }] : []),
      ],
      causes: [
        "ทำไว้มากกว่าจำนวนคนที่ซื้อจริง ต้นทุนของชิ้นที่เหลือคือขาดทุนจากของเหลือ",
        ...(net !== null
          ? [`เงินของรอบนี้: ขายได้ ${baht(rRevenue)} ลบค่าทำของ ${fmt(made, 0)} ${unit} ${baht(r2(V * made))}${F > 0 ? ` ลบต้นทุนครั้งเดียว ${baht(F)}` : ""} ${net >= 0 ? `เหลือ ${baht(net)}` : `ขาดทุน ${baht(-net)}`}`]
          : []),
        ...(actuals.note ? [`บันทึกหน้างาน: ${actuals.note}`] : []),
      ],
      check: "ดูว่าของเหลือเพราะคนซื้อน้อยกว่าที่คิด หรือเพราะของเสียสภาพก่อนขายหมด สองอย่างนี้แก้คนละแบบ",
    });
    addAction({
      id: "make-less",
      from: "too-many",
      focus: "quantity",
      title: "รอบหน้าทำให้ใกล้จำนวนที่ขายได้จริง",
      how: hasValue(planned) ? `รอบนี้มีคนสั่ง ${fmt(rUnits, 0)} ${unit} ลองเทียบแผนที่ทำเท่านี้ กับแผนเดิม ${fmt(planned, 0)} ${unit}` : "ลองเทียบแผนที่ทำน้อยลงเท่ากับจำนวนที่ขายได้จริง",
      effect: lossMoney !== null ? `ถ้ารอบหน้าไม่มีของเหลือ จะไม่เสีย ${baht(lossMoney)} แบบรอบนี้` : null,
      button: { type: "rounds", label: "เทียบแผนรอบถัดไป" },
    });
  }

  // ---- ยกเลิกบ่อย
  const allOrders = facts.orderCount + facts.cancelled;
  if (facts.cancelled >= 2 && facts.cancelled / allOrders >= 0.2) {
    findings.push({
      id: "cancel",
      tone: "warn",
      seen: `มีคำสั่งซื้อถูกยกเลิก ${fmt(facts.cancelled, 0)} จาก ${fmt(allOrders, 0)} ครั้ง`,
      plan: [
        ...(setup?.place ? [{ label: "จุดนัดรับที่ตั้งไว้", value: setup.place }] : []),
        ...(setup?.slots?.length ? [{ label: "ช่วงเวลานัดรับที่ตั้งไว้", value: setup.slots.join(", ") }] : []),
        ...(isPre ? [{ label: "เวลารอของ", value: `${facts.leadDays} วัน` }] : []),
      ],
      causes: ["คนที่สั่งแล้วเปลี่ยนใจมักติดเรื่องนัดรับไม่สะดวก หรือรอนานกว่าที่คิด"],
      check: "ทักไปถามคนที่ยกเลิกในแชทของร้านว่ายกเลิกเพราะอะไร",
    });
  }

  // ---- กลุ่มที่ซื้อจริงไม่ตรงกับกลุ่มที่เลือกไว้ (ใช้ห้องเรียน/บทบาทจากข้อมูลลงทะเบียนของผู้ซื้อ)
  const chosenGroups = (setup?.who || []).map((w) => WHO_GROUP[w]).filter(Boolean);
  if (buyers.known >= MIN_ORDERS && chosenGroups.length && buyers.top && !chosenGroups.includes(buyers.top)) {
    findings.push({
      id: "buyers",
      tone: "info",
      seen: `คนที่สั่งจริงส่วนใหญ่เป็น ${GROUP_LABEL[buyers.top]} (${fmt(buyers.topCount, 0)} จาก ${fmt(buyers.known, 0)} คำสั่งซื้อ)`,
      plan: [{ label: "กลุ่มคนซื้อที่เลือกไว้ตอนปั้นร้าน", value: setup.who.join(", ") }],
      causes: ["คนที่สนใจจริงเป็นคนละกลุ่มกับที่คิดไว้ตอนวางแผน ราคา จุดนัดรับ และคำในประกาศจึงอาจยังไม่ได้เขียนถึงกลุ่มนี้"],
      check: "ดูว่ากลุ่มที่ซื้อจริงสะดวกรับของที่ไหน ช่วงไหน แล้วเทียบกับที่ตั้งไว้",
    });
    addAction({
      id: "retarget",
      from: "buyers",
      focus: "keep",
      title: `ปรับประกาศให้เข้ากับ${GROUP_LABEL[buyers.top]}`,
      how: "แก้จุดนัดรับ ช่วงเวลา และคำในรายละเอียด ให้ตรงกับกลุ่มที่ซื้อจริง",
      effect: `${fmt(buyers.topCount, 0)} จาก ${fmt(buyers.known, 0)} คำสั่งซื้อมาจากกลุ่มนี้`,
      button: { type: "setup", at: "s-ad", label: "แก้หน้าประกาศ" },
    });
  }

  // ---- ช่วงเวลาที่ลูกค้าเลือกจริงไม่ตรงกับที่ตั้งไว้
  const ourTimes = slotTimes(setup?.slots || []);
  if (facts.times.length >= MIN_ORDERS && ourTimes.length) {
    const count = {};
    facts.times.forEach((t) => (count[t] = (count[t] || 0) + 1));
    const [topTime, topN] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    if (!ourTimes.includes(topTime) && topN / facts.times.length >= 0.5) {
      findings.push({
        id: "pickup-time",
        tone: "info",
        seen: `ลูกค้า ${fmt(topN, 0)} จาก ${fmt(facts.times.length, 0)} คำสั่งซื้อ เลือกรับของช่วง${timeLabel(topTime)}`,
        plan: [{ label: "ช่วงเวลานัดรับที่ตั้งไว้", value: setup.slots.join(", ") }],
        causes: ["ช่วงเวลาที่ลูกค้าสะดวกไม่ตรงกับช่วงที่เราตั้งไว้ในประกาศ"],
        check: "ถามทีมว่าช่วงที่ลูกค้าเลือก เราไปส่งของได้ไหม",
      });
      addAction({
        id: "pickup-time",
        from: "pickup-time",
        focus: "keep",
        title: "เพิ่มช่วงเวลานัดรับที่ลูกค้าเลือกจริง",
        how: `เพิ่มช่วง${timeLabel(topTime)} ในหน้าประกาศ ถ้าทีมไปส่งของได้`,
        effect: `${fmt(topN, 0)} จาก ${fmt(facts.times.length, 0)} คำสั่งซื้อเลือกช่วงนี้`,
        button: { type: "setup", at: "s-ad", label: "แก้ช่วงเวลานัดรับ" },
      });
    }
  }

  // ---- รีวิวต่ำกว่ากลุ่ม
  if (bm.rating.verdict === "low" && facts.reviewCount) {
    const worst = [...facts.reviews].sort((a, b) => a.rating - b.rating)[0];
    findings.push({
      id: "rating",
      tone: "warn",
      seen: `คะแนนรีวิว ${fmt(facts.rating, 1)} จาก ${fmt(facts.reviewCount, 0)} รีวิว ต่ำกว่าสินค้าส่วนใหญ่ใน${group.label} (ค่ากลาง ${fmt(bm.rating.median, 1)})`,
      plan: [],
      causes: [worst?.text ? `รีวิวที่ให้คะแนนน้อยที่สุดเขียนว่า "${worst.text}"` : "ยังไม่มีข้อความรีวิวให้อ่านสาเหตุ"],
      check:
        facts.reviewCount < 3
          ? `มีรีวิวแค่ ${fmt(facts.reviewCount, 0)} อัน ยังสรุปไม่ได้ว่าคนส่วนใหญ่คิดแบบนี้ ลองถามคนที่ซื้อไปแล้วอีก 2 ถึง 3 คน`
          : "อ่านรีวิวทุกอัน แล้วจดว่าคนพูดถึงเรื่องไหนซ้ำกัน: รสชาติ ขนาด การนัดรับ หรือความตรงเวลา",
    });
    addAction({
      id: "fix-review",
      from: "rating",
      focus: "keep",
      title: "แก้เรื่องที่รีวิวพูดถึง",
      how: worst?.text ? `เริ่มจากเรื่องในรีวิวนี้: "${worst.text}"` : "ถามคนที่ซื้อไปแล้วว่าอยากให้ปรับอะไร",
      effect: null,
      button: null,
    });
  }

  // ---- คืนทุนหรือยัง
  const leftoverKnown = !isPre && leftover !== null && leftover > 0;
  if (breakEven !== null && perUnit > 0 && F > 0 && !leftoverKnown) {
    const sold = facts.deliveredUnits;
    if (sold >= breakEven) {
      findings.push({
        id: "break-even-ok",
        tone: "good",
        seen: `คืนทุนแล้ว ขายได้ ${fmt(sold, 0)} ${unit} ${sold > breakEven ? `เกินจุดคุ้มทุนที่ ${fmt(breakEven, 0)} ${unit}` : "ถึงจุดคุ้มทุนพอดี"}`,
        plan: [
          { label: "ราคาขาย", value: baht(facts.price) },
          { label: `ต้นทุนต่อ${unit}`, value: baht(V) },
          { label: "ต้นทุนครั้งเดียว", value: baht(F) },
        ],
        causes: [`คิดที่ราคาและต้นทุนตอนนี้: กำไรต่อ${unit} ${baht(perUnit)} × ${fmt(sold, 0)} ${unit} ลบต้นทุนครั้งเดียว ${baht(F)} เหลือ ${baht(r2(sold * perUnit - F))}`],
        check: null,
      });
    } else if (!fewData) {
      findings.push({
        id: "break-even-no",
        tone: "warn",
        seen: `ยังไม่คืนทุน ขายได้ ${fmt(sold, 0)} จาก ${fmt(breakEven, 0)} ${unit}ที่ต้องขาย ขาดอีก ${fmt(breakEven - sold, 0)} ${unit}`,
        plan: [
          { label: "ราคาขาย", value: baht(facts.price) },
          { label: `กำไรต่อ${unit}`, value: baht(perUnit) },
          { label: "ต้นทุนครั้งเดียว", value: baht(F) },
        ],
        causes: [
          hasValue(planned) && Number(planned) < breakEven
            ? `จำนวนที่ตั้งใจทำ (${fmt(planned, 0)} ${unit}) น้อยกว่าจุดคุ้มทุน ต่อให้ขายหมดก็ยังไม่คืนทุน`
            : `ยังขายได้ไม่ถึงจำนวนที่ทำให้กำไรต่อ${unit}รวมกันเท่ากับต้นทุนครั้งเดียว`,
          ...(facts.views >= MIN_VIEWS && facts.units > 0
            ? [`ตอนนี้คนเปิดดู ${fmt(facts.views, 0)} ครั้ง ได้ยอดสั่ง ${fmt(facts.units, 0)} ${unit} ถ้าอัตรายังเท่าเดิม ต้องมีคนเข้ามาดูอีกราว ${fmt(Math.ceil(((breakEven - sold) * facts.views) / facts.units), 0)} ครั้งจึงจะขายครบจุดคุ้มทุน`]
            : []),
        ],
        check: null,
      });
    }
  }

  // ---- สิ่งที่ทำได้ดี
  if (bm.conv.verdict === "high")
    findings.push({
      id: "conv-good",
      tone: "good",
      seen: `คนดูแล้วกดสั่ง ${fmt(facts.conv, 1)}% สูงกว่าสินค้าส่วนใหญ่ใน${group.label} (ค่ากลาง ${fmt(bm.conv.median, 1)}%)`,
      plan: [
        { label: "ราคาที่ตั้งไว้", value: baht(facts.price) },
        ...(who.length && !findings.some((f) => f.id === "buyers") ? [{ label: "กลุ่มคนซื้อที่เลือกไว้", value: who.join(", ") }] : []),
      ],
      causes: [
        findings.some((f) => f.id === "buyers")
          ? "ราคาและหน้าประกาศทำให้คนที่เข้ามาดูตัดสินใจสั่ง แม้คนที่สั่งจะเป็นคนละกลุ่มกับที่เลือกไว้"
          : "ราคา หน้าประกาศ และกลุ่มคนซื้อที่เลือกไว้เข้ากันดี คนที่เข้ามาดูจึงตัดสินใจสั่ง",
      ],
      check: null,
    });

  // ---- ยังไม่ได้บันทึกผลหลังขาย: วิเคราะห์เรื่องของเหลือ/ของไม่พอไม่ได้
  const hasSales = facts.orderCount > 0;
  if (round && hasSales && !hasValue(actuals.leftoverQty) && !hasValue(actuals.missedDemandCount))
    addAction({
      id: "record-actuals",
      from: null,
      focus: "keep",
      title: "บันทึกผลหลังขายของรอบนี้",
      how: "ใส่จำนวนของที่เหลือ และจำนวนคนที่มาขอซื้อแล้วไม่มีของ สองอย่างนี้แอปนับเองไม่ได้ พอมีแล้วแอปจะบอกได้ว่ารอบนี้ทำมากไปหรือน้อยไป และคิดเป็นเงินเท่าไร",
      effect: null,
      button: { type: "rounds", label: "บันทึกผลหลังขาย" },
    });
  if (!actions.length && !fewData)
    addAction({
      id: "keep",
      from: null,
      focus: "keep",
      title: "คงแผนเดิมอีกรอบเพื่อดูว่าผลซ้ำไหม",
      how: "ยังไม่เห็นจุดที่ควรแก้ก่อน ลองขายแบบเดิมอีกรอบ ถ้าผลออกมาใกล้กัน แปลว่าแผนนี้ใช้ได้จริง ไม่ใช่บังเอิญ",
      effect: null,
      button: null,
    });

  // ---- สรุปหนึ่งประโยค
  const order = ["loss", "few-data", "funnel", "reach", "too-few", "too-many", "cancel", "rating", "break-even-no", "conv-good", "break-even-ok"];
  const main = order.map((id) => findings.find((f) => f.id === id)).find(Boolean) || null;
  const HEAD = {
    loss: "ต้องแก้ก่อน: ราคาขายยังไม่ครอบคลุมต้นทุน",
    "few-data": "ยังมีข้อมูลน้อยเกินไปที่จะวิเคราะห์",
    funnel: "คนเข้ามาดู แต่ยังไม่ค่อยกดสั่ง",
    reach: "ยังมีคนเห็นประกาศน้อย",
    "too-few": missedPos ? (isPre ? "รับจองเต็ม มีคนอยากได้มากกว่าที่รับไหว" : "ของไม่พอขาย") : perfect ? "ขายหมดพอดี" : isPre ? "รับจองเต็มแล้ว" : "ของหมดแล้ว",
    "too-many": "ทำไว้มากกว่าที่ขายได้",
    cancel: "มีคำสั่งซื้อถูกยกเลิกบ่อย",
    rating: "รีวิวต่ำกว่าร้านอื่นในกลุ่ม",
    "break-even-no": "ขายได้ แต่ยังไม่คืนทุน",
    "conv-good": "คนที่เข้ามาดูตัดสินใจสั่งมากกว่าร้านส่วนใหญ่",
    "break-even-ok": "คืนทุนแล้ว",
  };
  const headline = { tone: main?.tone || "info", title: main ? HEAD[main.id] : "ยังไม่เห็นจุดที่ต้องแก้", detail: main?.seen || "ตัวเลขของร้านเราอยู่ในเกณฑ์ใกล้เคียงกับร้านอื่นในกลุ่ม" };

  // ---- ข้อมูล 3 ชุดที่ใช้
  const cls = (state.classes || []).find((c) => c.id === shop.classId);
  const sources = [
    {
      key: "profile",
      art: "team",
      tint: "t-amb",
      title: "ข้อมูลร้านและสมาชิก",
      from: "จากการลงทะเบียนและหน้าตั้งค่าร้าน",
      items: [`ร้าน ${shop.name}`, cls ? cls.name : "ยังไม่ได้ผูกห้องเรียน", `ทีม ${shop.members?.length || 0} คน`],
      ok: true,
    },
    {
      key: "plan",
      art: "clip",
      tint: "t-sky",
      title: "แผนจากปั้นร้าน",
      from: round ? `รอบขายที่ ${round.roundNo}` : "ยังไม่มีแผนของสินค้านี้",
      items: round
        ? [
            isPre ? "รับจองก่อน" : "ทำของไว้ก่อน",
            who.length ? `ขายให้ ${who.join(", ")}` : "ยังไม่ได้ระบุกลุ่มคนซื้อ",
            V !== null && V !== undefined ? `ต้นทุนต่อ${unit} ${baht(V)}` : `ยังไม่มีต้นทุนต่อ${unit}`,
            breakEven === null ? "ยังคิดจุดคุ้มทุนไม่ได้" : F > 0 ? `จุดคุ้มทุน ${fmt(breakEven, 0)} ${unit}` : "ไม่มีต้นทุนครั้งเดียว",
          ]
        : ["สินค้านี้เพิ่มจากหน้าร้านโดยตรง จึงยังไม่มีกลุ่มคนซื้อ ต้นทุนแยกประเภท และจำนวนที่ตั้งใจทำ"],
      ok: Boolean(round),
    },
    {
      key: "sales",
      art: "bag",
      tint: "t-lime",
      title: "ผลการขายจริง",
      from: "จากตลาดนัด คำสั่งซื้อ และรีวิว",
      items: [`เปิดดู ${fmt(facts.views, 0)} ครั้ง`, `คำสั่งซื้อ ${fmt(facts.orderCount, 0)} ครั้ง`, `ส่งมอบแล้ว ${fmt(facts.deliveredUnits, 0)} ${unit}`, facts.reviewCount ? `รีวิว ${fmt(facts.reviewCount, 0)} อัน` : "ยังไม่มีรีวิว"],
      ok: facts.views > 0 || hasSales,
    },
  ];

  // ---- ต่อจากรอบก่อน: เราตั้งใจลองอะไร แล้วผลเป็นอย่างไร
  let prev = null;
  if (prevRound?.nextExperiment?.reason) {
    const before = computeRoundOrders(state, prevRound);
    prev = {
      roundNo: prevRound.roundNo,
      reason: prevRound.nextExperiment.reason,
      focus: prevRound.nextExperiment.focus,
      beforeUnits: before.orderedUnits,
      nowUnits: rUnits,
      unit,
    };
  }

  return { facts, group, benchmarks, findings, actions: actions.slice(0, 4), headline, sources, round, prev, unit };
}
