// pages/AdminPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ShopReports } from "../components/ShopReports.jsx";
import { ShopApprovals } from "../components/ShopApprovals.jsx";
import { useEffect, useState } from "react";
import { Avatar } from "../components/Avatar.jsx";
import { HubBlocks, HubHead } from "../components/HubBlocks.jsx";
import { ShopLogo } from "../components/Avatar.jsx";
import { APPROVAL_LABEL, approvalOf } from "../lib/shop-verify.js";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { teacherApprovalOf } from "../lib/accounts.js";
import { Q } from "../state/context.js";
import { Pt, timeAgo } from "../utils/format.js";

// v73: หน้าแรก = 4 บล็อก (ไม่มีเครื่องมือสาธิต · อนุมัติร้านย้ายไปหน้าครู)
const SECTIONS = { classes: "ห้องเรียน", teachers: "คุณครู", students: "นักเรียน", shops: "ร้านค้า" };

// v74: ปุ่ม Refresh / ป้าย DB เอาออก ใช้ลากลงเพื่อรีเฟรช (ทุกบทบาท) แทน

/** หน้า "จัดการระบบ" ของแอดมิน — เดิมชื่อ n1 */
export function AdminPage() {
  const { data, user, dispatch, setModal, toast, classFocus, setClassFocus } = Q();
  // v55: ครูที่สมัครเองรอแอดมินอนุมัติ ขึ้นบนสุดของแท็บคุณครู
  const waitingTeachers = data.users.filter((u) => u.role === "teacher" && teacherApprovalOf(u) !== "approved");
  const pendingCount = waitingTeachers.filter((u) => teacherApprovalOf(u) === "pending").length;
  const openReports = (data.shopReports || []).filter((r) => r.status === "open").length;
  // v79: ร้านที่รออนุมัติแต่ไม่มีครูประจำห้องตรวจให้ (ไม่มีห้อง / ห้องไม่มีครู) แอดมินอนุมัติแทน
  const orphanShops = data.shops.filter((s) => approvalOf(s) === "pending" && !data.classes.some((c) => c.id === s.classId && c.teacherId && data.users.some((u) => u.id === c.teacherId)));
  const [tab, setTab] = useState(null); // null = หน้า 4 บล็อก
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [tab]);
  // กดแจ้งเตือน "ร้านขออนุมัติ" → เปิดหน้าร้านค้า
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
      </div>

      {!tab && (
        <HubBlocks
          onOpen={setTab}
          items={[
            { key: "classes", label: "ห้องเรียน", value: data.classes.length, art: "flag", tint: "t-vio" },
            { key: "teachers", label: "คุณครู", value: data.users.filter((u) => u.role === "teacher" && teacherApprovalOf(u) === "approved").length, art: "people", tint: "t-sky", badge: pendingCount },
            { key: "students", label: "นักเรียน", value: data.users.filter((u) => u.role === "student").length, art: "team", tint: "t-amb" },
            { key: "shops", label: "ร้านค้า", value: data.shops.length, art: "name", tint: "t-lime", badge: openReports + orphanShops.length },
          ]}
        />
      )}

      {tab && (
        <HubHead
          title={SECTIONS[tab]}
          onBack={() => setTab(null)}
          action={
            // v77: นักเรียนเข้าระบบทางลิงก์ชวนเท่านั้น จึงไม่มีปุ่มเพิ่มนักเรียน (แอดมินยังแก้/ลบได้)
            tab === "shops" || tab === "students"
              ? null
              : {
                  label: tab === "classes" ? "เพิ่มห้องเรียน" : "เพิ่มครู",
                  onClick: () => setModal({ type: tab === "classes" ? "classForm" : "userForm", userRole: "teacher" }),
                }
          }
        />
      )}

      <section className="admin-list">
        {tab === "shops" && <ShopApprovals shops={orphanShops} />}
        {tab === "shops" && <ShopReports shops={data.shops} />}
        {tab === "shops" &&
          (data.shops.length ? (
            data.shops.map((s) => {
              const state = approvalOf(s);
              return (
                <div className="admin-row2" key={s.id}>
                  <div className="admin-row2-main person">
                    <ShopLogo shop={s} size="small" />
                    <div className="truncate">
                      <strong>{s.name}</strong>
                      <small>
                        {data.classes.find((c) => c.id === s.classId)?.name || "ยังไม่มีห้องเรียน"} · {s.members.length} คน
                      </small>
                    </div>
                  </div>
                  <StatusChip color={state === "approved" ? "green" : state === "pending" ? "yellow" : "red"}>{APPROVAL_LABEL[state] || state}</StatusChip>
                </div>
              );
            })
          ) : (
            <EmptyState>ยังไม่มีร้านค้า</EmptyState>
          ))}
        {tab === "classes" &&
          (data.classes.length ? (
            data.classes.map((c) => (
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
                    <Avatar name={u.name} size="small" />
                    <div className="truncate">
                      <strong>{u.name}</strong>
                      <small>สมัครเมื่อ {u.registeredAt ? Pt(u.registeredAt) : "-"}</small>
                    </div>
                    <StatusChip color={state === "pending" ? "yellow" : "red"}>{state === "pending" ? "รออนุมัติ" : "ไม่อนุมัติ"}</StatusChip>
                  </div>
                  <div className="admin-row2-actions">
                    <Button variant="black small" onClick={() => reviewTeacher(u, true)}>
                      อนุมัติ
                    </Button>
                    {state === "pending" && (
                      <Button variant="outline small" onClick={() => reviewTeacher(u, false)}>
                        ไม่อนุมัติ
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
            .map((u) => {
              const homeroom = data.classes.some((c) => c.teacherId === u.id);
              return (
                <div className="admin-row2" key={u.id}>
                  <div className="admin-row2-main person">
                    <Avatar name={u.name} size="small" />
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
