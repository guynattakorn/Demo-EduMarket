// modals/CartDrawer.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v60: หน้าสั่งซื้อแบบใหม่ (CSS `ck-*` ท้าย tone.css)
//  - ไม่มีช่องติ๊กเลือก: ของในตะกร้าสั่งทั้งหมด ไม่อยากได้ก็ลดจำนวนจนลบออก
//  - ไม่มีโค้ดส่วนลด (โปรลดราคา/คูปองซื้อครบของร้านยังคิดให้อัตโนมัติ)
//  - จุดนัดรับมาจากโพสต์ของร้าน (lib/pickup.js) ลูกค้าเลือกแค่ช่วงเวลา
//  - "ซื้อเลย" จากหน้าสินค้า = สั่งเฉพาะชิ้นนั้น (buyNowLine) ของในตะกร้าไม่ถูกสั่งไปด้วย
//  - ขั้นจ่ายเงิน (v52): QR พร้อมเพย์ + แนบสลิป หรือเงินสดตอนรับของ
import { isProductLive } from "../lib/product-review.js";
import { voucherGapText, voucherNeedText, voucherText } from "../lib/deals.js";
import { useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { PromptPayQr, SlipPicker } from "../components/PromptPayQr.jsx";
import { Icon, Sheet } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES } from "../config/constants.js";
import { pickupOf } from "../lib/pickup.js";
import { cartTotals, productPricing } from "../lib/pricing.js";
import { isShopOpen } from "../lib/shop-verify.js";
import { Q } from "../state/context.js";
import { Nt } from "../utils/format.js";

