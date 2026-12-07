// modals/ProfileModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// โปรไฟล์ที่ใช้อยู่: แตะรูปโปรไฟล์มุมขวาบน → เห็นว่าเข้าระบบเป็นใคร แล้วค่อยออกจากระบบ
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { useState } from "react";
import { Button } from "../components/ui.jsx";
import { cleanPhone, formatPhone, isPhone } from "../lib/phone.js";
import { Q } from "../state/context.js";

const ROLE = { student: "นักเรียน", teacher: "ครู", admin: "แอดมิน" };

export function ProfileModal() {
  const { data, user, role, logout, dispatch, toast } = Q();
  // v63: เบอร์โทร (ใช้กับปุ่มโทรในแชท) แก้ได้ที่นี่
  const [phone, setPhone] = useState(cleanPhone(user?.phone));
  const changed = phone !== cleanPhone(user?.phone);
  const savePhone = (e) => {
    e.preventDefault();
    if (!isPhone(phone)) return;
    dispatch({ type: "USER", item: { id: user.id, phone } });
    toast("บันทึกเบอร์โทรแล้ว");
  };
  const cls = (data.classes || []).find((c) => c.id === user?.classId);
  const shops = (data.shops || []).filter((s) => (s.members || []).includes(user?.id));
  return (
    <div className="prof">
      <div className="prof-head">
        <Avatar name={user?.name} size="large" className="prof-av" />
        <div className="prof-who">
          <strong>{user?.name}</strong>
          <span className="em-pill is-mine">{ROLE[role] || ROLE.student}</span>
        </div>
      </div>
      {(cls || shops.length > 0) && (
        <ul className="prof-list">
          {cls && (
            <li>
              <span>ห้องเรียน</span>
              <b className="truncate">{cls.name}</b>
            </li>
          )}
          {shops.map((s) => (
            <li key={s.id}>
              <span>ร้าน</span>
              <b className="prof-shop">
                <ShopLogo shop={s} size="small" />
                <span className="truncate">{s.name}</span>
              </b>
            </li>
          ))}
        </ul>
      )}
      <form className="prof-phone" onSubmit={savePhone}>
        <label htmlFor="prof-phone">เบอร์โทรศัพท์</label>
        <div>
          <input id="prof-phone" type="tel" inputMode="numeric" autoComplete="tel" value={formatPhone(phone)} onChange={(e) => setPhone(cleanPhone(e.target.value))} placeholder="08x-xxx-xxxx" />
          {changed && (
            <Button variant="black small" disabled={!isPhone(phone)}>
              บันทึก
            </Button>
          )}
        </div>
        <small>{user?.phone ? "คนที่แชทกับคุณกดโทรหาเบอร์นี้ได้" : "ใส่เบอร์ไว้ ให้คนที่แชทกับคุณกดโทรหาได้"}</small>
      </form>
      <Button variant="outline full" icon="logout" onClick={logout}>
        ออกจากระบบ
      </Button>
    </div>
  );
}
