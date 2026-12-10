#!/usr/bin/env node
/**
 * สร้างข้อมูลชุดทดลองใช้ (mock) ทั้งแอป
 *   node scripts/mock/build-mock.js
 * ผลลัพธ์
 *   database/mock-db.json          state ทั้งก้อน (ใช้ทดสอบในเครื่องได้: คัดลอกไปเป็น data/local-db.json)
 *   supabase/full-mock-seed.sql    สำรองข้อมูลเดิม -> ล้าง -> ใส่ชุดทดลอง (ให้เจ้าของรันเองใน SQL Editor)
 * ไม่แตะ Supabase โดยตรง และไม่แตะ data/local-db.json
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..', '..');
const BACKUP_TAG = '20261210';

// รหัสผ่านแบบเดียวกับ db/auth.js (scrypt) แต่ salt คงที่ต่อบัญชี: รันซ้ำได้ไฟล์เดิม
function hashPassword(password, who = '') {
  const salt = crypto.createHash('sha256').update(`edumarket-mock:${who}`).digest('hex').slice(0, 32);
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

async function main() {
  const out = path.join(os.tmpdir(), `edumarket-mock-${process.pid}.cjs`);
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, 'sim.mjs')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: out,
    logLevel: 'error',
    loader: { '.js': 'jsx' },
  });
  const { buildMock } = require(out);
  fs.unlinkSync(out);

  let n = 0;
  const t0 = Date.now();
  const { state, fails } = buildMock({ hashPassword: (pw) => hashPassword(pw, n++) });
  console.log(`simulated in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (fails.length) {
    console.log(`actions rejected by reducer: ${fails.length}`);
    console.log(fails.slice(0, 30).join('\n'));
  }

  fs.writeFileSync(path.join(root, 'database', 'mock-db.json'), JSON.stringify(state));
  const sql = toSql(state);
  fs.writeFileSync(path.join(root, 'supabase', 'full-mock-seed.sql'), sql);
  summary(state, sql);
}

/* คอลัมน์ที่มีจริงบน Supabase (อ่านจาก information_schema 2026-12-10) — คอลัมน์ที่ไม่มีย้ายไปเก็บใน extra */
const LIVE = {
  classes: 'id name code teacher_id created_at',
  users: 'id name role avatar class_id created_at phone gender grade approval registered_at email supervising_teacher_id class_room extra username password',
  shops: 'id name tagline emoji color class_id members created_at booth_location open_hours owner_id approval verify logo extra',
  products: 'id shop_id name description price cost stock category emoji color image views wish_base wished_by preorder created_at lead_days active pickup_place pickup_slots images plan extra',
  orders: 'id buyer_id shop_id items status pickup time is_demo created_at pickup_type subtotal discount_amount total promo_code voucher_id history updated_at lead_days ready_by extra',
  promotions: 'id shop_id type title product_ids discount_type value min_spend code max_uses used_count expires_at active deleted created_by created_at min_qty extra',
  reviews: 'id product_id user_id rating text created_at extra',
  messages: 'id from_user_id to_user_id text created_at thread_key shop_id buyer_id sender_name image_url context_product_id context_order_id kind extra',
  notifications: 'id user_id title text type is_read created_at target_type target_id shop_id buyer_id thread_key peer_id extra',
  announcements: 'id class_id teacher_id title text created_at extra',
  assignments: 'id class_id teacher_id title body due created_at attachments extra',
  contents: 'id class_id title category body created_at attachments teacher_id file extra',
  submissions: 'id assignment_id student_id body grade feedback created_at extra',
  shop_feedback: 'id shop_id teacher_id score text created_at extra',
  chat_appointments: 'id thread_key shop_id buyer_id location time proposed_by confirmed confirmed_by updated_at extra',
  logs: 'id shop_id product_id type before_val after_val reason actor created_at extra',
  experiments: 'id shop_id product_id product_name actor changes hypothesis note baseline created_at extra',
  homework: 'id content_id user_id answer date extra',
  shop_reports: 'id shop_id reporter_id reason detail status resolved_by resolved_at created_at extra',
};

/** เหมือน rowWithExtra ของ db/supabase.js แต่ตัดคอลัมน์ที่ไม่มีบนเว็บจริงก่อน แล้วเก็บค่าที่หายไว้ใน extra */
function liveRow(def, item) {
  const cols = new Set((LIVE[def.table] || '').split(' '));
  const row = def.toRow(item);
  for (const k of Object.keys(row)) if (!cols.has(k)) delete row[k];
  const back = def.fromRow(row);
  const extra = {};
  for (const [k, v] of Object.entries(item)) {
    if (v === undefined || (def.noExtra && def.noExtra.includes(k))) continue;
    if (JSON.stringify(back[k]) !== JSON.stringify(v)) extra[k] = v;
  }
  for (const k of def.keepInExtra || []) if (item[k] !== undefined && item[k] !== null) extra[k] = item[k];
  row.extra = extra;
  return row;
}

// ลบลูกก่อนแม่ / ใส่แม่ก่อนลูก
const WIPE = ['notifications', 'messages', 'reviews', 'chat_appointments', 'submissions', 'homework', 'contents', 'announcements', 'assignments', 'logs', 'experiments', 'shop_reports', 'shop_feedback', 'promotions', 'orders', 'products', 'shops', 'student_progress', 'users', 'classes', 'app_state'];
const INSERT = ['classes', 'users', 'shops', 'products', 'promotions', 'orders', 'chat_appointments', 'reviews', 'notifications', 'messages', 'assignments', 'contents', 'announcements', 'submissions', 'shop_feedback', 'logs', 'experiments', 'homework', 'shop_reports'];

