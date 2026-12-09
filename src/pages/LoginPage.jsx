// pages/LoginPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { cleanPhone, formatPhone, isPhone } from "../lib/phone.js";
import { useState } from "react";
import { Button, Field, Icon } from "../components/ui.jsx";

const ROLES = [
  ["student", "นักเรียน"],
  ["teacher", "ครู"],
  ["admin", "แอดมิน"],
];
// v55: สมัครสมาชิกได้แค่นักเรียนกับครู (แอดมินมีแค่หน้าเข้าสู่ระบบ)
const REGISTER_ROLES = ROLES.filter(([key]) => key !== "admin");

const QUICK_USERS = [
  { u: "mint", email: "mint.student1@example.test", p: "password123", role: "student", id: "student1", name: "มินต์", classId: "c1" },
  { u: "pun", email: "pun.student2@example.test", p: "password123", role: "student", id: "student2", name: "ปัน", classId: "c1" },
  { u: "fah", email: "fah.student3@example.test", p: "password123", role: "student", id: "student3", name: "ฟ้า", classId: "c1" },
  { u: "ton", email: "ton.student4@example.test", p: "password123", role: "student", id: "student4", name: "ต้น", classId: "c2" },
  { u: "ploy", email: "ploy.teacher@example.test", p: "password123", role: "teacher", id: "teacher1", name: "ครูพลอย", classId: "c1" },
  { u: "nont", email: "nont.teacher@example.test", p: "password123", role: "teacher", id: "teacher2", name: "ครูนนท์", classId: "c2" },
  { u: "admin", email: "admin@example.test", p: "admin123", role: "admin", id: "admin1", name: "ผู้ดูแลระบบ", classId: null },
];

/** ไม่มีเซิร์ฟเวอร์ (เช่น เปิดจากเว็บโฮสติ้งแบบไฟล์อย่างเดียว): บัญชีทดลองยังเข้าได้ */
function demoLogin(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const qu = QUICK_USERS.find((q) => q.email === normalizedEmail && q.p === String(password || "").trim());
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

/** หน้า Login / สมัครสมาชิก (เชื่อม /api/auth/login, /api/auth/register) — เดิมชื่อ Vh */
export function LoginPage({ onLogin }) {
  const [role, setRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [waiting, setWaiting] = useState(null); // ครูสมัครแล้ว รอแอดมินอนุมัติ: ชื่อครู

  const registering = isRegister;

  const handleResult = (data, fallbackError) => {
    if (data.success && data.pending) {
      setWaiting(data.user?.name || regName);
      setPassword("");
    } else if (data.success && data.user) onLogin(data.user.role, data.user);
    else setError(data.error || fallbackError);
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError("");
    setLoading(true);
    try {
      const demoAccount = QUICK_USERS.find((user) => user.email === email.trim().toLowerCase());
      const data = registering
        ? await postJson("/api/auth/register", { name: regName, email, phone: cleanPhone(regPhone), password, role })
        : await postJson("/api/auth/login", { email, username: demoAccount?.u || email, password });
      handleResult(data, "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } catch (ex) {
      if (registering) setError("สมัครสมาชิกได้เมื่อเชื่อมต่อเซิร์ฟเวอร์");
      else handleResult(demoLogin(email, password), "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  if (waiting)
    return (
      <div className="auth-page">
        <div className="auth-card auth-wait">
          <span className="auth-wait-icon" aria-hidden="true">
            <Icon name="clock" size={26} />
          </span>
          <h1>รอแอดมินอนุมัติ</h1>
          <p>
            สมัครบัญชีครู <strong>{waiting}</strong> แล้ว
            <br />
            เข้าใช้ได้เมื่อแอดมินอนุมัติ
          </p>
          <Button
            variant="black full"
            onClick={() => {
              setWaiting(null);
              setIsRegister(false);
              setError("");
            }}
          >
            กลับไปหน้าเข้าสู่ระบบ
          </Button>
        </div>
      </div>
    );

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
        <h1>{registering ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</h1>

        <div className="segmented-control auth-roles" role="tablist" aria-label="เลือกบทบาท">
          {(registering ? REGISTER_ROLES : ROLES).map(([key, label]) => (
            <button
              type="button"
              role="tab"
              aria-selected={role === key}
              className={role === key ? "selected" : ""}
              onClick={() => {
                setRole(key);
                setError("");
              }}
              key={key}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="auth-form">
          {registering && (
            <Field label="ชื่อ-นามสกุล">
              <input value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="เช่น มินต์ รัตนวิชัย" required />
            </Field>
          )}
          {registering && (
            <Field label="เบอร์โทรศัพท์">
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={formatPhone(regPhone)}
                onChange={(e) => setRegPhone(cleanPhone(e.target.value))}
                placeholder="08x-xxx-xxxx"
                required
              />
            </Field>
          )}
          <Field label="อีเมล">
            <input
              name="email"
              type="email"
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
                autoComplete={registering ? "new-password" : "current-password"}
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
          {registering && role === "teacher" && <p className="auth-note">บัญชีครูใช้ได้เมื่อแอดมินอนุมัติแล้ว</p>}
          <Button
            variant="black full"
            disabled={
              loading ||
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
              !password ||
              (registering && (!regName.trim() || !isPhone(regPhone) || password.length < 6))
            }
          >
            {loading ? "กำลังดำเนินการ…" : registering ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
          </Button>
        </form>

        <p className="auth-switch">
          {registering ? "มีบัญชีแล้ว?" : "ยังไม่มีบัญชี?"}{" "}
          <button
            type="button"
            className="btn text small"
            onClick={() => {
              if (!registering && role === "admin") setRole("student");
              setIsRegister(!registering);
              setError("");
            }}
          >
            {registering ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
          </button>
        </p>
      </div>
    </div>
  );
}
