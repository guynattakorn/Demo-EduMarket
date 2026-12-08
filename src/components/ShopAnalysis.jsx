// components/ShopAnalysis.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// Learning Loop ในร้านของฉัน: 1 เทียบกับตลาด -> 2 หาสาเหตุ -> 3 รอบถัดไปลองทำอะไร
// ตัวเลขและข้อความทั้งหมดมาจาก lib/shop-analysis.js (คำนวณจากข้อมูลจริงในแอป)
import { useEffect, useMemo, useState } from "react";
import { Art } from "./Art.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import { buildDefaultRoundFromProduct } from "../lib/learning-loop.js";
import { freshDraftForNewProduct, readDraft } from "../lib/setup-flow.js";
import { MIN_PEERS, analyzeProduct, fmt } from "../lib/shop-analysis.js";
import { Q } from "../state/context.js";

const TONE_ICON = { good: "trend", mid: "minus", bad: "alert", info: "info", na: "clock" };
const HEAD_ART = { good: ["flag", "t-lime"], bad: ["lens", "t-red"], warn: ["lens", "t-amb"], info: ["lens", "t-sky"] };
const FIND_ART = {
  "few-data": ["lens", "t-sky"],
  loss: ["coin", "t-red"],
  funnel: ["eye", "t-red"],
  reach: ["eye", "t-amb"],
  "too-few": ["people", "t-amb"],
  "too-many": ["left", "t-amb"],
  cancel: ["wait", "t-amb"],
  buyers: ["people", "t-sky"],
  "pickup-time": ["clock", "t-sky"],
  rating: ["star", "t-amb"],
  "break-even-ok": ["flag", "t-lime"],
  "break-even-no": ["coin", "t-amb"],
  "conv-good": ["star", "t-lime"],
};

const withUnit = (value, b) => `${fmt(value, b.digits)}${b.unit === "%" ? "%" : " " + b.unit}`;
const planText = (a) => `${a.title}: ${a.how}`;

/** ป้ายผลการเทียบ: มีทั้งไอคอนและคำ ไม่ได้สื่อด้วยสีอย่างเดียว */
function Verdict({ tone, children }) {
  return (
    <span className={`la-verdict v-${tone}`}>
      <Icon name={TONE_ICON[tone] || "info"} size={13} />
      {children}
    </span>
  );
}

/**
 * แถบตำแหน่ง: ขีดเทา = สินค้าของร้านอื่น (ไม่ระบุชื่อ) / เส้นเข้ม = ค่ากลางของกลุ่ม / จุดเขียว = ร้านเรา
 * ชี้หรือแตะที่แถบเพื่ออ่านค่าของจุดที่ใกล้ที่สุด
 */
function PositionStrip({ b }) {
  const [tip, setTip] = useState(null);
  const hasOurs = b.ours !== null && b.ours !== undefined && Number.isFinite(b.ours) && b.verdict !== "na";
  const values = b.peers.map((p) => p.value);
  const all = hasOurs ? [...values, b.ours] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const pos = (v) => (hi === lo ? 50 : ((v - lo) / span) * 100);
  const marks = useMemo(
    () => [
      ...values.map((v) => ({ kind: "peer", x: pos(v), text: `สินค้าของร้านอื่น ${withUnit(v, b)}` })),
      ...(b.median !== null ? [{ kind: "mid", x: pos(b.median), text: `ค่ากลางของกลุ่ม ${withUnit(b.median, b)}` }] : []),
      ...(hasOurs ? [{ kind: "ours", x: pos(b.ours), text: `ร้านเรา ${withUnit(b.ours, b)}` }] : []),
    ],
    [b],
  );
  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    let best = null;
    for (const m of marks) {
      // ร้านเราและค่ากลางเลือกง่ายกว่าขีดของร้านอื่นเล็กน้อย
      const d = Math.abs(m.x - x) - (m.kind === "peer" ? 0 : 2.5);
      if (!best || d < best.d) best = { ...m, d };
    }
    setTip(best);
  };
  const label = `${b.label}: ${hasOurs ? `ร้านเรา ${withUnit(b.ours, b)} ` : ""}ค่ากลางของกลุ่ม ${withUnit(b.median, b)} ต่ำสุด ${withUnit(lo, b)} สูงสุด ${withUnit(hi, b)}`;
  return (
    <div className="la-strip-wrap">
      <div
        className="la-strip"
        role="img"
        aria-label={label}
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setTip(null)}
        onFocus={() => setTip(marks[marks.length - 1] || null)}
        onBlur={() => setTip(null)}
      >
        <span className="la-track" />
        {values.map((v, i) => (
          <i className="la-tick" style={{ left: `${pos(v)}%` }} key={i} />
        ))}
        {b.median !== null && <i className="la-mid" style={{ left: `${pos(b.median)}%` }} />}
        {hasOurs && <i className="la-ours" style={{ left: `${pos(b.ours)}%` }} />}
        {tip && (
          <span className={`la-tip k-${tip.kind}`} style={{ left: `${Math.min(88, Math.max(12, tip.x))}%` }}>
            {tip.text}
          </span>
        )}
      </div>
      <div className="la-strip-ends tabular" aria-hidden="true">
        <span>ต่ำสุด {withUnit(lo, b)}</span>
        <span>สูงสุด {withUnit(hi, b)}</span>
      </div>
    </div>
  );
}

