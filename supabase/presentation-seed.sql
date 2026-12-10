-- ====================================================================================
-- presentation-seed.sql — ชุดข้อมูลพรีงาน (v127, เพิ่มข้อ 6 ใน v130)
-- วิธีใช้: Supabase → SQL Editor → วางทั้งไฟล์ → Run ครั้งเดียว (รันซ้ำได้ ไม่เพิ่มซ้ำ)
--         แล้วรีเฟรชแอป · ควรรันตอนไม่มีใครกดใช้แอปอยู่
--
-- ทำ 6 อย่าง
--   1) จัดหมวดสินค้าให้ตรง 100% (ใช้ 8 หมวดใหม่ของตลาดนัด ไม่ใช้หมวดเก่า เช่น "อาหาร & เครื่องดื่ม" / "แฮนด์เมด")
--   2) รูปแซนด์วิชไข่ที่เสีย กลับเป็น /assets/products/sandwich.jpg
--   3) ลบรีวิวที่หุ้นส่วนร้านรีวิวสินค้าร้านตัวเอง
--   4) ประกาศครู 2 อัน + งานที่ส่งแล้ว 2 คน (ห้องของร้าน "มินต์กับเพื่อน")
--   5) คอมเมนต์ครู 1 อัน ให้ร้าน "มินต์กับเพื่อน" (ขึ้นป้าย "ใหม่" ในหน้าสรุปผล)
--   6) ย่อชื่อสินค้า 13 ชิ้นที่ยาวเกิน 20 ตัวอักษร ให้อยู่บรรทัดเดียวบนการ์ดตลาดนัด (บล็อกสูงเท่ากันทุกใบ)
--
-- หมายเหตุ: แอปเก็บบางฟิลด์ซ้ำในคอลัมน์ extra (jsonb) และค่าใน extra ชนะค่าในคอลัมน์
--          ไฟล์นี้จึงลบ category / image / images / name ออกจาก extra ด้วย ไม่งั้นค่าเก่ากลับมา
-- ====================================================================================

DO $$
DECLARE
  has_extra_products boolean := EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'extra');
  has_images boolean := EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'images');
  has_extra_shops boolean := EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'shops' AND column_name = 'extra');
  has_extra_subs boolean := EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'submissions' AND column_name = 'extra');
  has_extra_fb boolean := EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'shop_feedback' AND column_name = 'extra');
  v_shop text;
  v_class text;
  v_teacher text;
  v_asg text;
  v_n int;
  v_students text[];
