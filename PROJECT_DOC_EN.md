# EduMarket: Project Documentation (English)

Last updated: 2026-12-09 · Code state: commit `443bb19` on `main` · Cache version: `?v=82`, service worker `edumarket-v9`

EduMarket ("ห้องเรียนที่ได้ลองขายจริง", roughly "the classroom where you really get to sell") is an online marketplace app for a school. Students:
- open shops
- learn basic business by planning and listing products in a guided 6-step flow called **ปั้นร้าน** ("build your shop")
- sell to classmates, who order in the app and pick up at a meeting point

Teachers assign homework and follow the shops. An admin approves new products before they go on sale.

This document describes the whole app as it is now: design rules, how to run it, architecture, data, every feature by role, and what changed recently. The other docs in the repo (`OVERVIEW.md`, `HANDOFF.md`, `DESIGN.md`, `README.md`) are in Thai and partly older. **Where they disagree with this file, this file and the code win.**

---

## 1. Team scope (who works on what)

| Area | Owner |
| :--- | :--- |
| Product posting: ปั้นร้าน (setup flow), listing and editing products, the admin product review, shop payment account | **Our team** (this repo's recent work) |
| Classes, login and accounts, backend, linking the school's database | **A teammate** |

The school's real database will be connected to the app later. Student name, class and roll number will then come from the school system, so the app no longer asks for them.

---

## 2. Owner rules (do not break)

1. **Online selling only.** No storefront, booth, table, rent or opening hours. Buyers order in the app and pick up at the meeting point the shop sets on each post.
2. **No made-up numbers.** Every number comes from what the student typed or from real data in the app. Examples are shown in a blue box and labelled as made-up.
3. **The app never tells you what price to set.** It shows comparisons only; the student decides.
4. **Minimal text.** No small explainer lines unless needed. No quizzes, no cover pages.
5. Write **"บาท"**, never the ฿ symbol.
6. **No discount codes.** There are only two promotions:
   - **ส่วนลดสินค้า** (product discount)
   - **ซื้อครบ N ชิ้นลด** (buy N, get a discount), applied automatically at checkout
7. **No order cancel and no returns.** Ordering means buying.
8. **Payment** is a PromptPay QR plus an uploaded slip, or cash at pickup.
9. **Sign-up** is for students or teachers only.
   - Teachers wait for admin approval.
   - Students get in right away. They need no class and no class code.
10. **Banned word: "ภารกิจ"** ("mission").
    - The setup flow is called "ปั้นร้าน" with steps "ขั้นที่ N".
    - The student tab is "การบ้าน" (homework).
    - "บทเรียนจากอาจารย์" ("lessons from the teacher") is the teacher's article feed.
11. **Real-app look.** Analysis, not raw dashboards.

---

## 3. Running the app

```bash
npm install
PORT=3000 npm run dev
```

- `npm run dev` runs `npm run build`, then `node server.js`. Open http://localhost:3000.
- Run the server in a normal terminal on port 3000, not as a background task.
- **Never** open public tunnels (`share-online.bat` / localtunnel) unless the owner says so.

| Script | What it does |
| :--- | :--- |
| `npm run build` | esbuild: `src/` → `app.js` + `app.css`; also writes `db/seed-data.js` and `db/shared-state.js` (the reducer for the server) |
| `npm run watch` | Rebuild on every save |
| `npm start` | `node server.js` only |
| `npm run db:check` | Check `database/posts/*.json` for missing fields |
| `npm run db:import` | Posts → `database/demo-db.json` |
| `npm run db:export` | Live app data → post files |
| `npm run db:reset` | Reset live data to `demo-db.json`. **Wipes the owner's data. Do not run unless asked.** |

**When a change needs a rebuild or restart**

| What changed | What to do |
| :--- | :--- |
| `src/` | Rebuild. Then bump `?v=` in `index.html` (both `app.css?v=` and `app.js?v=`) so browsers stop using the old files. |
| `setup/` (plain JS) | Browser refresh only |
| Reducer or `db/` | Restart the server |

**Login.** Sign in with email and password. Test accounts (student, teacher, admin) are seeded in `db/auth.js` (`DEFAULT_EMAILS`) and listed as quick buttons on the login page. The main test student is **ต้น** (`ton.student4@example.test`). Use test accounts on localhost only.

**Environment variables (`.env`, never commit)**

| Variable | Purpose |
| :--- | :--- |
| `PORT` | Server port (default 3000) |
| `SUPABASE_URL` | Optional Supabase Cloud project URL |
| `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` | Optional Supabase key |
| `GEMINI_API_KEY` | Optional key for the AI coach in Learning Loop; without it a formula-based coach is used |
| `GEMINI_MODEL` | Optional model name (default `gemini-flash-lite-latest`) |

**Never commit:**
- `.env`
- `data/local-db.json`
- `data/uploads/`
- `src/.DS_Store`
- `node_modules/`

---

## 4. Tech stack and architecture

| Part | Tech | Where |
| :--- | :--- | :--- |
| App UI | React 19 + JSX, bundled by esbuild | `src/` → `app.js`, `app.css` |
| Setup flow (ปั้นร้าน) | Plain HTML/JS, loaded in an iframe | `setup/` |
| Server | Node `http` (no framework) | `server.js`, `db/` |
| Storage | `data/local-db.json` on disk; optional Supabase Cloud | `db/store.js`, `db/supabase.js`, `supabase/*.sql` |
| Files | Uploads saved to `data/uploads/`, served at `/uploads/<name>`; copied to Supabase Storage bucket `uploads` when configured | `db/uploads.js` |
| Offline / PWA | Service worker + manifest | `sw.js`, `manifest.webmanifest` |

**Never hand-edit these generated files:**
- `app.js`
- `app.css`
- `db/seed-data.js`
- `db/shared-state.js`

### 4.1 Sync model (since v78): server-authoritative actions

- Every user action is one **action object** (`{ type, ..., __id, __at, __actor }`).
- The client sends it to `POST /api/action`.
- The server runs the **same reducer** as the client (`src/state/reducer.js`, built into `db/shared-state.js`), saves the result, and returns the new state with a version number.
- The server rejects actions the user is not allowed to do (permission guard) and ignores duplicates (same `__id`).
- The old `POST /api/sync` (whole state overwrite) is closed and returns **410**.

Client side: `src/lib/sync.js`. Server side: `db/store.js`.

The browser also keeps a copy in `localStorage` under the key `edu-marketplace-classroom-v2`.

### 4.2 API

| Method + path | Purpose |
| :--- | :--- |
| `GET /api/health` | Status and which storage is in use (`supabase_cloud` / `local_storage`) |
| `POST /api/auth/login` | `{ email, password }` → user + token |
| `POST /api/auth/register` | Sign up (student or teacher) |
| `POST /api/auth/account` | Create or update credentials |
| `GET /api/auth/accounts` | Quick-login test accounts |
| `GET /api/state` | Full state + `__sync.version` |
| `POST /api/action` | Apply one action (see 4.1) |
| `POST /api/sync` | Closed (410) |
| `POST /api/upload` | `{ filename, mimeType, dataUrl }` → `{ ok, url }`; JPG/PNG/WEBP/PDF ≤ 10 MB |
| `POST /api/ai/analyze-round` | AI coach: 3 cards (strengths, risks, advice) for a selling round |
| `POST /api/ai/ask-round` | AI coach: Q&A about one round's real numbers |

### 4.3 State (data model)

Top-level collections in the state (`schema: 2`):

| Collection | Main fields |
| :--- | :--- |
| `users` | `id, name, role (student/teacher/admin), avatar, classId, gender, phone, grade, approval (teachers), setupPassed` |
| `classes` | `id, name, code, teacherId` |
| `shops` | `id, name, tagline, members[], ownerId, classId, inviteCode, logo, verify { promptpay, qrImage, submittedBy, submittedAt }`; legacy: `approval, boothLocation, openHours, emoji, color` |
| `products` | `id, shopId, name, price, stock, category, description, image(s), cost, active, pickupPlace, pickupSlots, review (pending/approved/rejected), reviewReason, views, wishBase, wishedBy[], createdAt` |
| `sellingRounds` | `id, productId, shopId, roundNo, status, saleMode (ready/pre), costItems, price, readyPlan, preorderPlan, setup { by, ...whole plan }, actuals, nextExperiment` |
| `orders` | `id, buyer, shopId, items, status, pickup, time, subtotal, discountAmount, total, payment, payQr, history, date` |
| `reviews` | `id, productId, userId, rating 1–5, text, date` |
| `promotions` | `id, shopId, type (discount/voucher), productIds, discountType, value, minSpend, active` |
| `messages` | `id, from, to, text, date, shopId, buyerId, threadKey` |
| `chatAppointments` | `id, threadKey, shopId, buyerId, location, time, proposedBy, confirmed` |
| `notifications` | `id, to, title, text, type, date, read, targetType, targetId` |
| `assignments` | `id, classId, teacherId, title, body, due, attachments` |
| `submissions` | `id, assignmentId, userId, files, text, turnedIn, score, feedback` |
| `contents` | Teacher articles: `id, classId, title, category, body, attachments` |
| `announcements` | `id, classId, teacherId, title, text, date` |
| `feedback` | Teacher score for a shop: `id, shopId, teacherId, score /100, text, date` |
| `logs` | Price and stock change history |
| `deletedRecords` | Tombstones for sync |

Data rules:
- Categories: อาหาร (food), น้ำ (drinks), ขนม (snacks), อื่นๆ (other).
- Name: max 36 characters. Description: max 300.
- Order steps: รอร้านค้ายืนยัน (awaiting) → รับออเดอร์แล้ว (confirmed) → ทำเสร็จแล้ว (ready) → ส่งมอบแล้ว (delivered).
- A product with no `review` field counts as approved. The same applies to old data.

### 4.4 Reducer actions

All in `src/state/reducer.js`:

- **Orders, payment, pickup:** `ORDER`, `ORDER_STATUS`, `PAY_SLIP`, `PAY_CHECK`, `COMPLETE`, `DELIVER`, `APPOINTMENT_SET`, `APPOINTMENT_CONFIRM`
- **Shops:** `SHOP`, `SHOP_VERIFY`, `SHOP_REVIEW`, `SHOP_FOLLOW`, `SHOP_JOIN`, `SHOP_INVITE_CODE`, `SHOP_MEMBER_ADD`, `SHOP_MEMBER_REMOVE`, `SHOP_REPORT`, `SHOP_REPORT_CLOSE`
- **Products:** `PRODUCT`, `PRODUCT_QUICK`, `DELETE_PRODUCT`, `PRODUCT_REVIEW`, `SETUP_PUBLISH`, `PLAN_RELIST`, `WISH`, `VIEW`, `REVIEW`
- **Promotions:** `PROMO_SAVE`, `PROMO_TOGGLE`, `PROMO_DELETE`
- **Selling rounds / Learning Loop:** `ROUND_CREATE`, `ROUND_RELIST`, `ROUND_RECORD_ACTUALS`, `ROUND_SAVE_AI_COACH`, `ROUND_SAVE_EXPERIMENT`
- **Chat and notifications:** `MESSAGE`, `READ`, `READ_ONE`, `READ_SYSTEM`, `READ_THREAD`
- **Classroom:** `CLASS`, `DELETE_CLASS`, `CLASS_REMOVE_STUDENT`, `JOIN`, `ANNOUNCE`, `ASSIGN`, `CONTENT`, `CONTENT_DELETE`, `SUBMIT`, `WORK_SAVE`, `WORK_TURN_IN`, `WORK_UNSUBMIT`, `HOMEWORK_SAVE`, `GRADE`, `FEEDBACK`, `TEACHER_REVIEW`
- **Users and admin:** `USER`, `DELETE_USER`, `GRANT`, `MOCK`

---

## 5. Look and feel

| Item | Value |
| :--- | :--- |
| Brand colour | Lime `#C6FA31` with dark ink `#111315`; never white text on lime |
| Text | `#111315` main, `#333942` secondary, `#667080` small labels |
| Font | Anuphan only (400 / 600 / 700); `tabular-nums` on all numbers |
| Shape | Cards 14 px radius; controls 10–12 px; bottom sheets 20 px; buttons at least 44 px tall |
| Illustrations | One flat tinted-tile art set (`setup/art.js`, mirrored in `src/components/Art.jsx`); no emoji |
| Selected state | Lime, never black |
| Screens | Designed mobile-first (440 × 956). Mobile = bottom tab bar, iPad portrait = side rail, desktop = left sidebar. |

Colour meaning (`src/styles/tone.css`, the latest style layer on top of the older CSS):

| Colour | Meaning |
| :--- | :--- |
| Lime | Ours, selected, main button |
| Sky blue | Market, customers, made-up examples |
| Violet | Knowledge, teacher's lessons |
| Tan / amber | Cost and money |
| Red | Missing, loss, not filled in |
| Teal | Done, complete |

Market product cards all share one layout:

1. 1:1 photo
2. Name (2 lines)
3. Price, with the discount on the right
4. Buy-N promo row
5. Divider
6. Meeting point
7. Items left

`AGENTS.md` holds extra UI guardrails (no decorative left borders, opaque white sheets, a legacy `.black` CSS trap).

---

## 6. Features by role

Navigation tabs:
- **Student:** ตลาดนัด (Market) · การบ้าน (Homework) · ข้อความ (Messages) · ร้านของฉัน (My shop)
- **Teacher:** ตลาดนัด (Market) · ห้องเรียน (Classroom) · ข้อความ (Messages) · ร้านนักเรียน (Student shops)
- **Admin:** admin page with ตรวจสินค้า (Review products) · ห้องเรียน (Classes) · คุณครู (Teachers) · นักเรียน (Students) · ร้านค้า (Shops)

### 6.1 Accounts (`LoginPage.jsx`, `src/lib/accounts.js`, `db/auth.js`)

- **Sign up:** choose student or teacher, then enter full name, phone, email and password.
- **Teachers** wait for admin approval (`users[].approval`).
- **Students** enter right away with no class. They can buy, do homework and open a shop. No class code is needed (since 2026-12-09).
  - The "ยังไม่มีห้องเรียน" ("no class yet") banner and the class gate are removed.
  - `ClassGate.jsx` and `JoinClassModal.jsx` still exist as files but are no longer wired in.
- **Profile** (tap the avatar):
  - shows name, role, class and shop
  - lets you edit your phone number, used for in-chat calling
  - log out

### 6.2 Market, buying (`MarketPage.jsx`, `ProductDetailModal.jsx`, `StoreModal.jsx`)

- Search by product, shop or meeting point. Filter by category.
- Only **approved** products show (see 6.8).
- **Product page:**
  - swipeable photos
  - price, sold count, description
  - promotions
  - "นัดรับที่" (pickup at) box with time slots
  - like (♡), share
  - message the seller (quick questions or free text)
  - reviews (1–5 stars, one per user per product, editable)
- **Shop page:**
  - Facebook-style profile (cover, logo, followers, sales, rating)
  - all products and reviews
  - follow, message, report shop (6 reasons; goes to the teacher and admin)
- Students cannot buy from their own shop.

### 6.3 Cart and checkout (`CartDrawer.jsx`, `src/lib/pricing.js`, `src/lib/deals.js`)

1. **Add to cart** or **Buy now**.
2. **Order step:** one card per shop, adjust quantity, see the shop's meeting point, pick a time slot.
3. **Pay step, per shop:**
   - **PromptPay transfer:** shows the shop's QR. Upload a slip.
     - If the shop uploaded its own QR image, that image is shown with the note "ใส่ยอด N บาท เองตอนโอน" (enter N baht yourself when transferring).
     - Otherwise a QR with the amount filled in is generated in the app (`src/lib/promptpay.js`, `src/lib/qr.js`). Money goes straight to the shop; the app never holds money.
   - **Cash at pickup**.
4. **Confirm.** PromptPay needs a slip for every shop first.

Discounts are applied automatically and rounded to whole baht, so the QR amount equals the amount due.

### 6.4 Buyer orders (`OrderCard.jsx`, `OrderList.jsx`)

- **Order status:** awaiting → confirmed → ready → delivered.
- **Payment status:**
  - "slip sent, waiting for shop"
  - "shop hasn't seen the money", with the QR shown again and a re-upload option
  - "paid"
- **Buyer actions:** confirm you received the item, write a review, chat with the shop.

### 6.5 Messages (`NotificationsPage.jsx`, `ChatPanel.jsx`, `src/lib/chat.js`)

- Instagram-style thread list with search. Filters: all / buyers / shops / teachers.
- A pinned **system notifications** thread covers new orders, status changes, reviews, homework and product review results. Tapping an item goes to the related page.
- Send text and images. Pin a pickup **appointment** (place + time) that the other side confirms. Call the other side's phone number.

### 6.6 Homework, the "การบ้าน" tab (`LearnPage.jsx`, `AssignmentPage.jsx`, `ArticleView.jsx`)

- **Header "บทเรียนจากอาจารย์":** class announcements plus the teacher's assignments, sorted by date.
- **Students without a class** see every class's homework, with duplicate titles merged.
- **Status per item:** due date / late / turned in / N points.
- **Assignment page (Google Classroom style):**
  - title, points, instructions
  - attachments (PDF/Excel; PDFs open in the app)
  - "งานของคุณ" (your work) sheet: add files, write text, turn in, unsubmit
- Teacher articles with pictures and homework at the end.
- Students see the teacher's score and comment.

### 6.7 My shop, selling (`MyShopPage.jsx`, `ShopProfile.jsx`)

**Open a shop / settings (`ShopFormModal.jsx`)**
- Name, tagline and a **logo upload only**. The old letter-and-colour picker is removed.
- **New shops** get a payment fieldset right in the form:
  - account number (10–15 digits)
  - uploaded PromptPay QR image
  - Optional, but if one is filled the other is required.
- **Edit view** has a "บัญชีรับเงิน" (payment account) button.
- Join a friend's shop with an **8-digit invite code** or link. The owner can remove members; members can leave.

**Payment account (`ShopVerifyModal.jsx`, action `SHOP_VERIFY`)**
- Only the account number (10–15 digits, `validPayNo`) and a PromptPay QR image are stored.
- Name, class, roll number and the "parent's account" option were removed, because the school database will supply identity.
- Shop approval is **retired since v81**: every shop can sell (`approvalOf()` always returns `"approved"`). The control point moved to product review (6.8).

**Shop tabs**
- **คำสั่งซื้อ (Orders):**
  - filter to-do / done
  - check a slip, then "เงินเข้าแล้ว รับออเดอร์" (money in, accept) or "เงินยังไม่เข้า" (not received)
  - move the order through ready → delivered
- **สินค้าและโปรโมชัน (Products & promotions)** (`ProductsTab.jsx`):
  - products with price after discount, stock or sold out, on/off switch
  - **edit** (`ProductPlanEditor.jsx`): change every plan value without the lessons; save or "list round N" (relist)
  - **promotions** (`PromoFormModal.jsx`): product discount (% or baht) or buy-N discount
- **สรุปผล / Learning Loop**: see section 8. Teacher comments also show here.
- **เพิ่มสินค้า (Add product)** opens ปั้นร้าน (section 7).

### 6.8 Admin product review (`ProductReviews.jsx`, `src/lib/product-review.js`, action `PRODUCT_REVIEW`)

- Each new product posted from ปั้นร้าน gets `review: "pending"`. It does not show in the market until an admin approves it.
- The admin page section **ตรวจสินค้า** lists pending products with their plan and a submitted date (`submittedAt`).
- **Approve** sets `review: "approved"`: the product is on sale and the poster gets a notification.
  - If this was the student's first product from ปั้นร้าน, they **pass the test**: `user.setupPassed` is set to the approval time and the **"คุณผ่านบททดสอบแล้ว"** (you passed) popup appears (`PassedModal.jsx`).
- **Reject** sets `review: "rejected"` with a reason. The student fixes the product and it goes back to pending.
- `hasPassedSetup(data, user)` is true if the user passed, or (older data) if a product they posted from ปั้นร้าน was approved.

### 6.9 Teacher

- **Classroom page:**
  - นักเรียน (students)
  - ร้านค้า (shops)
  - งานรอตรวจ (work to grade)
  - มอบหมายงาน (assign work)
  - one "โพสต์การบ้าน" (post homework) button
  - announcements, assignments with attachments, grading with score and comment
- **Student shops tab:** each shop's Learning Loop in **read-only** mode, plus a score /100 with a comment (`feedback`). The UI shows when the teacher has already scored a shop.
- Receives shop reports.

### 6.10 Admin

- **Sections:** review products, classes, teachers (approve sign-ups), students, shops.
- Can create and delete users and classes.

---

## 7. ปั้นร้าน: the 6-step setup flow

**Files**
- `setup/index.html`, `core.js` (state, helpers), `lessons.js` (each step's content), `shell.js` (navigation, publish), `art.js` (illustrations), `style.css`
- Host page: `src/pages/SetupFlowPage.jsx`. Road map page: `src/components/SetupRoad.jsx`. Step list: `src/lib/setup-flow.js` (`SETUP_STEPS`).

**Host bridge.** The React page loads the setup flow in an iframe and sets `window.EduMarketSetup`:

| Key | Meaning |
| :--- | :--- |
| `draftKey` | Draft storage key, so you can stop and continue later |
| `startAt` | Step to open first |
| `onSave` | Called on every save |
| `publish(plan)` | Creates the product and selling round via `SETUP_PUBLISH` |
| `exit`, `openShop` | Navigation |
| `returning` | Whether this user is posting again (see below) |

**Each step = learn first, then decide.** Examples are made-up and shown in blue.

| # | id | Step | Learn | Student fills in |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `s-prod` | สินค้าและวิธีขาย (Product & sale method) | The 2 ways to sell in the app: **ทำของไว้ก่อน** (make first, ready stock) vs **รับจองก่อน** (take pre-orders first) | **3 fields only:** ขายอะไร (product name, max 36), เลือกวิธีขาย (ready / pre-order), ของชิ้นนี้ได้มาจากไหน (ทำเอง = made / ซื้อมาขายต่อ = resold) |
| 2 | `s-cost` | ต้นทุน (Cost) | 2 kinds of cost: per piece vs one-time | Cost items, one cost field per type; cost per piece is calculated |
| 3 | `s-price` | ราคาและจุดคุ้มทุน (Price & break-even) | At this price, how many to sell before profit | Price per piece; market median is shown for comparison only |
| 4 | `s-qty` | จำนวนที่จะทำ / การรับจอง (Quantity / pre-order) | Too many = leftovers, too few = lost sales; for pre-orders: capacity and closing date | Ready: quantity for round 1. Pre-order: pickup date, order close date, max orders. |
| 5 | `s-ad` | หน้าประกาศ (Listing) | Buyers only see the listing | Up to 6 photos (first = main), category, meeting point, time slots, description |
| 6 | `s-review` | ตรวจแผนและลงขาย (Check & post) | Plan numbers must not contradict each other | Missing fields in red, tap to fix, then **ลงขาย** (post) → product goes to admin review |

**Step 1 lesson content:**
- intro paragraph and a 2-way definitions card
- **two icon "way" cards**: each has a flow of icons (e.g. ทำของ → ลงขาย, or รับจอง → ทำของ), one plus point, one minus point, and "เหมาะกับ" (good for)
- "เลือกแบบไหนดี ให้ดู 3 เรื่องนี้" (how to choose, check these 3): an icon row each for คนซื้อรอได้ไหม (can buyers wait), ของเก็บได้นานไหม (does it keep), วัตถุดิบแพงไหม (are ingredients costly)

Removed from step 1 on 2026-12-09:
- กลุ่มลูกค้า (customer group, earlier called "ใครจะเป็นคนสั่ง")
- the 3-question fit quiz and suggestion bars

Category is chosen in step 5, not step 1.

**Returning sellers, the "ทวนเนื้อหา" fold (commits `2cb12e3`, `443bb19`)**
- `returning` is true when the user has passed (`hasPassedSetup`) **or** their shop already has products.
- Then `FOLD()` in `setup/core.js` is true, and every step's learn block is wrapped in a closed `<details class="learn-fold">` with the summary "ทวนเนื้อหา: <title>" (review the lesson).
- Only the input part stays open, so posting again is fast.
- Inside the fold, step 1 shows the full old lesson with all icon cards (`WAYS`, `wayCard()`, `FITK` in `setup/lessons.js`).
- First-time sellers see step 1's short version (intro + definitions card) unfolded.

**Publishing** (`SETUP_PUBLISH`):
- creates or updates the product with `review: "pending"`
- creates a selling round whose `setup` keeps the whole plan and who posted it, for Learning Loop and the "passed" check
- `exportPlan()` still sends `who: []` (empty, kept for data compatibility)

**Selling again:** `RelistModal.jsx` / `ProductPlanEditor.jsx` → `PLAN_RELIST` closes the old round and opens round N+1 for the same product.

---

## 8. Learning Loop (shop analysis)

Files:
- `src/components/ShopLoopView.jsx` (shared by student and teacher views; `readOnly` for teachers)
- `LearningLoop.jsx`
- `ShopAnalysis.jsx`
- `src/lib/learning-loop.js`
- `src/lib/shop-analysis.js`
- `db/ai-coach.js`

**Sub-views:**
- **สรุปผล & AI (Summary & AI):** per product and per round, actual vs plan (sales, revenue, cost, profit, buyer stats). The AI coach (Gemini, or a formula fallback) gives strengths, risks and advice, and answers questions about real numbers.
- **เทียบตลาด (Compare with market)**, analysis in 3 parts:
  1. Where our numbers sit vs other shops
  2. Find the cause, linking results to what was decided in ปั้นร้าน
  3. What to try next round

**Rule:** an empty value means "ยังไม่มีข้อมูล" (no data yet) and is never shown as 0.

---

## 9. Folder map

```
├── index.html, app.js, app.css     built web app (cache ?v=82)
├── sw.js, manifest.webmanifest     PWA (VERSION edumarket-v9)
├── src/
│   ├── App.jsx, index.jsx          shell, login state, role nav
│   ├── pages/                      Market, Learn (การบ้าน), MyShop, Classroom, TeacherShops,
│   │                               Admin, Notifications, Login, SetupFlowPage, LessonViewer
│   ├── modals/                     ModalRouter + all sheets (product, cart, shop form, payment
│   │                               account, plan editor, relist, promo, assignment, passed …)
│   ├── components/                 reusable parts (cards, chat, PromptPayQr, ProductReviews,
│   │                               ShopLoopView, SetupRoad, Art …)
│   ├── lib/                        logic: pricing, deals, pickup, promptpay, qr, sync,
│   │                               product-review, shop-verify, setup-flow, learning-loop,
│   │                               shop-analysis, classwork, chat, accounts …
│   ├── state/                      reducer.js, migrate.js, selectors.js, context.js, server-entry.js
│   ├── config/constants.js         categories, limits, order statuses, meeting points
│   ├── data/                       seed + sample data, teacher articles
│   └── styles/                     tokens/base/shell/legacy CSS; tone.css = latest layer
├── setup/                          ปั้นร้าน (iframe, plain JS)
├── server.js, db/                  Node server: auth, store, sync, uploads, supabase, ai-coach
├── database/                       editable seed posts (posts/s1–s11.json), demo-db.json, README
├── data/                           live data (local-db.json, uploads/): not in git
├── supabase/                       schema + upgrade SQL
├── scripts/                        build.js, db-tools.js, seeding helpers
├── assets/, lessons/, mockups/     images, lesson files, design mockups
└── docs                            OVERVIEW.md, HANDOFF.md, DESIGN.md, README.md,
                                    SUPABASE_GUIDE.md, DEPLOY_GUIDE.md, AGENTS.md, PROJECT_DOC_EN.md
```

To add or edit seed posts without React, see `database/README.md` (every product needs `pickupPlace` and `pickupSlots`), then run `npm run db:check` and `npm run db:import`.

---

## 10. Recent history (newest first)

| Commit | Summary |
| :--- | :--- |
| `443bb19` | "ทวนเนื้อหา" fold for step 1 shows the full old lesson with icon cards again |
| `2cb12e3` | Returning sellers: lessons folded into "ทวนเนื้อหา"; step 1 down to 3 fields; กลุ่มลูกค้า removed everywhere (setup, review row, plan editor) |
| `2ea63b5` | PromptPay: new shop form takes account number + QR image; logo is upload only. Cherry-picked from the older `ce1301f` onto `c4da45d`. |
| `c4da45d` | Team reset point |
| `ce1301f` | v81 round (superseded by the cherry-pick above) |
| `d93a37b` | v80: teacher shop view as Learning Loop; one homework post button; shows when a shop is graded |

**v81 round (2026-12-09), in summary:**
- admin approves each new product; shop approval retired
- pre-order lesson rewritten, with the made-or-resold question
- "คุณผ่านบททดสอบแล้ว" popup
- one cost field per type
- no class code needed; student tab renamed "การบ้าน"; the "ยังไม่มีห้องเรียน" banner and ClassGate removed
- classless students see all homework
- payment account = account number + QR image only
- cache bumped to `?v=82` / sw `v9` (a teammate had already used v81)

**Earlier milestones:**
- v78: server-authoritative action sync
- v79: QA fixes, server permission guard, Supabase extra/app_state SQL
- v80: on GitHub before the v81 round

**Git state now:**
- `main` is 2 commits ahead of `origin/main` (`2cb12e3`, `443bb19`), not pushed.
- This machine has no GitHub credentials; push with GitHub Desktop (normal push, no force needed).

---

## 11. Known leftovers and notes

- `src/lib/setup-flow.js` → `SETUP_STEPS[0].decide` still says "ชื่อสินค้า วิธีขาย และกลุ่มลูกค้า" (product name, sale method and customer group). This text is shown on the road map and is stale now that กลุ่มลูกค้า is gone.
- `ClassGate.jsx` and `JoinClassModal.jsx` are unused after the class gate removal.
- `shop.approval` and the old `shop.verify` fields (`realName, room, studentNo, payName, payOwner`) may still exist in old data. They are ignored.
- Old Thai docs (`OVERVIEW.md` says cache v72, shop approval required, class needed for lessons) are out of date on those points.
- `app-decoded.js` is an old decoded bundle for reference only. It is not the source.
- `orders.promoCode` and `promotions.code` exist in old data only. Discount codes are not used.

---

## 12. Working conventions

- Edit only `src/` and `setup/`. Run `npm run build` and bump `?v=` after `src/` changes.
- Test on http://localhost:3000 with seed test accounts. Never on real user data, and never with `db:reset` on the owner's data.
- Commit only when asked. Keep commits limited to the files you changed.
- UI text is Thai, minimal, and follows the owner rules in section 2.
