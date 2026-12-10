'use strict';
/* โครงหน้า การวาด และเหตุการณ์ */

/* ---------- รายการหน้าจอ: หนึ่งขั้นหนึ่งหน้า ---------- */
let CH_TOTAL = 6;
function screens() {
  const order = ['p', 'c', 'q', 'n', 'L', 'R'];
  order.forEach((k, i) => { CH[k].n = i + 1; });
  CH_TOTAL = order.length;
  return [
    { id: 's-prod', ch: 'p', kind: 'apply', body: sProd },
    { id: 's-cost', ch: 'c', kind: 'apply', body: sCost },
    { id: 's-price', ch: 'q', kind: 'apply', body: sPrice },
    { id: 's-qty', ch: 'n', kind: 'apply', body: sQty },
    { id: 's-ad', ch: 'L', kind: 'apply', body: sAd },
    { id: 's-review', ch: 'R', kind: 'review', body: sReview },
  ];
}
/* หน้าเดิมของรอบก่อน ๆ ย้ายมาอยู่หน้าใหม่ที่รวมเรื่องเดียวกันไว้ */
const OLD_IDS = [[/^(home|cv-1|cv-2|c1-|c2-)/, 's-prod'], [/^(cv-3|c3-)/, 's-cost'], [/^(cv-4|c4-)/, 's-price'], [/^(cv-5|c5|cv-6|c6)/, 's-qty'], [/^(cv-L|cL-)/, 's-ad'], [/^cR-/, 's-review']];
function curIdx(L) {
  const o = OLD_IDS.find(([re]) => re.test(S.at || ''));
  if (o) S.at = o[1];
  const i = L.findIndex((s) => s.id === S.at);
  return i < 0 ? 0 : i;
}

/* ---------- รายการขั้น (แผ่น "ทุกขั้น") ---------- */
function stepList(L, cur) {
  const miss = missing();
  return `<div class="card list steps">${L.map((sc) => {
    const c = CH[sc.ch];
    const need = sc.ch === 'R' ? miss.length : miss.filter(([go]) => go === sc.id).length;
    const done = sc.ch === 'R' ? !!S.d.published : !need;
    const state = sc.ch === 'R' ? (S.d.published ? 'ลงขายแล้ว' : need ? `ยังขาด ${need} อย่าง` : 'พร้อมลงขาย') : need ? `ยังขาด ${need} อย่าง` : 'ใส่ครบแล้ว';
    return `<button type="button" class="step ${cur === sc.ch ? 'cur' : ''} ${done ? 'done' : need ? 'need' : ''}" data-go="${sc.id}"><span class="step-i">${done ? I('check', 18, 2.6) : I(c.ic, 18)}</span><span class="step-t"><span class="t1">${c.n}. ${c.t}</span><span class="t2">${state}</span></span>${I('chev', 18)}</button>`;
  }).join('')}</div>`;
}

