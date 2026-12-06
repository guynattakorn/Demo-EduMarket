// modals/CartDrawer.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { PromoChips, promoValueText } from "../components/PromoChips.jsx";
import { Button, EmptyState, Icon, Sheet } from "../components/ui.jsx";
import { CUSTOM_OPTION, MEETUP_POINTS, PICKUP_TIMES, PICKUP_TYPES, leadDaysOf, readyByDate } from "../config/constants.js";
import { productPricing, shopTotals } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Nt, Pt } from "../utils/format.js";

const defaultChoice = (shop) => ({
  pickupType: shop?.boothLocation ? "booth" : "meetup",
  point: MEETUP_POINTS[0],
  customPoint: "",
  time: "12:00",
  customTime: "",
  codeInput: "",
  promoCode: "",
});

/** ค่าที่จะบันทึกในออเดอร์จากตัวเลือกของร้าน */
export function resolvePickup(shop, c) {
  const pickup = c.pickupType === "booth" ? shop?.boothLocation || "" : c.point === CUSTOM_OPTION ? c.customPoint.trim() : c.point;
  const time = c.time === CUSTOM_OPTION ? c.customTime.trim() : c.time;
  return { pickupType: c.pickupType, pickup, time };
}

/** Checkbox ที่มีสถานะ indeterminate สำหรับหัวร้าน (Modern Web Guidance) */
function TriCheckbox({ checked, indeterminate = false, onChange, ariaLabel }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="cart-check-hit">
      <input
        ref={ref}
        type="checkbox"
        className="cart-check"
        checked={checked}
        onChange={onChange}
        aria-label={ariaLabel}
      />
    </label>
  );
}

