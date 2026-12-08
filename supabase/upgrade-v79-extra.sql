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
