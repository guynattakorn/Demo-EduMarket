// components/ShopAnalysis.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v100: กลุ่ม "ผลเทียบตลาด" ของ Learning Loop — สรุปสั้น ๆ · เทียบกับตลาด (ตาราง เรา vs ร้านอื่น) · หาสาเหตุ · ลองทำต่อ
// ตัวเลขและข้อความทั้งหมดมาจาก lib/shop-analysis.js (คำนวณจากข้อมูลจริงในแอป)
import { useMemo, useState } from "react";
import { Art } from "./Art.jsx";
import { Icon } from "./ui.jsx";
import { analyzeProduct, fmt } from "../lib/shop-analysis.js";
import { Q } from "../state/context.js";
import { LoopHead, LoopNote } from "./LoopUI.jsx";

const HEAD_ART = { good: ["flag", "t-lime"], bad: ["lens", "t-red"], warn: ["lens", "t-amb"], info: ["lens", "t-sky"] };

/** 4 เรื่องที่เทียบ เขียนเป็นภาษาง่าย ๆ */
const ROWS = [
  { key: "sold", icon: "bag", label: (u) => "ขายได้ทั้งหมด", show: (v, u) => `${fmt(v, 0)} ${u}` },
  { key: "price", icon: "tag", label: () => "ราคาขาย", show: (v) => `${fmt(v, 0)} บาท` },
  { key: "margin", icon: "coin", label: () => "ขายได้ 100 บาท เหลือกำไร", show: (v) => `${fmt(v, 0)} บาท` },
  { key: "conv", icon: "eye", label: () => "คนเปิดดู 100 คน กดสั่ง", show: (v) => `${fmt(v, 0)} คน` },
];

/** ป้ายผลของแต่ละแถว */
function verdictOf(b) {
  if (b.verdict === "na" || b.ours === null || b.ours === undefined) return { text: "ยังเทียบไม่ได้", tone: "na" };
  if (b.key === "price") return b.verdict === "high" ? { text: "แพงกว่า", tone: "info" } : b.verdict === "low" ? { text: "ถูกกว่า", tone: "info" } : { text: "ใกล้เคียง", tone: "mid" };
  return b.verdict === "high" ? { text: "ดีกว่า", tone: "good" } : b.verdict === "low" ? { text: "แพ้ร้านอื่น", tone: "bad" } : { text: "ใกล้เคียง", tone: "mid" };
}

/** ผลวิเคราะห์ของสินค้า 1 ชิ้น (ใช้ทั้งแถวในหน้าหลักและหน้ากลุ่ม) */
export function useMarket(shop, product) {
  const { data } = Q();
  return useMemo(() => (product ? analyzeProduct(data, shop, product) : null), [data, shop, product]);
}

