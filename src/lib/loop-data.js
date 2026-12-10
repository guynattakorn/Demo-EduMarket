// lib/loop-data.js
// v100: ตัวเลขสำหรับหน้า Learning Loop แบบใหม่ (ภาพรวมร้าน · ข้อมูลการขายรอบนี้)
// ทุกตัวเลขมาจากคำสั่งซื้อจริงในแอป ไม่มีตัวเลขสมมติ
import { buildDefaultRoundFromProduct, deriveRoundMetrics, hasValue, lineRevenue } from "./learning-loop.js";

const DAY = 864e5;
const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const startOfDay = (ms) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
export const shortDate = (ms) => new Date(ms).toLocaleDateString("th-TH", { day: "numeric", month: "short" });

/** รอบขายทั้งหมดของสินค้า เรียงจากรอบแรก */
export function roundsOf(state, product) {
  return (state.sellingRounds || [])
    .filter((r) => r.productId === product?.id)
    .sort((a, b) => Number(a.roundNo || 0) - Number(b.roundNo || 0));
}

/** รอบที่กำลังขายอยู่ (เหมือนที่หน้าสรุปผลเดิมใช้: รอบล่าสุด + ราคาปัจจุบัน) */
export function liveRoundOf(state, product) {
  if (!product) return null;
  const rounds = roundsOf(state, product);
  const latest = rounds[rounds.length - 1] || null;
  if (latest)
    return {
      round: { ...latest, status: "active", startedAt: null, archivedOrders: null, funnel: null, price: hasValue(product.price) ? Number(product.price) : latest.price },
      saved: true,
    };
  return { round: { ...buildDefaultRoundFromProduct(product, 1), id: `live-${product.id}`, status: "active", startedAt: null, archivedOrders: null, funnel: null }, saved: false };
}

/** บรรทัดสินค้าในคำสั่งซื้อที่นับเข้ารอบนี้ (กติกาเดียวกับ computeRoundOrders) */
export function roundLines(state, round) {
  const out = [];
  if (!round) return out;
  const startMs = round.startedAt ? Date.parse(round.startedAt) : null;
  const endMs = round.closedAt ? Date.parse(round.closedAt) : null;
  for (const o of state.orders || []) {
    if (o.status === "cancelled") continue;
    if (o.shopId && round.shopId && o.shopId !== round.shopId) continue;
    const ms = o.date ? Date.parse(o.date) : null;
    for (const it of o.items || []) {
      if (it.productId !== round.productId) continue;
      const byId = it.roundId ? it.roundId === round.id : false;
      const byTime = !it.roundId && ms !== null && (startMs === null || ms >= startMs) && (endMs === null || ms <= endMs);
      const active = !it.roundId && round.status === "active" && startMs === null;
      if (!byId && !byTime && !active) continue;
      out.push({ ms, qty: Number(it.qty) || 0, orderId: o.id, delivered: o.status === "delivered" });
    }
  }
  return out.filter((l) => Number.isFinite(l.ms));
}

/** จำนวนที่สั่งต่อวัน ย้อนหลัง n วันจนถึงวันนี้ */
export function dailyUnits(lines, n = 7) {
  const today = startOfDay(Date.now());
  const days = Array.from({ length: n }, (_, i) => today - (n - 1 - i) * DAY);
  const map = new Map(days.map((d) => [dayKey(d), 0]));
  for (const l of lines) {
    const k = dayKey(l.ms);
    if (map.has(k)) map.set(k, map.get(k) + l.qty);
  }
  return days.map((d) => ({ label: shortDate(d), value: map.get(dayKey(d)) }));
}

const WEEK = [
  [1, "จ."],
  [2, "อ."],
  [3, "พ."],
  [4, "พฤ."],
  [5, "ศ."],
  [6, "ส."],
  [0, "อา."],
];
export const WEEK_FULL = { 0: "อาทิตย์", 1: "จันทร์", 2: "อังคาร", 3: "พุธ", 4: "พฤหัสบดี", 5: "ศุกร์", 6: "เสาร์" };

