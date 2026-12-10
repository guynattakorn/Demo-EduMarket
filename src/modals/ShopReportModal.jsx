// modals/ShopReportModal.jsx
// v65: รายงานร้านที่ไม่ดี (เปิดจาก ⋯ มุมขวาบนของหน้าร้าน) ส่งถึงครูประจำห้องของร้านและแอดมิน
import { useState } from "react";
import { Button, Icon } from "../components/ui.jsx";
import { formatPhone, phoneOfUser } from "../lib/phone.js";
import { Q } from "../state/context.js";
import { St } from "../utils/format.js";

export const REPORT_REASONS = ["ของไม่ตรงกับโพสต์", "ไม่มาตามนัด / ไม่ส่งของ", "จ่ายเงินแล้วไม่ได้ของ", "พูดจาไม่สุภาพ", "ขายของที่ไม่เหมาะสม", "อื่นๆ"];

/** v145: ติดต่ออาจารย์ที่ดูแลโปรเจกต์ของร้าน (ครูประจำห้องของร้าน) ทางแชทหรือโทร */
function TeacherContact({ shop }) {
  const { data, user, openChat } = Q();
  const teacherId = data.classes.find((c) => c.id === shop.classId)?.teacherId;
  const teacher = data.users.find((u) => u.id === teacherId);
  if (!teacher || teacher.id === user.id) return null;
  const phone = phoneOfUser(data, teacher.id);
  return (
    <div className="rp-teacher">
      <div className="rp-teacher-txt">
        <small>อาจารย์ที่ดูแลโปรเจกต์</small>
        <strong className="truncate">{teacher.name}</strong>
      </div>
      <div className="rp-teacher-acts">
        <Button type="button" variant="outline small" icon="chat" onClick={() => openChat({ peerId: teacher.id })}>
          แชท
        </Button>
        {phone && (
          <a className="btn outline small rp-call" href={`tel:${phone}`} aria-label={`โทรหา ${teacher.name} ${formatPhone(phone)}`}>
            <Icon name="phone" size={16} /> โทร
          </a>
        )}
      </div>
    </div>
  );
}

export function ShopReportModal({ shopId, back = null }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const already = (data.shopReports || []).some((r) => r.shopId === shopId && r.by === user.id && r.status === "open");
  if (!shop) return null;
  if (already)
    return (
      <div className="rp">
        <p className="rp-done">คุณรายงานร้านนี้แล้ว ครูกำลังตรวจสอบ</p>
        <TeacherContact shop={shop} />
        <Button variant="outline full" onClick={() => setModal(back)}>
          กลับไปหน้าร้าน
        </Button>
      </div>
    );
  const needDetail = reason === "อื่นๆ";
  const ok = reason && (!needDetail || detail.trim());
  const submit = (e) => {
    e.preventDefault();
    if (!ok) return;
    dispatch({ type: "SHOP_REPORT", item: { id: St("report"), shopId, by: user.id, reason, detail: detail.trim() } });
    toast("ส่งรายงานถึงครูประจำห้องแล้ว");
    setModal(back);
  };
  return (
    <form className="rp" onSubmit={submit}>
      <p className="rp-lead">
        ร้าน <b>{shop.name}</b> มีปัญหาอะไร
      </p>
      <div className="rp-reasons" role="radiogroup" aria-label="เหตุผลที่รายงาน">
        {REPORT_REASONS.map((r) => (
          <button type="button" role="radio" aria-checked={reason === r} className={"rp-reason" + (reason === r ? " is-on" : "")} onClick={() => setReason(r)} key={r}>
            {r}
          </button>
        ))}
      </div>
      <label className="rp-detail">
        <span>เล่าเพิ่ม{needDetail ? "" : " (ไม่ใส่ก็ได้)"}</span>
        <textarea rows={3} maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="เกิดอะไรขึ้น วันไหน สินค้าอะไร" />
      </label>
      <p className="rp-note">รายงานจะส่งเข้าแชทของครูประจำห้องของร้าน ร้านไม่เห็นว่าใครรายงาน</p>
      <TeacherContact shop={shop} />
      <Button variant="black full" disabled={!ok}>
        ส่งรายงาน
      </Button>
    </form>
  );
}
