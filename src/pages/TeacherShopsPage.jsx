// pages/TeacherShopsPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v85: รองรับ 20–30 ร้านต่อห้อง: เลือกห้อง + ค้นหา + สรุปทั้งห้อง + ตัวกรองช่วยครู + การ์ดแตะได้ทั้งใบ
// ไม่มีคะแนนร้านแล้ว ใช้ Coaching Timeline (คอมเมนต์ต่อเนื่อง + ตัวเลขร้าน ณ วันที่คอมเมนต์)
// รายงานร้านค้าย้ายไปหน้าแอดมินอย่างเดียว
// v140: หน้าตาแบบตลาดนัด (การ์ดลอยมุมโค้งแบบ Apple + รูปสินค้า + ตัวเลข 3 ช่อง) · สรุปทั้งห้องเป็นการ์ด 4 ใบ
// v111: ยอดขาย/กำไรของร้านมาจาก shopMoney() + รีวิวจาก shopFacts() ตัวเดียวกับหน้า "สรุปผล" ของนักเรียน (เลขตรงกันทุกที่)
//       หน้าร้าน (ShopDetail) ไม่มีกล่องตัวเลข 4 ช่องซ้ำแล้ว · หัวร้านแบบย่อ · ข้อมูลเจ้าของร้านดูอย่างเดียว
import { useEffect, useMemo, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { Art } from "../components/Art.jsx";
import { ShopVerifyInfo } from "../components/ShopApprovals.jsx";
import { ShopLoopView } from "../components/ShopLoopView.jsx";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { COMMENT_LABEL, canCoach, commentStatus, commentsOf, snapshotText } from "../lib/coaching.js";
import { reviewOf } from "../lib/product-review.js";
import { lastClass, rememberClass, sortClasses } from "../lib/classwork.js";
import { Q } from "../state/context.js";
import { shopMoney } from "../lib/loop-data.js";
import { shopFacts } from "../lib/result-facts.js";
import { Nt, Pt, St, ct } from "../utils/format.js";

const FILTERS = [
  ["all", "ทั้งหมด", null],
  ["worry", "น่าเป็นห่วง", "alert"],
  ["waiting", "รอคอมเมนต์", "chat"],
  ["hot", "ขายดี", "trend"],
];
const STATUS_COLOR = { waiting: "yellow", sent: "blue", read: "green" };
const ADJUST_TYPES = new Set(["ราคา", "สต็อก"]);

/** v140: การ์ดตัวเลขสรุป (แบบเดียวกับหน้าสรุปผลของนักเรียน) */
function StatTile({ art, tint, label, value, unit, bad = false }) {
  return (
    <div className="ts3-stat">
      <Art name={art} tint={tint} size="sm" />
      <span className="ts3-stat-l">{label}</span>
      <strong className={"tabular" + (bad ? " error" : "")}>
        {value} <small>{unit}</small>
      </strong>
    </div>
  );
}

/** ตัวเลขของแต่ละร้าน + ป้ายที่ใช้กรอง (v111: ชุดเดียวกับหน้าสรุปผล) */
function shopStats(data, s) {
  const money = shopMoney(data, s);
  const facts = shopFacts(data, s);
  return { revenue: money.income, profit: money.net, hasCost: money.rows.length > 0, rating: facts.rating, reviewCount: facts.reviewCount, orders: facts.orderCount };
}
function shopRow(data, s) {
  const stats = shopStats(data, s);
  const products = data.products.filter((p) => p.shopId === s.id && p.active !== false && reviewOf(p) === "approved");
  const soldOut = products.some((p) => !p.noCap && Number(p.stock) <= 0);
  const adjusts = (data.logs || []).filter((l) => l.shopId === s.id && (ADJUST_TYPES.has(l.type) || String(l.type).startsWith("เปิดรอบขาย"))).length;
  return {
    shop: s,
    stats,
    adjusts,
    status: commentStatus(data, s.id),
    worry: (stats.hasCost && stats.profit < 0) || stats.revenue <= 0 || soldOut,
    // v102: ป้ายเตือนแบบบอกเรื่องตรง ๆ แทนคำกว้าง ๆ "น่าเป็นห่วง"
    alerts: [stats.revenue <= 0 ? "ยังไม่มียอด" : stats.hasCost && stats.profit < 0 ? "ขาดทุน" : "", soldOut ? "สินค้าหมด" : ""].filter(Boolean),
    members: s.members.map((id) => data.users.find((u) => u.id === id)?.name).filter(Boolean),
    photos: products.map((p) => p.image || (p.images || [])[0]).filter(Boolean).slice(0, 4),
    cls: data.classes.find((c) => c.id === s.classId),
  };
}

export function TeacherShopsPage() {
  const { data, user, account, classFocus, setClassFocus } = Q();
  const classes = sortClasses(data.classes.filter((c) => account?.role === "admin" || c.teacherId === user.id));
  const [classId, setClassIdRaw] = useState(() => (classes.some((c) => c.id === lastClass()) ? lastClass() : "all"));
  const setClassId = (id) => (setClassIdRaw(id), rememberClass(id === "all" ? "" : id));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [selectedId]);
  // แจ้งเตือน "ร้าน X รับทราบคอมเมนต์แล้ว" → เปิดร้านนั้น
  useEffect(() => {
    if (!classFocus?.shopId) return;
    setSelectedId(classFocus.shopId);
    setClassFocus(null);
  }, [classFocus]);

  const classIds = classId === "all" ? classes.map((c) => c.id) : [classId];
  const rows = useMemo(() => data.shops.filter((s) => !s.deleted && classIds.includes(s.classId)).map((s) => shopRow(data, s)), [data, classIds.join(",")]);
  const selling = rows.filter((r) => r.stats.revenue > 0);
  // ขายดี = ยอดขายอยู่กลุ่มบน 25% ของร้านที่ขายได้แล้ว
  const hotCut = selling.length ? [...selling].sort((x, y) => y.stats.revenue - x.stats.revenue)[Math.max(0, Math.ceil(selling.length / 4) - 1)].stats.revenue : Infinity;
  const tagOf = { all: () => true, worry: (r) => r.worry, waiting: (r) => r.status === "waiting", hot: (r) => r.stats.revenue > 0 && r.stats.revenue >= hotCut };
  const q = query.trim().toLowerCase();
  const shown = rows
    .filter(tagOf[filter])
    .filter((r) => !q || r.shop.name.toLowerCase().includes(q) || r.members.some((m) => m.toLowerCase().includes(q)))
    .sort((x, y) => Number(y.status === "waiting") - Number(x.status === "waiting") || y.stats.revenue - x.stats.revenue);

  const selected = data.shops.find((s) => s.id === selectedId && classes.some((c) => c.id === s.classId));
  if (selected) return <ShopDetail shop={selected} onBack={() => setSelectedId(null)} />;

  const total = rows.reduce((t, r) => t + r.stats.revenue, 0);
  const costed = rows.filter((r) => r.stats.hasCost);
  const avgProfit = costed.length ? costed.reduce((t, r) => t + r.stats.profit, 0) / costed.length : null;
  const adjusts = rows.reduce((t, r) => t + r.adjusts, 0);

  return (
    <div className="teacher-shops ts2 cr-shops page-enter">
      <div className="page-head">
        <h1>ร้านนักเรียน</h1>
      </div>

      <div className="ts2-tools">
        <select aria-label="เลือกห้องเรียน" className="class-picker" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="all">ทุกห้องที่ดูแล</option>
          {classes.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="ts2-search">
          <Icon name="search" size={18} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาชื่อร้าน หรือชื่อนักเรียน" aria-label="ค้นหาชื่อร้าน หรือชื่อนักเรียน" />
        </label>
      </div>

      {rows.length > 0 && (
        <div className="ts3-stats" aria-label="สรุปภาพรวมทั้งห้อง">
          <StatTile art="stall" tint="t-lime" label="ร้านที่ขายได้แล้ว" value={`${selling.length}/${rows.length}`} unit="ร้าน" />
          <StatTile art="bars" tint="t-sky" label="ยอดขายรวม" value={Nt(total)} unit="บาท" />
          {avgProfit !== null && <StatTile art="coin" tint="t-amb" label="กำไรเฉลี่ยต่อร้าน" value={Nt(Math.round(avgProfit))} unit="บาท" bad={avgProfit < 0} />}
          <StatTile art="loop" tint="t-vio" label="ปรับแผนการขาย" value={Nt(adjusts)} unit="ครั้ง" />
        </div>
      )}

      {rows.length > 0 && (
        <div className="ts2-pills" role="tablist" aria-label="ตัวกรองร้าน">
          {FILTERS.map(([key, label, icon]) => (
            <button type="button" role="tab" aria-selected={filter === key} className={"gc-pill ts2-pill-" + key + (filter === key ? " on" : "")} onClick={() => setFilter(key)} key={key}>
              {icon && <Icon name={icon} size={15} />}
              {label} <b className="tabular">{rows.filter(tagOf[key]).length}</b>
            </button>
          ))}
        </div>
      )}

      {!rows.length ? (
        <EmptyState icon="store" hint="เมื่อนักเรียนในห้องเปิดร้าน ร้านจะแสดงที่นี่">
          ยังไม่มีร้านค้าในห้องเรียน
        </EmptyState>
      ) : !shown.length ? (
        <EmptyState icon="search">ไม่มีร้านที่ตรงกับตัวกรองนี้</EmptyState>
      ) : (
        <div className="ts2-grid ts3-grid">
          {shown.map((r) => (
            <button
              type="button"
              className="ts2-card ts3-card"
              onClick={() => setSelectedId(r.shop.id)}
              key={r.shop.id}
              aria-label={`${r.shop.name} ${r.cls?.name || ""} ยอดขาย ${Nt(r.stats.revenue)} บาท${r.stats.hasCost ? ` กำไร ${Nt(r.stats.profit)} บาท` : ""} ${COMMENT_LABEL[r.status]}`}
            >
              <span className="ts2-card-h">
                <ShopLogo shop={r.shop} size="small" />
                <span className="ts2-card-t">
                  <strong className="truncate">{r.shop.name}</strong>
                  <small className="truncate">{[r.cls?.name?.split("· ").pop(), r.members.join(", ")].filter(Boolean).join(" · ")}</small>
                </span>
                <StatusChip color={STATUS_COLOR[r.status]}>{COMMENT_LABEL[r.status]}</StatusChip>
              </span>
              {r.photos.length > 0 && (
                <span className="ts3-photos" aria-hidden="true">
                  {r.photos.map((src, i) => (
                    <img src={src} alt="" loading="lazy" key={i} />
                  ))}
                </span>
              )}
              <span className="ts3-figs tabular">
                <span>
                  <small>ยอดขาย</small>
                  <b>{Nt(r.stats.revenue)}</b>
                </span>
                <span>
                  <small>กำไร</small>
                  <b className={!r.stats.hasCost ? "muted" : r.stats.profit < 0 ? "error" : r.stats.profit > 0 ? "ok" : ""}>{r.stats.hasCost ? `${r.stats.profit > 0 ? "+" : ""}${Nt(r.stats.profit)}` : "–"}</b>
                </span>
                <span>
                  <small>รีวิว</small>
                  <b>{r.stats.rating != null ? `★ ${r.stats.rating.toFixed(1)}` : "–"}</b>
                </span>
              </span>
              {r.alerts.length > 0 && (
                <span className="ts3-alerts">
                  {r.alerts.map((t) => (
                    <i className="ts2-alert" key={t}>
                      {t}
                    </i>
                  ))}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** หน้าดูร้านของครู = หัวร้านแบบย่อ + Coaching Timeline + สรุปผล (ชุดเดียวกับที่นักเรียนเห็น ดูอย่างเดียว) */
function ShopDetail({ shop, onBack }) {
  const { data } = Q();
  const logs = (data.logs || []).filter((l) => l.shopId === shop.id);
  const cls = data.classes.find((c) => c.id === shop.classId);
  const members = (shop.members || []).map((id) => data.users.find((u) => u.id === id)?.name).filter(Boolean);
  return (
    <div className="teacher-shops tsd cr-shopdetail page-enter">
      <div className="page-head cr-tsd-top">
        <Button variant="text" icon="back" onClick={onBack}>
          ร้านทั้งหมด
        </Button>
      </div>

      <header className="cr-tsd-head">
        <ShopLogo shop={shop} />
        <div className="cr-tsd-t">
          <h1 className="truncate">{shop.name}</h1>
          <small className="truncate">{[cls?.name, members.join(", ")].filter(Boolean).join(" · ")}</small>
        </div>
      </header>

      <CoachingTimeline shop={shop} />

      <h2 className="section-h tsd-h">สรุปผล</h2>
      <div className="stack insights-tab">
        <ShopLoopView shop={shop} readOnly />
      </div>

      {logs.length > 0 && (
        <section className="card tsd-log">
          <h2 className="section-h">ทีมปรับอะไรไปบ้าง</h2>
          <ul>
            {logs.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{data.products.find((p) => p.id === l.productId)?.name || "สินค้า"}</strong> · {l.type}{" "}
                  <b className="tabular">
                    {l.before} → {l.after}
                  </b>
                  {l.reason && <p>{l.reason}</p>}
                </div>
                <small>
                  {data.users.find((u) => u.id === l.actor)?.name || ""} · {Pt(l.date)}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="tsd-verify">
        <summary>ข้อมูลเจ้าของร้าน</summary>
        <ShopVerifyInfo shop={shop} />
      </details>
    </div>
  );
}

/** Coaching Timeline: ครูโพสต์คำแนะนำได้เรื่อย ๆ แก้/ลบของตัวเองได้ · เห็นว่าทีมร้านรับทราบแล้วหรือยัง */
function CoachingTimeline({ shop }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const list = commentsOf(data, shop.id);
  const [text, setText] = useState("");
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState("");
  const allowed = canCoach(data, user, shop);
  const post = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    dispatch({ type: "FEEDBACK", item: { id: St("f"), shopId: shop.id, teacherId: user.id, text: text.trim(), date: ct() } });
    setText("");
    toast("ส่งคอมเมนต์ถึงทีมร้านแล้ว");
  };
  const saveEdit = (f) => {
    if (!editText.trim()) return;
    dispatch({ type: "FEEDBACK", item: { id: f.id, shopId: shop.id, teacherId: user.id, text: editText.trim() } });
    setEditId(null);
    toast("แก้คอมเมนต์แล้ว");
  };
  const remove = (f) =>
    setModal({
      type: "confirm",
      title: "ลบคอมเมนต์นี้?",
      body: "ทีมร้านจะไม่เห็นคอมเมนต์นี้อีก",
      confirmLabel: "ลบคอมเมนต์",
      action: () => {
        dispatch({ type: "FEEDBACK_DELETE", id: f.id, by: user.id });
        toast("ลบคอมเมนต์แล้ว");
      },
    });
  return (
    <section className="card coach" aria-label="คอมเมนต์ถึงทีมร้าน">
      <h2 className="section-h">คอมเมนต์ถึงทีมร้าน</h2>
      {allowed ? (
        <form className="coach-form" onSubmit={post}>
          <textarea rows="3" value={text} onChange={(e) => setText(e.target.value)} placeholder="ดูสรุปผลด้านล่างแล้วเขียนคำแนะนำให้ทีมร้าน" aria-label="เขียนคอมเมนต์" />
          <div className="coach-form-f">
            <small>ตัวเลขร้าน ณ วันนี้จะแนบไปกับคอมเมนต์</small>
            <Button variant="black small" disabled={!text.trim()}>
              ส่งคอมเมนต์
            </Button>
          </div>
        </form>
      ) : (
        <p className="hint">คอมเมนต์ได้เฉพาะครูประจำห้องของร้านนี้</p>
      )}
      {list.length === 0 && <p className="hint">ยังไม่มีคอมเมนต์</p>}
      <ol className="coach-list">
        {list.map((f) => {
          const mine = f.teacherId === user.id;
          return (
            <li className="coach-item" key={f.id}>
              <div className="coach-meta">
                <strong>{data.users.find((u) => u.id === f.teacherId)?.name || "ครู"}</strong>
                <small>
                  {Pt(f.date)}
                  {f.editedAt ? " · แก้แล้ว" : ""}
                </small>
                <StatusChip color={f.readAt ? "green" : "gray"}>{f.readAt ? "นักเรียนอ่านแล้ว" : "ยังไม่อ่าน"}</StatusChip>
              </div>
              {editId === f.id ? (
                <div className="coach-edit">
                  <textarea rows="3" value={editText} onChange={(e) => setEditText(e.target.value)} aria-label="แก้คอมเมนต์" />
                  <div className="coach-acts">
                    <Button variant="link small" onClick={() => setEditId(null)}>
                      ยกเลิก
                    </Button>
                    <Button variant="black small" disabled={!editText.trim()} onClick={() => saveEdit(f)}>
                      บันทึก
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="pre-wrap">{f.text}</p>
              )}
              {f.snapshot && <small className="coach-snap tabular">{snapshotText(f.snapshot)}</small>}
              {(mine || user.role === "admin") && editId !== f.id && (
                <div className="coach-acts">
                  {mine && (
                    <Button variant="link small" icon="edit" onClick={() => (setEditId(f.id), setEditText(f.text))}>
                      แก้ไข
                    </Button>
                  )}
                  <Button variant="link small" icon="trash" onClick={() => remove(f)}>
                    ลบ
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
