// components/ChatPanel.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { formatPhone, phoneOfUser } from "../lib/phone.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { CUSTOM_OPTION, MEETUP_POINTS, ORDER_STATUS, PICKUP_TIMES } from "../config/constants.js";
import { activeOrderBetween, describeThread, threadMessages, threadsForUser } from "../lib/chat.js";
import { orderTotal, productPricing } from "../lib/pricing.js";
import { Q } from "../state/context.js";
import { Nt, St, ct, fmtTime, timeAgo } from "../utils/format.js";
import { useVisualViewportVars } from "../lib/mobile.js";
import { uploadImage } from "../utils/upload.js";
import { notificationIcon, openNotification } from "../lib/notifyNav.js";
import { Art } from "./Art.jsx";
import { Avatar, ShopLogo } from "./Avatar.jsx";
import { ProductImage } from "./ProductImage.jsx";
import { Button, EmptyState, Icon, StatusChip } from "./ui.jsx";
import { timeText } from "./OrderCard.jsx";

// v111: ชื่อหมวดบอกว่าอีกฝั่งเป็นใคร (as=buyer = เราเป็นผู้ซื้อ คุยกับร้าน · as=shop = เราเป็นร้าน คุยกับลูกค้า)
// v133: แบ่ง 2 ส่วน · แชทของฉัน = เราทักร้านอื่น + แจ้งเตือนจากระบบ + ครู · แชทของร้าน = ลูกค้าทักมาที่ร้านเรา
const ROLE_FILTERS = [
  ["mine", "แชทของฉัน"],
  ["shop", "แชทของร้าน"],
];
const matchRole = (t, f) => f === "all" || (f === "shop" ? t.as === "shop" : t.as !== "shop");

/** ป้ายบอกที่มาของแจ้งเตือนในห้องระบบ */
const SYS_KIND = { teacher: "จากคุณครู", order: "คำสั่งซื้อ", review: "รีวิว", promo: "โปรโมชัน", follow: "ผู้ติดตาม", report: "รายงาน" };

/** ห้อง "แจ้งเตือนจากระบบ": งานจากอาจารย์ คำสั่งซื้อ ฯลฯ ส่งเข้ามาเหมือนข้อความแชท ปักไว้บนสุดเสมอ */
const SYSTEM_KEY = "system";
function systemThread(data, user) {
  const list = data.notifications.filter((n) => n.to === user.id && n.type !== "message").sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!list.length) return null;
  const last = list[list.length - 1];
  return {
    key: SYSTEM_KEY,
    kind: "system",
    as: "system",
    title: "แจ้งเตือนจากระบบ",
    label: "ระบบ",
    list,
    last: { kind: "system", text: last.title, date: last.date },
    unread: list.filter((n) => !n.read).length,
  };
}

/** รูปห้องแชท: โลโก้ร้าน หรือ ตัวอักษรย่อของผู้ใช้ */
function ThreadAvatar({ thread }) {
  if (thread.kind === "system")
    return (
      <span className="avatar avatar-sys" aria-hidden="true">
        <Icon name="megaphone" size={18} />
      </span>
    );
  return thread.avatarShop ? <ShopLogo shop={thread.avatarShop} size="small" /> : <Avatar name={thread.avatarName} id={thread.buyerId || thread.peerId} />;
}

