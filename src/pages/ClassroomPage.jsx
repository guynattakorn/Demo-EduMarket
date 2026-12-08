// pages/ClassroomPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { useEffect, useRef, useState } from "react";
import { AttachmentList } from "../components/Attachments.jsx";
import { HubBlocks, HubHead } from "../components/HubBlocks.jsx";
import { TeacherShopsPage } from "./TeacherShopsPage.jsx";
import { approvalOf } from "../lib/shop-verify.js";
import { ShopApprovals } from "../components/ShopApprovals.jsx";
import { Avatar, ShopLogo } from "../components/Avatar.jsx";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { Ea, completedLessons } from "../config/constants.js";
import { articleOf, dueLabel } from "../data/teacher-articles.js";
import { Q } from "../state/context.js";
import { Pt, timeAgo } from "../utils/format.js";

// v73: หน้าแรก = 4 บล็อก กดแล้วค่อยเปิดรายละเอียด · บล็อกมอบหมายงานมี "บทเรียนที่โพสต์" ด้วย
const SECTIONS = { approve: "อนุมัติร้าน", students: "นักเรียน", shops: "ร้านค้า", review: "งานรอตรวจ", assign: "มอบหมายงาน" };
const ASSIGN_TABS = [
  ["assignments", "งาน"],
  ["content", "บทเรียนที่โพสต์"],
];
const LESSON_SHORT = { "profit-cost": "ต้นทุน", "stock-plan": "สต็อก" };

