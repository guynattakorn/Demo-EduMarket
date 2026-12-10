// modals/ProductPlanEditor.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// แก้ไขสินค้า (ร้านของฉัน → สินค้า → แก้ไข): หน้าตาแบบ "ขายอีกรอบ" แต่ปรับได้ทุกค่าเหมือนตอนปั้นร้านครั้งแรก
// (ชื่อ คนซื้อ วิธีขาย ต้นทุน ราคา จำนวน/การรับจอง รูป หมวด จุดนัดรับ เวลา รายละเอียด) โดยไม่มีเนื้อหาสอนยาว ๆ
// กด "บันทึก" = แก้แผนของรอบล่าสุด · กด "ลงขายรอบที่ N" = ปิดรอบเดิมแล้วเปิดรอบใหม่ด้วยค่าชุดนี้
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/ui.jsx";
import { CATEGORIES, DESC_MAX, NAME_CELLS, NAME_MAX, categoryOf } from "../config/constants.js";
import { limitCells, textCells } from "../lib/name-limit.js";
import { preorderDates, reviewOf } from "../lib/product-review.js";
import { breakEven, lastRoundOf, planToRecords } from "../lib/setup-flow.js";
import { Q } from "../state/context.js";
import { ct } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";

const MAX_IMAGES = 6;
const n = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const s = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? "" : String(Math.round(Number(v) * 100) / 100));
const r2 = (x) => Math.round(x * 100) / 100;
// v111: เก็บจุดทศนิยมแค่จุดแรก (เดิมพิมพ์ "1.2.3" ได้ แล้วกลายเป็น NaN)
const onlyNum = (v) => {
  const c = String(v).replace(/[^\d.]/g, "");
  const i = c.indexOf(".");
  return i < 0 ? c : c.slice(0, i + 1) + c.slice(i + 1).replace(/\./g, "");
};