/** จำนวนที่สั่งตามวันในสัปดาห์ */
export function weekdayUnits(lines) {
  const c = new Map(WEEK.map(([d]) => [d, 0]));
  for (const l of lines) c.set(new Date(l.ms).getDay(), c.get(new Date(l.ms).getDay()) + l.qty);
  return WEEK.map(([d, label]) => ({ day: d, label, value: c.get(d) }));
}

export const SLOTS = [
  { key: "morning", label: "เช้า", range: "ก่อน 10 น.", test: (h) => h < 10 },
  { key: "late", label: "สาย", range: "10–12 น.", test: (h) => h >= 10 && h < 12 },
  { key: "noon", label: "เที่ยง", range: "12–13 น.", test: (h) => h >= 12 && h < 13 },
  { key: "after", label: "บ่าย", range: "13–16 น.", test: (h) => h >= 13 && h < 16 },
  { key: "eve", label: "เย็น", range: "หลัง 16 น.", test: (h) => h >= 16 },
];

/** จำนวนที่สั่งตามช่วงเวลาของวัน */
export function slotUnits(lines) {
  return SLOTS.map((s) => ({
    ...s,
    value: lines.filter((l) => s.test(new Date(l.ms).getHours())).reduce((sum, l) => sum + l.qty, 0),
  }));
}

/** ค่าที่มากที่สุด (ถ้าเท่ากันหลายอันคืนครบทุกอัน) */
export function topOf(series) {
  const max = Math.max(0, ...series.map((s) => s.value));
  return max > 0 ? series.filter((s) => s.value === max) : [];
}

/** ค่า <input type="date"> (YYYY-MM-DD ตามเวลาเครื่อง) ⇄ ms */
export const toDateInput = (ms) => dayKey(ms);
export const fromDateInput = (v) => {
  const [y, m, d] = String(v || "").split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d).getTime() : NaN;
};

/** v127: วันที่ร้านเปิด = วันที่สร้างร้าน ถ้าไม่มีใช้วันที่สินค้าชิ้นแรก/ออเดอร์แรก */
export function shopOpenedMs(state, shop) {
  const own = Date.parse(shop?.createdAt || shop?.approvedAt || "");
  const first = Math.min(
    ...(state.products || []).filter((p) => p.shopId === shop.id).map((p) => Date.parse(p.createdAt)).filter(Number.isFinite),
    ...(state.orders || []).filter((o) => o.shopId === shop.id).map((o) => Date.parse(o.date)).filter(Number.isFinite),
  );
  const ms = Number.isFinite(own) ? Math.min(own, Number.isFinite(first) ? first : own) : first;
  return Number.isFinite(ms) ? startOfDay(ms) : startOfDay(Date.now());
}

/** v127: ยอดขายของร้านในช่วงวันที่เลือก (ออเดอร์ที่ส่งของแล้ว · หักส่วนลดแบบเดียวกับเงินเข้า)
 *  ช่วงยาวรวมเป็นรายเดือน (เกิน 62 วัน) หรือรายปี (เกิน 2 ปี) ให้อ่านง่าย */
