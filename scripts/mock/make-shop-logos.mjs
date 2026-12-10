// รูปโปรไฟล์ทดลอง (ภาพวาด ไม่ใช่รูปถ่ายคนจริง) · หน้าตาสุ่มคงที่ตามรหัสบัญชี (รันซ้ำได้ภาพเดิม)
//   assets/mock/avatar/<userId>.svg  รูปโปรไฟล์ของแต่ละคน (นักเรียนใส่ชุดนักเรียน ครูใส่เสื้อสี)
//   assets/mock/logo/<shopId>.svg    รูปร้าน = หน้าเจ้าของร้านคนเดียวกัน + ผ้ากันเปื้อนสีประจำร้าน
//   supabase/mock-shop-logos.sql     ใส่รูปให้บัญชี/ร้านทดลองที่ยังไม่มีรูป (ให้เจ้าของรันเองใน SQL Editor)
// วิธีรัน: node scripts/mock/make-shop-logos.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOPS, STUDENTS, TEACHERS } from "./catalog.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

// สีพื้น / สีผ้ากันเปื้อน ตามโทนร้าน
const TONE = {
  lime: ["#e3f5c4", "#cbe99a", "#5f8f1d"], lavender: ["#ece6fb", "#d8cdf6", "#6d4fc2"], peach: ["#fde6d2", "#f8cfae", "#c65a24"],
  sky: ["#dcf0fb", "#bfe2f6", "#2477a8"], yellow: ["#fbf1c4", "#f3e08e", "#b07d12"], pink: ["#fbe1ee", "#f5c3dc", "#b83a78"],
};
const SKIN = [["#f6d3b8", "#e8b896"], ["#eec39e", "#dca883"], ["#dfae86", "#c8946b"], ["#c99470", "#b07c58"]];
const HAIR = ["#1d1714", "#2a1f1a", "#3b2a20", "#24201f"];