/** ค่าตั้งต้นของฟอร์ม: จากสินค้า + แผนของรอบล่าสุด */
function initialForm(data, p) {
  const r = lastRoundOf(data, p.id);
  const pre = r ? r.saleMode === "preorder" : Number(p.leadDays || 0) > 0;
  const items = r?.costItems || [];
  // v81: ต้นทุนช่องเดียวต่อแบบ (แผนเก่าที่มีหลายรายการ รวมให้เป็นตัวเลขเดียว)
  const vItems = items.filter((c) => c.type === "variable");
  const vSum = vItems.reduce((a, c) => a + Number(c.amount || 0) / (Number(c.coversUnits) > 0 ? Number(c.coversUnits) : 1), 0);
  const vcU = vItems.length ? s(Math.round(vSum * 100) / 100) : p.cost != null ? s(p.cost) : "";
  const fSum = items.filter((c) => c.type === "fixed").reduce((a, c) => a + Number(c.amount || 0), 0);
  const fcT = fSum ? s(Math.round(fSum * 100) / 100) : "";
  const who = r?.setup?.who?.length ? r.setup.who : r?.targetAudience ? String(r.targetAudience).split(", ").filter(Boolean) : [];
  return {
    name: p.name || "",
    who,
    mode: pre ? "pre" : "ready",
    vcU,
    fcT,
    price: s(r?.price ?? p.price),
    qty: pre && p.noCap ? "" : s(pre ? r?.preorderPlan?.bookingCap ?? p.stock : r?.readyPlan?.preparedQty ?? p.stock),
    open: s(r?.preorderPlan?.openDays ?? ""),
    prep: s(r?.preorderPlan?.prepDays ?? (pre ? p.leadDays : "")),
    images: p.images?.length ? p.images : p.image ? [p.image] : [],
    category: categoryOf(p),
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
  const [askDelete, setAskDelete] = useState(false);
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

  // ตัวเลขที่คำนวณให้ (สูตรเดียวกับปั้นร้าน)
  const V = n(f.vcU) == null ? null : r2(n(f.vcU));
  const F = r2(n(f.fcT) || 0);
  const P = n(f.price);
  const be = breakEven(P, V, V != null ? F : null);
  const pre = f.mode === "pre";
  // v82: รับจองเปิดวันที่แอดมินอนุมัติ ตั้งแค่ เปิดกี่วัน · เตรียมกี่วัน · ผลิตกี่ชิ้น
  const openN = n(f.open), prepN = n(f.prep);
  const pickDay = openN >= 1 && prepN != null ? openN + prepN + 1 : null;
  const openDate = round?.status === "active" ? round?.preorderPlan?.openDate : null;
  const dates = openDate && pickDay ? preorderDates(openDate, openN, prepN) : null;
  const thDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short" });

  const missing = [
    !f.name.trim() && "ชื่อสินค้า",
    !f.mode && "วิธีขาย",
    !(P > 0) && "ราคาขาย",
    !pre && n(f.qty) == null && "จำนวนที่จะทำ",
    pre && !(openN >= 1) && "วันที่เปิดรับจอง",
    pre && n(f.prep) == null && "วันที่ใช้เตรียมของ",
    !f.category && "หมวด",
  ].filter(Boolean);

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
        V != null ? { type: "variable", label: "ต้นทุนต่อชิ้น", what: "", amount: V, coversUnits: 1 } : null,
        F > 0 ? { type: "fixed", label: "ต้นทุนครั้งเดียว", what: "", amount: F, coversUnits: null } : null,
      ].filter(Boolean),
      source: round?.setup?.source || null,
      variablePerUnit: V,
      fixedCost: F,
      price: P,
      breakEvenUnits: be && !be.none ? be.units : null,
      qty: n(f.qty),
      pickupDate: null,
      closeDate: null,
      openDays: pre ? openN : null,
      prepDays: pre ? prepN : null,
      category: f.category,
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

  // v111: ลบสินค้า (ยืนยันในหน้านี้ก่อน)
  const removeProduct = () => {
    dispatch({ type: "DELETE_PRODUCT", id: p.id, user: user.id });
    toast(`ลบ ${p.name} แล้ว`);
    setModal(back?.id === p.id ? null : back); // กลับไปหน้าที่เปิดมา ยกเว้นหน้าสินค้าชิ้นที่เพิ่งลบ
  };
  // v111: ยังไม่ผ่านแอดมิน = ยังลงขายรอบใหม่ไม่ได้ บันทึกแก้ได้อย่างเดียว
  const review = reviewOf(p);
  const canRelist = Boolean(round) && review === "approved";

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
        {/* v111: เหตุผลที่แอดมินขอให้แก้ อยู่บนสุดขณะแก้ไข */}
        {review === "rejected" && (
          <section className="pe-card pe-reject" role="status">
            <strong>
              <Icon name="alert" size={16} /> แอดมินขอให้แก้
            </strong>
            {p.reviewReason && <p className="pre-wrap">{p.reviewReason}</p>}
          </section>
        )}
        {review === "pending" && <p className="pe-pending">รอแอดมินตรวจ</p>}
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
            <input className="pe-text" value={f.name} maxLength={NAME_MAX} onChange={(e) => set("name")(limitCells(e.target.value.slice(0, NAME_MAX), f.name, NAME_CELLS))} placeholder="เช่น คุกกี้ช็อกชิป" />
            <small className={"pe-count tabular" + (textCells(f.name) > NAME_CELLS ? " is-over" : "")}>{textCells(f.name)}/{NAME_CELLS} ตัวอักษร</small>
          </label>
          <div className="pe-field">
            <span className="pe-l">วิธีขาย</span>
            <div className="pe-seg" role="radiogroup" aria-label="วิธีขาย">
              {[
                ["pre", "พรีออเดอร์", "รับจองแล้วค่อยทำ"],
                ["ready", "ทำของเตรียมไว้ขาย", "ทำเสร็จก่อนแล้วขาย"],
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
          <label className="pe-field">
            <span className="pe-l">ต้นทุนต่อชิ้น</span>
            <NumBox value={f.vcU} onChange={set("vcU")} label="ต้นทุนต่อชิ้นรวม" />
            <small className="pe-hint">รวมทุกอย่างที่ต้องจ่ายเพิ่มเมื่อเพิ่ม 1 ชิ้น</small>
          </label>
          <label className="pe-field">
            <span className="pe-l">ต้นทุนครั้งเดียว</span>
            <NumBox value={f.fcT} onChange={set("fcT")} label="ต้นทุนครั้งเดียวรวม" />
            <small className="pe-hint">จ่ายครั้งเดียว ทำกี่ชิ้นก็เท่าเดิม ถ้าไม่มี เว้นว่างได้</small>
          </label>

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
                  <span className="pe-l">เปิดรับจอง</span>
                  <NumBox value={f.open} onChange={set("open")} unit="วัน" label="เปิดรับจองกี่วัน" />
                </label>
                <label className="pe-field">
                  <span className="pe-l">ใช้เวลาเตรียมของ</span>
                  <NumBox value={f.prep} onChange={set("prep")} unit="วัน" label="ใช้เวลาเตรียมของกี่วัน" />
                </label>
              </div>
              <label className="pe-field">
                <span className="pe-l">จำนวนชิ้นสูงสุดที่รับจอง</span>
                <NumBox value={f.qty} onChange={set("qty")} unit="ชิ้น" label="จำนวนชิ้นสูงสุดที่รับจอง" />
                <small className="pe-hint">ถ้าไม่กรอก รับจองเท่าไรก็ได้</small>
              </label>
              {pickDay && (
                <div className="pe-calc">
                  {dates ? (
                    <>
                      <span>
                        ปิดรับจอง <b>{thDate(dates.closeDate)}</b>
                      </span>
                      <span>
                        นัดรับ <b>{thDate(dates.pickupDate)}</b>
                      </span>
                    </>
                  ) : (
                    <span>
                      ปิดรับจองวันที่ <b>{openN}</b> นัดรับวันที่ <b>{pickDay}</b> นับจากวันที่แอดมินอนุมัติ
                    </span>
                  )}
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

        <button type="button" className="pe-delete" onClick={() => setAskDelete(true)}>
          <Icon name="trash" size={17} /> ลบสินค้านี้
        </button>
      </div>

      {askDelete ? (
        <footer className="pp-bar pe-bar pe-confirm" role="alertdialog" aria-label="ยืนยันลบสินค้า">
          <p>
            ลบ <b>{p.name}</b> ถาวร ประวัติออเดอร์เดิมยังอยู่
          </p>
          <button type="button" className="btn pe-save" onClick={() => setAskDelete(false)}>
            ยกเลิก
          </button>
          <button type="button" className="btn danger" onClick={removeProduct}>
            ลบสินค้า
          </button>
        </footer>
      ) : (
        <footer className="pp-bar pe-bar">
          <button type="button" className={"btn " + (canRelist ? "pe-save" : "primary pp-buy-btn")} disabled={missing.length > 0 || busy} onClick={save}>
            บันทึก
          </button>
          {canRelist && (
            <button type="button" className="btn primary pp-buy-btn" disabled={missing.length > 0 || busy} onClick={relist}>
              <Icon name="refresh" size={18} /> ลงขายรอบที่ {nextNo}
            </button>
          )}
        </footer>
      )}
    </div>
  );
}