/** ตะกร้าสินค้าแบบ Bottom Sheet (iPhone) / Slide-over Drawer — ติ๊กเลือกจ่ายรายชิ้น/รายร้าน + แถบคูปอง + ย้ายไปที่สนใจ */
export function CartDrawer() {
  const { data, user, cart, setCart, dispatch, setCartOpen, setModal, toast } = Q();
  const [choices, setChoices] = useState({});
  const [unchecked, setUnchecked] = useState(() => new Set());
  const [cartQuery, setCartQuery] = useState("");
  const close = () => setCartOpen(false);

  const isChecked = (productId) => !unchecked.has(productId);
  const toggleItem = (productId) => {
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };
  const toggleShop = (itemIds, allChecked) => {
    setUnchecked((prev) => {
      const next = new Set(prev);
      for (const id of itemIds) {
        if (allChecked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  // Group cart lines by shop.
  const byShop = new Map();
  for (const line of cart) {
    const p = data.products.find((x) => x.id === line.productId);
    if (!p) continue;
    if (!byShop.has(p.shopId)) byShop.set(p.shopId, []);
    byShop.get(p.shopId).push(line);
  }

  const cq = cartQuery.trim().toLowerCase();

  const groups = [...byShop.entries()].map(([shopId, items]) => {
    const shop = data.shops.find((s) => s.id === shopId);
    const choice = choices[shopId] || defaultChoice(shop);
    const allLines = items
      .map((it) => {
        const product = data.products.find((x) => x.id === it.productId);
        if (!product) return null;
        const pricing = productPricing(data, product);
        return { ...it, product, ...pricing, checked: isChecked(it.productId) };
      })
      .filter(Boolean);

    const visibleLines = cq
      ? allLines.filter((l) => `${l.product.name} ${shop?.name || ""}`.toLowerCase().includes(cq))
      : allLines;

    const selectedItems = items.filter((it) => isChecked(it.productId));
    const totals = shopTotals(data, shopId, selectedItems, choice.promoCode);
    const pickup = resolvePickup(shop, choice);
    const problems = [];
    if (selectedItems.length > 0) {
      for (const l of totals.lines) {
        if (l.product.active === false) problems.push(`${l.product.name} ปิดการขายชั่วคราว`);
        else if (l.qty > l.product.stock) problems.push(`${l.product.name} เหลือ ${l.product.stock} ชิ้น`);
      }
      if (shop?.members.includes(user.id)) problems.push("สินค้าของร้านที่คุณเป็นสมาชิก");
      if (!pickup.pickup) problems.push(choice.pickupType === "booth" ? "ร้านยังไม่ระบุบูธ" : "ระบุจุดนัดพบ");
      if (!pickup.time) problems.push("ระบุเวลานัดรับ");
    }

    const allChecked = allLines.length > 0 && selectedItems.length === allLines.length;
    const someChecked = selectedItems.length > 0 && selectedItems.length < allLines.length;

    return { shopId, shop, items, allLines, visibleLines, selectedItems, allChecked, someChecked, choice, totals, pickup, problems };
  });

  const setChoice = (shopId, patch) =>
    setChoices((prev) => ({ ...prev, [shopId]: { ...(prev[shopId] || defaultChoice(data.shops.find((s) => s.id === shopId))), ...patch } }));
  const setQty = (productId, qty) => {
    if (qty <= 0) {
      setUnchecked((prev) => {
        if (!prev.has(productId)) return prev;
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
      setCart(cart.filter((c) => c.productId !== productId));
    } else {
      setCart(cart.map((c) => (c.productId === productId ? { ...c, qty } : c)));
    }
  };
  const moveToWishlist = (product) => {
    if (!product.wishedBy.includes(user.id)) {
      dispatch({ type: "WISH", id: product.id, user: user.id });
    }
    setQty(product.id, 0);
    toast("ย้ายไปรายการที่สนใจแล้ว");
  };

  const activeGroups = groups.filter((g) => g.selectedItems.length > 0);
  const selectedQty = activeGroups.reduce((sum, g) => sum + g.selectedItems.reduce((s, it) => s + it.qty, 0), 0);
  const originalSum = activeGroups.reduce((s, g) => s + g.totals.originalSubtotal, 0);
  const discountSum = activeGroups.reduce((s, g) => s + g.totals.productDiscount + g.totals.discountAmount, 0);
  const grandTotal = activeGroups.reduce((s, g) => s + g.totals.total, 0);
  const blocked = !activeGroups.length || activeGroups.some((g) => g.problems.length > 0);

  const checkout = () => {
    if (blocked) return;
    const checkedIds = new Set(activeGroups.flatMap((g) => g.selectedItems.map((it) => it.productId)));
    dispatch({
      type: "ORDER",
      user: user.id,
      groups: activeGroups.map((g) => ({
        shopId: g.shopId,
        items: g.selectedItems.map((it) => ({ productId: it.productId, qty: it.qty })),
        ...g.pickup,
        promoCode: g.totals.codePromo?.code || "",
      })),
    });
    setCart(cart.filter((c) => !checkedIds.has(c.productId)));
    close();
    setModal({ type: "orders" });
    toast(activeGroups.length > 1 ? `ส่งคำสั่งซื้อ ${activeGroups.length} ร้านแล้ว` : "ส่งคำสั่งซื้อแล้ว รอร้านค้ายืนยัน");
  };

  const totalCount = cart.reduce((s, c) => s + c.qty, 0);

  return (
    <Sheet
      title={`ตะกร้า${totalCount ? ` (${totalCount})` : ""}`}
      onClose={close}
      className="cart-sheet"
      footer={
        groups.length > 0 && (
          <div className="cart-summary">
            <div className="row-between">
              <span>ยอดสินค้าที่เลือก</span>
              <span>฿{Nt(originalSum)}</span>
            </div>
            {discountSum > 0 && (
              <div className="row-between discount">
                <span>ส่วนลดรวม</span>
                <span>-฿{Nt(discountSum)}</span>
              </div>
            )}
            <div className="row-between grand">
              <strong>ยอดชำระ</strong>
              <strong>฿{Nt(grandTotal)}</strong>
            </div>
            <Button variant="black full" disabled={blocked} onClick={checkout}>
              {selectedQty > 0
                ? `ยืนยันสั่งซื้อ (${selectedQty} ชิ้น${activeGroups.length > 1 ? ` · ${activeGroups.length} ร้าน` : ""})`
                : "เลือกสินค้าอย่างน้อย 1 ชิ้น"}
            </Button>
            <small className="hint">ชำระเงินตอนรับของ · รายการที่ไม่ติ๊กจะยังอยู่ในตะกร้า</small>
          </div>
        )
      }
    >
      {!groups.length ? (
        <EmptyState>ตะกร้ายังว่าง</EmptyState>
      ) : (
        <div className="cart-groups">
          {cart.length >= 5 && (
            <label className="cart-search">
              <Icon name="search" size={16} />
              <input
                type="search"
                value={cartQuery}
                onChange={(e) => setCartQuery(e.target.value)}
                placeholder="ค้นหาสินค้าในตะกร้า..."
                aria-label="ค้นหาสินค้าในตะกร้า"
              />
              {cartQuery && (
                <button type="button" className="market-search-clear" onClick={() => setCartQuery("")} aria-label="ล้างคำค้นหา">
                  <Icon name="close" size={14} />
                </button>
              )}
            </label>
          )}

          {groups
            .filter((g) => g.visibleLines.length > 0)
            .map((g) => {
              const hasSelected = g.selectedItems.length > 0;
              const nextV = g.totals.nextVoucher;
              const vTarget = Number(nextV?.minSpend) || 1;
              const vRemain = nextV ? Math.max(0, vTarget - g.totals.subtotal) : 0;
              const vPct = nextV ? Math.min(100, Math.round((g.totals.subtotal / vTarget) * 100)) : 0;

              return (
                <section className={"cart-shop" + (hasSelected ? "" : " is-muted")} key={g.shopId}>
                  <header className="cart-shop-head">
                    <TriCheckbox
                      checked={g.allChecked}
                      indeterminate={g.someChecked}
                      onChange={() => toggleShop(g.items.map((it) => it.productId), g.allChecked)}
                      ariaLabel={`เลือกสินค้าทั้งหมดของร้าน ${g.shop?.name}`}
                    />
                    <ShopLogo shop={g.shop} size="mini" />
                    <strong className="truncate">{g.shop?.name}</strong>
                  </header>

                  <div className="cart-lines">
                    {g.visibleLines.map((l) => (
                      <div className={"cart-line" + (l.checked ? "" : " is-unchecked")} key={l.productId}>
                        <TriCheckbox
                          checked={l.checked}
                          onChange={() => toggleItem(l.productId)}
                          ariaLabel={`เลือก ${l.product.name}`}
                        />
                        <div className="cart-thumb">
                          <ProductImage p={l.product} />
                        </div>
                        <div className="cart-line-info">
                          <strong className="line-clamp-2">{l.product.name}</strong>
                          <span className="cart-line-price">
                            ฿{Nt(l.price)}
                            {l.discount > 0 && <s>฿{Nt(l.originalPrice)}</s>}
                          </span>
                          <div className="cart-line-meta">
                            <button type="button" className="cart-move-wish" onClick={() => moveToWishlist(l.product)}>
                              ย้ายไปที่สนใจ
                            </button>
                          </div>
                          {l.checked && l.qty > l.product.stock && <small className="error">เหลือ {l.product.stock} ชิ้น กรุณาลดจำนวน</small>}
                        </div>
                        <div className="qty-stepper">
                          <button type="button" aria-label={"ลดจำนวน " + l.product.name} onClick={() => setQty(l.productId, l.qty - 1)}>
                            {l.qty === 1 ? <Icon name="trash" size={16} /> : "−"}
                          </button>
                          <b aria-live="polite">{l.qty}</b>
                          <button
                            type="button"
                            aria-label={"เพิ่มจำนวน " + l.product.name}
                            disabled={l.qty >= l.product.stock}
                            onClick={() => setQty(l.productId, l.qty + 1)}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {hasSelected && (() => {
                    const lead = Math.max(0, ...g.totals.lines.map((l) => leadDaysOf(l.product)));
                    return lead > 0 ? (
                      <p className="cart-lead">
                        <Icon name="clock" size={16} /> พร้อมส่งมอบใน {lead} วัน · ประมาณ {Pt(readyByDate(lead))}
                      </p>
                    ) : null;
                  })()}

                  {/* Voucher Progress Bar / Auto-Applied Voucher */}
                  {hasSelected && g.totals.voucher && (
                    <div className="voucher-progress is-unlocked">
                      <Icon name="check" size={15} />
                      <span>
                        ใช้คูปองร้านอัตโนมัติ <strong>-฿{Nt(g.totals.voucherDiscount)}</strong>
                      </span>
                    </div>
                  )}
                  {hasSelected && !g.totals.voucher && nextV && (
                    <div className="voucher-progress">
                      <div className="voucher-progress-text">
                        <span>
                          ซื้อเพิ่มในร้านนี้อีก <strong>฿{Nt(vRemain)}</strong> รับคูปอง {promoValueText(nextV)}
                        </span>
                        <span className="tabular">{vPct}%</span>
                      </div>
                      <div className="voucher-progress-track" aria-hidden="true">
                        <span className="voucher-progress-fill" style={{ width: `${vPct}%` }} />
                      </div>
                    </div>
                  )}

                  {hasSelected && (
                    <>
                      {/* In-school pickup method (div role=radiogroup — avoids fieldset overflow on short mobile sheets) */}
                      <div className="pickup-picker" role="radiogroup" aria-labelledby={"pickup-label-" + g.shopId}>
                        <p className="pickup-picker-label" id={"pickup-label-" + g.shopId}>
                          วิธีรับสินค้า
                        </p>
                        <div className="pickup-options">
                          {Object.entries(PICKUP_TYPES).map(([key, t]) => (
                            <label className={"pickup-option" + (g.choice.pickupType === key ? " selected" : "")} key={key}>
                              <input
                                type="radio"
                                name={"pickup-" + g.shopId}
                                value={key}
                                checked={g.choice.pickupType === key}
                                disabled={key === "booth" && !g.shop?.boothLocation}
                                onChange={() => setChoice(g.shopId, { pickupType: key })}
                              />
                              <span className="pickup-icon" aria-hidden="true">
                                <Icon name={t.icon} size={20} />
                              </span>
                              <span>
                                <strong>{t.label}</strong>
                                <small>{key === "booth" ? g.shop?.boothLocation || "ร้านยังไม่ระบุบูธ" : "เลือกจุดและเวลา"}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                        {g.choice.pickupType === "booth" && g.shop?.openHours && <small className="hint">เวลาเปิดร้าน: {g.shop.openHours}</small>}
                        {g.choice.pickupType === "meetup" && (
                          <div className="pickup-field">
                            <label htmlFor={"point-" + g.shopId}>จุดนัดพบ</label>
                            <select id={"point-" + g.shopId} value={g.choice.point} onChange={(e) => setChoice(g.shopId, { point: e.target.value })}>
                              {MEETUP_POINTS.map((p) => (
                                <option key={p}>{p}</option>
                              ))}
                              <option value={CUSTOM_OPTION}>อื่น ๆ</option>
                            </select>
                            {g.choice.point === CUSTOM_OPTION && (
                              <input
                                value={g.choice.customPoint}
                                onChange={(e) => setChoice(g.shopId, { customPoint: e.target.value })}
                                placeholder="เช่น ม้าหินอ่อนหน้าตึก 2"
                                maxLength={80}
                                aria-label="พิมพ์จุดนัดพบเอง"
                              />
                            )}
                          </div>
                        )}
                        <div className="pickup-field">
                          <label htmlFor={"time-" + g.shopId}>{g.choice.pickupType === "booth" ? "เวลารับ" : "เวลานัดรับ"}</label>
                          <select id={"time-" + g.shopId} value={g.choice.time} onChange={(e) => setChoice(g.shopId, { time: e.target.value })}>
                            {PICKUP_TIMES.map((t) => (
                              <option value={t.value} key={t.value}>
                                {t.label}
                              </option>
                            ))}
                            <option value={CUSTOM_OPTION}>ระบุเวลาเอง</option>
                          </select>
                          {g.choice.time === CUSTOM_OPTION && (
                            <input
                              value={g.choice.customTime}
                              onChange={(e) => setChoice(g.shopId, { customTime: e.target.value })}
                              placeholder="เช่น 12:30 หรือ คาบว่างบ่าย"
                              maxLength={40}
                              aria-label="พิมพ์เวลานัดรับเอง"
                            />
                          )}
                        </div>
                      </div>

                      {/* Promotions & promo code */}
                      <div className="cart-promo">
                        <PromoChips shopId={g.shopId} onApply={(code) => setChoice(g.shopId, { codeInput: code, promoCode: code })} />
                        <form
                          className="promo-code-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            setChoice(g.shopId, { promoCode: g.choice.codeInput.trim().toUpperCase() });
                          }}
                        >
                          <input
                            value={g.choice.codeInput}
                            onChange={(e) => setChoice(g.shopId, { codeInput: e.target.value.toUpperCase() })}
                            placeholder="โค้ดส่วนลด"
                            aria-label={"โค้ดส่วนลดของร้าน " + g.shop?.name}
                            autoCapitalize="characters"
                            maxLength={20}
                          />
                          <Button variant="outline small" disabled={!g.choice.codeInput.trim()}>
                            ใช้โค้ด
                          </Button>
                        </form>
                        {g.choice.promoCode && g.totals.codeError && <small className="error">{g.totals.codeError}</small>}
                        {g.totals.codePromo && (
                          <small className="promo-ok">
                            ใช้โค้ด {g.totals.codePromo.code} แล้ว{" "}
                            <button type="button" className="btn text small" onClick={() => setChoice(g.shopId, { promoCode: "", codeInput: "" })}>
                              ยกเลิกโค้ด
                            </button>
                          </small>
                        )}
                      </div>

                      {activeGroups.length > 1 ? (
                        <div className="cart-shop-totals">
                          <div className="row-between">
                            <span>ยอดสินค้า</span>
                            <span>฿{Nt(g.totals.originalSubtotal)}</span>
                          </div>
                          {g.totals.productDiscount > 0 && (
                            <div className="row-between discount">
                              <span>ส่วนลดสินค้า</span>
                              <span>-฿{Nt(g.totals.productDiscount)}</span>
                            </div>
                          )}
                          {g.totals.voucher && (
                            <div className="row-between discount">
                              <span>คูปองร้าน ({g.totals.voucher.title || "ซื้อครบลด"})</span>
                              <span>-฿{Nt(g.totals.voucherDiscount)}</span>
                            </div>
                          )}
                          {g.totals.codePromo && (
                            <div className="row-between discount">
                              <span>โค้ด {g.totals.codePromo.code}</span>
                              <span>-฿{Nt(g.totals.codeDiscount)}</span>
                            </div>
                          )}
                          <div className="row-between net">
                            <strong>รวมร้านนี้</strong>
                            <strong>฿{Nt(g.totals.total)}</strong>
                          </div>
                          {g.problems.map((p) => (
                            <small className="error" key={p}>
                              {p}
                            </small>
                          ))}
                        </div>
                      ) : (
                        g.problems.length > 0 && (
                          <div className="cart-shop-totals">
                            {g.problems.map((p) => (
                              <small className="error" key={p}>
                                {p}
                              </small>
                            ))}
                          </div>
                        )
                      )}
                    </>
                  )}
                </section>
              );
            })}
        </div>
      )}
    </Sheet>
  );
}
