// pages/ClassroomPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v85: หน้า "ห้องเรียน" ของครูแบบ Google Classroom 3 แท็บ (สตรีม · งานของชั้นเรียน · นักเรียน)
// รายชื่อห้องและนักเรียนมาจากฐานข้อมูลโรงเรียน ครูไม่ต้องสร้างห้อง ไม่มีรหัสเชิญ และนำนักเรียนออกเองไม่ได้ (งานของแอดมิน)
import { useEffect, useState } from "react";
import { AttachmentList } from "../components/Attachments.jsx";
import { Avatar } from "../components/Avatar.jsx";
import { Button, EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { articleOf, dueLabel } from "../data/teacher-articles.js";
import { Q } from "../state/context.js";
import { Pt, timeAgo } from "../utils/format.js";

const TABS = [
  ["stream", "สตรีม"],
  ["work", "งานของชั้นเรียน"],
  ["people", "นักเรียน"],
];
// แจ้งเตือนเก่าที่ส่ง section แบบหน้า 4 บล็อกเดิม → แท็บใหม่
const FOCUS_TAB = { students: "people", review: "work", assign: "work", shops: "stream", approve: "stream" };
const GROUPS = [
  ["toGrade", "รอตรวจ"],
  ["missing", "ยังไม่ส่ง"],
  ["graded", "ตรวจแล้ว"],
];

/** งานที่ส่งแล้วของงานหนึ่ง แยก รอตรวจ / ยังไม่ส่ง / ตรวจแล้ว */
function splitWork(data, a, students) {
  const subs = data.submissions.filter((x) => x.assignmentId === a.id && x.turnedIn !== false);
  const subOf = (id) => subs.find((x) => x.userId === id);
  return {
    subs,
    toGrade: students.filter((s) => subOf(s.id) && subOf(s.id).score === undefined).map((s) => ({ s, sub: subOf(s.id) })),
    missing: students.filter((s) => !subOf(s.id)).map((s) => ({ s, sub: null })),
    graded: students.filter((s) => subOf(s.id) && subOf(s.id).score !== undefined).map((s) => ({ s, sub: subOf(s.id) })),
  };
}

export function ClassroomPage() {
  const { data, user, account, setModal, dispatch, toast, openChat, classFocus, setClassFocus } = Q();
  const classes = data.classes.filter((c) => account?.role === "admin" || c.teacherId === user.id);
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [tab, setTab] = useState("stream");
  const [openId, setOpenId] = useState(null); // งานที่เปิดดูรายละเอียด (แท็บงานของชั้นเรียน)
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [tab, openId]);
  useEffect(() => {
    if (!classFocus) return;
    if (classFocus.classId && classes.some((c) => c.id === classFocus.classId)) setClassId(classFocus.classId);
    if (FOCUS_TAB[classFocus.section]) setTab(FOCUS_TAB[classFocus.section]);
    setOpenId(null);
    setClassFocus(null);
  }, [classFocus]);

  const cls = classes.find((c) => c.id === classId) || classes[0];
  if (!cls)
    return (
      <div className="classroom page-enter">
        <div className="page-head">
          <h1>ห้องเรียน</h1>
        </div>
        <EmptyState icon="school" hint="ห้องที่โรงเรียนกำหนดให้คุณเป็นครูประจำ จะขึ้นที่นี่เอง">
          ยังไม่มีห้องเรียน
        </EmptyState>
      </div>
    );

  const students = data.users.filter((u) => u.role === "student" && u.classId === cls.id);
  const assignments = data.assignments.filter((a) => a.classId === cls.id).sort((x, y) => String(y.due || "").localeCompare(String(x.due || "")));
  const posts = data.contents.filter((c) => c.classId === cls.id);
  const announcements = (data.announcements || []).filter((a) => a.classId === cls.id).sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const opened = assignments.find((a) => a.id === openId);

  const pickTab = (key) => {
    setTab(key);
    setOpenId(null);
  };

  return (
    <div className="classroom gc page-enter">
      <div className="page-head gc-head">
        <h1>ห้องเรียน</h1>
        <div className="actions">
          <Button variant="outline small" icon="megaphone" onClick={() => setModal({ type: "announce", classId: cls.id })}>
            ประกาศ
          </Button>
          <Button variant="black small" icon="plus" onClick={() => setModal({ type: "assignForm", classId: cls.id })}>
            เพิ่มงานมอบหมาย
          </Button>
        </div>
      </div>

      <section className="class-bar gc-bar">
        <select
          aria-label="เลือกห้องเรียน"
          className="class-picker"
          value={cls.id}
          onChange={(e) => {
            setClassId(e.target.value);
            setOpenId(null);
          }}
        >
          {classes.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <span className="gc-count tabular">นักเรียน {students.length} คน</span>
      </section>

      <div className="shop-tabs gc-tabs" role="tablist" aria-label="ห้องเรียน">
        {TABS.map(([key, label]) => (
          <button type="button" role="tab" aria-selected={tab === key} className={tab === key ? "selected" : ""} onClick={() => pickTab(key)} key={key}>
            {label}
          </button>
        ))}
      </div>

      {tab === "stream" && <Stream data={data} announcements={announcements} assignments={assignments} students={students} onOpen={(id) => (setTab("work"), setOpenId(id))} />}

      {tab === "work" && !opened && (
        <ClassWork
          data={data}
          cls={cls}
          assignments={assignments}
          posts={posts}
          students={students}
          onOpen={setOpenId}
          setModal={setModal}
          dispatch={dispatch}
          toast={toast}
        />
      )}
      {tab === "work" && opened && <WorkDetail data={data} a={opened} cls={cls} students={students} onBack={() => setOpenId(null)} setModal={setModal} />}

      {tab === "people" && <People data={data} cls={cls} students={students} assignments={assignments} openChat={openChat} />}
    </div>
  );
}

/** แท็บ 1: สตรีม = ประกาศล่าสุด + งานที่ใกล้ครบกำหนด (แบบที่นักเรียนเห็น) */
function Stream({ data, announcements, assignments, students, onOpen }) {
  const now = new Date().toISOString().slice(0, 10);
  const upcoming = assignments
    .filter((a) => !a.due || String(a.due).slice(0, 10) >= now)
    .sort((x, y) => String(x.due || "9").localeCompare(String(y.due || "9")))
    .slice(0, 3);
  return (
    <div className="gc-stream">
      {upcoming.length > 0 && (
        <section className="card gc-upcoming" aria-label="งานที่ใกล้ครบกำหนด">
          <h2 className="section-h">ใกล้ครบกำหนด</h2>
          {upcoming.map((a) => {
            const w = splitWork(data, a, students);
            return (
              <button type="button" className="gc-up-row" onClick={() => onOpen(a.id)} key={a.id}>
                <span className="gc-ico" aria-hidden="true">
                  <Icon name="file" size={18} />
                </span>
                <span className="gc-up-main">
                  <strong className="truncate">{a.title}</strong>
                  <small>{a.due ? `ส่ง ${Pt(a.due)}` : "ไม่มีกำหนดส่ง"}</small>
                </span>
                <small className="gc-up-stat tabular">
                  ส่งแล้ว {w.subs.length}/{students.length}
                </small>
              </button>
            );
          })}
        </section>
      )}

      {announcements.length === 0 && assignments.length === 0 && (
        <EmptyState icon="megaphone" hint="กด ประกาศ หรือ เพิ่มงานมอบหมาย ด้านบน นักเรียนจะเห็นที่หน้าการบ้าน">
          ยังไม่มีโพสต์ในห้องนี้
        </EmptyState>
      )}

      {announcements.map((a) => (
        <article className="card gc-post" key={a.id}>
          <header className="gc-post-h">
            <Avatar name={data.users.find((u) => u.id === a.teacherId)?.name || "ครู"} size="small" />
            <div>
              <strong>{data.users.find((u) => u.id === a.teacherId)?.name || "ครู"}</strong>
              <small>{timeAgo(a.date)}</small>
            </div>
          </header>
          {a.title && <h3>{a.title}</h3>}
          <p className="pre-wrap">{a.text}</p>
        </article>
      ))}
    </div>
  );
}

/** แท็บ 2: งานของชั้นเรียน = งานมอบหมาย (สรุปส่งแล้ว/รอตรวจ) + การบ้านที่โพสต์ */
function ClassWork({ data, cls, assignments, posts, students, onOpen, setModal, dispatch, toast }) {
  return (
    <div className="gc-work">
      <section className="card gc-list" aria-label="งานมอบหมาย">
        <div className="gc-list-h">
          <h2 className="section-h">งานมอบหมาย</h2>
          <Button variant="link small" icon="plus" onClick={() => setModal({ type: "assignForm", classId: cls.id })}>
            เพิ่มงานมอบหมาย
          </Button>
        </div>
        {assignments.length === 0 && <p className="hint">ยังไม่มีงานมอบหมาย</p>}
        {assignments.map((a) => {
          const w = splitWork(data, a, students);
          return (
            <button type="button" className="gc-row" onClick={() => onOpen(a.id)} key={a.id} aria-label={`${a.title} ส่งแล้ว ${w.subs.length} จาก ${students.length} รอตรวจ ${w.toGrade.length}`}>
              <span className="gc-ico" aria-hidden="true">
                <Icon name="file" size={18} />
              </span>
              <span className="gc-row-main">
                <strong className="truncate">{a.title}</strong>
                <small>{a.due ? `ส่ง ${Pt(a.due)}` : "ไม่มีกำหนดส่ง"}</small>
              </span>
              <span className="gc-row-stat tabular">
                ส่งแล้ว {w.subs.length}/{students.length}
                {w.toGrade.length > 0 && <b> · รอตรวจ {w.toGrade.length}</b>}
              </span>
              <Icon name="chevronRight" size={18} />
            </button>
          );
        })}
      </section>

      <section className="card gc-list" aria-label="การบ้านที่โพสต์">
        <div className="gc-list-h">
          <h2 className="section-h">การบ้านที่โพสต์</h2>
          <Button variant="link small" icon="plus" onClick={() => setModal({ type: "contentForm", classId: cls.id })}>
            โพสต์การบ้าน
          </Button>
        </div>
        {posts.length === 0 && <p className="hint">ยังไม่มีการบ้านที่โพสต์</p>}
        {posts.map((c) => (
          <div className="gc-post-row" key={c.id}>
            <div className="gc-row-main">
              <strong className="truncate">{c.title}</strong>
              <small>
                {[
                  c.date && `โพสต์ ${timeAgo(c.date)}`,
                  articleOf(c).homework?.due && `กำหนดส่ง ${dueLabel(articleOf(c).homework.due)}`,
                  articleOf(c).homework && `ส่งแล้ว ${(data.homework || []).filter((h) => h.contentId === c.id).length} คน`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            <div className="gc-post-acts">
              <Button variant="link small" onClick={() => setModal({ type: "content", id: c.id })}>
                ดู
              </Button>
              <Button variant="link small" icon="edit" onClick={() => setModal({ type: "contentForm", id: c.id, classId: cls.id })}>
                แก้ไข
              </Button>
              <Button
                variant="link small"
                icon="trash"
                onClick={() =>
                  setModal({
                    type: "confirm",
                    title: "ลบการบ้านนี้",
                    confirmLabel: "ลบการบ้าน",
                    body: `"${c.title}" จะหายจากหน้าการบ้านของนักเรียนทุกคนในห้อง`,
                    action: () => {
                      dispatch({ type: "CONTENT_DELETE", id: c.id });
                      toast("ลบการบ้านแล้ว");
                    },
                  })
                }
              >
                ลบ
              </Button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

/** รายละเอียดงาน: นักเรียนแยก รอตรวจ | ยังไม่ส่ง | ตรวจแล้ว · ตรวจต่อกันได้ทีละคน */
function WorkDetail({ data, a, cls, students, onBack, setModal }) {
  const w = splitWork(data, a, students);
  const [group, setGroup] = useState(w.toGrade.length ? "toGrade" : w.missing.length ? "missing" : "graded");
  const list = w[group];
  // ลำดับตรวจ: คนที่รอตรวจก่อน แล้วค่อยคนที่ตรวจแล้ว (กด "บันทึกและไปคนถัดไป" ในหน้าตรวจงาน)
  const queue = [...w.toGrade, ...w.graded].map((x) => x.sub.id);
  return (
    <div className="gc-detail">
      <div className="gc-detail-h">
        <Button variant="text" icon="back" onClick={onBack}>
          งานทั้งหมด
        </Button>
        <Button variant="outline small" icon="edit" onClick={() => setModal({ type: "assignForm", id: a.id, classId: cls.id })}>
          แก้ไขงาน
        </Button>
      </div>
      <section className="card gc-detail-card">
        <h2>{a.title}</h2>
        <small>{a.due ? `ส่ง ${Pt(a.due)}` : "ไม่มีกำหนดส่ง"}</small>
        {a.body && <p className="pre-wrap line-clamp-3">{a.body}</p>}
        <AttachmentList items={a.attachments} />
        <div className="gc-sum tabular">
          <div>
            <strong>{w.subs.length}</strong>
            <small>ส่งแล้ว</small>
          </div>
          <div>
            <strong>{w.toGrade.length}</strong>
            <small>รอตรวจ</small>
          </div>
          <div>
            <strong>{students.length}</strong>
            <small>ทั้งห้อง</small>
          </div>
        </div>
      </section>

      <div className="gc-groups" role="tablist" aria-label="กลุ่มนักเรียน">
        {GROUPS.map(([key, label]) => (
          <button type="button" role="tab" aria-selected={group === key} className={"gc-pill" + (group === key ? " on" : "")} onClick={() => setGroup(key)} key={key}>
            {label} <b className="tabular">{w[key].length}</b>
          </button>
        ))}
      </div>

      <section className="card gc-list">
        {list.length === 0 && <p className="hint">ไม่มีนักเรียนในกลุ่มนี้</p>}
        {list.map(({ s, sub }) => (
          <div className="gc-person" key={s.id}>
            <Avatar name={s.name} size="small" />
            <div className="gc-row-main">
              <strong className="truncate">{s.name}</strong>
              <small>
                {sub ? `ส่ง ${Pt(sub.date)}${(sub.files || []).length ? ` · ${sub.files.length} ไฟล์` : ""}` : "ยังไม่ส่งงาน"}
              </small>
            </div>
            {sub && (
              <Button variant={sub.score === undefined ? "black small" : "outline small"} onClick={() => setModal({ type: "grade", id: sub.id, queue })}>
                {sub.score === undefined ? "ตรวจงาน" : `${sub.score} คะแนน`}
              </Button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

/** แท็บ 3: นักเรียน = รายชื่อจากฐานข้อมูล + อยู่ร้านไหน / ยังไม่มีร้าน + ทักแชท */
function People({ data, cls, students, assignments, openChat }) {
  const shopOf = (id) => data.shops.find((s) => s.members.includes(id));
  const noShop = students.filter((s) => !shopOf(s.id)).length;
  const sorted = [...students].sort((x, y) => Number(Boolean(shopOf(x.id))) - Number(Boolean(shopOf(y.id))) || x.name.localeCompare(y.name, "th"));
  if (!students.length) return <EmptyState icon="users">ยังไม่มีนักเรียนในห้องนี้</EmptyState>;
  return (
    <section className="card gc-list" aria-label={`นักเรียน ${cls.name}`}>
      <div className="gc-list-h">
        <h2 className="section-h">
          นักเรียน <span className="tabular">{students.length}</span>
        </h2>
        {noShop > 0 && <StatusChip color="yellow">ยังไม่มีร้าน {noShop} คน</StatusChip>}
      </div>
      {sorted.map((s) => {
        const shop = shopOf(s.id);
        const sent = data.submissions.filter((x) => x.userId === s.id && x.turnedIn !== false && assignments.some((a) => a.id === x.assignmentId)).length;
        return (
          <div className="gc-person" key={s.id}>
            <Avatar name={s.name} size="small" />
            <div className="gc-row-main">
              <strong className="truncate">{s.name}</strong>
              <small className="tabular">
                ส่งงาน {sent}/{assignments.length}
              </small>
            </div>
            <StatusChip color={shop ? "lime" : "yellow"}>{shop ? `อยู่ร้าน: ${shop.name}` : "ยังไม่มีร้าน"}</StatusChip>
            <button type="button" className="gc-chat" onClick={() => openChat({ peerId: s.id })} aria-label={`ทักแชท ${s.name}`}>
              <Icon name="chat" size={18} />
            </button>
          </div>
        );
      })}
    </section>
  );
}
