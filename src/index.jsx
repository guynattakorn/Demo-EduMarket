// index.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";

/* v146: รูปที่โหลดไม่ขึ้น (ลิงก์เสีย/ไฟล์ถูกลบ) ทั่วทั้งแอป → รูปสำรองโทนอ่อน แทนไอคอนรูปแตกหรือกรอบขาว
   รูปสินค้าใช้ตัวสำรองของ ProductImage เอง (ตัวอักษรย่อ + ไอคอนหมวด) ส่วนนี้กันรูปอื่น ๆ เช่น สลิป โลโก้ ปก */
const BROKEN_IMG =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#eef2ea"/><g fill="none" stroke="#9aa79a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="26" y="30" width="44" height="36" rx="6"/><circle cx="39" cy="42" r="4"/><path d="m28 62 13-12 9 8 7-6 11 10"/></g></svg>',
  );
document.addEventListener(
  "error",
  (ev) => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.broken || img.closest(".product-art")) return;
    img.dataset.broken = "1";
    img.classList.add("img-broken");
    img.removeAttribute("srcset");
    img.src = BROKEN_IMG;
  },
  true,
);

const appRoot = createRoot(document.getElementById("root"));

appRoot.render(<App />);

export { appRoot };
