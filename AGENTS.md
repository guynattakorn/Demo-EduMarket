---
description: Locked Mobile-First UI/UX design tokens, Anti-AI-Slop guardrails, legacy CSS gotchas, and local-only preview rules for EduMarket.
---

> **อ่าน `DESIGN.md` ก่อน** — เป็นกติกาการออกแบบล่าสุดจากเจ้าของโปรเจกต์ (7 ธ.ค. 2026) ถ้าขัดกับไฟล์นี้ ให้ยึด `DESIGN.md` (เช่น ตอนนี้ใช้พื้นทุ่งดอกไม้สีเขียวทุกหน้าแล้ว)

# EduMarket UI/UX & Engineering Guardrails

## Local-First Preview Only
- Preview and test UI changes strictly on local (`http://localhost:3000` via `npm run build` then `node server.js`). Never deploy, push, or launch public tunnels (`share-online.bat`) unless explicitly instructed.
- Source of truth is `src/` (`src/**/*.jsx`, `src/styles/*.css`). Never hand-edit generated `app.js`, `app.css`, or `db/seed-data.js`.

## Locked Design System (90 / 7 / 3)
- **90% Calm Surfaces:** Cool Neutral Mist canvas `#ECEEF2` + pure `#FFFFFF` floating cards (`--shadow`). Never reintroduce the grass background (`body::before`) or muddy cream surfaces.
- **7% Brand Signature:** Refined Original Lime `#C6FA31` with Charcoal ink `#111315` (never white text on lime); WCAG-readable olive-lime `#466300` on white; soft tint `#F3FDE0`. Reserve Lime strictly for the brand mark, active primary nav indicator, and primary CTAs (`ซื้อเลย`, `ยืนยันสั่งซื้อ`).
- **3% Soft Semantic:** Soft Emerald `#0D9488` (`#ECFDF5`) and Soft Coral `#E85D4A` (`#FEF2F0`). Avoid harsh `#dc2626` red or loud `#f97316` orange in repeated lists.
- **Typography:** Single font `Anuphan` (`400 / 600 / 700`) + `font-variant-numeric: tabular-nums` on all prices, ratings, counts, and stats.
- **Shape:** Balanced Modern (`14px` cards, `10–12px` controls, `20px` bottom sheets).

## Anti-AI-Slop & Codebase CSS Gotchas
- No decorative `border-left: 3px` callouts, no box-in-box / pill-in-pill clutter, and no translucent gray fog on bottom sheets/modals (sheets must be opaque `#FFFFFF`).
- **Legacy CSS Override Trap:** `src/styles/legacy.css` defines `.black { background: #242620 !important; color: #fff !important; }`. Keep `.btn.black:not(:disabled)` and `.status-chip.lime` explicitly protected in `src/styles/theme.css` so dark-on-dark contrast bugs never recur.
- **Mobile Sheet & Modal Ergonomics:** Never use `<fieldset>` as a scroll/flex container inside bottom sheets (use `<div role="radiogroup">`). Keep `body:has(dialog[open]) { overflow: hidden; }` active to prevent double scrollbars, ensure touch targets `>= 44px`, and keep primary sticky CTAs at `bottom: 0` (no negative bottom offset that clips on `420×660`).
