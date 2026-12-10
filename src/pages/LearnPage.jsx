// pages/LearnPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v111: แท็บ "ห้องเรียน" ของนักเรียน แบบ Google Classroom เหมือนฝั่งครู
//   หัวห้อง: ชื่อห้อง + ครูประจำห้อง + ปุ่มทักแชทครู
//   3 แท็บ: สตรีม (ทุกโพสต์ของครู ใหม่ → เก่า) · งานของชั้นเรียน (ที่ต้องส่ง / ส่งแล้ว / สื่อการสอน) · เพื่อนร่วมห้อง
//   งานกรองด้วย classId + id เท่านั้น (ไม่ตัดซ้ำด้วยชื่อ) · ยังไม่มีห้อง = EmptyState ไม่ดึงงานทุกห้องมาปน
import { useEffect, useState } from "react";
import { Avatar } from "../components/Avatar.jsx";
import { AnnounceMedia } from "../modals/AnnounceModal.jsx";
import { EmptyState, Icon, StatusChip } from "../components/ui.jsx";
import { articleOf, dueLabel } from "../data/teacher-articles.js";
import { isPastDue, isTurnedIn, isGraded, workOf, workStatus } from "../lib/classwork.js";
import { ClassHero } from "../components/ClassHero.jsx";
import { Q } from "../state/context.js";
import { timeAgo } from "../utils/format.js";

const TABS = [
  ["stream", "ภาพรวม"],
  ["work", "งานของชั้นเรียน"],
];

// กำหนดส่งอาจเป็น ISO เต็ม ตัดเหลือวันที่ก่อนแสดง
const dueText = (due) => dueLabel(due);
const byDateDesc = (x, y) => String(y.date || "").localeCompare(String(x.date || ""));
const byDueAsc = (x, y) => String(x.due || "9").localeCompare(String(y.due || "9"));

