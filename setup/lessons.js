'use strict';
/* เนื้อหาแต่ละขั้น (รอบ 6): ขายออนไลน์ในแอป ไม่มีหน้าร้าน
   หนึ่งเรื่องอยู่หน้าเดียว: ด้านบน "เรียนรู้" (ตัวอย่างอยู่ในกล่องสีฟ้า) → ด้านล่างกรอบ "ของเรา" สีเขียวมะนาว ใส่ค่าจริง
   ไม่มีหน้าเปิดขั้น ไม่มีควิซ ลำดับขั้น (n) กำหนดใน screens()
   missing() คืน [หน้า, ชื่อข้อมูล, ตัวเลือก CSS ของช่องนั้น] เพื่อให้กดจากหน้าตรวจแผนแล้วกระโดดไปที่ช่องได้เลย */

const CH = {
  p: { t: 'วิธีขาย', ic: 'pkg' },
  c: { t: 'ต้นทุน', ic: 'receipt' },
  q: { t: 'ราคาและจุดคุ้มทุน', ic: 'tag' },
  n: { get t() { return S.d.mode === 'pre' ? 'การรับจอง' : 'จำนวนที่จะทำ'; }, get ic() { return S.d.mode === 'pre' ? 'cal' : 'layers'; } },
  L: { t: 'หน้าประกาศ', ic: 'mega' },
  R: { t: 'ตรวจแผนและลงขาย', ic: 'done' },
};

/* v132: เรื่องเล่าต่อเนื่อง "ร้านคุกกี้ของพลอย" เชื่อมทุกขั้น (สั้น ๆ ต่อจากบทเกริ่น) · ตัวอย่างทุกกล่องเป็นร้านของพลอย */
const STORY = {
  's-prod': 'พลอย ม.4 อยากขายคุกกี้เนยสดให้เพื่อนในแอป ก่อนอบชิ้นแรก เธอต้องเลือกก่อนว่าจะทำไว้ก่อน หรือรับจองก่อน',
  's-cost': 'พลอยเลือกวิธีขายได้แล้ว ต่อไปต้องรู้ว่าคุกกี้ 1 ชิ้นต้องจ่ายอะไรบ้าง และอะไรที่จ่ายครั้งเดียว',
  's-price': 'รู้ต้นทุนแล้ว พลอยอยากรู้ว่าจะตั้งราคาเท่าไร และต้องขายกี่ชิ้นถึงจะได้เงินที่จ่ายไปคืน',
  's-qty': () => (S.d.mode === 'pre' ? 'พลอยเลือกรับจองก่อน จึงต้องเลือกวันเปิดรับจอง วันปิดรับจอง และวันส่งคุกกี้ให้เพื่อน' : 'ราคาได้แล้ว พลอยต้องคิดต่อว่าจะอบไว้กี่ชิ้น ไม่ให้เหลือและไม่ให้ขาด'),
  's-ad': 'คุกกี้พร้อมแล้ว เหลือทำโพสต์ให้เพื่อนเห็นแล้วอยากกดสั่ง',
  's-review': 'ก่อนกดลงขาย พลอยตรวจแผนอีกรอบ ตอนนี้ถึงตาร้านเราแล้ว',
};
const PLOY_AV = '<span class="ploy-av" aria-hidden="true">พ</span>';
function storyCard() {
  const t = STORY[S.at];
  const txt = typeof t === 'function' ? t() : t;
  return txt ? `<div class="story">${PLOY_AV}<div class="story-b"><p class="story-n">พลอย<span>ร้านคุกกี้ของพลอย</span></p><p class="story-t">${txt}</p></div></div>` : '';
}
/* หัวกล่องตัวอย่าง: บอกชัดว่าเป็นร้านพลอย ไม่ใช่ร้านเรา */
const ployHead = (t) => `<span class="ex-who">${PLOY_AV}<span>ร้านคุกกี้ของพลอย</span></span>${t}`;
/* หัวการ์ดของเรา: บอกชัดว่าเป็นร้านเรา (ชื่อร้านจริงจากแอป) */
const SHOP = () => (HOST && HOST.shopName ? HOST.shopName : '');
const oursHead = (t) => `<div class="ours-h"><span class="ours-av" aria-hidden="true">${esc((SHOP() || 'ร').trim().charAt(0))}</span><span class="ours-n"><b>ร้านเรา</b>${SHOP() ? `<small>${esc(SHOP())}</small>` : ''}</span></div>${t ? `<p class="mh0 our-q">${t}</p>` : ''}`;

