// modals/ShopFormModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// เปิดร้านใหม่ / ตั้งค่าร้าน: รูปโลโก้ของร้านเอง (หรือสีตัวอักษรย่อ) + ลิงก์ชวนเพื่อนมาเป็นเจ้าของร้านด้วยกัน
// + ช่องวางลิงก์ชวนจากเพื่อน เพื่อเข้าร่วมร้านที่เพื่อนเปิดไว้แล้ว
import { useEffect, useState } from "react";
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { Button, Field, Icon } from "../components/ui.jsx";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";
import { PayFields } from "./ShopVerifyModal.jsx";
import { Q } from "../state/context.js";
import { St } from "../utils/format.js";
import { uploadImage } from "../utils/upload.js";
import { authHeaders } from "../lib/auth-token.js";

// โทนสีโลโก้ร้าน (คีย์เดิมเก็บไว้เพื่อให้ข้อมูลเก่าใช้ได้ — สีจริงอยู่ที่ .shop-logo.tone-* ใน base.css)

/** รหัสเชิญเป็นตัวเลข 8 หลัก */
const newCode = () => String(Math.floor(10000000 + Math.random() * 90000000));
const inviteLink = (code) => `${location.origin}/?shop=${code}`;
/** รับได้ทั้งรหัส 8 หลัก และลิงก์เต็ม (…?shop=12345678) */
const codeFrom = (text) => {
  const t = String(text || "").trim();
  const m = t.match(/[?&]shop=(\d{8})/);
  return m ? m[1] : t.replace(/\D/g, "");
};

