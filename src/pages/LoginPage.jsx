// pages/LoginPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useState } from "react";
import { Button, Field, Icon } from "../components/ui.jsx";
import { setToken } from "../lib/auth-token.js";

const QUICK_USERS = [
  { u: "mint", email: "mint.student1@example.test", p: "password123", role: "student", id: "student1", name: "มินต์", classId: "c1" },
  { u: "pun", email: "pun.student2@example.test", p: "password123", role: "student", id: "student2", name: "ปัน", classId: "c1" },
  { u: "fah", email: "fah.student3@example.test", p: "password123", role: "student", id: "student3", name: "ฟ้า", classId: "c1" },
  { u: "ton", email: "ton.student4@example.test", p: "password123", role: "student", id: "student4", name: "ต้น", classId: "c2" },
  { u: "ploy", email: "ploy.teacher@example.test", p: "password123", role: "teacher", id: "teacher1", name: "ครูพลอย", classId: "c1" },
  { u: "nont", email: "nont.teacher@example.test", p: "password123", role: "teacher", id: "teacher2", name: "ครูนนท์", classId: "c2" },
  { u: "admin", email: "admin@example.test", p: "admin123", role: "admin", id: "admin1", name: "ผู้ดูแลระบบ", classId: null },
];

// v112: รหัสลัดเดโม/ทดสอบ — 1/1 = มินต์, 2/2 = ครูพลอย, 3/3 = นิว (พิมพ์ในช่องอีเมลหรือรหัสผ่านก็ได้)
const SHORTCUTS = { 1: "student1", 2: "teacher1", 3: "student10" };
// v146: รหัสลัดและบัญชีทดลองแบบไม่มีเซิร์ฟเวอร์ ใช้ได้เฉพาะเครื่องที่พัฒนา (localhost) · เว็บจริงปิด
const IS_LOCAL = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/.test(location.hostname);
export const shortcutId = (email, password) => {
  if (!IS_LOCAL) return null;
  const code = String(email || "").trim();
  return code && code === String(password || "").trim() ? SHORTCUTS[code] || null : null;
};

/** ไม่มีเซิร์ฟเวอร์ (เช่น เปิดจากเว็บโฮสติ้งแบบไฟล์อย่างเดียว): บัญชีทดลองยังเข้าได้ */
function demoLogin(email, password) {
  if (!IS_LOCAL) return { success: false, error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง" };
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const shortId = shortcutId(email, password);
  const qu = shortId ? QUICK_USERS.find((q) => q.id === shortId) : QUICK_USERS.find((q) => q.email === normalizedEmail && q.p === String(password || "").trim());
  return qu
    ? { success: true, user: { id: qu.id, name: qu.name, role: qu.role, avatar: "", classId: qu.classId, email: qu.email } }
    : { success: false, error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // เซิร์ฟเวอร์ตอบ 401/400 พร้อมข้อความ (เช่น รหัสผิด, ครูรออนุมัติ) = ใช้ข้อความนั้น · ไม่ใช่ JSON = ไม่มีเซิร์ฟเวอร์
  if (!(res.headers.get("content-type") || "").includes("json")) throw new Error("no-server");
  return res.json();
}

/** หน้าเข้าสู่ระบบ (เชื่อม /api/auth/login)
 *  v92: ไม่มีสมัครสมาชิกแล้ว บัญชีนักเรียน/ครูมาจากฐานข้อมูลโรงเรียน ระบบรู้บทบาทจากบัญชี */
export function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleResult = (data, fallbackError) => {
    if (data.success && data.user) {
      setToken(data.token || ""); // v146: token ที่เซิร์ฟเวอร์เซ็นให้ ใช้ยืนยันตัวทุกครั้งที่กด
      onLogin(data.user.role, data.user);
    }
    else setError(data.error || fallbackError);
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError("");
    setLoading(true);
    try {
      const demoAccount = QUICK_USERS.find((user) => user.email === email.trim().toLowerCase());
      const data = await postJson("/api/auth/login", { email, username: demoAccount?.u || email, password });
      handleResult(data, "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } catch (ex) {
      handleResult(demoLogin(email, password), "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">
            e<span>m</span>
          </span>
          <span className="brand-name">
            edu<span className="brand-thin">market</span>
          </span>
        </div>
        <h1>เข้าสู่ระบบ</h1>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="auth-form" noValidate>
          <Field label="อีเมล">
            <input
              name="email"
              type="text"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </Field>
          <Field label="รหัสผ่าน">
            <div className="auth-pass-wrap">
              <input
                name="password"
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="auth-pass-toggle"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
              >
                <Icon name={showPass ? "eyeOff" : "eye"} size={18} />
              </button>
            </div>
          </Field>
          <Button variant="black full" disabled={loading || (!shortcutId(email, password) && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password))}>
            {loading ? "กำลังดำเนินการ…" : "เข้าสู่ระบบ"}
          </Button>
        </form>
      </div>
    </div>
  );
}