/** แชทซื้อขายแบบ Shopee: รายชื่อห้อง (ซ้าย) + หน้าต่างสนทนา (ขวา / เต็มจอบนมือถือ) */
export function ChatPanel() {
  const { data, user, role, chat, setChat, closeChat, dispatch, openChat } = Q();
  const [roleFilter, setRoleFilter] = useState(role === "student" ? "mine" : "all");
  const [query, setQuery] = useState("");

  let threads = threadsForUser(data, user, role);
  const sys = systemThread(data, user);
  const isSys = chat?.threadKey === SYSTEM_KEY;
  const selected = isSys ? sys : chat ? describeThread(data, user, chat) : null;
  if (selected && !isSys && !threads.some((t) => t.key === selected.key)) threads = [{ ...selected, last: null, unread: 0 }, ...threads];
  const q = query.trim().toLowerCase();
  // v111: ครูเห็นห้องเรียนและชื่อร้านของนักเรียนในรายการแชท
  const studentMeta = (t) => {
    if (role !== "teacher" || t.kind !== "dm" || t.peer?.role !== "student") return "";
    const cls = (data.classes || []).find((c) => c.id === t.peer.classId)?.name;
    const shop = data.shops.find((s) => (s.members || []).includes(t.peer.id))?.name;
    return [cls, shop && `ร้าน ${shop}`].filter(Boolean).join(" · ");
  };
  // v111: นักเรียนยังไม่เคยคุยกับครูประจำห้อง → ปุ่มเริ่มแชทในหมวด "ครู"
  const classTeacherId = role === "student" ? (data.classes || []).find((c) => c.id === user.classId)?.teacherId : null;
  const classTeacher = classTeacherId ? data.users.find((u) => u.id === classTeacherId) : null;
  const noTeacherChat = Boolean(classTeacher) && !threads.some((t) => t.peerId === classTeacherId && t.last);
  const visible = threads.filter(
    (t) =>
      matchRole(t, roleFilter) &&
      !(roleFilter === "mine" && noTeacherChat && t.peerId === classTeacherId) &&
      (!q || `${t.title} ${t.label} ${studentMeta(t)}`.toLowerCase().includes(q)),
  );
  // ข้อความจากระบบอยู่บนสุดเสมอ · นักเรียนเห็นในส่วน "แชทของฉัน"
  if (sys && (roleFilter === "all" || roleFilter === "mine") && (!q || `${sys.title} ${sys.label}`.toLowerCase().includes(q))) visible.unshift(sys);
  // นับจากแจ้งเตือนตรง ๆ (ห้องที่ยังไม่มีข้อความในรายการก็ล้างจุดแดงได้)
  // v132: จุดแดงบอกว่าส่วนไหนมีข้อความใหม่
  const unreadOf = (key) => (key === "mine" ? sys?.unread || 0 : 0) + (threads.filter((t) => matchRole(t, key)).reduce((a, t) => a + (t.unread || 0), 0));
  const selectedUnread = isSys || !selected ? 0 : (data.notifications || []).filter((n) => n.to === user.id && !n.read && n.type === "message" && n.threadKey === selected.key).length;

  // v132: เปิดห้องแชทจากที่อื่น (เช่น หน้าร้าน) ให้แท็บไปอยู่ส่วนของห้องนั้น
  useEffect(() => {
    if (role !== "student" || !selected) return;
    if (matchRole(selected, roleFilter)) return;
    const key = selected.kind === "system" ? "mine" : ROLE_FILTERS.map(([k]) => k).find((k) => matchRole(selected, k));
    if (key) setRoleFilter(key);
  }, [selected?.key]);
  // Opening a room marks its chat notifications as read.
  useEffect(() => {
    if (selected && selectedUnread > 0) dispatch({ type: "READ_THREAD", user: user.id, threadKey: selected.key });
  }, [selected?.key, selectedUnread]);
  useEffect(() => {
    if (isSys && sys?.unread > 0) dispatch({ type: "READ_SYSTEM", user: user.id });
  }, [isSys, sys?.unread]);
  // v111: แจ้งเตือนข้อความที่ไม่มีห้องแชทให้เปิด (ห้องถูกลบ / ไม่มี threadKey) ทำให้เลขบนแท็บค้างตลอด → ถือว่าอ่านแล้ว
  const threadKeys = new Set(threads.map((t) => t.key));
  const orphanKeys = [
    ...new Set(
      (data.notifications || [])
        .filter((n) => n.to === user.id && !n.read && n.type === "message" && (!n.threadKey || !threadKeys.has(n.threadKey)))
        .map((n) => n.threadKey || ""),
    ),
  ];
  useEffect(() => {
    orphanKeys.forEach((k) => dispatch({ type: "READ_THREAD", user: user.id, threadKey: k || undefined }));
  }, [orphanKeys.join("|")]);

  return (
    <div className={"chat-split" + (selected ? " has-thread" : "")}>
      <aside className="chat-list" aria-label="รายการห้องแชท">
        <div className="chat-list-tools">
          <label className="chat-search">
            <Icon name="search" size={16} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาแชท" aria-label="ค้นหาแชท" />
          </label>
          {role === "student" && (
            <div className="chat-filter" role="tablist" aria-label="กรองห้องแชท">
              {ROLE_FILTERS.map(([key, label]) => (
                <button role="tab" aria-selected={roleFilter === key} className={"f-" + key + (roleFilter === key ? " selected" : "")} onClick={() => setRoleFilter(key)} key={key}>
                  <span>{label}</span>
                  {unreadOf(key) > 0 && <b className="badge-count">{unreadOf(key)}</b>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="chat-threads">
          {visible.map((t) => (
            <button
              className={"chat-thread" + (t.kind === "system" ? " is-system" : "") + (selected?.key === t.key ? " active" : "") + (t.unread ? " unread" : "")}
              onClick={() => setChat(t.kind === "system" ? { threadKey: SYSTEM_KEY } : { threadKey: t.key, shopId: t.shopId, buyerId: t.buyerId, peerId: t.peerId })}
              key={t.key}
            >
              <ThreadAvatar thread={t} />
              <span className="chat-thread-main">
                <span className="chat-thread-title">
                  <strong className="truncate">{t.title}</strong>
                  {t.label && <span className={"thread-tag " + t.as}>{t.label}</span>}
                </span>
                {studentMeta(t) && <small className="chat-thread-who truncate">{studentMeta(t)}</small>}
                <small className="chat-thread-sub">
                  <span className="truncate">
                    {t.last ? (t.last.kind === "system" ? t.last.text : t.last.imageUrl ? "รูปภาพ" : t.last.text) : "ยังไม่มีข้อความ"}
                  </span>
                </small>
              </span>
              {/* v138: ทุกแถวมีเวลาบนขวา และจุดนับข้อความใหม่ใต้เวลา ตำแหน่งเดียวกันหมด */}
              <span className="chat-thread-meta">
                <small className="chat-thread-when tabular">{t.last ? timeAgo(t.last.date) : "ใหม่"}</small>
                {t.unread > 0 ? <b className="badge-count">{t.unread}</b> : <i className="chat-thread-dot" aria-hidden="true" />}
              </span>
            </button>
          ))}
          {role === "student" && roleFilter === "mine" && noTeacherChat && !q && (
            <button type="button" className="chat-thread chat-start-teacher" onClick={() => openChat({ peerId: classTeacherId })}>
              <Avatar name={classTeacher.name} id={classTeacher.id} />
              <span className="chat-thread-main">
                <span className="chat-thread-title">
                  <strong className="truncate">{classTeacher.name}</strong>
                  <span className="thread-tag dm">ครูประจำห้อง</span>
                </span>
                <small className="chat-thread-sub">
                  <span className="truncate">เริ่มแชทกับครู</span>
                </small>
              </span>
              <span className="chat-thread-meta">
                <small className="chat-thread-when">ใหม่</small>
                <i className="chat-thread-dot" aria-hidden="true" />
              </span>
            </button>
          )}
          {!visible.length && !(role === "student" && roleFilter === "mine" && noTeacherChat && !q) && (
            <EmptyState
              icon="chat"
              hint={
                roleFilter === "mine"
                  ? "แชทที่คุณทักไปหาร้านอื่น แจ้งเตือนจากระบบ และแชทกับครู จะอยู่ที่นี่"
                  : roleFilter === "shop"
                    ? "เมื่อลูกค้าทักมาที่ร้านของคุณ แชทจะอยู่ที่นี่"
                    : "เมื่อคุณแชทกับร้านค้าหรือลูกค้า ห้องสนทนาจะปรากฏที่นี่"
              }
            >
              ยังไม่มีห้องแชท
            </EmptyState>
          )}
        </div>
      </aside>
      <section className="chat-room" aria-label="หน้าต่างสนทนา">
        {selected?.kind === "system" ? (
          <SystemRoom thread={selected} onBack={closeChat} />
        ) : selected ? (
          <ChatRoom thread={selected} onBack={closeChat} key={selected.key} />
        ) : (
          <div className="chat-placeholder">
            <div className="chat-placeholder-box">
              <Art name="phone" tint="t-sky" size="lg" />
              <strong>เลือกห้องแชทเพื่อเริ่มคุย</strong>
              <small>คลิกรายชื่อทางซ้ายเพื่อดูข้อความ สอบถามสินค้า หรือนัดรับที่บูธ</small>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/** ห้องแจ้งเตือนจากระบบ: แต่ละแจ้งเตือนเป็นข้อความหนึ่งก้อน กดเพื่อไปยังเรื่องนั้น (ตอบกลับไม่ได้) */
function SystemRoom({ thread, onBack }) {
  const ctx = Q();
  const endRef = useRef(null);
  const [openKey, setOpenKey] = useState(null);
  // v111: ปิดห้องระบบก่อนไปเรื่องอื่น กลับมาแท็บข้อความแล้วไม่เจอหน้าต่างแชทค้าง
  const openFrom = (n) => {
    ctx.setChat(null);
    openNotification(ctx, n);
  };
  // v109: แจ้งเตือนเรื่องเดียวกัน (ชนิด + หัวข้อเดียวกัน) รวมเป็นการ์ดเดียว เรียงตามอันล่าสุดของแต่ละกลุ่ม
  const groups = useMemo(() => {
    const by = new Map();
    thread.list.forEach((n) => {
      const key = `${n.type}|${n.title}`;
      if (!by.has(key)) by.set(key, { key, items: [] });
      by.get(key).items.push(n);
    });
    return [...by.values()].sort((a, b) => new Date(a.items[a.items.length - 1].date) - new Date(b.items[b.items.length - 1].date));
  }, [thread.list]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread.list.length]);
  return (
    <div className="chat-room-inner">
      <header className="chat-header">
        <button className="icon-btn chat-back" onClick={onBack} aria-label="ย้อนกลับ">
          <Icon name="back" />
        </button>
        <ThreadAvatar thread={thread} />
        <div className="chat-header-title">
          <strong className="truncate">{thread.title}</strong>
          <span className="thread-tag system">{thread.label}</span>
        </div>
      </header>
      <div className="chat-messages sys-list" role="log" aria-live="polite">
        {groups.map((g) => {
          const n = g.items[g.items.length - 1];
          const many = g.items.length > 1;
          const open = openKey === g.key;
          return (
            <div className="sys-card" key={g.key}>
              <button type="button" className="sys-card-main" onClick={() => (many ? setOpenKey(open ? null : g.key) : openFrom(n))} aria-expanded={many ? open : undefined}>
                <span className="sys-card-icon" aria-hidden="true">
                  <Icon name={notificationIcon(n)} size={18} />
                </span>
                <span className="sys-card-body">
                  {SYS_KIND[n.type] && <small className="sys-card-kind">{SYS_KIND[n.type]}</small>}
                  <b>{n.title}</b>
                  {n.text && <span className="sys-card-text">{n.text}</span>}
                  <small className="sys-card-time">{many ? `ล่าสุด ${timeAgo(n.date)}` : timeAgo(n.date)}</small>
                </span>
                {many && <span className="sys-card-count">{g.items.length} รายการ</span>}
                <span className="sys-card-go">{many ? (open ? "ซ่อน" : "แตะเพื่อดูทั้งหมด") : "กดเพื่อเปิดดู"}</span>
              </button>
              {many && open && (
                <ul className="sys-card-list">
                  {[...g.items].reverse().map((it) => (
                    <li key={it.id}>
                      <button type="button" onClick={() => openFrom(it)}>
                        <span className="truncate">{it.text || it.title}</span>
                        <small>{timeAgo(it.date)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <p className="sys-note">ข้อความจากระบบ ตอบกลับไม่ได้</p>
    </div>
  );
}

function ChatRoom({ thread, onBack }) {
  const { data, user, chat, dispatch, setModal, toast } = Q();
  useVisualViewportVars();
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const endRef = useRef(null);
  const messages = threadMessages(data, thread.key);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const shop = thread.shop;
  const inChatState = chat?.threadKey === thread.key;
  const lastCtx = (field) => [...messages].reverse().find((m) => m[field])?.[field];
  const ctxOrderId = (inChatState && chat.contextOrderId) || (!(inChatState && chat.contextProductId) && lastCtx("contextOrderId")) || null;
  const ctxProductId = (inChatState && chat.contextProductId) || lastCtx("contextProductId") || null;
  const activeOrder = thread.kind === "shop" ? activeOrderBetween(data, thread.shopId, thread.buyerId) : null;
  // v111: นัดรับ: การ์ดในแชทกด "เสนอเวลาอื่น" = เปิดฟอร์มนัดที่แถบด้านบน
  const appt = thread.kind === "shop" ? data.chatAppointments.find((x) => x.threadKey === thread.key) : null;
  const [apptEdit, setApptEdit] = useState(0);
  const mySide = thread.as === "shop" ? "shop" : "buyer";
  const apptSide = (uid) => (uid === thread.buyerId ? "buyer" : "shop");
  // ข้อความเก่าก่อน v111 ไม่มี m.appt ดูจากข้อความแทน
  const apptKind = (m) => m.appt || (m.kind === "system" ? (/^เสนอนัดรับ/.test(m.text || "") ? "proposal" : /^ยืนยันนัดรับ/.test(m.text || "") ? "confirmed" : null) : null);
  const lastProposalId = [...messages].reverse().find((m) => apptKind(m) === "proposal")?.id;
  const confirmAppt = () => {
    dispatch({ type: "APPOINTMENT_CONFIRM", threadKey: thread.key, shopId: thread.shopId, buyerId: thread.buyerId, user: user.id });
    toast("ยืนยันนัดรับแล้ว");
  };
  const pinnedOrder = data.orders.find((o) => o.id === ctxOrderId) || (!ctxProductId ? activeOrder : null);
  const pinnedProduct = !pinnedOrder ? data.products.find((p) => p.id === ctxProductId) : null;

  const isMine = (m) =>
    thread.kind === "shop" ? (thread.as === "shop" ? m.from !== thread.buyerId : m.from === thread.buyerId) : m.from === user.id;
  const recipient =
    thread.kind === "shop" ? (thread.as === "shop" ? thread.buyerId : shop?.ownerId || shop?.members[0] || null) : thread.peerId;

  // v63: ปุ่มโทร = เบอร์ของอีกฝั่ง (แชทร้าน: เจ้าของร้านก่อน แล้วสมาชิกคนอื่นที่มีเบอร์)
  const callPhone =
    thread.kind === "shop" && thread.as === "buyer"
      ? [shop?.ownerId, ...(shop?.members || [])].map((id) => phoneOfUser(data, id)).find(Boolean) || ""
      : phoneOfUser(data, recipient);

  const send = (extra) => {
    // Persist the pinned context on the message so the other side sees the same card.
    const pinCtx = {};
    if (inChatState && chat.contextProductId && lastCtx("contextProductId") !== chat.contextProductId) pinCtx.contextProductId = chat.contextProductId;
    if (inChatState && chat.contextOrderId && lastCtx("contextOrderId") !== chat.contextOrderId) pinCtx.contextOrderId = chat.contextOrderId;
    dispatch({
      type: "MESSAGE",
      item: {
        id: St("msg"),
        threadKey: thread.key,
        shopId: thread.shopId,
        buyerId: thread.buyerId,
        from: user.id,
        to: recipient,
        senderName: user.name,
        date: ct(),
        ...pinCtx,
        ...extra,
      },
    });
  };

  const onPickImage = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImage(file, { maxSide: 1280, quality: 0.72, maxBytes: 200 * 1024 });
      send({ kind: "image", imageUrl: url, text: "" });
    } catch (err) {
      toast(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="chat-room-inner">
      <header className="chat-header">
        <button className="icon-btn chat-back" onClick={onBack} aria-label="ย้อนกลับ">
          <Icon name="back" />
        </button>
        <ThreadAvatar thread={thread} />
        <div className="chat-header-title">
          <strong className="truncate">{thread.title}</strong>
          {thread.label && <span className={"thread-tag " + thread.as}>{thread.label}</span>}
        </div>
        {callPhone ? (
          <a className="icon-btn chat-call" href={`tel:${callPhone}`} aria-label={`โทรหา ${thread.title} ${formatPhone(callPhone)}`} title={`โทร ${formatPhone(callPhone)}`}>
            <Icon name="phone" size={20} />
          </a>
        ) : (
          <button type="button" className="icon-btn chat-call is-off" onClick={() => toast(`${thread.title} ยังไม่ได้ใส่เบอร์โทร`)} aria-label={`โทรหา ${thread.title} (ยังไม่มีเบอร์)`}>
            <Icon name="phone" size={20} />
          </button>
        )}
        {thread.kind === "shop" && thread.as === "buyer" && (
          <Button variant="ghost small" onClick={() => setModal({ type: "store", id: thread.shopId })}>
            ดูร้าน
          </Button>
        )}
      </header>

      {pinnedOrder && (
        <div className="chat-context">
          <ShopLogo shop={shop} size="mini" />
          <div className="chat-context-info">
            <strong className="truncate">
              คำสั่งซื้อ #{String(pinnedOrder.id).slice(-5)} · {pinnedOrder.items.map((i) => `${i.name}×${i.qty}`).join(", ")}
            </strong>
            <small>
              <StatusChip color={ORDER_STATUS[pinnedOrder.status]?.color}>{ORDER_STATUS[pinnedOrder.status]?.label}</StatusChip> {Nt(orderTotal(pinnedOrder))} บาท
            </small>
          </div>
          <Button variant="link small" onClick={() => setModal({ type: "orderDetail", id: pinnedOrder.id })}>
            ดูออเดอร์
          </Button>
        </div>
      )}
      {pinnedProduct && (
        <div className="chat-context">
          <span className="chat-context-thumb">
            <ProductImage p={pinnedProduct} />
          </span>
          <div className="chat-context-info">
            {/* v112: ฝั่งร้านเห็นชัดว่าลูกค้าทักมาจากสินค้าชิ้นไหน */}
            {thread.as === "shop" && <em className="chat-context-from">ลูกค้าทักจากสินค้านี้</em>}
            <strong className="truncate">{pinnedProduct.name}</strong>
            <small>{Nt(productPricing(data, pinnedProduct).price)} บาท</small>
          </div>
          <Button variant="link small" onClick={() => setModal({ type: "product", id: pinnedProduct.id })}>
            ดูสินค้า
          </Button>
        </div>
      )}

      {thread.kind === "shop" && <AppointmentBar thread={thread} activeOrder={activeOrder} editSignal={apptEdit} onConfirm={confirmAppt} />}

      <div className="chat-messages" role="log" aria-live="polite">
        {messages.length === 0 && <p className="chat-placeholder">เริ่มบทสนทนาได้เลย</p>}
        {messages.map((m) =>
          m.kind === "system" ? (
            <div className={"chat-system" + (apptKind(m) ? " is-appt is-" + apptKind(m) : "")} key={m.id}>
              <span>{m.text}</span>
              <small>
                {m.senderName ? `${m.senderName} · ` : ""}
                {fmtTime(m.date)}
              </small>
              {/* v111: ข้อเสนอนัดรับล่าสุดที่ยังไม่ยืนยัน: อีกฝ่ายกดยืนยันหรือเสนอเวลาอื่นได้ในแชทเลย */}
              {m.id === lastProposalId && appt && !appt.confirmed && (
                apptSide(appt.proposedBy) !== mySide ? (
                  <div className="chat-appt-btns">
                    <Button variant="black small" onClick={confirmAppt}>
                      ยืนยันนัดรับ
                    </Button>
                    <Button variant="outline small" onClick={() => setApptEdit((n) => n + 1)}>
                      เสนอเวลาอื่น
                    </Button>
                  </div>
                ) : (
                  <em className="chat-appt-wait">รออีกฝ่ายยืนยัน</em>
                )
              )}
            </div>
          ) : (
            <div className={"bubble-row " + (isMine(m) ? "mine" : "theirs")} key={m.id}>
              <div className="bubble">
                {thread.kind === "shop" && m.from !== thread.buyerId && (
                  <small className="bubble-sender">ตอบโดย {m.senderName || data.users.find((u) => u.id === m.from)?.name || "ร้านค้า"}</small>
                )}
                {m.imageUrl && (
                  <button className="bubble-image" onClick={() => setModal({ type: "image", src: m.imageUrl })} aria-label="ดูรูปภาพขนาดเต็ม">
                    <img src={m.imageUrl} alt="รูปภาพในแชท" loading="lazy" />
                  </button>
                )}
                {m.text && <p>{m.text}</p>}
                <small className="bubble-time">{fmtTime(m.date)}</small>
              </div>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <form
        className="chat-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          send({ kind: "text", text: text.trim() });
          setText("");
        }}
      >
        <button type="button" className="chat-attach" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="ส่งรูปภาพ">
          {uploading ? <span className="spinner" aria-hidden="true" /> : <Icon name="camera" size={20} />}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickImage} />
        <input
          className="chat-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={uploading ? "กำลังส่งรูป…" : "พิมพ์ข้อความ…"}
          aria-label="ข้อความ"
          maxLength={1000}
          enterKeyHint="send"
        />
        <button className="chat-send" disabled={!text.trim()} aria-label="ส่งข้อความ">
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  );
}

/** แถบปักหมุดจุดนัดรับในโรงเรียน (อยู่ใต้หัวแชทเสมอ) */
function AppointmentBar({ thread, activeOrder, editSignal = 0, onConfirm }) {
  const { data, user, dispatch, toast } = Q();
  const appt = data.chatAppointments.find((a) => a.threadKey === thread.key);
  const shop = thread.shop;
  const shown = appt || (activeOrder?.pickup ? { location: activeOrder.pickup, time: activeOrder.time, fromOrder: true } : null);
  const [editing, setEditing] = useState(false);
  const locationOptions = [...new Set([shop?.boothLocation, ...MEETUP_POINTS].filter(Boolean))];
  const [loc, setLoc] = useState(shown?.location && locationOptions.includes(shown.location) ? shown.location : shown?.location ? CUSTOM_OPTION : locationOptions[0]);
  const [customLoc, setCustomLoc] = useState(shown?.location && !locationOptions.includes(shown.location) ? shown.location : "");
  const timeValues = PICKUP_TIMES.map((t) => t.value);
  const [time, setTime] = useState(shown?.time && timeValues.includes(shown.time) ? shown.time : shown?.time ? CUSTOM_OPTION : "12:00");
  const [customTime, setCustomTime] = useState(shown?.time && !timeValues.includes(shown.time) ? shown.time : "");

  // v111: เปิดฟอร์มแก้ไขทุกครั้ง ดึงค่านัดล่าสุดมาใส่ใหม่ (เดิมค้างค่าตอนเปิดห้อง)
  const startEdit = () => {
    const l = shown?.location;
    const t = shown?.time;
    setLoc(l && locationOptions.includes(l) ? l : l ? CUSTOM_OPTION : locationOptions[0]);
    setCustomLoc(l && !locationOptions.includes(l) ? l : "");
    setTime(t && timeValues.includes(t) ? t : t ? CUSTOM_OPTION : "12:00");
    setCustomTime(t && !timeValues.includes(t) ? t : "");
    setEditing(true);
  };

  useEffect(() => {
    if (editSignal) startEdit();
  }, [editSignal]);

  const sideOf = (uid) => (uid === thread.buyerId ? "buyer" : "shop");
  const mySide = thread.as === "shop" ? "shop" : "buyer";
  // v111: จุดรับที่ผู้ซื้อเลือกตอนสั่ง (ยังไม่มีนัดในแชท) = ร้านเป็นคนยืนยัน
  const fromOrder = !appt && shown?.fromOrder;
  const waitingForMe = (appt && !appt.confirmed && sideOf(appt.proposedBy) !== mySide) || (fromOrder && mySide === "shop");
  const waitingForOther = (appt && !appt.confirmed && sideOf(appt.proposedBy) === mySide) || (fromOrder && mySide === "buyer");

  const save = (e) => {
    e.preventDefault();
    const location = loc === CUSTOM_OPTION ? customLoc.trim() : loc;
    const t = time === CUSTOM_OPTION ? customTime.trim() : time;
    if (!location || !t) return toast("ระบุจุดนัดรับและเวลาให้ครบ");
    dispatch({ type: "APPOINTMENT_SET", threadKey: thread.key, shopId: thread.shopId, buyerId: thread.buyerId, location, time: t, user: user.id });
    setEditing(false);
    toast("ส่งนัดรับแล้ว รออีกฝ่ายยืนยัน");
  };

  return (
    <div className={"appt-bar" + (appt?.confirmed ? " confirmed" : "")}>
      {!editing ? (
        <>
          <div className="appt-info">
            {shown ? (
              <>
                <span className="appt-chip">
                  <Icon name="pin" size={15} /> <strong>{shown.location}</strong>
                </span>
                <span className="appt-chip">
                  <Icon name="clock" size={15} /> {timeText(shown.time)}
                </span>
                {appt?.confirmed && <StatusChip color="green">ยืนยันแล้ว</StatusChip>}
                {waitingForOther && <StatusChip color="yellow">{fromOrder ? "รอร้านยืนยัน" : "คุณเสนอ · รออีกฝ่ายยืนยัน"}</StatusChip>}
                {/* v112: บอกชื่อคนเสนอ ให้รู้ว่าเป็นคำขอนัดจากอีกฝ่าย */}
                {waitingForMe && <StatusChip color="blue">{fromOrder ? "ผู้ซื้อเลือกตอนสั่ง · รอคุณยืนยัน" : `${data.users.find((u) => u.id === appt?.proposedBy)?.name || "อีกฝ่าย"} เสนอ · รอคุณยืนยัน`}</StatusChip>}
              </>
            ) : (
              <span className="muted appt-chip">
                <Icon name="pin" size={15} /> ยังไม่ได้นัดจุดรับของ
              </span>
            )}
          </div>
          <div className="appt-actions">
            {waitingForMe && (
              <Button variant="black small" onClick={onConfirm}>
                ยืนยันนัดรับ
              </Button>
            )}
            <Button variant="outline small" onClick={startEdit}>
              {!shown ? "นัดรับของ" : appt?.confirmed ? "เปลี่ยนนัด" : waitingForMe ? "เสนอเวลาอื่น" : "แก้ไขนัดรับ"}
            </Button>
          </div>
        </>
      ) : (
        <form className="appt-form" onSubmit={save}>
          <label>
            <span>จุดนัดรับ</span>
            <select value={loc} onChange={(e) => setLoc(e.target.value)}>
              {locationOptions.map((o) => (
                <option key={o} value={o}>
                  {o === shop?.boothLocation ? `${o} (บูธร้าน)` : o}
                </option>
              ))}
              <option value={CUSTOM_OPTION}>อื่นๆ (ระบุเอง)</option>
            </select>
          </label>
          {loc === CUSTOM_OPTION && <input value={customLoc} onChange={(e) => setCustomLoc(e.target.value)} placeholder="เช่น ม้าหินอ่อนตึก 3" maxLength={80} aria-label="พิมพ์จุดนัดรับเอง" />}
          <label>
            <span>เวลานัดหมาย</span>
            <select value={time} onChange={(e) => setTime(e.target.value)}>
              {PICKUP_TIMES.map((t) => (
                <option value={t.value} key={t.value}>
                  {t.label}
                </option>
              ))}
              <option value={CUSTOM_OPTION}>ระบุเวลาเอง</option>
            </select>
          </label>
          {time === CUSTOM_OPTION && <input value={customTime} onChange={(e) => setCustomTime(e.target.value)} placeholder="เช่น 12:10" maxLength={40} aria-label="พิมพ์เวลานัดเอง" />}
          <div className="appt-actions">
            <Button variant="outline small" type="button" onClick={() => setEditing(false)}>
              ยกเลิก
            </Button>
            <Button variant="black small">ส่งนัดรับ</Button>
          </div>
        </form>
      )}
    </div>
  );
}