export function salesSeries(state, shopId, fromMs, toMs) {
  const from = startOfDay(Math.min(fromMs, toMs));
  const to = startOfDay(Math.max(fromMs, toMs));
  const nDays = Math.round((to - from) / DAY) + 1;
  const mode = nDays <= 62 ? "day" : nDays <= 731 ? "month" : "year";
  const keyOf = (ms) => {
    const d = new Date(ms);
    return mode === "day" ? dayKey(ms) : mode === "month" ? `${d.getFullYear()}-${d.getMonth()}` : String(d.getFullYear());
  };
  const buckets = [];
  const index = new Map();
  const push = (ms) => {
    const d = new Date(ms);
    const b =
      mode === "day"
        ? { ms, label: shortDate(ms), full: d.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }
        : mode === "month"
          ? { ms, label: d.toLocaleDateString("th-TH", { month: "short", year: "2-digit" }), full: d.toLocaleDateString("th-TH", { month: "long", year: "numeric" }) }
          : { ms, label: String(d.getFullYear() + 543), full: `ปี ${d.getFullYear() + 543}` };
    index.set(keyOf(ms), buckets.length);
    buckets.push({ ...b, value: 0, orders: 0 });
  };
  for (let ms = from; ms <= to; ms += DAY) {
    const t = startOfDay(ms + 2 * 36e5); // กันวันเปลี่ยนเวลา
    if (!index.has(keyOf(t))) push(t);
  }
  for (const o of state.orders || []) {
    if (o.shopId !== shopId || o.status !== "delivered" || !o.date) continue;
    // v140: นับยอดขายวันที่ส่งของจริง (ประวัติสถานะ delivered) ถ้าไม่มีใช้วันที่สั่ง
    const done = [...(o.history || [])].reverse().find((h) => h.status === "delivered");
    const ms = Date.parse(done?.date || o.date);
    if (!(ms >= from && ms < to + DAY)) continue;
    const b = buckets[index.get(keyOf(ms))];
    if (!b) continue;
    b.value += (o.items || []).reduce((s, it) => s + lineRevenue(o, it), 0);
    b.orders += 1;
  }
  for (const b of buckets) b.value = Math.round(b.value * 100) / 100;
  return { mode, nDays, buckets, total: Math.round(buckets.reduce((s, b) => s + b.value, 0) * 100) / 100 };
}

/** v140: รอบขายของสินค้าพร้อมช่วงเวลาของแต่ละรอบ (ออเดอร์ไม่มี roundId จึงแบ่งตามเวลาสั่ง)
 *  รอบแรกนับตั้งแต่เปิดขาย · รอบถัดไปเริ่มเมื่อเปิดรอบใหม่ · รอบล่าสุดนับถึงตอนนี้และใช้ราคาปัจจุบัน
 *  ไม่ใช้ archivedOrders (ยอดย้อนหลังที่ไม่มีออเดอร์จริงรองรับ) */
export function roundWindows(state, product) {
  if (!product) return [];
  const rounds = roundsOf(state, product);
  if (!rounds.length) return [liveRoundOf(state, product).round];
  return rounds.map((r, i) => {
    const last = i === rounds.length - 1;
    return {
      ...r,
      startedAt: i === 0 ? null : r.startedAt || null,
      closedAt: last ? null : new Date(Date.parse(rounds[i + 1].startedAt) - 1).toISOString(),
      status: last ? "active" : "closed",
      archivedOrders: null,
      funnel: null,
      price: last && hasValue(product.price) ? Number(product.price) : r.price,
    };
  });
}

/** ต้นทุนของรอบเดียว: จ่ายจริงถ้าบันทึกไว้ ไม่งั้น ต้นทุนต่อชิ้น × ชิ้นที่ขาย + ต้นทุนคงที่ · null = ยังไม่ใส่ต้นทุน */
function roundCost(m) {
  if (m.costIsActual && hasValue(m.totalCost)) return { actual: Number(m.totalCost), variable: 0, fixed: 0 };
  const V = m.cost?.variablePerUnit;
  const F = m.cost?.fixedCost;
  if (!hasValue(V) || !hasValue(F)) return null;
  return { actual: 0, variable: Number(V) * (Number(m.soldQty) || 0), fixed: Number(F) };
}

