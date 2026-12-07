// modals/ProductPlanEditor.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// แก้ไขสินค้า (ร้านของฉัน → สินค้า → แก้ไข): หน้าตาแบบ "ขายอีกรอบ" แต่ปรับได้ทุกค่าเหมือนตอนปั้นร้านครั้งแรก
// (ชื่อ คนซื้อ วิธีขาย ต้นทุน ราคา จำนวน/การรับจอง รูป หมวด จุดนัดรับ เวลา รายละเอียด) โดยไม่มีเนื้อหาสอนยาว ๆ
// กด "บันทึก" = แก้แผนของรอบล่าสุด · กด "ลงขายรอบที่ N" = ปิดรอบเดิมแล้วเปิดรอบใหม่ด้วยค่าชุดนี้
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/ui.jsx";
import { CATEGORIES, DESC_MAX, MEETUP_POINTS, NAME_MAX, categoryOf } from "../config/constants.js";
import { PLAN_FCATS, PLAN_SLOTS, PLAN_VCATS, PLAN_WHO, breakEven, lastRoundOf, planToRecords } from "../lib/setup-flow.js";
import { Q } from "../state/context.js";
import { ct } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";

const MAX_IMAGES = 6;
const n = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const s = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? "" : String(Math.round(Number(v) * 100) / 100));
const r2 = (x) => Math.round(x * 100) / 100;
const onlyNum = (v) => String(v).replace(/[^\d.]/g, "");

/** ชื่อต้นทุนที่บันทึกไว้ "ค่าวัตถุดิบ: แป้ง" -> { cat, what } */
function splitCost(name, cats, fallback) {
  const str = String(name || "");
  const i = str.indexOf(": ");
  const label = i >= 0 ? str.slice(0, i) : str;
  const key = Object.keys(cats).find((k) => cats[k] === label);
  if (key) return { cat: key, what: i >= 0 ? str.slice(i + 2) : "" };
  return { cat: fallback, what: str };
}

/** ค่าตั้งต้นของฟอร์ม: จากสินค้า + แผนของรอบล่าสุด */
function initialForm(data, p) {
  const r = lastRoundOf(data, p.id);
  const pre = r ? r.saleMode === "preorder" : Number(p.leadDays || 0) > 0;
  const items = r?.costItems || [];
  let vc = items.filter((c) => c.type === "variable").map((c) => ({ ...splitCost(c.name, PLAN_VCATS, "vo"), paid: s(c.amount), makes: s(c.coversUnits || 1) }));
  if (!vc.length && p.cost != null) vc = [{ cat: "vo", what: "", paid: s(p.cost), makes: "1" }];
  const fc = items.filter((c) => c.type === "fixed").map((c) => ({ ...splitCost(c.name, PLAN_FCATS, "fo"), paid: s(c.amount) }));
  const who = r?.setup?.who?.length ? r.setup.who : r?.targetAudience ? String(r.targetAudience).split(", ").filter(Boolean) : [];
  return {
    name: p.name || "",
    who,
    mode: pre ? "pre" : "ready",
    vc,
    fc,
    price: s(r?.price ?? p.price),
    qty: s(pre ? r?.preorderPlan?.bookingCap ?? p.stock : r?.readyPlan?.preparedQty ?? p.stock),
    pickup: (pre && r?.pickupDate) || "",
    prep: s(r?.preorderPlan?.prepDays ?? (pre ? p.leadDays : "")),
    images: p.images?.length ? p.images : p.image ? [p.image] : [],
    category: categoryOf(p),
    place: p.pickupPlace || r?.setup?.place || "",
    slots: p.pickupSlots?.length ? p.pickupSlots : r?.setup?.slots || [],
    desc: p.description || "",
  };
}

