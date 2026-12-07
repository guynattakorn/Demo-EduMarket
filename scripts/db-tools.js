// scripts/db-tools.js
// เครื่องมือจัดการ "โพสต์ขาย" (ร้าน + สินค้า + โปรโมชัน) แยกจากตัวแอป
//
//   npm run db:export   ดึงโพสต์จากข้อมูลที่แอปใช้อยู่ (data/local-db.json) -> database/posts/<ร้าน>.json
//   npm run db:check    ตรวจโพสต์ใน database/posts/ ว่ากรอกครบ (ชื่อ ราคา จุดนัดรับ เวลา รูป ...)
//   npm run db:import   เอาโพสต์ใน database/posts/ ใส่กลับเข้า database/demo-db.json (ข้อมูลตั้งต้นของแอป)
//   npm run db:reset    ล้างข้อมูลที่แอปใช้อยู่ ให้กลับเป็น database/demo-db.json (ต้องรีสตาร์ตเซิร์ฟเวอร์)
//
// ไม่ต้องติดตั้งอะไรเพิ่ม ใช้ Node อย่างเดียว
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LIVE = path.join(ROOT, 'data', 'local-db.json');
const DEMO = path.join(ROOT, 'database', 'demo-db.json');
const POSTS = path.join(ROOT, 'database', 'posts');

const SLOTS = ['ก่อนเข้าเรียน', 'พักเช้า', 'พักเที่ยง', 'หลังเลิกเรียน'];
const CATEGORIES = ['อาหาร', 'น้ำ', 'ขนม', 'อื่นๆ'];

// ลำดับฟิลด์ในไฟล์โพสต์ (ฟิลด์ที่คนแก้บ่อยขึ้นก่อน ที่เหลือต่อท้าย)
const SHOP_FIRST = ['id', 'name', 'tagline', 'classId', 'members', 'ownerId', 'boothLocation', 'openHours', 'emoji', 'color', 'logo', 'approval', 'verify'];
const PRODUCT_FIRST = ['id', 'name', 'category', 'price', 'cost', 'stock', 'leadDays', 'pickupPlace', 'pickupSlots', 'description', 'image', 'images', 'active'];

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
const writeJson = (file, obj) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n', 'utf8');
};
const ordered = (obj, first) => {
  const out = {};
  for (const k of first) if (obj[k] !== undefined) out[k] = obj[k];
  for (const k of Object.keys(obj)) if (!(k in out)) out[k] = obj[k];
  return out;
};
const postFiles = () =>
  fs.existsSync(POSTS) ? fs.readdirSync(POSTS).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [];

/** ข้อมูลทั้งก้อน -> ไฟล์โพสต์ทีละร้าน */
function exportPosts(fromFile) {
  const state = readJson(fromFile);
  fs.mkdirSync(POSTS, { recursive: true });
  for (const f of postFiles()) fs.unlinkSync(path.join(POSTS, f));
  const rows = [];
  for (const shop of state.shops) {
    const products = state.products.filter((p) => p.shopId === shop.id).map((p) => ordered(p, PRODUCT_FIRST));
    const promotions = (state.promotions || []).filter((p) => p.shopId === shop.id && !p.deleted);
    writeJson(path.join(POSTS, `${shop.id}.json`), { shop: ordered(shop, SHOP_FIRST), products, promotions });
    rows.push(`| \`${shop.id}.json\` | ${shop.name} | ${products.length} | ${shop.boothLocation || '-'} |`);
  }
  const index = [
    '# รายชื่อไฟล์โพสต์ขาย',
    '',
    `สร้างอัตโนมัติจาก \`${path.relative(ROOT, fromFile)}\` ด้วย \`npm run db:export\` อย่าแก้ไฟล์นี้เอง`,
    '',
    '| ไฟล์ | ร้าน | สินค้า | บูธ |',
    '| :--- | :--- | ---: | :--- |',
    ...rows,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(POSTS, '_index.md'), index, 'utf8');
  console.log(`ส่งออก ${state.shops.length} ร้าน ${state.products.length} สินค้า -> database/posts/`);
}

