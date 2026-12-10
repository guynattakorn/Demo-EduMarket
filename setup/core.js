'use strict';
/* EduMarket — ปั้นร้าน: เรียนรู้ไปพร้อมกับตั้งร้านและลงขายจริง (หนึ่งเรื่องหนึ่งหน้า บนสอน ล่างเป็นกรอบ "ของเรา")
   core.js    ข้อมูล คณิต ไอคอน กราฟ และชิ้นส่วนหน้าจอ
   lessons.js เนื้อหาแต่ละขั้น
   shell.js   โครงหน้า การวาด และเหตุการณ์
   ไม่ต้อง build เปิดเดี่ยว ๆ ได้ (ข้อมูลอยู่ใน localStorage) หรือเปิดในแอป EduMarket ผ่าน src/pages/SetupFlowPage.jsx */

/* เปิดอยู่ในแอป EduMarket: แอปส่งบริบทมาทาง window.parent.EduMarketSetup
   { draftKey, startAt, focus, categories, places, shopName, publish(plan), exit(), openShop(), onSave(summary) } */
const HOST = (() => { try { return window.parent !== window && window.parent.EduMarketSetup ? window.parent.EduMarketSetup : null; } catch (e) { return null; } })();
const KEY = (HOST && HOST.draftKey) || 'edumarket-sell-mock-v4';
if (HOST) document.documentElement.classList.add('in-app'); /* พื้นหลังโปร่ง ให้เห็นพื้นของแอป */

/* ข้อมูลจริงของนักเรียน: ไม่มีค่าตั้งต้นที่เป็นตัวเลขตัวอย่าง */
const BLANK = {
  name: '', who: [], whoX: [],
  mode: null, fit: { wait: null, left: null, cost: null },
  vc: [], fc: [], vcU: '', fcT: '', price: '', qtyR: '',
  pickup: '', dOpen: '', dPrep: '', qtyP: '', dStart: '', dEnd: '', dShip: '',
  img: '', imgs: [], cat: null, catX: [], place: [], placeX: [], slots: [], slotsX: [], desc: '', published: null,
  productId: null, roundId: null,
  /* v141: โปรโมชันตอนลงขาย (ไม่ใส่ก็ได้) · ส่วนลดสินค้าชิ้นนี้ หรือ ซื้อครบกี่ชิ้นลด (ทั้งร้าน) แบบเดียวกับหน้าร้านของฉัน */
  promo: 'none', prUnit: 'amount', prVal: '', prMin: '', promoId: null,
};
/* ตัวเลขสมมติในส่วน "ลองเลื่อนดู" แยกจากข้อมูลจริง ไม่ถูกนำไปลงขาย */
const LAB0 = {
  cq: 20, beP: 14, beQ: 10, myQ: 10, mDone: {},
  want: 30, myWant: null, diff: 5, myDiff: null, capChk: {}, myCq: 20, cP: null, cQ: null,
};