/* ---------- โครงหน้า ---------- */
/* v106: เปิดในแอป ปุ่ม "ทุกขั้น" = กลับไปหน้าภาพรวมปั้นร้าน (ขั้นที่ 1–6 แบบไอคอน) แทนแผ่นรายการขั้น (บันทึกที่ใส่ไว้ก่อนออก) */
/* v132: ไอคอนประจำขั้น ชุดเดียวกับหน้า "เพิ่มสินค้าใหม่" (src/lib/setup-flow.js) ให้รู้ว่าอยู่ขั้นไหน */
const STEP_ART = { p: ['bag', 't-lime'], c: ['flour', 't-tan'], q: ['coin', 't-amb'], n: ['box', 't-amb'], L: ['camera', 't-vio'], R: ['clip', 't-sky'] };
function topBar(L, i) {
  const sc = L[i], c = CH[sc.ch];
  const pct = (c.n / CH_TOTAL) * 100;
  /* v141: ในแอป ปุ่มบนซ้าย = กลับไปหน้าเพิ่มสินค้าใหม่ (บันทึกที่กรอกไว้ก่อน) · ย้อนทีละขั้นใช้ปุ่ม "ย้อนกลับ" ด้านล่าง */
  const back = HOST ? `<button type="button" class="icon-btn" data-exit aria-label="กลับไปหน้าเพิ่มสินค้าใหม่">${I('back', 22)}</button>`
    : UI.ret && UI.ret !== sc.id ? `<button type="button" class="icon-btn" data-goret aria-label="กลับไปหน้าตรวจแผน">${I('back', 22)}</button>`
    : `<button type="button" class="icon-btn" data-nav="prev" aria-label="ย้อนกลับ" ${i === 0 ? 'disabled' : ''}>${I('back', 22)}</button>`;
  return `<header class="top"><div class="top-row">${back}
    ${STEP_ART[sc.ch] ? art(STEP_ART[sc.ch][0], STEP_ART[sc.ch][1], 'top-art') : ''}<div class="top-title"><small>ขั้นที่ ${c.n} จาก ${CH_TOTAL}</small><span>${c.t}</span></div><button type="button" class="toc-btn" ${HOST ? 'data-exit' : 'data-toc'}>${I('list', 16)}<span>ทุกขั้น</span></button></div>
    ${dashes(L, i)}</header>`;
}
/* v139: แถบความคืบหน้า = 6 ขีดแยกกัน กดกระโดดไปขั้นนั้นได้ · เขียว = ใส่ครบ · แดง = ยังขาดข้อมูลที่ต้องใส่ · เทา = ยังไม่ได้เริ่ม */
function dashes(L, i) {
  const miss = missing();
  const seen = S.lab.seen || {};
  return `<nav class="dashes" aria-label="ขั้นทั้งหมด">${L.map((sc, j) => {
    const c = CH[sc.ch];
    const need = sc.ch === 'R' ? miss.length : miss.filter(([go]) => go === sc.id).length;
    const started = j === i || seen[sc.id];
    const st = sc.ch === 'R' && S.d.published ? 'ok' : !started ? 'off' : need ? 'need' : 'ok';
    const label = `ขั้นที่ ${c.n} ${c.t}: ${st === 'ok' ? 'ใส่ครบแล้ว' : st === 'need' ? `ยังขาด ${need} อย่าง` : 'ยังไม่ได้เริ่ม'}`;
    return `<button type="button" class="dash is-${st}${j === i ? ' is-cur' : ''}" data-go="${sc.id}" aria-label="${label}" ${j === i ? 'aria-current="step"' : ''}><i></i></button>`;
  }).join('')}</nav>`;
}
function footer(L, i) {
  const sc = L[i];
  if (sc.kind === 'review') {
    if (S.d.published && HOST) return '<footer class="foot"><button type="button" class="btn" data-openshop>ไปที่ร้านของฉัน</button><div class="btn-row foot-2"><button type="button" class="btn line" data-reset>ลงขายสินค้าชิ้นใหม่</button><button type="button" class="btn line" data-undone>แก้แผนของสินค้านี้</button></div></footer>';
    if (S.d.published) return '<footer class="foot"><div class="btn-row"><button type="button" class="btn line" data-reset>เริ่มใหม่</button><button type="button" class="btn" data-undone>กลับไปแก้แผน</button></div></footer>';
    const m = missing();
    return `<footer class="foot">${P('foot', `<div class="foot-nav">${backBtn()}<button type="button" class="btn" data-publish ${m.length ? 'disabled' : ''}>${m.length ? `ยังขาดอีก ${m.length} อย่าง` : S.d.productId ? 'บันทึกและลงขายอีกครั้ง' : 'ลงขาย'}</button></div>`)}</footer>`;
  }
  const mine = missing().filter(([go]) => go === sc.id).map(([, t]) => t);
  /* มาจากหน้าตรวจแผน: กลับไปหน้าตรวจแผนได้ทันที ไม่ต้องกดต่อไปจนครบ */
  if (UI.ret && UI.ret !== sc.id) {
    const note2 = mine.length ? `<p class="foot-note need">${I('alert', 15, 2.4)}ยังไม่ได้ใส่ ${mine.join(' และ ')}</p>` : `<p class="foot-note done">${I('check', 15, 3)}หน้านี้ใส่ครบแล้ว</p>`;
    return `<footer class="foot">${P('foot', `${note2}<button type="button" class="btn" data-goret>${I('back', 18, 2.4)}กลับไปหน้าตรวจแผน</button>`)}</footer>`;
  }
  const note = mine.length ? `<p class="foot-note need">${I('alert', 15, 2.4)}ยังไม่ได้ใส่ ${mine.join(' และ ')} ไปต่อก่อนได้ แล้วค่อยกลับมาใส่</p>` : '';
  const label = L[i + 1] && L[i + 1].kind === 'review' ? 'ไปตรวจแผน' : `ต่อไป: ${CH[L[i + 1].ch].t}`;
  return `<footer class="foot">${P('foot', `${note}<div class="foot-nav">${i > 0 ? backBtn() : ''}<button type="button" class="btn" data-nav="next">${label}</button></div>`)}</footer>`;
}
/* v139: ปุ่ม "ย้อนกลับ" ข้างปุ่ม "ต่อไป" ทุกขั้น (ขั้นแรกมีแค่ปุ่มต่อไป) */
const backBtn = () => `<button type="button" class="btn line foot-back" data-nav="prev">${I('back', 18, 2.4)}ย้อนกลับ</button>`;
function tocSheet(L, i) {
  return `<div class="ov" data-toc-bg><div class="sheet" role="dialog" aria-label="ทุกขั้น"><div class="sh-h"><span>ทั้ง ${CH_TOTAL} ขั้น</span><button type="button" class="icon-btn" data-toc aria-label="ปิด">${I('x', 20)}</button></div>
    ${stepList(L, L[i].ch)}<div class="toc-foot">${HOST ? '<button type="button" class="link" data-exit>กลับไปหน้าภาพรวม</button>' : '<span></span>'}<button type="button" class="link" data-reset>ล้างข้อมูล แล้วเริ่มใหม่</button></div></div></div>`;
}
function shell() {
  const L = screens(), i = curIdx(L), sc = L[i];
  S.at = sc.id;
  if (!(S.lab.seen || {})[sc.id]) S.lab.seen = { ...(S.lab.seen || {}), [sc.id]: 1 };
  return `${topBar(L, i)}<main class="scr">${sc.body()}</main>${footer(L, i)}${UI.toc ? tocSheet(L, i) : ''}`;
}