const CORE_BENCHMARK_KEYS = ["sold", "price", "margin", "conv"];

function MetricRow({ b }) {
  const hasOurs = b.ours !== null && b.ours !== undefined && Number.isFinite(b.ours) && b.verdict !== "na";
  const hasMed = b.median !== null && b.median !== undefined && Number.isFinite(b.median);
  const maxVal = Math.max(1, hasOurs ? Number(b.ours) : 0, hasMed ? Number(b.median) : 0);
  const oursPct = hasOurs ? Math.max(6, Math.round((Number(b.ours) / maxVal) * 100)) : 0;
  const medPct = hasMed ? Math.min(96, Math.max(4, Math.round((Number(b.median) / maxVal) * 100))) : null;

  return (
    <article className="la2-bar-card">
      <div className="la2-bar-head">
        <strong>{b.label}</strong>
        <Verdict tone={b.tone}>{b.verdictText}</Verdict>
      </div>
      <div className="la2-bullet" role="img" aria-label={`${b.label}: ร้านเรา ${hasOurs ? withUnit(b.ours, b) : "-"} ค่ากลางตลาด ${hasMed ? withUnit(b.median, b) : "-"}`}>
        <i className="la2-bullet-fill" style={{ width: `${oursPct}%` }} />
        {medPct !== null && <i className="la2-bullet-mid" style={{ left: `${medPct}%` }} title={`ค่ากลางตลาด ${withUnit(b.median, b)}`} />}
      </div>
      <div className="la2-bar-meta tabular">
        <span className="la2-meta-item">
          <i className="la2-swatch is-ours" aria-hidden="true" />
          ร้านเรา <strong>{hasOurs ? withUnit(b.ours, b) : "–"}</strong>
        </span>
        {hasMed && (
          <span className="la2-meta-item">
            <i className="la2-swatch is-mid" aria-hidden="true" />
            ค่ากลาง <b>{withUnit(b.median, b)}</b>
          </span>
        )}
      </div>
    </article>
  );
}

function SectionHead({ n, title, children }) {
  return (
    <header className="la-sec-head">
      <span className="la-step tabular" aria-hidden="true">
        {n}
      </span>
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </header>
  );
}