/* ===== 1. วิธีขาย ===== */
/* v81: ขั้นที่ 1 เหลือคำอธิบาย 2 รูปแบบ แล้วกรอกเลย (ไม่มีคำถามช่วยเลือก แถบแนะนำ และตัวอย่างใต้ตัวเลือก) */
function sProd() {
  /* v95: ไม่ถามชื่อสินค้าที่ขั้นนี้แล้ว (ไปกรอกตอนทำหน้าประกาศ) เหลือบล็อกใหญ่ 2 อันให้เลือกวิธีขาย */
  const BIG = { pre: ['wait', 't-vio', 'พรีออเดอร์', 'รับจองก่อน แล้วค่อยทำตามจำนวน'], ready: ['box', 't-amb', 'ทำของเตรียมไว้ขาย', 'ทำเสร็จก่อน ใครสั่งรับได้เลย'] };
  const pick = (m) => `<button type="button" class="bigpick ${S.d.mode === m ? 'on' : ''}" data-set="d.mode" data-v="${m}" aria-pressed="${S.d.mode === m}">${art(BIG[m][0], BIG[m][1])}<span class="bp-t">${BIG[m][2]}</span><span class="bp-s">${BIG[m][3]}</span><span class="bp-ck">${I('check', 14, 3)}</span></button>`;
  /* v97: สั้นลง เหลือหัวข้อ + 2 รูปแบบ อย่างละบรรทัด */
  return `<div class="topic">${learn('การขายภายในแอปมี 2 รูปแบบ', `<div class="card defs2">
        <div class="d2"><span class="num">1</span><div><p class="d2-t">ทำไว้ก่อน</p><p>ทำของเสร็จแล้วค่อยขาย ใครสั่งรับได้เลย</p></div></div>
        <div class="d2"><span class="num">2</span><div><p class="d2-t">รับจองก่อน</p><p>ให้คนจองก่อน ได้จำนวนแล้วค่อยทำ</p></div></div>
      </div>`)}
    ${mine('เลือกวิธีขาย', `<div class="bigpicks">${pick('pre')}${pick('ready')}</div>`)}</div>`;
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
  const src = false; /* v89: ตัดคำถามทำเอง/ซื้อมาขายต่อออกแล้ว */
  const types = `<div class="tiles">
      <div class="tile">${art('flour', 't-amb')}<p class="tile-t"><i class="k a"></i>ต้นทุนต่อชิ้น</p><p class="tile-en">ต้นทุนผันแปร (Variable cost)</p><p>ทำเพิ่ม 1 ชิ้น ต้องจ่ายเพิ่ม ยิ่งทำมาก ยิ่งจ่ายมาก</p><p class="tile-e">เช่น วัตถุดิบ ถุง กล่อง สติกเกอร์</p></div>
      <div class="tile">${art('mold', 't-sky')}<p class="tile-t"><i class="k b"></i>ต้นทุนครั้งเดียว</p><p class="tile-en">ต้นทุนคงที่ (Fixed cost)</p><p>จ่ายครั้งเดียว ทำ 1 ชิ้นหรือ 50 ชิ้นก็จ่ายเท่าเดิม</p><p class="tile-e">เช่น แม่พิมพ์ กรรไกร ค่ารถไปซื้อของ</p></div></div>`;
  const q = clamp(Number(S.lab.cq) || 0, 5, 50);
  return `<div class="topic">${learn('ต้นทุนมี 2 แบบ', `<p class="lead">ถามตัวเองว่า <b>ทำเพิ่ม 1 ชิ้น ต้องจ่ายเพิ่มไหม</b> ถ้าใช่ คือต้นทุนต่อชิ้น ถ้าไม่ คือต้นทุนครั้งเดียว</p>${types}
      ${exBox(ployHead('คุกกี้เนยสด'), `<p class="ex-p">พลอยจ่ายค่าวัตถุดิบ (แป้ง เนย น้ำตาล ถุง) ตกชิ้นละ <b>8 บาท</b> ทำกี่ชิ้นก็ต้องจ่ายเพิ่มชิ้นละ 8 บาท ส่วนแม่พิมพ์กับค่ารถไปซื้อของ รวม <b>120 บาท</b> จ่ายครั้งเดียว ทำ 10 ชิ้นหรือ 50 ชิ้นก็ 120 บาทเท่าเดิม</p>
        <p class="ex-q">ลองเลื่อน "ทำกี่ชิ้น" แล้วดูว่าแถบไหนยาวขึ้น แถบไหนเท่าเดิม</p>${P('types', typesPart(8, 120, q, 50, 'ค่าวัตถุดิบ', 'แม่พิมพ์ ค่ารถ'))}${slider('lab.cq', 'ทำกี่ชิ้น', 5, 50, 5, (v) => `${v} ชิ้น`)}`)}`)}
    ${mine(`ต้นทุนของ${esc(NM())}`, `      <section class="card cost1" data-anchor="vc"><p class="mh0"><i class="k a"></i>ต้นทุนต่อชิ้น</p>
        ${field('d.vcU', src ? 'ซื้อมาขาย 1 ชิ้น จ่ายรวมชิ้นละ' : 'ทำเพิ่ม 1 ชิ้น ต้องจ่ายรวม', { suf: 'บาท' })}</section>
      <section class="card cost1"><p class="mh0"><i class="k b"></i>ต้นทุนครั้งเดียว</p>
        ${field('d.fcT', 'จ่ายครั้งเดียวรวม', { suf: 'บาท' })}</section>
      <p class="mh mh-big">ลองเลื่อนดูกับต้นทุนของเรา</p>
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
  return `<div class="lab-head">${head}</div>${dragWrap(src.qk, 0, src.qMax, profitChart('be', P0, V, F, q, src.qMax))}<div class="lab-off">${off}</div>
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
/* v104: อ่านกราฟการ์ดเดียว: แกน 2 แกน แล้วจุดคุ้มทุน (ความหมาย + วิธีคิด) อยู่ที่เดียว ไม่พูดซ้ำกับหัวข้อ */
/* v132: วิธีอ่านกราฟแบบเรียบ: 3 แถว แต่ละแถวมีภาพเล็กบอกสิ่งที่อ่าน */
function readPart() {
  const ax = (d) => `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `<div class="card howread2">
    <p class="hr2-h">อ่านกราฟยังไง</p>
    <div class="hr2-r"><span class="hr2-i">${ax('M4 20h20M19 15l5 5-5 5')}</span><p><b>แกนนอน</b><span>ขายได้กี่ชิ้น</span></p></div>
    <div class="hr2-r"><span class="hr2-i">${ax('M8 24V4M3 9l5-5 5 5')}</span><p><b>แกนตั้ง</b><span>เงิน (บาท)</span></p></div>
    <div class="hr2-r be"><span class="hr2-i"><i></i></span><p><b>จุดสีเขียว คือจุดคุ้มทุน</b><span>ขายถึงตรงนี้ได้เงินคืนครบพอดี ขายเกินจากนี้คือกำไร</span></p></div>
  </div>`;
}
function sPrice() {
  const src = calcSrc();
  const sliders = `${slider(src.pk, 'ราคาต่อชิ้น', 1, src.pMax, src.pMax > 100 ? 5 : 1, (v) => `${v} บาท`, calcVals(src).P0)}${slider(src.qk, 'ขายได้', 0, src.qMax, src.qMax > 200 ? 5 : 1, (v) => `${v} ชิ้น`, calcVals(src).q)}`;
  const box = src.own
    ? calcBox(`ใช้ต้นทุนของ${esc(NM())}: ต่อชิ้น ${fmt(src.V)} บาท ครั้งเดียว ${fmt(src.F)} บาท`, '',
      `${P('lab', labPart())}${P('sliders', sliders)}${P('use', usePart())}`)
    : exBox(ployHead('ต้นทุนต่อชิ้น 8 บาท ต้นทุนครั้งเดียว 120 บาท'), `${P('lab', labPart())}${sliders}<div class="ms"><p class="ms-h">ลองทำดู</p>${P('ms', missionsPart())}</div>`,
      'เรื่องสมมติ ใส่ต้นทุนในขั้นที่ 2 แล้วกล่องนี้จะใช้ต้นทุนของเราแทน');
  const read = P('read', readPart());
  /* พับเนื้อหาแล้ว ตัวช่วยคำนวณที่ใช้ต้นทุนของเรายังอยู่ข้างนอก */
  const toolOut = FOLD() && src.own;
  return `<div class="topic">${learn('ราคาและจุดคุ้มทุน', `<p class="lead">ตั้งราคาแล้ว ต้องขายกี่ชิ้นถึงจะคืนทุน ดูได้จากกราฟ</p>
      ${read}
      ${toolOut ? '' : box}`)}
    ${toolOut ? box : ''}
    ${mine(`ราคาของ${esc(NM())}`, `<div class="card">${field('d.price', 'ราคาขาย', { suf: 'บาทต่อชิ้น' })}${P('pres', priceRes())}</div>`)}</div>`;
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
  return `${diffHead(n, 'ร้านพลอย')}${caseLab(20, 8, 0, Q, EXD, 40, 'ร้านพลอย')}`;
}
function qtyReady() {
  const p = plan(), Q = p.qR, ok = p.V != null && p.P != null && Q != null;
  const who = ''; /* v81: ไม่มีกลุ่มลูกค้าแล้ว */
  return `<div class="topic">${learn('จะทำกี่ชิ้นดี', `<p class="lead">ทำไว้ก่อนต้องเดาจำนวนเอง เดาพลาดได้ 2 แบบ</p>
      <div class="duo">
        <section class="card two-case waste">${art('left', 't-red', 'sm2')}<p class="case-k">ทำเกิน</p><h3 class="duo-t">ขาดทุนจากของเหลือ</h3><p>ของขายไม่ออก เงินค่าวัตถุดิบที่จ่ายไปแล้วไม่ได้คืน</p></section>
        <section class="card two-case miss">${art('people', 't-amb', 'sm2')}<p class="case-k">ทำขาด</p><h3 class="duo-t">ค่าเสียโอกาส</h3><p>ของหมด แต่ยังมีคนอยากซื้อ กำไรที่ควรได้จึงหายไป</p></section>
      </div>
      ${exBox(ployHead(`ราคา 20 บาท ต้นทุนต่อชิ้น 8 บาท มีคนอยากซื้อ ${EXD} ชิ้น`), `${P('made', exCasePart())}${slider('lab.diff', 'ร้านพลอยทำเกินหรือทำขาดกี่ชิ้น', -15, 15, 1, diffTxt)}`, 'เรื่องสมมติ ไม่ใช่ร้านเรา')}`)}
    ${mine('จำนวนที่จะทำ', `<div class="card our-card">${oursHead('')}${stepper('d.qtyR', `จะทำ${esc(NM())}ไว้รอบแรก`, { min: 0, max: 9999, suf: 'ชิ้น' })}${P('qr', qtyRPart())}</div>
      ${ok ? `<div class="card our-case">${oursHead(`ถ้าคนอยากซื้อ${esc(NM())} ไม่เท่ากับที่ร้านเราทำ`)}<p class="hint0">${overUnderTxt(p.P - p.V, p.V)}</p>${P('mycase', myCasePart())}${slider('lab.myDiff', 'ร้านเราทำเกินหรือทำขาดกี่ชิ้น', myDiffRange(Q)[0], myDiffRange(Q)[1], 1, diffTxt, S.lab.myDiff == null ? 0 : S.lab.myDiff)}</div>` : ''}`)}</div>`;
}
/* v108: แนวคิดทำเกินกับทำขาด เทียบจากตัวเลขของร้านเรา (กำไรต่อชิ้น c กับต้นทุนต่อชิ้น v) */
function overUnderTxt(c, v) {
  const nums = `ร้านเราทำเกิน 1 ชิ้น เสียค่าวัตถุดิบ ${fmt(v)} บาท ทำขาด 1 ชิ้น พลาดกำไร ${fmt(c)} บาท`;
  if (c > v) return `ทำเกินจนของเหลือ อาจดีกว่าทำขาดก็ได้ ${nums} ทำเผื่อไว้นิดหน่อยจึงคุ้มกว่า`;
  if (c < v) return `ทำเกินไม่ได้ดีกว่าทำขาดเสมอไป ${nums} ทำพอดีหรือน้อยไว้ก่อนจึงเสียน้อยกว่า`;
  return `${nums} เสียเท่ากัน ทำให้ใกล้จำนวนที่คิดว่าขายได้ที่สุด`;
}
/* v81: เรื่องการรับจองเขียนใหม่ ให้เห็นเป็นลำดับเวลา และแยกคำอธิบายตามที่มาของของ (ทำเอง / ซื้อมาขาย) */
const BUY = () => false; /* v89: ไม่ถามที่มาของของแล้ว ใช้คำอธิบายแบบทำเองเสมอ */
const PREP = () => (BUY() ? 'สั่งของ รอของมาส่ง และแพ็ก' : 'ซื้อวัตถุดิบ ทำ และแพ็ก');
/* v82: รับจองตั้งแค่ 3 อย่าง เปิดรับจองกี่วัน · เตรียมของกี่วัน · ผลิตกี่ชิ้น
   รอบเปิดวันที่แอดมินอนุมัติ (ไม่ต้องเลือกวันเอง) ไม่มีช่องติ๊กเช็กลิสต์แล้ว */
