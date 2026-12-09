// modals/StoreModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าร้านที่คนอื่นกดเข้ามาดู: หน้าตาเดียวกับ "ร้านของฉัน" (โปรไฟล์แบบเฟซบุ๊ก) แต่ไม่มีปุ่มแก้ไข มีปุ่มติดตาม
import { useEffect } from "react";
import { ShopProfile } from "../components/ShopProfile.jsx";
import { EmptyState, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";

export function StoreModal({ id, back = null }) {
  const { data, user, setModal } = Q();
  const shop = data.shops.find((s) => s.id === id);
  // v91: ปุ่ม "รายงานร้าน" มุมขวาบน (ไม่แสดงกับร้านของตัวเอง) รายงานไปที่แชทของครูประจำห้อง
  const canReport = shop && user && !shop.members.includes(user.id);
  const report = () => {
    setModal({ type: "shopReport", shopId: id, back: { type: "store", id, back } });
  };
  const close = () => setModal(back);
  useEffect(() => {
    const onKey = (ev) => ev.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <div className="pp sp-page" role="dialog" aria-modal="true" aria-label={shop?.name || "หน้าร้าน"}>
      <header className="pp-top">
        <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
          <Icon name="back" size={22} />
        </button>
        <strong className="sp-top-title truncate">{shop?.name}</strong>
        {canReport ? (
          <button type="button" className="sp-report-btn" onClick={report}>
            <Icon name="flag" size={16} /> รายงานร้าน
          </button>
        ) : (
          <span className="sp-top-gap" />
        )}
      </header>
      <div className="pp-scroll sp-scroll">
        {!shop ? (
          <EmptyState icon="store">ไม่พบร้านค้า</EmptyState>
        ) : (
          <>
            <ShopProfile shop={shop} />
          </>
        )}
      </div>
    </div>
  );
}
