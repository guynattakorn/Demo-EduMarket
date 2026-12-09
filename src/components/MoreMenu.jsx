// components/MoreMenu.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v102: ปุ่มเมนู 3 จุด (⋯) ขนาด 32×32 ใช้รวมคำสั่ง แก้ไข / ลบ ไว้มุมขวาของแถวหรือการ์ด แทนปุ่มใหญ่หลายปุ่ม
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui.jsx";

/** items: [{ label, icon, onClick, danger }] */
export function MoreMenu({ items, label = "ตัวเลือกเพิ่มเติม" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const shown = (items || []).filter(Boolean);
  if (!shown.length) return null;
  return (
    <span className="more-menu" ref={ref}>
      <button
        type="button"
        className="more-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <span className="more-pop" role="menu">
          {shown.map((it) => (
            <button
              type="button"
              role="menuitem"
              className={it.danger ? "is-danger" : ""}
              key={it.label}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                it.onClick();
              }}
            >
              {it.icon && <Icon name={it.icon} size={16} />}
              {it.label}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
