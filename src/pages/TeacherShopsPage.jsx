// pages/TeacherShopsPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ShopReports } from "../components/ShopReports.jsx";
import { useEffect, useState } from "react";
import { ShopLogo } from "../components/Avatar.jsx";
import { ShopCard } from "../components/ShopCard.jsx";
import { ShopApprovals, ShopReviewCard } from "../components/ShopApprovals.jsx";
import { APPROVAL_LABEL, approvalOf } from "../lib/shop-verify.js";
import { ShopInsights } from "../components/ShopInsights.jsx";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { ACTIVE_ORDER_STATUSES } from "../config/constants.js";
import { Q } from "../state/context.js";
import { na } from "../state/selectors.js";
import { Nt, Pt } from "../utils/format.js";

/** หน้า "ร้านนักเรียน" ของครู — เดิมชื่อ t1 */
// v73: ใช้ในบล็อก "ร้านค้า" ของหน้าห้องเรียนด้วย (onlyClassIds = ห้องที่เลือก, embedded = ไม่มีหัวหน้า)
export function TeacherShopsPage({ onlyClassIds = null, embedded = false, hideApprovals = false } = {}) {
  const { data, user, account, setModal } = Q();
  const [selectedId, setSelectedId] = useState(null);
  const classIds = onlyClassIds || data.classes.filter((c) => account?.role === "admin" || c.teacherId === user.id).map((c) => c.id);
  const shops = data.shops.filter((s) => classIds.includes(s.classId));
  const selected = shops.find((s) => s.id === selectedId);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [selectedId]);

  if (selected) {
    const shopExperiments = (data.experiments || []).filter((e) => e.shopId === selected.id);
    const productOrders = (productId) => {
      let ordered = 0;
      let revenue = 0;
      for (const o of data.orders || []) {
        if (o.shopId !== selected.id || o.status === "cancelled") continue;
        for (const it of o.items || []) {
          if (it.productId !== productId) continue;
          ordered += Number(it.qty || 0);
          revenue += Number(it.qty || 0) * Number(it.price || 0);
        }
      }
      return { ordered, revenue: Math.round(revenue * 100) / 100 };
    };

    return (
      <div className="teacher-shops page-enter">
        <div className="page-head">
          <Button variant="text" icon="back" onClick={() => setSelectedId(null)}>
            ทั้งหมด
          </Button>
          <div className="actions">
            <Button variant="black" icon="chat" onClick={() => setModal({ type: "feedback", shopId: selected.id })}>
              ให้คะแนน
            </Button>
          </div>
        </div>
        <ShopCard shop={selected} />
        {/* ข้อมูลยืนยันตัวตน + บัญชีรับเงิน (ไว้ตามตัวเมื่อมีปัญหา) */}
        <ShopReviewCard shop={selected} />

        {/* มุมมองครู: ประวัติการทดลองปรับแผน (Learning Loop) */}
        <section className="card ll-card">
          <div className="ll-section-head">
            <div>
              <h3>ประวัติการทดลองปรับแผน (Learning Loop)</h3>
              <p className="muted">ดูว่าทีมนี้ลองปรับปรุงกี่ครั้ง พร้อมผลเทียบก่อน-หลัง</p>
            </div>
            <StatusChip color={shopExperiments.length > 0 ? "green" : "gray"}>
              ลองปรับ {shopExperiments.length} ครั้ง
            </StatusChip>
          </div>
          {shopExperiments.length > 0 ? (
            <div className="ll-exp-list">
              {shopExperiments.map((exp) => {
                const nowStats = productOrders(exp.productId);
                const deltaOrdered = nowStats.ordered - Number(exp.baseline?.orderedQty || 0);
                const deltaRev = Math.round((nowStats.revenue - Number(exp.baseline?.revenue || 0)) * 100) / 100;
                const improved = deltaOrdered > 0 || deltaRev > 0;
                const changeText = (exp.changes || []).map((c) => `${c.label} ${c.before} → ${c.after}`).join(" • ");
                return (
                  <div className="ll-exp-item" key={exp.id}>
                    <div className="ll-exp-top">
                      <strong className="tabular">{exp.productName} • {changeText}</strong>
                      <span className={"ll-exp-badge tabular " + (improved ? "is-good" : "is-wait")}>
                        {improved ? `+${Nt(deltaOrdered)} ชิ้น (+฿${Nt(deltaRev)})` : "กำลังเก็บผล"}
                      </span>
                    </div>
                    <div className="ll-exp-compare tabular">
                      <span>ก่อนปรับ: สั่ง {Nt(exp.baseline?.orderedQty || 0)} ชิ้น (฿{Nt(exp.baseline?.revenue || 0)})</span>
                      <span>→</span>
                      <span>ตอนนี้: สั่ง {Nt(nowStats.ordered)} ชิ้น (฿{Nt(nowStats.revenue)})</span>
                    </div>
                    <small className="muted">{Pt(exp.createdAt)}</small>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ll-exp-empty">
              <p className="muted">ร้านนี้ยังไม่มีประวัติการลองปรับราคา/สต็อก</p>
            </div>
          )}
        </section>

        <ShopInsights shop={selected} />
      </div>
    );
  }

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
                  <Button variant="outline small" onClick={() => setModal({ type: "feedback", shopId: s.id })}>
                    ให้คะแนน
                  </Button>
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
