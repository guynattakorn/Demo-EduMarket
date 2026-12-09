-- ==========================================================================
-- fix-live-v112.sql — แก้ฐานข้อมูล Supabase ของเว็บจริงให้ครบในครั้งเดียว (รันซ้ำได้)
-- วิธีใช้: Supabase Dashboard -> SQL Editor -> วางทั้งไฟล์ -> Run
-- แก้ที่เจอใน log ของ Vercel (9 ธ.ค.):
--   * ไม่มีตาราง promotions / announcements / chat_appointments / shop_feedback
--   * messages / notifications / orders ขาดคอลัมน์ใหม่ (ห้องแชท ชนิดข้อความ เป้าหมายแจ้งเตือน)
--   * orders_status_check แบบเก่า (ไม่มีสถานะ "ready" = ทำเสร็จแล้ว)
--   * ไม่มี Storage bucket "uploads" (รูปสลิป/รูปสินค้าไม่ถูกเก็บถาวร)
-- ไฟล์นี้เพิ่มตาราง/คอลัมน์/สิทธิ์เท่านั้น ไม่แก้ข้อมูลที่มีอยู่ (ตัด UPDATE ที่เติมค่าตัวอย่างออกแล้ว)
-- ==========================================================================


-- ---------------------------------------------------------------- from upgrade-phase1-8.sql
-- ==========================================================================
-- EduMarket — schema upgrade for Phase 1–8 (idempotent: safe to run many times)
-- Run in Supabase SQL Editor after schema.sql (it is also appended to schema.sql).
-- ==========================================================================

-- Phase 2/5: shop booth, opening hours and owner
ALTER TABLE shops ADD COLUMN IF NOT EXISTS booth_location TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS open_hours TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS owner_id TEXT;

-- Phase 5: open / close a product for sale
ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;

