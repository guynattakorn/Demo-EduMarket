// modals/StoreModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าร้านที่คนอื่นกดเข้ามาดู: หน้าตาเดียวกับ "ร้านของฉัน" (โปรไฟล์แบบเฟซบุ๊ก) แต่ไม่มีปุ่มแก้ไข มีปุ่มติดตาม
import { useEffect, useState } from "react";
import { ShopProfile } from "../components/ShopProfile.jsx";
import { EmptyState, Icon } from "../components/ui.jsx";
import { Q } from "../state/context.js";

export function StoreModal({ id, back = null }) {
  const { data, user, setModal } = Q();
  const shop = data.shops.find((s) => s.id === id);
  // v65: ⋯ มุมขวาบน → รายงานร้าน (ไม่แสดงกับร้านของตัวเอง)
  const [menu, setMenu] = useState(false);
  const canReport = shop && user && !shop.members.includes(user.id);
  const report = () => {
    setMenu(false);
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
          <div className="sp-menu">
            <button type="button" className="pp-top-btn" aria-label="ตัวเลือกเพิ่มเติม" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
              <Icon name="more" size={24} />
            </button>
            {menu && (
              <>
                <button type="button" className="sp-menu-scrim" aria-label="ปิดเมนู" onClick={() => setMenu(false)} />
                <div className="sp-menu-list" role="menu">
                  <button type="button" role="menuitem" onClick={report}>
                    <Icon name="flag" size={18} /> รายงานร้านค้า
                  </button>
                </div>
              </>
            )}
          </div>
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
