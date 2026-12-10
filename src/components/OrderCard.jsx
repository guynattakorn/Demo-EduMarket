// components/OrderCard.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS, ORDER_STEPS, shopThreadKey, timeLabel } from "../config/constants.js";
import { orderTotal } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { canChangeOrder } from "../state/reducer.js";
import { Nt, Pt, fmtTime } from "../utils/format.js";
import { Avatar, ShopLogo } from "./Avatar.jsx";
import { Button, Icon, StatusChip } from "./ui.jsx";
import { PromptPayQr, SlipPicker } from "./PromptPayQr.jsx";

/** ปุ่มเปลี่ยนสถานะขั้นถัดไปของฝั่งร้าน */
const SHOP_NEXT = {
  awaiting: ["confirmed", "รับออเดอร์"],
  confirmed: ["ready", "ทำเสร็จแล้ว"],
  preparing: ["ready", "ทำเสร็จแล้ว"],
  ready: ["delivered", "ส่งมอบแล้ว"],
};

// v111: เติม " น." เฉพาะเวลาแบบ HH:MM (กัน "นัดเวลาในแชท น." / "12:10 น. น.")
export const timeText = (value) => {
  const t = String(timeLabel(value) || "").trim();
  return /^\d{1,2}[:.]\d{2}$/.test(t) ? `${t} น.` : t;
};

export const pickupLine = (o) => {
  if (!o.pickup) return "นัดรับกับร้านในแชท";
  return `${o.pickupType === "booth" ? "รับที่บูธ" : "นัดเจอที่"} ${o.pickup}${o.time ? ` · ${timeText(o.time)}` : ""}`;
};

/** ความคืบหน้า: รับออเดอร์ -> ทำเสร็จ -> ส่งมอบ
 *  v109: จ่ายพร้อมเพย์ = มีขั้น "ตรวจสอบยอดเงิน" ก่อน (ร้านดูสลิปแล้วยืนยันยอด) */