function rng(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const row = (r, role) => (Array.isArray(r) ? [r[0], { name: r[2], gender: r[3], role }] : [r.id, { name: r.name, gender: r.gender, role }]);
const person = Object.fromEntries([...STUDENTS.map((r) => row(r, "student")), ...TEACHERS.map((r) => row(r, "teacher")), ["admin1", { name: "ผู้ดูแลระบบ", gender: "M", role: "admin" }]]);
const TONES = Object.keys(TONE);

/** id = บัญชีเจ้าของหน้า · tone = สีพื้น · apron = ใส่ผ้ากันเปื้อนสีร้านไหม */
function portrait(id, tone, apronOn) {
  const owner = person[id] || { gender: "F", role: "student" };
  const r = rng(id);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const [bg, bg2, apron] = TONE[tone] || TONE.lime;
  const adult = owner.role !== "student";
  const [skin, skinShade] = pick(SKIN);
  const hair = pick(HAIR);
  const girl = owner.gender !== "M";
  const style = Math.floor(r() * 3);
  const glasses = r() < 0.25;
  const smile = Math.floor(r() * 3);

  // ผมด้านหลัง (อยู่หลังหัว)
  const back = girl
    ? [
        `<path d="M58 92 C54 140 62 168 70 176 L130 176 C138 168 146 140 142 92 Z" fill="${hair}"/>`, // ผมยาว
        `<path d="M60 96 C58 122 62 134 68 140 L132 140 C138 134 142 122 140 96 Z" fill="${hair}"/>`, // บ็อบ
        `<circle cx="100" cy="52" r="15" fill="${hair}"/><path d="M62 96 C60 112 64 120 70 124 L130 124 C136 120 140 112 138 96 Z" fill="${hair}"/>`, // มัดจุก
      ][style]
    : "";
  // ผมด้านหน้า
  const front = girl
    ? [
        `<path d="M62 98 C60 62 82 50 102 50 C124 50 142 64 138 100 C128 82 112 76 98 72 C88 80 74 88 62 98 Z" fill="${hair}"/>`,
        `<path d="M62 100 C58 64 80 50 100 50 C122 50 144 64 138 100 L136 92 C130 80 122 78 100 78 C80 78 70 82 64 92 Z" fill="${hair}"/><path d="M64 92 C72 84 90 80 100 80 C112 80 128 84 136 92 L136 84 C124 76 112 74 100 74 C88 74 76 76 64 84 Z" fill="${hair}"/>`,
        `<path d="M62 98 C60 64 80 52 100 52 C120 52 140 64 138 98 C132 84 120 74 100 74 C82 74 70 82 62 98 Z" fill="${hair}"/>`,
      ][style]
    : [
        `<path d="M62 92 C60 60 82 50 102 50 C124 50 140 62 138 92 C134 80 124 72 110 70 C100 76 80 78 62 92 Z" fill="${hair}"/>`,
        `<path d="M63 90 C62 62 80 52 100 52 C120 52 138 62 137 90 C130 76 118 70 100 70 C84 70 70 76 63 90 Z" fill="${hair}"/><path d="M84 54 L92 46 L98 54 L106 45 L112 55 L120 48 L122 58 Z" fill="${hair}"/>`,
        `<path d="M64 88 C64 64 80 54 100 54 C120 54 136 64 136 88 C126 76 114 72 100 72 C86 72 74 76 64 88 Z" fill="${hair}" opacity=".92"/>`,
      ][style];

  const eyeY = 104;
  const eyes = `<circle cx="86" cy="${eyeY}" r="4.2" fill="#2a211d"/><circle cx="114" cy="${eyeY}" r="4.2" fill="#2a211d"/><circle cx="87.4" cy="${eyeY - 1.4}" r="1.3" fill="#fff"/><circle cx="115.4" cy="${eyeY - 1.4}" r="1.3" fill="#fff"/>`;
  const brows = `<path d="M79 95 Q86 91 92 94" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M108 94 Q114 91 121 95" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const mouth = [
    `<path d="M91 119 Q100 127 109 119" stroke="#8a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    `<path d="M90 118 Q100 130 110 118 Z" fill="#8a3b2e"/><path d="M93 119 Q100 123 107 119" fill="#fff" opacity=".9"/>`,
    `<path d="M93 120 Q100 124 107 120" stroke="#8a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  ][smile];
  const specs = glasses
    ? `<g fill="none" stroke="#3a3330" stroke-width="2.4"><circle cx="86" cy="${eyeY}" r="9"/><circle cx="114" cy="${eyeY}" r="9"/><path d="M95 ${eyeY} H105"/></g>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
<rect width="200" height="200" fill="${bg}"/>
<circle cx="100" cy="96" r="74" fill="${bg2}"/>
${back}
<path d="M40 200 C42 166 66 148 100 148 C134 148 158 166 160 200 Z" fill="${adult ? apron : "#fdfdfb"}"/>
<path d="M76 152 L100 176 L124 152 L114 148 L100 160 L86 148 Z" fill="${adult ? "#ffffff" : "#eef0ec"}"/>
${apronOn ? `<path d="M70 200 L74 170 C82 176 90 178 100 178 C110 178 118 176 126 170 L130 200 Z" fill="${apron}"/><path d="M82 170 L78 152 M118 170 L122 152" stroke="${apron}" stroke-width="5" stroke-linecap="round"/>` : ""}
${!adult && !apronOn ? `<path d="M96 176 L100 200 L104 176 Z" fill="${apron}"/><path d="M93 170 L107 170 L104 178 L96 178 Z" fill="${apron}"/>` : ""}
<rect x="89" y="128" width="22" height="24" rx="10" fill="${skinShade}"/>
<ellipse cx="63" cy="106" rx="7" ry="9" fill="${skinShade}"/><ellipse cx="137" cy="106" rx="7" ry="9" fill="${skinShade}"/>
<ellipse cx="100" cy="100" rx="37" ry="41" fill="${skin}"/>
${front}
${brows}${eyes}${specs}
<ellipse cx="78" cy="116" rx="6" ry="3.6" fill="#f08f86" opacity=".35"/><ellipse cx="122" cy="116" rx="6" ry="3.6" fill="#f08f86" opacity=".35"/>
<path d="M98 108 Q100 113 102 108" stroke="${skinShade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
${mouth}
</svg>
`;
}

mkdirSync(join(root, "assets/mock/logo"), { recursive: true });
mkdirSync(join(root, "assets/mock/avatar"), { recursive: true });
const sql = [
  "-- รูปโปรไฟล์ทดลอง (ภาพวาด) สร้างโดย scripts/mock/make-shop-logos.mjs",
  "-- ใส่ให้เฉพาะบัญชี/ร้านทดลองที่ยังไม่มีรูป · บัญชีหรือร้านที่อัปโหลดรูปเองแล้วไม่ถูกเปลี่ยน · รันใน Supabase SQL Editor",
  "begin;",
];
for (const [id] of Object.entries(person)) {
  const tone = TONES[Math.floor(rng(id + ":tone")() * TONES.length)];
  writeFileSync(join(root, "assets/mock/avatar", `${id}.svg`), portrait(id, tone, false));
  sql.push(`update public.users set avatar = '/assets/mock/avatar/${id}.svg' where id = '${id}' and coalesce(avatar, '') !~ '^(/|https?:)';`);
}
for (const shop of SHOPS) {
  writeFileSync(join(root, "assets/mock/logo", `${shop.id}.svg`), portrait(shop.members[0], shop.color, true));
  sql.push(`update public.shops set logo = '/assets/mock/logo/${shop.id}.svg' where id = '${shop.id}' and coalesce(logo, '') = '';`);
}
sql.push("commit;", "", "select id, name, avatar from public.users order by id;", "select id, name, logo from public.shops order by id;", "");
writeFileSync(join(root, "supabase/mock-shop-logos.sql"), sql.join("\n"));
// v148: รายชื่อที่มีรูปทดลอง ให้เซิร์ฟเวอร์ใส่รูปเริ่มต้นเองตอนส่งข้อมูล (ไม่ต้องรัน SQL ก่อนก็เห็นรูป)
writeFileSync(
  join(root, "db/mock-pictures.js"),
  `// สร้างโดย scripts/mock/make-shop-logos.mjs (อย่าแก้เอง) · บัญชี/ร้านทดลองที่มีรูปใน assets/mock/\nmodule.exports = ${JSON.stringify({ users: Object.keys(person), shops: SHOPS.map((x) => x.id) })};\n`,
);
console.log(`${Object.keys(person).length} avatars, ${SHOPS.length} shop logos -> assets/mock/, supabase/mock-shop-logos.sql`);
