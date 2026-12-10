-- รูปโปรไฟล์ร้านทดลอง (ภาพวาดเจ้าของร้าน) สร้างโดย scripts/mock/make-shop-logos.mjs
-- ใส่ให้เฉพาะร้านทดลองที่ยังไม่มีโลโก้ ร้านที่อัปโหลดรูปเองแล้วไม่ถูกเปลี่ยน · รันใน Supabase SQL Editor
begin;
update public.shops set logo = '/assets/mock/logo/s1.svg' where id = 's1' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s2.svg' where id = 's2' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s3.svg' where id = 's3' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s4.svg' where id = 's4' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s5.svg' where id = 's5' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s6.svg' where id = 's6' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s7.svg' where id = 's7' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s8.svg' where id = 's8' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s9.svg' where id = 's9' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s10.svg' where id = 's10' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s11.svg' where id = 's11' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s12.svg' where id = 's12' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s13.svg' where id = 's13' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s14.svg' where id = 's14' and coalesce(logo, '') = '';
update public.shops set logo = '/assets/mock/logo/s15.svg' where id = 's15' and coalesce(logo, '') = '';
commit;

select id, name, logo from public.shops order by id;
