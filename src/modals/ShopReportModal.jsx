// modals/ShopReportModal.jsx
// v65: รายงานร้านที่ไม่ดี (เปิดจาก ⋯ มุมขวาบนของหน้าร้าน) ส่งถึงครูประจำห้องของร้านและแอดมิน
import { useState } from "react";
import { Button } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { St } from "../utils/format.js";

export const REPORT_REASONS = ["ของไม่ตรงกับโพสต์", "ไม่มาตามนัด / ไม่ส่งของ", "จ่ายเงินแล้วไม่ได้ของ", "พูดจาไม่สุภาพ", "ขายของที่ไม่เหมาะสม", "อื่นๆ"];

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
        <p className="rp-done">คุณรายงานร้านนี้แล้ว ครูและแอดมินกำลังตรวจสอบ</p>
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
    toast("ส่งรายงานถึงครูและแอดมินแล้ว");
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
      <p className="rp-note">ครูประจำห้องของร้านและแอดมินจะเห็นรายงานนี้ ร้านไม่เห็นว่าใครรายงาน</p>
      <Button variant="black full" disabled={!ok}>
        ส่งรายงาน
      </Button>
    </form>
  );
}
