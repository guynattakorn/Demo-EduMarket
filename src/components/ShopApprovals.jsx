// components/ShopApprovals.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v52: ครูประจำห้อง / แอดมิน ตรวจข้อมูลยืนยันตัวตนของร้าน แล้วกดอนุมัติ หรือขอให้แก้
import { useState } from "react";
import { APPROVAL_LABEL, PAY_OWNER, approvalOf, canReviewShop } from "../lib/shop-verify.js";
import { isDemoPromptpay } from "../lib/promptpay.js";
import { Q } from "../state/context.js";
import { Pt, fmtTime } from "../utils/format.js";
import { ShopLogo } from "./Avatar.jsx";
import { Button, StatusChip } from "./ui.jsx";

const CHIP = { none: "gray", pending: "yellow", approved: "green", rejected: "red" };

const fmtPromptpay = (id) => {
  const d = String(id || "");
  if (isDemoPromptpay(d)) return "000-000-0000 (เบอร์ตัวอย่าง)";
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
};

/** ข้อมูลยืนยันตัวตนของร้าน (ครู/แอดมินเห็นเต็ม เพื่อตามตัวได้ถ้ามีปัญหา) */
export function ShopVerifyInfo({ shop }) {
  const { data } = Q();
  const v = shop.verify;
  if (!v) return <p className="sa-empty">ร้านนี้ยังไม่ได้ใส่บัญชีรับเงิน (ลูกค้ายังซื้อไม่ได้)</p>;
  const name = (id) => data.users.find((u) => u.id === id)?.name || "-";
  // v81: เก็บแค่เลขบัญชี + รูป QR (ข้อมูลเก่ามีชื่อ/ชั้นก็ยังแสดง)
  const rows = [
    v.realName ? ["ชื่อ-นามสกุลจริง", v.realName] : null,
    v.room ? ["ชั้น / ห้อง", v.room + (v.studentNo ? ` · เลขที่ ${v.studentNo}` : "")] : null,
    ["บัญชีที่ส่งข้อมูล", name(v.submittedBy)],
    ["เจ้าของร้านในแอป", shop.members.map(name).join(", ")],
    // v112: บัญชีรับเงิน = รูป + ข้อความใต้รูป (ร้านเก่ายังมีเลข/ชื่อบัญชี)
    v.payNote ? ["ข้อความบัญชี", v.payNote] : null,
    v.promptpay ? ["เลขบัญชี (เดิม)", fmtPromptpay(v.promptpay)] : null,
    v.payName ? ["ชื่อบัญชี", v.payName] : null,
    ["ส่งข้อมูลเมื่อ", `${Pt(v.submittedAt)} ${fmtTime(v.submittedAt)}`],
  ].filter(Boolean);
  if (v.reviewedBy) rows.push([approvalOf(shop) === "approved" ? "อนุมัติโดย" : "ตรวจโดย", `${name(v.reviewedBy)} · ${Pt(v.reviewedAt)}`]);
  return (
    <dl className="sa-info">
      {rows.map(([k, val]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{val}</dd>
        </div>
      ))}
      {v.qrImage && (
        <div>
          <dt>รูป QR</dt>
          <dd>
            <img className="sv-qr-view" src={v.qrImage} alt="QR พร้อมเพย์ของร้าน" />
          </dd>
        </div>
      )}
      {approvalOf(shop) === "rejected" && v.reason && (
        <div className="sa-reason">
          <dt>ที่ขอให้แก้</dt>
          <dd>{v.reason}</dd>
        </div>
      )}
    </dl>
  );
}

/** การ์ดตรวจร้าน 1 ร้าน */
export function ShopReviewCard({ shop }) {
  const { data, user, dispatch, toast } = Q();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const state = approvalOf(shop);
  const can = canReviewShop(data, user, shop) && shop.verify;
  const cls = data.classes.find((c) => c.id === shop.classId);
  const review = (approve) => {
    dispatch({ type: "SHOP_REVIEW", shopId: shop.id, user: user.id, approve, reason });
    toast(approve ? `อนุมัติร้าน ${shop.name} แล้ว` : "ส่งเรื่องให้แก้ข้อมูลแล้ว");
    setAsking(false);
    setReason("");
  };
  return (
    <article className={"sa-card is-" + state}>
      <header className="sa-head">
        <ShopLogo shop={shop} size="small" />
        <div className="truncate">
          <strong className="truncate">{shop.name}</strong>
          <small>{cls ? cls.name : "ไม่มีห้องเรียน"}</small>
        </div>
      </header>
      <ShopVerifyInfo shop={shop} />
      {can && state !== "approved" && !asking && (
        <div className="sa-actions">
          <Button variant="black small" onClick={() => review(true)}>
            อนุมัติ เปิดร้านได้
          </Button>
          {state !== "rejected" && (
            <Button variant="outline small" onClick={() => setAsking(true)}>
              ขอให้แก้ข้อมูล
            </Button>
          )}
        </div>
      )}
      {asking && (
        <div className="sa-ask">
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="บอกนักเรียนว่าต้องแก้อะไร เช่น ชื่อบัญชีไม่ตรงกับชื่อจริง" aria-label="สิ่งที่ต้องแก้" />
          <div className="sa-actions">
            <Button variant="black small" disabled={!reason.trim()} onClick={() => review(false)}>
              ส่งให้นักเรียนแก้
            </Button>
            <Button variant="text small" onClick={() => setAsking(false)}>
              ยกเลิก
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

/** รายการร้านที่รออนุมัติ (บนสุดของหน้าร้านนักเรียน / แท็บอนุมัติร้านของแอดมิน) */
export function ShopApprovals({ shops, showAll = false }) {
  const waiting = shops.filter((s) => approvalOf(s) === "pending");
  const others = showAll ? shops.filter((s) => approvalOf(s) !== "pending") : [];
  if (!waiting.length && !showAll) return null;
  return (
    <section className="sa" aria-label="ร้านรออนุมัติ">
      <h2 className="sa-title">
        ร้านรออนุมัติ <span>{waiting.length}</span>
      </h2>
      {!waiting.length && <p className="sa-empty">ไม่มีร้านรออนุมัติ</p>}
      <div className="sa-list">
        {waiting.map((s) => (
          <ShopReviewCard shop={s} key={s.id} />
        ))}
      </div>
      {others.length > 0 && (
        <>
          <h2 className="sa-title">ร้านทั้งหมด</h2>
          <div className="sa-list">
            {others.map((s) => (
              <ShopReviewCard shop={s} key={s.id} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