/* รูปสินค้าได้หลายรูป: รูปแรกคือรูปหลักที่ขึ้นในฟีด */
const MAXIMG = 6;
const syncImg = () => { S.d.img = S.d.imgs[0] || ''; };
const clone = (o) => JSON.parse(JSON.stringify(o));
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.d) {
      const d = { ...clone(BLANK), ...s.d, fit: { ...BLANK.fit, ...(s.d.fit || {}) } };
      if (!Array.isArray(d.imgs) || !d.imgs.length) d.imgs = d.img ? [d.img] : []; /* แผนเก่ามีรูปเดียว */
      d.img = d.imgs[0] || '';
      /* v86: จุดนัดรับเลือกได้หลายที่ แผนเก่าที่เป็นที่เดียว แปลงเป็นรายการ */
      if (!Array.isArray(d.place)) d.place = d.place ? [String(d.place)] : [];
      /* v81: ต้นทุนเหลือช่องเดียวต่อแบบ แผนเก่าที่ใส่หลายรายการ รวมเป็นตัวเลขเดียวให้ */
      const num = (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
      const r2 = (n) => Math.round(n * 100) / 100;
      if (d.vcU === '' && d.vc.length) {
        const v = d.vc.map((r) => { const p = num(r.paid), m = num(r.makes); return p != null && m > 0 ? p / m : null; }).filter((x) => x != null);
        if (v.length) d.vcU = String(r2(v.reduce((a, x) => a + x, 0)));
      }
      if (d.fcT === '' && d.fc.length) { const f = d.fc.reduce((a, r) => a + (num(r.paid) || 0), 0); if (f) d.fcT = String(r2(f)); }
      return { at: s.at || null, d, lab: { ...clone(LAB0), ...(s.lab || {}) }, ans: s.ans || {} };
    }
  } catch (e) { /* ignore */ }
  return { at: null, d: clone(BLANK), lab: clone(LAB0), ans: {} };
}
let S = load();
const UI = { toc: false, fold: {} };
/* v81: นักเรียนที่ผ่านการลงขายครั้งแรกแล้ว: เนื้อหาเรียนรู้พับเก็บไว้ (กดเปิดทวนได้) เหลือแค่ช่องกรอกและตัวช่วยคำนวณ */
const FOLD = () => !!(HOST && HOST.returning);
/* สรุปความคืบหน้า: หน้าภาพรวมของแอปอ่านค่านี้ไปแสดงสถานะของแต่ละขั้น */
function summary() {
  const miss = typeof missing === 'function' ? missing() : [];
  const by = {};
  miss.forEach(([go]) => { by[go] = (by[go] || 0) + 1; });
  const d = S.d;
  const started = !!(d.name.trim() || d.who.length || d.mode || d.vcU || d.fcT || d.price || d.qtyR || d.qtyP || d.dOpen || d.img || d.desc.trim());
  return { at: S.at, name: d.name.trim(), mode: d.mode, started, missing: by, total: miss.length, published: !!d.published, productId: d.productId || null };
}
function save() {
  try { S.sum = summary(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* quota */ }
  if (HOST && HOST.onSave) { try { HOST.onSave(S.sum); } catch (e) { /* ignore */ } }
}

function get(path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), S); }
function set(path, v) {
  const ks = path.split('.'); let o = S;
  ks.slice(0, -1).forEach((k) => { if (o[k] == null) o[k] = {}; o = o[k]; });
  o[ks[ks.length - 1]] = v;
}