/** ตรวจโพสต์ คืนรายการปัญหา */
function checkPosts() {
  const problems = [];
  const ids = new Set();
  for (const file of postFiles()) {
    let post;
    try {
      post = readJson(path.join(POSTS, file));
    } catch (e) {
      problems.push(`${file}: อ่าน JSON ไม่ได้ (${e.message})`);
      continue;
    }
    const { shop, products = [] } = post;
    if (!shop?.id || !shop?.name) problems.push(`${file}: ไม่มี shop.id หรือ shop.name`);
    for (const p of products) {
      const at = `${file} > ${p.id || '(ไม่มี id)'} ${p.name || ''}`;
      if (!p.id) problems.push(`${at}: ไม่มี id`);
      else if (ids.has(p.id)) problems.push(`${at}: id ซ้ำกับสินค้าอื่น`);
      ids.add(p.id);
      if (p.shopId && shop && p.shopId !== shop.id) problems.push(`${at}: shopId ไม่ตรงกับร้านในไฟล์`);
      if (!String(p.name || '').trim()) problems.push(`${at}: ไม่มีชื่อสินค้า`);
      if (String(p.name || '').length > 36) problems.push(`${at}: ชื่อยาวเกิน 36 ตัวอักษร`);
      if (String(p.description || '').length > 300) problems.push(`${at}: รายละเอียดยาวเกิน 300 ตัวอักษร`);
      if (!(Number(p.price) > 0)) problems.push(`${at}: ราคาต้องมากกว่า 0`);
      if (!(Number(p.stock) >= 0)) problems.push(`${at}: stock ต้องเป็นตัวเลข 0 ขึ้นไป`);
      if (!CATEGORIES.includes(p.category)) problems.push(`${at}: หมวดต้องเป็น ${CATEGORIES.join(' / ')}`);
      if (!String(p.pickupPlace || '').trim()) problems.push(`${at}: ไม่มีจุดนัดรับ (pickupPlace)`);
      if (!Array.isArray(p.pickupSlots) || !p.pickupSlots.length) problems.push(`${at}: ไม่มีเวลานัดรับ (pickupSlots)`);
      else for (const s of p.pickupSlots) if (!SLOTS.includes(s)) problems.push(`${at}: เวลานัดรับ "${s}" ต้องเป็น ${SLOTS.join(' / ')}`);
      const imgs = [p.image, ...(p.images || [])].filter((x) => x && x.startsWith('/assets/'));
      for (const img of imgs) if (!fs.existsSync(path.join(ROOT, img))) problems.push(`${at}: ไม่พบรูป ${img}`);
    }
  }
  return problems;
}

/** ไฟล์โพสต์ -> database/demo-db.json */
function importPosts() {
  const problems = checkPosts();
  if (problems.length) {
    console.error('ยังนำเข้าไม่ได้ แก้ปัญหาเหล่านี้ก่อน:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  const state = readJson(fs.existsSync(DEMO) ? DEMO : LIVE);
  let shops = 0;
  let products = 0;
  for (const file of postFiles()) {
    const { shop, products: list = [], promotions = [] } = readJson(path.join(POSTS, file));
    const i = state.shops.findIndex((s) => s.id === shop.id);
    if (i >= 0) state.shops[i] = shop;
    else state.shops.push(shop);
    shops++;
    const keep = new Set(list.map((p) => p.id));
    const removed = state.products.filter((p) => p.shopId === shop.id && !keep.has(p.id));
    if (removed.length) console.log(`  ${shop.name}: เอาสินค้าออก ${removed.map((p) => p.name).join(', ')}`);
    state.products = state.products.filter((p) => p.shopId !== shop.id);
    for (const p of list) {
      state.products.push({ wishedBy: [], views: 0, wishBase: 0, emoji: '', color: shop.color || 'lime', createdAt: new Date().toISOString(), ...p, shopId: shop.id });
      products++;
    }
    state.promotions = (state.promotions || []).filter((p) => p.shopId !== shop.id || p.deleted);
    for (const pm of promotions) state.promotions.push({ ...pm, shopId: shop.id });
  }
  writeJson(DEMO, state);
  console.log(`นำเข้า ${shops} ร้าน ${products} สินค้า -> database/demo-db.json`);
  console.log('อยากให้แอปใช้ข้อมูลชุดนี้เลย: npm run db:reset แล้วรีสตาร์ตเซิร์ฟเวอร์');
}

function resetLive() {
  if (!fs.existsSync(DEMO)) {
    console.error('ไม่พบ database/demo-db.json');
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(LIVE), { recursive: true });
  fs.copyFileSync(DEMO, LIVE);
  console.log('data/local-db.json = database/demo-db.json แล้ว');
  console.log('รีสตาร์ตเซิร์ฟเวอร์ แล้วในเบราว์เซอร์: ล้างข้อมูลเว็บไซต์ (localStorage) หรือเปิดหน้าต่างส่วนตัว เพื่อโหลดข้อมูลใหม่');
}

const cmd = process.argv[2];
if (cmd === 'export') exportPosts(process.argv[3] === '--demo' ? DEMO : LIVE);
else if (cmd === 'check') {
  const problems = checkPosts();
  if (problems.length) {
    console.error(`พบ ${problems.length} ปัญหา:\n- ` + problems.join('\n- '));
    process.exit(1);
  }
  console.log(`โพสต์ใน database/posts/ ครบถ้วน (${postFiles().length} ร้าน)`);
} else if (cmd === 'import') importPosts();
else if (cmd === 'reset') resetLive();
else console.log('ใช้: node scripts/db-tools.js export [--demo] | check | import | reset');