/** หน้า Learning Loop ของร้าน: วิเคราะห์สินค้าทีละชิ้น */
export function ShopAnalysis({ shop, onOpenRounds, selectedProductId, hideProductPicker = false, readOnly = false }) {
  const { data, user, dispatch, toast, setModal, setTab, openSetup, openNewProduct } = Q();
  const products = useMemo(() => data.products.filter((p) => p.shopId === shop.id), [data.products, shop.id]);
  const draftProductId = useMemo(() => readDraft(user.id)?.sum?.productId || readDraft(user.id)?.d?.productId || null, [user.id, data.products]);

  // เริ่มที่สินค้าที่เพิ่งลงขายจากปั้นร้าน ถ้าไม่มีใช้ชิ้นที่มีคนดูมากที่สุด
  const defaultId = useMemo(() => {
    if (selectedProductId && products.some((p) => p.id === selectedProductId)) return selectedProductId;
    const fromDraft = products.find((p) => p.id === draftProductId);
    const fromSetup = products.find((p) => p.fromSetup);
    const mostViewed = [...products].sort((a, b) => (b.views || 0) - (a.views || 0))[0];
    return (fromDraft || fromSetup || mostViewed)?.id || "";
  }, [products, draftProductId, selectedProductId]);
  const [localProductId, setLocalProductId] = useState(defaultId);
  const productId = selectedProductId && products.some((p) => p.id === selectedProductId) ? selectedProductId : localProductId;
  useEffect(() => {
    if (!products.some((p) => p.id === localProductId)) setLocalProductId(defaultId);
  }, [products, localProductId, defaultId]);

  const product = products.find((p) => p.id === productId);
  const a = useMemo(() => (product ? analyzeProduct(data, shop, product) : null), [data, shop, product]);

  if (!products.length)
    return (
      <EmptyState
        icon="flag"
        hint="กดเพิ่มสินค้า ทำ 6 ขั้นให้ครบแล้วกดลงขาย แอปจะเริ่มเก็บผลการขายจริงมาวิเคราะห์ให้ที่หน้านี้"
        action={
          readOnly ? null : (
            <Button variant="black small" icon="plus" onClick={() => (freshDraftForNewProduct(user.id), openNewProduct())}>
              เพิ่มสินค้า
            </Button>
          )
        }
      >
        ยังไม่มีสินค้าให้วิเคราะห์
      </EmptyState>
    );
  if (!product || !a) return null;

  const fromThisSetup = draftProductId === product.id;
  const runButton = (button) => {
    if (button.type === "rounds") return onOpenRounds(product.id);
    if (fromThisSetup) return openSetup(button.at);
    // สินค้าที่ไม่ได้มาจากปั้นร้าน: ใช้เครื่องมือเดิมของร้าน
    if (button.at === "s-price") return setModal({ type: "calculator" });
    return setModal({ type: "productEdit", id: product.id });
  };
  const buttonLabel = (button) =>
    button.type === "rounds" || fromThisSetup ? button.label : button.at === "s-price" ? "เปิดตัวคำนวณจุดคุ้มทุน" : "แก้ข้อมูลสินค้า";

  const savedReason = a.round?.nextExperiment?.reason || "";
  const savePlan = (action) => {
    let round = a.round;
    if (!round) {
      round = buildDefaultRoundFromProduct(product, 1);
      dispatch({ type: "ROUND_CREATE", round, user: user.id });
    }
    dispatch({
      type: "ROUND_SAVE_EXPERIMENT",
      roundId: round.id,
      user: user.id,
      startNextRound: false,
      experiment: {
        focus: action.focus,
        plannedPrice: round.nextExperiment?.plannedPrice ?? null,
        plannedQty: round.nextExperiment?.plannedQty ?? null,
        plannedBottleneckFix: round.nextExperiment?.plannedBottleneckFix || "",
        reason: planText(action),
      },
    });
    toast("เก็บเป็นแผนรอบถัดไปแล้ว ดูได้ในบันทึกรอบขาย");
  };

  const [headArt, headTint] = HEAD_ART[a.headline.tone] || HEAD_ART.info;
  const coreBenchmarks = CORE_BENCHMARK_KEYS
    .map((k) => a.benchmarks.find((b) => b.key === k))
    .filter(Boolean);

  return (
    <div className="la-wrap">
      {/* เลือกสินค้าในร้าน (ธีมเดียวกับหน้าสรุปผล) */}
      {!hideProductPicker && products.length > 1 && (
        <div className="ll2-prod-card">
          <div className="ll2-prod-card-head">
            <span>สินค้าในร้าน ({products.length})</span>
            <small>แตะเพื่อเทียบตลาดรายสินค้า</small>
          </div>
          <div className="ll2-prod-bar" role="tablist" aria-label="เลือกสินค้าที่จะวิเคราะห์">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={p.id === productId}
                className={"ll2-prod-pill" + (p.id === productId ? " active" : "")}
                onClick={() => setLocalProductId(p.id)}
              >
                {p.image ? (
                  <img src={p.image} alt="" className="ll2-prod-thumb" />
                ) : (
                  <span className="ll2-prod-dot" aria-hidden="true">🛍️</span>
                )}
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* สรุปหนึ่งประโยค */}
      <section className={`la-head tone-${a.headline.tone}`}>
        <Art name={headArt} tint={headTint} />
        <div>
          <small>ผลวิเคราะห์ของ {product.name}</small>
          <h2>{a.headline.title}</h2>
          <p>{a.headline.detail}</p>
        </div>
      </section>

      {/* 1 เทียบกับตลาด (4 ตัวหลัก แบบแท่งเทียบเส้นเดียว พร้อมสัญลักษณ์สีชัด) */}
      <section className="card la-sec">
        <SectionHead n={1} title="เทียบกับตลาด">
          เทียบกับ {fmt(a.group.products.length, 0)} สินค้าใน{a.group.label}
        </SectionHead>
        <div className="la2-legend" aria-hidden="true">
          <span><i className="la2-swatch is-ours" /> แถบเขียว = ร้านเรา</span>
          <span><i className="la2-swatch is-mid" /> ขีดดำ = ค่ากลางตลาด</span>
        </div>
        <div className="la2-bars-grid">
          {coreBenchmarks.map((b) => (
            <MetricRow b={b} key={b.key} />
          ))}
        </div>
      </section>

      {/* 2 หาสาเหตุ */}
      <section className="card la-sec">
        <SectionHead n={2} title="หาสาเหตุ">
          ผลการขายต่างจากที่ตั้งไว้ตรงไหน
        </SectionHead>
        {a.findings.length ? (
          <div className="la-finds">
            {a.findings.map((f) => {
              const [art, tint] = FIND_ART[f.id] || ["lens", "t-sky"];
              return (
                <article className={`la-find tone-${f.tone}`} key={f.id}>
                  <div className="la-find-seen">
                    <Art name={art} tint={tint} size="sm" />
                    <div>
                      <small>สิ่งที่เห็นจากการขายจริง</small>
                      <strong>{f.seen}</strong>
                    </div>
                  </div>
                  {f.plan.length > 0 && (
                    <div className="la-find-plan">
                      <span className="em-pill is-mine">ที่เราตั้งไว้</span>
                      <dl>
                        {f.plan.map((row) => (
                          <div className={String(row.value).length > 22 ? "is-long" : ""} key={row.label}>
                            <dt>{row.label}</dt>
                            <dd>{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                  <div className="la-find-why">
                    <small>{f.tone === "good" ? "เพราะอะไร" : "อาจเป็นเพราะ"}</small>
                    <ul>
                      {f.causes.map((cause) => (
                        <li key={cause}>{cause}</li>
                      ))}
                    </ul>
                  </div>
                  {f.check && (
                    <p className="la-find-check">
                      <b>วิธีเช็กให้แน่ใจ</b> {f.check}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="la-empty">ยังไม่เห็นจุดที่ผลการขายต่างจากแผนที่ตั้งไว้</p>
        )}
      </section>

      {/* 3 แนะนำปรับปรุง (อ่านอย่างเดียว ตัดปุ่มแผนรอบถัดไปออก) */}
      <section className="card la-sec">
        <SectionHead n={3} title="แนะนำปรับปรุง">
          เลือกปรับทีละอย่าง จะได้เห็นผลชัด
        </SectionHead>
        <div className="la-acts">
          {a.actions.map((action) => (
            <article className="la-act" key={action.id}>
              <strong>{action.title}</strong>
              <p>{action.how}</p>
              {action.effect && (
                <p className="la-act-effect">
                  <span className="em-pill is-mine">จากข้อมูลของร้านเรา</span>
                  {action.effect}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

    </div>
  );
}
