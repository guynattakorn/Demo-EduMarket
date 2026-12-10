// pages/AdminPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ShopReports } from "../components/ShopReports.jsx";
import { sortClasses } from "../lib/classwork.js";
import { ProductReviews } from "../components/ProductReviews.jsx";
import { reviewOf } from "../lib/product-review.js";
import { useEffect, useState } from "react";
import { Avatar } from "../components/Avatar.jsx";
import { HubBlocks, HubHead } from "../components/HubBlocks.jsx";
import { ShopLogo } from "../components/Avatar.jsx";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { teacherApprovalOf } from "../lib/accounts.js";
import { Q } from "../state/context.js";
import { Pt, timeAgo } from "../utils/format.js";
import { formatPhone } from "../lib/phone.js";
import { notificationIcon, openNotification } from "../lib/notifyNav.js";

// v73: หน้าแรก = 4 บล็อก (ไม่มีเครื่องมือสาธิต · อนุมัติร้านย้ายไปหน้าครู)
// v81: เพิ่มบล็อก "ตรวจสินค้า" (สินค้าที่ลงใหม่ต้องผ่านแอดมินก่อนขึ้นตลาดนัด)
const SECTIONS = { posts: "ตรวจสินค้า", classes: "ห้องเรียน", teachers: "คุณครู", students: "นักเรียน", shops: "ร้านค้า", notify: "แจ้งเตือน" };
// v111: แท็บที่มีช่องค้นหา + ตัวกรองห้อง
const SEARCHABLE = new Set(["classes", "teachers", "students", "shops"]);

// v74: ปุ่ม Refresh / ป้าย DB เอาออก ใช้ลากลงเพื่อรีเฟรช (ทุกบทบาท) แทน

