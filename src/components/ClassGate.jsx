// components/ClassGate.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v55: นักเรียนที่ยังไม่มีห้องเรียน ซื้อของได้ตามปกติ แต่ร้านของฉัน / บทเรียน ต้องใส่รหัสห้องจากครูก่อน
import { useState } from "react";
import { classCodeOf } from "../lib/accounts.js";
import { Q } from "../state/context.js";
import { Art } from "./Art.jsx";
import { Button } from "./ui.jsx";

/** เอา ?join= ออกจากลิงก์ (รีโหลดแล้วจะได้ไม่ถามซ้ำ) */
export function dropJoinParam() {
  try {
    const params = new URLSearchParams(location.search);
    if (!params.has("join")) return;
    params.delete("join");
    const rest = params.toString();
    history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
  } catch {}
}

/** ช่องใส่รหัสห้อง / ลิงก์เชิญ (ใช้ทั้งหน้ากั้นและหน้าต่างเข้าห้องเรียน) */
export function ClassCodeForm({ onDone, autoFocus = false, replaceNote = false, initialCode = "" }) {
  const { data, user, dispatch, toast } = Q();
  const [code, setCode] = useState(() => initialCode || new URLSearchParams(location.search).get("join") || "");
  const [error, setError] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const cls = data.classes.find((c) => c.code === classCodeOf(code));
    if (!cls) return setError("ไม่พบรหัสห้องนี้ ลองถามครูอีกครั้ง");
    if (cls.id === user.classId) return setError(`คุณอยู่ห้อง ${cls.name} แล้ว`);
    dispatch({ type: "JOIN", user: user.id, code });
    dropJoinParam();
    toast(`เข้าห้อง ${cls.name} แล้ว`);
    onDone?.();
  };
  return (
    <form className="cg-form" onSubmit={submit}>
      <label className="cg-field">
        <span>รหัสห้อง หรือ ลิงก์เชิญ</span>
        <input
          required
          value={code}
          autoFocus={autoFocus}
          autoCapitalize="characters"
          onChange={(e) => (setCode(e.target.value), setError(""))}
          placeholder="เช่น BIZ401"
          aria-invalid={Boolean(error)}
        />
      </label>
      {error && (
        <p className="cg-error" role="alert">
          {error}
        </p>
      )}
      {replaceNote && user.classId && <p className="hint">ห้องเดิมจะถูกแทนที่</p>}
      <Button variant="black full" disabled={!code.trim()}>
        เข้าห้องเรียน
      </Button>
    </form>
  );
}

const WHY = {
  shop: "เปิดร้านและลงขายได้เมื่อเข้าห้องเรียนแล้ว",
  lessons: "บทเรียนจากครูจะขึ้นเมื่อเข้าห้องเรียนแล้ว",
};

/** หน้ากั้นแทนร้านของฉัน / บทเรียน */
export function ClassGate({ kind = "shop" }) {
  const { setTab } = Q();
  return (
    <div className="cg page-enter">
      <div className="cg-card">
        <Art name={kind === "shop" ? "stall" : "flag"} tint={kind === "shop" ? "t-lime" : "t-sky"} size="lg" />
        <h1>ใส่รหัสห้องเรียนจากครู</h1>
        <p className="cg-why">{WHY[kind]}</p>
        <ClassCodeForm />
        <button type="button" className="cg-market" onClick={() => setTab("market")}>
          ซื้อของในตลาดนัดได้ตามปกติ
        </button>
      </div>
    </div>
  );
}