export function OrderProgress({ status, paid = null }) {
  const steps = paid == null ? ORDER_STEPS : [{ status: "__pay", label: "ตรวจสอบยอดเงิน" }, ...ORDER_STEPS];
  const at = ORDER_STEPS.findIndex((s) => s.status === status || s.also?.includes(status));
  const reached = paid == null ? at : at >= 0 ? at + 1 : paid ? 0 : -1;
  return (
    <ol className={"order-steps" + (steps.length === 4 ? " is-four" : "")} aria-label={`สถานะ: ${ORDER_STATUS[status]?.label || status}`}>
      {steps.map((step, i) => (
        <li className={i <= reached ? "done" : i === reached + 1 ? "next" : ""} key={step.status}>
          <span className="order-step-dot">{i <= reached ? "✓" : i + 1}</span>
          <span className="order-step-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

const PAY_TEXT = {
  slip_sent: ["ส่งสลิปแล้ว รอร้านตรวจยอด", "yellow"],
  not_received: ["ร้านยังไม่เห็นเงินเข้า", "red"],
  paid: ["ตรวจสอบยอดเงินแล้ว", "green"],
};

/** บรรทัดบอกวิธีจ่าย / สถานะเงิน · v98: ตรวจแล้วยังกดดูสลิปย้อนหลังได้ */
function PaymentLine({ pay, onSlip }) {
  if (pay.method !== "promptpay") return <p className="pay-line">เงินสดตอนรับของ (ออเดอร์เก่า)</p>;
  const [text, tone] = PAY_TEXT[pay.status] || PAY_TEXT.slip_sent;
  return (
    <p className={"pay-line is-" + tone}>
      {pay.status === "paid" && <Icon name="check" size={14} />}
      พร้อมเพย์ · {text}
      {onSlip && pay.slipUrl && (
        <button type="button" className="pay-line-slip" onClick={onSlip}>
          ดูสลิป
        </button>
      )}
    </p>
  );
}

/** การ์ดคำสั่งซื้อ (Timeline 4 ขั้น + ปุ่มตามบทบาท) ใช้ทั้งฝั่งผู้ซื้อและร้านค้า */
export function OrderCard({ order, compact = false }) {
  const { data, user, dispatch, setModal, openChat, toast } = Q();
  const shop = data.shops.find((s) => s.id === order.shopId);
  const buyer = data.users.find((u) => u.id === order.buyer);
  const side = shop?.members.includes(user.id) ? "shop" : order.buyer === user.id ? "buyer" : "viewer";
  const status = ORDER_STATUS[order.status] || { label: order.status, color: "gray" };
  const active = ACTIVE_ORDER_STATUSES.includes(order.status);
  const total = orderTotal(order);

  const change = (to, message) => {
    dispatch({ type: "ORDER_STATUS", id: order.id, status: to, user: user.id });
    if (message) toast(message);
  };
  // v52: จ่ายผ่านพร้อมเพย์ = ร้านต้องตรวจยอดเงินก่อนรับออเดอร์
  const pay = order.payment || { method: "cash", status: "cash" };
  const qrWaiting = pay.method === "promptpay" && order.status === "awaiting" && pay.status !== "paid";
  const next = side === "shop" && !qrWaiting ? SHOP_NEXT[order.status] : null;
  // จุดแดงที่ปุ่มแชท = มีข้อความในห้องแชทของออเดอร์นี้ที่เรายังไม่ได้อ่าน
  const threadKey = shopThreadKey(order.shopId, order.buyer);
  const unread = (data.notifications || []).some((n) => n.to === user.id && !n.read && n.type === "message" && n.threadKey === threadKey);
  const buyerCanConfirm = side === "buyer" && canChangeOrder(order, "delivered", "buyer");
  // v112: บังคับยืนยันนัดรับก่อนจึงจะกด "ส่งมอบแล้ว" ได้ · ระหว่างรอ = สถานะ "กำลังนัด" แบบ Shopee
  const apptConfirmed = (data.chatAppointments || []).some((x) => x.threadKey === threadKey && x.confirmed);
  const awaitingAppt = order.status === "ready" && !apptConfirmed;
  const dispStatus = awaitingAppt ? { label: "กำลังนัด", color: "yellow" } : status;
  const blockHandoff = next && next[0] === "delivered" && awaitingAppt;
  const paidAt = pay.paidAt || order.history?.find((h) => h.status === "confirmed")?.date || null;
  const showSlip = () => setModal({ type: "media", mediaType: "image", url: pay.slipUrl, title: `สลิปจาก ${buyer?.name || "ผู้ซื้อ"}` });

  return (
    <article className={"order-card2 status-" + order.status}>
      <header className="order-card2-head">
        <button
          className="order-card2-title"
          onClick={() => (side === "shop" ? null : setModal({ type: "store", id: shop?.id }))}
          disabled={side === "shop"}
        >
          {side === "shop" ? <Avatar name={buyer?.name} id={buyer?.id} size="mini" /> : <ShopLogo shop={shop} size="mini" />}
          <span className="truncate">
            <strong>{side === "shop" ? buyer?.name || "ผู้ซื้อ" : shop?.name}</strong>
            <small>
              {side === "shop" ? `ร้าน ${shop?.name}` : `#${String(order.id).slice(-5)}`} · {Pt(order.date)} {fmtTime(order.date)}
            </small>
          </span>
        </button>
        <StatusChip color={dispStatus.color}>{dispStatus.label}</StatusChip>
      </header>

      <p className="order-card2-items">{order.items.map((it) => `${it.name} × ${it.qty}`).join(", ")}</p>

      {order.payment && <PaymentLine pay={pay} onSlip={side !== "viewer" && compact ? showSlip : null} />}

      {!compact && (order.status !== "awaiting" || pay.method === "promptpay") && (
        <OrderProgress status={order.status} paid={pay.method === "promptpay" ? pay.status === "paid" : null} />
      )}

      {/* v109: ตรวจยอดแล้ว เก็บสลิปไว้ให้กดดูย้อนหลังได้ พร้อมยอดและเวลาที่ยืนยัน */}
      {pay.method === "promptpay" && pay.status === "paid" && side !== "viewer" && !compact && (
        <div className="pay-done">
          {pay.slipUrl && (
            <div className="pay-done-slip">
              <img src={pay.slipUrl} alt="สลิปโอนเงิน" />
              <button type="button" onClick={showSlip}>
                ตรวจสอบสลิป
              </button>
            </div>
          )}
          <div className="pay-done-main">
            <strong>ตรวจสอบยอดเงินแล้ว</strong>
            <p>
              ยืนยันยอด <b className="tabular">{Nt(pay.amount ?? total)} บาท</b>
              {paidAt && ` · ${Pt(paidAt)} ${fmtTime(paidAt)}`}
            </p>
          </div>
        </div>
      )}
      {order.status === "awaiting" && !compact && !qrWaiting && <p className="order-waiting">รอร้านค้ายืนยันคำสั่งซื้อ</p>}

      {/* ร้าน: ดูสลิป แล้วกดยืนยันว่าเงินเข้าแล้ว · v110 ตามภาพของกัส */}
      {side === "shop" && qrWaiting && !compact && (
        <div className="pay-check">
          {pay.slipUrl && (
            <div className="pay-done-slip pay-check-slip">
              <img src={pay.slipUrl} alt="สลิปโอนเงิน" />
              <button type="button" onClick={showSlip}>
                ตรวจสอบสลิป
              </button>
            </div>
          )}
          <div className="pay-check-main">
            <strong>{pay.status === "not_received" ? "แจ้งผู้ซื้อแล้วว่าเงินยังไม่เข้า" : "ตรวจยอดก่อนรับออเดอร์"}</strong>
            <p>
              ตรวจสอบสลิปและยอดในแอปธนาคาร แล้วกดยืนยันเมื่อเงินเข้า <b className="tabular">{Nt(pay.amount ?? total)} บาท</b> จริง
            </p>
            <div className="pay-check-btns">
              <Button variant="black small" onClick={() => (dispatch({ type: "PAY_CHECK", id: order.id, user: user.id, received: true }), toast("ยืนยันยอดเงินแล้ว แจ้งผู้ซื้อแล้ว"))}>
                ยืนยันยอดเงินเข้า
              </Button>
              {pay.status !== "not_received" && (
                <Button variant="outline small" onClick={() => (dispatch({ type: "PAY_CHECK", id: order.id, user: user.id, received: false }), toast("แจ้งผู้ซื้อให้เช็กการโอนแล้ว"))}>
                  เงินยังไม่เข้า
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* v111: ผู้ซื้อดูสลิปที่ส่งไปและเปลี่ยนสลิปได้ระหว่างรอร้านตรวจ */}
      {side === "buyer" && qrWaiting && !compact && pay.status !== "not_received" && (
        <div className="pay-wait">
          {pay.slipUrl && (
            <div className="pay-done-slip">
              <img src={pay.slipUrl} alt="สลิปที่ส่งให้ร้าน" />
              <button type="button" onClick={showSlip}>
                ดูสลิป
              </button>
            </div>
          )}
          <div className="pay-wait-main">
            <strong>รอร้านตรวจยอด</strong>
            <SlipPicker label="เปลี่ยนสลิป" toast={toast} onDone={(url) => (dispatch({ type: "PAY_SLIP", id: order.id, user: user.id, slipUrl: url }), toast("เปลี่ยนสลิปแล้ว"))} />
          </div>
        </div>
      )}

      {/* ผู้ซื้อ: ร้านแจ้งว่าเงินยังไม่เข้า → จ่ายใหม่/แนบสลิปใหม่ */}
      {side === "buyer" && qrWaiting && !compact && pay.status === "not_received" && (
        <div className="pay-again">
          <p>ร้านยังไม่เห็นเงินเข้า เช็กการโอนอีกครั้ง ถ้ายังไม่ได้โอนให้สแกนจ่าย แล้วแนบสลิปใหม่</p>
          <PromptPayQr id={pay.payTo} amount={pay.amount ?? total} name={pay.payName} image={pay.payQr} note={pay.payNote} shopName={shop?.name} />
          <SlipPicker label="แนบสลิปใหม่" toast={toast} onDone={(url) => (dispatch({ type: "PAY_SLIP", id: order.id, user: user.id, slipUrl: url }), toast("ส่งสลิปใหม่ให้ร้านแล้ว"))} />
        </div>
      )}

      {order.readyBy && active && (
        <p className="order-ready">
          <Icon name="box" size={16} /> พร้อมส่งมอบ {Pt(order.readyBy)}
        </p>
      )}

      {active && order.status !== "awaiting" ? (
        <div className="pickup-alert">
          <Icon name="clock" size={16} /> {order.pickup ? `${order.pickup}${order.time ? ` · ${timeText(order.time)}` : ""}` : "นัดรับกับร้านในแชท"}
          {/* v111: นัดรับที่ยืนยันกันในแชทแล้ว */}
          {(data.chatAppointments || []).some((x) => x.threadKey === threadKey && x.confirmed && x.location === order.pickup) && <StatusChip color="green">ยืนยันนัดแล้ว</StatusChip>}
        </div>
      ) : (
        <p className="order-card2-pickup">{pickupLine(order)}</p>
      )}

      <div className="order-card2-total">
        {order.discountAmount > 0 && <small>ส่วนลด -{Nt(order.discountAmount)} บาท</small>}
        <strong>{Nt(total)} บาท</strong>
      </div>

      {side !== "viewer" && (
        <div className="order-card2-actions">
          {next && !blockHandoff && (
            <Button variant="black small" onClick={() => change(next[0], `อัปเดตเป็น "${ORDER_STATUS[next[0]].label}" แล้ว`)}>
              {next[1]}
            </Button>
          )}
          {/* v112: ยังไม่ยืนยันนัดรับ = กดส่งมอบไม่ได้ ต้องไปนัดในแชทก่อน */}
          {blockHandoff && (
            <Button variant="black small" onClick={() => openChat({ shopId: order.shopId, buyerId: order.buyer, contextOrderId: order.id })}>
              นัดรับก่อนส่งมอบ
            </Button>
          )}
          {buyerCanConfirm && (
            <Button variant="black small" onClick={() => change("delivered", "ยืนยันรับของแล้ว ขอบคุณที่อุดหนุน")}>
              ยืนยันรับของแล้ว
            </Button>
          )}
          {side === "buyer" && order.status === "delivered" && order.items[0] && (
            <Button variant="outline small" onClick={() => setModal({ type: "product", id: order.items[0].productId, review: true })}>
              เขียนรีวิว
            </Button>
          )}
          <span className="chat-btn-wrap">
            <Button variant="ghost small" onClick={() => openChat({ shopId: order.shopId, buyerId: order.buyer, contextOrderId: order.id })}>
              แชท
            </Button>
            {unread && <span className="chat-dot" role="status" aria-label="มีข้อความใหม่" />}
          </span>
        </div>
      )}
    </article>
  );
}
