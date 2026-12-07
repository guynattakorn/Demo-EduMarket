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
