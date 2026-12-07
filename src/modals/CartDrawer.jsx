// modals/CartDrawer.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ProductImage } from "../components/ProductImage.jsx";
import { PromoChips, promoValueText } from "../components/PromoChips.jsx";
import { Button, EmptyState, Icon, Sheet } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES, CUSTOM_OPTION, MEETUP_POINTS, PICKUP_TIMES, PICKUP_TYPES } from "../config/constants.js";
import { productPricing, shopTotals } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Nt } from "../utils/format.js";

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
  const [openPanel, setOpenPanel] = useState({});
  const togglePanel = (shopId, key) => setOpenPanel((prev) => ({ ...prev, [shopId]: prev[shopId] === key ? null : key }));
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

    return { shopId, shop, items, allLines, selectedItems, allChecked, someChecked, choice, totals, pickup, problems };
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
  const allIds = cart.map((c) => c.productId);
  const everyChecked = allIds.length > 0 && allIds.every((id) => isChecked(id));
  const toggleAll = () => setUnchecked(everyChecked ? new Set(allIds) : new Set());
  const activeOrders = data.orders.filter((o) => o.buyer === user.id && ACTIVE_ORDER_STATUSES.includes(o.status)).length;
  const openOrders = () => {
    close();
    setModal({ type: "orders" });
  };
  const pickupText = (g) => {
    const where = g.pickup.pickup || (g.choice.pickupType === "booth" ? "ร้านยังไม่ระบุบูธ" : "เลือกจุดนัด");
    return `${PICKUP_TYPES[g.choice.pickupType].short} · ${where} · ${g.pickup.time || "เลือกเวลา"}`;
  };

  return (
    <Sheet
      title={`ตะกร้า${totalCount ? ` (${totalCount})` : ""}`}
      onClose={close}
      className="cart-sheet cx"
      footer={
        groups.length > 0 && (
          <div className="cx-bar">
            <label className="cx-all">
              <input type="checkbox" className="cart-check" checked={everyChecked} onChange={toggleAll} />
              ทั้งหมด
            </label>
            <div className="cx-total">
              <span>
                รวม <b className="tabular">{Nt(grandTotal)} บาท</b>
              </span>
              {discountSum > 0 && <small className="tabular">ประหยัด {Nt(discountSum)} บาท</small>}
            </div>
            <button type="button" className="cx-checkout" disabled={blocked} onClick={checkout}>
              สั่งซื้อ{selectedQty > 0 ? ` (${selectedQty})` : ""}
            </button>
          </div>
        )
      }
    >
      <button type="button" className="cx-orders" onClick={openOrders}>
        <Icon name="file" size={18} />
        <span>คำสั่งซื้อของฉัน</span>
        {activeOrders > 0 && <b className="tabular">{activeOrders} รายการกำลังดำเนินการ</b>}
        <Icon name="chevronRight" size={18} />
      </button>

      {!groups.length ? (
        <EmptyState>ตะกร้ายังว่าง กดดูสินค้าในตลาดนัดแล้วเพิ่มลงตะกร้า</EmptyState>
      ) : (
        <div className="cx-groups">
          {groups.map((g) => {
            const hasSelected = g.selectedItems.length > 0;
            const open = openPanel[g.shopId];
            const nextV = g.totals.nextVoucher;
            const vRemain = nextV ? Math.max(0, (Number(nextV.minSpend) || 0) - g.totals.subtotal) : 0;
            return (
              <section className={"cx-shop" + (hasSelected ? "" : " is-muted")} key={g.shopId}>
                <header className="cx-shop-head">
                  <TriCheckbox
                    checked={g.allChecked}
                    indeterminate={g.someChecked}
                    onChange={() => toggleShop(g.items.map((it) => it.productId), g.allChecked)}
                    ariaLabel={`เลือกสินค้าทั้งหมดของร้าน ${g.shop?.name}`}
                  />
                  <button type="button" className="cx-shop-name" onClick={() => (close(), setModal({ type: "store", id: g.shopId }))}>
                    <ShopLogo shop={g.shop} size="mini" />
                    <strong className="truncate">{g.shop?.name}</strong>
                    <Icon name="chevronRight" size={16} />
                  </button>
                </header>

                {g.allLines.map((l) => (
                  <div className={"cx-item" + (l.checked ? "" : " is-off")} key={l.productId}>
                    <TriCheckbox checked={l.checked} onChange={() => toggleItem(l.productId)} ariaLabel={`เลือก ${l.product.name}`} />
                    <button type="button" className="cx-thumb" onClick={() => (close(), setModal({ type: "product", id: l.productId }))} aria-label={"ดู " + l.product.name}>
                      <ProductImage p={l.product} />
                    </button>
                    <div className="cx-info">
                      <strong className="line-clamp-2">{l.product.name}</strong>
                      {l.checked && l.qty > l.product.stock && <small className="cx-warn">เหลือ {l.product.stock} ชิ้น</small>}
                      {l.product.active === false && <small className="cx-warn">ปิดการขายชั่วคราว</small>}
                      <div className="cx-row">
                        <span className="cx-price tabular">
                          {Nt(l.price)} บาท
                          {l.discount > 0 && <s>{Nt(l.originalPrice)}</s>}
                        </span>
                        <div className="cx-step">
                          <button type="button" aria-label={(l.qty === 1 ? "ลบ " : "ลดจำนวน ") + l.product.name} onClick={() => setQty(l.productId, l.qty - 1)}>
                            {l.qty === 1 ? <Icon name="trash" size={15} /> : <Icon name="minus" size={15} />}
                          </button>
                          <b className="tabular" aria-live="polite">{l.qty}</b>
                          <button type="button" aria-label={"เพิ่มจำนวน " + l.product.name} disabled={l.qty >= l.product.stock} onClick={() => setQty(l.productId, l.qty + 1)}>
                            <Icon name="plus" size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {hasSelected && (
                  <div className="cx-opts">
                    {g.totals.voucher ? (
                      <p className="cx-voucher is-on">
                        <Icon name="ticket" size={16} /> ได้คูปองร้าน ลด {Nt(g.totals.voucherDiscount)} บาท
                      </p>
                    ) : nextV ? (
                      <p className="cx-voucher">
                        <Icon name="ticket" size={16} /> ซื้อเพิ่ม {Nt(vRemain)} บาท ได้คูปอง {promoValueText(nextV)}
                      </p>
                    ) : null}

                    <button type="button" className={"cx-opt" + (open === "pickup" ? " is-open" : "") + (!g.pickup.pickup || !g.pickup.time ? " is-need" : "")} onClick={() => togglePanel(g.shopId, "pickup")}>
                      <span>รับสินค้า</span>
                      <em className="truncate">{pickupText(g)}</em>
                      <Icon name="chevronRight" size={16} />
                    </button>
                    {open === "pickup" && (
                      <div className="cx-panel">
                        <div className="cx-seg" role="radiogroup" aria-label="วิธีรับสินค้า">
                          {Object.entries(PICKUP_TYPES).map(([key, t]) => (
                            <button
                              type="button"
                              role="radio"
                              aria-checked={g.choice.pickupType === key}
                              className={g.choice.pickupType === key ? "is-on" : ""}
                              disabled={key === "booth" && !g.shop?.boothLocation}
                              onClick={() => setChoice(g.shopId, { pickupType: key })}
                              key={key}
                            >
                              <Icon name={t.icon} size={16} /> {t.label}
                            </button>
                          ))}
                        </div>
                        {g.choice.pickupType === "booth" ? (
                          <p className="cx-note">
                            {g.shop?.boothLocation || "ร้านยังไม่ระบุบูธ"}
                            {g.shop?.openHours ? ` · เปิด ${g.shop.openHours}` : ""}
                          </p>
                        ) : (
                          <label className="cx-field">
                            <span>จุดนัดพบ</span>
                            <select value={g.choice.point} onChange={(e) => setChoice(g.shopId, { point: e.target.value })}>
                              {MEETUP_POINTS.map((p) => (
                                <option key={p}>{p}</option>
                              ))}
                              <option value={CUSTOM_OPTION}>อื่น ๆ</option>
                            </select>
                          </label>
                        )}
                        {g.choice.pickupType === "meetup" && g.choice.point === CUSTOM_OPTION && (
                          <input className="cx-input" value={g.choice.customPoint} onChange={(e) => setChoice(g.shopId, { customPoint: e.target.value })} placeholder="เช่น ม้าหินอ่อนหน้าตึก 2" maxLength={80} aria-label="พิมพ์จุดนัดพบเอง" />
                        )}
                        <label className="cx-field">
                          <span>เวลารับ</span>
                          <select value={g.choice.time} onChange={(e) => setChoice(g.shopId, { time: e.target.value })}>
                            {PICKUP_TIMES.map((t) => (
                              <option value={t.value} key={t.value}>
                                {t.label}
                              </option>
                            ))}
                            <option value={CUSTOM_OPTION}>ระบุเวลาเอง</option>
                          </select>
                        </label>
                        {g.choice.time === CUSTOM_OPTION && (
                          <input className="cx-input" value={g.choice.customTime} onChange={(e) => setChoice(g.shopId, { customTime: e.target.value })} placeholder="เช่น 12:30" maxLength={40} aria-label="พิมพ์เวลานัดรับเอง" />
                        )}
                      </div>
                    )}

                    <button type="button" className={"cx-opt" + (open === "code" ? " is-open" : "")} onClick={() => togglePanel(g.shopId, "code")}>
                      <span>โค้ดส่วนลด</span>
                      <em className={"truncate" + (g.totals.codePromo ? " is-ok" : "")}>
                        {g.totals.codePromo ? `${g.totals.codePromo.code} ลด ${Nt(g.totals.codeDiscount)} บาท` : "ใส่โค้ด"}
                      </em>
                      <Icon name="chevronRight" size={16} />
                    </button>
                    {open === "code" && (
                      <div className="cx-panel">
                        <PromoChips shopId={g.shopId} onApply={(code) => setChoice(g.shopId, { codeInput: code, promoCode: code })} />
                        <form
                          className="cx-code"
                          onSubmit={(e) => {
                            e.preventDefault();
                            setChoice(g.shopId, { promoCode: g.choice.codeInput.trim().toUpperCase() });
                          }}
                        >
                          <input
                            className="cx-input"
                            value={g.choice.codeInput}
                            onChange={(e) => setChoice(g.shopId, { codeInput: e.target.value.toUpperCase() })}
                            placeholder="โค้ดส่วนลด"
                            aria-label={"โค้ดส่วนลดของร้าน " + g.shop?.name}
                            autoCapitalize="characters"
                            maxLength={20}
                          />
                          <Button variant="black small" disabled={!g.choice.codeInput.trim()}>
                            ใช้โค้ด
                          </Button>
                        </form>
                        {g.choice.promoCode && g.totals.codeError && <small className="cx-warn">{g.totals.codeError}</small>}
                        {g.totals.codePromo && (
                          <button type="button" className="cx-link" onClick={() => setChoice(g.shopId, { promoCode: "", codeInput: "" })}>
                            ยกเลิกโค้ด
                          </button>
                        )}
                      </div>
                    )}

                    <div className="cx-sub">
                      <span>รวมร้านนี้</span>
                      <b className="tabular">{Nt(g.totals.total)} บาท</b>
                    </div>
                    {g.problems
                      .filter((p) => !/ปิดการขาย|เหลือ/.test(p))
                      .map((p) => (
                        <small className="cx-warn" key={p}>
                          {p}
                        </small>
                      ))}
                  </div>
                )}
              </section>
            );
          })}
          <p className="cx-hint">จ่ายเงินตอนรับของ</p>
        </div>
      )}
    </Sheet>
  );
}