/** หน้า "จัดการระบบ" ของแอดมิน — เดิมชื่อ n1 */
export function AdminPage() {
  const ctx = Q();
  const { data, user, dispatch, setModal, toast, classFocus, setClassFocus } = ctx;
  // v55: ครูที่สมัครเองรอแอดมินอนุมัติ ขึ้นบนสุดของแท็บคุณครู
  const waitingTeachers = data.users.filter((u) => u.role === "teacher" && teacherApprovalOf(u) !== "approved");
  const pendingCount = waitingTeachers.filter((u) => teacherApprovalOf(u) === "pending").length;
  const openReports = (data.shopReports || []).filter((r) => r.status === "open").length;
  const waitingPosts = data.products.filter((p) => reviewOf(p) === "pending").length;
  // v146: บล็อกที่เปิดอยู่เก็บใน App (เมนูซ้ายบนเดสก์ท็อปเปิดบล็อกเดียวกันได้) · ไม่มีใน context = ใช้ state ของหน้านี้เอง
  const [localTab, setLocalTab] = useState(null); // null = หน้า 4 บล็อก
  const tab = ctx.setAdminTab ? ctx.adminTab : localTab;
  const setTab = ctx.setAdminTab || setLocalTab;
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    setQuery("");
    setClassFilter("");
  }, [tab]);
  // v111: กระดิ่งแจ้งเตือนของแอดมิน (แอดมินไม่มีแท็บข้อความ)
  const myNotes = (data.notifications || []).filter((n) => n.to === user.id).sort((a, b) => new Date(b.date) - new Date(a.date));
  const unreadNotes = myNotes.filter((n) => !n.read).length;
  const openNote = (n) => {
    setTab(null);
    openNotification(ctx, n);
  };
  // v111: ค้นหาชื่อ + กรองห้อง
  const sortedClasses = sortClasses(data.classes || []);
  const q = query.trim().toLowerCase();
  const hit = (...parts) => !q || parts.filter(Boolean).join(" ").toLowerCase().includes(q);
  const shopClassIds = (s) => [s.classId, ...(s.members || []).map((m) => data.users.find((u) => u.id === m)?.classId)].filter(Boolean);
  const inClass = {
    shops: (s) => !classFilter || shopClassIds(s).includes(classFilter),
    students: (u) => !classFilter || u.classId === classFilter,
    teachers: (u) => !classFilter || data.classes.some((c) => c.id === classFilter && c.teacherId === u.id),
    classes: (c) => !classFilter || c.id === classFilter,
  };
  const shopsShown = data.shops.filter((s) => !s.deleted && inClass.shops(s) && hit(s.name, ...(s.members || []).map((m) => data.users.find((u) => u.id === m)?.name)));
  // กดแจ้งเตือน "สินค้ารอตรวจ" → เปิดบล็อกตรวจสินค้า
  useEffect(() => {
    if (!classFocus) return;
    if (SECTIONS[classFocus.section]) setTab(classFocus.section);
    setClassFocus(null);
  }, [classFocus]);
  const reviewTeacher = (u, approve) => {
    dispatch({ type: "TEACHER_REVIEW", id: u.id, by: user.id, approve });
    toast(approve ? `อนุมัติ ${u.name} แล้ว เข้าใช้แอปได้แล้ว` : `ไม่อนุมัติ ${u.name}`);
  };
  const confirmDelete = (title, body, action) => setModal({ type: "confirm", title, body, action });

  return (
    <div className="admin page-enter">
      <div className="page-head">
        <h1>จัดการระบบ</h1>
        <div className="actions">
          <button
            type="button"
            className={"icon-btn ad-bell" + (tab === "notify" ? " is-on" : "")}
            onClick={() => setTab(tab === "notify" ? null : "notify")}
            aria-label={`แจ้งเตือน${unreadNotes ? ` ยังไม่อ่าน ${unreadNotes}` : ""}`}
            title="แจ้งเตือน"
          >
            <Icon name="bell" size={21} />
            {unreadNotes > 0 && <b className="badge-count">{unreadNotes}</b>}
          </button>
        </div>
      </div>

      {!tab && (
        <HubBlocks
          onOpen={setTab}
          items={[
            { key: "posts", label: "ตรวจสินค้า", value: waitingPosts ? `รอ ${waitingPosts} ชิ้น` : "ไม่มีสินค้ารอ", art: "clip", tint: "t-red", badge: waitingPosts, wide: true },
            { key: "classes", label: "ห้องเรียน", value: data.classes.length, art: "flag", tint: "t-vio" },
            { key: "teachers", label: "คุณครู", value: data.users.filter((u) => u.role === "teacher" && teacherApprovalOf(u) === "approved").length, art: "people", tint: "t-sky", badge: pendingCount },
            { key: "students", label: "นักเรียน", value: data.users.filter((u) => u.role === "student").length, art: "team", tint: "t-amb" },
            { key: "shops", label: "ร้านค้า", value: data.shops.filter((s) => !s.deleted).length, art: "name", tint: "t-lime", badge: openReports },
          ]}
        />
      )}

      {tab && (
        <HubHead
          title={SECTIONS[tab]}
          onBack={() => setTab(null)}
          action={
            // v77: นักเรียนเข้าระบบทางลิงก์ชวนเท่านั้น จึงไม่มีปุ่มเพิ่มนักเรียน (แอดมินยังแก้/ลบได้)
            tab === "shops" || tab === "students" || tab === "posts" || tab === "notify"
              ? null
              : {
                  label: tab === "classes" ? "เพิ่มห้องเรียน" : "เพิ่มครู",
                  onClick: () => setModal({ type: tab === "classes" ? "classForm" : "userForm", userRole: "teacher" }),
                }
          }
        />
      )}

      {SEARCHABLE.has(tab) && (
        <div className="ad-filter">
          <label className="ad-search">
            <Icon name="search" size={16} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาชื่อ" aria-label="ค้นหาชื่อ" />
          </label>
          {sortedClasses.length > 0 && (
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} aria-label="กรองตามห้อง">
              <option value="">ทุกห้อง</option>
              {sortedClasses.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <section className="admin-list">
        {tab === "notify" &&
          (myNotes.length ? (
            <div className="ad-notes">
              {unreadNotes > 0 && (
                <Button variant="text small" icon="check" onClick={() => dispatch({ type: "READ_SYSTEM", user: user.id })}>
                  อ่านทั้งหมดแล้ว
                </Button>
              )}
              {myNotes.map((n) => (
                <button type="button" className={"admin-row2 ad-note" + (n.read ? "" : " is-unread")} onClick={() => openNote(n)} key={n.id}>
                  <span className="ad-note-ic" aria-hidden="true">
                    <Icon name={notificationIcon(n)} size={18} />
                  </span>
                  <span className="admin-row2-main">
                    <strong>{n.title}</strong>
                    {n.text && <small className="line-clamp-2">{n.text}</small>}
                    <small>{timeAgo(n.date)}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState icon="bell">ยังไม่มีแจ้งเตือน</EmptyState>
          ))}
        {tab === "posts" && <ProductReviews />}
        {tab === "shops" && <ShopReports shops={data.shops} />}
        {tab === "shops" &&
          (shopsShown.length ? (
            shopsShown.map((s) => {
              const clsName = sortClasses(data.classes.filter((c) => shopClassIds(s).includes(c.id))).map((c) => c.name)[0];
              return (
                // v111: แตะแถวร้านเพื่อเปิดหน้าร้าน
                <button type="button" className="admin-row2 ad-shop-row" onClick={() => setModal({ type: "store", id: s.id })} key={s.id}>
                  <span className="admin-row2-main person">
                    <ShopLogo shop={s} size="small" />
                    <span className="truncate">
                      <strong>{s.name}</strong>
                      <small>
                        {clsName || "ยังไม่มีห้องเรียน"} · {s.members.length} คน
                      </small>
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </button>
              );
            })
          ) : (
            <EmptyState>{data.shops.length ? "ไม่พบร้านที่ค้นหา" : "ยังไม่มีร้านค้า"}</EmptyState>
          ))}
        {tab === "classes" &&
          (data.classes.length ? (
            sortedClasses.filter((c) => inClass.classes(c) && hit(c.name, c.code, data.users.find((u) => u.id === c.teacherId)?.name)).map((c) => (
              <div className="admin-row2" key={c.id}>
                <div className="admin-row2-main">
                  <strong>{c.name}</strong>
                  <small>
                    รหัส {c.code} · {data.users.find((u) => u.id === c.teacherId)?.name || "ไม่มีครูประจำ"} · {data.users.filter((u) => u.classId === c.id).length} คน
                  </small>
                </div>
                <div className="admin-row2-actions">
                  <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "classForm", id: c.id })}>
                    แก้ไข
                  </Button>
                  <Button
                    variant="danger small"
                    onClick={() =>
                      confirmDelete("ลบห้องเรียนนี้?", "นักเรียนและร้านค้าจะถูกนำออกจากห้องนี้ แต่บัญชีและประวัติการขายยังอยู่", () => {
                        dispatch({ type: "DELETE_CLASS", id: c.id });
                        toast("ลบห้องเรียนแล้ว");
                      })
                    }
                  >
                    ลบ
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <EmptyState>ยังไม่มีห้องเรียน</EmptyState>
          ))}

        {tab === "teachers" && waitingTeachers.length > 0 && (
          <div className="adm-wait">
            <h2 className="section-h">ครูสมัครใหม่ รออนุมัติ</h2>
            {waitingTeachers.map((u) => {
              const state = teacherApprovalOf(u);
              return (
                <div className={"admin-row2 adm-wait-row is-" + state} key={u.id}>
                  <div className="admin-row2-main person">
                    <Avatar name={u.name} id={u.id} size="small" />
                    <div className="truncate">
                      <strong>{u.name}</strong>
                      {/* v111: อีเมล/เบอร์ ใช้ตรวจตัวตนก่อนอนุมัติ */}
                      {(u.email || u.phone) && <small className="truncate">{[u.email, u.phone && formatPhone(u.phone)].filter(Boolean).join(" · ")}</small>}
                      <small>สมัครเมื่อ {u.registeredAt ? Pt(u.registeredAt) : "-"}</small>
                    </div>
                    <StatusChip color={state === "pending" ? "yellow" : "red"}>{state === "pending" ? "รออนุมัติ" : "ไม่อนุมัติ"}</StatusChip>
                  </div>
                  <div className="admin-row2-actions">
                    <Button variant="black small" onClick={() => reviewTeacher(u, true)}>
                      อนุมัติ
                    </Button>
                    {state === "pending" ? (
                      <Button variant="outline small" onClick={() => reviewTeacher(u, false)}>
                        ไม่อนุมัติ
                      </Button>
                    ) : (
                      // v111: ครูที่ไม่อนุมัติ ลบบัญชีทิ้งได้
                      <Button
                        variant="danger small"
                        onClick={() =>
                          confirmDelete("ลบบัญชีนี้?", `ลบบัญชี ${u.name} ที่ไม่อนุมัติ`, () => {
                            dispatch({ type: "DELETE_USER", id: u.id });
                            toast("ลบบัญชีแล้ว");
                          })
                        }
                      >
                        ลบ
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            <h2 className="section-h">ครูทั้งหมด</h2>
          </div>
        )}

        {(tab === "teachers" || tab === "students") &&
          data.users
            .filter((u) => u.role === (tab === "teachers" ? "teacher" : "student") && (u.role !== "teacher" || teacherApprovalOf(u) === "approved"))
            .filter((u) => inClass[tab](u) && hit(u.name, u.email))
            .map((u) => {
              const homeroom = data.classes.some((c) => c.teacherId === u.id);
              return (
                <div className="admin-row2" key={u.id}>
                  <div className="admin-row2-main person">
                    <Avatar name={u.name} id={u.id} size="small" />
                    <div className="truncate">
                      <strong>{u.name}</strong>
                      <small>
                        {/* v79: ไม่โชว์ id ภายในระบบ (เช่น student4) โชว์ห้องแทน */}
                        {u.role === "student"
                          ? data.classes.find((c) => c.id === u.classId)?.name || "ยังไม่มีห้อง"
                          : data.classes.filter((c) => c.teacherId === u.id).map((c) => c.name).join(", ") || "ยังไม่มีห้องประจำ"}
                      </small>
                    </div>
                  </div>
                  <div className="admin-row2-actions">
                    <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "userForm", id: u.id, userRole: u.role })}>
                      แก้ไข
                    </Button>
                    <Button
                      variant="danger small"
                      disabled={homeroom}
                      title={homeroom ? "เปลี่ยนครูประจำห้องก่อนลบบัญชี" : ""}
                      onClick={() =>
                        confirmDelete("ลบบัญชีนี้?", `ลบบัญชี ${u.name} ออกจากรายชื่อและทีมร้านค้า`, () => {
                          dispatch({ type: "DELETE_USER", id: u.id });
                          toast("ลบบัญชีแล้ว");
                        })
                      }
                    >
                      ลบ
                    </Button>
                  </div>
                </div>
              );
            })}

      </section>
    </div>
  );
}
