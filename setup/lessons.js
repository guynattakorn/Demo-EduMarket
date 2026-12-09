'use strict';
/* เนื้อหาแต่ละขั้น (รอบ 6): ขายออนไลน์ในแอป ไม่มีหน้าร้าน
   หนึ่งเรื่องอยู่หน้าเดียว: ด้านบน "เรียนรู้" (ตัวอย่างอยู่ในกล่องสีฟ้า) → ด้านล่างกรอบ "ของเรา" สีเขียวมะนาว ใส่ค่าจริง
   ไม่มีหน้าเปิดขั้น ไม่มีควิซ ลำดับขั้น (n) กำหนดใน screens()
   missing() คืน [หน้า, ชื่อข้อมูล, ตัวเลือก CSS ของช่องนั้น] เพื่อให้กดจากหน้าตรวจแผนแล้วกระโดดไปที่ช่องได้เลย */

const CH = {
  p: { t: 'สินค้าและวิธีขาย', ic: 'pkg' },
  c: { t: 'ต้นทุน', ic: 'receipt' },
  q: { t: 'ราคาและจุดคุ้มทุน', ic: 'tag' },
  n: { get t() { return S.d.mode === 'pre' ? 'การรับจอง' : 'จำนวนที่จะทำ'; }, get ic() { return S.d.mode === 'pre' ? 'cal' : 'layers'; } },
  L: { t: 'หน้าประกาศ', ic: 'mega' },
  R: { t: 'ตรวจแผนและลงขาย', ic: 'done' },
};

/* ===== 1. สินค้าและวิธีขาย ===== */
/* v81: เนื้อหาเต็มของขั้นที่ 1 (การ์ดไอคอน 2 รูปแบบ + 3 เรื่องที่ใช้เลือก) ขึ้นใน "ทวนเนื้อหา" ตอนลงขายรอบสอง */
const WAYS = {
  ready: { t: 'ทำของไว้ก่อน', sub: 'พร้อมส่ง', flow: [['bake', 't-tan', 'ทำของ'], ['phone', 't-sky', 'ลงขาย']], up: 'คนซื้อได้ของทันที', dn: 'ของอาจเหลือ', fit: 'ของเก็บได้นาน ราคาไม่แพง' },
  pre: { t: 'รับจองก่อน', sub: 'พรีออเดอร์', flow: [['clip', 't-vio', 'รับจอง'], ['bake', 't-tan', 'ทำของ']], up: 'ไม่มีของเหลือ', dn: 'คนซื้อต้องรอ', fit: 'ของแพง ทำนาน เก็บไม่ได้' },
};
function wayCard(m) {
  const w = WAYS[m];
  const flow = w.flow.map(([k, t, l]) => `<span class="way-s">${art(k, t)}<small>${l}</small></span>`).join(`<span class="way-ar">${I('arrow', 18, 2.4)}</span>`);
  return `<div class="way"><div class="way-f">${flow}</div><p class="way-t">${w.t}<small>${w.sub}</small></p>
    <ul class="pts"><li class="up">${I('check', 14, 3)}<span>${w.up}</span></li><li class="dn">${I('alert', 14, 2.4)}<span>${w.dn}</span></li></ul>
    <p class="way-fit"><span>เหมาะกับ</span>${w.fit}</p></div>`;
}
const FITK = [['wait', 't-amb', 'คนซื้อรอได้ไหม', 'อยากได้เลย เหมาะกับทำไว้ก่อน รอได้ เหมาะกับรับจอง'], ['box', 't-amb', 'ของเก็บได้นานไหม', 'เก็บได้ ถ้าเหลือก็ขายวันอื่น เก็บไม่ได้ ควรรับจอง'], ['coin', 't-tan', 'วัตถุดิบแพงไหม', 'แพง ถ้าทำเกินจะเสียเงินมาก จึงควรรับจอง']];
/* v81: ทำเอง หรือซื้อมาขายต่อ (เปลี่ยนคำอธิบายเรื่องต้นทุนและการรับจอง) */
const SRC = [['make', 'ทำเอง'], ['buy', 'ซื้อมาขายต่อ']];
/* v81: ขั้นที่ 1 เหลือคำอธิบาย 2 รูปแบบ แล้วกรอกเลย (ไม่มีคำถามช่วยเลือก แถบแนะนำ และตัวอย่างใต้ตัวเลือก) */
function sProd() {
  const pick = (m) => `<button type="button" class="ropt ${S.d.mode === m ? 'on' : ''}" data-set="d.mode" data-v="${m}"><span class="radio"></span><span class="ropt-t"><span class="t1">${MODE[m]}</span><span class="t2">${MODE_SUB[m]}</span></span></button>`;
  const one = (k, t) => `<button type="button" class="ropt ${S.d.source === k ? 'on' : ''}" data-set="d.source" data-v="${k}"><span class="radio"></span><span class="ropt-t"><span class="t1">${t}</span></span></button>`;
  return `<div class="topic">${learn('การขายในแอป มี 2 รูปแบบ', `<p class="lead">ในแอปนี้ทุกคนขายของออนไลน์ คนซื้อเห็นประกาศ กดสั่งในแอป แล้วนัดรับของกันในโรงเรียน วิธีขายแบ่งเป็น 2 รูปแบบ ต่างกันที่ว่า เราลงมือทำของ<b>ก่อน</b>หรือ<b>หลัง</b>มีคนสั่ง</p>
      <div class="card defs2">
        <div class="d2"><span class="num">1</span><div><p class="d2-t">ทำของไว้ก่อน แล้วค่อยขาย</p><p>ทำของให้เสร็จก่อน แล้วลงประกาศแบบ "พร้อมส่ง" ใครกดสั่ง นัดรับได้เลย เหมือนมีของวางรอไว้แล้ว</p></div></div>
        <div class="d2"><span class="num">2</span><div><p class="d2-t">รับจองก่อน แล้วค่อยทำ</p><p>ลงประกาศแบบ "พรีออเดอร์" ให้คนจองไว้ก่อน พอปิดรับจองก็รู้จำนวนแน่นอน แล้วค่อยซื้อของมาทำตามจำนวนนั้น</p></div></div>
      </div>${FOLD() ? `
      <p class="sub">สองแบบใช้ขั้นตอนเหมือนกัน แค่สลับลำดับ</p>
      <div class="ways">${wayCard('ready')}${wayCard('pre')}</div>
      <p class="sub">เลือกแบบไหนดี ให้ดู 3 เรื่องนี้</p>
      <div class="card krows">${FITK.map(([k, t, h, s]) => `<div class="krow">${art(k, t, 'sm2')}<div><p class="kr-t">${h}</p><p>${s}</p></div></div>`).join('')}</div>` : ''}`)}
    ${mine('สินค้าของเรา', `<div class="card">${field('d.name', 'ขายอะไร', { type: 'text', ph: 'ชื่อสินค้า', max: 36 })}</div>
      <p class="mh">เลือกวิธีขาย</p><div class="ropts">${pick('ready')}${pick('pre')}</div>
      <p class="mh">ของชิ้นนี้ได้มาจากไหน</p><div class="ropts" data-anchor="source">${SRC.map(([k, t]) => one(k, t)).join('')}</div>`)}</div>`;
}