/* ---------- วาดหน้าจอ ---------- */
const app = document.getElementById('app');
/* จอกว้าง (กรอบจอ) เลื่อนใน #app / จอแคบ เลื่อนทั้งหน้า */
const framed = () => matchMedia('(min-width:480px)').matches;
const scY = () => (framed() ? app.scrollTop : window.scrollY);
const scTo = (y) => (framed() ? app.scrollTo(0, y) : window.scrollTo(0, y));
function render(top) {
  const y = scY();
  app.innerHTML = shell();
  scTo(top ? 0 : y);
  save();
}
/* v129: ปรับของเดิมให้ตรงกับของใหม่ (ไม่แทนที่ทั้งก้อน) — แถบยาวขึ้นลงด้วย CSS transition
   ตัวเลขพิกัดใน SVG (เส้น จุด พื้นที่) ค่อย ๆ ไหลไปค่าใหม่ด้วย requestAnimationFrame
   โครงไม่ตรงกันที่ชั้นไหน ค่อยแทนที่เฉพาะชั้นนั้น */
const NUM = /-?\d*\.?\d+/g;
const TWEEN = new Set(['d', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'width', 'height', 'opacity']);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tw = new Map();
let twRaf = 0;
const ease = (t) => 1 - Math.pow(1 - t, 3);
function tweenAttr(el, k, to) {
  let m = tw.get(el);
  if (m && m[k] && m[k].to === to) return;
  const from = el.getAttribute(k) || '';
  const a = from.match(NUM), b = to.match(NUM);
  if (calm() || !a || !b || a.length !== b.length || from.replace(NUM, '#') !== to.replace(NUM, '#')) { if (m) delete m[k]; el.setAttribute(k, to); return; }
  if (!m) tw.set(el, (m = {}));
  m[k] = { a: a.map(Number), b: b.map(Number), to, t0: performance.now(), dur: drag ? 140 : 260 };
  if (!twRaf) twRaf = requestAnimationFrame(twStep);
}
function twStep(now) {
  twRaf = 0;
  tw.forEach((m, el) => {
    Object.keys(m).forEach((k) => {
      const o = m[k], p = Math.min(1, (now - o.t0) / o.dur), e = ease(p);
      let i = 0;
      el.setAttribute(k, p >= 1 ? o.to : o.to.replace(NUM, () => { const v = o.a[i] + (o.b[i] - o.a[i]) * e; i += 1; return v.toFixed(2); }));
      if (p >= 1) delete m[k];
    });
    if (!el.isConnected || !Object.keys(m).length) tw.delete(el);
  });
  if (tw.size) twRaf = requestAnimationFrame(twStep);
}
function syncAttrs(x, y) {
  const svg = x instanceof SVGElement;
  [...x.attributes].forEach((at) => { if (!y.hasAttribute(at.name)) x.removeAttribute(at.name); });
  [...y.attributes].forEach((at) => {
    const m = tw.get(x), pending = m && m[at.name];
    if (pending ? pending.to === at.value : x.getAttribute(at.name) === at.value) return;
    if (svg && TWEEN.has(at.name)) tweenAttr(x, at.name, at.value);
    else x.setAttribute(at.name, at.value);
  });
}
function morph(a, b) {
  const an = a.childNodes, bn = b.childNodes;
  let same = an.length === bn.length;
  for (let i = 0; same && i < bn.length; i++) same = an[i].nodeName === bn[i].nodeName;
  if (!same) { a.innerHTML = b.innerHTML; return; }
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (y.nodeType === 1) {
      /* ช่องที่กำลังพิมพ์ / แถบที่กำลังลาก ห้ามแตะ */
      if (x === document.activeElement && x.matches('input, textarea')) continue;
      if (x === sliding) continue;
      syncAttrs(x, y);
      if (x.innerHTML !== y.innerHTML) morph(x, y);
    } else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
  }
}
/* วาดเฉพาะส่วนที่เปลี่ยน เพื่อให้ช่องที่กำลังพิมพ์และแถบที่กำลังลากไม่สะดุด */
let sliding = null;
function refresh() {
  const tmp = document.createElement('div');
  tmp.innerHTML = shell();
  app.querySelectorAll('[data-part]').forEach((el) => {
    const n = tmp.querySelector(`[data-part="${el.dataset.part}"]`);
    if (el.contains(document.activeElement) && document.activeElement.matches('input, textarea')) return;
    /* v82: แถบเลื่อนที่กำลังลากอยู่ (มือถือไม่ focus แถบเลื่อน) ห้ามวาดทับ ไม่อย่างนั้นลากไม่ได้ กดได้อย่างเดียว */
    if (sliding && el.contains(sliding)) return;
    if (n && n.innerHTML !== el.innerHTML) morph(el, n);
  });
  app.querySelectorAll('[data-k]').forEach((inp) => {
    if (inp === document.activeElement || inp === sliding) return;
    const v = get(inp.dataset.k);
    if (inp.type === 'range' && v == null) return;
    const s = v == null ? '' : String(v);
    if (inp.value !== s) inp.value = s;
    if (inp.type === 'range') inp.style.setProperty('--p', rangePct(Number(inp.value), Number(inp.min), Number(inp.max)));
  });
  save();
}
function go(id, o = {}) {
  S.at = id; UI.toc = false; UI.ret = o.ret || null;
  render(true);
  if (o.focus) {
    const el = app.querySelector(o.focus);
    if (el) {
      const r = el.getBoundingClientRect();
      const vt = framed() ? app.getBoundingClientRect().top : 0, vh = framed() ? app.clientHeight : window.innerHeight;
      scTo(Math.max(0, scY() + r.top - vt - vh * 0.3));
      const blk = el.closest('.card, .ropts, .adds, .fld, .stp') || el;
      blk.classList.add('flash'); setTimeout(() => blk.classList.remove('flash'), 1600);
      if (el.matches('input:not([type=date]), textarea')) el.focus({ preventScroll: true });
    }
  }
}
function nav(dir) {
  const L = screens(), i = curIdx(L), j = clamp(i + dir, 0, L.length - 1);
  if (j !== i) go(L[j].id);
}
/* กติกาหลังค่าถูกเปลี่ยน */
function afterSet(k) {
  if (k === 'lab.beP') tickMissions();
  if (k === 'd.qtyR') S.lab.myDiff = null;
  /* ขั้น 3: พิมพ์ราคาขายเอง กราฟในตัวช่วยคำนวณขยับตามราคานั้นทันที */
  if (k === 'd.price') { const p = num(S.d.price); S.lab.cP = p != null && p > 0 ? p : null; }
  if (k === 'd.dStart' || k === 'd.dEnd' || k === 'd.dShip') calSync(k);
  if (k === 'lab.calPick') { const path = { start: 'd.dStart', end: 'd.dEnd', ship: 'd.dShip' }[S.lab.calPick]; const v = path && get(path); if (v) S.lab.calMon = v.slice(0, 7); }
}

