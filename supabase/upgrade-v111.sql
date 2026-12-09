-- v111: คอลัมน์ที่ขาดของงานมอบหมายและสื่อการสอน (รันได้ซ้ำ)
-- ไฟล์แนบของงาน/สื่อการสอน และครูเจ้าของสื่อการสอน
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
ALTER TABLE contents ADD COLUMN IF NOT EXISTS teacher_id TEXT;
-- รหัสผ่านของผู้ใช้เก็บเป็นค่าแฮชใน users.extra (authPassword) ต้องมีคอลัมน์ extra (upgrade-v79-extra.sql)
ALTER TABLE users ADD COLUMN IF NOT EXISTS extra JSONB DEFAULT '{}'::jsonb;
