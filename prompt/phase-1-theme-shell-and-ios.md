# Phase 1 — โครงสร้างภาพรวม ธีมสีใหม่ การกวาดล้างคำสร้อย และ iOS/iPad Navigation Shell

> **เป้าหมายของ Phase นี้:** เปลี่ยนโฉม Global Theme เป็นโทนสะอาดตาแบบ Modern SaaS/E-commerce (`#F8FAFC` / `#FFFFFF` คู่กับสีหลักเดิม `#c6fa31`), กวาดล้างคำโปรยฟุ่มเฟือยและสัญลักษณ์ `✦` / `↗`, เอาป้ายลอย `DB: Supabase Sync` ออก และจัดทำ Main Navigation Shell ที่รองรับ iPhone, iPad และ Desktop อย่างสมบูรณ์

---

## 🚨 กฎเหล็กที่ต้องจำไว้เสมอ
- แก้ไขโค้ดใน `src/` แล้วรัน `npm run build` เพื่อสร้าง `app.js` ทุกครั้ง
- โปรเจกต์ไม่มี Tailwind CSS: ให้เขียนสไตล์ใน `app.css` (หรือแยกไฟล์ CSS ใน `src/styles/` แล้ว bundle/import) โดยใช้ **CSS Variables (Design Tokens) และ Semantic Classes**

---

## 🛠️ รายละเอียดงานที่ต้องทำใน Phase 1

### 1. โครงสร้างธีมสีหลักและ Typography (Global Theme & Design Tokens)
- **สีพื้นหลัง (Background):**
  - ถอดสีส้มแสบตา (`#ff5b24`, `#f8d6bd`) ออกจากพื้นหลังทั้งหมด
  - พื้นหลังนอกสุด (`body` / `.app-shell`): สีเทาอมฟ้าอ่อนสะอาดตา `#F8FAFC` (`bg-slate-50`)
  - ตัวกล่องเนื้อหาและการ์ด (`.card`, `.surface`): สีขาวบริสุทธิ์ `#FFFFFF` ขอบสีเทาจางๆ `1px solid #F1F5F9` (หรือ `#E2E8F0`) พร้อมเงาบางเบา `0 1px 3px rgba(15, 23, 42, 0.04)`
- **สีหลักของแบรนด์ (Primary Accent):**
  - คงสีหลักเดิมคือ **Lime (`#c6fa31`)** คู่กับสีเข้ม **Ink (`#0F172A` / `#22241f`)** สำหรับปุ่ม Primary, แท็บที่เลือกอยู่, และจุดเน้นสำคัญ (ตัวหนังสือบนพื้น `#c6fa31` ต้องใช้สีเข้ม `#0F172A` เสมอเพื่อความคมชัด)
- **Typography:**
  - โหลดและตั้งค่าฟอนต์ตระกูลไร้หัวที่อ่านง่ายทันสมัย: `'Plus Jakarta Sans', 'Anuphan', 'Noto Sans Thai', system-ui, sans-serif`
  - กำหนดลำดับขนาดตัวอักษรชัดเจนแค่ **3 ระดับต่อ 1 การ์ด** (Title / Subtitle or Meta / Price or Value)

### 2. การกวาดล้างคำสร้อย (Zero-Fluff Policy)
- **ลบคำโปรยตกแต่งทั้งหมดออกจากระบบ:**
  - ลบ `footer.app-footer` ที่มีข้อความ `"✦ เรียนทีละนิด ลองให้เต็มที่"` และ `"ต้นแบบเพื่อการเรียนรู้ · ข้อมูลทดลองบันทึกในอุปกรณ์นี้"` ออกทั้งหมด
  - ลบป้าย `"100 XP · นักธุรกิจฝึกหัด"` ออกจาก Topbar ด้านบน (แต่คงระบบ XP ภายในตัวบทเรียนไว้ตามเดิม)
- **ลบสัญลักษณ์ `✦` ทั้งหมด** ออกจากทุกหัวข้อ ป้ายกำกับ (eyebrow/badge) และข้อความในระบบ
- **จัดการลูกศร `↗` ทั้ง 17 จุดในระบบ:**
  - **ถ้าเป็นปุ่มกดจริง (มี `onClick` หรือ `href` เช่น "คัดลอกลิงก์เชิญ", "จัดการ", "ลองคำนวณ", "แก้ราคา / สต็อก"):** ให้ลบตัวอักษร `↗` ออก แล้วแต่งสไตล์ให้ดูเป็นปุ่มที่รู้ว่ากดได้จริงชัดเจน (เช่น ปุ่มมีขอบ/พื้นหลัง หรือปุ่มพร้อมไอคอน `›` มีขนาดสัมผัสอย่างน้อย `44x44px` และมี `:active` state)
  - **ถ้าไม่ได้ทำหน้าที่เป็นปุ่มกดจริง:** ลบทิ้งทั้งหมด