/** ปุ่มเลือก (เลือกได้ข้อเดียว หรือหลายข้อ) */
function Chips({ options, value, multi = false, onChange, label }) {
  const on = (o) => (multi ? value.includes(o) : value === o);
  const toggle = (o) => (multi ? onChange(on(o) ? value.filter((x) => x !== o) : [...value, o]) : onChange(o));
  return (
    <div className="pe-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o} className={"pe-chip" + (on(o) ? " is-on" : "")} aria-pressed={on(o)} onClick={() => toggle(o)}>
          {on(o) && <Icon name="check" size={14} />}
          {o}
        </button>
      ))}
    </div>
  );
}

/** ช่องตัวเลข + หน่วย */
function NumBox({ value, onChange, unit = "บาท", label, placeholder = "0" }) {
  return (
    <span className="pe-num">
      <input inputMode="decimal" value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(onlyNum(e.target.value))} />
      <b>{unit}</b>
    </span>
  );
}

export function ProductPlanEditor({ id, back = null }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const p = data.products.find((x) => x.id === id);
  const shop = p ? data.shops.find((x) => x.id === p.shopId) : null;
  const round = p ? lastRoundOf(data, p.id) : null;
  const init = useMemo(() => (p ? initialForm(data, p) : null), [id]);
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  const [whoX, setWhoX] = useState("");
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

  if (!p || !f || !shop)
    return (
      <div className="pp pe" role="dialog" aria-modal="true">
        <header className="pp-top">
          <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
            <Icon name="back" size={22} />
          </button>
        </header>
        <p className="pe-missing">ไม่พบสินค้านี้</p>
      </div>
    );

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const setRow = (list, i, k) => (v) => setF((x) => ({ ...x, [list]: x[list].map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const addRow = (list) => setF((x) => ({ ...x, [list]: [...x[list], list === "vc" ? { cat: "raw", what: "", paid: "", makes: "" } : { cat: "tool", what: "", paid: "" }] }));
  const delRow = (list, i) => setF((x) => ({ ...x, [list]: x[list].filter((_, j) => j !== i) }));

  // ตัวเลขที่คำนวณให้ (สูตรเดียวกับปั้นร้าน)
  const perUnit = f.vc.map((r) => (n(r.paid) != null && n(r.makes) > 0 ? n(r.paid) / n(r.makes) : null));
  const V = perUnit.some((x) => x != null) ? r2(perUnit.reduce((a, x) => a + (x || 0), 0)) : null;
  const F = r2(f.fc.reduce((a, r) => a + (n(r.paid) || 0), 0));
  const P = n(f.price);
  const be = breakEven(P, V, V != null ? F : null);
  const pre = f.mode === "pre";
  const pickD = f.pickup ? new Date(`${f.pickup}T00:00:00`) : null;
  const closeD = pickD && n(f.prep) != null ? new Date(pickD.getTime() - (n(f.prep) + 1) * 864e5) : null;
  const iso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null);
  const thDate = (d) => d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });

  const missing = [
    !f.name.trim() && "ชื่อสินค้า",
    !f.mode && "วิธีขาย",
    !(P > 0) && "ราคาขาย",
    n(f.qty) == null && (pre ? "จำนวนที่รับจองได้" : "จำนวนที่จะทำ"),
    pre && !f.pickup && "วันนัดรับ",
    pre && n(f.prep) == null && "วันที่ใช้เตรียมของ",
    !f.category && "หมวด",
    !String(f.place || "").trim() && "จุดนัดรับ",
    !f.slots.length && "เวลานัดรับ",
  ].filter(Boolean);
  // v60: จุดนัดรับให้ร้านกำหนดเอง (ลูกค้าเห็นในโพสต์ และใช้ตอนสั่งซื้อ) บูธของร้านขึ้นเป็นตัวเลือกแรก
  const placeOptions = [...new Set([shop?.boothLocation, ...MEETUP_POINTS, f.place].map((x) => String(x || "").trim()).filter(Boolean))];

  const pickImages = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, MAX_IMAGES - f.images.length));
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    const urls = [];
    for (const file of files) {
      try {
        const { url } = await uploadImage(file, { maxSide: 1280, quality: 0.72, maxBytes: 200 * 1024 });
        if (url) urls.push(url);
      } catch (err) {
        toast(err?.message || "อัปโหลดรูปไม่สำเร็จ");
      }
    }
    setF((x) => ({ ...x, images: [...x.images, ...urls].slice(0, MAX_IMAGES) }));
    setBusy(false);
  };
  const makeMain = (i) => setF((x) => ({ ...x, images: [x.images[i], ...x.images.filter((_, j) => j !== i)] }));
  const delImage = (i) => setF((x) => ({ ...x, images: x.images.filter((_, j) => j !== i) }));

  const addWho = () => {
    const t = whoX.trim();
    if (t && !f.who.includes(t)) set("who")([...f.who, t]);
    setWhoX("");
  };

  /** แผนชุดเดียวกับที่ปั้นร้านส่งออก (setup/lessons.js exportPlan) แล้วแปลงเป็นสินค้า + รอบขาย */
  const records = () => {
    const plan = {
      productId: p.id,
      roundId: round?.id || null,
      name: f.name.trim(),
      who: f.who,
      mode: f.mode,
      fit: round?.setup?.fit || {},
      costItems: [
        ...f.vc.map((r) => ({ type: "variable", label: PLAN_VCATS[r.cat], what: r.what.trim(), amount: n(r.paid), coversUnits: n(r.makes) })),
        ...f.fc.map((r) => ({ type: "fixed", label: PLAN_FCATS[r.cat], what: r.what.trim(), amount: n(r.paid), coversUnits: null })),
      ].filter((r) => r.amount != null),
      variablePerUnit: V,
      fixedCost: F,
      price: P,
      breakEvenUnits: be && !be.none ? be.units : null,
      qty: n(f.qty),
      pickupDate: pre ? f.pickup : null,
      closeDate: pre ? iso(closeD) : null,
      prepDays: pre ? n(f.prep) : null,
      capChecks: round?.setup?.capChecks || [],
      category: f.category,
      place: f.place,
      slots: f.slots,
      description: f.desc.trim(),
    };
    return planToRecords(plan, { data, shop, user, image: f.images[0] || "", images: f.images });
  };

  const save = () => {
    const { product, round: r } = records();
    // แก้ชื่อหรือรายละเอียดอย่างเดียว ไม่ไปทับสต็อกที่เหลือจริง: เปลี่ยนสต็อกเฉพาะเมื่อแก้จำนวน
    if (f.qty === init.qty) product.stock = p.stock;
    product.active = p.active !== false;
    dispatch({ type: "SETUP_PUBLISH", product, round: r, user: user.id });
    toast(`บันทึก ${product.name} แล้ว`);
    close();
  };

  const nextNo = (round?.roundNo || 1) + 1;
  const relist = () => {
    const { product, round: r } = records();
    const now = ct();
    const fresh = {
      ...r,
      id: `r-${p.id}-${nextNo}-${Date.now().toString(36).slice(-3)}`,
      roundNo: nextNo,
      status: "active",
      startedAt: now,
      closedAt: null,
      archivedOrders: null,
    };
    dispatch({ type: "PLAN_RELIST", product: { ...product, active: true }, round: fresh, user: user.id });
    toast(`ลงขาย ${product.name} รอบที่ ${nextNo} แล้ว สินค้าขึ้นตลาดนัดแล้ว`);
    close();
  };

  return (
    <div className="pp pe" role="dialog" aria-modal="true" aria-label={"แก้ไข " + p.name}>
      <header className="pp-top">
        <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
          <Icon name="back" size={22} />
        </button>
        <strong className="sp-top-title truncate">แก้ไขสินค้า</strong>
        {round ? <span className="em-pill is-mine pe-round">รอบที่ {round.roundNo || 1}</span> : <span className="sp-top-gap" />}
      </header>

      <div className="pp-scroll pe-scroll">
        {/* รูปสินค้า: รูปแรกคือรูปหลักที่ขึ้นในฟีด */}
        <section className="pe-card pe-photos" aria-label="รูปสินค้า">
          <div className="pe-photo-main">
            {f.images[0] ? <img src={f.images[0]} alt={f.name} /> : <span className="pe-photo-empty"><Icon name="image" size={28} /></span>}
          </div>
          <div className="pe-thumbs">
            {f.images.map((src, i) => (
              <span className={"pe-thumb" + (i === 0 ? " is-main" : "")} key={src + i}>
                <button type="button" className="pe-thumb-img" onClick={() => makeMain(i)} aria-label={i === 0 ? "รูปหลัก" : `ตั้งรูปที่ ${i + 1} เป็นรูปหลัก`}>
                  <img src={src} alt="" />
                </button>
                {i === 0 && <i>รูปหลัก</i>}
                <button type="button" className="pe-thumb-x" onClick={() => delImage(i)} aria-label={`ลบรูปที่ ${i + 1}`}>
                  <Icon name="close" size={12} />
                </button>
              </span>
            ))}
            {f.images.length < MAX_IMAGES && (
              <label className={"pe-thumb-add" + (busy ? " is-busy" : "")}>
                <Icon name="plus" size={20} />
                <span>{busy ? "กำลังอัปโหลด" : "เพิ่มรูป"}</span>
                <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={pickImages} />
              </label>
            )}
          </div>
        </section>

        {/* ขั้นที่ 1 */}
        <section className="pe-card" aria-label="สินค้าและวิธีขาย">
          <h2 className="pe-h">
            <span>ขั้นที่ 1</span>สินค้าและวิธีขาย
          </h2>
          <label className="pe-field">
            <span className="pe-l">ชื่อสินค้า</span>
            <input className="pe-text" value={f.name} maxLength={NAME_MAX} onChange={(e) => set("name")(e.target.value.slice(0, NAME_MAX))} placeholder="เช่น คุกกี้ช็อกชิป" />
            <small className="pe-count tabular">{f.name.length}/{NAME_MAX}</small>
          </label>
          <div className="pe-field">
            <span className="pe-l">ใครจะเป็นคนซื้อ</span>
            <Chips options={[...PLAN_WHO, ...f.who.filter((w) => !PLAN_WHO.includes(w))]} value={f.who} multi onChange={set("who")} label="ใครจะเป็นคนซื้อ" />
            <span className="pe-add-line">
              <input className="pe-text" value={whoX} onChange={(e) => setWhoX(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addWho())} placeholder="พิมพ์กลุ่มอื่น" />
              <button type="button" className="pe-mini" onClick={addWho} disabled={!whoX.trim()}>
                เพิ่ม
              </button>
            </span>
          </div>
          <div className="pe-field">
            <span className="pe-l">วิธีขาย</span>
            <div className="pe-seg" role="radiogroup" aria-label="วิธีขาย">
              {[
                ["ready", "ทำไว้ก่อน", "ทำของไว้แล้วขาย"],
                ["pre", "รับจองก่อน", "รับจองแล้วค่อยทำ"],
              ].map(([k, t, sub]) => (
                <button type="button" role="radio" aria-checked={f.mode === k} className={f.mode === k ? "is-on" : ""} onClick={() => set("mode")(k)} key={k}>
                  <strong>{t}</strong>
                  <small>{sub}</small>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ขั้นที่ 2 */}
        <section className="pe-card" aria-label="ต้นทุน">
          <h2 className="pe-h">
            <span>ขั้นที่ 2</span>ต้นทุน
          </h2>
          <p className="pe-sub">ต้นทุนต่อชิ้น</p>
          {f.vc.map((r, i) => (
            <div className="pe-cost" key={"v" + i}>
              <div className="pe-cost-top">
                <select value={r.cat} onChange={(e) => setRow("vc", i, "cat")(e.target.value)} aria-label="ประเภทต้นทุน">
                  {Object.entries(PLAN_VCATS).map(([k, t]) => (
                    <option value={k} key={k}>
                      {t}
                    </option>
                  ))}
                </select>
                <button type="button" className="pe-x" onClick={() => delRow("vc", i)} aria-label="ลบรายการนี้">
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <input className="pe-text" value={r.what} onChange={(e) => setRow("vc", i, "what")(e.target.value)} placeholder="ซื้ออะไร" />
              <div className="pe-cost-nums">
                <label>
                  <small>ซื้อมา</small>
                  <NumBox value={r.paid} onChange={setRow("vc", i, "paid")} label="ซื้อมากี่บาท" />
                </label>
                <label>
                  <small>ใช้ทำได้</small>
                  <NumBox value={r.makes} onChange={setRow("vc", i, "makes")} unit="ชิ้น" label="ใช้ทำได้กี่ชิ้น" placeholder="1" />
                </label>
              </div>
            </div>
          ))}
          <button type="button" className="pe-addrow" onClick={() => addRow("vc")}>
            <Icon name="plus" size={16} /> เพิ่มต้นทุนต่อชิ้น
          </button>

          <p className="pe-sub">ต้นทุนครั้งเดียว</p>
          {f.fc.map((r, i) => (
            <div className="pe-cost" key={"f" + i}>
              <div className="pe-cost-top">
                <select value={r.cat} onChange={(e) => setRow("fc", i, "cat")(e.target.value)} aria-label="ประเภทต้นทุน">
                  {Object.entries(PLAN_FCATS).map(([k, t]) => (
                    <option value={k} key={k}>
                      {t}
                    </option>
                  ))}
                </select>
                <button type="button" className="pe-x" onClick={() => delRow("fc", i)} aria-label="ลบรายการนี้">
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <div className="pe-cost-nums">
                <input className="pe-text" value={r.what} onChange={(e) => setRow("fc", i, "what")(e.target.value)} placeholder="จ่ายค่าอะไร" />
                <NumBox value={r.paid} onChange={setRow("fc", i, "paid")} label="จ่ายไปกี่บาท" />
              </div>
            </div>
          ))}
          <button type="button" className="pe-addrow" onClick={() => addRow("fc")}>
            <Icon name="plus" size={16} /> เพิ่มต้นทุนครั้งเดียว
          </button>

          <div className="pe-calc">
            <span>
              ต้นทุนต่อชิ้น <b>{V == null ? "–" : `${V} บาท`}</b>
            </span>
            <span>
              ต้นทุนครั้งเดียว <b>{F} บาท</b>
            </span>
          </div>
        </section>

        {/* ขั้นที่ 3 */}
        <section className="pe-card" aria-label="ราคาและจุดคุ้มทุน">
          <h2 className="pe-h">
            <span>ขั้นที่ 3</span>ราคาและจุดคุ้มทุน
          </h2>
          <label className="pe-field">
            <span className="pe-l">ราคาขายต่อชิ้น</span>
            <NumBox value={f.price} onChange={set("price")} label="ราคาขายต่อชิ้น" />
          </label>
          {be && (
            <div className={"pe-calc" + (be.none ? " is-bad" : "")}>
              {be.none ? (
                <span>ราคายังไม่สูงกว่าต้นทุนต่อชิ้น</span>
              ) : (
                <>
                  <span>
                    เหลือชิ้นละ <b>{be.c} บาท</b>
                  </span>
                  <span>
                    คุ้มทุนเมื่อขายได้ <b>{be.units === 0 ? "ตั้งแต่ชิ้นแรก" : `${be.units} ชิ้น`}</b>
                  </span>
                </>
              )}
            </div>
          )}
        </section>

        {/* ขั้นที่ 4 */}
        <section className="pe-card" aria-label={pre ? "การรับจอง" : "จำนวนที่จะทำ"}>
          <h2 className="pe-h">
            <span>ขั้นที่ 4</span>
            {pre ? "การรับจอง" : "จำนวนที่จะทำ"}
          </h2>
          {!pre ? (
            <label className="pe-field">
              <span className="pe-l">ทำไว้ขายกี่ชิ้น</span>
              <NumBox value={f.qty} onChange={set("qty")} unit="ชิ้น" label="ทำไว้ขายกี่ชิ้น" />
            </label>
          ) : (
            <>
              <div className="pe-two">
                <label className="pe-field">
                  <span className="pe-l">วันนัดรับ</span>
                  <input className="pe-text" type="date" value={f.pickup} onChange={(e) => set("pickup")(e.target.value)} />
                </label>
                <label className="pe-field">
                  <span className="pe-l">ใช้เวลาเตรียมของ</span>
                  <NumBox value={f.prep} onChange={set("prep")} unit="วัน" label="ใช้เวลาเตรียมของกี่วัน" />
                </label>
              </div>
              <label className="pe-field">
                <span className="pe-l">รับจองได้</span>
                <NumBox value={f.qty} onChange={set("qty")} unit="ชิ้น" label="รับจองได้กี่ชิ้น" />
              </label>
              {closeD && (
                <div className="pe-calc">
                  <span>
                    ปิดรับจอง <b>{thDate(closeD)}</b>
                  </span>
                </div>
              )}
            </>
          )}
        </section>

        {/* ขั้นที่ 5 */}
        <section className="pe-card" aria-label="หน้าประกาศ">
          <h2 className="pe-h">
            <span>ขั้นที่ 5</span>หน้าประกาศ
          </h2>
          <div className="pe-field">
            <span className="pe-l">หมวด</span>
            <Chips options={CATEGORIES} value={f.category} onChange={set("category")} label="หมวด" />
          </div>
          <div className="pe-field">
            <span className="pe-l">
              นัดรับที่ไหน <small>ลูกค้าเห็นในโพสต์ และนัดรับที่นี่ตอนสั่งซื้อ</small>
            </span>
            <Chips options={placeOptions} value={f.place} onChange={set("place")} label="จุดนัดรับ" />
            <input className="pe-text" value={f.place} onChange={(e) => set("place")(e.target.value)} maxLength={80} placeholder="หรือพิมพ์เอง เช่น ม้าหินหน้าตึก 2" aria-label="พิมพ์จุดนัดรับเอง" />
          </div>
          <div className="pe-field">
            <span className="pe-l">
              นัดรับได้ช่วงไหน <small>ลูกค้าเลือกได้ 1 ช่วงตอนสั่งซื้อ</small>
            </span>
            <Chips options={[...PLAN_SLOTS, ...f.slots.filter((x) => !PLAN_SLOTS.includes(x))]} value={f.slots} multi onChange={set("slots")} label="ช่วงเวลานัดรับ" />
          </div>
          <label className="pe-field">
            <span className="pe-l">รายละเอียด</span>
            <textarea className="pe-text" rows={4} maxLength={DESC_MAX} value={f.desc} onChange={(e) => set("desc")(e.target.value.slice(0, DESC_MAX))} placeholder="ของมีอะไรบ้าง ขนาด รสชาติ ข้อควรรู้" />
            <small className="pe-count tabular">{f.desc.length}/{DESC_MAX}</small>
          </label>
        </section>

        {missing.length > 0 && (
          <p className="pe-need">
            <Icon name="alert" size={15} /> ยังไม่ได้ใส่ {missing.join(" · ")}
          </p>
        )}
      </div>

      <footer className="pp-bar pe-bar">
        <button type="button" className={"btn " + (round ? "pe-save" : "primary pp-buy-btn")} disabled={missing.length > 0 || busy} onClick={save}>
          บันทึก
        </button>
        {round && (
          <button type="button" className="btn primary pp-buy-btn" disabled={missing.length > 0 || busy} onClick={relist}>
            <Icon name="refresh" size={18} /> ลงขายรอบที่ {nextNo}
          </button>
        )}
      </footer>
    </div>
  );
}