-- Phase 2/3/6: in-school pickup, 4-step status lifecycle, discounts
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('awaiting', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_type TEXT DEFAULT 'meetup';
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_pickup_type_check;
ALTER TABLE orders ADD CONSTRAINT orders_pickup_type_check CHECK (pickup_type IN ('booth', 'meetup'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10,2) DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total NUMERIC(10,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS voucher_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS history JSONB DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

-- Phase 3: notification deep links
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_type TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_id TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS shop_id TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS buyer_id TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS thread_key TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS peer_id TEXT;

-- Phase 4: shop chat rooms (shop_id + buyer_id), images, pinned context
ALTER TABLE messages ALTER COLUMN text DROP NOT NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS thread_key TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS shop_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS buyer_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_name TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS context_product_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS context_order_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS kind TEXT DEFAULT 'text';
CREATE INDEX IF NOT EXISTS idx_messages_thread_key ON messages(thread_key);

CREATE TABLE IF NOT EXISTS chat_appointments (
  id TEXT PRIMARY KEY,
  thread_key TEXT NOT NULL UNIQUE,
  shop_id TEXT REFERENCES shops(id) ON DELETE CASCADE,
  buyer_id TEXT,
  location TEXT,
  time TEXT,
  proposed_by TEXT,
  confirmed BOOLEAN DEFAULT FALSE,
  confirmed_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Phase 6: shop promotions (product discount / min-spend voucher / promo code)
CREATE TABLE IF NOT EXISTS promotions (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('discount', 'voucher', 'code')),
  title TEXT,
  product_ids JSONB DEFAULT '[]'::jsonb,
  discount_type TEXT NOT NULL DEFAULT 'amount' CHECK (discount_type IN ('percent', 'amount')),
  value NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_spend NUMERIC(10,2) DEFAULT 0,
  code TEXT,
  max_uses INTEGER DEFAULT 0,
  used_count INTEGER DEFAULT 0,
  expires_at TEXT,
  active BOOLEAN DEFAULT TRUE,
  deleted BOOLEAN DEFAULT FALSE,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_promotions_shop_id ON promotions(shop_id);

-- Phase 7: teacher media (PDF / Canva) and class announcements
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS teacher_id TEXT;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS file JSONB;

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  class_id TEXT REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id TEXT,
  title TEXT NOT NULL,
  text TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teacher feedback to shops (was only kept in the browser before)
CREATE TABLE IF NOT EXISTS shop_feedback (
  id TEXT PRIMARY KEY,
  shop_id TEXT REFERENCES shops(id) ON DELETE CASCADE,
  teacher_id TEXT,
  score INTEGER,
  text TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Prototype RLS (same open policy pattern as the rest of schema.sql — tighten before real rollout)
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['chat_appointments', 'promotions', 'announcements', 'shop_feedback'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Public read on %s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "Public read on %s" ON %I FOR SELECT USING (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public insert on %s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "Public insert on %s" ON %I FOR INSERT WITH CHECK (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public update on %s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "Public update on %s" ON %I FOR UPDATE USING (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Public delete on %s" ON %I', t, t);
    EXECUTE format('CREATE POLICY "Public delete on %s" ON %I FOR DELETE USING (true)', t, t);
  END LOOP;
END $$;

-- Phase 0/4/5/7: Storage bucket for /api/upload (chat images, product photos, teacher PDFs)
INSERT INTO storage.buckets (id, name, public) VALUES ('uploads', 'uploads', true) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Public read uploads" ON storage.objects;
CREATE POLICY "Public read uploads" ON storage.objects FOR SELECT USING (bucket_id = 'uploads');
DROP POLICY IF EXISTS "Public insert uploads" ON storage.objects;
CREATE POLICY "Public insert uploads" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'uploads');

-- Seed values for the demo shops

-- ------------------------------------------------------------------
-- Delivery lead time (replaces "pre-order"): products.lead_days, orders.ready_by
-- ------------------------------------------------------------------
ALTER TABLE products ADD COLUMN IF NOT EXISTS lead_days INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS lead_days INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ready_by TIMESTAMPTZ;

-- ---------------------------------------------------------------- from upgrade-v60-posts.sql
-- upgrade-v60-posts.sql
-- รันใน Supabase SQL Editor หนึ่งครั้ง (รันซ้ำได้) หลังจาก upgrade-phase1-8.sql
-- 1) โพสต์ขาย: จุดนัดรับที่ร้านกำหนด + ช่วงเวลา + รูปทั้งหมด
-- 2) ครูที่สมัครเองต้องรอแอดมินอนุมัติ
-- ถ้ายังไม่รัน แอปยังทำงานได้ แต่ฟิลด์เหล่านี้จะไม่ถูกบันทึกขึ้น Supabase (เซิร์ฟเวอร์ซิงก์แค่ฟิลด์พื้นฐาน)

alter table products add column if not exists pickup_place text;
alter table products add column if not exists pickup_slots jsonb not null default '[]'::jsonb;
alter table products add column if not exists images jsonb not null default '[]'::jsonb;

alter table users add column if not exists approval text;          -- null = อนุมัติแล้ว (บัญชีเดิม) | pending | approved | rejected
alter table users add column if not exists registered_at timestamptz;

-- v61: โปรซื้อครบกี่ชิ้นลด (แทนโค้ดส่วนลด)
alter table promotions add column if not exists min_qty integer default 0;

-- v63: เบอร์โทรของผู้ใช้ (ปุ่มโทรในแชท)
alter table users add column if not exists phone text;

-- ---------------------------------------------------------------- from upgrade-all-missing.sql
-- ============================================================================
-- EduMarket Complete Supabase Schema Upgrade (Idempotent — รันซ้ำได้ปลอดภัย 100%)
-- วางไฟล์นี้ใน Supabase Dashboard -> SQL Editor -> Run ทีเดียวจบ
-- เพิ่มคอลัมน์ที่ขาดทั้งหมด: users (phone, gender, grade, approval), shops (approval, verify, logo),
-- products (cost, lead_days, pickup_place, pickup_slots, images, plan) และตาราง experiments / homework / shop_reports
-- ============================================================================

-- 1. USERS: เบอร์โทร, เพศ ('F' หญิง / 'M' ชาย / 'O' อื่นๆ), ระดับชั้น, สถานะอนุมัติครู
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS grade TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS approval TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_at TIMESTAMPTZ;

-- เติมเบอร์โทร / เพศ / ระดับชั้น ให้บัญชีตัวอย่างเดิม (เติมเฉพาะช่องที่ยังว่าง)

-- 2. SHOPS: สถานะอนุมัติร้าน, ข้อมูลยืนยันตัวตน/PromptPay, โลโก้ร้าน
ALTER TABLE shops ADD COLUMN IF NOT EXISTS booth_location TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS open_hours TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS owner_id TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS approval TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS verify JSONB;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo TEXT;

-- อนุมัติร้านเดิมทั้งหมดที่มีอยู่แล้วใน Supabase เพื่อไม่ให้ถูกซ่อนจากตลาดนัด

-- 3. PRODUCTS: ต้นทุน, ระยะเวลาเตรียม, จุดนัดรับ, รูปทั้งหมด, แผนต้นทุน/กลุ่มเป้าหมาย
ALTER TABLE products ADD COLUMN IF NOT EXISTS cost NUMERIC;
ALTER TABLE products ADD COLUMN IF NOT EXISTS lead_days INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS pickup_place TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS pickup_slots JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS plan JSONB;

-- เติมต้นทุนเริ่มต้น (60% ของราคาขาย) ให้สินค้าเดิมใน Supabase ที่ยังไม่มี cost เพื่อให้ Learning Loop คำนวณกำไรได้ทุกชิ้น

-- 4. NEW TABLES: experiments (Learning Loop), homework (การบ้านท้ายบทเรียน), shop_reports (รายงานร้านค้า)
CREATE TABLE IF NOT EXISTS experiments (
  id TEXT PRIMARY KEY,
  shop_id TEXT,
  product_id TEXT,
  product_name TEXT,
  actor TEXT,
  changes JSONB DEFAULT '[]'::jsonb,
  hypothesis TEXT DEFAULT '',
  note TEXT DEFAULT '',
  baseline JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS homework (
  id TEXT PRIMARY KEY,
  content_id TEXT,
  user_id TEXT,
  answer TEXT DEFAULT '',
  date TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shop_reports (
  id TEXT PRIMARY KEY,
  shop_id TEXT,
  reporter_id TEXT,
  reason TEXT DEFAULT '',
  detail TEXT DEFAULT '',
  status TEXT DEFAULT 'open',
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------- from upgrade-v79-extra.sql
-- upgrade-v79-extra.sql
-- รันใน Supabase SQL Editor หนึ่งครั้ง (รันซ้ำได้) หลังไฟล์ upgrade อื่น ๆ
--
-- ปัญหาเดิม: ข้อมูลบางอย่างไม่มีคอลัมน์ของตัวเอง เซิร์ฟเวอร์รีสตาร์ตแล้วหายไป เช่น
--   สลิปและสถานะการจ่ายเงินของออเดอร์ (orders.payment), รหัสเชิญร้าน / ผู้ติดตามร้าน (shops),
--   งานที่ส่งแล้ว / ไฟล์แนบของนักเรียน (submissions), ผู้รายงาน/ผู้ปิดรายงานร้าน (shop_reports),
--   รอบขาย Learning Loop (sellingRounds) และป้ายว่าเติมข้อมูลตัวอย่างไปแล้ว (เดิมรีสตาร์ตแล้วเติมซ้ำ)
-- แก้: 1) ทุกตารางมีคอลัมน์ extra (jsonb) เก็บฟิลด์ที่ยังไม่มีคอลัมน์ของตัวเอง (db/supabase.js ใส่ให้เอง)
--      2) ตาราง app_state เก็บข้อมูลระดับแอปที่ไม่ใช่แถว (key -> value)
-- ถ้ายังไม่รัน แอปยังทำงานได้เหมือน v78 แต่ข้อมูลข้างบนจะไม่ถูกบันทึกขึ้น Supabase

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'classes', 'users', 'shops', 'products', 'promotions', 'orders', 'chat_appointments', 'reviews',
    'notifications', 'messages', 'assignments', 'contents', 'announcements', 'submissions',
    'shop_feedback', 'logs', 'experiments', 'homework', 'shop_reports'
  ] LOOP
    IF to_regclass(t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS extra jsonb NOT NULL DEFAULT ''{}''::jsonb', t);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS app_state (
  key text PRIMARY KEY,
  value jsonb,
  updated_at timestamptz DEFAULT now()
);

-- Prototype RLS (รูปแบบเดียวกับตารางอื่นใน schema.sql — ต้องรัดให้แน่นก่อนใช้จริง)
ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read on app_state" ON app_state;
CREATE POLICY "Public read on app_state" ON app_state FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert on app_state" ON app_state;
CREATE POLICY "Public insert on app_state" ON app_state FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public update on app_state" ON app_state;
CREATE POLICY "Public update on app_state" ON app_state FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Public delete on app_state" ON app_state;
CREATE POLICY "Public delete on app_state" ON app_state FOR DELETE USING (true);

-- ---------------------------------------------------------------- from upgrade-v111.sql
-- v111: คอลัมน์ที่ขาดของงานมอบหมายและสื่อการสอน (รันได้ซ้ำ)
-- ไฟล์แนบของงาน/สื่อการสอน และครูเจ้าของสื่อการสอน
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS teacher_id TEXT;
-- รหัสผ่านของผู้ใช้เก็บเป็นค่าแฮชใน users.extra (authPassword) ต้องมีคอลัมน์ extra (upgrade-v79-extra.sql)
ALTER TABLE users ADD COLUMN IF NOT EXISTS extra JSONB DEFAULT '{}'::jsonb;