/** v127 สูตรกำไรตัวเดียวของทั้งแอป (สรุปผลร้าน · สรุปผลสินค้า · หน้าครู · ตัวเลขแนบคอมเมนต์ครู · ข้อมูลที่ส่งให้ AI)
 *  v140: คิดทีละรอบขายแล้วรวมกัน — เงินเข้า = ราคาที่ขายจริงของของที่ส่งแล้ว หักส่วนลด
 *  เงินออกของแต่ละรอบ = ต้นทุนที่จ่ายจริงที่บันทึกไว้ ถ้าไม่มีใช้ ต้นทุนต่อชิ้นของรอบนั้น × ชิ้นที่ขายในรอบนั้น + ต้นทุนคงที่ของรอบนั้น
 *  ร้าน = ผลรวมของทุกสินค้าที่ใส่ต้นทุนครบ (ป้ายของแต่ละสินค้าบวกกันได้ยอดร้านพอดี) */
export function productMoney(state, product) {
  const r = (n) => Math.round(Number(n) * 100) / 100;
  const wins = roundWindows(state, product);
  const ms = wins.map((w) => deriveRoundMetrics(state, w, product));
  const last = ms[ms.length - 1];
  const income = r(ms.reduce((s, m) => s + (Number(m.revenue) || 0), 0));
  const sold = ms.reduce((s, m) => s + (Number(m.soldQty) || 0), 0);
  const base = { id: product.id, name: product.name, income, sold, unit: last.unit, price: last.price, beUnits: last.cost?.breakEvenUnits ?? null, beStatus: last.cost?.breakEvenStatus || "missing", rounds: wins.length };
  let variable = 0, fixed = 0, actual = 0, actualRounds = 0;
  for (const m of ms) {
    const c = roundCost(m);
    if (!c) return { ...base, cost: null, variable: null, fixed: null, actual: null, costIsActual: false, net: null };
    variable += c.variable;
    fixed += c.fixed;
    actual += c.actual;
    if (c.actual) actualRounds += 1;
  }
  const cost = r(variable + fixed + actual);
  return { ...base, cost, variable: r(variable), fixed: r(fixed), actual: r(actual), costIsActual: actualRounds === ms.length, net: r(income - cost) };
}

export function shopMoney(state, shop) {
  const rows = [];
  const missing = [];
  for (const p of (state.products || []).filter((x) => x.shopId === shop.id)) {
    const r = productMoney(state, p);
    if (r.cost === null) missing.push(p.name);
    else rows.push(r);
  }
  const income = Math.round(rows.reduce((s, r) => s + r.income, 0) * 100) / 100;
  const cost = Math.round(rows.reduce((s, r) => s + r.cost, 0) * 100) / 100;
  const variable = Math.round(rows.reduce((s, r) => s + (r.variable || 0), 0) * 100) / 100;
  const fixed = Math.round(rows.reduce((s, r) => s + (r.fixed || 0), 0) * 100) / 100;
  const actual = Math.round(rows.reduce((s, r) => s + (r.actual || 0), 0) * 100) / 100;
  const net = Math.round((income - cost) * 100) / 100;
  const margin = income > 0 ? Math.round((net / income) * 1000) / 10 : null;
  return { rows, missing, income, cost, variable, fixed, actual, net, margin };
}

/** ผลแต่ละรอบของสินค้า · v140: แต่ละรอบนับเฉพาะออเดอร์ในช่วงเวลาของรอบนั้น (ไม่นับซ้ำ) */
export function roundHistory(state, product) {
  if (!roundsOf(state, product).length) return [];
  const wins = roundWindows(state, product);
  return wins.map((w, i) => {
    const isLive = i === wins.length - 1;
    const m = deriveRoundMetrics(state, w, product);
    const recorded = isLive || m.orderedQty > 0 || m.soldQty > 0;
    const c = roundCost(m);
    return {
      id: w.id,
      no: w.roundNo || i + 1,
      price: w.price,
      sold: m.soldQty,
      net: recorded && c ? Math.round((Number(m.revenue) - c.actual - c.variable - c.fixed) * 100) / 100 : null,
      recorded,
      isLive,
    };
  });
}