BEGIN
  -- ---------------------------------------------------------------------------------
  -- 1) หมวดสินค้า: ตัดสินจากชื่อสินค้า เรียงจากเฉพาะเจาะจง → กว้าง
  --    (ข้าวเหนียวมะม่วง ต้องเป็นขนมก่อนเจอคำว่า "ข้าว" · ปังกระเทียม เป็นของกินเล่นก่อนเจอ "ปัง")
  -- ---------------------------------------------------------------------------------
  CREATE TEMP TABLE _cat ON COMMIT DROP AS
  SELECT id,
    CASE
      WHEN name ~ '(สมุด|ชีท|ปากกา|ดินสอ|สติกเกอร์|ที่คั่น|แพลนเนอร์|กระดาษโน้ต|Memo|ไฮไลต์|ยางลบ|ไม้บรรทัด)' THEN 'เครื่องเขียน'
      WHEN name ~ '(กำไล|ลูกปัด|พวงกุญแจ|ไหมพรม|โครเชต์|ถัก|ดินโพลิเมอร์|เรซิ่น)' THEN 'งานฝีมือ'
      WHEN name ~ '(เทียนหอม|สบู่|กระถาง|แคคตัส|ไม้อวบน้ำ|กระเป๋าผ้า|ยางรัดผม|กริ๊บต๊อก|Griptok|จานรองแก้ว)' THEN 'ของใช้'
      WHEN name ~ '(ชานม|ชาเขียว|ชาไทย|ชาเย็น|ชามะนาว|กาแฟ|นมสด|นมชมพู|โซดา|น้ำส้ม|น้ำผลไม้|น้ำผึ้ง|โกโก้|สมูท|ปั่น|ลาเต้|อเมริกาโน่)' THEN 'เครื่องดื่ม'
      WHEN name ~ '(ปังกระเทียม|แตงโม|ผลไม้รวม|ทอด|เฟรนช์ฟราย|ลูกชิ้น|ไส้กรอก|ป๊อปคอร์น|นักเก็ต|เกี๊ยว|ขนมจีบ|ข้าวเกรียบ|มันฝรั่ง|ไก่จ๊อ|ทาโกะ)' THEN 'ของกินเล่น'
      WHEN name ~ '(ขนม|คุกกี้|เค้ก|บราวนี|ครัวซองต์|มัฟฟิน|วาฟเฟิล|โดนัท|ทาร์ต|พุดดิ้ง|เยลลี่|ไอศกรีม|ข้าวเหนียวมะม่วง|สังขยา)' THEN 'ขนม'
      WHEN name ~ '(ข้าว|แซนด์วิช|ก๋วยเตี๋ยว|ผัด|สปาเก็ตตี้|เบอร์เกอร์|โจ๊ก|ราดหน้า)' THEN 'อาหาร'
      WHEN category = 'น้ำ' THEN 'เครื่องดื่ม'
      WHEN category = 'แฮนด์เมด' THEN 'งานฝีมือ'
      WHEN category = 'ขนม/เบเกอรี่' THEN 'ขนม'
      WHEN category = 'อาหารจานเดียว/ตามสั่ง' THEN 'อาหาร'
      WHEN category = 'ของกินเล่น/ของทอด' THEN 'ของกินเล่น'
      ELSE NULL
    END AS cat
  FROM products;

  UPDATE products p SET category = c.cat FROM _cat c WHERE p.id = c.id AND c.cat IS NOT NULL AND p.category IS DISTINCT FROM c.cat;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE '1) จัดหมวดใหม่ % สินค้า', v_n;
  IF has_extra_products THEN
    EXECUTE 'UPDATE products p SET extra = p.extra - ''category'' FROM _cat c WHERE p.id = c.id AND c.cat IS NOT NULL AND p.extra ? ''category''';
  END IF;

  -- ---------------------------------------------------------------------------------
  -- 2) รูปแซนด์วิชไข่
  -- ---------------------------------------------------------------------------------
  UPDATE products SET image = '/assets/products/sandwich.jpg' WHERE name LIKE 'แซนด์วิชไข่%';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF has_images THEN
    EXECUTE 'UPDATE products SET images = ''[]''::jsonb WHERE name LIKE ''แซนด์วิชไข่%''';
  END IF;
  IF has_extra_products THEN
    EXECUTE 'UPDATE products SET extra = extra - ''image'' - ''images'' WHERE name LIKE ''แซนด์วิชไข่%''';
  END IF;
  RAISE NOTICE '2) เปลี่ยนรูปแซนด์วิชไข่ % รายการ', v_n;

  -- ---------------------------------------------------------------------------------
  -- 3) ลบรีวิวของหุ้นส่วนร้าน (คนที่อยู่ในรายชื่อสมาชิกร้านเจ้าของสินค้า)
  -- ---------------------------------------------------------------------------------
  IF has_extra_shops THEN
    EXECUTE $q$
      DELETE FROM reviews r USING products p, shops s
      WHERE r.product_id = p.id AND p.shop_id = s.id AND r.user_id IS NOT NULL
        AND (COALESCE(s.extra -> 'members', s.members, '[]'::jsonb) ? r.user_id OR s.extra ->> 'ownerId' = r.user_id)
    $q$;
  ELSE
    DELETE FROM reviews r USING products p, shops s
    WHERE r.product_id = p.id AND p.shop_id = s.id AND r.user_id IS NOT NULL AND COALESCE(s.members, '[]'::jsonb) ? r.user_id;
  END IF;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE '3) ลบรีวิวของหุ้นส่วน % รีวิว', v_n;

  -- ---------------------------------------------------------------------------------
  -- หาร้าน "มินต์กับเพื่อน" · ห้องของร้าน · ครูประจำห้อง
  -- ---------------------------------------------------------------------------------
  SELECT id, class_id INTO v_shop, v_class FROM shops WHERE name LIKE 'มินต์กับเพื่อน%' ORDER BY id LIMIT 1;
  IF v_class IS NULL THEN
    SELECT class_id INTO v_class FROM shops WHERE class_id IS NOT NULL GROUP BY class_id ORDER BY count(*) DESC LIMIT 1;
  END IF;
  SELECT teacher_id INTO v_teacher FROM classes WHERE id = v_class;
  IF v_teacher IS NULL THEN
    SELECT id INTO v_teacher FROM users WHERE role = 'teacher' ORDER BY id LIMIT 1;
  END IF;
  RAISE NOTICE 'ร้าน % · ห้อง % · ครู %', v_shop, v_class, v_teacher;

  -- ---------------------------------------------------------------------------------
  -- 4a) ประกาศครู 2 อัน
  -- ---------------------------------------------------------------------------------
  IF v_class IS NOT NULL THEN
    INSERT INTO announcements (id, class_id, teacher_id, title, text, created_at) VALUES
      ('pre_ann_1', v_class, v_teacher, 'เปิดตลาดนัดรอบใหม่',
       'ก่อนเปิดขายรอบนี้ ให้ทุกร้านเช็กโพสต์อีกครั้ง: ราคา จำนวนที่เหลือ จุดนัดรับ และเวลานัดรับต้องตรงกับของจริง ออเดอร์ที่ค้างส่งจากรอบก่อนให้ส่งให้ครบก่อน',
       now() - interval '2 days'),
      ('pre_ann_2', v_class, v_teacher, 'ดูสรุปผลก่อนวางแผนรอบหน้า',
       'เปิดร้านของฉัน แล้วกด "สรุปผล" ดูเงินเข้า เงินออก และแผนตอนตั้งร้านเทียบกับของจริงของแต่ละสินค้า เลือกเรื่องที่จะปรับรอบหน้า 1 เรื่อง แล้วเขียนเหตุผลส่งในการบ้าน',
       now() - interval '5 hours')
    ON CONFLICT (id) DO UPDATE SET class_id = EXCLUDED.class_id, teacher_id = EXCLUDED.teacher_id, title = EXCLUDED.title, text = EXCLUDED.text, created_at = EXCLUDED.created_at;
    RAISE NOTICE '4a) ประกาศครู 2 อัน';
  ELSE
    RAISE NOTICE '4a) ข้าม: ไม่เจอห้องเรียน';
  END IF;

  -- ---------------------------------------------------------------------------------
  -- 4b) งานที่ส่งแล้ว 2 คน: การบ้านล่าสุดของห้องนี้ที่มีชื่อจริงจัง (ยาวเกิน 5 ตัวอักษร)
  --     คนส่ง = หุ้นส่วนร้านมินต์กับเพื่อนก่อน แล้วค่อยเป็นนักเรียนคนอื่นในห้อง · ข้ามคนที่ส่งงานนี้ไปแล้ว
  -- ---------------------------------------------------------------------------------
  SELECT id INTO v_asg FROM assignments WHERE class_id = v_class AND char_length(btrim(title)) > 5 ORDER BY created_at DESC NULLS LAST LIMIT 1;
  IF v_asg IS NULL THEN
    RAISE NOTICE '4b) ข้าม: ห้องนี้ยังไม่มีการบ้าน (ให้ครูสร้างการบ้าน 1 ชิ้นก่อน แล้วรันไฟล์นี้อีกครั้ง)';
  ELSE
    SELECT array_agg(u.id ORDER BY u.pri, u.id) INTO v_students FROM (
      SELECT us.id, CASE WHEN COALESCE((SELECT members FROM shops WHERE id = v_shop), '[]'::jsonb) ? us.id THEN 0 ELSE 1 END AS pri
      FROM users us
      WHERE us.role = 'student'
        AND (us.class_id = v_class OR COALESCE((SELECT members FROM shops WHERE id = v_shop), '[]'::jsonb) ? us.id)
        AND NOT EXISTS (SELECT 1 FROM submissions x WHERE x.assignment_id = v_asg AND x.student_id = us.id AND x.id NOT LIKE 'pre_sub_%')
    ) u;
    IF COALESCE(array_length(v_students, 1), 0) >= 1 THEN
      INSERT INTO submissions (id, assignment_id, student_id, body, created_at)
      VALUES ('pre_sub_1', v_asg, v_students[1],
        'ร้านเราขายแซนด์วิชไข่ได้น้อยกว่าเป้า แต่ทำของมาเท่าที่วางแผนไว้ เลยมีของเหลือและยังไม่คืนทุน รอบหน้าจะเปิดรับจองก่อน แล้วทำตามจำนวนที่มีคนจองจริง',
        now() - interval '1 day')
      ON CONFLICT (id) DO UPDATE SET assignment_id = EXCLUDED.assignment_id, student_id = EXCLUDED.student_id, body = EXCLUDED.body, created_at = EXCLUDED.created_at;
      IF has_extra_subs THEN
        EXECUTE 'UPDATE submissions SET extra = COALESCE(extra, ''{}''::jsonb) || ''{"turnedIn": true, "files": []}''::jsonb WHERE id = ''pre_sub_1''';
      END IF;
    END IF;
    IF COALESCE(array_length(v_students, 1), 0) >= 2 THEN
      INSERT INTO submissions (id, assignment_id, student_id, body, created_at)
      VALUES ('pre_sub_2', v_asg, v_students[2],
        'สมุดโน้ตได้กำไรเพราะต้นทุนต่อเล่มต่ำกว่าราคาขายมาก ส่วนแซนด์วิชคนเห็นเยอะแต่สั่งน้อย จะลองย้ายเวลานัดรับเป็นก่อนเข้าเรียน และถ่ายรูปสินค้าใหม่ให้น่ากินขึ้น',
        now() - interval '20 hours')
      ON CONFLICT (id) DO UPDATE SET assignment_id = EXCLUDED.assignment_id, student_id = EXCLUDED.student_id, body = EXCLUDED.body, created_at = EXCLUDED.created_at;
      IF has_extra_subs THEN
        EXECUTE 'UPDATE submissions SET extra = COALESCE(extra, ''{}''::jsonb) || ''{"turnedIn": true, "files": []}''::jsonb WHERE id = ''pre_sub_2''';
      END IF;
    END IF;
    RAISE NOTICE '4b) งานที่ส่งแล้ว % คน (การบ้าน %)', LEAST(2, COALESCE(array_length(v_students, 1), 0)), v_asg;
  END IF;

  -- ---------------------------------------------------------------------------------
  -- 5) คอมเมนต์ครู 1 อัน (ยังไม่อ่าน = ขึ้นป้าย "ใหม่")
  -- ---------------------------------------------------------------------------------
  IF v_shop IS NOT NULL THEN
    INSERT INTO shop_feedback (id, shop_id, teacher_id, score, text, created_at)
    VALUES ('pre_fb_1', v_shop, v_teacher, NULL,
      'แซนด์วิชมีคนเห็นเยอะ แต่สั่งน้อยกว่าที่ตั้งเป้าไว้ ลองดูในสรุปผลว่าต้นทุนรวมมาจากของที่เตรียมไว้เกินจำนวนที่ขายได้ รอบหน้าลองเตรียมให้พอดีกับยอดจอง ส่วนสมุดโน้ตไปได้ดี ทำต่อได้เลย',
      now() - interval '3 hours')
    ON CONFLICT (id) DO UPDATE SET shop_id = EXCLUDED.shop_id, teacher_id = EXCLUDED.teacher_id, text = EXCLUDED.text, created_at = EXCLUDED.created_at;
    IF has_extra_fb THEN
      EXECUTE 'UPDATE shop_feedback SET extra = (COALESCE(extra, ''{}''::jsonb) - ''readAt'' - ''readBy'' - ''snapshot'') WHERE id = ''pre_fb_1''';
    END IF;
    RAISE NOTICE '5) คอมเมนต์ครูให้ร้าน %', v_shop;
  ELSE
    RAISE NOTICE '5) ข้าม: ไม่เจอร้าน "มินต์กับเพื่อน"';
  END IF;

  -- ---------------------------------------------------------------------------------
  -- 6) ย่อชื่อสินค้าให้ไม่เกิน 20 ตัวอักษร (นับแบบแอป: สระบน-ล่างและวรรณยุกต์ไม่นับ)
  --    จับจากชื่อเดิมตรงตัว (ในคอลัมน์ name หรือใน extra) · ชื่อใหม่ยังมีคำที่ใช้จัดหมวดในข้อ 1 ครบ
  --    รันซ้ำได้: รอบที่สองไม่เจอชื่อเดิมแล้ว จึงไม่เปลี่ยนอะไร · ชื่อในออเดอร์เก่าไม่แตะ
  -- ---------------------------------------------------------------------------------
  CREATE TEMP TABLE _rename (old_name text, new_name text) ON COMMIT DROP;
  INSERT INTO _rename (old_name, new_name) VALUES
    ('ซอฟต์คุกกี้สมอร์ ช็อกมาร์ชแมลโลว์', 'ซอฟต์คุกกี้สมอร์'),
    ('วาฟเฟิลช็อกโกแลตชิป กรอบนอกนุ่มใน', 'วาฟเฟิลช็อกโกแลตชิป'),
    ('ชานมไต้หวันบราวน์ชูการ์ไข่มุก', 'ชานมบราวน์ชูการ์ไข่มุก'),
    ('ปังกระเทียมครีมชีส เกาหลีโฮมเมด', 'ปังกระเทียมครีมชีส'),
    ('เคสใส่ยาดมหงส์ไทย ไหมพรมรูปเป็ด', 'เคสยาดมไหมพรมรูปเป็ด'),
    ('จานรองแก้วเรซิ่น ลายหินอ่อนทอง', 'จานรองแก้วเรซิ่นหินอ่อน'),
    ('กริ๊บต๊อก (Griptok) ลายท้องฟ้าคราม', 'กริ๊บต๊อกลายท้องฟ้า'),
    ('กระเป๋าเหรียญไหมพรมถักมีซับใน', 'กระเป๋าเหรียญไหมพรม'),
    ('พวงกุญแจหัวใจไหมพรม มินิมอล', 'พวงกุญแจหัวใจไหมพรม'),
    ('ชีทสรุปชีวะ ม.4: เซลล์และพันธุศาสตร์', 'ชีทสรุปชีวะ ม.4 เซลล์'),
    ('ชีทสรุปเคมี: ตารางธาตุและพันธะเคมี', 'ชีทสรุปเคมี ตารางธาตุ'),
    ('แพลนเนอร์รายเดือน B5 พิมพ์สี่สี', 'แพลนเนอร์รายเดือน B5'),
    ('เซ็ตกระดาษโน้ต Memo Pad ลายเบเกอรี่', 'กระดาษโน้ตลายเบเกอรี่');
  IF has_extra_products THEN
    EXECUTE 'UPDATE products p SET name = r.new_name, extra = COALESCE(p.extra, ''{}''::jsonb) - ''name''
             FROM _rename r WHERE p.name = r.old_name OR p.extra ->> ''name'' = r.old_name';
  ELSE
    UPDATE products p SET name = r.new_name FROM _rename r WHERE p.name = r.old_name;
  END IF;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE '6) ย่อชื่อสินค้า % รายการ', v_n;
END $$;

-- ตรวจผล: ชื่อสินค้าที่ยังยาวเกิน 20 ตัวอักษร (ควรว่าง ยกเว้นสินค้าที่เพิ่มเองหลังจากนี้)
SELECT name, char_length(regexp_replace(name, '[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]', '', 'g')) AS chars
FROM products WHERE char_length(regexp_replace(name, '[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]', '', 'g')) > 20;

-- ตรวจผล: จำนวนสินค้าต่อหมวด
SELECT category, count(*) AS products FROM products GROUP BY category ORDER BY category;
