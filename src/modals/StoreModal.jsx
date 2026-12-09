// modals/StoreModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าร้านที่คนอื่นกดเข้ามาดู: หน้าตาเดียวกับ "ร้านของฉัน" (โปรไฟล์แบบเฟซบุ๊ก) แต่ไม่มีปุ่มแก้ไข มีปุ่มติดตาม
import { useEffect } from "react";
import { ShopProfile } from "../components/ShopProfile.jsx";
import { Button, EmptyState, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { teacherOwnsShop } from "./ProductDetailModal.jsx";

export function StoreModal({ id, back = null }) {
  const { data, user, role, account, setModal, setTab, setClassFocus } = Q();
  const shop = data.shops.find((s) => s.id === id);
  // v91: ปุ่ม "รายงานร้าน" มุมขวาบน (ไม่แสดงกับร้านของตัวเอง)
  // v111: ซ่อนจากครูและแอดมิน (รายงานวิ่งเข้าแอดมิน)
  const canReport = shop && user && role === "student" && account?.role !== "admin" && !shop.members.includes(user.id);
  // v111: ครูที่สอนห้องของร้านนี้ ลัดไปหน้าสรุปผลของร้าน
  const teachesShop = role === "teacher" && teacherOwnsShop(data, user, shop);
  const openShopResult = () => {
    setClassFocus({ shopId: shop.id });
    setTab("analytics");
    setModal(null);
  };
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
            {teachesShop && (
              <div className="pp-teacher-go">
                <Button variant="outline full" icon="chart" onClick={openShopResult}>
                  ดูสรุปผลและคอมเมนต์ร้านนี้
                </Button>
              </div>
            )}
            <ShopProfile shop={shop} />
          </>
        )}
      </div>
    </div>
  );
}
