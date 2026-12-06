# 00 — Master Spec & Architecture Context (ภาพรวมระบบทั้งหมด)

> **วิธีใช้งาน:** ส่งไฟล์นี้ให้ AI อ่านในข้อความแรกเพื่อให้เข้าใจภาพรวมและกฎเหล็กของโปรเจกต์ทั้งหมด จากนั้นส่งไฟล์ `phase-0` ถึง `phase-8` ทีละไฟล์ตามลำดับ

---

คุณคือ Senior Full-Stack & Mobile UI/UX Engineer ที่จะเข้ามาปรับปรุงโปรเจกต์ **EduMarket** (เว็บแอปจำลองห้องเรียนธุรกิจและตลาดนัดในโรงเรียน สำหรับใช้งานบน iPhone, iPad และ Desktop)

กรุณาอ่าน **[บริบทและกับดักทางเทคนิค]**, **[กฎเหล็กการออกแบบ]**, และ **[สเปกรายละเอียดทั้งหมด]** ด้านล่างให้เข้าใจครบถ้วนก่อนเริ่มเขียนโค้ด

---

## 🚨 1. บริบทโปรเจกต์และกับดักทางเทคนิค (CRITICAL — ต้องอ่านก่อนแตะโค้ด)

โปรเจกต์นี้อยู่ในโฟลเดอร์ `EduMarket/` มีโครงสร้างพิเศษที่ถ้าแก้ผิดจุด หน้าเว็บจะไม่เปลี่ยนหรือระบบจะพังทันที:

1. **ไฟล์ที่รันจริงคือ `app.js` ไม่ใช่ `app-decoded.js`:**
   - `index.html` โหลด `<script type="module" src="app.js"></script>` ซึ่งเป็นไฟล์ Minified Bundle (React 18 + Runtime + App Logic รวมกัน ~338 KB)
   - `app-decoded.js` (~6,086 บรรทัด) เป็นโค้ดที่ถอดรหัสและจัดฟอร์แมตให้อ่านง่าย แต่ **รันตรงๆ ในเบราว์เซอร์ไม่ได้** เพราะอ้างอิงตัวแปร React Runtime (`T`, `An`, `Zu`, `jp`, `s`) ที่อยู่ในส่วน bundle ของ `app.js`
   - ปัจจุบันใน `package.json` ยังไม่มี bundler (`esbuild`/`vite`) และยังไม่ได้ลง package `react` / `react-dom`

2. **`app.js` และ `app-decoded.js` มีโค้ดไม่ตรงกัน (Divergence):**
   - `app.js` ถูกสคริปต์ `scripts/patch-auth.js` แพตช์ระบบ Login จริง (`/api/auth/login`, `/api/auth/register`, การจำ session ใน `localStorage.getItem('edumarket_auth_user')`) เข้าไปแล้ว
   - ส่วน `app-decoded.js` ยังเป็นโค้ดก่อนแพตช์ auth และมีฟังก์ชัน `LegacyFh` ค้างอยู่
   - **ดังนั้นใน Phase 0:** คุณต้องตั้งระบบ Build ด้วย `esbuild` + ติดตั้ง `react`, `react-dom` แปลง `app-decoded.js` เป็นซอร์สโค้ดที่แก้ไขและ build ออกมาเป็น `app.js` ได้จริง โดย **ต้องรวมลอจิก Auth จริงจาก `scripts/patch-auth.js` เข้ามาด้วย 100%**

3. **กับดัก `getSeedData()` ใน `db/supabase.js`:**
   - ฟังก์ชัน `getSeedData()` ใน `db/supabase.js` (บรรทัด ~30) อ่านไฟล์ `app-decoded.js` ด้วย `fs.readFileSync` แล้วตัดสตริงตั้งแต่ต้นไฟล์จนถึง `function Xu(` ไปรันด้วย `new Function(code + '; return Mn();')`
   - **ห้ามลบ `app-decoded.js` หรือทำให้โครงสร้างฟังก์ชัน `Mn()` พัง** หรือให้แยกข้อมูลเริ่มต้นออกมาเป็นโมดูล `db/seed-data.js` แล้วอัปเดต `getSeedData()` ใน `db/supabase.js` ให้อ่านจากโมดูลนั้นอย่างปลอดภัย

