// pages/LoginPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { cleanPhone, formatPhone, isPhone } from "../lib/phone.js";
import { useState } from "react";
import { Avatar } from "../components/Avatar.jsx";
import { Button, Field, Icon } from "../components/ui.jsx";

const ROLES = [
  ["student", "นักเรียน"],
  ["teacher", "ครู"],
  ["admin", "แอดมิน"],
];
// v55: สมัครสมาชิกได้แค่นักเรียนกับครู (แอดมินมีแค่หน้าเข้าสู่ระบบ)
const REGISTER_ROLES = ROLES.filter(([key]) => key !== "admin");

const QUICK_USERS = [
  { label: "มินต์ · ม.4/1", u: "mint", p: "password123", role: "student", id: "student1", name: "มินต์", classId: "c1" },
  { label: "ปัน · ม.4/1", u: "pun", p: "password123", role: "student", id: "student2", name: "ปัน", classId: "c1" },
  { label: "ฟ้า · ม.4/1", u: "fah", p: "password123", role: "student", id: "student3", name: "ฟ้า", classId: "c1" },
  { label: "ต้น · ม.4/2", u: "ton", p: "password123", role: "student", id: "student4", name: "ต้น", classId: "c2" },
  { label: "ครูพลอย · ม.4/1", u: "ploy", p: "password123", role: "teacher", id: "teacher1", name: "ครูพลอย", classId: "c1" },
  { label: "ครูนนท์ · ม.4/2", u: "nont", p: "password123", role: "teacher", id: "teacher2", name: "ครูนนท์", classId: "c2" },
  { label: "ผู้ดูแลระบบ", u: "admin", p: "admin123", role: "admin", id: "admin1", name: "ผู้ดูแลระบบ", classId: null },
];

/** v79: ป้ายบัญชีทดลองบอกห้องตามข้อมูลจริง (เดิมเขียนตายตัว ย้ายห้องแล้วป้ายยังเป็นห้องเดิม) */
function quickLabel(qu, data) {
  if (!data?.classes || qu.role === "admin") return qu.label;
  const cls =
    qu.role === "teacher"
      ? data.classes.find((c) => c.teacherId === qu.id)
      : data.classes.find((c) => c.id === data.users?.find((u) => u.id === qu.id)?.classId);
  const room = cls ? cls.name.split(" · ").pop() : qu.role === "teacher" ? "ยังไม่มีห้องประจำ" : "ยังไม่มีห้อง";
  return `${qu.name} · ${room}`;
}

/** ไม่มีเซิร์ฟเวอร์ (เช่น เปิดจากเว็บโฮสติ้งแบบไฟล์อย่างเดียว): บัญชีทดลองยังเข้าได้ */
function demoLogin(username, password) {
  const u = String(username || "").trim().toLowerCase();
  const qu = QUICK_USERS.find((q) => (q.u === u || q.id === u) && q.p === String(password || "").trim());
  return qu
    ? { success: true, user: { id: qu.id, name: qu.name, role: qu.role, avatar: "", classId: qu.classId } }
    : { success: false, error: "ตอนนี้ใช้ได้เฉพาะบัญชีทดลองด้านล่าง" };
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
export function LoginPage({ onLogin, data }) {
  const [role, setRole] = useState("student");
  const [username, setUsername] = useState("");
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

  const quickLogin = async (qu) => {
    setUsername(qu.u);
    setPassword(qu.p);
    setRole(qu.role);
    setError("");
    setLoading(true);
    try {
      handleResult(await postJson("/api/auth/login", { username: qu.u, password: qu.p }), "เข้าสู่ระบบไม่สำเร็จ");
    } catch (ex) {
      handleResult(demoLogin(qu.u, qu.p), "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = registering
        ? await postJson("/api/auth/register", { name: regName, phone: cleanPhone(regPhone), username, password, role })
        : await postJson("/api/auth/login", { username, password });
      handleResult(data, "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } catch (ex) {
      if (registering) setError("สมัครสมาชิกได้เมื่อเชื่อมต่อเซิร์ฟเวอร์");
      else handleResult(demoLogin(username, password), "เข้าสู่ระบบไม่สำเร็จ");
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
              <small className="auth-hint">คนที่แชทกับคุณกดโทรหาเบอร์นี้ได้</small>
            </Field>
          )}
          <Field label="ชื่อผู้ใช้">
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="เช่น mint"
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
          {registering && <p className="auth-note">{role === "teacher" ? "บัญชีครูใช้ได้เมื่อแอดมินอนุมัติแล้ว" : "เข้าใช้ได้ทันที เข้าห้องเรียนทีหลังด้วยรหัสจากครู"}</p>}
          <Button variant="black full" disabled={loading || !username.trim() || !password || (registering && (!regName.trim() || !isPhone(regPhone)))}>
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

        {!registering && (
          <div className="auth-quick">
            <span className="auth-quick-title">บัญชีทดลอง ({ROLES.find(([k]) => k === role)?.[1]})</span>
            <div className="auth-quick-list">
              {QUICK_USERS.filter((q) => q.role === role).map((qu) => (
                <button type="button" className="auth-quick-btn" onClick={() => quickLogin(qu)} disabled={loading} key={qu.u}>
                  <Avatar name={qu.name} size="tiny" />
                  {quickLabel(qu, data)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