/* ---------- ตัวช่วยทั่วไป ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
/* ช่องตัวเลข: พิมพ์ได้แค่ตัวเลข (รับเลขไทย ๐–๙ แล้วแปลงให้) ตัวหนังสือถูกกันไว้ตั้งแต่ตอนพิมพ์ */
const TH_NUM = { '๐': '0', '๑': '1', '๒': '2', '๓': '3', '๔': '4', '๕': '5', '๖': '6', '๗': '7', '๘': '8', '๙': '9' };
function numClean(s, int) {
  let o = '', dot = false;
  for (const ch of String(s ?? '')) {
    const c = TH_NUM[ch] || ch;
    if (c >= '0' && c <= '9') o += c;
    else if (c === '.' && !int && !dot) { o += '.'; dot = true; }
  }
  return o;
}
const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => (n == null || !Number.isFinite(n) ? '–' : r2(n).toLocaleString('th-TH', { maximumFractionDigits: 2 }));
const bt = (n) => (n == null || !Number.isFinite(n) ? '–' : `${fmt(n)} บาท`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sgnBt = (n) => (n < 0 ? `ขาดทุน ${fmt(-n)} บาท` : n === 0 ? 'เท่าทุนพอดี' : `กำไร ${fmt(n)} บาท`);
const sgnCls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');

const NM = () => S.d.name.trim() || 'สินค้าของเรา';
const MODE = { ready: 'ทำของไว้ก่อน แล้วค่อยขาย', pre: 'รับจองก่อน แล้วค่อยทำ' };
const MODE_SUB = { ready: 'ของพร้อมส่ง', pre: 'พรีออเดอร์' };

/* ---------- คณิตของแผน ---------- */
/* v81: นักเรียนคิดรวมเอง แล้วใส่ช่องเดียวต่อแบบ (ต้นทุนต่อชิ้น / ต้นทุนครั้งเดียว) */
function costs() {
  const V = num(S.d.vcU);
  const F = num(S.d.fcT) || 0;
  return { V, F };
}
/* จุดคุ้มทุน: ต้องขายกี่ชิ้นจึงได้เงินที่จ่ายไปคืน */
function beCalc(P, V, F) {
  if (P == null || V == null || F == null) return null;
  const c = r2(P - V);
  if (c <= 0) return { none: true, c };
  if (F <= 0) return { units: 0, c, exact: true };
  const x = F / c;
  return { units: Math.ceil(x - 1e-9), c, exact: Math.abs(x - Math.round(x)) < 1e-9 };
}
function beText(b) {
  if (!b) return '–';
  if (b.none) return 'ราคายังไม่สูงกว่าต้นทุนต่อชิ้น';
  if (b.units === 0) return 'ได้กำไรตั้งแต่ชิ้นแรก';
  return `ขายได้ ${b.units} ชิ้น`;
}
/* เงินที่เหลือ เมื่อทำ Q ชิ้น และมีคนอยากซื้อ D ชิ้น */
const outcome = (P, V, F, Q, D) => P * Math.min(Q, D) - V * Q - F;
function plan() {
  const c = costs(), P = num(S.d.price);
  const be = beCalc(P, c.V, c.V != null ? c.F : null);
  /* v82: รับจองเปิดวันที่แอดมินอนุมัติ (= วันที่ 1) เปิดไว้ open วัน แล้วเตรียมของ days วัน วันถัดไปคือวันนัดรับ
     วันจริงแอปคิดให้ตอนอนุมัติ ในปั้นร้านจึงพูดเป็น "วันที่ N นับจากวันที่อนุมัติ" */
  const open = num(S.d.dOpen);
  const openOk = open != null && open >= 1;
  const days = num(S.d.dPrep);
  const daysOk = days != null;
  const pickDay = openOk && daysOk ? open + days + 1 : null;
  return { ...c, P, be, open, openOk, days, daysOk, pickDay, qR: num(S.d.qtyR), qP: num(S.d.qtyP) };
}

/* ---------- วันที่ ---------- */
const DAY = 864e5;
const TODAY = (() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); })();
function parseD(s) { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : null; }
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const WD = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const WDL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const MO = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thd = (d) => `วัน${WDL[d.getDay()]}ที่ ${d.getDate()} ${MO[d.getMonth()]}`;