/** รหัสเชิญเป็นเจ้าของร้าน (ตัวเลข 8 หลัก) + รายชื่อเจ้าของร้านตอนนี้ */
export function InviteBox({ shop, fresh }) {
  const { data, user, dispatch, toast, setModal } = Q();
  useEffect(() => {
    if (shop && !shop.inviteCode) dispatch({ type: "SHOP_INVITE_CODE", shopId: shop.id, code: newCode(), by: user.id });
  }, [shop?.id, shop?.inviteCode]);
  const code = /^\d{8}$/.test(shop?.inviteCode || "") ? shop.inviteCode : "";
  const copy = async (text, what) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // เบราว์เซอร์บางตัวไม่ให้ใช้ clipboard API: คัดลอกผ่านช่องข้อความชั่วคราวแทน
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {}
      ta.remove();
    }
    toast(ok ? `คัดลอก${what}แล้ว ส่งให้เพื่อนได้เลย` : `คัดลอกไม่ได้ กดค้างที่${what}แล้วเลือกคัดลอก`);
  };
  const creatorId = shop.ownerId || shop.members[0];
  const owners = shop.members.map((id) => data.users.find((u) => u.id === id)).filter(Boolean);
  return (
    <section className="sf-invite">
      <div className="sf-invite-head">
        <Icon name="users" size={18} />
        <div>
          <strong>{fresh ? "เปิดร้านแล้ว ชวนเพื่อนมาเป็นเจ้าของร้านด้วยกัน" : "รหัสเชิญเป็นเจ้าของร้าน"}</strong>
          <small>ส่งรหัสนี้ให้เพื่อน เพื่อนใส่รหัสในหน้า "เปิดร้านใหม่" ช่อง "มีรหัสเชิญจากเพื่อน?" ก็เข้ามาเป็นเจ้าของร้านด้วยกันได้</small>
        </div>
      </div>
      <div className="sf-code-row">
        <output className="sf-code" aria-label="รหัสเชิญ">{code ? `${code.slice(0, 4)} ${code.slice(4)}` : "…"}</output>
        <Button type="button" variant="black small" icon="copy" onClick={() => copy(code, "รหัสเชิญ")} disabled={!code}>
          คัดลอกรหัส
        </Button>
      </div>
      {code && (
        <button type="button" className="sf-copy-link" onClick={() => copy(inviteLink(code), "ลิงก์ชวน")}>
          หรือคัดลอกเป็นลิงก์ เพื่อนกดลิงก์แล้วเข้าร่วมได้เลย
        </button>
      )}
      {code && !fresh && (
        <button
          type="button"
          className="sf-copy-link sf-reset"
          onClick={() => {
            dispatch({ type: "SHOP_INVITE_RESET", shopId: shop.id, code: newCode(), by: user.id });
            toast("สร้างรหัสเชิญใหม่แล้ว รหัสเก่าใช้ไม่ได้อีก");
          }}
        >
          รีเซ็ตรหัสเชิญ (รหัสเก่าจะใช้ไม่ได้)
        </button>
      )}
      <div className="sf-owners">
        <span>เจ้าของร้านตอนนี้ {owners.length} คน</span>
        <div>
          {owners.map((u) => (
            <span className="sf-owner" key={u.id}>
              <Avatar name={u.name} id={u.id} size="tiny" />
              {u.name}
              {u.id === creatorId && <small>ผู้สร้างร้าน</small>}
              {!fresh && creatorId === user.id && u.id !== user.id && (
                <button
                  type="button"
                  className="sf-owner-out"
                  onClick={() =>
                    setModal({
                      type: "confirm",
                      title: `นำ ${u.name} ออกจากทีม?`,
                      body: "สมาชิกจะไม่สามารถจัดการร้านนี้ได้อีก",
                      confirmLabel: "นำออก",
                      action: () => {
                        dispatch({ type: "SHOP_MEMBER_REMOVE", shopId: shop.id, userId: u.id, by: user.id });
                        toast("นำสมาชิกออกจากทีมแล้ว");
                      },
                    })
                  }
                >
                  นำออก
                </button>
              )}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** ช่องใส่รหัสเชิญ (หรือวางลิงก์ชวน) จากเพื่อน */
function JoinBox({ initial }) {
  const { data, user, dispatch, setModal, toast, setActiveShopId } = Q();
  const [text, setText] = useState(initial ? codeFrom(initial) : "");
  const [warn, setWarn] = useState(false);
  const code = codeFrom(text);
  // v146: รหัสชวนของร้านอื่นไม่ได้อยู่ในข้อมูลในเครื่องแล้ว ถามเซิร์ฟเวอร์ว่ารหัสนี้เป็นของร้านไหน
  const local = code.length === 8 ? data.shops.find((s) => s.inviteCode === code) : null;
  const [remote, setRemote] = useState(null);
  useEffect(() => {
    if (code.length !== 8 || local) return setRemote(null);
    let alive = true;
    setRemote(null);
    fetch(`/api/shop-invite?code=${code}`, { headers: authHeaders(), cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => alive && setRemote(b?.shop ? { ...b.shop, code } : null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [code, Boolean(local)]);
  const target = local || (remote?.code === code ? remote : null);
  const onType = (v) => {
    // วางลิงก์ได้ / พิมพ์ได้แค่ตัวเลข
    const fromLink = /shop=\d{8}/.test(v);
    setWarn(!fromLink && /[^\d\s]/.test(v));
    setText(codeFrom(v).slice(0, 8));
  };
  const already = target?.members.includes(user.id);
  const join = () => {
    if (!target) return toast("ไม่พบร้านจากรหัสนี้ ลองขอรหัสใหม่จากเพื่อน");
    if (!already) dispatch({ type: "SHOP_JOIN", code, user: user.id });
    setActiveShopId(target.id);
    toast(already ? `เราเป็นเจ้าของร้าน ${target.name} อยู่แล้ว` : `เข้าร่วมร้าน ${target.name} แล้ว`);
    setModal(null);
  };
  return (
    <section className={"sf-join" + (initial ? " is-first" : "")}>
      <strong>มีรหัสเชิญจากเพื่อน?</strong>
      <small>ใส่รหัสเชิญ 8 หลักที่เพื่อนส่งมา เพื่อเข้าร่วมเป็นเจ้าของร้านของเพื่อน ไม่ต้องเปิดร้านใหม่</small>
      <div className="sf-link-row">
        <input aria-label="รหัสเชิญ 8 หลัก" inputMode="numeric" autoComplete="off" value={text} onChange={(e) => onType(e.target.value)} placeholder="รหัสเชิญ 8 หลัก" />
        <Button type="button" variant={initial ? "black small" : "outline small"} onClick={join} disabled={code.length !== 8}>
          เข้าร่วมร้าน
        </Button>
      </div>
      {warn && <p className="sf-join-hint bad">รหัสเชิญเป็นตัวเลขเท่านั้น</p>}
      {code.length === 8 && (
        <p className={"sf-join-hint" + (target ? " ok" : " bad")}>
          {target ? (
            <>
              <ShopLogo shop={target} size="mini" /> ร้าน {target.name} · เจ้าของ {target.members.length} คน
            </>
          ) : (
            "ไม่พบร้านจากรหัสนี้"
          )}
        </p>
      )}
    </section>
  );
}

/** ตั้งค่าร้านค้า / เปิดร้านใหม่ — เดิมชื่อ s1 */
export function ShopFormModal({ id, invite, fresh }) {
  const { data, user, dispatch, setModal, toast, setActiveShopId, openNewProduct } = Q();
  const shop = data.shops.find((s) => s.id === id);
  const [form, setForm] = useState({
    name: shop?.name || "",
    tagline: shop?.tagline || "",
    emoji: shop?.emoji || "",
    color: shop?.color || "lime",
    logo: shop?.logo || "",
    // v139: ตั้งค่าร้านครบในหน้าเดียว
    coverImage: shop?.coverImage || "",
    boothLocation: shop?.boothLocation || "",
    openHours: shop?.openHours || "",
    paused: Boolean(shop?.paused),
  });
  const [coverBusy, setCoverBusy] = useState(false);
  const pickCover = async (file) => {
    if (!file) return;
    setCoverBusy(true);
    try {
      const res = await uploadImage(file, { maxSide: 1280, maxBytes: 260 * 1024 });
      if (res?.url) setForm((f) => ({ ...f, coverImage: res.url }));
    } catch (err) {
      toast(err?.message || "อัปโหลดรูปไม่สำเร็จ");
    }
    setCoverBusy(false);
  };
  const isOwner = Boolean(shop && (shop.ownerId || shop.members[0]) === user.id);
  const askDelete = () =>
    setModal({
      type: "confirm",
      title: `ลบร้าน ${shop.name}?`,
      body: "สินค้าและโปรโมชันทั้งหมดของร้านจะถูกลบไปด้วย เพื่อนในทีมจะไม่เห็นร้านนี้อีก ย้อนกลับไม่ได้ (ออเดอร์เก่ายังเก็บไว้เป็นประวัติ)",
      confirmLabel: "ลบร้าน",
      danger: true,
      action: () => {
        dispatch({ type: "DELETE_SHOP", shopId: shop.id, by: user.id });
        setActiveShopId(null);
        toast("ลบร้านแล้ว");
      },
    });
  const [busy, setBusy] = useState(false);
  // v112: เปิดร้านใหม่ ใส่รูปบัญชี/QR + ข้อความใต้รูปได้เลย (ไม่ใส่ก็ได้ ใส่ทีหลังในตั้งค่าร้าน)
  const [payQr, setPayQr] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payBusy, setPayBusy] = useState(false);
  const payOk = true; // รูปบัญชีไม่บังคับตอนเปิดร้าน
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  // v81: ไม่ต้องมีห้องเรียนก็เปิดร้านได้ (เดิม v55 ต้องใส่รหัสห้องก่อน)

  const pickLogo = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadImage(file, { maxSide: 512, maxBytes: 120 * 1024 });
      if (res?.url) setForm((f) => ({ ...f, logo: res.url }));
    } catch (err) {
      toast(err?.message || "อัปโหลดรูปไม่สำเร็จ");
    }
    setBusy(false);
  };

  // เพิ่งเปิดร้านเสร็จ: แสดงลิงก์ชวนก่อน
  if (shop && fresh)
    return (
      <div className="stack">
        <InviteBox shop={shop} fresh />
        {/* v81: ไม่ต้องรอครูอนุมัติร้าน ลงขายได้เลย สินค้าแต่ละชิ้นแอดมินตรวจก่อนขึ้นตลาดนัด */}
        <p className="sv-next">ขั้นต่อไป: ปั้นร้านและลงขายสินค้าชิ้นแรก แอดมินจะตรวจก่อนสินค้าขึ้นตลาดนัด</p>
        <Button
          variant="black full"
          onClick={() => {
            setModal(null);
            freshDraftForNewProduct(user.id);
            openNewProduct();
          }}
        >
          ลงขายสินค้าชิ้นแรก
        </Button>
        <Button variant="text full" onClick={() => setModal(null)}>
          ไว้ทีหลัง
        </Button>
      </div>
    );

  const preview = { name: form.name || "ร้าน", color: form.color, logo: form.logo };

  return (
    <div className="stack">
      {!shop && invite && <JoinBox initial={invite} />}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const newId = id || St("s");
          dispatch({
            type: "SHOP",
            user: user.id,
            item: {
              id: newId,
              name: form.name.trim(),
              emoji: form.emoji,
              color: form.color,
              logo: form.logo,
              tagline: form.tagline.trim(),
              ...(shop ? { coverImage: form.coverImage, boothLocation: form.boothLocation.trim(), openHours: form.openHours.trim(), paused: form.paused } : {}),
              ...(shop ? {} : { members: [user.id], ownerId: user.id, classId: user.classId || null, inviteCode: newCode() }),
            },
          });
          if (!shop) {
            if (payQr) dispatch({ type: "SHOP_VERIFY", shopId: newId, user: user.id, verify: { qrImage: payQr, payNote: payNote.trim() } });
            setActiveShopId(newId);
            toast("สร้างร้านแล้ว");
            setModal({ type: "shopForm", id: newId, fresh: true });
            return;
          }
          toast("บันทึกการตั้งค่าร้านแล้ว");
          setModal(null);
        }}
      >
        {!shop && invite && <p className="sf-or">หรือเปิดร้านของเราเอง</p>}
        <div className="field">
          <span>
            โลโก้ร้าน <small className="sf-opt">(ไม่บังคับ)</small>
          </span>
          <div className="sf-logo">
            <ShopLogo shop={preview} />
            <div className="sf-logo-actions">
              <label className={"btn outline small" + (busy ? " is-busy" : "")}>
                <Icon name="image" size={16} />
                {busy ? "กำลังอัปโหลด" : form.logo ? "เปลี่ยนรูปโลโก้" : "อัปโหลดรูปโลโก้"}
                <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => (pickLogo(e.target.files?.[0]), (e.target.value = ""))} />
              </label>
              {form.logo && (
                <button type="button" className="sf-logo-remove" onClick={() => setForm({ ...form, logo: "" })}>
                  เอารูปออก
                </button>
              )}
            </div>
          </div>
        </div>
        <Field label="ชื่อร้าน">
          <input required value={form.name} onChange={set("name")} maxLength={40} />
        </Field>
        <Field label="คำโปรยร้าน (ไม่บังคับ)">
          <input value={form.tagline} onChange={set("tagline")} maxLength={60} placeholder="เช่น ขนมอบใหม่ทุกเช้า" />
        </Field>
        {shop && (
          <>
            <div className="field">
              <span>
                รูปแบนเนอร์ปกหน้าร้าน <small className="sf-opt">(ไม่บังคับ)</small>
              </span>
              <div className={"sf-cover" + (form.coverImage ? " has-img" : "")}>
                {form.coverImage ? <img src={form.coverImage} alt="" /> : <span>ยังไม่มีรูปปก ใช้รูปสินค้าแทน</span>}
              </div>
              <div className="sf-logo-actions">
                <label className={"btn outline small" + (coverBusy ? " is-busy" : "")}>
                  <Icon name="image" size={16} />
                  {coverBusy ? "กำลังอัปโหลด" : form.coverImage ? "เปลี่ยนรูปปก" : "อัปโหลดรูปปก"}
                  <input type="file" accept="image/*" hidden disabled={coverBusy} onChange={(e) => (pickCover(e.target.files?.[0]), (e.target.value = ""))} />
                </label>
                {form.coverImage && (
                  <button type="button" className="sf-logo-remove" onClick={() => setForm({ ...form, coverImage: "" })}>
                    เอารูปออก
                  </button>
                )}
              </div>
            </div>
            <Field label="จุดนัดรับประจำร้าน">
              <input value={form.boothLocation} onChange={set("boothLocation")} maxLength={60} placeholder="เช่น หน้าโรงอาหาร" />
            </Field>
            <Field label="เวลาเปิด-ปิด">
              <input value={form.openHours} onChange={set("openHours")} maxLength={60} placeholder="เช่น พักเที่ยง 12:00–13:00 น." />
            </Field>
            <label className="sf-switch">
              <span>
                <strong>ปิดรับออเดอร์ชั่วคราว</strong>
                <small>{form.paused ? "ตอนนี้ลูกค้าสั่งไม่ได้ ร้านไม่ขึ้นในตลาดนัด" : "ตอนนี้เปิดรับออเดอร์ตามปกติ"}</small>
              </span>
              <input type="checkbox" role="switch" checked={form.paused} onChange={(e) => setForm({ ...form, paused: e.target.checked })} />
              <i aria-hidden="true" />
            </label>
          </>
        )}
        {/* v81: เปลี่ยนเลขบัญชี / รูป QR พร้อมเพย์ได้จากตั้งค่าร้าน */}
        {shop && shop.members.includes(user.id) && (
          <Button type="button" variant="outline full" icon="coin" onClick={() => setModal({ type: "shopVerify", shopId: shop.id })}>
            {shop.verify?.qrImage ? "บัญชีรับเงิน (รูป + ข้อความ)" : "ใส่บัญชีรับเงิน"}
          </Button>
        )}
        {!shop && (
          <fieldset className="sv-group sf-pay">
            {/* v111: ไม่ใส่ตอนเปิดร้านก็ได้ ใส่ทีหลังในตั้งค่าร้าน · มีปุ่มเอารูป QR ออก */}
            <legend>
              บัญชีรับเงิน <small className="sf-opt">(ไม่บังคับ)</small>
            </legend>
            <PayFields qr={payQr} setQr={setPayQr} note={payNote} setNote={setPayNote} busy={payBusy} setBusy={setPayBusy} />
            {payQr && !payBusy && (
              <button type="button" className="sf-logo-remove sf-qr-remove" onClick={() => setPayQr("")}>
                เอารูปออก
              </button>
            )}
          </fieldset>
        )}
        <Button variant="black full" disabled={!form.name.trim() || busy || coverBusy || payBusy || !payOk}>
          {shop ? "บันทึก" : "เปิดร้าน"}
        </Button>
      </form>
      {shop && <InviteBox shop={shop} />}
      {shop && isOwner && (
        <section className="sf-danger">
          <strong>ลบร้านค้า</strong>
          <small>ลบร้านพร้อมสินค้าและโปรโมชันทั้งหมด เฉพาะผู้สร้างร้านเท่านั้น</small>
          <Button type="button" variant="outline full" icon="trash" className="sf-danger-btn" onClick={askDelete}>
            ลบร้านค้านี้
          </Button>
        </section>
      )}
      {!shop && !invite && <JoinBox />}
    </div>
  );
}
