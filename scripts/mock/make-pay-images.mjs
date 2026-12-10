// สร้างรูป QR พร้อมเพย์ทดลอง + สลิปตัวอย่าง แยกรายร้าน → assets/mock/qr/<shopId>.svg, assets/mock/slip/<shopId>.svg
// QR สแกนได้จริง แต่ข้างในเป็นข้อความ "EDUMARKET TEST ... NOT A REAL PROMPTPAY ACCOUNT" ไม่ใช่รหัสพร้อมเพย์ แอปธนาคารจึงโอนเงินไม่ได้
// ใช้ CoreImage ของ macOS ผ่าน swift (scripts/mock/qr.swift) — รันใหม่เมื่อเปลี่ยนชื่อร้านใน catalog.mjs
// วิธีรัน: node scripts/mock/make-pay-images.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOPS, STUDENTS } from "./catalog.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const TONE = {
  lime: ["#ecfccb", "#4d7c0f"], lavender: ["#ede9fe", "#6d28d9"], peach: ["#ffedd5", "#c2410c"],
  sky: ["#e0f2fe", "#0369a1"], yellow: ["#fef9c3", "#a16207"], pink: ["#fce7f3", "#be185d"],
};
const FONT = `font-family="Sukhumvit Set, Thonburi, 'Noto Sans Thai', sans-serif"`;
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

const payloads = SHOPS.map((s) => `EDUMARKET TEST ${s.id.toUpperCase()} NOT A REAL PROMPTPAY ACCOUNT`);
const out = execFileSync("swift", [join(here, "qr.swift")], { input: payloads.join("\n") + "\n", encoding: "utf8" });
const mats = out.trim().split(/\n\s*\n/).map((b) => b.trim().split("\n"));
if (mats.length !== SHOPS.length) throw new Error(`QR ${mats.length} != shops ${SHOPS.length}`);

mkdirSync(join(root, "assets/mock/qr"), { recursive: true });
mkdirSync(join(root, "assets/mock/slip"), { recursive: true });

// ชื่อเล่นของนักเรียน (ใช้เป็นชื่อบัญชีบนรูป QR)
const NICK = Object.fromEntries(STUDENTS.map((r) => (Array.isArray(r) ? [r[0], r[2]] : [r.id, r.name])));
// เลขพร้อมเพย์ปิดบังแบบที่แอปธนาคารแสดง (สุ่มคงที่ตามรหัสร้าน ไม่ใช่เบอร์จริง)
const maskedId = (id) => `xxx-xxx-${String((Number(id.replace(/\D/g, "")) * 7919) % 10000).padStart(4, "0")}`;

