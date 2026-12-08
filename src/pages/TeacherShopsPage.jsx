// pages/TeacherShopsPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ShopReports } from "../components/ShopReports.jsx";
import { useEffect, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ShopCard } from "../components/ShopCard.jsx";
import { ShopApprovals, ShopReviewCard } from "../components/ShopApprovals.jsx";
import { APPROVAL_LABEL, approvalOf } from "../lib/shop-verify.js";
import { ShopLoopView } from "../components/ShopLoopView.jsx";
import { gradeOf } from "../lib/grades.js";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES } from "../config/constants.js";
import { Q } from "../state/context.js";
import { na } from "../state/selectors.js";
import { Nt, Pt } from "../utils/format.js";

/** หน้า "ร้านนักเรียน" ของครู — เดิมชื่อ t1 */
// v73: ใช้ในบล็อก "ร้านค้า" ของหน้าห้องเรียนด้วย (onlyClassIds = ห้องที่เลือก, embedded = ไม่มีหัวหน้า)
// v80: selectedId/onSelect = ให้หน้าห้องเรียนคุมว่าเปิดร้านไหนอยู่ (ปุ่มย้อนกลับของบล็อกจะพากลับมาที่รายการร้าน ไม่มีปุ่มย้อนซ้อนสองชั้น)
export function TeacherShopsPage({ onlyClassIds = null, embedded = false, hideApprovals = false, selectedId: controlledId, onSelect } = {}) {
  const { data, user, account, setModal } = Q();
  const [localId, setLocalId] = useState(null);
  const controlled = typeof onSelect === "function";
  const selectedId = controlled ? controlledId : localId;
  const setSelectedId = controlled ? onSelect : setLocalId;
  const classIds = onlyClassIds || data.classes.filter((c) => account?.role === "admin" || c.teacherId === user.id).map((c) => c.id);
  const shops = data.shops.filter((s) => classIds.includes(s.classId));
  const selected = shops.find((s) => s.id === selectedId);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [selectedId]);

  if (selected) return <ShopDetail shop={selected} onBack={controlled ? null : () => setSelectedId(null)} />;

  return (
    <div className={"teacher-shops" + (embedded ? "" : " page-enter")}>
      {!embedded && (
        <div className="page-head">
          <h1>ร้านนักเรียน</h1>
        </div>
      )}
      <ShopReports shops={shops} />
      {!hideApprovals && <ShopApprovals shops={shops} />}
      {shops.length ? (
        <div className="tshop-grid">
          {shops.map((s) => {
            const stats = na(data, s.id);
            const pending = data.orders.filter((o) => o.shopId === s.id && ACTIVE_ORDER_STATUSES.includes(o.status)).length;
            const expCount = (data.experiments || []).filter((e) => e.shopId === s.id).length;
            return (
              <article className="tshop-card" key={s.id}>
                <header className="tshop-head">
                  <ShopLogo shop={s} size="small" />
                  <div className="truncate">
                    <h2 className="truncate">{s.name}</h2>
                    <small className="truncate">
                      {s.members
                        .map((id) => data.users.find((u) => u.id === id)?.name)
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  {approvalOf(s) === "approved" ? (
                    <StatusChip color={s.members.length > 1 ? "violet" : "gray"}>{s.members.length > 1 ? "ร้านกลุ่ม" : "ร้านเดี่ยว"}</StatusChip>
                  ) : (
                    <StatusChip color={approvalOf(s) === "pending" ? "yellow" : "red"}>{APPROVAL_LABEL[approvalOf(s)]}</StatusChip>
                  )}
                </header>
                <div className="tshop-stats">
                  <div>
                    <small>ยอดขาย</small>
                    <strong className="tabular">{Nt(stats.revenue)} บาท</strong>
                  </div>
                  <div>
                    <small>กำไร</small>
                    <strong className={"tabular" + (stats.profit < 0 ? " error" : "")}>{Nt(stats.profit)} บาท</strong>
                  </div>
                  <div>
                    <small>รีวิว</small>
                    <strong className="tabular">★ {stats.rating.toFixed(1)}</strong>
                  </div>
                </div>
                <small className="muted tshop-meta">
                  <Icon name="pin" size={14} /> {s.boothLocation || "ยังไม่ระบุจุดนัดรับ"} · รอส่งมอบ {pending} · ลองปรับ {expCount} ครั้ง
                </small>
                <div className="tshop-actions">
                  <Button variant="black small" onClick={() => setSelectedId(s.id)}>
                    ดูข้อมูล
                  </Button>
                  <GradeButton shop={s} small />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="store" hint="เมื่อนักเรียนในห้องเปิดร้านค้า ร้านทั้งหมดจะแสดงที่นี่เพื่อให้ครูติดตามและให้คะแนน">
          ยังไม่มีร้านค้าในห้องเรียน
        </EmptyState>
      )}
    </div>
  );
}

/** ปุ่มให้คะแนน: ให้แล้ว = โชว์คะแนนที่ให้ไป กดเพื่อแก้ */
function GradeButton({ shop, small = false }) {
  const { data, user, setModal } = Q();
  const g = gradeOf(data, shop.id, user.id);
  const size = small ? " small" : "";
  return g ? (
    <Button variant={"outline grade-done" + size} icon="check" onClick={() => setModal({ type: "feedback", shopId: shop.id, edit: true })}>
      ให้คะแนนแล้ว {g.score}/100
    </Button>
  ) : (
    <Button variant={"outline" + size} onClick={() => setModal({ type: "feedback", shopId: shop.id })}>
      ให้คะแนน
    </Button>
  );
}

/** v80: หน้าดูร้านของครู = หัวร้าน + ตัวเลขหลัก + คะแนนที่ครูให้ + Learning Loop แบบเดียวกับที่นักเรียนเห็น (ดูอย่างเดียว) */
function ShopDetail({ shop, onBack }) {
  const { data, user, setModal } = Q();
  const stats = na(data, shop.id);
  const g = gradeOf(data, shop.id, user.id);
  const logs = (data.logs || []).filter((l) => l.shopId === shop.id);
  return (
    <div className="teacher-shops tsd page-enter">
      {onBack && (
        <div className="page-head">
          <Button variant="text" icon="back" onClick={onBack}>
            ทั้งหมด
          </Button>
        </div>
      )}

      <ShopCard shop={shop} />

      <div className="tshop-stats tsd-stats">
        <div>
          <small>ยอดขาย</small>
          <strong className="tabular">{Nt(stats.revenue)} บาท</strong>
        </div>
        <div>
          <small>กำไร</small>
          <strong className={"tabular" + (stats.profit < 0 ? " error" : "")}>{Nt(stats.profit)} บาท</strong>
        </div>
        <div>
          <small>ส่งมอบแล้ว</small>
          <strong className="tabular">{Nt(stats.orders)} ออเดอร์</strong>
        </div>
        <div>
          <small>รีวิว</small>
          <strong className="tabular">{stats.reviewCount ? `★ ${stats.rating.toFixed(1)}` : "ยังไม่มี"}</strong>
        </div>
      </div>

      {/* คะแนนที่ครูให้ร้านนี้ */}
      <section className={"tsd-grade" + (g ? " is-done" : "")}>
        {g ? (
          <>
            <div className="tsd-grade-score tabular">
              <strong>{g.score}</strong>
              <small>/100</small>
            </div>
            <div className="tsd-grade-body">
              <span className="tsd-grade-tag">
                <Icon name="check" size={14} /> ให้คะแนนแล้ว · {Pt(g.date)}
              </span>
              <p>{g.text}</p>
            </div>
            <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "feedback", shopId: shop.id, edit: true })}>
              แก้คะแนน
            </Button>
          </>
        ) : (
          <>
            <div className="tsd-grade-body">
              <span className="tsd-grade-tag">ยังไม่ได้ให้คะแนน</span>
              <p>ดูผล Learning Loop ด้านล่างแล้วให้คะแนนพร้อมความเห็นถึงทีมร้าน</p>
            </div>
            <Button variant="black small" onClick={() => setModal({ type: "feedback", shopId: shop.id })}>
              ให้คะแนน
            </Button>
          </>
        )}
      </section>

      <h2 className="section-h tsd-h">Learning Loop</h2>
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
        <summary>ข้อมูลยืนยันตัวตนและบัญชีรับเงิน</summary>
        <ShopReviewCard shop={shop} />
      </details>
    </div>
  );
}