4. **ไม่มี Tailwind CSS ในโปรเจกต์:**
   - `app.css` เป็น Pure CSS (minified บรรทัดเดียว ~52 KB)
   - ชื่อคลาสแบบ Tailwind ที่ระบุในสเปกนี้ (เช่น `grid-cols-2`, `md:grid-cols-4`, `line-clamp-2`, `bg-slate-50`) **ใช้เป็นสเปกบอกขนาด/สี/การจัดวางเท่านั้น**
   - ให้เขียนด้วย **Modular CSS + CSS Variables (Design Tokens)** ที่สะอาดและดูแลต่อได้ง่าย (ห้ามปล่อยเป็นคลาส Tailwind เปล่าๆ ที่ไม่มี CSS รองรับ)

5. **ป้าย `DB: Supabase Sync` อยู่ใน `sync-bridge.js`:**
   - ป้ายลอยมุมขวาล่างไม่ได้อยู่ใน React แต่อยู่ในไฟล์ `sync-bridge.js` (`renderStatusBadge()`)
   - **คำสั่ง:** ให้ลบการแสดงผลป้ายลอย `#db-status-badge` บนหน้าจอออกทั้งหมด แต่ **ต้องคงระบบ Sync อัตโนมัติ** (`localStorage.setItem` intercept, `/api/sync`, `/api/state`) ไว้เหมือนเดิม 100%

6. **การเพิ่มฟีเจอร์ต้องแก้ครบทั้ง State, Local DB และ Supabase Schema:**
   - ระบบเก็บ state ใน `localStorage` (`"edu-marketplace-classroom-v2"`) และ sync กับ Backend (`server.js` -> `db/supabase.js` -> `data/local-db.json` และ Supabase Cloud ตาม `supabase/schema.sql`)
   - ทุกครั้งที่เพิ่ม field หรือตารางใหม่ ต้องอัปเดตทั้ง:
     1. Initial seed & state migration (`Qh()` ในโค้ดฝั่งหน้าบ้าน)
     2. Reducer (`Up()` ในโค้ดฝั่งหน้าบ้าน)
     3. `db/supabase.js` (`getState`, `syncAction`, `syncFullState`)
     4. `supabase/schema.sql` (เช่น `orders.status` CHECK constraint, คอลัมน์ใหม่, ตารางใหม่)

---

## 🗺️ 2. โครงสร้างการนำทางและระบบ Authentication (System Flow & Navigation)

แทนที่จะบังคับให้ผู้ใช้ต้องกดไล่เรียงหน้าไปทีละขั้น ระบบจะทำงานผ่าน **Authentication Gate (Login)** ก่อน แล้วเข้าสู่ **Main App Shell** ที่สลับไปมาทั้ง 4 แท็บได้ทันที:

```text
[ หน้า Login ] (แยก Role: นักเรียน / ครู / แอดมิน — เชื่อมระบบ Auth จริง)
       │
       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         MAIN NAVIGATION SHELL                           │
├─────────────────┬─────────────────┬──────────────────┬──────────────────┤
│  1. ตลาดนัด 🛒   │  2. บทเรียน 📖   │ 3. แจ้งเตือน & แชท │ 4. ร้านของฉัน 🏪  │
│  (Marketplace)  │ (Learning Hub)  │ (Notify & Chat)  │  (Seller Center) │
└────────┬────────┴────────┬────────┴────────▲─────────┴────────▲─────────┘
         │                 │                 │                  │
         │  สั่งซื้อ + เลือกวิธีรับของรายร้าน        │ อัปเดตสถานะออเดอร์  │
         └─────────────────┴─────────────────┴──────────────────┘
```

- **Role นักเรียน (Student):** 4 แท็บ = `ตลาดนัด` | `บทเรียน` | `แจ้งเตือน & แชท` | `ร้านของฉัน`
- **Role ครู (Teacher):** 4 แท็บ = `ตลาดนัด` | `ห้องเรียน` | `แจ้งเตือน & แชท` | `ร้านนักเรียน`
- **Role แอดมิน (Admin):** มีแถบสลับมุมมองด้านบน (`จัดการระบบ` | `มุมมองนักเรียน` | `มุมมองครู`) พร้อมหน้าจัดการผู้ใช้และห้องเรียนที่รองรับหน้าจอมือถือ