export function LearnPage() {
  const { data, user } = Q();
  const cls = data.classes.find((c) => c.id === user.classId);
  const [tab, setTab] = useState("stream");
  // v139: เพื่อนร่วมห้องย้ายจากแท็บมาเป็นปุ่มรูปคนบนแบนเนอร์ (เปิดเป็นแผ่นรายชื่อ)
  const [people, setPeople] = useState(false);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [tab]);

  if (!cls)
    return (
      <div className="learn cr-student page-enter">
        <h1 className="lp-title">ห้องเรียน</h1>
        <EmptyState icon="school">ยังไม่มีห้องเรียน</EmptyState>
      </div>
    );

  const teacher = data.users.find((u) => u.id === cls.teacherId);
  const classmates = data.users.filter((u) => u.role === "student" && u.classId === cls.id).length;
  const work = data.assignments.filter((a) => a.classId === cls.id);
  // บทความที่มีงานผูกอยู่ (a.contentId) เนื้อหาอยู่ในงานนั้นแล้ว ไม่ขึ้นซ้ำ
  const contents = data.contents.filter((c) => c.classId === cls.id && !work.some((a) => a.contentId === c.id));
  const announcements = (data.announcements || []).filter((a) => a.classId === cls.id);

  return (
    <div className="learn classroom gc cr-student page-enter">
      {/* v112: เอาปุ่มทักแชทครูออกจากห้องเรียน */}
      <ClassHero cls={cls} teacher={teacher} studentCount={classmates} onPeople={() => setPeople(true)} />

      <div className="shop-tabs gc-tabs" role="tablist" aria-label="ห้องเรียน">
        {TABS.map(([key, label]) => (
          <button type="button" role="tab" aria-selected={tab === key} className={tab === key ? "selected" : ""} onClick={() => setTab(key)} key={key}>
            {label}
          </button>
        ))}
      </div>

      {tab === "stream" && <Stream teacher={teacher} work={work} contents={contents} announcements={announcements} />}
      {tab === "work" && <ClassWork work={work} contents={contents} />}
      {people && (
        <div className="cr-people-ov" role="presentation" onClick={(e) => e.target === e.currentTarget && setPeople(false)}>
          <div className="cr-people-sheet" role="dialog" aria-modal="true" aria-label="ครูและเพื่อนร่วมห้อง">
            <div className="cr-people-h">
              <strong>ครูและเพื่อนร่วมห้อง</strong>
              <button type="button" className="icon-btn" onClick={() => setPeople(false)} aria-label="ปิด">
                <Icon name="close" size={20} />
              </button>
            </div>
            <People cls={cls} teacher={teacher} onOpenShop={() => setPeople(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

/** สถานะการบ้านท้ายบทความของนักเรียนคนนี้ */
function contentHw(data, user, c) {
  const hw = articleOf(c).homework;
  if (!hw) return null;
  const sent = (data.homework || []).some((h) => h.contentId === c.id && h.userId === user.id);
  return { due: hw.due, sent, late: !sent && isPastDue(hw.due) };
}

/** แท็บ 1: สตรีม = ใกล้ครบกำหนด + ทุกโพสต์ของครู (ประกาศ งาน สื่อการสอน) เรียงใหม่ → เก่า */
function Stream({ teacher, work, contents, announcements }) {
  const { data, user, setModal } = Q();
  // โพสต์เก่าบางชิ้นไม่มี teacherId → ใช้ชื่อครูประจำห้อง
  const nameOf = (id) => data.users.find((u) => u.id === id)?.name || teacher?.name || "ครู";
  const upcoming = [
    ...work.filter((a) => !isTurnedIn(workOf(data, a.id, user.id)) && a.due && !isPastDue(a.due)).map((a) => ({ kind: "asg", id: a.id, title: a.title, due: a.due })),
    ...contents
      .map((c) => ({ c, hw: contentHw(data, user, c) }))
      .filter(({ hw }) => hw && !hw.sent && hw.due && !hw.late)
      .map(({ c, hw }) => ({ kind: "content", id: c.id, title: c.title, due: hw.due })),
  ]
    .sort(byDueAsc)
    .slice(0, 3);
  const feed = [
    ...announcements.map((a) => ({ kind: "ann", item: a, date: a.date })),
    ...work.map((a) => ({ kind: "asg", item: a, date: a.date })),
    ...contents.map((c) => ({ kind: "content", item: c, date: c.date })),
  ].sort(byDateDesc);

  return (
    <div className="gc-stream">
      {upcoming.length > 0 && (
        <section className="card gc-upcoming" aria-label="ใกล้ครบกำหนด">
          <h2 className="section-h">ใกล้ครบกำหนด</h2>
          {upcoming.map((u) => (
            <button type="button" className="gc-up-row" onClick={() => setModal({ type: u.kind === "asg" ? "assignment" : "content", id: u.id })} key={u.kind + u.id}>
              <span className={"gc-ico" + (u.kind === "content" ? " is-book" : "")} aria-hidden="true">
                <Icon name={u.kind === "asg" ? "file" : "book"} size={18} />
              </span>
              <span className="gc-up-main">
                <strong className="cr-t2">{u.title}</strong>
                <small>ส่ง {dueText(u.due)}</small>
              </span>
            </button>
          ))}
        </section>
      )}

      {feed.length === 0 && <EmptyState icon="megaphone">ครูยังไม่ได้โพสต์</EmptyState>}

      {feed.map(({ kind, item }) =>
        kind === "ann" ? (
          <article className="card gc-post" key={"ann" + item.id}>
            <header className="gc-post-h">
              <Avatar name={nameOf(item.teacherId)} id={item.teacherId} size="small" />
              <div>
                <strong>{nameOf(item.teacherId)}</strong>
                <small>
                  {timeAgo(item.date)}
                  {item.editedAt ? " · แก้แล้ว" : ""}
                </small>
              </div>
            </header>
            {item.title && <h3>{item.title}</h3>}
            <p className="pre-wrap">{item.text}</p>
            <AnnounceMedia item={item} />
          </article>
        ) : kind === "asg" ? (
          <AsgCard a={item} by={nameOf(item.teacherId)} key={"asg" + item.id} />
        ) : (
          <button
            type="button"
            className="card cr-feed-row"
            onClick={() => setModal({ type: "content", id: item.id })}
            key={kind + item.id}
          >
            <span className="gc-ico is-book" aria-hidden="true">
              <Icon name="book" size={18} />
            </span>
            <span className="gc-up-main">
              <span className="cr-feed-t">
                {nameOf(item.teacherId)} โพสต์สื่อการสอนใหม่: <b>{item.title}</b>
              </span>
              <small>{item.date ? timeAgo(item.date) : ""}</small>
            </span>
          </button>
        ),
      )}
    </div>
  );
}

/** v139: การ์ดงานมอบหมายในสตรีม แบบ Google Classroom: ป้าย "งานมอบหมาย" + กำหนดส่ง + สถานะของเรา + พรีวิวไฟล์แนบ */
function AsgCard({ a, by }) {
  const { data, user, setModal } = Q();
  const st = workStatus(a, workOf(data, a.id, user.id));
  const files = a.attachments || [];
  const pics = files.filter((f) => f.type === "image" && f.url).slice(0, 3);
  const others = files.filter((f) => !(f.type === "image" && f.url));
  const KIND = { pdf: "PDF", xlsx: "Excel", link: "ลิงก์", canva: "Canva", image: "รูป" };
  return (
    <button type="button" className="card cr-asg" onClick={() => setModal({ type: "assignment", id: a.id })}>
      <span className="cr-asg-top">
        <span className="cr-asg-ico" aria-hidden="true">
          <Icon name="file" size={20} />
        </span>
        <span className="cr-asg-by">
          <span className="cr-asg-tag">งานมอบหมาย</span>
          <small>
            {by}
            {a.date ? ` · ${timeAgo(a.date)}` : ""}
          </small>
        </span>
        <StatusChip color={st.color}>{st.label}</StatusChip>
      </span>
      <strong className="cr-asg-t">{a.title}</strong>
      <small className="cr-asg-due">
        <Icon name="clock" size={14} />
        {a.due ? `ส่ง ${dueText(a.due)}` : "ไม่มีกำหนดส่ง"}
        {a.points ? ` · ${a.points} คะแนน` : ""}
      </small>
      {(pics.length > 0 || others.length > 0) && (
        <span className="cr-asg-files">
          {pics.map((f) => (
            <img src={f.url} alt="" loading="lazy" key={f.id || f.url} />
          ))}
          {others.slice(0, 3).map((f) => (
            <span className="cr-asg-file" key={f.id || f.url || f.title}>
              <b>{KIND[f.type] || "ไฟล์"}</b>
              <span className="truncate">{f.title}</span>
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

/** แท็บ 2: งานของชั้นเรียน = ที่ต้องส่ง · ส่งแล้ว / ตรวจแล้ว · สื่อการสอน / บทความ */
function ClassWork({ work, contents }) {
  const { data, user, setModal } = Q();
  const todo = work.filter((a) => !isTurnedIn(workOf(data, a.id, user.id))).sort(byDueAsc);
  const done = work.filter((a) => isTurnedIn(workOf(data, a.id, user.id))).sort((x, y) => String(workOf(data, y.id, user.id).date || "").localeCompare(String(workOf(data, x.id, user.id).date || "")));
  const posts = [...contents].sort(byDateDesc);
  const open = (type, id) => setModal({ type, id });

  return (
    <div className="gc-work">
      <section className="card gc-list" aria-label="ที่ต้องส่ง">
        <h2 className="section-h">
          ที่ต้องส่ง <span className="tabular">{todo.length}</span>
        </h2>
        {todo.length === 0 && <p className="hint">ไม่มีงานค้าง</p>}
        {todo.map((a) => {
          const st = workStatus(a, workOf(data, a.id, user.id));
          return (
            <button type="button" className="gc-up-row" onClick={() => open("assignment", a.id)} key={a.id}>
              <span className="gc-ico" aria-hidden="true">
                <Icon name="file" size={18} />
              </span>
              <span className="gc-up-main">
                <strong className="cr-t2">{a.title}</strong>
                <small>{a.due ? `ส่ง ${dueText(a.due)}` : "ไม่มีกำหนดส่ง"}</small>
              </span>
              <StatusChip color={st.color}>{st.label}</StatusChip>
            </button>
          );
        })}
      </section>

      <section className="card gc-list" aria-label="ส่งแล้ว / ตรวจแล้ว">
        <h2 className="section-h">
          ส่งแล้ว / ตรวจแล้ว <span className="tabular">{done.length}</span>
        </h2>
        {done.length === 0 && <p className="hint">ยังไม่มีงานที่ส่ง</p>}
        {done.map((a) => {
          const sub = workOf(data, a.id, user.id);
          const st = workStatus(a, sub);
          return (
            <button type="button" className="gc-up-row cr-done-row" onClick={() => open("assignment", a.id)} key={a.id}>
              <span className="gc-ico is-done" aria-hidden="true">
                <Icon name="check" size={18} />
              </span>
              <span className="gc-up-main">
                <strong className="cr-t2">{a.title}</strong>
                {isGraded(sub) && sub.feedback ? <small className="cr-feedback">{sub.feedback}</small> : <small>{isGraded(sub) ? "ตรวจแล้ว" : "รอครูตรวจ"}</small>}
              </span>
              <StatusChip color={isGraded(sub) ? "green" : "blue"}>{st.label}</StatusChip>
            </button>
          );
        })}
      </section>

      <section className="card gc-list" aria-label="สื่อการสอน / บทความ">
        <h2 className="section-h">สื่อการสอน / บทความ</h2>
        {posts.length === 0 && <p className="hint">ยังไม่มีสื่อการสอน</p>}
        {posts.map((c) => {
          const hw = contentHw(data, user, c);
          return (
            <button type="button" className="gc-up-row" onClick={() => open("content", c.id)} key={c.id}>
              <span className="gc-ico is-book" aria-hidden="true">
                <Icon name="book" size={18} />
              </span>
              <span className="gc-up-main">
                <strong className="cr-t2">{c.title}</strong>
                <small>{[c.date && timeAgo(c.date), hw && !hw.sent && hw.due && `ตอบคำถาม ส่ง ${dueText(hw.due)}`].filter(Boolean).join(" · ")}</small>
              </span>
              {hw && <StatusChip color={hw.sent ? "green" : hw.late ? "red" : "yellow"}>{hw.sent ? "ส่งแล้ว" : hw.late ? "เลยกำหนด" : "มีคำถาม"}</StatusChip>}
            </button>
          );
        })}
      </section>
    </div>
  );
}

/** แท็บ 3: เพื่อนร่วมห้อง = ครูประจำห้อง (ทักแชท) + เพื่อนในห้อง พร้อมป้ายร้าน (แตะเพื่อเปิดร้าน) */
function People({ cls, teacher, onOpenShop }) {
  const { data, user, setModal } = Q();
  const shopOf = (id) => data.shops.find((s) => (s.members || []).includes(id));
  const mates = data.users.filter((u) => u.role === "student" && u.classId === cls.id && u.id !== user.id).sort((x, y) => String(x.name).localeCompare(String(y.name), "th"));
  return (
    <div className="gc-work">
      <section className="card gc-list" aria-label="ครูประจำห้อง">
        <h2 className="section-h">ครูประจำห้อง</h2>
        {teacher ? (
          <div className="gc-person cr-person">
            <Avatar name={teacher.name} id={teacher.id} size="small" />
            <div className="gc-row-main">
              <strong className="truncate">{teacher.name}</strong>
            </div>
          </div>
        ) : (
          <p className="hint">ยังไม่มีครูประจำห้อง</p>
        )}
      </section>

      <section className="card gc-list" aria-label="เพื่อนร่วมห้อง">
        <h2 className="section-h">
          เพื่อนร่วมห้อง <span className="tabular">{mates.length}</span>
        </h2>
        {mates.length === 0 && <p className="hint">ยังไม่มีเพื่อนในห้องนี้</p>}
        {mates.map((s) => {
          const shop = shopOf(s.id);
          return (
            <div className="gc-person cr-person" key={s.id}>
              <Avatar name={s.name} id={s.id} size="small" />
              <div className="gc-row-main">
                <strong className="truncate">{s.name}</strong>
              </div>
              {shop && (
                <button type="button" className="cr-shop-btn" onClick={() => (onOpenShop?.(), setModal({ type: "store", id: shop.id }))} aria-label={`เปิดร้าน ${shop.name}`}>
                  <span className="gc-shop-link">
                    <span className="truncate">ร้าน: {shop.name}</span>
                    <Icon name="chevronRight" size={14} />
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