/* ===== 2. ต้นทุน ===== */
/* แถบสองแถบ: ต้นทุนต่อชิ้นยาวขึ้นตามจำนวนชิ้น ต้นทุนครั้งเดียวเท่าเดิม */
function typesPart(V, F, q, qTop, lv, lf) {
  const tv = r2(V * q), top = Math.max(V * qTop, F, 1);
  const w = (v) => ((v / top) * 100).toFixed(1);
  const avg = q > 0 ? r2((tv + F) / q) : null;
  return `<div class="hb"><p class="hb-l"><i class="k a"></i>ต้นทุนต่อชิ้น<small>${lv} ${fmt(V)} บาท × ${q} ชิ้น</small></p><p class="hb-v">${fmt(tv)} บาท</p><div class="hb-t"><i class="a" style="width:${w(tv)}%"></i></div></div>
    <div class="hb"><p class="hb-l"><i class="k b"></i>ต้นทุนครั้งเดียว<small>${lf} ทำกี่ชิ้นก็จ่ายเท่าเดิม</small></p><p class="hb-v">${fmt(F)} บาท</p><div class="hb-t"><i class="b" style="width:${w(F)}%"></i></div></div>
    <div class="sumline"><span>ทำ ${q} ชิ้น จ่ายรวม</span><b>${fmt(tv + F)} บาท</b></div>
    ${avg != null ? `<div class="sumline avg"><span>เฉลี่ยแล้วชิ้นละ</span><b>${fmt(avg)} บาท</b></div>` : ''}`;
}
const MYQ_MAX = 100;
function myTypesPart() {
  const c = costs();
  if (c.V == null) return `<p class="hint need">ใส่ต้นทุนต่อชิ้นก่อน แล้วจะเลื่อนดูกับต้นทุนของเราได้</p>`;
  return `<div class="stats">${stat('ต้นทุนต่อชิ้น', bt(c.V), 'hl')}${stat('ต้นทุนครั้งเดียว', bt(c.F))}</div>
    <div class="own-lab">${typesPart(c.V, c.F, clamp(Number(S.lab.myCq) || 0, 1, MYQ_MAX), MYQ_MAX, 'ต้นทุนของเรา', c.F > 0 ? 'จ่ายไปแล้ว' : 'ไม่มี')}</div>`;
}
function sCost() {
  const c = costs();
  const src = S.d.source === 'buy';
  const types = `<div class="tiles">
      <div class="tile">${art('flour', 't-amb')}<p class="tile-t"><i class="k a"></i>ต้นทุนต่อชิ้น</p><p class="tile-en">ต้นทุนผันแปร (Variable cost)</p><p>ทำเพิ่ม 1 ชิ้น ต้องจ่ายเพิ่ม ยิ่งทำมาก ยิ่งจ่ายมาก</p><p class="tile-e">เช่น วัตถุดิบ ถุง กล่อง สติกเกอร์</p></div>
      <div class="tile">${art('mold', 't-sky')}<p class="tile-t"><i class="k b"></i>ต้นทุนครั้งเดียว</p><p class="tile-en">ต้นทุนคงที่ (Fixed cost)</p><p>จ่ายครั้งเดียว ทำ 1 ชิ้นหรือ 50 ชิ้นก็จ่ายเท่าเดิม</p><p class="tile-e">เช่น แม่พิมพ์ กรรไกร ค่ารถไปซื้อของ</p></div></div>`;
  const q = clamp(Number(S.lab.cq) || 0, 5, 50);
  return `<div class="topic">${learn('ต้นทุนมี 2 แบบ', `<p class="lead">ต้นทุน คือเงินทุกบาทที่เราจ่ายไปเพื่อทำสินค้าออกมาขาย ต้องรู้ต้นทุนก่อนตั้งราคา ไม่อย่างนั้นจะไม่รู้เลยว่าขายแล้วได้กำไรหรือขาดทุน</p>
      <p class="lead">ต้นทุนแบ่งเป็น 2 แบบ ลองถามตัวเองว่า <b>"ถ้าทำเพิ่มอีก 1 ชิ้น ต้องจ่ายเพิ่มไหม"</b> ถ้าต้องจ่ายเพิ่ม เป็นต้นทุนต่อชิ้น ถ้าไม่ต้อง เป็นต้นทุนครั้งเดียว</p>${types}
      ${exBox('ทำคุกกี้ขาย', `<p class="ex-p">ค่าวัตถุดิบ (แป้ง เนย น้ำตาล ถุง) ตกชิ้นละ <b>8 บาท</b> ทำกี่ชิ้นก็ต้องจ่ายเพิ่มชิ้นละ 8 บาท ส่วนแม่พิมพ์กับค่ารถไปซื้อของ รวม <b>120 บาท</b> จ่ายครั้งเดียว ทำ 10 ชิ้นหรือ 50 ชิ้นก็ 120 บาทเท่าเดิม</p>
        <p class="ex-q">ลองเลื่อน "ทำกี่ชิ้น" แล้วดูว่าแถบไหนยาวขึ้น แถบไหนเท่าเดิม</p>${P('types', typesPart(8, 120, q, 50, 'ค่าวัตถุดิบ', 'แม่พิมพ์ ค่ารถ'))}${slider('lab.cq', 'ทำกี่ชิ้น', 5, 50, 5, (v) => `${v} ชิ้น`)}`)}
      ${note('สังเกต "เฉลี่ยแล้วชิ้นละ" ยิ่งทำมาก ต้นทุนครั้งเดียวถูกแบ่งไปหลายชิ้น ต้นทุนเฉลี่ยจึงถูกลง แต่ถ้าทำมากแล้วขายไม่หมด ก็เสียค่าวัตถุดิบเปล่า ๆ')}`)}
    ${mine(`ต้นทุนของ${esc(NM())}`, `<p class="mlead">คิดรวมเองก่อน แล้วใส่ตัวเลขเดียวในแต่ละช่อง</p>
      <section class="card cost1" data-anchor="vc"><p class="mh0"><i class="k a"></i>ต้นทุนต่อชิ้น</p>
        ${field('d.vcU', src ? 'ซื้อมาขาย 1 ชิ้น จ่ายรวมชิ้นละ' : 'ทำเพิ่ม 1 ชิ้น ต้องจ่ายรวม', { suf: 'บาท' })}
        <p class="hint">${src ? 'รวมราคาที่ซื้อมาต่อชิ้น กับค่าถุงหรือกล่องที่ใส่ เช่น ซื้อมาแพ็กละ 60 บาท ได้ 12 ชิ้น = 5 บาท ถุงใบละ 1 บาท รวม 6 บาท' : 'รวมทุกอย่างที่ต้องจ่ายเพิ่มเมื่อทำเพิ่ม 1 ชิ้น เช่น แป้ง 45 บาท ทำได้ 30 ชิ้น = 1.50 บาท ถุง 1 บาท สติกเกอร์ 0.50 บาท รวม 3 บาท'}</p></section>
      <section class="card cost1"><p class="mh0"><i class="k b"></i>ต้นทุนครั้งเดียว</p>
        ${field('d.fcT', 'จ่ายครั้งเดียวรวม', { suf: 'บาท' })}
        <p class="hint">${src ? 'เช่น ค่าส่งที่ร้านเก็บครั้งเดียว 30 บาท ค่ารถไปรับของ 40 บาท รวม 70 บาท' : 'เช่น แม่พิมพ์ 80 บาท ค่ารถไปซื้อของ 40 บาท รวม 120 บาท'} ถ้าไม่มี เว้นว่างไว้ได้</p></section>
      <p class="mh">ลองเลื่อนดูกับต้นทุนของเรา<small>เหมือนตัวอย่างด้านบน แต่ใช้ตัวเลขที่เราใส่</small></p>
      <div class="card">${P('mytypes', myTypesPart())}${c.V != null ? slider('lab.myCq', 'ทำกี่ชิ้น', 1, MYQ_MAX, 1, (v) => `${v} ชิ้น`) : ''}</div>`)}</div>`;
}

