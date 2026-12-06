# Phase 0 — วางโครงสร้าง Build, รวม Auth จริง และเตรียมระบบ Upload API

> **เป้าหมายของ Phase นี้:** ตั้งระบบ Build ให้แก้ไขโค้ดและคอมไพล์ออกมาเป็น `app.js` ได้จริง รวมโค้ด Login จริงจาก `scripts/patch-auth.js` ไม่ให้หลุดหาย แก้กับดัก `getSeedData()` และสร้าง API อัปโหลดไฟล์ (`POST /api/upload`) โดย**ยังไม่ต้องปรับเปลี่ยนดีไซน์ UI**

---

## 🚨 กฎเหล็กที่ต้องระวังใน Phase 0

1. **`index.html` โหลด `app.js` ไม่ใช่ `app-decoded.js`:**
   - `app.js` มีโค้ด Authentication จริงที่ถูกแพตช์ด้วย `scripts/patch-auth.js` ไปแล้ว (`/api/auth/login`, `/api/auth/register`, การจำ session `edumarket_auth_user` ใน `localStorage`)
   - ส่วน `app-decoded.js` เป็นโค้ดที่ถอดรหัสให้อ่านง่ายแต่ยังไม่มีโค้ดจาก `scripts/patch-auth.js` และยังไม่มีตัวแปร React Runtime (`T`, `An`, `Zu`, `jp`, `s`)
2. **กับดัก `getSeedData()` ใน `db/supabase.js`:**
   - ใน `db/supabase.js` (บรรทัด ~30) มีฟังก์ชัน `getSeedData()` ที่อ่าน `app-decoded.js` ตั้งแต่ต้นไฟล์ถึง `function Xu(` แล้วรันด้วย `new Function`
   - ต้องแยกข้อมูลเริ่มต้น (`Mn()` และค่าคงที่ที่ใช้ใน `Mn()`) ออกมาเป็นโมดูลที่ปลอดภัย หรือคงโครงสร้างใน `app-decoded.js` ไม่ให้ `db/supabase.js` พัง

---

## 🛠️ รายการงานที่ต้องทำใน Phase 0

### 1. สำรองไฟล์ต้นฉบับ (Backup)
- สร้างโฟลเดอร์ `backup-original/` ใน `EduMarket/`
- คัดลอกไฟล์ `app.js`, `app-decoded.js`, `app.css`, `sync-bridge.js`, `server.js`, และ `db/supabase.js` เก็บไว้ใน `backup-original/` เพื่อใช้เทียบเคียงหรือย้อนกลับได้เสมอ

### 2. ตั้งระบบ Build ด้วย `esbuild` + React 18
- ติดตั้ง `react`, `react-dom` และ `esbuild` ลงใน `package.json`
- สร้างโฟลเดอร์ `src/` และนำโค้ดจาก `app-decoded.js` มาแปลงเป็น ES Modules / JSX มาตรฐานที่ import `React` และ `ReactDOM` จริง (แทนการใช้ตัวแปร minified `T`, `s`, `jp`)
- ลบฟังก์ชัน `LegacyFh` ที่ไม่ได้ใช้งานออก (ใช้ `Fh` ตัวจริงที่โหลด iframe บทเรียน)
- เพิ่มสคริปต์ใน `package.json`:
  - `"build": "esbuild src/index.jsx --bundle --outfile=app.js --format=esm --jsx=automatic"` (หรือตั้งค่าให้ตรงกับโครงสร้างไฟล์ใน `src/`)

### 3. รวมระบบ Authentication จริงจาก `scripts/patch-auth.js` เข้าใน `src/`
- ตรวจสอบไฟล์ `scripts/patch-auth.js` ทุกบรรทัด แล้วนำลอจิกทั้งหมดมารวมเข้าใน `src/` ได้แก่:
  1. ฟังก์ชัน login `y(N, U_obj)` และ logout `E()` ใน `Zh()` ที่บันทึก/ลบ `localStorage.getItem('edumarket_auth_user')`
  2. `useEffect` ตอนเริ่มต้นแอปใน `Zh()` ที่ดึง `edumarket_auth_user` จาก `localStorage` มา auto-login อัตโนมัติ
  3. คอมโพเนนต์ `Vh` (หน้า Login & Register) ที่เชื่อมต่อกับ `POST /api/auth/login` และ `POST /api/auth/register` พร้อมปุ่ม Quick Demo Login สำหรับทดสอบทั้ง 3 Role (`นักเรียน`, `ครู`, `แอดมิน`)

### 4. แยก Seed Data ให้ปลอดภัยต่อ `db/supabase.js`
- สร้างไฟล์ `db/seed-data.js` (CommonJS export) หรืออัปเดต `getSeedData()` ใน `db/supabase.js` ให้เรียกข้อมูลเริ่มต้นได้โดยตรง ไม่ต้องพึ่งการตัดสตริงด้วย `indexOf('function Xu(')` ที่เปราะบางอีกต่อไป

### 5. เพิ่ม Endpoint `POST /api/upload` ใน `server.js`
- เพื่อรองรับการส่งรูปในแชท การอัปโหลดรูปสินค้า และการแนบไฟล์ PDF ของครูใน Phase ถัดไป โดยไม่ทำให้ `localStorage` (จำกัด 5MB) เต็ม:
  - สร้างโฟลเดอร์ `data/uploads/` อัตโนมัติหากยังไม่มี
  - เพิ่ม static file serving สำหรับ path `/uploads/*` ใน `server.js` ให้อ่านไฟล์จาก `data/uploads/`
  - เพิ่ม endpoint `POST /api/upload` ที่รับ JSON `{ filename, mimeType, dataUrl }` (หรือ base64 payload ขนาดไม่เกิน 10 MB):
    - ตรวจสอบนามสกุลและ MIME type ที่อนุญาต (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`)
    - ถอดรหัส base64 บันทึกเป็นไฟล์ลงใน `data/uploads/<unique-filename>`
    - หากตั้งค่า Supabase Cloud ไว้ (`db.isCloudConfigured`) สามารถลองอัปโหลดขึ้น Supabase Storage bucket `uploads` ด้วย (ถ้าไม่มี bucket ให้ fallback เก็บใน `data/uploads/` เสมอ)
    - คืนค่า JSON `{ ok: true, url: "/uploads/<unique-filename>" }`

---

## ✅ เกณฑ์การตรวจสอบก่อนจบ Phase 0 (Definition of Done)

1. รัน `npm run build` สำเร็จโดยไม่มี error และได้ไฟล์ `app.js` ที่พร้อมใช้งาน
2. รัน `node server.js` แล้วเซิร์ฟเวอร์ทำงานปกติ ทดสอบเรียก `GET /api/health` และ `GET /api/state` ได้สถานะ `200 OK`
3. เปิดหน้าเว็บแล้วสามารถ Login / Logout / Auto-login และใช้งานฟีเจอร์เดิมได้ครบ 100% เหมือนก่อนแก้ไข
4. สรุปไฟล์ที่สร้าง/แก้ไขทั้งหมด แล้วหยุดรอคำสั่ง **Phase 1**