const PRE3 = () => [
  ['clip', 't-vio', 'วันเปิดและปิดรับจอง', 'นานไป คนจองต้องรอของนาน สั้นไป เพื่อนเห็นโพสต์ไม่ทัน'],
  [BUY() ? 'cart' : 'bake', 't-tan', 'วันส่งของ', `เว้นเวลาหลังปิดรับจองให้พอ${PREP()} ถ้ามีเวลารอ ${BUY() ? 'เช่น รอของมาส่ง' : 'เช่น รออบ รอให้เย็น'} ก็นับด้วย`],
  ['box', 't-amb', 'รับจองได้สูงสุดกี่ชิ้น', `${BUY() ? 'ร้านมีของพอไหม มีเงินซื้อกี่ชิ้น' : 'ในวันที่เตรียม ทำไหวกี่ชิ้น'} เผื่อ${BUY() ? 'ของเสีย' : 'ทำพลาด'}ไว้นิดหน่อย ถ้าทำได้ไม่จำกัด ไม่ต้องกรอก`],
];
const EXPRE = {
  make: { t: 'คุกกี้เนยสด', open: 3, prep: 2, qty: 60, prepL: 'ทำ แพ็ก' },
  buy: { t: 'พวงกุญแจสั่งจากร้าน', open: 3, prep: 3, qty: 35, prepL: 'สั่ง รอ แพ็ก' },
};
/* แถบวัน: วันที่ 1 … วันนัดรับ (เปิดจอง = ม่วง, เตรียมของ = น้ำตาล, นัดรับ = เขียวมะนาว) */
function dayBar(open, prep, prepL) {
  const cells = [];
  for (let i = 1; i <= open; i += 1) cells.push([`วันที่ ${i}`, 't-vio', i === 1 ? 'phone' : 'clip', i === 1 ? 'เปิดจอง' : i === open ? 'ปิดจอง' : 'รับจอง']);
  for (let i = 1; i <= prep; i += 1) cells.push([`วันที่ ${open + i}`, 't-tan', BUY() ? 'cart' : 'bake', prepL]);
  cells.push([`วันที่ ${open + prep + 1}`, 't-lime', 'bag', 'นัดรับ']);
  return `<div class="days" style="grid-template-columns:repeat(${cells.length},minmax(0,1fr))">${cells.map(([d, t, a, l]) => `<div class="day"><small>${d}</small>${art(a, t, 'xs')}<span>${l}</span></div>`).join('')}</div>`;
}
function closePart() {
  const p = plan();
  if (!p.openOk) return '<p class="hint need">ยังไม่ได้ใส่จำนวนวันที่เปิดรับจอง</p>';
  if (!p.daysOk) return '<p class="hint need">ยังไม่ได้ใส่จำนวนวันที่ใช้เตรียมของ</p>';
  const bar = p.open + p.days + 1 <= 10 ? dayBar(p.open, p.days, BUY() ? 'เตรียมของ' : 'ทำ แพ็ก') : '';
  return `<div class="stats">${stat('ปิดรับจอง', `วันที่ ${p.open}`)}${stat('นัดรับของ', `วันที่ ${p.pickDay}`, 'hl')}</div>${bar}`;
}
function qtyPPart() {
  const p = plan();
  /* v83: ไม่กรอก = รับจองเท่าไรก็ได้ */
  if (p.qP == null) return good('ไม่ได้กำหนด รับจองได้ไม่จำกัด');
  if (p.V == null || p.P == null) return needPrev();
  if (!p.be || p.be.none) return '';
  if (p.qP < p.be.units) return warn(`ต่อให้มีคนจองเต็ม ${p.qP} ชิ้น ก็ยังไม่คืนทุน ต้องขายได้อย่างน้อย ${p.be.units} ชิ้น`);
  return good(`ถ้ามีคนจองเต็ม ${p.qP} ชิ้น ${sgnBt(r2(p.be.c * p.qP - p.F))}`);
}
/* v132: ปฏิทินรับจอง: เลือกวันเปิดรับจอง → วันปิดรับจอง → วันส่งของ (เก็บเป็นวันที่ แล้วคิดจำนวนวันให้ระบบเดิม) */
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_MF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_W = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const dIso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const dMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const dDiff = (a, b) => Math.round((dMs(b) - dMs(a)) / 864e5);
const todayIso = () => { const t = new Date(); return dIso(t.getFullYear(), t.getMonth(), t.getDate()); };
const dTxt = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d} ${TH_M[m - 1]}`; };
const CAL_SLOTS = [['start', 'd.dStart', 'เปิดรับจอง', 't-vio'], ['end', 'd.dEnd', 'ปิดรับจอง', 't-vio'], ['ship', 'd.dShip', 'ส่งของ', 't-lime']];
function calPick() {
  const d = S.d, want = S.lab.calPick;
  if (want && CAL_SLOTS.some(([k]) => k === want)) return want;
  return !d.dStart ? 'start' : !d.dEnd ? 'end' : 'ship';
}
/* หลังเลือกวัน: เรียงให้ถูก แล้วคิด "เปิดรับจองกี่วัน" กับ "เตรียมของกี่วัน" ให้ส่วนอื่นของแผนใช้ต่อ */
function calSync(k) {
  const d = S.d;
  if (k === 'd.dStart' && d.dEnd && dDiff(d.dStart, d.dEnd) < 0) d.dEnd = '';
  if ((k === 'd.dStart' || k === 'd.dEnd') && d.dShip && d.dEnd && dDiff(d.dEnd, d.dShip) < 1) d.dShip = '';
  d.dOpen = d.dStart && d.dEnd ? String(dDiff(d.dStart, d.dEnd) + 1) : '';
  d.dPrep = d.dEnd && d.dShip ? String(dDiff(d.dEnd, d.dShip) - 1) : '';
  const next = { 'd.dStart': 'end', 'd.dEnd': 'ship', 'd.dShip': 'ship' }[k];
  if (next) S.lab.calPick = next;
}
function preCal() {
  const d = S.d, pick = calPick(), today = todayIso();
  const base = S.lab.calMon || (d.dStart || today).slice(0, 7);
  const [y, m] = base.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const prevMon = dIso(m === 1 ? y - 1 : y, (m + 10) % 12, 1).slice(0, 7), nextMon = dIso(m === 12 ? y + 1 : y, m % 12, 1).slice(0, 7);
  const canPrev = prevMon >= today.slice(0, 7);
  const minFor = pick === 'start' ? today : pick === 'end' ? (d.dStart || today) : d.dEnd ? dIso(...(() => { const t = new Date(dMs(d.dEnd) + 864e5); return [t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()]; })()) : today;
  const slotKey = CAL_SLOTS.find(([k]) => k === pick)[1];
  const slots = `<div class="cal-slots" role="group" aria-label="เลือกวันไหน">${CAL_SLOTS.map(([k, path, label]) => `<button type="button" class="cal-slot s-${k} ${pick === k ? 'on' : ''}" data-set="lab.calPick" data-v="${k}" aria-pressed="${pick === k}"><small>${label}</small><b>${get(path) ? dTxt(get(path)) : 'เลือกวัน'}</b></button>`).join('')}</div>`;
  let cells = '';
  for (let i = 0; i < first; i += 1) cells += '<span class="cal-d is-blank"></span>';
  for (let dd = 1; dd <= nDays; dd += 1) {
    const iso = dIso(y, m - 1, dd);
    const cls = [];
    if (iso === today) cls.push('is-today');
    if (d.dStart && d.dEnd && iso >= d.dStart && iso <= d.dEnd) cls.push('in-open');
    if (d.dEnd && d.dShip && iso > d.dEnd && iso < d.dShip) cls.push('in-prep');
    if (iso === d.dStart) cls.push('is-start');
    if (iso === d.dEnd) cls.push('is-end');
    if (iso === d.dShip) cls.push('is-ship');
    /* ช่วงวันที่ข้ามสัปดาห์: ปิดหัวท้ายแถบให้โค้งตรงขอบแถว */
    const col = (first + dd - 1) % 7;
    if (col === 0 || dd === 1) cls.push('row-s');
    if (col === 6 || dd === nDays) cls.push('row-e');
    const off = iso < minFor;
    cells += `<button type="button" class="cal-d ${cls.join(' ')}" ${off ? 'disabled' : `data-set="${slotKey}" data-v="${iso}"`} aria-label="${dd} ${TH_MF[m - 1]}">${dd}</button>`;
  }
  const p = plan();
  const sum = p.openOk && p.daysOk
    ? `<div class="cal-sum"><span><i class="k-open"></i>เปิดรับจอง ${p.open} วัน</span><span><i class="k-prep"></i>เตรียมของ ${p.days} วัน</span><span><i class="k-ship"></i>ส่งของ ${dTxt(d.dShip)}</span></div>`
    : `<p class="cal-hint">แตะวันที่ในปฏิทิน เพื่อเลือก${CAL_SLOTS.find(([k]) => k === pick)[2]}</p>`;
  return `${slots}<div class="cal"><div class="cal-h"><button type="button" class="icon-btn" ${canPrev ? `data-set="lab.calMon" data-v="${prevMon}"` : 'disabled'} aria-label="เดือนก่อน">${I('back', 18)}</button><b>${TH_MF[m - 1]} ${y + 543}</b><button type="button" class="icon-btn cal-next" data-set="lab.calMon" data-v="${nextMon}" aria-label="เดือนถัดไป">${I('chev', 18)}</button></div>
    <div class="cal-w">${TH_W.map((w) => `<span>${w}</span>`).join('')}</div><div class="cal-g">${cells}</div></div>${sum}`;
}
function qtyPre() {
  const k = BUY() ? 'buy' : 'make', ex = EXPRE[k], verb = BUY() ? 'ซื้อของ' : 'ทำ';
  const steps = [
    ['phone', 't-sky', 'เปิดรับจอง', 'ถึงวันเปิดที่เลือกไว้ (หลังแอดมินอนุมัติโพสต์) คนกดจองได้'],
    ['clip', 't-vio', 'ปิดรับจอง', 'ถึงวันปิดที่เลือกไว้ แอปปิดให้เอง ตอนนี้รู้แล้วว่ามีคนจองกี่ชิ้น'],
    [BUY() ? 'cart' : 'bake', 't-tan', 'เตรียมของ', `${PREP()} ตามจำนวนที่มีคนจองจริง`],
    ['bag', 't-lime', 'วันส่งของ', 'ส่งของให้คนที่จองตามวันที่เลือกไว้'],
  ];
  return `<div class="topic">${learn(`รับจองก่อน แล้วค่อย${verb}`, `<p class="lead">ปิดรับจองแล้วรู้จำนวนแน่นอน ค่อย${verb}ตามนั้น ของไม่เหลือ</p>
      <div class="card pre-tl">${steps.map(([a, t, h, sub], i) => `<div class="pre-st">${art(a, t, 'sm2')}<div><p class="pre-h"><span class="num">${i + 1}</span>${h}</p><p>${sub}</p></div></div>`).join('')}</div>
      <p class="sub">เราเลือกเองแค่ 3 อย่าง ในปฏิทินด้านล่าง</p>
      <div class="cons">${PRE3().map(([a, t, h, sub]) => `<div class="con">${art(a, t, 'sm2')}<p class="con-t">${h}</p><p>${sub}</p></div>`).join('')}</div>
      ${exBox(ployHead(ex.t), `<div class="kvs ex-kv"><div class="kv"><span>เปิดรับจอง</span><b>${ex.open} วัน</b></div><div class="kv"><span>เตรียมของ</span><b>${ex.prep} วัน</b></div><div class="kv"><span>รับจองสูงสุด</span><b>${ex.qty} ชิ้น</b></div></div>
        ${dayBar(ex.open, ex.prep, ex.prepL)}
        <div class="sumline"><span>ปิดรับจองวันที่ ${ex.open}</span><b>นัดรับวันที่ ${ex.open + ex.prep + 1}</b></div>`, 'เรื่องสมมติ ไม่ใช่ร้านเรา')}`)}
    ${mine('การรับจองของเรา', `<div class="card our-card" data-anchor="cal">${oursHead('')}${P('cal', preCal())}</div>
      <div class="card">${stepper('d.qtyP', 'จำนวนชิ้นสูงสุดที่รับจอง', { min: 0, max: 9999, suf: 'ชิ้น' })}${P('qp', qtyPPart())}</div>`)}</div>`;
}
function sQty() {
  if (S.d.mode === 'pre') return qtyPre();
  if (S.d.mode === 'ready') return qtyReady();
  return `<p class="hint">เลือกวิธีขายในขั้นที่ 1 ก่อน</p><button type="button" class="btn-g" data-go="s-prod">ไปเลือกวิธีขาย</button>`;
}

/* ===== 5. หน้าประกาศ ===== */
/* เปิดในแอป: ใช้หมวดสินค้าชุดเดียวกับตลาดนัด · v90: ไม่มีจุดนัดรับ/ช่วงเวลาในโพสต์แล้ว (นัดกันในแชท) */
const CATS = (HOST && HOST.categories && HOST.categories.length) ? HOST.categories : ['อาหาร', 'ของกินเล่น', 'เครื่องดื่ม', 'ขนม', 'เครื่องเขียน', 'งานฝีมือ', 'ของใช้', 'อื่นๆ'];
const TIPS = [
  ['camera', 't-red', 'รูปชัด เห็นของจริง', 'ถ่ายในที่สว่าง เห็นทั้งชิ้น คนซื้อดูรูปก่อนอ่านอย่างอื่น'],
  ['name', 't-lime', 'ชื่อบอกว่าเป็นอะไร', 'เช่น คุกกี้เนยสด ช็อกชิป ดีกว่าแค่ คุกกี้'],
  ['star', 't-amb', 'บอกจุดเด่น', 'ทำไมต้องซื้อของเรา เช่น อบใหม่ทุกเช้า ใช้เนยแท้'],
];
function sampleAd() {
  const mk = (n) => `<span class="mk">${n}</span>`;
  return `<div class="listing sample"><div class="ls-img t-tan">${ART.bake}<span class="ls-badge ready">พร้อมส่ง</span>${mk(1)}</div><div class="ls-b">
    <p class="ls-cat">ขนม</p><h3>คุกกี้เนยสด ช็อกชิป ${mk(2)}</h3><p class="ls-price">20 บาท</p>
    <p class="ls-desc">อบใหม่ทุกเช้า ใช้เนยแท้ ถุงละ 3 ชิ้น ${mk(3)}</p></div></div>`;
}
function listing() {
  const d = S.d, p = plan();
  const when = d.mode === 'pre' && p.pickDay ? (d.dStart && d.dShip ? `รับจอง ${dTxt(d.dStart)} – ${dTxt(d.dEnd)} ส่งของ ${dTxt(d.dShip)}` : `รับจอง ${p.open} วัน นัดรับวันที่ ${p.pickDay} นับจากวันลงขาย`) : '';
  return `<div class="listing"><div class="ls-img">${d.img ? `<img src="${d.img}" alt="">` : I('img', 40, 1.4)}${d.mode ? `<span class="ls-badge ${d.mode}">${d.mode === 'pre' ? 'พรีออเดอร์' : 'พร้อมส่ง'}</span>` : ''}</div><div class="ls-b">
    ${d.cat ? `<p class="ls-cat">${esc(d.cat)}</p>` : ''}<h3>${d.name.trim() ? esc(d.name.trim()) : '<span class="muted">ชื่อสินค้า</span>'}</h3>
    <p class="ls-price">${priceHtml()}</p>
    ${(() => { const c = promoCalc(); return c && !c.err && c.type === 'voucher' ? `<p class="ls-meta">${I('tag', 16)}<span>${esc(c.title)}</span></p>` : ''; })()}
    ${when ? `<p class="ls-meta">${I('cal', 16)}<span>${when}</span></p>` : ''}
    ${d.mode === 'pre' && p.qP != null ? `<p class="ls-meta">${I('clip', 16)}<span>รับจองสูงสุด ${p.qP} ชิ้น</span></p>` : ''}
    ${d.desc.trim() ? `<p class="ls-desc">${esc(d.desc.trim())}</p>` : ''}</div></div>`;
}
/* v141: โปรโมชันในขั้นหน้าประกาศ · คิดราคาหลังลดแบบเดียวกับแอป (lib/pricing.js unitDiscount) */
function promoCalc() {
  const d = S.d, p = plan();
  if (!d.promo || d.promo === 'none') return null;
  const val = num(d.prVal), min = Math.round(num(d.prMin) || 0), pct = d.prUnit === 'percent';
  const valTxt = val > 0 ? (pct ? `ลด ${fmt(val)}%` : `ลด ${fmt(val)} บาท`) : '';
  const off = val > 0 && p.P != null ? Math.min(p.P, pct ? r2((p.P * val) / 100) : val) : null;
  const after = off != null ? r2(p.P - off) : null;
  const err = !(val > 0) ? 'ใส่ว่าจะลดเท่าไร' : pct && val > 100 ? 'ลดเกิน 100% ไม่ได้' : d.promo === 'voucher' && min < 2 ? 'ซื้อครบอย่างน้อย 2 ชิ้น' : '';
  const loss = !err && d.promo === 'discount' && after != null && p.V != null && after < p.V;
  const title = d.promo === 'voucher' ? `ซื้อครบ ${min || '...'} ชิ้น ${valTxt}` : `${valTxt} สินค้าที่ร่วมรายการ`;
  return { type: d.promo, val, min, pct, valTxt, after, err, loss, title };
}
function promoBox() {
  const d = S.d, c = promoCalc(), p = plan();
  const pick = (k, t, s2) => `<button type="button" class="pr-pick ${(d.promo || 'none') === k ? 'on' : ''}" data-set="d.promo" data-v="${k}" aria-pressed="${(d.promo || 'none') === k}"><b>${t}</b>${s2 ? `<small>${s2}</small>` : ''}</button>`;
  return `<span class="fl" data-anchor="promo">โปรโมชัน<small>ไม่ใส่ก็ได้ เพิ่มหรือแก้ทีหลังได้ที่ร้านของฉัน</small></span>
    <div class="pr-picks">${pick('none', 'ไม่มีโปร')}${pick('discount', 'ส่วนลดสินค้า', 'ลดราคาชิ้นนี้')}${pick('voucher', 'ซื้อครบลด', 'ครบกี่ชิ้น ลดให้เอง')}</div>
    ${c ? `<div class="pr-form">
      ${c.type === 'voucher' ? field('d.prMin', 'ซื้อครบกี่ชิ้น', { int: true, ph: 'เช่น 3', suf: 'ชิ้น' }) : ''}
      <span class="fl">ลดเท่าไร</span>
      <div class="pr-val">${seg('d.prUnit', [['amount', 'บาท'], ['percent', '%']])}${field('d.prVal', '', { ph: d.prUnit === 'percent' ? 'เช่น 10' : 'เช่น 5', suf: d.prUnit === 'percent' ? '%' : 'บาท' })}</div>
      ${P('promo-note', promoNote())}
    </div>` : ''}`;
}
function promoNote() {
  const c = promoCalc(), p = plan();
  if (!c) return '';
  if (c.err) return `<p class="pr-note">${c.err}</p>`;
  if (c.type === 'voucher') return `<p class="pr-note ok">${esc(c.title)} ลดให้เองตอนลูกค้าสั่ง ขึ้นในโพสต์ทุกชิ้นของร้าน</p>`;
  if (c.after == null) return '<p class="pr-note">ใส่ราคาขายในขั้นที่ 3 ก่อน จะเห็นราคาหลังลด</p>';
  return `<p class="pr-note ${c.loss ? 'bad' : 'ok'}">ราคาหลังลด ${fmt(c.after)} บาท${c.loss ? ` ต่ำกว่าต้นทุนต่อชิ้น ${fmt(p.V)} บาท ขายชิ้นละขาดทุน ${fmt(r2(p.V - c.after))} บาท` : ''}</p>`;
}
function priceHtml(cls) {
  const p = plan(), c = promoCalc();
  if (p.P == null) return '<span class="muted">ยังไม่ได้ตั้งราคา</span>';
  if (c && !c.err && c.type === 'discount' && c.after != null && c.after < p.P) return `<s class="pr-old">${fmt(p.P)}</s> ${fmt(c.after)} บาท`;
  return `${fmt(p.P)} บาท`;
}
/* v139: ดูตัวอย่างได้ 2 แบบ: หน้าตลาดนัด (การ์ดเล็กในตาราง) · หน้าร้านค้า (โพสต์เต็มในร้าน) */
function marketCard() {
  const d = S.d, p = plan();
  return `<div class="pv-grid"><div class="pv-card"><div class="pv-img">${d.img ? `<img src="${d.img}" alt="">` : I('img', 34, 1.4)}${d.mode ? `<span class="ls-badge ${d.mode}">${d.mode === 'pre' ? 'พรีออเดอร์' : 'พร้อมส่ง'}</span>` : ''}</div>
    <div class="pv-b"><p class="pv-name">${d.name.trim() ? esc(d.name.trim()) : '<span class="muted">ชื่อสินค้า</span>'}</p>${SHOP() ? `<p class="pv-shop">${esc(SHOP())}</p>` : ''}
    <p class="pv-price">${priceHtml()}</p></div></div>
    <div class="pv-card is-ghost" aria-hidden="true"><div class="pv-img"></div><div class="pv-b"><i></i><i></i><i></i></div></div></div>`;
}
function preview() {
  const v = S.lab.pv === 'shop' ? 'shop' : 'market';
  return `<div class="seg pv-seg" role="tablist" aria-label="ดูตัวอย่าง">${[['market', 'หน้าตลาดนัด'], ['shop', 'หน้าร้านค้า']].map(([k, t]) => `<button type="button" role="tab" aria-selected="${v === k}" class="${v === k ? 'on' : ''}" data-set="lab.pv" data-v="${k}">${t}</button>`).join('')}</div>
    ${v === 'market' ? marketCard() : `${SHOP() ? `<p class="pv-shophead">${I('shop', 16)}<span>${esc(SHOP())}</span></p>` : ''}${listing()}`}`;
}
function sAd() {
  const d = S.d;
  return `<div class="topic">${learn('ประกาศแบบไหน คนอยากสั่ง', `<p class="lead">คนซื้อเห็นแค่หน้าประกาศ ควรมี 3 อย่างนี้</p>
      <div class="cons tips">${TIPS.map(([k, t, h, s], i) => `<div class="con">${art(k, t, 'sm2')}<p class="con-t"><span class="mk in">${i + 1}</span>${h}</p><p>${s}</p></div>`).join('')}</div>
      ${exBox(ployHead('โพสต์คุกกี้ที่ครบ 3 อย่าง'), sampleAd(), 'ตัวเลขในวงกลมตรงกับ 3 ข้อด้านบน ไม่ใช่โพสต์ของเรา')}`)}
    ${mine(`หน้าประกาศของ${esc(NM())}`, `<div class="card">
      ${field('d.name', 'ชื่อสินค้า', { type: 'text', ph: 'เช่น คุกกี้เนยสด ช็อกชิป', max: 60, cells: NAME_CELLS, hint: 'ไม่เกิน 20 ตัวอักษร ให้อยู่บรรทัดเดียวในตลาดนัด' })}
      <span class="fl" data-anchor="img">รูปสินค้า<small>ได้สูงสุด ${MAXIMG} รูป</small></span>
      ${P('ph', `<div class="photos">${d.imgs.map((src, i) => `<div class="ph-t${i === 0 ? ' is-cover' : ''}"><button type="button" class="ph-img" data-imgcover="${i}" aria-label="${i === 0 ? 'รูปหลัก' : 'ตั้งเป็นรูปหลัก'}"><img src="${src}" alt=""></button>${i === 0 ? '<span class="ph-cover">รูปหลัก</span>' : ''}<button type="button" class="ph-x" data-imgdel="${i}" aria-label="ลบรูปนี้">×</button></div>`).join('')}${d.imgs.length < MAXIMG ? `<label class="ph-add">${I('img', 22, 1.5)}<span>${d.imgs.length ? 'เพิ่มรูป' : 'เลือกรูป'}</span><input type="file" accept="image/*" multiple data-img></label>` : ''}</div>`)}
      <span class="fl" data-anchor="cat">หมวดสินค้า</span><div class="chips">${CATS.map((t) => `<button type="button" class="chip ${d.cat === t ? 'on' : ''}" data-set="d.cat" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      ${field('d.desc', 'รายละเอียดสินค้า', { area: true, ph: 'เช่น ทำใหม่ทุกเช้า ใช้เนยแท้ ถุงละ 3 ชิ้น', max: 300 })}
      ${promoBox()}
    </div>
    <p class="mh">คนซื้อจะเห็นแบบนี้</p>${P('listing', preview())}`)}</div>`;
}

/* ===== 6. ตรวจแผนและลงขาย ===== */
/* ต้องใส่ทุกอย่างให้ครบจึงลงขายได้ */
function missing() {
  const d = S.d, p = plan(), m = [];
  if (!d.name.trim()) m.push(['s-ad', 'ชื่อสินค้า', '[data-k="d.name"]']);
  if (!d.mode) m.push(['s-prod', 'วิธีขาย', '[data-set="d.mode"]']);
  if (p.V == null) m.push(['s-cost', 'ต้นทุนต่อชิ้น', '[data-anchor="vc"]']);
  if (p.P == null) m.push(['s-price', 'ราคาขาย', '[data-k="d.price"]']);
  if (d.mode === 'pre') {
    if (!p.openOk) m.push(['s-qty', 'วันเปิดและปิดรับจอง', '[data-anchor="cal"]']);
    if (!p.daysOk) m.push(['s-qty', 'วันส่งของ', '[data-anchor="cal"]']);
  } else if (d.mode === 'ready' && p.qR == null) m.push(['s-qty', 'จำนวนที่จะทำ', '[data-k="d.qtyR"]']);
  if (!d.img) m.push(['s-ad', 'รูปสินค้า', '[data-anchor="img"]']);
  if (!CATS.includes(d.cat)) m.push(['s-ad', 'หมวดสินค้า', '[data-anchor="cat"]']);
  if (!d.desc.trim()) m.push(['s-ad', 'รายละเอียด', '[data-k="d.desc"]']);
  const pc = promoCalc();
  if (pc && pc.err) m.push(['s-ad', 'โปรโมชัน (หรือเลือกไม่มีโปร)', '[data-anchor="promo"]']);
  return m;
}
function problems() {
  const d = S.d, p = plan(), out = [];
  if (cellsOf(d.name) > NAME_CELLS) out.push(['s-ad', `ชื่อสินค้ายาวเกิน ${NAME_CELLS} ตัวอักษร ในตลาดนัดจะถูกตัดเป็น …`, '[data-k="d.name"]']);
  const pc = promoCalc();
  if (pc && pc.loss) out.push(['s-ad', `ราคาหลังลด ${fmt(pc.after)} บาท ต่ำกว่าต้นทุนต่อชิ้น`, '[data-anchor="promo"]']);
  if (p.be && p.be.none) out.push(['s-price', 'ราคาไม่สูงกว่าต้นทุนต่อชิ้น ขายเท่าไรก็ไม่คืนทุน', '[data-k="d.price"]']);
  if (d.mode === 'pre') {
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
    return `<section class="card done"><span class="done-t">${I('check', 30, 2.6)}</span><h1 class="t">${wait ? 'ส่งให้แอดมินตรวจแล้ว' : 'ลงขายแล้ว'}</h1><p>${!HOST ? 'นี่คือหน้าประกาศที่คนอื่นจะเห็นในแอป' : wait ? `แอดมินจะตรวจหน้าประกาศนี้ก่อน พออนุมัติแล้วสินค้าจะขึ้นตลาดนัดเอง${HOST.shopName ? ` ในร้าน ${esc(HOST.shopName)}` : ''} ดูสถานะได้ที่ร้านของฉัน แท็บสินค้าและโปรโมชัน` : `สินค้าขึ้นขายในตลาดนัดแล้ว${HOST.shopName ? ` ในร้าน ${esc(HOST.shopName)}` : ''} นี่คือหน้าประกาศที่คนอื่นจะเห็น`}</p></section>${P('listing', preview())}
      ${HOST ? `<div class="nextup">${art('loop', 't-lime', 'sm2')}<div><b>ต่อไป: ขายจริง แล้วกลับมาดูผล</b><p>เมื่อมีคนเข้ามาดูและสั่งซื้อ หน้า "ร้านของฉัน" จะเทียบผลของเรากับร้านอื่นในตลาด บอกสาเหตุที่เป็นไปได้ และแนะนำสิ่งที่ควรลองในรอบถัดไป</p></div></div>` : '<p class="hint">ต้นแบบนี้เก็บข้อมูลไว้ในเครื่องนี้เท่านั้น ยังไม่ได้ส่งขึ้นระบบจริง</p>'}`;
  }
  const miss = missing(), prob = problems(), sel = (t) => (miss.find((x) => x[1] === t) || [])[2];
  const row = (l, v, go, mk) => `<button type="button" class="rv ${v ? 'ok' : 'no'}" ${jump(go, v ? '' : sel(mk || l))}><span class="rv-i">${I(v ? 'check' : 'alert', 15, v ? 3 : 2.4)}</span><span class="rv-l">${l}</span><span class="rv-v">${v ? esc(v) : 'ยังไม่ได้ใส่'}</span>${I('chev', 18)}</button>`;
  const grp = (t, rows) => `<h2 class="sec">${t}</h2><section class="card list">${rows}</section>`;
  const g = [];
  g.push(grp('วิธีขาย', `${row('วิธีขาย', d.mode ? MODE[d.mode] : '', 's-prod')}`));
  g.push(grp('ต้นทุนและราคา', `${row('ต้นทุนต่อชิ้น', p.V != null ? bt(p.V) : '', 's-cost')}${row('ต้นทุนครั้งเดียว', p.V != null ? (p.F ? bt(p.F) : 'ไม่มี') : '', 's-cost', 'ต้นทุนต่อชิ้น')}${row('ราคา', p.P != null ? bt(p.P) : '', 's-price', 'ราคาขาย')}${row('คืนทุนเมื่อ', p.be ? beText(p.be) : '', 's-price', 'ราคาขาย')}`));
  if (d.mode === 'pre') g.push(grp('การรับจอง', `${row('เปิดรับจอง', p.openOk ? `${p.open} วัน` : '', 's-qty', 'จำนวนวันที่เปิดรับจอง')}${row('เตรียมของ', p.daysOk ? `${p.days} วัน` : '', 's-qty', 'จำนวนวันที่ใช้เตรียมของ')}${row('นัดรับของ', p.pickDay ? `วันที่ ${p.pickDay} นับจากวันที่อนุมัติ` : '', 's-qty', p.openOk ? 'จำนวนวันที่ใช้เตรียมของ' : 'จำนวนวันที่เปิดรับจอง')}${row('รับจองสูงสุด', p.qP != null ? `${p.qP} ชิ้น` : 'ไม่จำกัด', 's-qty')}`));
  else g.push(grp('จำนวนที่จะทำ', `${row('จะทำ', p.qR != null ? `${p.qR} ชิ้น` : '', 's-qty', d.mode ? 'จำนวนที่จะทำ' : 'วิธีขาย')}${row('เงินที่ต้องเตรียม', p.qR != null && p.V != null ? bt(r2(p.V * p.qR + p.F)) : '', 's-qty', 'จำนวนที่จะทำ')}`));
  g.push(grp('หน้าประกาศ', `${row('ชื่อสินค้า', d.name.trim(), 's-ad')}${row('รูป', d.imgs.length ? `${d.imgs.length} รูป` : '', 's-ad', 'รูปสินค้า')}${row('หมวด', d.cat || '', 's-ad', 'หมวดสินค้า')}${row('รายละเอียด', d.desc.trim() ? 'ใส่แล้ว' : '', 's-ad')}${d.promo && d.promo !== 'none' ? row('โปรโมชัน', promoCalc() && !promoCalc().err ? promoCalc().title : '', 's-ad') : ''}`));
  const iss = (cls, go, t, s) => `<button type="button" class="rv iss ${cls}" ${jump(go, s)}>${I('alert', 18)}<span class="rv-v">${esc(t)}</span><span class="rv-go">ไปใส่</span>${I('chev', 18)}</button>`;
  const head = miss.length
    ? `<div class="rv-sum bad">${I('alert', 20)}<p><b>ยังลงขายไม่ได้ ขาดอีก ${miss.length} อย่าง</b>แตะแต่ละข้อเพื่อกระโดดไปใส่ แล้วกด "กลับไปหน้าตรวจแผน"</p></div><section class="card list">${miss.map(([go, t, s]) => iss('req', go, t, s)).join('')}</section>`
    : `<div class="rv-sum ok">${I('done', 20)}<p><b>ใส่ครบทุกอย่างแล้ว</b>${prob.length ? 'ลงขายได้ แต่ยังมีตัวเลขที่ควรแก้' : 'ตัวเลขไม่ขัดกัน พร้อมลงขาย'}</p></div>`;
  const probs = prob.length ? `<h2 class="sec">ตัวเลขที่ยังขัดกัน<small>ลงขายได้ แต่ควรแก้ก่อน</small></h2><section class="card list">${prob.map(([go, t, s]) => iss('bad', go, t, s)).join('')}</section>` : '';
  return `${storyCard()}${head}${probs}${g.join('')}<h2 class="sec">หน้าประกาศที่คนจะเห็น</h2>${P('listing', preview())}`;
}

/* ---------- ส่งแผนให้แอป EduMarket ตอนกด "ลงขาย" ---------- */
const isoD = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : null);
function exportPlan() {
  const d = S.d, p = plan();
  return {
    productId: d.productId || null, roundId: d.roundId || null,
    name: d.name.trim(), who: d.who.slice(), mode: d.mode, fit: { ...d.fit },
    /* v81: ต้นทุนช่องเดียวต่อแบบ */
    costItems: [
      p.V != null ? { type: 'variable', label: 'ต้นทุนต่อชิ้น', what: '', amount: r2(p.V), coversUnits: 1 } : null,
      p.F > 0 ? { type: 'fixed', label: 'ต้นทุนครั้งเดียว', what: '', amount: r2(p.F), coversUnits: null } : null,
    ].filter(Boolean),
    variablePerUnit: p.V == null ? null : r2(p.V), fixedCost: r2(p.F || 0), price: p.P,
    breakEvenUnits: p.be && !p.be.none ? p.be.units : null,
    qty: d.mode === 'pre' ? p.qP : p.qR,
    /* v82: วันปิดจอง/นัดรับยังไม่รู้ แอปคิดให้ตอนแอดมินอนุมัติ (lib/product-review.js stampPreorder) */
    /* v132: เลือกวันเองในปฏิทินแล้ว ส่งวันที่ไปด้วย (แผนเก่าที่มีแค่จำนวนวัน แอปคิดวันให้ตอนอนุมัติเหมือนเดิม) */
    openDate: d.mode === 'pre' && d.dStart ? d.dStart : null,
    pickupDate: d.mode === 'pre' && d.dShip ? d.dShip : null, closeDate: d.mode === 'pre' && d.dEnd ? d.dEnd : null, openDays: d.mode === 'pre' ? p.open : null, prepDays: d.mode === 'pre' ? p.days : null,
    image: d.img || '', images: d.imgs.slice(), category: d.cat, description: d.desc.trim(),
    promo: (() => { const c = promoCalc(); return c && !c.err ? { id: d.promoId || null, type: c.type, discountType: c.pct ? 'percent' : 'amount', value: c.val, minQty: c.type === 'voucher' ? c.min : 0, title: c.title } : null; })(),
  };
}