/* ===== 3. ราคาและจุดคุ้มทุน ===== */
const EX = { V: 8, F: 120 };
/* ถ้าใส่ต้นทุนแล้ว กล่องตัวอย่างกลายเป็น "ตัวช่วยคำนวณ" ที่ใช้ต้นทุนจริง และสเกลกราฟปรับตามตัวเลขของเรา */
function calcSrc() {
  const c = costs();
  if (c.V == null || c.V <= 0) return { V: EX.V, F: EX.F, own: false, pMax: pMaxOf(EX.V), qMax: Q_MAX, pk: 'lab.beP', qk: 'lab.beQ' };
  const V = r2(c.V), F = c.F, myP = num(S.d.price);
  const pMax = Math.max(30, niceMax(V * 3, 4), myP ? niceMax(myP * 1.5, 4) : 0);
  const ref = beCalc(myP && myP > V ? myP : r2(V * 2), V, F);
  const qMax = clamp(niceMax(Math.max(20, ref && !ref.none ? ref.units * 2.5 : 20), 5), 20, 2000);
  return { V, F, own: true, pMax, qMax, pk: 'lab.cP', qk: 'lab.cQ' };
}
function calcVals(src) {
  const p0 = num(get(src.pk)), q0 = num(get(src.qk));
  const dp = src.own ? (num(S.d.price) || Math.ceil(src.V * 2)) : 14;
  const P0 = clamp(p0 == null ? dp : p0, 1, src.pMax), q = clamp(q0 == null ? Math.round(src.qMax / 2) : q0, 0, src.qMax);
  return { P0, q };
}
function tickMissions() {
  const b = beCalc(Number(S.lab.beP), EX.V, EX.F);
  if (b && b.none) S.lab.mDone.a = 1;
  if (b && !b.none && b.units <= 10) S.lab.mDone.b = 1;
}
function labPart() {
  const src = calcSrc(), { V, F } = src, { P0, q } = calcVals(src);
  const b = beCalc(P0, V, F), c = r2(P0 - V), pf = r2(c * q - F);
  const head = b.none
    ? `<div class="stats">${stat('ราคา', `${fmt(P0)} บาท`)}${stat('คืนทุนเมื่อ', '<span class="neg">ไม่มีวันคืนทุน</span>')}</div><p class="lab-r">ขาย 1 ชิ้น${c < 0 ? `ขาดทุน ${fmt(-c)} บาท ยิ่งขายยิ่งขาดทุน` : 'ไม่เหลือเงินเลย'}</p>`
    : `<div class="stats">${stat('ขาย 1 ชิ้นเหลือ', `${fmt(c)} บาท`)}${stat('คืนทุนเมื่อ', b.units === 0 ? 'ชิ้นแรก' : `ขายได้ ${b.units} ชิ้น`, 'hl')}</div>`;
  const off = !b.none && b.units > src.qMax ? `<p class="lab-r">จุดคุ้มทุนอยู่เกิน ${src.qMax} ชิ้น ลองขึ้นราคา หรือลดต้นทุน</p>` : '';
  return `${head}${dragWrap(src.qk, 0, src.qMax, profitChart('be', P0, V, F, q, src.qMax))}${off}
    <div class="sumline"><span>ถ้าขายได้ ${q} ชิ้น</span><b class="${sgnCls(pf)}">${sgnBt(pf)}</b></div>`;
}
function usePart() {
  const src = calcSrc(), { P0 } = calcVals(src), cur = num(S.d.price);
  return cur === P0 ? good(`ตั้งราคา ${fmt(P0)} บาทแล้ว`) : `<button type="button" class="btn-g use" data-useprice="${P0}">${I('check', 16, 2.6)}ใช้ราคา ${fmt(P0)} บาท เป็นราคาขาย</button>`;
}
function missionsPart() {
  const m = S.lab.mDone || {};
  const li = (k, t) => `<li class="${m[k] ? 'on' : ''}"><span class="tick">${m[k] ? I('check', 13, 3) : ''}</span>${t}</li>`;
  return `<ul class="todo">${li('a', 'เลื่อนราคาให้ต่ำกว่าต้นทุนต่อชิ้น แล้วดูว่าเส้นเป็นอย่างไร')}${li('b', 'หาราคาที่คืนทุนได้ภายใน 10 ชิ้น')}</ul>`;
}
function priceRes() {
  const p = plan();
  if (p.V == null) return `${warn('ยังไม่ได้ใส่ต้นทุน จึงยังบอกไม่ได้ว่าราคานี้คืนทุนเมื่อไร')}<button type="button" class="btn-g" data-go="s-cost">ไปใส่ต้นทุน</button>`;
  if (p.P == null) return '<p class="hint need">ยังไม่ได้ตั้งราคา</p>';
  const b = p.be;
  if (b.none) return warn(`ราคา ${bt(p.P)} ไม่สูงกว่าต้นทุนต่อชิ้น ${bt(p.V)} ขายเท่าไรก็ไม่คืนทุน ลองตั้งราคาให้สูงขึ้น หรือกลับไปลดต้นทุน`);
  return `<div class="stats">${stat('ขาย 1 ชิ้นเหลือ', bt(b.c))}${stat('คืนทุนเมื่อ', b.units === 0 ? 'ชิ้นแรก' : `ขายได้ ${b.units} ชิ้น`, 'hl')}</div>
    ${good(b.units === 0 ? 'ได้กำไรตั้งแต่ชิ้นแรก' : `ขายได้ตั้งแต่ชิ้นที่ ${b.units + 1} ขึ้นไป ถึงจะเริ่มได้กำไร`)}`;
}
function sPrice() {
  const src = calcSrc();
  const sliders = `${slider(src.pk, 'ราคาต่อชิ้น', 1, src.pMax, src.pMax > 100 ? 5 : 1, (v) => `${v} บาท`, calcVals(src).P0)}${slider(src.qk, 'ขายได้', 0, src.qMax, src.qMax > 200 ? 5 : 1, (v) => `${v} ชิ้น`, calcVals(src).q)}`;
  const box = src.own
    ? calcBox(`ใช้ต้นทุนของ${esc(NM())}: ต่อชิ้น ${fmt(src.V)} บาท ครั้งเดียว ${fmt(src.F)} บาท`, 'ลองเลื่อนราคาและจำนวน หรือพิมพ์ราคาขายในกรอบด้านล่าง กราฟจะขยับตามราคาที่พิมพ์',
      `${P('lab', labPart())}${P('sliders', sliders)}${P('use', usePart())}`)
    : exBox('ต้นทุนต่อชิ้น 8 บาท ต้นทุนครั้งเดียว 120 บาท', `${P('lab', labPart())}${sliders}<div class="ms"><p class="ms-h">ลองทำดู</p>${P('ms', missionsPart())}</div>`,
      'ตัวเลขสมมติ ใส่ต้นทุนในขั้นที่ 2 แล้วกล่องนี้จะใช้ต้นทุนของเราแทน');
  const read = `<div class="legend"><span class="lg loss">เส้นอยู่ใต้ 0<b>ยังขาดทุน</b></span><span class="lg be">เส้นแตะ 0<b>คืนทุนพอดี</b></span><span class="lg gain">เส้นอยู่เหนือ 0<b>ได้กำไร</b></span></div>`;
  /* พับเนื้อหาแล้ว ตัวช่วยคำนวณที่ใช้ต้นทุนของเรายังอยู่ข้างนอก */
  const toolOut = FOLD() && src.own;
  return `<div class="topic">${learn('ราคาและจุดคุ้มทุน', `<p class="lead">ขายได้ 1 ชิ้น เราได้เงินมาเท่ากับราคา หักต้นทุนต่อชิ้นแล้ว ส่วนที่เหลือจะค่อย ๆ ใช้คืนต้นทุนครั้งเดียว เมื่อขายได้ครบจำนวนหนึ่ง เงินที่จ่ายไปจะได้คืนทั้งหมด จำนวนนั้นเรียกว่า <b>จุดคุ้มทุน</b> ขายเกินจากนั้นจึงเป็นกำไร</p>
      <div class="card formula"><div class="fm"><span class="fm-n">1</span><p><b>ขาย 1 ชิ้นเหลือ</b> = ราคา − ต้นทุนต่อชิ้น</p></div><div class="fm"><span class="fm-n">2</span><p><b>จุดคุ้มทุน</b> = ต้นทุนครั้งเดียว ÷ เงินที่เหลือต่อชิ้น (ปัดขึ้น)</p></div></div>
      <p class="sub">อ่านกราฟอย่างไร</p>${read}
      ${toolOut ? '' : box}
      ${note('ราคาต้องสูงกว่าต้นทุนต่อชิ้น ยิ่งเหลือต่อชิ้นมาก ยิ่งคืนทุนเร็ว แต่ถ้าแพงเกินไป คนก็ไม่สั่ง ลองนึกว่าเพื่อนจะยอมจ่ายเท่าไร')}`)}
    ${toolOut ? box : ''}
    ${mine(`ราคาของ${esc(NM())}`, `<div class="card">${field('d.price', 'ราคาขาย', { suf: 'บาทต่อชิ้น' })}<p class="hint">${src.own ? 'ลองเลื่อนราคาในตัวช่วยคำนวณด้านบน จนเจอราคาที่คนซื้อน่าจะยอมจ่าย และได้กำไรที่พอใจ แล้วกด "ใช้ราคา" หรือพิมพ์ราคานั้นลงที่นี่' : 'ใส่ต้นทุนในขั้นที่ 2 ก่อน กล่องด้านบนจะกลายเป็นตัวช่วยคำนวณที่ใช้ต้นทุนของเรา แล้วค่อยเลื่อนหาราคาที่พอใจ'}</p>${P('pres', priceRes())}</div>`)}</div>`;
}