### 3. ลบป้ายลอย `DB: Supabase Sync` ออกจากหน้าจอ (`sync-bridge.js`)
- แก้ไขไฟล์ `sync-bridge.js` โดย **ไม่เรียก `renderStatusBadge()` บนหน้าจอหลักอีกต่อไป** เพื่อไม่ให้ป้ายลอยบังปุ่มเมนูหรือเนื้อหา
- **สำคัญ:** ต้องคงระบบ Sync อัตโนมัติ (`localStorage.setItem` intercept, `initDatabaseSync()`, `/api/sync`, `/api/state`) ไว้เหมือนเดิมทุกประการ และสามารถเก็บค่า `window.__EDUMARKET_DB_STATUS__ = dbStatus` ไว้ให้หน้า Admin นำไปแสดงเป็นข้อความเล็กๆ ในหน้าจัดการระบบได้

### 4. มาตรฐาน iPhone & iPad Web App (iOS Safe Area & Mobile UX)
- **อัปเดต `index.html`:**
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
  - `<meta name="theme-color" content="#F8FAFC">`
  - `<meta name="apple-mobile-web-app-capable" content="yes">`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="default">`
- **Safe Area & Viewport Height:**
  - ใช้ `min-height: 100dvh` แทน `100vh`
  - เคลียร์พื้นที่ด้านล่างของหน้าเพจด้วย `padding-bottom: calc(88px + env(safe-area-inset-bottom))` ไม่ให้ Bottom Navigation Bar ทับเนื้อหาเด็ดขาด
- **ป้องกัน iOS Safari Auto-Zoom & ปรับ Touch UX:**
  - บังคับ `<input>`, `<select>`, `<textarea>` ทุกตัวมี `font-size: 16px` ขึ้นไป
  - ตั้ง `-webkit-tap-highlight-color: transparent` และให้ปุ่มกดทุกตัวมีพื้นที่กดอย่างน้อย `44x44px` พร้อม `:active` feedback
  - Modal / Drawer / Bottom Sheet ทุกตัวต้องมี `overscroll-behavior: contain`

### 5. โครงสร้าง Main Navigation Shell & หน้า Login (3 Roles)
- **หน้า Login (`Vh`):**
  - ปรับดีไซน์ให้สะอาดตาตามธีมใหม่ ลบคำโปรยฟุ่มเฟือยออก
  - แยก Role ชัดเจน 3 บทบาท: **นักเรียน (Student)** / **ครู (Teacher)** / **แอดมิน (Admin)** (ใช้ระบบ Login จริงและมีปุ่มทดลองเข้าใช้งานด่วนสำหรับแต่ละ Role)
- **Main Navigation Shell (รองรับ 3 Breakpoints):**
  - **บนมือถือ (`< 768px` - iPhone):** แถบเมนูหลัก 4 แท็บติดขอบล่าง (`Bottom Navigation Bar`) สูง `64px` + `env(safe-area-inset-bottom)` พื้นหลังสีขาวขอบบนสีเทาอ่อน
  - **บน iPad แนวตั้ง (`768px – 1023px`):** แถบเมนูด้านข้างแบบกะทัดรัด (Compact Sidebar / Rail) หรือ Top/Side Nav ที่สลับหน้าได้ทันทีโดยไม่กินพื้นที่แนวนอน
  - **บน iPad แนวนอนและจอคอม (`>= 1024px`):** แถบเมนูด้านซ้าย (`Left Sidebar Navigation` กว้าง ~`240px`) ติดตั้งคู่กับพื้นที่เนื้อหาหลัก
  - **ชื่อแท็บทั้ง 4 สำหรับนักเรียน:**
    1. `ตลาดนัด` (ไอคอนตะกร้า/ร้านค้า)
    2. `บทเรียน` (ไอคอนหนังสือ)
    3. `แจ้งเตือน & แชท` (ไอคอนกระดิ่ง + Badge จำนวนแจ้งเตือน/แชทที่ยังไม่อ่าน)
    4. `ร้านของฉัน` (ไอคอนร้านค้า)
  - **ชื่อแท็บทั้ง 4 สำหรับครู:**
    1. `ตลาดนัด`
    2. `ห้องเรียน`
    3. `แจ้งเตือน & แชท`
    4. `ร้านนักเรียน`

---

## ✅ เกณฑ์การตรวจสอบก่อนจบ Phase 1 (Definition of Done)

1. รัน `npm run build` สำเร็จ ไม่มี error
2. ไม่มีสีพื้นหลังสีส้มแสบตาหลงเหลือในหน้าหลัก พื้นหลังเป็น `#F8FAFC` และการ์ดเป็น `#FFFFFF`
3. ไม่มีคำโปรย Footer, ไม่มีป้าย `"100 XP · นักธุรกิจฝึกหัด"` บน Topbar, ไม่มีสัญลักษณ์ `✦` และไม่มีป้ายลอย `#db-status-badge`
4. แถบเมนูหลักแสดงเป็น Bottom Bar บนจอมือถือ (`375px`) และเป็น Sidebar บนจอคอม (`1280px`) โดยไม่บังเนื้อหาด้านล่าง
5. สรุปผลการแก้ไข แล้วหยุดรอคำสั่ง **Phase 2**
