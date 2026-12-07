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

function MetricRow({ b }) {
  return (
    <article className="la-metric">
      <div className="la-metric-top">
        <div className="la-metric-name">
          <span>{b.label}</span>
          <strong className="tabular">{b.ours === null || b.ours === undefined ? "–" : withUnit(b.ours, b)}</strong>
        </div>
        <Verdict tone={b.tone}>{b.verdictText}</Verdict>
      </div>
      {b.peers.length >= MIN_PEERS && <PositionStrip b={b} />}
      <p className="la-metric-say">{b.sentence}</p>
      <small className="la-metric-how">วิธีคิด: {b.how}</small>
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
export function ShopAnalysis({ shop, onOpenRounds }) {
  const { data, user, dispatch, toast, setModal, setTab, openSetup, openNewProduct } = Q();
  const products = useMemo(() => data.products.filter((p) => p.shopId === shop.id), [data.products, shop.id]);
  const draftProductId = useMemo(() => readDraft(user.id)?.sum?.productId || readDraft(user.id)?.d?.productId || null, [user.id, data.products]);

  // เริ่มที่สินค้าที่เพิ่งลงขายจากปั้นร้าน ถ้าไม่มีใช้ชิ้นที่มีคนดูมากที่สุด
  const defaultId = useMemo(() => {
    const fromDraft = products.find((p) => p.id === draftProductId);
    const fromSetup = products.find((p) => p.fromSetup);
    const mostViewed = [...products].sort((a, b) => (b.views || 0) - (a.views || 0))[0];
    return (fromDraft || fromSetup || mostViewed)?.id || "";
  }, [products, draftProductId]);
  const [productId, setProductId] = useState(defaultId);
  useEffect(() => {
    if (!products.some((p) => p.id === productId)) setProductId(defaultId);
  }, [products, productId, defaultId]);

  const product = products.find((p) => p.id === productId);
  const a = useMemo(() => (product ? analyzeProduct(data, shop, product) : null), [data, shop, product]);

  if (!products.length)
    return (
      <EmptyState
        icon="flag"
        hint="กดเพิ่มสินค้า ทำ 6 ขั้นให้ครบแล้วกดลงขาย แอปจะเริ่มเก็บผลการขายจริงมาวิเคราะห์ให้ที่หน้านี้"
        action={
          <Button variant="black small" icon="plus" onClick={() => (freshDraftForNewProduct(user.id), openNewProduct())}>
            เพิ่มสินค้า
          </Button>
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
  const comparable = a.benchmarks.filter((b) => b.verdict !== "na").length;

  return (
    <div className="la-wrap">
      {/* เลือกสินค้า */}
      <div className="ll-product-bar" role="tablist" aria-label="เลือกสินค้าที่จะวิเคราะห์">
        {products.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === productId}
            className={"ll-prod-chip" + (p.id === productId ? " active" : "")}
            onClick={() => setProductId(p.id)}
          >
            <span className="truncate">{p.name}</span>
          </button>
        ))}
      </div>

      {/* สรุปหนึ่งประโยค */}
      <section className={`la-head tone-${a.headline.tone}`}>
        <Art name={headArt} tint={headTint} />
        <div>
          <small>ผลวิเคราะห์ของ {product.name}</small>
          <h2>{a.headline.title}</h2>
          <p>{a.headline.detail}</p>
        </div>
      </section>

      {/* ต่อจากรอบก่อน */}
      {a.prev && (
        <section className="la-prev">
          <span className="em-pill is-mine">แผนจากรอบที่ {a.prev.roundNo}</span>
          <p className="la-prev-plan">{a.prev.reason}</p>
          {(a.prev.beforeUnits > 0 || a.prev.nowUnits > 0) && (
            <p className="la-prev-result tabular">
              รอบที่ {a.prev.roundNo} มีคนสั่ง {fmt(a.prev.beforeUnits, 0)} {a.prev.unit}
              {a.prev.nowUnits !== null && (
                <>
                  {" "}
                  รอบนี้สั่งแล้ว {fmt(a.prev.nowUnits, 0)} {a.prev.unit}
                </>
              )}
            </p>
          )}
        </section>
      )}

      {/* ข้อมูลร้านนี้ (สั้น ๆ บรรทัดเดียว) */}
      {(() => {
        const prof = a.sources.find((x) => x.key === "profile");
        return prof ? (
          <p className="la-shopline" aria-label="ข้อมูลร้าน">
            {prof.items.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </p>
        ) : null;
      })()}

      {/* 1 เทียบกับตลาด */}
      <section className="card la-sec">
        <SectionHead n={1} title="เทียบกับตลาด">
          เทียบกับสินค้า {fmt(a.group.products.length, 0)} รายการ จาก {fmt(a.group.shopCount, 0)} ร้าน ใน{a.group.label} ตัวเลขของร้านอื่นแสดงแบบไม่ระบุชื่อ
        </SectionHead>
        {comparable > 0 && (
          <div className="la-legend" aria-hidden="true">
            <span>
              <i className="lg-ours" /> ร้านเรา
            </span>
            <span>
              <i className="lg-peer" /> สินค้าของร้านอื่น
            </span>
            <span>
              <i className="lg-mid" /> ค่ากลางของกลุ่ม
            </span>
          </div>
        )}
        <div className="la-metrics">
          {a.benchmarks.map((b) => (
            <MetricRow b={b} key={b.key} />
          ))}
        </div>
        <p className="la-note">
          เทียบกับร้านในตลาดนัดนี้เท่านั้น
        </p>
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

      {/* 3 รอบถัดไปลองทำอะไร */}
      <section className="card la-sec">
        <SectionHead n={3} title="รอบถัดไปลองทำอะไร">
          เลือกทำทีละอย่าง จะได้รู้ว่าอะไรได้ผล
        </SectionHead>
        <div className="la-acts">
          {a.actions.map((action) => {
            const saved = savedReason === planText(action);
            return (
              <article className={"la-act" + (saved ? " is-saved" : "")} key={action.id}>
                <strong>{action.title}</strong>
                <p>{action.how}</p>
                {action.effect && (
                  <p className="la-act-effect">
                    <span className="em-pill is-mine">จากข้อมูลของร้านเรา</span>
                    {action.effect}
                  </p>
                )}
                <div className="la-act-btns">
                  {action.button && (
                    <Button variant="black small" onClick={() => runButton(action.button)}>
                      {buttonLabel(action.button)}
                    </Button>
                  )}
                  <Button variant="outline small" disabled={saved} onClick={() => savePlan(action)}>
                    {saved ? "เก็บเป็นแผนรอบถัดไปแล้ว" : "เก็บเป็นแผนรอบถัดไป"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

    </div>
  );
}