/** ปุ่มเลือกแบบข้อความล้วน (เลือกได้ข้อเดียว) */
function Choice({ options, value, onChange, label }) {
  return (
    <div className="ck-choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? "is-on" : ""} onClick={() => onChange(o.value)} key={o.value}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CartDrawer() {
  const { data, user, cart, setCart, setCartOpen, setModal, toast, dispatch, buyNowLine, setBuyNowLine } = Q();
  const [times, setTimes] = useState({}); // เวลานัดรับที่ลูกค้าเลือก ต่อกลุ่ม
  const [step, setStep] = useState("cart");
  const [pay, setPay] = useState({});
  const close = () => setCartOpen(false);
  const quick = Boolean(buyNowLine);
  const lines = quick ? [buyNowLine] : cart;

  // จัดกลุ่มตามร้าน + จุดนัดรับ (ร้านเดียวกันแต่โพสต์นัดคนละที่ = แยกออเดอร์)
  const byKey = new Map();
  for (const line of lines) {
    const product = data.products.find((x) => x.id === line.productId);
    if (!product) continue;
    const shop = data.shops.find((s) => s.id === product.shopId);
    const meet = pickupOf(product, shop);
    const key = `${product.shopId}|${meet.place}`;
    if (!byKey.has(key)) byKey.set(key, { key, shopId: product.shopId, shop, meet, items: [] });
    byKey.get(key).items.push({ ...line, product, ...productPricing(data, product) });
  }

  const raw = [...byKey.values()];
  const allTotals = cartTotals(data, raw.map((g) => ({ shopId: g.shopId, items: g.items.map(({ productId, qty }) => ({ productId, qty })) })));
  const groups = raw.map((g, gi) => {
    const totals = allTotals[gi];
    // ร้านไม่ได้ระบุช่วงเวลาเลย = ตกลงเวลากันในแชท
    const time = g.meet.times.length ? times[g.key] ?? (g.meet.times.length === 1 ? g.meet.times[0].value : "") : "นัดเวลาในแชท";
    const problems = [];
    for (const it of g.items) {
      if (!isProductLive(it.product)) problems.push(`${it.product.name} ยังไม่เปิดขาย`);
      else if (it.qty > it.product.stock) problems.push(`${it.product.name} เหลือ ${it.product.stock} ชิ้น`);
    }
    if (g.shop?.members.includes(user.id)) problems.push("สินค้าของร้านคุณเอง ซื้อเองไม่ได้");
    if (!isShopOpen(g.shop)) problems.push("ร้านนี้ยังไม่เปิดขาย");
    if (!g.meet.place) problems.push("ร้านยังไม่ระบุจุดนัดรับ ทักแชทถามร้านก่อน");
    return { ...g, totals, time, problems, needTime: !time };
  });

  const setQty = (productId, qty) => {
    if (quick) {
      if (qty <= 0) return close();
      return setBuyNowLine({ ...buyNowLine, qty });
    }
    setCart(qty <= 0 ? cart.filter((c) => c.productId !== productId) : cart.map((c) => (c.productId === productId ? { ...c, qty } : c)));
  };

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const grandTotal = groups.reduce((s, g) => s + g.totals.total, 0);
  const saved = groups.reduce((s, g) => s + g.totals.productDiscount + g.totals.discountAmount, 0);
  const blocked = !groups.length || groups.some((g) => g.problems.length || g.needTime);

  // วิธีจ่ายของแต่ละกลุ่ม: ค่าเริ่มต้น = พร้อมเพย์ (ร้านที่อนุมัติแล้วมีพร้อมเพย์ทุกร้าน)
  const payOf = (g) => {
    const p = pay[g.key] || {};
    const canQr = Boolean(g.shop?.verify?.promptpay);
    return { method: canQr ? p.method || "promptpay" : "cash", slipUrl: p.slipUrl || "", canQr };
  };
  const setPayOf = (key, patch) => setPay((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), ...patch } }));
  const payReady = groups.every((g) => payOf(g).method === "cash" || payOf(g).slipUrl);

  const checkout = () => {
    if (blocked || !payReady) return;
    dispatch({
      type: "ORDER",
      user: user.id,
      groups: groups.map((g) => ({
        shopId: g.shopId,
        items: g.items.map((it) => ({ productId: it.productId, qty: it.qty })),
        pickupType: g.meet.place === g.shop?.boothLocation ? "booth" : "meetup",
        pickup: g.meet.place,
        time: g.time,
        promoCode: "",
        payment: { method: payOf(g).method, slipUrl: payOf(g).method === "promptpay" ? payOf(g).slipUrl : "" },
      })),
    });
    if (!quick) setCart([]);
    close();
    setModal({ type: "orders" });
    toast(groups.length > 1 ? `ส่งคำสั่งซื้อ ${groups.length} ร้านแล้ว` : "ส่งคำสั่งซื้อแล้ว รอร้านตรวจยอดและยืนยัน");
  };

  const activeOrders = data.orders.filter((o) => o.buyer === user.id && ACTIVE_ORDER_STATUSES.includes(o.status)).length;
  const openOrders = () => (close(), setModal({ type: "orders" }));
  const timeText = (g) => g.meet.times.find((t) => t.value === g.time)?.label || g.time;

  // ---------------------------------------------------------------- ขั้นจ่ายเงิน
  if (step === "pay" && !blocked)
    return (
      <Sheet
        title="จ่ายเงิน"
        onClose={close}
        className="cart-sheet ck ck-pay"
        footer={
          <div className="ck-bar">
            <button type="button" className="ck-back" onClick={() => setStep("cart")}>
              <Icon name="back" size={18} /> กลับ
            </button>
            <div className="ck-total">
              <small>{payReady ? "ยอดที่ต้องจ่าย" : "แนบสลิปให้ครบก่อน"}</small>
              <b className="tabular">{Nt(grandTotal)} บาท</b>
            </div>
            <button type="button" className="ck-go" disabled={!payReady} onClick={checkout}>
              ยืนยันสั่งซื้อ
            </button>
          </div>
        }
      >
        {groups.map((g) => {
          const p = payOf(g);
          return (
            <section className="ck-card" key={g.key}>
              <header className="ck-shop is-static">
                <ShopLogo shop={g.shop} size="mini" />
                <strong className="truncate">{g.shop?.name}</strong>
                <b className="tabular">{Nt(g.totals.total)} บาท</b>
              </header>
              <p className="ck-pay-meet">
                <Icon name="pin" size={16} /> {g.meet.place} · {timeText(g)}
              </p>
              {p.canQr && (
                <Choice
                  label={`วิธีจ่ายร้าน ${g.shop?.name}`}
                  value={p.method}
                  onChange={(method) => setPayOf(g.key, { method })}
                  options={[
                    { value: "promptpay", label: "โอนพร้อมเพย์" },
                    { value: "cash", label: "เงินสดตอนรับของ" },
                  ]}
                />
              )}
              {p.method === "promptpay" ? (
                <div className="ck-qr">
                  <PromptPayQr id={g.shop.verify.promptpay} amount={g.totals.total} name={g.shop.verify.payName} image={g.shop.verify.qrImage} shopName={g.shop.name} />
                  <ol className="ck-steps">
                    <li>สแกน QR ด้วยแอปธนาคาร หรือบันทึกรูปแล้วเปิดในแอป</li>
                    <li>โอน {Nt(g.totals.total)} บาท</li>
                    <li>แนบสลิป ร้านตรวจยอดแล้วรับออเดอร์</li>
                  </ol>
                  <SlipPicker url={p.slipUrl} toast={toast} onDone={(url) => setPayOf(g.key, { slipUrl: url })} />
                </div>
              ) : (
                <p className="ck-cash">เตรียมเงินสด {Nt(g.totals.total)} บาท จ่ายตอนรับของ</p>
              )}
            </section>
          );
        })}
        <p className="ck-foot">สั่งแล้วยกเลิกไม่ได้ เช็กของและจุดนัดรับก่อนยืนยัน</p>
      </Sheet>
    );

  // ---------------------------------------------------------------- ตะกร้า / สั่งซื้อ
  return (
    <Sheet
      title={quick ? "สั่งซื้อ" : `ตะกร้า${count ? ` ${count} ชิ้น` : ""}`}
      onClose={close}
      className="cart-sheet ck"
      footer={
        groups.length > 0 && (
          <div className="ck-bar">
            <div className="ck-total">
              <small>{saved > 0 ? `รวม (ลดแล้ว ${Nt(saved)} บาท)` : "รวม"}</small>
              <b className="tabular">{Nt(grandTotal)} บาท</b>
            </div>
            <button type="button" className="ck-go" disabled={blocked} onClick={() => setStep("pay")}>
              ไปจ่ายเงิน
            </button>
          </div>
        )
      }
    >
      {!quick && (
        <button type="button" className="ck-orders" onClick={openOrders}>
          <span>คำสั่งซื้อของฉัน</span>
          {activeOrders > 0 && <small className="tabular">กำลังดำเนินการ {activeOrders}</small>}
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      {!groups.length ? (
        <p className="ck-empty">ตะกร้ายังว่าง เลือกสินค้าในตลาดนัดแล้วกด "ใส่ตะกร้า"</p>
      ) : (
        groups.map((g) => {
          const nextV = g.totals.nextVoucher;
          return (
            <section className="ck-card" key={g.key}>
              <button type="button" className="ck-shop" onClick={() => (close(), setModal({ type: "store", id: g.shopId }))}>
                <ShopLogo shop={g.shop} size="mini" />
                <strong className="truncate">{g.shop?.name}</strong>
                <Icon name="chevronRight" size={16} />
              </button>

              {g.items.map((it) => (
                <div className="ck-item" key={it.productId}>
                  <button type="button" className="ck-thumb" onClick={() => (close(), setModal({ type: "product", id: it.productId }))} aria-label={"ดู " + it.product.name}>
                    <ProductImage p={it.product} />
                  </button>
                  <div className="ck-info">
                    <strong className="line-clamp-2">{it.product.name}</strong>
                    <span className="ck-price tabular">
                      {Nt(it.price)} บาท{it.discount > 0 && <s>{Nt(it.originalPrice)}</s>}
                    </span>
                  </div>
                  <div className="ck-qty">
                    <button type="button" aria-label={(it.qty === 1 ? "ลบ " : "ลดจำนวน ") + it.product.name} onClick={() => setQty(it.productId, it.qty - 1)}>
                      <Icon name={it.qty === 1 ? "trash" : "minus"} size={15} />
                    </button>
                    <b className="tabular" aria-live="polite">
                      {it.qty}
                    </b>
                    <button type="button" aria-label={"เพิ่มจำนวน " + it.product.name} disabled={it.qty >= it.product.stock} onClick={() => setQty(it.productId, it.qty + 1)}>
                      <Icon name="plus" size={15} />
                    </button>
                  </div>
                </div>
              ))}

              <div className="ck-meet">
                <div className="ck-meet-place">
                  <Icon name="pin" size={18} />
                  <div>
                    <small>นัดรับที่ (ร้านกำหนด)</small>
                    <strong>{g.meet.place || "ร้านยังไม่ระบุ"}</strong>
                  </div>
                </div>
                {g.meet.times.length > 0 && (
                  <>
                    <span className="ck-label">{g.meet.times.length > 1 ? "เลือกเวลารับ" : "เวลารับ"}</span>
                    <Choice label={`เวลารับของร้าน ${g.shop?.name}`} value={g.time} onChange={(v) => setTimes((t) => ({ ...t, [g.key]: v }))} options={g.meet.times} />
                  </>
                )}
              </div>

              <div className="ck-sum">
                {g.totals.voucher && (
                  <p>
                    {voucherNeedText(g.totals.voucher)} <span className="tabular">−{Nt(g.totals.voucherDiscount)} บาท</span>
                  </p>
                )}
                {!g.totals.voucher && nextV && <p className="ck-tip">{voucherText(nextV)} ({voucherGapText(nextV, g.totals.shopQty, g.totals.shopSubtotal)})</p>}
                <p className="ck-sub">
                  รวมร้านนี้ <b className="tabular">{Nt(g.totals.total)} บาท</b>
                </p>
              </div>

              {(g.problems.length > 0 || g.needTime) && (
                <ul className="ck-warn">
                  {g.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {g.needTime && !g.problems.length && <li>เลือกเวลารับก่อน</li>}
                </ul>
              )}
            </section>
          );
        })
      )}
    </Sheet>
  );
}
