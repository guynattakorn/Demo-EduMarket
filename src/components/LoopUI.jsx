// components/LoopUI.jsx
// v100: ชิ้นส่วนหน้าตาของ Learning Loop แบบใหม่ (แถวเมนู · หัวกลุ่ม · กราฟแท่ง · แถบเงินเข้า/ออก)
import { Icon } from "./ui.jsx";
import { fmtNum } from "../lib/learning-loop.js";

/** สีประจำหัวข้อ (ไอคอนพื้นอ่อน) */
export const TINT = { money: "lp-t-teal", bag: "lp-t-blue", chart: "lp-t-blue", chat: "lp-t-violet", flag: "lp-t-amber", people: "lp-t-violet", ai: "lp-t-lime", trend: "lp-t-teal", clock: "lp-t-amber", search: "lp-t-red" };

export const baht = (n) => `${fmtNum(Math.round(Number(n) * 100) / 100)} บาท`;
export const signedBaht = (n) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${fmtNum(Math.abs(Math.round(Number(n) * 100) / 100))} บาท`;

export function LoopIcon({ icon, tint, size = 20 }) {
  return (
    <span className={"lp-ico " + (tint || TINT[icon] || "lp-t-blue")} aria-hidden="true">
      <Icon name={icon === "money" ? "coin" : icon === "people" ? "users" : icon === "ai" ? "sparkle" : icon} size={size} />
    </span>
  );
}

/** แถวเมนูที่กดเข้าไปดูต่อ (ชื่อ + สรุปสั้นใต้ชื่อ) */
export function LoopRow({ icon, tint, title, sub, badge, onClick }) {
  return (
    <button type="button" className="lp-row" onClick={onClick}>
      <LoopIcon icon={icon} tint={tint} />
      <span className="lp-row-t">
        <strong>
          {title}
          {badge ? <b className="lp-badge tabular">{badge}</b> : null}
        </strong>
        {sub && <small className="truncate">{sub}</small>}
      </span>
      <Icon name="chevronRight" size={20} />
    </button>
  );
}

/** หัวของแต่ละเรื่องในหน้ากลุ่ม */
export function LoopHead({ icon, tint, title, sub }) {
  return (
    <header className="lp-head">
      <LoopIcon icon={icon} tint={tint} size={19} />
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </header>
  );
}

/** กราฟแท่งแนวตั้ง มีตัวเลขบนแท่ง */
export function VBars({ data, fmt = (v) => fmtNum(v), label }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="lp-vchart" role="img" aria-label={`${label || "กราฟ"}: ${data.map((d) => `${d.label} ${fmt(d.value)}`).join(", ")}`}>
      <div className="lp-vbars">
        {data.map((d, i) => (
          <div className={"lp-vcol" + (d.value ? "" : " is-zero")} key={i}>
            <span className="tabular">{fmt(d.value)}</span>
            <i style={{ height: d.value ? `${Math.max(4, Math.round((d.value / max) * 82))}%` : 0 }} />
          </div>
        ))}
      </div>
      <div className="lp-vlabels" aria-hidden="true">
        {data.map((d, i) => (
          <small key={i}>{d.label}</small>
        ))}
      </div>
    </div>
  );
}

/** เงินเข้า − เงินออก = ผล */
export function MoneyBars({ income, cost }) {
  const net = Math.round((income - cost) * 100) / 100;
  const max = Math.max(1, income, cost);
  const w = (v) => `${Math.min(100, Math.max(v > 0 ? 3 : 0, Math.round((Math.abs(v) / max) * 100)))}%`;
  const loss = net < 0;
  return (
    <div className="lp-money">
      <div className="lp-mrow">
        <span className="lp-msign" />
        <div className="lp-mbody">
          <p>
            <b>เงินเข้า</b> <small>รายรับจากที่ขายได้</small>
            <strong className="tabular">{baht(income)}</strong>
          </p>
          <span className="lp-track">
            <i className="is-in" style={{ width: w(income) }} />
          </span>
        </div>
      </div>
      <div className="lp-mrow">
        <span className="lp-msign">−</span>
        <div className="lp-mbody">
          <p>
            <b>เงินออก</b> <small>ต้นทุนรวม</small>
            <strong className="tabular">{baht(cost)}</strong>
          </p>
          <span className="lp-track">
            <i className="is-out" style={{ width: w(cost) }} />
          </span>
        </div>
      </div>
      <div className="lp-mrow is-total">
        <span className="lp-msign">=</span>
        <div className="lp-mbody">
          <p>
            <b>{loss ? "ขาดทุน" : net > 0 ? "กำไร" : "เท่าทุน"}</b> <small>{loss ? "เงินออกมากกว่าเงินเข้า" : net > 0 ? "เงินเข้ามากกว่าเงินออก" : "เงินเข้าเท่ากับเงินออก"}</small>
            <strong className={"tabular " + (loss ? "is-neg" : net > 0 ? "is-pos" : "")}>{signedBaht(net)}</strong>
          </p>
          <span className="lp-track">
            <i className={loss ? "is-loss" : "is-gain"} style={{ width: w(net) }} />
          </span>
        </div>
      </div>
    </div>
  );
}

/** หมายเหตุสั้น ๆ ไอคอน i */
export function LoopNote({ children }) {
  return (
    <p className="lp-note">
      <Icon name="info" size={14} />
      <span>{children}</span>
    </p>
  );
}
