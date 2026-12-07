// components/Art.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ภาพประกอบเล็ก ๆ ชุดเดียวกับหน้าภารกิจปั้นร้าน (setup/art.js) ใช้ในหน้าภาพรวมและ Learning Loop
import ART from "../../setup/art.js";

/** กรอบภาพประกอบพื้นสีอ่อน: tint = t-lime | t-sky | t-vio | t-tan | t-amb | t-red, size = "" | "sm" | "xs" | "lg" */
export function Art({ name, tint = "t-lime", size = "" }) {
  return <span className={`em-art ${tint} ${size}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[name] || "" }} />;
}

/** การ์ดตัวเลขสรุป: ภาพประกอบแผ่นสีอ่อน + ชื่อ + ค่า (ใช้ในร้านของฉัน ห้องเรียน และหน้าแอดมิน) */
export function Kpi({ art, tint, label, value, note }) {
  return (
    <div className="kpi has-art">
      <Art name={art} tint={tint} size="sm" />
      <div className="kpi-text">
        <span>{label}</span>
        <strong className="tabular">{value}</strong>
        {note && <small>{note}</small>}
      </div>
    </div>
  );
}
