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
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'F'), grade = COALESCE(grade, 'ม.4') WHERE id = 'student1';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M'), grade = COALESCE(grade, 'ม.4') WHERE id = 'student2';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'O'), grade = COALESCE(grade, 'ม.4') WHERE id = 'student3';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'O'), grade = COALESCE(grade, 'ม.5') WHERE id = 'student4';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'F'), grade = COALESCE(grade, 'ม.4') WHERE id = 'student5';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M'), grade = COALESCE(grade, 'ม.4') WHERE id = 'student6';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'O'), grade = COALESCE(grade, 'ม.5') WHERE id = 'student7';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M'), grade = COALESCE(grade, 'ม.5') WHERE id = 'student8';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'F'), grade = COALESCE(grade, 'ม.6') WHERE id = 'student9';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M'), grade = COALESCE(grade, 'ม.6') WHERE id = 'student10';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'O'), grade = COALESCE(grade, 'ม.3') WHERE id = 'student11';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M'), grade = COALESCE(grade, 'ม.3') WHERE id = 'student12';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'F') WHERE id = 'teacher1';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'M') WHERE id = 'teacher2';
UPDATE users SET phone = COALESCE(NULLIF(phone, ''), '080-000-0000'), gender = COALESCE(gender, 'O') WHERE id = 'admin1';

-- 2. SHOPS: สถานะอนุมัติร้าน, ข้อมูลยืนยันตัวตน/PromptPay, โลโก้ร้าน
ALTER TABLE shops ADD COLUMN IF NOT EXISTS booth_location TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS open_hours TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS owner_id TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS approval TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS verify JSONB;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo TEXT;

-- อนุมัติร้านเดิมทั้งหมดที่มีอยู่แล้วใน Supabase เพื่อไม่ให้ถูกซ่อนจากตลาดนัด
UPDATE shops SET approval = 'approved' WHERE approval IS NULL;

-- 3. PRODUCTS: ต้นทุน, ระยะเวลาเตรียม, จุดนัดรับ, รูปทั้งหมด, แผนต้นทุน/กลุ่มเป้าหมาย
ALTER TABLE products ADD COLUMN IF NOT EXISTS cost NUMERIC;
ALTER TABLE products ADD COLUMN IF NOT EXISTS lead_days INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS pickup_place TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS pickup_slots JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS plan JSONB;

-- เติมต้นทุนเริ่มต้น (60% ของราคาขาย) ให้สินค้าเดิมใน Supabase ที่ยังไม่มี cost เพื่อให้ Learning Loop คำนวณกำไรได้ทุกชิ้น
UPDATE products SET cost = ROUND(price * 0.6) WHERE cost IS NULL AND price IS NOT NULL AND price > 0;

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