/* ---------- เหตุการณ์ ---------- */
/* พิมพ์ภาษาไทย: ระหว่างที่ระบบพิมพ์ยังประกอบตัวอักษรอยู่ (composition) ห้ามวาดหน้าจอใหม่ ไม่อย่างนั้นสระและวรรณยุกต์จะหลุดหรือซ้ำ */
/* จำว่าเปิดเนื้อหาที่พับไว้ของหน้าไหนอยู่ (วาดหน้าใหม่แล้วยังเปิดค้าง) */
app.addEventListener('toggle', (e) => { const t = e.target; if (t && t.matches && t.matches('details[data-fold]')) UI.fold[t.dataset.fold] = t.open; }, true);
let composing = false;
function onField(t) {
  const k = t.dataset && t.dataset.k;
  if (!k) return;
  let v = t.value;
  if (t.dataset.t === 'n' || t.dataset.t === 'i') {
    const c = numClean(v, t.dataset.t === 'i');
    if (c !== v) { if (numClean(v.replace(/[๐-๙]/g, '0'), t.dataset.t === 'i').length !== v.length) noNum(t); t.value = c; try { t.setSelectionRange(c.length, c.length); } catch (x) { /* */ } }
    v = c;
    if (t.dataset.t === 'i' && v !== '' && t.dataset.max && Number(v) > Number(t.dataset.max)) { v = t.dataset.max; t.value = v; }
  }
  if (t.dataset.cells) {
    const c = limitCells(v, get(k), Number(t.dataset.cells));
    if (c !== v) { t.value = c; try { t.setSelectionRange(c.length, c.length); } catch (x) { /* */ } v = c; }
  }
  set(k, t.dataset.t === 'r' ? Number(v) : v);
  if (t.type === 'range') t.style.setProperty('--p', rangePct(Number(t.value), Number(t.min), Number(t.max)));
  afterSet(k);
  refresh();
}
/* ช่องตัวเลข: กันตัวหนังสือตั้งแต่ตอนกดพิมพ์ แล้วบอกว่าใส่ได้แค่ตัวเลข */
function noNum(t) {
  const w = t.closest('.fld, .stp');
  if (!w || w.querySelector('.nonum')) return;
  const m = document.createElement('p');
  m.className = 'nonum'; m.textContent = 'ช่องนี้ใส่ได้แค่ตัวเลข';
  w.appendChild(m); setTimeout(() => m.remove(), 2200);
}
app.addEventListener('beforeinput', (e) => {
  const t = e.target, ty = t.dataset && t.dataset.t;
  if ((ty !== 'n' && ty !== 'i') || e.data == null || !e.inputType.startsWith('insert')) return;
  const ok = ty === 'i' ? /^[0-9๐-๙]*$/ : /^[0-9๐-๙.]*$/;
  if (!ok.test(e.data) || (e.data.includes('.') && t.value.includes('.'))) { e.preventDefault(); noNum(t); }
});
app.addEventListener('compositionstart', () => { composing = true; });
app.addEventListener('compositionend', (e) => { composing = false; onField(e.target); });
app.addEventListener('input', (e) => {
  if (e.isComposing || composing) return;
  onField(e.target);
});
app.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.addin) { e.preventDefault(); const b = e.target.parentElement.querySelector('[data-add]'); if (b) b.click(); }
});
app.addEventListener('change', (e) => {
  const t = e.target;
  /* จำนวนที่จะทำเปลี่ยน: ช่วงของแถบ "มีคนอยากซื้อจริง" เปลี่ยนตาม จึงวาดใหม่ทั้งหน้า */
  if (t.dataset && (t.dataset.k === 'd.qtyR' || t.dataset.k === 'd.price' || t.dataset.k === 'd.vcU')) { render(); return; }
  if (t.matches('[data-img]') && t.files && t.files.length) {
    /* เลือกได้หลายรูปพร้อมกัน ย่อทีละรูปแล้วต่อท้าย (รูปแรกคือรูปหลัก) */
    const files = Array.from(t.files).slice(0, Math.max(0, MAXIMG - S.d.imgs.length));
    t.value = '';
    const shrink = (f) => new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => {
          const s = Math.min(1, 640 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          ok(cv.toDataURL('image/jpeg', 0.82));
        };
        im.onerror = () => ok(null);
        im.src = fr.result;
      };
      fr.onerror = () => ok(null);
      fr.readAsDataURL(f);
    });
    Promise.all(files.map(shrink)).then((urls) => {
      S.d.imgs = [...S.d.imgs, ...urls.filter(Boolean)].slice(0, MAXIMG); syncImg(); render();
    });
  }
});
app.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-del], [data-toc-bg]');
  if (!el) return;
  const ds = el.dataset;
  if ('tocBg' in ds) { if (e.target === el) { UI.toc = false; render(); } return; }
  if (ds.del) { e.stopPropagation(); const [xp, v, p] = ds.del.split('|'); set(xp, (get(xp) || []).filter((t) => t !== v)); const cur = get(p); if (Array.isArray(cur)) set(p, cur.filter((t) => t !== v)); else if (cur === v) set(p, null); render(); return; }
  if (ds.imgdel) { S.d.imgs.splice(Number(ds.imgdel), 1); syncImg(); return render(); }
  if (ds.imgcover) { const i = Number(ds.imgcover); if (i > 0) { const [x] = S.d.imgs.splice(i, 1); S.d.imgs.unshift(x); syncImg(); render(); } return; }
  if (ds.nav) return nav(ds.nav === 'next' ? 1 : -1);
  if ('goret' in ds) return go(UI.ret || 's-review');
  if (ds.go) return go(ds.go, { ret: ds.ret, focus: ds.focus });
  if (ds.useprice) { S.d.price = ds.useprice; return render(); }
  if ('toc' in ds) { UI.toc = !UI.toc; return render(); }
  if (ds.tog) { set(ds.tog, !get(ds.tog)); return refresh(); }
  if (ds.set) { set(ds.set, ds.v); afterSet(ds.set); return render(); }
  if (ds.multi) { const a = get(ds.multi) || []; set(ds.multi, a.includes(ds.v) ? a.filter((t) => t !== ds.v) : [...a, ds.v]); return render(); }
  if (ds.step) {
    const [p, d0, mn0, mx0] = ds.step.split('|'), d = Number(d0), mn = Number(mn0), mx = Number(mx0), cur = num(get(p));
    set(p, cur == null ? (d > 0 ? clamp(Math.max(d, 1), mn, mx) : mn) : clamp(cur + d, mn, mx));
    afterSet(p);
    return p === 'd.qtyR' ? render() : refresh();
  }
  if (ds.add) {
    const [p, xp, single] = ds.add.split('|'), inp = el.parentElement.querySelector('[data-addin]'), v = inp.value.trim();
    if (!v) { inp.focus(); return; }
    const x = get(xp) || [];
    if (!x.includes(v)) set(xp, [...x, v]);
    if (single === '1') set(p, v); else { const a = get(p) || []; if (!a.includes(v)) set(p, [...a, v]); }
    return render();
  }
  if (ds.use) { const [p, v] = ds.use.split('|'); set(p, v); return render(); }
  if ('exit' in ds) { save(); if (HOST && HOST.exit) HOST.exit(); return; }
  if ('openshop' in ds) { save(); if (HOST && HOST.openShop) HOST.openShop(); return; }
  if ('publish' in ds) {
    if (missing().length) return;
    if (HOST && HOST.publish) {
      /* เปิดในแอป: ส่งแผนให้แอปสร้างสินค้าและรอบขายจริงในร้าน */
      el.disabled = true; el.textContent = 'กำลังลงขาย…';
      Promise.resolve().then(() => HOST.publish(exportPlan())).then((res) => {
        S.d.productId = (res && res.productId) || S.d.productId; S.d.roundId = (res && res.roundId) || S.d.roundId; S.d.promoId = (res && res.promoId) || S.d.promoId;
        S.d.published = { at: Date.now(), review: (res && res.review) || 'approved' }; render(true);
      }).catch((err) => { render(); window.alert((err && err.message) || 'ลงขายไม่สำเร็จ ลองอีกครั้ง'); });
      return;
    }
    S.d.published = { at: Date.now() }; return render(true);
  }
  if ('undone' in ds) { S.d.published = null; return render(true); }
  if ('reset' in ds) { if (window.confirm(HOST && S.d.productId ? 'เริ่มแผนของสินค้าชิ้นใหม่? สินค้าที่ลงขายไปแล้วยังอยู่ในร้านเหมือนเดิม' : 'ล้างข้อมูลที่ใส่ไว้ทั้งหมด แล้วเริ่มใหม่?')) { S = { at: null, d: clone(BLANK), lab: clone(LAB0), ans: {} }; UI.toc = false; render(true); } return; }
});

