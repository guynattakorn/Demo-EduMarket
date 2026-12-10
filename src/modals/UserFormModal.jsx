// modals/UserFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useState } from "react";
import { sortClasses } from "../lib/classwork.js";
import { Button, Field } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { authHeaders } from "../lib/auth-token.js";

/** ฟอร์มเพิ่ม/แก้ไขสมาชิก — เดิมชื่อ Hp */
export function UserFormModal({
  id: t,
  userRole: e = "student",
  classId: a,
  teacherMode: l = false,
}) {
  let { data: n, dispatch: i, setModal: c, toast: u } = Q(),
    o = n.users.find((f) => f.id === t),
    [d, g] = useState(o?.name || ""),
    [h, p] = useState(t || ""),
    [r, v] = useState(o?.classId || a || ""),
    [gender, setGender] = useState(o?.gender || ""),
    [grade, setGrade] = useState(o?.grade || ""),
    [b, z] = useState(n.shops.find((f) => f.members.includes(t))?.id || ""),
    [pw, setPw] = useState(""),
    [busy, setBusy] = useState(false);
  // v73: ครูแก้ชื่อหรือเพศของนักเรียนไม่ได้ (แอดมินทำได้คนเดียว)
  const locked = l && !!t;
  return (
    <form
      onSubmit={async (f) => {
        if ((f.preventDefault(), !t && n.users.some((x) => x.id === h.trim()))) {
          u("ชื่อผู้ใช้นี้มีอยู่แล้ว");
          return;
        }
        let m = t || h.trim();
        // v73: สร้าง/อัปเดตบัญชีเข้าสู่ระบบที่เซิร์ฟเวอร์ก่อน (เดิมเพิ่มแค่ในรายชื่อ เข้าสู่ระบบไม่ได้)
        setBusy(true);
        try {
          const res = await fetch("/api/auth/account", {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ id: m, username: m, password: pw, name: locked ? o.name : d.trim(), role: o?.role || e, classId: r || null }),
          });
          const out = await res.json().catch(() => ({}));
          if (!res.ok || !out.success) {
            setBusy(false);
            u(out.error || "บันทึกบัญชีไม่สำเร็จ");
            return;
          }
        } catch {
          setBusy(false);
          u("ต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง");
          return;
        }
        setBusy(false);
        if (
          (i({
            type: "USER",
            item: {
              id: m,
              name: locked ? o.name : d.trim(),
              role: o?.role || e,
              avatar: o?.avatar || "",
              classId: r || null,
              gender: locked ? o.gender || null : gender || null,
              grade: (o?.role || e) === "student" ? grade || null : null,
            },
          }),
          // v111: ย้ายห้องนักเรียนที่มีร้านคนเดียว → ย้ายห้องของร้านตามไปด้วย
          (o?.role || e) === "student" &&
            (o?.classId || null) !== (r || null) &&
            n.shops
              .filter((y) => y.members.length === 1 && y.members[0] === m && y.classId !== (r || null))
              .forEach((y) => i({ type: "SHOP", item: { id: y.id, classId: r || null } })),
          l)
        ) {
          n.shops
            .filter((y) => y.members.includes(m) && y.id !== b)
            .forEach((y) =>
              i({
                type: "SHOP",
                item: {
                  ...y,
                  members: y.members.filter((E) => E !== m),
                },
              }),
            );
          let x = n.shops.find((y) => y.id === b);
          x &&
            !x.members.includes(m) &&
            i({
              type: "SHOP",
              item: {
                ...x,
                members: [...x.members, m],
              },
            });
        }
        (u("บันทึกสมาชิกแล้ว"), c(null));
      }}
    >
      <Field label="ชื่อที่แสดง">
        <input required={true} value={d} onChange={(f) => g(f.target.value)} maxLength={50} disabled={locked} />
      </Field>
      {/* v111: แก้บัญชีเดิม = โชว์อีเมล ไม่โชว์ id ภายในระบบ */}
      {t ? (
        <Field label="อีเมล">
          <input value={o?.email || "-"} disabled readOnly />
        </Field>
      ) : (
        <Field label="ชื่อผู้ใช้">
          <input
            required={true}
            pattern="[a-zA-Z0-9_]{3,30}"
            title="ภาษาอังกฤษ ตัวเลข หรือขีดล่าง 3–30 ตัว"
            value={h}
            onChange={(f) => p(f.target.value)}
            placeholder="เช่น student5"
          />
        </Field>
      )}
      {!locked && (
        <Field label={t ? "รหัสผ่านใหม่ (เว้นว่าง = ใช้รหัสเดิม)" : "รหัสผ่าน"}>
          <input type="text" required={!t} minLength={6} maxLength={40} value={pw} onChange={(f) => setPw(f.target.value)} autoComplete="new-password" />
        </Field>
      )}
      {locked && <p className="hint">ชื่อและเพศแก้ได้เฉพาะแอดมิน</p>}
      <div className="two-col">
        <Field label="เพศ">
          <select value={gender} onChange={(f) => setGender(f.target.value)} disabled={locked}>
            <option value="">ไม่ระบุ</option>
            <option value="M">ชาย</option>
            <option value="F">หญิง</option>
            <option value="O">อื่นๆ</option>
          </select>
        </Field>
        {(o?.role || e) === "student" && (
          <Field label="ระดับชั้น">
            <select value={grade} onChange={(f) => setGrade(f.target.value)}>
              <option value="">ไม่ระบุ</option>
              {["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6"].map((gOpt) => (
                <option value={gOpt} key={gOpt}>
                  {gOpt}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {e === "student" && !l && (
        <Field label="ห้องเรียน">
          <select value={r} onChange={(f) => v(f.target.value)}>
            <option value="">ยังไม่เข้าห้องเรียน</option>
            {sortClasses(n.classes).map((f) => (
              <option value={f.id} key={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {l && (
        <Field label="ทีมร้านค้า">
          <select value={b} onChange={(f) => z(f.target.value)}>
            <option value="">ยังไม่อยู่ในทีม</option>
            {n.shops
              .filter((f) => f.classId === a)
              .map((f) => (
                <option value={f.id} key={f.id}>
                  {f.name}
                </option>
              ))}
          </select>
        </Field>
      )}
      <Button disabled={busy || !d.trim() || !h.trim()}>{busy ? "กำลังบันทึก…" : "บันทึกสมาชิก"}</Button>
    </form>
  );
}