/* ---------- ไอคอนเส้น (แบบเดียวกับแอปจริง) ---------- */
const ic = (d, s = 20, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const P_ = {
  back: '<path d="m15 18-6-6 6-6"/>', chev: '<path d="m9 18 6-6-6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>',
  pkg: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  split: '<path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3"/><path d="m15 9 6-6"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  done: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  img: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  shop: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
  list: '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pen: '<path d="M21.17 6.81a1 1 0 0 0-3.98-3.98L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
};
const I = (k, s, w) => ic(P_[k], s, w);

/* ---------- ชิ้นส่วนหน้าจอ ---------- */
/* P = ส่วนที่วาดใหม่ทันทีเมื่อค่าเปลี่ยน โดยช่องที่กำลังพิมพ์ไม่หลุดโฟกัส */
const P = (name, html) => `<div data-part="${name}">${html}</div>`;
/* v130: ชื่อสินค้าไม่เกิน 20 ตัวอักษร (นับเฉพาะตัวที่กินที่ในบรรทัด สระบน-ล่างและวรรณยุกต์ไม่นับ)
   ให้อยู่บรรทัดเดียวบนการ์ดตลาดนัด บล็อกทุกใบสูงเท่ากัน — ชุดเดียวกับ src/lib/name-limit.js */
const NAME_CELLS = 20;
const MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/;
const cellsOf = (s) => [...String(s || '')].filter((c) => !MARK.test(c)).length;
function clipCells(s, max) { let n = 0, out = ''; for (const c of String(s || '')) { if (!MARK.test(c)) { if (n >= max) break; n += 1; } out += c; } return out; }
function limitCells(next, prev, max) {
  if (cellsOf(next) <= max || cellsOf(next) < cellsOf(prev)) return next;
  return cellsOf(prev) <= max ? clipCells(next, max) : prev;
}
function field(path, label, o = {}) {
  const v = get(path) ?? '';
  const text = o.type === 'text';
  const inp = o.area
    ? `<textarea data-k="${path}" data-t="s" rows="4" maxlength="${o.max || 400}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`
    : `<input type="${o.type === 'date' ? 'date' : 'text'}" ${text || o.type === 'date' ? '' : `inputmode="${o.int ? 'numeric' : 'decimal'}" autocomplete="off"`} data-k="${path}" data-t="${text || o.type === 'date' ? 's' : o.int ? 'i' : 'n'}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${o.max ? `maxlength="${o.max}"` : ''}${o.cells ? ` data-cells="${o.cells}"` : ''}>`;
  return `<label class="fld">${label ? `<span class="fl">${label}</span>` : ''}${o.hint ? `<span class="fh">${o.hint}</span>` : ''}<span class="fbox">${inp}${o.suf ? `<em>${o.suf}</em>` : ''}</span>${o.cells ? P(`n-${path}`, `<span class="fcount${cellsOf(v) > o.cells ? ' over' : ''}">${cellsOf(v)}/${o.cells} ตัวอักษร</span>`) : ''}</label>`;
}
function stepper(path, label, o = {}) {
  const v = get(path);
  const st = o.step || 1, mn = o.min ?? 0, mx = o.max ?? 9999;
  return `<div class="stp">${label ? `<span class="fl">${label}</span>` : ''}<div class="stp-box">
    <button type="button" data-step="${path}|${-st}|${mn}|${mx}" aria-label="ลด ${esc(label || '')}">${I('minus', 18)}</button>
    <span class="stp-in"><input type="text" inputmode="numeric" autocomplete="off" data-k="${path}" data-t="i" data-max="${mx}" value="${esc(v ?? '')}" placeholder="–" aria-label="${esc(label || '')}">${o.suf ? `<em>${o.suf}</em>` : ''}</span>
    <button type="button" data-step="${path}|${st}|${mn}|${mx}" aria-label="เพิ่ม ${esc(label || '')}">${I('plus', 18)}</button></div></div>`;
}
/* แถบเลื่อน: อยู่ในกล่องเดียวกับภาพที่มันเปลี่ยนเสมอ */
const rangePct = (v, a, b) => `${(((v - a) / Math.max(b - a, 1)) * 100).toFixed(1)}%`;
function slider(path, label, min, max, step, outFn, val) {
  const v = clamp(Number(val ?? get(path)) || 0, min, max);
  return `<label class="sld"><span class="sld-h"><span>${label}</span>${P(`o-${path}`, `<output>${outFn(v)}</output>`)}</span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-k="${path}" data-t="r" aria-label="${esc(label)}" style="--p:${rangePct(v, min, max)}">
    <span class="sld-e"><span>${outFn(min)}</span><span>${outFn(max)}</span></span></label>`;
}
/* ตัวเลือกสองทาง */
function seg(path, opts) {
  const v = get(path);
  return `<div class="seg" role="group">${opts.map(([val, t]) => `<button type="button" class="${v != null && String(v) === String(val) ? 'on' : ''}" data-set="${path}" data-v="${esc(val)}">${t}</button>`).join('')}</div>`;
}
function adder(path, xpath, ph, single) {
  return `<div class="adder"><input type="text" data-addin="${xpath}" placeholder="${esc(ph || 'พิมพ์เพิ่มเอง')}" maxlength="40" aria-label="${esc(ph || 'พิมพ์เพิ่มเอง')}"><button type="button" class="btn-g" data-add="${path}|${xpath}|${single}">เพิ่ม</button></div>`;
}
const box = (on) => `<span class="box">${on ? I('check', 14, 3) : ''}</span>`;
/* ตัวเลือกหลายข้อ พร้อมคำอธิบาย และเพิ่มเองได้ */
function rowsMulti(path, opts, xpath, ph) {
  const sel = get(path) || [], x = get(xpath) || [];
  const row = (t, sub, mine) => `<button type="button" class="ropt ${sel.includes(t) ? 'on' : ''}" data-multi="${path}" data-v="${esc(t)}">${box(sel.includes(t))}<span class="ropt-t"><span class="t1">${esc(t)}</span>${sub ? `<span class="t2">${sub}</span>` : ''}</span>${mine ? `<span class="ropt-x" data-del="${xpath}|${esc(t)}|${path}" role="button" aria-label="ลบ ${esc(t)}">${I('x', 16)}</span>` : ''}</button>`;
  return `<div class="ropts">${opts.map(([t, s]) => row(t, s, false)).join('')}${x.map((t) => row(t, 'เพิ่มเอง', true)).join('')}</div>${adder(path, xpath, ph, 0)}`;
}
function chipsMulti(path, opts, xpath, ph) {
  const sel = get(path) || [], x = get(xpath) || [];
  const fixed = opts.map((t) => `<button type="button" class="chip ${sel.includes(t) ? 'on' : ''}" data-multi="${path}" data-v="${esc(t)}">${esc(t)}</button>`);
  const mine = x.map((t) => `<span class="chip-x ${sel.includes(t) ? 'on' : ''}"><button type="button" data-multi="${path}" data-v="${esc(t)}">${esc(t)}</button><button type="button" class="x" data-del="${xpath}|${esc(t)}|${path}" aria-label="ลบ ${esc(t)}">${I('x', 14)}</button></span>`);
  return `<div class="chips">${fixed.join('')}${mine.join('')}</div>${adder(path, xpath, ph, 0)}`;
}
function chipsOne(path, opts, xpath, ph) {
  const v = get(path), x = get(xpath) || [];
  const one = (t, mine) => (mine
    ? `<span class="chip-x ${v === t ? 'on' : ''}"><button type="button" data-set="${path}" data-v="${esc(t)}">${esc(t)}</button><button type="button" class="x" data-del="${xpath}|${esc(t)}|${path}" aria-label="ลบ ${esc(t)}">${I('x', 14)}</button></span>`
    : `<button type="button" class="chip ${v === t ? 'on' : ''}" data-set="${path}" data-v="${esc(t)}">${esc(t)}</button>`);
  return `<div class="chips">${opts.map((t) => one(t, false)).join('')}${x.map((t) => one(t, true)).join('')}</div>${adder(path, xpath, ph, 1)}`;
}
/* ข้อความอ่านอย่างเดียว */
const note = (t) => `<div class="note">${I('bulb', 18)}<p>${t}</p></div>`;
const warn = (t) => `<div class="warn">${I('alert', 18)}<p>${t}</p></div>`;
const good = (t) => `<div class="good">${I('done', 18)}<p>${t}</p></div>`;
const stat = (l, v, cls = '') => `<div class="stat ${cls}"><span>${l}</span><b>${v}</b></div>`;
/* โครงของทุกเรื่อง: ส่วนสอน (บน) → กรอบ "ของเรา" (ล่าง สีเขียวมะนาว)
   ตัวอย่างในส่วนสอนอยู่ในกล่องสีฟ้า ติดป้าย "ตัวอย่าง" เสมอ จะได้ไม่สับสนกับข้อมูลของเรา */
/* หัวข้อ + ย่อหน้าเกริ่นของแต่ละขั้น รวมอยู่ในการ์ดเกริ่นสีม่วงอ่อน ให้เด่นเป็นสิ่งแรกที่อ่าน */
function learn(title, inner) {
  const m = inner.match(/^\s*((?:<p class="lead">[\s\S]*?<\/p>\s*)+)/);
  const intro = m ? m[1] : '', rest = m ? inner.slice(m[0].length) : inner;
  const body = `<section class="learn"><div class="intro"><span class="pill pl">${I('book', 13)}เรียนรู้</span><h2>${title}</h2>${intro}</div>${typeof storyCard === 'function' ? storyCard() : ''}${rest}</section>`;
  if (!FOLD()) return body;
  return `<details class="learn-fold" data-fold="${esc(S.at)}" ${UI.fold[S.at] ? 'open' : ''}><summary>${I('book', 16)}<span>ทวนเนื้อหา: ${title}</span>${I('chev', 18)}</summary>${body}</details>`;
}
const mine = (title, inner) => `<section class="mine"><div class="sh"><span class="pill po">${I('pen', 13)}ของเรา</span><h2>${title}</h2></div>${inner}</section>`;
const exBox = (title, inner, sub = 'ตัวเลขสมมติ ลองเลื่อนดูได้ ไม่ใช่ข้อมูลของเรา') => `<div class="ex"><div class="ex-h"><span class="pill pe">ตัวอย่าง</span><span class="ex-t">${title}</span></div><p class="ex-s">${sub}</p>${inner}</div>`;
const calcBox = (title, sub, inner) => `<div class="ex calc"><div class="ex-h"><span class="pill pc">${I('tag', 13)}ตัวช่วยคำนวณ</span><span class="ex-t">${title}</span></div>${sub ? `<p class="ex-s">${sub}</p>` : ''}${inner}</div>`;
const art = (k, tint, cls = '') => `<span class="art ${tint} ${cls}" aria-hidden="true">${ART[k]}</span>`;

/* ---------- ภาพประกอบเล็ก ๆ: อยู่ใน art.js (ใช้ร่วมกับแอปหลัก) ---------- */
const ART = window.EM_ART;

/* ---------- กราฟ (SVG) ---------- */
function niceStep(raw) { if (raw <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function niceMax(v, n = 4) { if (!(v > 0)) return 1; const s = niceStep(v / n); return Math.ceil(v / s - 1e-9) * s; }
const tnum = (v) => (Math.abs(v) < 1e-9 ? '0' : (v < 0 ? '−' : '') + Math.abs(r2(v)).toLocaleString('th-TH'));
const pl = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
/* v129: กราฟวาดใหม่ให้อ่านง่ายและนุ่มขึ้น
   - โครงของ SVG คงที่ทุกครั้ง (ส่วนที่ไม่ใช้ = รูปร่างแบน หรือ opacity 0) shell.js จึงค่อย ๆ ขยับของเดิมไปค่าใหม่ แทนการวาดทับ
   - เส้นใต้ศูนย์สีแดง เหนือศูนย์สีเขียว พื้นที่ขาดทุน/กำไรสีอ่อน เส้นตารางจาง ตัวเลขแกนสีเทา
   - จุดที่ลากได้เป็นปุ่มกลมใหญ่มีวงอ่อนรอบ จุดคุ้มทุนยังเป็นวงกลมสีเขียวเหมือนเดิม */
const GW = 340, GH = 224, GL = 44, GR = 14, GT = 22, GB = 34;
function chart(o) {
  const W = GW, H = GH, L = GL, R = GR, T = GT, B = GB;
  const x0 = o.xMin || 0, x1 = o.xMax, y0 = o.yMin || 0, y1 = o.yMax;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const xs = niceStep((x1 - x0) / (o.xn || 5)), ys = niceStep((y1 - y0) / (o.yn || 4));
  let g = '', xt = '';
  for (let v = Math.ceil(y0 / ys - 1e-9) * ys; v <= y1 + 1e-9; v += ys) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="${Math.abs(v) < 1e-9 ? 'g0' : 'g'}"/><text x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" class="ty">${tnum(v)}</text>`;
  for (let v = Math.ceil(x0 / xs - 1e-9) * xs; v <= x1 + 1e-9; v += xs) xt += `<text x="${X(v).toFixed(1)}" y="${H - B + 18}" class="tx">${tnum(v)}</text>`;
  const z = Y(Math.min(Math.max(0, y0), y1)).toFixed(1), pw = W - L - R;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(o.label || '')}"><defs>
    <clipPath id="cp-${o.id}"><rect x="${L}" y="${T}" width="${pw}" height="${H - T - B}"/></clipPath>
    <clipPath id="cu-${o.id}"><rect x="${L}" y="${T - 12}" width="${pw}" height="${(z - T + 12).toFixed(1)}"/></clipPath>
    <clipPath id="cd-${o.id}"><rect x="${L}" y="${z}" width="${pw}" height="${(H - B + 12 - z).toFixed(1)}"/></clipPath></defs>
    <g class="grid">${g}</g><g class="xts">${xt}</g>
    <text x="${W - R}" y="${H - 2}" class="tl" text-anchor="end">${o.xl || ''}</text><text x="4" y="12" class="tl">${o.yl || ''}</text>
    <g clip-path="url(#cp-${o.id})">${o.draw(X, Y, o.id)}</g>${o.over ? o.over(X, Y) : ''}</svg>`;
}
const dragWrap = (path, min, max, inner) => `<div class="drag" data-drag="${path}" data-min="${min}" data-max="${max}" data-x0="${GL}" data-x1="${GW - GR}" data-vw="${GW}">${inner}</div>`;

/* กราฟเดียวของเรื่องราคา: ขายได้กี่ชิ้น แล้วเหลือเงินเท่าไร
   เส้นอยู่ใต้ศูนย์ = ยังขาดทุน เส้นตัดศูนย์ = คืนทุน เส้นอยู่เหนือศูนย์ = กำไร */
const Q_MAX = 50;
const f1 = (v) => v.toFixed(1);
function profitChart(id, P0, V, F, q, qMax) {
  const c = P0 - V, pf = (x) => c * x - F;
  const span = Math.max(F, Math.abs(c) * qMax * 0.5, 10);
  const yMax = niceMax(Math.max(pf(qMax), span * 0.6), 3), yMin = -niceMax(Math.max(-pf(qMax), F, span * 0.4), 3);
  const xb = c > 0 ? F / c : Infinity;
  const b = beCalc(P0, V, F);
  const hasLoss = F > 0 || c < 0;
  const showBe = !!(b && !b.none && b.units > 0 && xb <= qMax);
  return chart({ id, xMax: qMax, yMin, yMax, yn: 5, xl: 'ขายได้กี่ชิ้น', yl: 'เงินที่ได้', label: 'กราฟเงินที่ได้ ตามจำนวนชิ้นที่ขายได้',
    draw: (X, Y, cid) => {
      const xe = hasLoss ? Math.min(xb, qMax) : 0, xg = Math.min(xb, qMax);
      const y0 = f1(Y(0)), line = `M${f1(X(0))} ${f1(Y(pf(0)))}L${f1(X(qMax))} ${f1(Y(pf(qMax)))}`;
      const qq = q == null ? 0 : q;
      return `<path class="a-loss" d="M${f1(X(0))} ${y0}L${f1(X(0))} ${f1(Y(hasLoss ? pf(0) : 0))}L${f1(X(xe))} ${f1(Y(hasLoss ? pf(xe) : 0))}L${f1(X(xe))} ${y0}Z"/>`
        + `<path class="a-gain" d="M${f1(X(xg))} ${y0}L${f1(X(qMax))} ${f1(Y(xb < qMax ? pf(qMax) : 0))}L${f1(X(qMax))} ${y0}Z"/>`
        + `<line class="vl" x1="${f1(X(qq))}" x2="${f1(X(qq))}" y1="${f1(Y(yMax))}" y2="${f1(Y(yMin))}" opacity="${q == null ? 0 : 1}"/>`
        + `<path class="ln dn" clip-path="url(#cd-${cid})" d="${line}"/><path class="ln up" clip-path="url(#cu-${cid})" d="${line}"/>`;
    },
    over: (X, Y) => {
      const lossOn = hasLoss && Math.min(xb, qMax) > qMax * 0.16, gainOn = xb < qMax * 0.8;
      const qq = q == null ? 0 : q, v = pf(qq);
      const kx = f1(X(qq)), ky = f1(Y(clamp(v, yMin, yMax)));
      const bx = Number.isFinite(xb) ? Math.min(xb, qMax) : qMax, far = X(bx) > 150;
      /* จุดของตัวเลื่อนวาดก่อน จุดคืนทุนสีเขียวจะได้อยู่บนสุดเสมอ */
      return `<g class="over"><text class="zone loss" x="${f1(X(0) + 8)}" y="${f1(Y(0) + 17)}" opacity="${lossOn ? 1 : 0}">ขาดทุน</text>`
        + `<text class="zone gain" x="${f1(X(qMax) - 8)}" y="${f1(Y(0) - 9)}" text-anchor="end" opacity="${gainOn ? 1 : 0}">กำไร</text>`
        + `<g class="kn ${v > 0 ? 'up' : v < 0 ? 'dn' : 'zero'}" opacity="${q == null ? 0 : 1}"><circle class="pt-h" cx="${kx}" cy="${ky}" r="15"/><circle class="pt" cx="${kx}" cy="${ky}" r="8"/></g>`
        + `<circle class="be" cx="${f1(X(bx))}" cy="${f1(Y(0))}" r="6.5" opacity="${showBe ? 1 : 0}"/>`
        + `<text class="lb" x="${f1(X(bx) + (far ? -12 : 12))}" y="${f1(Y(0) + (far ? -12 : 20))}" text-anchor="${far ? 'end' : 'start'}" opacity="${showBe ? 1 : 0}">${showBe ? `คืนทุนที่ ${b.units} ชิ้น` : ''}</text></g>`;
    } });
}
const pMaxOf = (V) => Math.max(30, Math.ceil((V * 3) / 5) * 5);
const qMaxOf = (be) => (be && !be.none && be.units > Q_MAX * 0.85 ? niceMax(be.units * 1.3, 5) : Q_MAX);

/* ทำไว้ Q ชิ้น มีคนอยากซื้อ D ชิ้น: ของเหลือ (ขาดทุนจริง) กับขายขาด (ค่าเสียโอกาส) */
function caseLab(P0, V, F, Q, D, top, who = '') {
  const sold = Math.min(Q, D), left = Q - sold, miss = D - sold, c = r2(P0 - V);
  const waste = r2(left * V), lost = r2(miss * Math.max(c, 0));
  const w = (n) => `${((n / top) * 100).toFixed(2)}%`;
  const bars = `<div class="bars">
    <div class="bar-r"><span class="bar-l">${who ? `${who}ทำ` : 'ทำไว้'}</span><div class="bar-t"><i class="sold" style="width:${w(sold)}"></i><i class="left" style="width:${w(left)}"></i></div><span class="bar-n">${Q}</span></div>
    <div class="bar-r"><span class="bar-l">คนอยากซื้อ</span><div class="bar-t"><i class="sold" style="width:${w(sold)}"></i><i class="miss" style="width:${w(miss)}"></i></div><span class="bar-n">${D}</span></div>
    <div class="bar-k">${left ? `<span><i class="left"></i>ทำเกิน ${left} (ของเหลือ)</span>` : ''}${miss ? `<span><i class="miss"></i>ทำขาด ${miss} (ไม่มีของให้)</span>` : ''}</div></div>`;
  const tile = (cls, on, head, name, line, val) => `<div class="case ${cls} ${on ? 'on' : 'off'}"><p class="case-k">${head}</p><p class="case-n">${name}</p><p class="case-l">${line}</p><p class="case-v">${val}</p></div>`;
  return `${bars}<div class="cases">
    ${tile('waste', left > 0, 'ทำเกิน', 'ขาดทุนจากของเหลือ', left > 0 ? `${who || ''}ทำเกิน ${left} ชิ้น ของเหลือ ค่าวัตถุดิบที่จ่ายไปไม่ได้คืน` : 'ไม่ได้ทำเกิน ของไม่เหลือ', left > 0 ? `เสียไป ${fmt(waste)} บาท` : '0 บาท')}
    ${tile('miss', miss > 0, 'ทำขาด', 'ค่าเสียโอกาส', miss > 0 ? `${who || ''}ทำขาด ${miss} ชิ้น มีคนอยากซื้อแต่ไม่มีของให้` : 'ไม่ได้ทำขาด ทุกคนได้ของ', miss > 0 ? `พลาดกำไร ${fmt(lost)} บาท` : '0 บาท')}</div>`;
}