/* ===== 4. จำนวนที่จะทำ (ทำของไว้ก่อน) / การรับจอง (รับจองก่อน) ===== */
function wantMax(Q) { return Math.max(50, niceMax((Q || 0) * 2, 5)); }
/* ขั้น 4 พูดเป็น "ทำเกินกี่ชิ้น / ทำขาดกี่ชิ้น" เทียบกับคนที่อยากซื้อจริง (ไม่พูดว่าทำกี่ชิ้นตรง ๆ) */
const EXD = 25;
const diffTxt = (n) => (n > 0 ? `ทำเกิน ${n} ชิ้น` : n < 0 ? `ทำขาด ${-n} ชิ้น` : 'ทำพอดี');
function diffHead(n, who) {
  const cls = n > 0 ? 'waste' : n < 0 ? 'miss' : 'even';
  const say = n > 0 ? `${who}ทำไว้มากกว่าคนที่อยากซื้อ ${n} ชิ้น ของจะเหลือ`
    : n < 0 ? `${who}ทำไว้น้อยกว่าคนที่อยากซื้อ ${-n} ชิ้น มีคนไม่ได้ของ`
      : `${who}ทำไว้เท่ากับคนที่อยากซื้อพอดี`;
  return `<div class="diff-h ${cls}"><b>${diffTxt(n)}</b><span>${say}</span></div>`;
}
function needPrev() {
  const p = plan(), need = [p.V == null ? ['s-cost', 'ต้นทุน'] : null, p.P == null ? ['s-price', 'ราคา'] : null].filter(Boolean);
  return need.length ? `${warn(`ยังขาด${need.map(([, t]) => t).join('และ')}จากขั้นก่อนหน้า จึงยังคิดเงินไม่ได้`)}<div class="gos">${need.map(([go, t]) => `<button type="button" class="btn-g" data-go="${go}">ไปใส่${t}</button>`).join('')}</div>` : '';
}
function qtyRPart() {
  const p = plan(), Q = p.qR;
  if (p.V == null || p.P == null) return needPrev();
  if (Q == null) return '<p class="hint need">ยังไม่ได้ใส่จำนวนที่จะทำ</p>';
  let out = `<div class="stats">${stat('เงินที่ต้องเตรียมก่อนขาย', bt(r2(p.V * Q + p.F)), 'hl')}${stat('คืนทุนเมื่อ', p.be ? beText(p.be) : '–')}</div>`;
  if (p.be && !p.be.none && Q < p.be.units) out += warn(`ทำ ${Q} ชิ้น ต่อให้ขายหมดก็ยังไม่คืนทุน ต้องขายได้อย่างน้อย ${p.be.units} ชิ้น`);
  return out;
}
function myDiffRange(Q) { return [-Math.max(Q, 1), Math.max(Q, 1)]; }
function myCasePart() {
  const p = plan(), Q = p.qR;
  if (Q == null) return '<p class="hint">ใส่จำนวนที่จะทำก่อน</p>';
  const [lo, hi] = myDiffRange(Q), n = clamp(S.lab.myDiff == null ? 0 : Number(S.lab.myDiff), lo, hi), D = Q - n;
  return `${diffHead(n, 'ร้านเรา')}${caseLab(p.P, p.V, p.F, Q, D, Math.max(Q, D, 1), 'ร้านเรา')}`;
}
function exCasePart() {
  const n = clamp(Number(S.lab.diff) || 0, -15, 15), Q = EXD + n;
  return `${diffHead(n, 'ร้านตัวอย่าง')}${caseLab(20, 8, 0, Q, EXD, 40, 'ร้านตัวอย่าง')}`;
}
function qtyReady() {
  const p = plan(), Q = p.qR, ok = p.V != null && p.P != null && Q != null;
  const who = ''; /* v81: ไม่มีกลุ่มลูกค้าแล้ว */
  return `<div class="topic">${learn('จะทำกี่ชิ้นดี', `<p class="lead">ทำของไว้ก่อน เราไม่รู้แน่ว่าจะมีคนซื้อกี่ชิ้น ต้องลองประเมินเอง ถ้าประเมินพลาด จะเสียเงินได้ 2 ทาง และเสียคนละแบบ</p>
      <div class="duo">
        <section class="card two-case waste">${art('left', 't-red', 'sm2')}<p class="case-k">ทำเกิน</p><h3 class="duo-t">ขาดทุนจากของเหลือ</h3><p>ของขายไม่ออก เงินค่าวัตถุดิบที่จ่ายไปแล้วไม่ได้คืน</p><p class="duo-f">มองเห็นง่าย ของเหลืออยู่ตรงหน้า</p></section>
        <section class="card two-case miss">${art('people', 't-amb', 'sm2')}<p class="case-k">ทำขาด</p><h3 class="duo-t">ค่าเสียโอกาส</h3><p>ของหมด แต่ยังมีคนอยากซื้อ กำไรที่ควรได้จึงหายไป</p><p class="duo-f">มองไม่เห็น คนจึงมักลืม</p></section>
      </div>
      ${exBox(`ราคา 20 บาท ต้นทุนต่อชิ้น 8 บาท มีคนอยากซื้อ ${EXD} ชิ้น`, `${P('made', exCasePart())}${slider('lab.diff', 'ร้านตัวอย่างทำเกินหรือทำขาดกี่ชิ้น', -15, 15, 1, diffTxt)}`, 'ร้านสมมติ ไม่ใช่ร้านเรา')}
      ${note('ในตัวอย่างนี้ ทำขาด 1 ชิ้นพลาดกำไร 12 บาท แต่ทำเกิน 1 ชิ้นเสียค่าวัตถุดิบ 8 บาท สองอย่างนี้เสียไม่เท่ากัน จึงต้องคิดทั้งสองด้าน รอบแรกอาจทำน้อยหน่อยก่อน แล้วค่อยเพิ่มรอบหน้า')}`)}
    ${mine('จำนวนที่จะทำ', `<div class="card">${stepper('d.qtyR', S.d.source === 'buy' ? `จะซื้อ${esc(NM())}มาไว้รอบแรก` : `จะทำ${esc(NM())}ไว้รอบแรก`, { min: 0, max: 9999, suf: 'ชิ้น' })}<p class="hint">ลองนึกถึงคนในกลุ่มที่เลือกไว้${who} ว่าน่าจะสั่งประมาณกี่คน</p>${P('qr', qtyRPart())}</div>
      ${ok ? `<div class="card our-case"><p class="mh0"><span class="pill-ours">ร้านเรา</span>ถ้าคนอยากซื้อ${esc(NM())} ไม่เท่ากับที่ร้านเราทำ</p><p class="hint0">คิดจากราคาและต้นทุนของร้านเรา ร้านเราทำขาด 1 ชิ้น พลาดกำไร ${fmt(p.P - p.V)} บาท ร้านเราทำเกิน 1 ชิ้น เสียค่าวัตถุดิบ ${fmt(p.V)} บาท</p>${P('mycase', myCasePart())}${slider('lab.myDiff', 'ร้านเราทำเกินหรือทำขาดกี่ชิ้น', myDiffRange(Q)[0], myDiffRange(Q)[1], 1, diffTxt, S.lab.myDiff == null ? 0 : S.lab.myDiff)}</div>` : ''}`)}</div>`;
}
/* v81: เรื่องการรับจองเขียนใหม่ ให้เห็นเป็นลำดับเวลา และแยกคำอธิบายตามที่มาของของ (ทำเอง / ซื้อมาขาย) */
const BUY = () => S.d.source === 'buy';
const PREP = () => (BUY() ? 'สั่งของ รอของมาส่ง และแพ็ก' : 'ซื้อวัตถุดิบ ทำ และแพ็ก');
const CONS = {
  make: [
    ['clock', 't-sky', 'เวลาว่างจริง', 'วันละกี่ชั่วโมง หักการบ้าน เรียนพิเศษ และวันที่ไม่ว่าง'],
    ['oven', 't-tan', 'ทำได้ครั้งละกี่ชิ้น', 'ขึ้นกับอุปกรณ์ เช่น เตาอบใส่ได้ทีละถาด'],
    ['wait', 't-amb', 'เวลารอ', 'รออบ รอให้เย็น รอให้แห้ง ต้องนับด้วย'],
    ['oops', 't-red', 'เผื่อทำพลาด', 'ไหม้ แตก ไม่สวย รับจองให้น้อยกว่าที่ทำไหวนิดหน่อย'],
  ],
  buy: [
    ['cart', 't-sky', 'ร้านส่งของกี่วัน', 'สั่งวันนี้ ของมาถึงวันไหน ร้านหยุดวันไหน'],
    ['box', 't-amb', 'ร้านมีของพอไหม', 'มีของกี่ชิ้น ต้องสั่งขั้นต่ำกี่ชิ้น'],
    ['coin', 't-tan', 'เงินที่ต้องจ่ายก่อน', 'ต้นทุนต่อชิ้น × จำนวนที่สั่ง มีเงินพอไหม'],
    ['oops', 't-red', 'เผื่อของเสียหรือมาช้า', 'รับจองให้น้อยกว่าที่หามาได้นิดหน่อย'],
  ],
};
const EXDAYS = {
  make: { t: 'คุกกี้ทำเอง นัดรับวันพุธ', days: [['อา.', 't-vio', 'clip', 'ปิดจอง'], ['จ.', 't-tan', 'bake', 'ซื้อของ ทำ'], ['อ.', 't-amb', 'box', 'ทำ แพ็ก'], ['พ.', 't-lime', 'bag', 'นัดรับ']], sum: ['เตรียมของ 2 วัน (จ.–อ.)', 'ปิดรับจองวันอาทิตย์'],
    kv: [['ทำได้ครั้งละ', '12 ชิ้น ใช้ 40 นาที'], ['ว่าง 2 วัน วันละ 2 ชั่วโมง', 'ทำไหว 72 ชิ้น'], ['เผื่อทำพลาด', 'รับจองแค่ 60 ชิ้น']] },
  buy: { t: 'พวงกุญแจสั่งจากร้าน นัดรับวันศุกร์', days: [['จ.', 't-vio', 'clip', 'ปิดจอง'], ['อ.', 't-sky', 'cart', 'สั่งของ'], ['พ.', 't-amb', 'wait', 'รอของ'], ['พฤ.', 't-amb', 'box', 'แพ็ก'], ['ศ.', 't-lime', 'bag', 'นัดรับ']], sum: ['เตรียมของ 3 วัน (อ.–พฤ.)', 'ปิดรับจองวันจันทร์'],
    kv: [['ร้านมีของ', '50 ชิ้น'], ['เงินที่มี', 'ซื้อได้ 40 ชิ้น'], ['เผื่อของเสีย', 'รับจองแค่ 35 ชิ้น']] },
};
const CAPCK = {
  make: [['free', 'เวลาว่างจริงต่อวัน'], ['batch', 'ทำได้ครั้งละกี่ชิ้น ใช้เวลาเท่าไร'], ['wait', 'เวลารอ (อบ ให้เย็น ให้แห้ง)'], ['oops', 'เผื่อของที่ทำพลาด']],
  buy: [['ship', 'ร้านส่งของกี่วัน'], ['stock', 'ร้านมีของพอ หรือต้องสั่งขั้นต่ำ'], ['money', 'เงินที่ต้องจ่ายก่อน'], ['oops', 'เผื่อของเสียหรือมาช้า']],
};
function capChecks() {
  const list = CAPCK[BUY() ? 'buy' : 'make'];
  const c = S.lab.capChk || {}, n = list.filter(([k]) => c[k]).length;
  return `<div class="ck-h"><span>ก่อนใส่ตัวเลข คิดครบหรือยัง</span><b class="${n === list.length ? 'pos' : ''}">${n} จาก ${list.length}</b></div>
    <div class="cks">${list.map(([k, t]) => `<button type="button" class="ckb ${c[k] ? 'on' : ''}" data-tog="lab.capChk.${k}">${box(c[k])}<span>${t}</span></button>`).join('')}</div>`;
}
function closePart() {
  const p = plan();
  if (!p.pick) return '<p class="hint need">ยังไม่ได้เลือกวันนัดรับของ</p>';
  if (!p.daysOk) return '<p class="hint need">ยังไม่ได้ใส่จำนวนวันที่ใช้เตรียมของ</p>';
  const start = addD(p.close, 1);
  const say = p.days > 0 ? `เริ่ม${PREP()}${thd(start)} ถึงวันก่อนนัดรับ จึงต้องรู้จำนวนคนจองก่อนวันนั้น` : 'ไม่ต้องใช้เวลาเตรียม ปิดรับจองก่อนวันนัดหนึ่งวัน';
  const late = p.close < TODAY ? warn('วันปิดรับจองผ่านไปแล้ว ลองเลื่อนวันนัดรับของออกไป หรือลดจำนวนวันเตรียมของ') : '';
  return `<div class="stats one">${stat('แอปจะปิดรับจอง', thd(p.close), 'hl')}</div><p class="hint">${say}</p>${late}`;
}
function qtyPPart() {
  const p = plan();
  if (p.qP == null) return `<p class="hint need">ยังไม่ได้ใส่${S.d.source === 'buy' ? 'จำนวนที่หามาได้' : 'จำนวนที่ทำไหว'}</p>`;
  if (p.V == null || p.P == null) return needPrev();
  if (!p.be || p.be.none) return '';
  if (p.qP < p.be.units) return warn(`ต่อให้มีคนจองเต็ม ${p.qP} ชิ้น ก็ยังไม่คืนทุน ต้องขายได้อย่างน้อย ${p.be.units} ชิ้น`);
  return good(`ถ้ามีคนจองเต็ม ${p.qP} ชิ้น ${sgnBt(r2(p.be.c * p.qP - p.F))}`);
}
function qtyPre() {
  if (!S.d.source) return `<div class="topic">${note('ขั้นนี้อธิบายต่างกันระหว่างของที่ทำเองกับของที่ซื้อมาขาย ตอบในขั้นที่ 1 ก่อนว่าของชิ้นนี้ได้มาจากไหน')}<button type="button" class="btn-g" data-go="s-prod" data-focus='[data-anchor="source"]'>ไปตอบในขั้นที่ 1</button></div>`;
  const k = BUY() ? 'buy' : 'make', ex = EXDAYS[k], verb = BUY() ? 'ซื้อของ' : 'ทำ';
  const steps = [
    ['phone', 't-sky', 'เปิดรับจอง', 'ลงขายในแอป คนกดจองได้'],
    ['clip', 't-vio', 'ปิดรับจอง', 'แอปปิดให้เองตามวันที่ตั้ง ตอนนี้รู้แล้วว่ามีคนจองกี่ชิ้น'],
    [BUY() ? 'cart' : 'bake', 't-tan', 'เตรียมของ', `${PREP()} ตามจำนวนที่มีคนจองจริง`],
    ['bag', 't-lime', 'วันนัดรับ', 'ส่งของให้คนที่จอง'],
  ];
  return `<div class="topic">${learn(`รับจองก่อน แล้วค่อย${verb}`, `<p class="lead">รับจอง (พรีออเดอร์) คือให้คนกดจองในแอปไว้ก่อน พอถึงวันปิดรับจอง เราจะรู้แน่นอนว่ามีคนจองกี่ชิ้น แล้วค่อย${verb}ตามจำนวนนั้น ของจึงไม่เหลือ</p>
      <div class="card pre-tl">${steps.map(([a, t, h, sub], i) => `<div class="pre-st">${art(a, t, 'sm2')}<div><p class="pre-h"><span class="num">${i + 1}</span>${h}</p><p>${sub}</p></div></div>`).join('')}</div>
      <p class="sub">เราตั้งเองแค่ 3 อย่าง แอปคิดวันปิดรับจองให้</p>
      <div class="card kvs plain pre-kv"><div class="kv"><span>วันนัดรับ</span><b>วันที่ส่งของให้คนจอง</b></div><div class="kv"><span>เตรียมของกี่วัน</span><b>${PREP()} ใช้กี่วัน</b></div><div class="kv"><span>รับจองได้มากสุด</span><b>${BUY() ? 'หาของมาได้กี่ชิ้น' : 'ทำไหวกี่ชิ้น'}</b></div></div>
      ${exBox(ex.t, `<div class="days" style="grid-template-columns:repeat(${ex.days.length},minmax(0,1fr))">${ex.days.map(([d, t, a, l]) => `<div class="day"><small>${d}</small>${art(a, t, 'xs')}<span>${l}</span></div>`).join('')}</div>
        <div class="sumline"><span>${ex.sum[0]}</span><b>${ex.sum[1]}</b></div>
        <div class="kvs ex-kv">${ex.kv.map(([l, v]) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`).join('')}</div>`, 'ตัวอย่างการคิด ไม่ใช่ข้อมูลของเรา')}
      <p class="sub">${BUY() ? 'ก่อนตั้งจำนวนรับจอง ลองเช็กเรื่องเหล่านี้' : 'ก่อนตั้งจำนวนรับจอง ลองคิดเรื่องเหล่านี้'}</p>
      <div class="cons">${CONS[k].map(([a, t, h, sub]) => `<div class="con">${art(a, t, 'sm2')}<p class="con-t">${h}</p><p>${sub}</p></div>`).join('')}</div>
      ${note(`รับจองน้อยไป จองเต็มเร็วแล้วยังมีคนอยากได้ ก็เสียโอกาสขาย รับมากไปจน${BUY() ? 'หาของมาไม่ทัน' : 'ทำไม่ทัน'} ต้องเลื่อนนัดหรือคืนเงิน คนซื้อจะไม่กลับมาสั่งอีก`)}`)}
    ${mine('การรับจองของเรา', `<div class="card">${field('d.pickup', 'วันนัดรับของ', { type: 'date' })}${stepper('d.dPrep', 'ใช้เวลาเตรียมของกี่วัน', { min: 0, max: 30, suf: 'วัน' })}<p class="hint">นับวันที่ใช้${PREP()} รวมกัน</p>${P('close', closePart())}</div>
      <div class="card">${P('cchk', capChecks())}${stepper('d.qtyP', BUY() ? 'หาของมาได้มากที่สุด' : 'ในเวลานั้น ทำไหวมากที่สุด', { min: 0, max: 9999, suf: 'ชิ้น' })}<p class="hint">ตัวเลขนี้คือจำนวนรับจองสูงสุดในแอป จองครบแล้วแอปจะปิดรับให้เอง</p>${P('qp', qtyPPart())}</div>`)}</div>`;
}
function sQty() {
  if (S.d.mode === 'pre') return qtyPre();
  if (S.d.mode === 'ready') return qtyReady();
  return `${note('เลือกวิธีขายในขั้นที่ 1 ก่อน หน้านี้จะเปลี่ยนตามวิธีที่เลือก ทำของไว้ก่อน = คิดว่าจะทำกี่ชิ้น รับจองก่อน = คิดวันปิดรับจองและจำนวนที่รับได้')}<button type="button" class="btn-g" data-go="s-prod">ไปเลือกวิธีขาย</button>`;
}

/* ===== 5. หน้าประกาศ ===== */
const SLOTS = ['ก่อนเข้าเรียน', 'พักเช้า', 'พักเที่ยง', 'หลังเลิกเรียน'];
/* เปิดในแอป: ใช้หมวดสินค้าและจุดนัดรับชุดเดียวกับตลาดนัดของแอป จะได้ค้นเจอและเทียบกับร้านอื่นในหมวดเดียวกันได้ */
const CATS = (HOST && HOST.categories && HOST.categories.length) ? HOST.categories : ['อาหาร', 'น้ำ', 'ขนม', 'อื่นๆ'];
const PLACES = (HOST && HOST.places && HOST.places.length) ? ['หน้าห้องเรียนของเรา', ...HOST.places] : ['หน้าห้องเรียนของเรา', 'โรงอาหาร', 'ใต้อาคารเรียน'];
const TIPS = [
  ['camera', 't-red', 'รูปชัด เห็นของจริง', 'ถ่ายในที่สว่าง เห็นทั้งชิ้น คนซื้อดูรูปก่อนอ่านอย่างอื่น'],
  ['name', 't-lime', 'ชื่อบอกว่าเป็นอะไร', 'เช่น คุกกี้เนยสด ช็อกชิป ดีกว่าแค่ คุกกี้'],
  ['star', 't-amb', 'บอกจุดเด่น', 'ทำไมต้องซื้อของเรา เช่น อบใหม่ทุกเช้า ใช้เนยแท้'],
  ['pin', 't-red', 'รับของที่ไหน เมื่อไร', 'บอกจุดนัดรับและช่วงเวลาให้ชัด คนซื้อไม่ต้องทักมาถาม'],
];
function sampleAd() {
  const mk = (n) => `<span class="mk">${n}</span>`;
  return `<div class="listing sample"><div class="ls-img t-tan">${ART.bake}<span class="ls-badge ready">พร้อมส่ง</span>${mk(1)}</div><div class="ls-b">
    <p class="ls-cat">ขนม</p><h3>คุกกี้เนยสด ช็อกชิป ${mk(2)}</h3><p class="ls-price">15 บาท</p>
    <p class="ls-meta">${I('pin', 16)}<span>นัดรับ โรงอาหาร · พักเที่ยง</span>${mk(4)}</p>
    <p class="ls-desc">อบใหม่ทุกเช้า ใช้เนยแท้ ถุงละ 3 ชิ้น ${mk(3)}</p></div></div>`;
}
function listing() {
  const d = S.d, p = plan();
  const meet = [d.place ? esc(d.place) : '', d.slots.length ? esc(d.slots.join(', ')) : ''].filter(Boolean).join(' · ');
  const when = d.mode === 'pre' && p.pick ? `นัดรับ${thd(p.pick)}${p.close ? ` รับจองถึง${thd(p.close)}` : ''}` : '';
  return `<div class="listing"><div class="ls-img">${d.img ? `<img src="${d.img}" alt="">` : I('img', 40, 1.4)}${d.mode ? `<span class="ls-badge ${d.mode}">${d.mode === 'pre' ? 'พรีออเดอร์' : 'พร้อมส่ง'}</span>` : ''}</div><div class="ls-b">
    ${d.cat ? `<p class="ls-cat">${esc(d.cat)}</p>` : ''}<h3>${d.name.trim() ? esc(d.name.trim()) : '<span class="muted">ชื่อสินค้า</span>'}</h3>
    <p class="ls-price">${p.P != null ? `${fmt(p.P)} บาท` : '<span class="muted">ยังไม่ได้ตั้งราคา</span>'}</p>
    ${meet ? `<p class="ls-meta">${I('pin', 16)}<span>นัดรับ ${meet}</span></p>` : ''}${when ? `<p class="ls-meta">${I('cal', 16)}<span>${when}</span></p>` : ''}
    ${d.mode === 'pre' && p.qP != null ? `<p class="ls-meta">${I('clip', 16)}<span>รับจองสูงสุด ${p.qP} ชิ้น</span></p>` : ''}
    ${d.desc.trim() ? `<p class="ls-desc">${esc(d.desc.trim())}</p>` : ''}</div></div>`;
}
function sAd() {
  const d = S.d;
  return `<div class="topic">${learn('ประกาศแบบไหน คนอยากสั่ง', `<p class="lead">คนซื้อในแอปไม่ได้จับของจริง เขาตัดสินใจจากหน้าประกาศอย่างเดียว ถ้าอ่านแล้วยังสงสัย ต้องทักมาถาม เขาอาจเลื่อนไปดูของคนอื่นแทน ประกาศที่ดีจึงต้องมี 4 อย่างนี้</p>
      <div class="cons tips">${TIPS.map(([k, t, h, s], i) => `<div class="con">${art(k, t, 'sm2')}<p class="con-t"><span class="mk in">${i + 1}</span>${h}</p><p>${s}</p></div>`).join('')}</div>
      ${exBox('ประกาศคุกกี้ที่ครบ 4 อย่าง', sampleAd(), 'ตัวเลขในวงกลมตรงกับ 4 ข้อด้านบน ไม่ใช่ประกาศของเรา')}`)}
    ${mine(`หน้าประกาศของ${esc(NM())}`, `<div class="card">
      <span class="fl" data-anchor="img">รูปสินค้า<small>ได้สูงสุด ${MAXIMG} รูป</small></span>
      ${P('ph', `<div class="photos">${d.imgs.map((src, i) => `<div class="ph-t${i === 0 ? ' is-cover' : ''}"><button type="button" class="ph-img" data-imgcover="${i}" aria-label="${i === 0 ? 'รูปหลัก' : 'ตั้งเป็นรูปหลัก'}"><img src="${src}" alt=""></button>${i === 0 ? '<span class="ph-cover">รูปหลัก</span>' : ''}<button type="button" class="ph-x" data-imgdel="${i}" aria-label="ลบรูปนี้">×</button></div>`).join('')}${d.imgs.length < MAXIMG ? `<label class="ph-add">${I('img', 22, 1.5)}<span>${d.imgs.length ? 'เพิ่มรูป' : 'เลือกรูป'}</span><input type="file" accept="image/*" multiple data-img></label>` : ''}</div>`)}
      <span class="fl" data-anchor="cat">หมวดสินค้า</span>${chipsOne('d.cat', CATS, 'd.catX', 'พิมพ์หมวดอื่น')}
      <span class="fl" data-anchor="place">จุดนัดรับของ</span>${chipsOne('d.place', PLACES, 'd.placeX', 'พิมพ์จุดอื่น เช่น หน้าห้อง ม.2/3')}
      <span class="fl" data-anchor="slots">นัดรับได้ช่วงไหน<small>เลือกได้หลายช่วง</small></span>${chipsMulti('d.slots', SLOTS, 'd.slotsX', 'พิมพ์ช่วงเวลาอื่น')}
      ${field('d.desc', 'รายละเอียดและจุดเด่น', { area: true, ph: 'บอกจุดเด่น เช่น ทำใหม่ทุกเช้า ใช้เนยแท้ ไม่ใส่สี', max: 300 })}
    </div>
    <p class="mh">คนซื้อจะเห็นแบบนี้</p>${P('listing', listing())}`)}</div>`;
}

/* ===== 6. ตรวจแผนและลงขาย ===== */
/* ต้องใส่ทุกอย่างให้ครบจึงลงขายได้ */
function missing() {
  const d = S.d, p = plan(), m = [];
  if (!d.name.trim()) m.push(['s-prod', 'ชื่อสินค้า', '[data-k="d.name"]']);
  if (!d.source) m.push(['s-prod', 'ทำเองหรือซื้อมาขาย', '[data-anchor="source"]']);
  if (!d.mode) m.push(['s-prod', 'วิธีขาย', '[data-set="d.mode"]']);
  if (p.V == null) m.push(['s-cost', 'ต้นทุนต่อชิ้น', '[data-anchor="vc"]']);
  if (p.P == null) m.push(['s-price', 'ราคาขาย', '[data-k="d.price"]']);
  if (d.mode === 'pre') {
    if (!p.pick) m.push(['s-qty', 'วันนัดรับของ', '[data-k="d.pickup"]']);
    if (!p.daysOk) m.push(['s-qty', 'จำนวนวันที่ใช้เตรียมของ', '[data-k="d.dPrep"]']);
    if (p.qP == null) m.push(['s-qty', d.source === 'buy' ? 'จำนวนที่หามาได้' : 'จำนวนที่ทำไหว', '[data-k="d.qtyP"]']);
  } else if (d.mode === 'ready' && p.qR == null) m.push(['s-qty', 'จำนวนที่จะทำ', '[data-k="d.qtyR"]']);
  if (!d.img) m.push(['s-ad', 'รูปสินค้า', '[data-anchor="img"]']);
  if (!d.cat) m.push(['s-ad', 'หมวดสินค้า', '[data-anchor="cat"]']);
  if (!d.place) m.push(['s-ad', 'จุดนัดรับของ', '[data-anchor="place"]']);
  if (!d.slots.length) m.push(['s-ad', 'ช่วงเวลานัดรับ', '[data-anchor="slots"]']);
  if (!d.desc.trim()) m.push(['s-ad', 'รายละเอียด', '[data-k="d.desc"]']);
  return m;
}
function problems() {
  const d = S.d, p = plan(), out = [];
  if (p.be && p.be.none) out.push(['s-price', 'ราคาไม่สูงกว่าต้นทุนต่อชิ้น ขายเท่าไรก็ไม่คืนทุน', '[data-k="d.price"]']);
  if (d.mode === 'pre') {
    if (p.close && p.close < TODAY) out.push(['s-qty', 'วันปิดรับจองผ่านไปแล้ว', '[data-k="d.pickup"]']);
    if (p.qP != null && p.be && !p.be.none && p.qP < p.be.units) out.push(['s-qty', `มีคนจองเต็มก็ยังไม่คืนทุน (ต้องขายได้ ${p.be.units} ชิ้น)`, '[data-k="d.qtyP"]']);
  } else if (p.qR != null && p.be && !p.be.none && p.qR < p.be.units) out.push(['s-qty', `ทำ ${p.qR} ชิ้น ขายหมดก็ยังไม่คืนทุน (ต้องขายได้ ${p.be.units} ชิ้น)`, '[data-k="d.qtyR"]']);
  return out;
}
const jump = (go, sel) => `data-go="${go}" data-ret="s-review" data-focus='${sel || ''}'`;
function sReview() {
  const d = S.d, p = plan();
  if (d.published) {
    /* v81: สินค้าที่ลงใหม่รอแอดมินตรวจก่อนขึ้นตลาดนัด */
    const wait = HOST && d.published.review === 'pending';
    return `<section class="card done"><span class="done-t">${I('check', 30, 2.6)}</span><h1 class="t">${wait ? 'ส่งให้แอดมินตรวจแล้ว' : 'ลงขายแล้ว'}</h1><p>${!HOST ? 'นี่คือหน้าประกาศที่คนอื่นจะเห็นในแอป' : wait ? `แอดมินจะตรวจหน้าประกาศนี้ก่อน พออนุมัติแล้วสินค้าจะขึ้นตลาดนัดเอง${HOST.shopName ? ` ในร้าน ${esc(HOST.shopName)}` : ''} ดูสถานะได้ที่ร้านของฉัน แท็บสินค้าและโปรโมชัน` : `สินค้าขึ้นขายในตลาดนัดแล้ว${HOST.shopName ? ` ในร้าน ${esc(HOST.shopName)}` : ''} นี่คือหน้าประกาศที่คนอื่นจะเห็น`}</p></section>${listing()}
      ${HOST ? `<div class="nextup">${art('loop', 't-lime', 'sm2')}<div><b>ต่อไป: ขายจริง แล้วกลับมาดูผล</b><p>เมื่อมีคนเข้ามาดูและสั่งซื้อ หน้า "ร้านของฉัน" จะเทียบผลของเรากับร้านอื่นในตลาด บอกสาเหตุที่เป็นไปได้ และแนะนำสิ่งที่ควรลองในรอบถัดไป</p></div></div>` : '<p class="hint">ต้นแบบนี้เก็บข้อมูลไว้ในเครื่องนี้เท่านั้น ยังไม่ได้ส่งขึ้นระบบจริง</p>'}`;
  }
  const miss = missing(), prob = problems(), sel = (t) => (miss.find((x) => x[1] === t) || [])[2];
  const row = (l, v, go, mk) => `<button type="button" class="rv ${v ? 'ok' : 'no'}" ${jump(go, v ? '' : sel(mk || l))}><span class="rv-i">${I(v ? 'check' : 'alert', 15, v ? 3 : 2.4)}</span><span class="rv-l">${l}</span><span class="rv-v">${v ? esc(v) : 'ยังไม่ได้ใส่'}</span>${I('chev', 18)}</button>`;
  const grp = (t, rows) => `<h2 class="sec">${t}</h2><section class="card list">${rows}</section>`;
  const g = [];
  g.push(grp('สินค้าและวิธีขาย', `${row('ชื่อสินค้า', d.name.trim(), 's-prod')}${row('ได้ของมาจาก', d.source ? (d.source === 'buy' ? 'ซื้อมาขายต่อ' : 'ทำเอง') : '', 's-prod', 'ทำเองหรือซื้อมาขาย')}${row('วิธีขาย', d.mode ? MODE[d.mode] : '', 's-prod')}`));
  g.push(grp('ต้นทุนและราคา', `${row('ต้นทุนต่อชิ้น', p.V != null ? bt(p.V) : '', 's-cost')}${row('ต้นทุนครั้งเดียว', p.V != null ? (p.F ? bt(p.F) : 'ไม่มี') : '', 's-cost', 'ต้นทุนต่อชิ้น')}${row('ราคา', p.P != null ? bt(p.P) : '', 's-price', 'ราคาขาย')}${row('คืนทุนเมื่อ', p.be ? beText(p.be) : '', 's-price', 'ราคาขาย')}`));
  if (d.mode === 'pre') g.push(grp('การรับจอง', `${row('วันนัดรับของ', p.pick ? thd(p.pick) : '', 's-qty')}${row('ปิดรับจอง', p.close ? thd(p.close) : '', 's-qty', p.pick ? 'จำนวนวันที่ใช้เตรียมของ' : 'วันนัดรับของ')}${row('รับจองสูงสุด', p.qP != null ? `${p.qP} ชิ้น` : '', 's-qty', d.source === 'buy' ? 'จำนวนที่หามาได้' : 'จำนวนที่ทำไหว')}`));
  else g.push(grp('จำนวนที่จะทำ', `${row('จะทำ', p.qR != null ? `${p.qR} ชิ้น` : '', 's-qty', d.mode ? 'จำนวนที่จะทำ' : 'วิธีขาย')}${row('เงินที่ต้องเตรียม', p.qR != null && p.V != null ? bt(r2(p.V * p.qR + p.F)) : '', 's-qty', 'จำนวนที่จะทำ')}`));
  g.push(grp('หน้าประกาศ', `${row('รูป', d.imgs.length ? `${d.imgs.length} รูป` : '', 's-ad', 'รูปสินค้า')}${row('หมวด', d.cat || '', 's-ad', 'หมวดสินค้า')}${row('จุดนัดรับ', d.place || '', 's-ad', 'จุดนัดรับของ')}${row('ช่วงเวลา', d.slots.join(', '), 's-ad', 'ช่วงเวลานัดรับ')}${row('รายละเอียด', d.desc.trim() ? 'ใส่แล้ว' : '', 's-ad')}`));
  const iss = (cls, go, t, s) => `<button type="button" class="rv iss ${cls}" ${jump(go, s)}>${I('alert', 18)}<span class="rv-v">${esc(t)}</span><span class="rv-go">ไปใส่</span>${I('chev', 18)}</button>`;
  const head = miss.length
    ? `<div class="rv-sum bad">${I('alert', 20)}<p><b>ยังลงขายไม่ได้ ขาดอีก ${miss.length} อย่าง</b>แตะแต่ละข้อเพื่อกระโดดไปใส่ แล้วกด "กลับไปหน้าตรวจแผน"</p></div><section class="card list">${miss.map(([go, t, s]) => iss('req', go, t, s)).join('')}</section>`
    : `<div class="rv-sum ok">${I('done', 20)}<p><b>ใส่ครบทุกอย่างแล้ว</b>${prob.length ? 'ลงขายได้ แต่ยังมีตัวเลขที่ควรแก้' : 'ตัวเลขไม่ขัดกัน พร้อมลงขาย'}</p></div>`;
  const probs = prob.length ? `<h2 class="sec">ตัวเลขที่ยังขัดกัน<small>ลงขายได้ แต่ควรแก้ก่อน</small></h2><section class="card list">${prob.map(([go, t, s]) => iss('bad', go, t, s)).join('')}</section>` : '';
  return `${head}${probs}${g.join('')}<h2 class="sec">หน้าประกาศที่คนจะเห็น</h2>${listing()}`;
}

/* ---------- ส่งแผนให้แอป EduMarket ตอนกด "ลงขาย" ---------- */
const isoD = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : null);
function exportPlan() {
  const d = S.d, p = plan();
  return {
    productId: d.productId || null, roundId: d.roundId || null,
    name: d.name.trim(), who: d.who.slice(), mode: d.mode, fit: { ...d.fit },
    source: d.source || null,
    /* v81: ต้นทุนช่องเดียวต่อแบบ */
    costItems: [
      p.V != null ? { type: 'variable', label: 'ต้นทุนต่อชิ้น', what: '', amount: r2(p.V), coversUnits: 1 } : null,
      p.F > 0 ? { type: 'fixed', label: 'ต้นทุนครั้งเดียว', what: '', amount: r2(p.F), coversUnits: null } : null,
    ].filter(Boolean),
    variablePerUnit: p.V == null ? null : r2(p.V), fixedCost: r2(p.F || 0), price: p.P,
    breakEvenUnits: p.be && !p.be.none ? p.be.units : null,
    qty: d.mode === 'pre' ? p.qP : p.qR,
    pickupDate: d.mode === 'pre' ? isoD(p.pick) : null, closeDate: d.mode === 'pre' ? isoD(p.close) : null, prepDays: d.mode === 'pre' ? p.days : null,
    capChecks: Object.keys(S.lab.capChk || {}).filter((k) => S.lab.capChk[k]),
    image: d.img || '', images: d.imgs.slice(), category: d.cat, place: d.place, slots: d.slots.slice(), description: d.desc.trim(),
  };
}
