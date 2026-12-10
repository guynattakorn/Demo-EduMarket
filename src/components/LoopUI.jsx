// components/LoopUI.jsx
// v100: ชิ้นส่วนหน้าตาของ Learning Loop แบบใหม่ (แถวเมนู · หัวกลุ่ม · กราฟแท่ง · แถบเงินเข้า/ออก)
import { Icon } from "./ui.jsx";
import { fmtNum } from "../lib/learning-loop.js";

/** สีประจำหัวข้อ (ไอคอนพื้นอ่อน) */
export const TINT = { money: "lp-t-teal", bag: "lp-t-blue", chart: "lp-t-blue", chat: "lp-t-violet", flag: "lp-t-amber", users: "lp-t-violet", people: "lp-t-violet", ai: "lp-t-lime", trend: "lp-t-teal", clock: "lp-t-amber", search: "lp-t-red" };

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

/** กราฟแท่งแนวตั้ง · v127: แตะแท่งเพื่อเลือก (onPick) · ช่วงยาวซ่อนตัวเลขบนแท่งและป้ายวันห่างขึ้น */
export function VBars({ data, fmt = (v) => fmtNum(v), label, picked = null, onPick = null, values = true }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = data.length <= 12 ? 1 : Math.ceil(data.length / 6);
  const showLabel = (i) => every === 1 || i % every === 0 || i === data.length - 1;
  const dense = data.length > 12;
  return (
    <div className={"lp-vchart" + (dense ? " is-dense" : "") + (picked !== null ? " has-pick" : "")} role="img" aria-label={`${label || "กราฟ"}: ${data.map((d) => `${d.label} ${fmt(d.value)}`).join(", ")}`}>
      <div className="lp-vbars">
        {data.map((d, i) => {
          const bar = (
            <>
              {values && !dense && <span className="tabular">{fmt(d.value)}</span>}
              <i style={{ height: d.value ? `${Math.max(4, Math.round((d.value / max) * 82))}%` : 0 }} />
            </>
          );
          const cls = "lp-vcol" + (d.value ? "" : " is-zero") + (picked === i ? " is-pick" : "");
          return onPick ? (
            <button type="button" className={cls} onClick={() => onPick(picked === i ? null : i)} aria-pressed={picked === i} aria-label={`${d.full || d.label} ${fmt(d.value)} บาท`} key={i}>
              {bar}
            </button>
          ) : (
            <div className={cls} key={i}>
              {bar}
            </div>
          );
        })}
      </div>
      <div className="lp-vlabels" aria-hidden="true">
        {data.map((d, i) => (
          <small className={picked === i ? "is-pick" : ""} key={i}>
            {showLabel(i) ? d.label : ""}
          </small>
        ))}
      </div>
    </div>
  );
}

/** v127 เงินเข้า · เงินออก · กำไร/ขาดทุน — ไอคอนลูกศรเงินเข้า/ออก กราฟขึ้น/ลง ไม่มีข้อความเล็กใต้ชื่อ */
export function MoneyBars({ income, cost }) {
  const net = Math.round((income - cost) * 100) / 100;
  const max = Math.max(1, income, cost);
  const w = (v) => `${Math.min(100, Math.max(v ? 3 : 0, Math.round((Math.abs(v) / max) * 100)))}%`;
  const loss = net < 0;
  const rows = [
    ["arrowIn", "lp-t-blue", "เงินเข้า", baht(income), "", "is-in", income],
    ["arrowOut", "lp-t-amber", "เงินออก", baht(cost), "", "is-out", cost],
    [loss ? "trendDown" : "trend", loss ? "lp-t-red" : "lp-t-teal", loss ? "ขาดทุน" : net > 0 ? "กำไร" : "เท่าทุน", signedBaht(net), loss ? "is-neg" : net > 0 ? "is-pos" : "", loss ? "is-loss" : "is-gain", net],
  ];
  return (
    <div className="lp-money">
      {rows.map(([ic, tint, label, value, vcls, bar, v], i) => (
        <div className={"lp-mrow" + (i === 2 ? " is-total" : "")} key={label}>
          <span className={"lp-mico " + tint} aria-hidden="true">
            <Icon name={ic} size={18} />
          </span>
          <div className="lp-mbody">
            <p>
              <b>{label}</b>
              <strong className={"tabular " + vcls}>{value}</strong>
            </p>
            <span className="lp-track">
              <i className={bar} style={{ width: w(v) }} />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** v127 pie chart วงกลม + รายการสี · จำนวน · เปอร์เซ็นต์ (ช่องที่เป็น 0 แสดงสีจาง) */
export function Pie({ items, unit = "คน" }) {
  const total = items.reduce((s, it) => s + it.value, 0);
  let acc = 0;
  const stops = items
    .filter((it) => it.value > 0)
    .map((it) => {
      const a = (acc / total) * 360;
      acc += it.value;
      const b = (acc / total) * 360;
      return `${it.color} ${a}deg ${b}deg`;
    });
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div className="lp-pie">
      <span className="lp-pie-c" role="img" aria-label={items.map((it) => `${it.label} ${fmtNum(it.value)} ${unit} ${pct(it.value)}%`).join(", ")} style={{ background: total ? `conic-gradient(${stops.join(", ")})` : "var(--lp-trk)" }} />
      <ul className="lp-pie-l">
        {items.map((it) => (
          <li className={it.value ? "" : "is-zero"} key={it.label}>
            <i style={{ background: it.color }} />
            <span>{it.label}</span>
            <b className="tabular">
              {fmtNum(it.value)} {unit} · {pct(it.value)}%
            </b>
          </li>
        ))}
      </ul>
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