---

## 📋 3. ลำดับการพัฒนาทั้ง 9 Phases (Phase 0 – Phase 8)

- **Phase 0 (`phase-0-foundation-and-build.md`):** สำรองไฟล์เดิม, ตั้งระบบ Build (`esbuild` + React 18), รวม Auth จริงจาก `scripts/patch-auth.js`, แยก Seed Module ปลอดภัย, และสร้าง `POST /api/upload`
- **Phase 1 (`phase-1-theme-shell-and-ios.md`):** Global Theme (`#F8FAFC` / `#FFFFFF` / Primary Lime `#c6fa31`), Zero-Fluff Policy, ลบ `✦` และจัดการ `↗`, ลบป้ายลอย `DB: Supabase`, และทำ Responsive Navigation Shell รองรับ iPhone/iPad Safe Area
- **Phase 2 (`phase-2-marketplace-and-cart.md`):** หน้า "ตลาดนัด" (Compact Sticky Header, Category Pills, Symmetric Product Grid & Card) + ตะกร้าสินค้าแบบ Bottom Sheet / Drawer รองรับหลายร้านและตัวเลือกวิธีรับของในโรงเรียน (รับที่บูธ / นัดเจอ + พิมพ์จุดนัดเอง)
- **Phase 3 (`phase-3-orders-and-notifications.md`):** ขยายสถานะออเดอร์ 4 ขั้น (`awaiting` -> `confirmed` -> `preparing` -> `ready` -> `delivered` / `cancelled`) + หน้าศูนย์รวมการแจ้งเตือน (4 Filter Chips, Order Timeline Card, กดแจ้งเตือนแล้วกระโดดไปหน้าที่เกี่ยวข้อง)
- **Phase 4 (`phase-4-shopee-chat-and-upload.md`):** ระบบแชทซื้อขาย & นัดรับแบบ Shopee แยกห้องตาม `(shopId, buyerId)`, สลับมุมมองผู้ซื้อ/ร้านค้า, การ์ด Pinned Product/Order Context, แถบปักหมุดนัดรับ (Appointment Bar), และการบีบอัด+อัปโหลดรูปภาพในแชท
- **Phase 5 (`phase-5-my-shop-and-cosellers.md`):** หน้า "ร้านของฉัน" (Seller Center 4 บล็อกหลัก), รองรับ 1 คนอยู่ได้หลายร้าน (Shop Switcher), ตั้งค่าบูธ/เวลาเปิดร้าน, ชวนเพื่อนช่วยขาย (Co-sellers), แก้ไขสต็อก/ราคาแบบ Inline ไม่บังคับกรอกเหตุผล, ปุ่มเปิด-ปิดการขาย (`active`), และแท็บสรุปผล
- **Phase 6 (`phase-6-promotions-and-vouchers.md`):** ระบบโปรโมชันร้านค้าแบบ Shopee/POS (ลดราคาสินค้าพร้อมคำเตือนถ้าราคาต่ำกว่าทุน, คูปองลดอัตโนมัติเมื่อซื้อครบ, โค้ดส่วนลดสำหรับกรอกในตะกร้า)
- **Phase 7 (`phase-7-classroom-and-lessons.md`):** หน้า "บทเรียน" ฝั่งนักเรียน (Schedule Timeline แนวนอนจากวันส่งงาน, Smart Collapsible Mission, ป้ายสื่อ `📄 PDF` / `🎨 Canva`) และอัปเกรดหน้า "ห้องเรียน" ฝั่งครูให้โพสต์ PDF/Canva และส่งประกาศตลาดนัดได้
- **Phase 8 (`phase-8-teacher-admin-and-qa.md`):** ปรับปรุงหน้า "ร้านนักเรียน" ของครู และหน้า "จัดการระบบ" ของแอดมินให้เข้ากับธีมใหม่และรองรับมือถือ พร้อมตรวจสอบ Cross-Module Flow และ Responsive QA ทั้งระบบ