/* แตะหรือลากบนกราฟเพื่อเปลี่ยนจำนวนชิ้น */
let drag = null;
function dragTo(e) {
  const w = drag, r = w.getBoundingClientRect(), d = w.dataset;
  const vx = ((e.clientX - r.left) / r.width) * Number(d.vw);
  const v = clamp(Math.round(Number(d.min) + ((vx - Number(d.x0)) / (Number(d.x1) - Number(d.x0))) * (Number(d.max) - Number(d.min))), Number(d.min), Number(d.max));
  if (get(d.drag) !== v) { set(d.drag, v); refresh(); }
}
/* v82: จำแถบเลื่อนที่กำลังลาก ปล่อยนิ้วแล้วค่อยวาดส่วนนั้นใหม่ */
const slideOn = (e) => { const t = e.target; if (t && t.matches && t.matches('input[type=range]')) sliding = t; };
const slideOff = () => { if (!sliding) return; sliding = null; refresh(); };
app.addEventListener('pointerdown', slideOn, true);
app.addEventListener('touchstart', slideOn, { capture: true, passive: true });
['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach((t) => window.addEventListener(t, slideOff, true));
app.addEventListener('change', (e) => { if (e.target === sliding) slideOff(); }, true);
app.addEventListener('pointerdown', (e) => { const w = e.target.closest('[data-drag]'); if (!w) return; drag = w; try { w.setPointerCapture(e.pointerId); } catch (x) { /* */ } dragTo(e); });
app.addEventListener('pointermove', (e) => { if (drag) dragTo(e); });
['pointerup', 'pointercancel'].forEach((t) => app.addEventListener(t, () => { drag = null; }));

/* เปิดจากหน้าภาพรวมของแอป: ไปที่ขั้นที่เลือกไว้ */
if (HOST && HOST.startAt) S.at = HOST.startAt;
render(true);
