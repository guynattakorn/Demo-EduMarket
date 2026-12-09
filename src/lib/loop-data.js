// lib/loop-data.js
// v100: ตัวเลขสำหรับหน้า Learning Loop แบบใหม่ (ภาพรวมร้าน · ข้อมูลการขายรอบนี้)
// ทุกตัวเลขมาจากคำสั่งซื้อจริงในแอป ไม่มีตัวเลขสมมติ
import { buildDefaultRoundFromProduct, deriveRoundMetrics, hasValue } from "./learning-loop.js";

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

/** ยอดขายของร้านต่อวัน (เฉพาะวันที่ขายได้ · ส่งของแล้ว) ย้อนหลังสูงสุด n วันที่ขายได้ */
export function shopSalesDays(state, shopId, productId = null, n = 7) {
  const map = new Map();
  for (const o of state.orders || []) {
    if (o.shopId !== shopId || o.status !== "delivered" || !o.date) continue;
    for (const it of o.items || []) {
      if (productId && it.productId !== productId) continue;
      const k = dayKey(Date.parse(o.date));
      const prev = map.get(k) || { ms: startOfDay(Date.parse(o.date)), value: 0 };
      prev.value += (Number(it.qty) || 0) * (Number(it.price) || 0);
      map.set(k, prev);
    }
  }
  return [...map.values()]
    .filter((d) => d.value > 0)
    .sort((a, b) => a.ms - b.ms)
    .slice(-n)
    .map((d) => ({ label: shortDate(d.ms), value: Math.round(d.value * 100) / 100 }));
}

/** รายรับ รายจ่าย ของทุกสินค้าในร้าน (นับรอบขายนี้) · สินค้าที่ยังไม่กรอกต้นทุนแยกไว้ ไม่นับ */
export function shopMoney(state, shop) {
  const rows = [];
  const missing = [];
  for (const p of (state.products || []).filter((x) => x.shopId === shop.id)) {
    const live = liveRoundOf(state, p);
    const m = deriveRoundMetrics(state, live.round, p);
    if (!hasValue(m.totalCost)) {
      missing.push(p.name);
      continue;
    }
    rows.push({ id: p.id, name: p.name, income: m.revenue, cost: m.totalCost, net: Math.round((m.revenue - m.totalCost) * 100) / 100 });
  }
  const income = rows.reduce((s, r) => s + r.income, 0);
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  return { rows, missing, income, cost, net: Math.round((income - cost) * 100) / 100 };
}

/** ผลแต่ละรอบของสินค้า: รอบเก่าใช้ข้อมูลที่บันทึกไว้ รอบล่าสุดใช้ข้อมูลตอนนี้ */
export function roundHistory(state, product) {
  const rounds = roundsOf(state, product);
  if (!rounds.length) return [];
  const live = liveRoundOf(state, product);
  return rounds.map((r, i) => {
    const isLive = i === rounds.length - 1;
    const m = deriveRoundMetrics(state, isLive ? live.round : r, product);
    const recorded = isLive || m.orderedQty > 0 || m.soldQty > 0;
    return {
      id: r.id,
      no: r.roundNo || i + 1,
      price: isLive ? live.round.price : r.price,
      sold: m.soldQty,
      net: recorded && hasValue(m.netProfit) ? m.netProfit : null,
      recorded,
      isLive,
    };
  });
}