/** หน้า "ผลเทียบตลาด" */
export function MarketPage({ shop, product }) {
  const a = useMarket(shop, product);
  const [open, setOpen] = useState(null);
  const [openAct, setOpenAct] = useState(null);
  if (!a) return null;
  const rows = ROWS.map((r) => ({ ...r, b: a.benchmarks.find((b) => b.key === r.key) })).filter((r) => r.b);
  const verdicts = rows.map((r) => verdictOf(r.b));
  const good = verdicts.filter((v) => v.tone === "good").length;
  const bad = rows.filter((r, i) => verdicts[i].tone === "bad");
  const tally = [good ? `ดีกว่าร้านอื่น ${good} เรื่อง` : "", bad.length ? `ควรปรับ ${bad.length} เรื่อง` : ""].filter(Boolean).join(" · ") || "ใกล้เคียงร้านอื่น";
  const needLook = a.findings.filter((f) => f.tone !== "good").length;
  const [headArt, headTint] = HEAD_ART[a.headline.tone] || HEAD_ART.info;

  return (
    <div className="lp-groups">
      <section className="lp-group">
        <LoopHead icon="flag" title="สรุปสั้น ๆ" sub={a.headline.title} />
        <div className="lp-card">
          <div className={"lp-headline tone-" + a.headline.tone}>
            <Art name={headArt} tint={headTint} size="sm" />
            <div>
              <small>ผลวิเคราะห์ของ {product.name}</small>
              <strong>{a.headline.title}</strong>
              <p>{a.headline.detail}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="chart" title="เทียบกับตลาด" sub={tally} />
        <div className="lp-card">
          <LoopNote>"ร้านอื่น" = ตัวเลขตรงกลางของสินค้าร้านอื่นใน{a.group.label} · ยอดขายนับรวมทุกรอบ</LoopNote>
          <p className="lp-tally">
            {tally}
            {bad.length ? ` (${bad.map((r) => r.label(a.unit)).join(", ")})` : ""}
          </p>
          <div className="lp-table" role="table" aria-label="เทียบกับร้านอื่น">
            <div className="lp-tr is-h" role="row">
              <span role="columnheader" />
              <span role="columnheader">เรา</span>
              <span role="columnheader">ร้านอื่น</span>
            </div>
            {rows.map((r, i) => {
              const v = verdicts[i];
              const has = (x) => x !== null && x !== undefined && Number.isFinite(Number(x));
              return (
                <div className="lp-tr" role="row" key={r.key}>
                  <span className="lp-td-l" role="cell">
                    <Icon name={r.icon} size={18} />
                    <span>
                      {r.label(a.unit)}
                      <b className={"lp-verdict v-" + v.tone}>{v.text}</b>
                    </span>
                  </span>
                  <strong className={"tabular v-" + v.tone} role="cell">
                    {has(r.b.ours) ? r.show(r.b.ours, a.unit) : "–"}
                  </strong>
                  <span className="tabular lp-muted" role="cell">
                    {has(r.b.median) ? r.show(r.b.median, a.unit) : "–"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="lp-group">
        <LoopHead icon="search" title="หาสาเหตุ" sub={a.findings.length ? `${a.findings.length} เรื่อง${needLook ? ` · ต้องดู ${needLook} เรื่อง` : ""}` : "ยังไม่เห็นจุดที่ต่างจากแผน"} />
        {a.findings.length > 0 && (
          <div className="lp-card">
            {a.findings.map((f, i) => {
              const ok = f.tone === "good";
              const isOpen = open === i;
              return (
                <div className="lp-find" key={f.id}>
                  <button type="button" className="lp-find-h" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                    <Icon name={ok ? "check" : "alert"} size={20} />
                    <span>
                      <strong>{f.seen}</strong>
                      <b className={"lp-verdict " + (ok ? "v-good" : "v-bad")}>{ok ? "ดี" : "ต้องดู"}</b>
                    </span>
                    <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={18} />
                  </button>
                  {isOpen && (
                    <div className="lp-find-b">
                      {f.causes?.length > 0 && (
                        <>
                          <small>{ok ? "เพราะอะไร" : "อาจเป็นเพราะ"}</small>
                          <ul>
                            {f.causes.map((c) => (
                              <li key={c}>{c}</li>
                            ))}
                          </ul>
                        </>
                      )}
                      {f.check && (
                        <p>
                          <b>เช็กให้แน่ใจ</b> {f.check}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {a.actions.length > 0 && (
        <section className="lp-group">
          <LoopHead icon="trend" title="ลองทำต่อ" sub={`${a.actions.length} ข้อ · เริ่มจาก "${a.actions[0].title}"`} />
          <div className="lp-card">
            {a.actions.map((act, i) => (
              <div className="lp-find" key={act.id}>
                <button type="button" className="lp-find-h" onClick={() => setOpenAct(openAct === i ? null : i)} aria-expanded={openAct === i}>
                  <span className="lp-num tabular">{i + 1}</span>
                  <span>
                    <strong>{act.title}</strong>
                  </span>
                  <Icon name={openAct === i ? "chevronDown" : "chevronRight"} size={18} />
                </button>
                {openAct === i && (
                  <div className="lp-find-b">
                    <p>{act.how}</p>
                    {act.effect && <p className="lp-muted">{act.effect}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** v110: หน้าสรุปผลสินค้า บล็อก "เทียบกับร้านอื่น" — ตารางเรา vs ร้านอื่น (ข้อเท็จจริงล้วน ไม่มีคำแนะนำ) */
export function marketRows(a) {
  if (!a) return [];
  return ROWS.map((r) => ({ ...r, b: a.benchmarks.find((b) => b.key === r.key) }))
    .filter((r) => r.b)
    .map((r) => ({ ...r, v: verdictOf(r.b) }));
}

export function MarketCompare({ a }) {
  const rows = marketRows(a);
  if (!rows.length) return <p className="lp-muted lp-empty">ยังไม่มีร้านอื่นให้เทียบ</p>;
  const has = (x) => x !== null && x !== undefined && Number.isFinite(Number(x));
  return (
    <>
      <div className="lp-table" role="table" aria-label="เทียบกับร้านอื่น">
        <div className="lp-tr is-h" role="row">
          <span role="columnheader" />
          <span role="columnheader">เรา</span>
          <span role="columnheader">ร้านอื่น</span>
        </div>
        {rows.map((r) => (
          <div className="lp-tr" role="row" key={r.key}>
            <span className="lp-td-l" role="cell">
              <Icon name={r.icon} size={18} />
              <span>
                {r.label(a.unit)}
                <b className={"lp-verdict v-" + r.v.tone}>{r.v.text}</b>
              </span>
            </span>
            <strong className={"tabular v-" + r.v.tone} role="cell">
              {has(r.b.ours) ? r.show(r.b.ours, a.unit) : "–"}
            </strong>
            <span className="tabular lp-muted" role="cell">
              {has(r.b.median) ? r.show(r.b.median, a.unit) : "–"}
            </span>
          </div>
        ))}
      </div>
      <LoopNote>ร้านอื่น = ค่ากลางของสินค้าใน{a.group.label} · ยอดขายนับรวมทุกรอบ</LoopNote>
    </>
  );
}
