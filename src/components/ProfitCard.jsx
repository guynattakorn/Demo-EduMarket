// components/ProfitCard.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v139: "สรุปกำไร-ขาดทุนและต้นทุน" แทนการ์ดเงินเข้า/เงินออกเดิม · คิดจากข้อมูลจริงทั้งหมด (productMoney ใน lib/loop-data.js)
//   รายได้ = ราคาที่ขายจริงของของที่ส่งมอบแล้ว · ต้นทุนรวม = ต้นทุนต่อชิ้น × ชิ้นที่ขาย + ต้นทุนคงที่ตามแผน (หรือที่จ่ายจริงถ้ากรอกไว้)
//   กำไรสุทธิ = รายได้ − ต้นทุนรวม · อัตรากำไร = กำไร ÷ รายได้ · จุดคุ้มทุนของแต่ละสินค้า
import { Icon } from "./ui.jsx";
import { baht } from "./LoopUI.jsx";
import { fmtNum, fmtUnit } from "../lib/learning-loop.js";

const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** สถานะจุดคุ้มทุนของสินค้า 1 ชิ้น (ข้อความเดียวกันทุกหน้า) */
export function breakEvenText(row) {
  if (!row || row.cost === null) return { tone: "na", text: "ยังไม่ใส่ต้นทุน" };
  if (row.net !== null && row.net >= 0 && row.sold > 0) return { tone: "good", text: "ผ่านจุดคุ้มทุนแล้ว" };
  if (row.beStatus === "unprofitable") return { tone: "bad", text: "ราคาขายต่ำกว่าต้นทุนต่อชิ้น ขายเพิ่มก็ยังไม่คุ้มทุน" };
  if (row.beStatus === "zero") return { tone: "good", text: "ไม่มีต้นทุนคงที่ ขายชิ้นแรกก็คุ้มทุน" };
  if (row.beStatus === "ok" && row.beUnits !== null) {
    const left = Math.max(0, Number(row.beUnits) - Number(row.sold || 0));
    if (left === 0) return { tone: "good", text: "ผ่านจุดคุ้มทุนแล้ว" };
    return { tone: "bad", text: `ต้องขายอีก ${fmtUnit(left, row.unit || "ชิ้น")} ถึงจะคุ้มทุน` };
  }
  return { tone: "na", text: "ยังคำนวณจุดคุ้มทุนไม่ได้" };
}

function Line({ label, sub, value, strong, tone }) {
  return (
    <div className={"pl-line" + (strong ? " is-strong" : "") + (tone ? " is-" + tone : "")}>
      <span>
        {label}
        {sub && <small>{sub}</small>}
      </span>
      <b className="tabular">{value}</b>
    </div>
  );
}

/** rows = แถวจาก productMoney (มีต้นทุนแล้ว) · missing = ชื่อสินค้าที่ยังไม่ใส่ต้นทุน · showItems = แสดงจุดคุ้มทุนรายสินค้า */
export function ProfitCard({ rows, missing = [], showItems = true }) {
  if (!rows.length)
    return (
      <div className="lp-card">
        <div className="lp-be is-na">
          <strong>ยังไม่ได้ใส่ต้นทุน</strong>
          <p>ใส่ต้นทุนของสินค้าก่อน ถึงจะรู้ว่ากำไรหรือขาดทุน</p>
        </div>
      </div>
    );
  const sum = (k) => r2(rows.reduce((s, r) => s + (Number(r[k]) || 0), 0));
  const income = sum("income");
  const cost = sum("cost");
  const variable = sum("variable");
  const fixed = sum("fixed");
  const actual = sum("actual");
  // v140: ถ้ายังมีต้นทุนจากแผน (ไม่ใช่ที่จ่ายจริงทั้งหมด) ให้บอกว่าเป็นกำไรโดยประมาณ
  const estimated = rows.some((r) => !r.costIsActual);
  const sold = sum("sold");
  const net = r2(income - cost);
  const margin = income > 0 ? Math.round((net / income) * 1000) / 10 : null;
  const tone = net > 0 ? "good" : net < 0 ? "bad" : "even";
  const single = rows.length === 1 ? rows[0] : null;
  const be = single ? breakEvenText(single) : net >= 0 && sold > 0 ? { tone: "good", text: "ผ่านจุดคุ้มทุนแล้ว" } : null;
  return (
    <div className="lp-card pl-card">
      <div className={"pl-hero is-" + tone}>
        <span className="pl-hero-ico" aria-hidden="true">
          <Icon name={net >= 0 ? "trend" : "trendDown"} size={22} />
        </span>
        <div>
          <small>
            {net > 0 ? "กำไร" : net < 0 ? "ขาดทุน" : "เท่าทุน"}
            {estimated ? "โดยประมาณ" : "สุทธิ"}
          </small>
          <strong className="tabular">{baht(Math.abs(net))}</strong>
        </div>
        {margin !== null && (
          <b className="pl-margin tabular" title="อัตรากำไร = กำไร ÷ รายได้">
            อัตรากำไร {margin > 0 ? "+" : ""}
            {fmtNum(margin)}%
          </b>
        )}
      </div>

      <div className="pl-lines">
        <Line label="รายได้" sub={`จากของที่ส่งมอบแล้ว ${fmtNum(sold)} หน่วย หลังหักส่วนลด`} value={baht(income)} />
        {variable > 0 || fixed > 0 ? (
          <>
            <Line label="ต้นทุนต่อชิ้น × ชิ้นที่ขาย" sub="ต้นทุนต่อชิ้นตามแผนของแต่ละรอบ" value={`− ${baht(variable)}`} />
            <Line label="ต้นทุนคงที่" sub="ตามแผนของแต่ละรอบ" value={`− ${baht(fixed)}`} />
          </>
        ) : null}
        {actual > 0 && <Line label="ต้นทุนที่จ่ายจริง" sub="รอบที่บันทึกต้นทุนจริงไว้แล้ว" value={`− ${baht(actual)}`} />}
        <Line label="ต้นทุนรวม" value={`− ${baht(cost)}`} strong />
        <Line label={(net >= 0 ? "กำไร" : "ขาดทุน") + (estimated ? "โดยประมาณ" : "สุทธิ")} value={`${net < 0 ? "−" : ""}${baht(Math.abs(net))}`} strong tone={tone} />
      </div>

      {be && (
        <p className={"pl-be is-" + be.tone}>
          <Icon name={be.tone === "good" ? "check" : be.tone === "bad" ? "flag" : "info"} size={17} />
          {be.text}
        </p>
      )}

      {showItems && rows.length > 1 && (
        <div className="pl-items">
          <p className="lp-sub-h">จุดคุ้มทุนของแต่ละสินค้า</p>
          {rows.map((r) => {
            const t = breakEvenText(r);
            return (
              <div className="pl-item" key={r.id}>
                <strong className="truncate">{r.name}</strong>
                <span className={"pl-chip is-" + t.tone}>{t.text}</span>
              </div>
            );
          })}
        </div>
      )}
      {missing.length > 0 && <p className="lp-muted pl-missing">ยังไม่นับ {missing.join(", ")} เพราะยังไม่ใส่ต้นทุน</p>}
    </div>
  );
}