SHOPS.forEach((s, i) => {
  const [soft, ink] = TONE[s.color] || TONE.lime;
  // v140b: หน้าตาแบบรูป QR ที่บันทึกจากแอปธนาคาร (แถบ Thai QR Payment สีกรม · PromptPay · QR · ชื่อบัญชี · เลขปิดบัง)
  // แอปใส่กรอบสีกรม + ยอดเงินให้อยู่แล้ว รูปนี้จึงไม่มีกรอบ/หัวสีร้านซ้อนอีกชั้น
  const m = mats[i], n = m.length, W = 360, H = 470, box = 236, cell = box / n, x0 = (W - box) / 2, y0 = 118;
  let path = "";
  // รวมช่องดำที่ติดกันในแถวเดียวเป็นสี่เหลี่ยมเดียว ไฟล์จะเล็กลง
  m.forEach((row, y) => { for (const run of row.matchAll(/1+/g)) { const w = (run[0].length * cell).toFixed(2); path += `M${(x0 + run.index * cell).toFixed(2)} ${(y0 + y * cell).toFixed(2)}h${w}v${cell.toFixed(2)}h-${w}z`; } });
  const owner = NICK[s.members[0]] || "";
  const NAVY = "#113566";
  const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#fff"/>
<rect width="${W}" height="64" fill="${NAVY}"/>
<rect x="104" y="18" width="28" height="28" rx="7" fill="#fff"/>
<g fill="none" stroke="${NAVY}" stroke-width="2"><rect x="110" y="24" width="7" height="7" rx="1.5"/><rect x="119" y="24" width="7" height="7" rx="1.5"/><rect x="110" y="33" width="7" height="7" rx="1.5"/></g>
<g fill="${NAVY}"><rect x="112.5" y="26.5" width="2" height="2"/><rect x="121.5" y="26.5" width="2" height="2"/><rect x="112.5" y="35.5" width="2" height="2"/><rect x="119" y="33" width="3" height="3"/><rect x="123" y="37" width="3" height="3"/><rect x="123" y="33" width="3" height="3" opacity=".45"/><rect x="119" y="37" width="3" height="3" opacity=".45"/></g>
<text x="142" y="40" ${FONT} font-size="17" font-weight="700" letter-spacing=".5" fill="#fff">THAI QR</text>
<text x="142" y="56" ${FONT} font-size="10.5" font-weight="600" letter-spacing="2" fill="#c7d4ea">PAYMENT</text>
<text x="${W / 2}" y="98" text-anchor="middle" ${FONT} font-size="17" font-weight="800" fill="${NAVY}">Prompt<tspan fill="#1f8fd6">Pay</tspan></text>
<path d="${path}" fill="#111827"/>
<text x="${W / 2}" y="388" text-anchor="middle" ${FONT} font-size="16" font-weight="700" fill="#111827">${esc(owner)} (ร้าน${esc(s.name.replace(/^ร้าน/, ""))})</text>
<text x="${W / 2}" y="410" text-anchor="middle" ${FONT} font-size="13.5" fill="#4b5563">พร้อมเพย์ ${maskedId(s.id)}</text>
<line x1="40" y1="428" x2="${W - 40}" y2="428" stroke="#eef0f3"/>
<text x="${W / 2}" y="450" text-anchor="middle" ${FONT} font-size="11.5" fill="#9ca3af">บัญชีทดลองในแอป EduMarket สแกนโอนเงินจริงไม่ได้</text>
</svg>`;
  writeFileSync(join(root, `assets/mock/qr/${s.id}.svg`), qr);
  const slip = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" width="300" height="420">
<rect width="300" height="420" rx="22" fill="${soft}"/>
<rect x="14" y="14" width="272" height="392" rx="18" fill="#fff"/>
<circle cx="150" cy="78" r="30" fill="#16a34a"/><path d="M136 78l10 10 19-21" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<text x="150" y="140" text-anchor="middle" ${FONT} font-size="19" font-weight="700" fill="#111827">โอนเงินสำเร็จ</text>
<text x="150" y="162" text-anchor="middle" ${FONT} font-size="12" fill="#6b7280">สลิปตัวอย่างในแอป EduMarket</text>
<line x1="38" y1="186" x2="262" y2="186" stroke="#f1f5f9" stroke-width="2"/>
<text x="38" y="216" ${FONT} font-size="12" fill="#6b7280">ไปยัง</text>
<text x="38" y="238" ${FONT} font-size="15" font-weight="600" fill="#111827">${esc(s.name)}</text>
<text x="38" y="258" ${FONT} font-size="12" fill="${ink}">พร้อมเพย์ · บัญชีทดลอง</text>
<text x="38" y="292" ${FONT} font-size="12" fill="#6b7280">จาก</text>
<text x="38" y="314" ${FONT} font-size="15" font-weight="600" fill="#111827">ผู้ซื้อในแอป</text>
<rect x="38" y="342" width="224" height="40" rx="10" fill="#fef2f2"/>
<text x="150" y="367" text-anchor="middle" ${FONT} font-size="12.5" fill="#b91c1c">ไม่ใช่หลักฐานการโอนเงินจริง</text>
</svg>`;
  writeFileSync(join(root, `assets/mock/slip/${s.id}.svg`), slip);
});
console.log(`made ${SHOPS.length} QR + ${SHOPS.length} slips`);