/** หน้า "ห้องเรียน" ของครู — เดิมชื่อ Ih */
export function ClassroomPage() {
  const { data, user, account, setModal, toast, dispatch, classFocus, setClassFocus } = Q();
  // v73: แอดมินที่ดูมุมมองครูเห็นทุกห้อง · ครูเห็นห้องที่ตัวเองเป็นครูประจำ
  const classes = data.classes.filter((c) => account?.role === "admin" || c.teacherId === user.id);
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [section, setSectionRaw] = useState(null); // null = หน้า 4 บล็อก
  const [shopId, setShopId] = useState(null); // v80: ร้านที่เปิดดูอยู่ในบล็อกร้านค้า
  const setSection = (next) => (setShopId(null), setSectionRaw(next));
  const [tab, setTab] = useState("assignments");
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [section]);

  // v73: สร้างห้องใหม่แล้วเลือกห้องนั้นให้ทันที (ไม่ต้องไปหาในรายการ)
  const knownIds = useRef(null);
  const idsKey = classes.map((c) => c.id).join(",");
  useEffect(() => {
    const ids = classes.map((c) => c.id);
    if (knownIds.current) {
      const added = ids.filter((id) => !knownIds.current.includes(id));
      if (added.length) {
        setClassId(added[added.length - 1]);
        setSection(null);
      }
    }
    knownIds.current = ids;
  }, [idsKey]);
  // v74: กดแจ้งเตือน "ขออนุมัติเปิดร้าน" ในแชท -> เปิดห้องของร้านนั้นที่บล็อกอนุมัติร้าน
  useEffect(() => {
    if (!classFocus) return;
    if (classFocus.classId && classes.some((c) => c.id === classFocus.classId)) setClassId(classFocus.classId);
    setSection(classFocus.section || null);
    setClassFocus(null);
  }, [classFocus]);
  const cls = classes.find((c) => c.id === classId) || classes[0];
  const students = data.users.filter((u) => u.role === "student" && u.classId === cls?.id);
  const shops = data.shops.filter((s) => s.classId === cls?.id);
  const assignments = data.assignments.filter((a) => a.classId === cls?.id);
  const classSubs = data.submissions.filter((s) => s.turnedIn !== false && assignments.some((a) => a.id === s.assignmentId));
  const toReview = classSubs.filter((s) => s.score === undefined);
  const reviewed = classSubs.filter((s) => s.score !== undefined);
  const pendingReview = toReview.length;
  const waitingShops = shops.filter((s) => approvalOf(s) === "pending").length;
  // v78: ร้านที่เพิ่งเปิด ยังไม่ได้ส่งข้อมูลยืนยันตัวตน (ยังขายไม่ได้) ให้ครูเห็นว่ามีร้านนี้อยู่
  const unsentShops = shops.filter((s) => approvalOf(s) === "none");
  const shopAlerts = (data.shopReports || []).filter((r) => r.status === "open" && shops.some((s) => s.id === r.shopId)).length;
  const removeStudent = (s) =>
    setModal({
      type: "confirm",
      title: `นำ ${s.name} ออกจากห้องนี้?`,
      body: "ใช้เมื่อนักเรียนเข้าห้องผิด บัญชีและร้านของนักเรียนยังอยู่ นักเรียนใส่รหัสห้องที่ถูกต้องเข้ามาใหม่ได้",
      confirmLabel: "นำออกจากห้อง",
      action: () => {
        dispatch({ type: "CLASS_REMOVE_STUDENT", classId: cls.id, user: s.id, by: user.id });
        toast(`นำ ${s.name} ออกจากห้องแล้ว`);
      },
    });
  const announcements = (data.announcements || []).filter((a) => a.classId === cls?.id).slice(0, 3);
  const posts = data.contents.filter((c) => c.classId === cls?.id);

  const copyInvite = async () => {
    const link = `${location.origin}/?join=${cls.code}`;
    try {
      await navigator.clipboard.writeText(link);
      toast("คัดลอกลิงก์เชิญแล้ว");
    } catch {
      setModal({ type: "invite", link });
    }
  };

  return (
    <div className="classroom page-enter">
      <div className="page-head">
        <h1>ห้องเรียน</h1>
        <div className="actions">
          {cls && (
            <Button variant="black" icon="megaphone" onClick={() => setModal({ type: "announce", classId: cls.id })}>
              ส่งประกาศ
            </Button>
          )}
          <Button variant="outline" icon="plus" onClick={() => setModal({ type: "classForm" })}>
            สร้างห้องเรียน
          </Button>
        </div>
      </div>

      {!cls ? (
        <EmptyState
          icon="school"
          hint="สร้างห้องเรียนแรกเพื่อรับรหัสเชิญนักเรียนและติดตามร้านค้าในชั้นเรียน"
          action={
            <Button variant="black small" icon="plus" onClick={() => setModal({ type: "classForm" })}>
              สร้างห้องเรียน
            </Button>
          }
        >
          ยังไม่มีห้องเรียน
        </EmptyState>
      ) : (
        <>
          <section className="class-bar">
            <select
              aria-label="เลือกห้องเรียน"
              className="class-picker"
              value={cls.id}
              onChange={(e) => {
                setClassId(e.target.value);
                setSection(null);
              }}
            >
              {classes.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="class-bar-actions">
              <span className="invite-code">
                รหัสห้อง <b>{cls.code}</b>
              </span>
              <Button variant="link small" icon="copy" onClick={copyInvite}>
                คัดลอกลิงก์
              </Button>
            </div>
          </section>

          {!section && (
            <HubBlocks
              onOpen={setSection}
              items={[
                { key: "approve", label: "อนุมัติร้าน", value: waitingShops ? `รอ ${waitingShops} ร้าน` : "ไม่มีร้านรอ", art: "flag", tint: "t-red", badge: waitingShops, wide: true },
                { key: "students", label: "นักเรียน", value: `${students.length} คน`, art: "team", tint: "t-amb" },
                { key: "shops", label: "ร้านค้า", value: `${shops.length} ร้าน`, art: "name", tint: "t-lime", badge: shopAlerts },
                { key: "review", label: "งานรอตรวจ", value: `${pendingReview} งาน`, art: "clip", tint: "t-sky", badge: pendingReview },
                { key: "assign", label: "มอบหมายงาน", value: `${assignments.length} งาน`, art: "lens", tint: "t-vio" },
              ]}
            />
          )}

          {!section && announcements.length > 0 && (
            <div className="announce-list">
              {announcements.map((a) => (
                <div className="announce" key={a.id}>
                  <span className="announce-icon" aria-hidden="true">
                    <Icon name="megaphone" size={18} />
                  </span>
                  <div>
                    <strong>{a.title}</strong>
                    <p>{a.text}</p>
                    <small>{timeAgo(a.date)}</small>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section && (
            <HubHead
              title={section === "shops" && shopId ? "ร้านค้า" : SECTIONS[section]}
              onBack={() => (section === "shops" && shopId ? setShopId(null) : setSection(null))}
              action={
                section === "assign"
                    ? tab === "content"
                      ? { label: "โพสต์บทเรียน", onClick: () => setModal({ type: "contentForm", classId: cls.id }) }
                      : { label: "มอบหมายงาน", onClick: () => setModal({ type: "assignForm", classId: cls.id }) }
                    : null
              }
            />
          )}

          {section === "assign" && (
            <div className="shop-tabs hub-subtabs" role="tablist" aria-label="มอบหมายงาน">
              {ASSIGN_TABS.map(([key, label]) => (
                <button role="tab" aria-selected={tab === key} className={tab === key ? "selected" : ""} onClick={() => setTab(key)} key={key}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {section === "shops" && <TeacherShopsPage onlyClassIds={[cls.id]} embedded hideApprovals selectedId={shopId} onSelect={setShopId} />}

          {section === "approve" && (
            <>
              {waitingShops ? <ShopApprovals shops={shops} /> : <EmptyState icon="store">ไม่มีร้านรออนุมัติ</EmptyState>}
              {unsentShops.length > 0 && (
                <section className="sa" aria-label="ร้านที่ยังไม่ส่งข้อมูล">
                  <h2 className="sa-title">
                    ยังไม่ส่งข้อมูลยืนยันตัวตน <span>{unsentShops.length}</span>
                  </h2>
                  <div className="card admin-list">
                    {unsentShops.map((s) => (
                      <div className="admin-row2" key={s.id}>
                        <div className="admin-row2-main person">
                          <ShopLogo shop={s} size="small" />
                          <div className="truncate">
                            <strong>{s.name}</strong>
                            <small>{s.members.map((m) => data.users.find((u) => u.id === m)?.name || "นักเรียน").join(" · ")}</small>
                          </div>
                        </div>
                        <StatusChip color="gray">รอนักเรียนส่งข้อมูล</StatusChip>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {section === "review" && (
            <div className="stack">
              {toReview.length === 0 && <EmptyState>ไม่มีงานรอตรวจ</EmptyState>}
              {[...toReview, ...reviewed].map((x) => {
                const a = assignments.find((y) => y.id === x.assignmentId);
                return (
                  <div className="card submission-row" key={x.id}>
                    <span className="truncate">
                      <strong>{data.users.find((u) => u.id === x.userId)?.name || "นักเรียน"}</strong> · {a?.title}
                      <small>
                        {" "}· ส่ง {Pt(x.date)}
                        {(x.files || []).length > 0 ? ` · ${x.files.length} ไฟล์` : ""}
                      </small>
                    </span>
                    <Button variant={x.score === undefined ? "black small" : "outline small"} onClick={() => setModal({ type: "grade", id: x.id })}>
                      {x.score === undefined ? "ตรวจงาน" : `${x.score}/100 · ดูผล`}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {section === "students" && (
            <section className="card">
              {students.length ? (
                <div className="table-scroll">
                  <table className="rtable">
                    <thead>
                      <tr>
                        <th>นักเรียน / ร้านค้า</th>
                        {Ea.map((m) => (
                          <th key={m.id}>
                            {LESSON_SHORT[m.id] || m.title}
                          </th>
                        ))}
                        <th>ส่งงาน</th>
                        <th aria-label="นำออกจากห้อง" />
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s) => {
                        const shop = shops.find((x) => x.members.includes(s.id));
                        const prog = data.progress[s.id] || [];
                        const sent = data.submissions.filter((x) => x.userId === s.id && x.turnedIn !== false && assignments.some((a) => a.id === x.assignmentId)).length;
                        return (
                          <tr key={s.id}>
                            <td data-label="นักเรียน">
                              <div className="person">
                                <Avatar name={s.name} size="small" />
                                <div>
                                  <strong>{s.name}</strong>
                                  <small>{shop?.name || "ยังไม่มีร้านค้า"}</small>
                                </div>
                              </div>
                            </td>
                            {Ea.map((m) => (
                              <td data-label={LESSON_SHORT[m.id] || m.title} key={m.id}>
                                <span className={"completion " + (prog.includes(m.id) ? "yes" : "")}>{prog.includes(m.id) ? "✓" : "—"}</span>
                              </td>
                            ))}
                            <td data-label="ส่งงาน">{sent} งาน</td>
                            <td data-label="">
                              <Button variant="danger small" onClick={() => removeStudent(s)}>
                                นำออก
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState>ยังไม่มีนักเรียน</EmptyState>
              )}
            </section>
          )}

          {section === "assign" && tab === "assignments" && (
            <div className="stack">
              {assignments.length === 0 && <EmptyState>ยังไม่มีงาน</EmptyState>}
              {assignments.map((a) => {
                const subs = data.submissions.filter((x) => x.assignmentId === a.id && x.turnedIn !== false);
                return (
                  <article className="card assignment-card" key={a.id}>
                    <div className="row-between">
                      <h3>
                        <button type="button" className="linkish" onClick={() => setModal({ type: "assignment", id: a.id })}>
                          {a.title}
                        </button>
                      </h3>
                      <StatusChip color="yellow">ส่ง {a.due ? Pt(a.due) : "-"}</StatusChip>
                    </div>
                    <p className="pre-wrap">{a.body}</p>
                    <AttachmentList items={a.attachments} />
                    <div className="row" style={{ justifyContent: "flex-end" }}>
                      <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "assignForm", id: a.id, classId: cls.id })}>
                        แก้ไข / แนบสื่อ
                      </Button>
                    </div>
                    <div className="submission-list">
                      {subs.map((x) => (
                        <div className="submission-row" key={x.id}>
                          <span>
                            {data.users.find((u) => u.id === x.userId)?.name} <small>· ส่ง {Pt(x.date)}{(x.files || []).length > 0 ? ` · ${x.files.length} ไฟล์` : ""}</small>
                          </span>
                          <Button variant={x.score === undefined ? "black small" : "outline small"} onClick={() => setModal({ type: "grade", id: x.id })}>
                            {x.score === undefined ? "ตรวจงาน" : `${x.score}/100 · ดูผล`}
                          </Button>
                        </div>
                      ))}
                      {!subs.length && <p className="hint">ยังไม่มีงานส่งเข้ามา</p>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {section === "assign" && tab === "content" && (
            <div className="content-list">
              <p className="post-note">
                <Icon name="info" size={16} />
                <span>
                  โพสต์ในแท็บนี้จะขึ้นที่หน้า <b>บทเรียน</b> ของนักเรียนทุกคนในห้อง ในส่วน <b>บทเรียนจากอาจารย์</b> บทเรียนล่าสุดอยู่บนสุด
                </span>
              </p>
              {posts.length === 0 && (
                <EmptyState
                  icon="book"
                  hint="กดโพสต์บทเรียนด้านบน เขียนเรื่องที่อยากให้นักเรียนอ่านเพิ่ม หรือแนบไฟล์ PDF และลิงก์ Canva"
                >
                  ยังไม่มีบทเรียนในห้องนี้
                </EmptyState>
              )}
              {posts.map((c) => (
                <article className="card content-item" key={c.id}>
                  <div className="row-between">
                    <h3>{c.title}</h3>
                    <StatusChip color="violet">{c.category}</StatusChip>
                  </div>
                  {(c.date || articleOf(c).homework) && (
                    <small className="post-date">
                      {[
                        c.date && `โพสต์ · ${timeAgo(c.date)}`,
                        articleOf(c).homework?.due && `กำหนดส่ง ${dueLabel(articleOf(c).homework.due)}`,
                        articleOf(c).homework && `ส่งการบ้านแล้ว ${(data.homework || []).filter((h) => h.contentId === c.id).length} คน`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                  {c.body && <p className="line-clamp-2">{c.body}</p>}
                  <AttachmentList items={c.attachments} />
                  <div className="post-actions">
                    <Button variant="link small" onClick={() => setModal({ type: "content", id: c.id })}>
                      ดูแบบที่นักเรียนเห็น
                    </Button>
                    <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "contentForm", id: c.id, classId: cls.id })}>
                      แก้ไข
                    </Button>
                    <Button
                      variant="outline small"
                      icon="trash"
                      onClick={() =>
                        setModal({
                          type: "confirm",
                          title: "ลบบทเรียนนี้",
                          confirmLabel: "ลบบทเรียน",
                          body: `"${c.title}" จะหายจากหน้าบทเรียนของนักเรียนทุกคนในห้อง`,
                          action: () => {
                            dispatch({ type: "CONTENT_DELETE", id: c.id });
                            toast("ลบบทเรียนแล้ว");
                          },
                        })
                      }
                    >
                      ลบ
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
