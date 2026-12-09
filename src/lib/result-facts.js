// lib/result-facts.js
// v110: ตัวเลขสำหรับหน้า "สรุปผล" (แทน Learning Loop เดิม) — ข้อมูลร้าน · ผู้ซื้อ · รีวิว · ความเร็วส่งของ
// ทุกตัวเลขมาจากข้อมูลจริงในแอป ไม่มีตัวเลขสมมติ
const DAY = 864e5;

const liveOrders = (state, shopId) => (state.orders || []).filter((o) => o.shopId === shopId && o.status !== "cancelled");

/** ข้อมูลพื้นฐานของร้าน */
export function shopFacts(state, shop) {
  const products = (state.products || []).filter((p) => p.shopId === shop.id);
  const orders = liveOrders(state, shop.id);
  const delivered = orders.filter((o) => o.status === "delivered");
  const buyers = new Set(orders.map((o) => o.buyer).filter(Boolean));
  const ids = new Set(products.map((p) => p.id));
  const reviews = (state.reviews || []).filter((r) => ids.has(r.productId));
  const firstMs = Math.min(...products.map((p) => Date.parse(p.createdAt)).filter(Number.isFinite), ...orders.map((o) => Date.parse(o.date)).filter(Number.isFinite));
  const days = Number.isFinite(firstMs) ? Math.max(1, Math.floor((Date.now() - firstMs) / DAY) + 1) : null;
  const members = (shop.members || []).map((id) => (state.users || []).find((u) => u.id === id)?.name).filter(Boolean);
  return {
    members,
    days,
    productCount: products.length,
    orderCount: orders.length,
    deliveredCount: delivered.length,
    buyerCount: buyers.size,
    reviewCount: reviews.length,
    rating: reviews.length ? Math.round((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length) * 10) / 10 : null,
  };
}

/** ข้อเท็จจริงเพิ่มของสินค้า 1 ชิ้น: ซื้อซ้ำ · รีวิว · เวลาตั้งแต่สั่งจนส่งมอบ · ปัญหาการจ่ายเงิน */
export function productFacts(state, shop, product) {
  const orders = liveOrders(state, shop.id).filter((o) => (o.items || []).some((it) => it.productId === product.id));
  const perBuyer = new Map();
  for (const o of orders) if (o.buyer) perBuyer.set(o.buyer, (perBuyer.get(o.buyer) || 0) + 1);
  const repeatBuyers = [...perBuyer.values()].filter((n) => n > 1).length;

  const reviews = (state.reviews || [])
    .filter((r) => r.productId === product.id)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const rating = reviews.length ? Math.round((reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length) * 10) / 10 : null;

  // ชั่วโมงตั้งแต่ลูกค้าสั่งจนส่งมอบ (เฉพาะออเดอร์ที่มีเวลาส่งมอบบันทึกไว้)
  const hours = [];
  for (const o of orders) {
    if (o.status !== "delivered") continue;
    const end = (o.history || []).find((h) => h.status === "delivered")?.date;
    const a = Date.parse(o.date);
    const b = Date.parse(end);
    if (Number.isFinite(a) && Number.isFinite(b) && b >= a) hours.push((b - a) / 36e5);
  }
  const avgHours = hours.length ? Math.round((hours.reduce((s, h) => s + h, 0) / hours.length) * 10) / 10 : null;

  const paidByQr = orders.filter((o) => o.payment?.method === "promptpay").length;
  const payIssues = orders.filter((o) => o.payment?.status === "not_received").length;

  return { repeatBuyers, reviews, rating, avgHours, deliveredTimed: hours.length, paidByQr, payIssues };
}

/** ชั่วโมง → ข้อความอ่านง่าย */
export function durationText(h) {
  if (h == null) return null;
  if (h < 1) return "ไม่ถึง 1 ชั่วโมง";
  if (h < 24) return `ราว ${Math.round(h)} ชั่วโมง`;
  return `ราว ${Math.round((h / 24) * 10) / 10} วัน`;
}