function toSql(state) {
  const { TABLES } = require(path.join(root, 'db', 'supabase.js'));
  const byTable = Object.fromEntries(TABLES.map((d) => [d.table, d]));
  const now = '2026-12-10T07:30:00.000Z';
  const rows = {};
  for (const t of INSERT) {
    const def = byTable[t];
    rows[t] = (state[def.key] || []).map((it) => liveRow(def, it));
  }
  rows.student_progress = Object.entries(state.progress || {}).map(([student_id, modules]) => ({ student_id, modules, updated_at: now }));
  const NOT_META = new Set(['schema', 'progress', 'deletedRecords', ...TABLES.map((d) => d.key)]);
  rows.app_state = Object.keys(state).filter((k) => !NOT_META.has(k)).map((key) => ({ key, value: state[key], updated_at: now }));

  const L = [];
  L.push(
    '-- ============================================================================',
    '-- EduMarket: ข้อมูลชุดทดลองใช้ทั้งแอป (สร้างจาก scripts/mock/build-mock.js)',
    '--',
    '-- ไฟล์นี้ทำ 3 อย่าง ในรอบเดียว (ทำไม่สำเร็จ = ย้อนกลับทั้งหมด ไม่มีอะไรหาย)',
    `--   1. สำรองข้อมูลเดิมทุกตารางไว้ใน schema mock_backup (ชื่อตาราง <ตาราง>_${BACKUP_TAG})`,
    '--   2. ล้างข้อมูลแอปทุกตาราง (ไม่แตะ user_class_directory และไฟล์ใน Storage)',
    '--   3. ใส่ข้อมูลชุดทดลอง: ห้องเรียน 5 ห้อง ผู้ใช้ 35 คน ร้าน 15 ร้าน สินค้า 58 ชิ้น',
    '--      ออเดอร์ รีวิว แชท แจ้งเตือน งาน การบ้าน รอบขาย ที่เกิดจากการจำลองการใช้งานจริง 4 สัปดาห์',
    '--',
    '-- วิธีใช้: Supabase > SQL Editor > New query > วางทั้งไฟล์ > Run',
    '-- บัญชีเดิมบนเว็บจะหายหลังรัน (ข้อมูลเดิมอยู่ใน mock_backup) รายชื่อบัญชีทดลองอยู่ใน supabase/MOCK-ACCOUNTS.md',
    '-- ============================================================================',
    '',
    'begin;',
    '',
    '-- 1) สำรองข้อมูลเดิม (รันซ้ำได้: ถ้ามีตารางสำรองแล้วจะไม่เขียนทับ)',
    'create schema if not exists mock_backup;',
    'revoke all on schema mock_backup from anon, authenticated;',
  );
  for (const t of WIPE) L.push(`create table if not exists mock_backup.${t}_${BACKUP_TAG} as table public.${t};`);
  L.push('', '-- 2) ล้างข้อมูลแอป');
  for (const t of WIPE) L.push(`delete from public.${t};`);
  L.push('', '-- 3) ใส่ข้อมูลชุดทดลอง (ใส่เฉพาะคอลัมน์ที่มีจริงในตาราง)');
  const order = [...INSERT, 'student_progress', 'app_state'];
  for (const t of order) {
    const list = rows[t];
    if (!list.length) continue;
    L.push(`-- ${t}: ${list.length} แถว`);
    const CHUNK = 250;
    for (let i = 0; i < list.length; i += CHUNK) {
      const json = JSON.stringify(list.slice(i, i + CHUNK));
      if (json.includes('$json$') || json.includes('$mock$')) throw new Error('dollar quote collision');
      L.push(
        'do $mock$',
        `declare d jsonb := $json$${json}$json$::jsonb; cols text;`,
        'begin',
        "  select string_agg(quote_ident(c.column_name::text), ',' order by c.ordinal_position) into cols",
        "  from information_schema.columns c",
        `  where c.table_schema = 'public' and c.table_name = '${t}'`,
        '    and exists (select 1 from jsonb_array_elements(d) e where e ? c.column_name::text);',
        `  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)', '${t}', cols, cols, '${t}') using d;`,
        'end',
        '$mock$;',
      );
    }
  }
  L.push('', 'commit;', '', '-- ตรวจผล', "select 'users' t, count(*) from public.users union all select 'shops', count(*) from public.shops union all select 'products', count(*) from public.products union all select 'orders', count(*) from public.orders union all select 'reviews', count(*) from public.reviews union all select 'notifications', count(*) from public.notifications;", '');
  return L.join('\n');
}

function summary(state, sql) {
  const count = (k) => (Array.isArray(state[k]) ? state[k].length : 0);
  const by = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
  console.log(
    ['users', 'classes', 'shops', 'products', 'orders', 'reviews', 'messages', 'notifications', 'chatAppointments', 'promotions', 'feedback', 'announcements', 'assignments', 'submissions', 'contents', 'homework', 'logs', 'experiments', 'sellingRounds']
      .map((k) => `${k}:${count(k)}`)
      .join(' '),
  );
  console.log('orders by status', by(state.orders, (o) => o.status));
  console.log('products by review', by(state.products, (p) => p.review || 'approved'));
  const revenue = state.orders.filter((o) => o.status === 'delivered').reduce((s, o) => s + o.total, 0);
  console.log('delivered revenue', revenue, 'baht');
  console.log('sql size', (sql.length / 1024 / 1024).toFixed(2), 'MB');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
