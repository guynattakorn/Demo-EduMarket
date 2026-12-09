// components/ArticleView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้าอ่าน "บทเรียนจากอาจารย์": บทความที่มีรูปอธิบาย + การบ้านท้ายบทความ (นักเรียนเขียนแล้วส่งให้อาจารย์)
import { Fragment, useState } from "react";
import { articleOf, dueLabel, isLate } from "../data/teacher-articles.js";
import { isTurnedIn, workOf, workStatus } from "../lib/classwork.js";
import { Q } from "../state/context.js";
import { St, ct, timeAgo } from "../utils/format.js";
import { Art } from "./Art.jsx";
import { AttachmentList } from "./Attachments.jsx";
import { Button, Icon } from "./ui.jsx";

function Block({ b }) {
  switch (b.t) {
    case "h":
      return <h3 className="ar-h">{b.x}</h3>;
    case "p":
      return <p className="ar-p">{b.x}</p>;
    case "img":
      return (
        <figure className="ar-fig">
          <img src={b.src} alt={b.cap || ""} loading="lazy" />
          {b.cap && <figcaption>{b.cap}</figcaption>}
        </figure>
      );
    case "flow":
      return (
        <figure className="ar-flow">
          <ol>
            {b.items.map(([art, tint, label], i) => (
              <Fragment key={label}>
                {i > 0 && (
                  <li className="ar-arrow" aria-hidden="true">
                    <Icon name="chevronRight" size={18} />
                  </li>
                )}
                <li className="ar-step">
                  <Art name={art} tint={tint} />
                  <span>{label}</span>
                </li>
              </Fragment>
            ))}
          </ol>
          {b.cap && <figcaption>{b.cap}</figcaption>}
        </figure>
      );
    case "grid":
      return (
        <div className="ar-grid">
          {b.items.map(([art, tint, title, text]) => (
            <div className="ar-tile" key={title}>
              <Art name={art} tint={tint} size="sm" />
              <div>
                <strong>{title}</strong>
                {text && <span>{text}</span>}
              </div>
            </div>
          ))}
        </div>
      );
    case "funnel":
      return (
        <figure className="ar-funnel">
          {b.items.map(([art, tint, label, text], i) => (
            <div className={"ar-fn-row " + tint} style={{ width: `${100 - i * 18}%` }} key={label}>
              <Art name={art} tint={tint} size="xs" />
              <strong>{label}</strong>
              <span>{text}</span>
            </div>
          ))}
          {b.cap && <figcaption>{b.cap}</figcaption>}
        </figure>
      );
    case "vs":
      return (
        <div className="ar-vs">
          <div className="ar-vs-bad">
            <b>
              <Icon name="close" size={14} />
              {b.bad[0]}
            </b>
            <p>{b.bad[1]}</p>
          </div>
          <div className="ar-vs-good">
            <b>
              <Icon name="check" size={14} />
              {b.good[0]}
            </b>
            <p>{b.good[1]}</p>
          </div>
        </div>
      );
    case "photoVs":
      return (
        <figure className="ar-photovs">
          <div className="ar-pv bad">
            <img src={b.src} alt="" loading="lazy" />
            <span>
              <Icon name="close" size={14} />
              {b.bad}
            </span>
          </div>
          <div className="ar-pv good">
            <img src={b.src} alt="" loading="lazy" />
            <span>
              <Icon name="check" size={14} />
              {b.good}
            </span>
          </div>
        </figure>
      );
    case "ex":
      return (
        <div className="ar-ex">
          <span className="em-pill is-market">ตัวอย่าง</span>
          <strong>{b.h}</strong>
          <p>{b.x}</p>
        </div>
      );
    case "tip":
      return (
        <div className="ar-tip">
          <Icon name="info" size={18} />
          <p>{b.x}</p>
        </div>
      );
    default:
      return null;
  }
}

/** การบ้านท้ายบทความ: นักเรียนเขียนคำตอบแล้วส่ง / อาจารย์เห็นคำตอบของทั้งห้อง */
function Homework({ content, homework }) {
  const { data, user, dispatch, toast } = Q();
  const mine = (data.homework || []).find((h) => h.contentId === content.id && h.userId === user.id);
  const [text, setText] = useState(mine?.answer || "");
  const [editing, setEditing] = useState(!mine);
  const answers = (data.homework || []).filter((h) => h.contentId === content.id);

  if (user.role !== "student") {
    return (
      <section className="ar-hw">
        <header className="ar-hw-head">
          <Art name="clip" tint="t-amb" size="sm" />
          <div>
            <span className="ar-hw-k">
              การบ้านท้ายบทความ
              {homework.due && <span className={"ar-hw-due" + (isLate(homework.due) ? " is-late" : "")}>{isLate(homework.due) ? "เลยกำหนดส่ง" : "ส่งภายใน"} {dueLabel(homework.due)}</span>}
            </span>
            <strong>{homework.q}</strong>
          </div>
        </header>
        {homework.steps.length > 0 && (
          <ol className="ar-hw-steps">
            {homework.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
        {(() => {
          // v102: ครูเห็นทั้งคนที่ส่งแล้ว (พร้อมคำตอบด้านล่าง) และคนที่ยังไม่ส่ง
          const cls = data.users.filter((u) => u.role === "student" && u.classId === content.classId);
          const missing = cls.filter((u) => !answers.some((h) => h.userId === u.id));
          return (
            <>
              <p className="ar-hw-count">
                ส่งแล้ว {answers.length}
                {cls.length ? `/${cls.length}` : ""} คน
              </p>
              {missing.length > 0 && <p className="ar-hw-missing">ยังไม่ส่ง: {missing.map((u) => u.name).join(", ")}</p>}
              {!answers.length && <p className="hint">ยังไม่มีคำตอบ</p>}
            </>
          );
        })()}
        {answers.map((h) => (
          <div className="ar-hw-answer" key={h.id}>
            <b>{data.users.find((u) => u.id === h.userId)?.name || "นักเรียน"}</b>
            <small>{timeAgo(h.date)}</small>
            <p className="pre-wrap">{h.answer}</p>
          </div>
        ))}
      </section>
    );
  }

  const send = () => {
    if (!text.trim()) return toast("เขียนคำตอบก่อนส่ง");
    dispatch({ type: "HOMEWORK_SAVE", item: { id: mine?.id || St("hw"), contentId: content.id, classId: content.classId, userId: user.id, answer: text.trim(), date: ct() } });
    setEditing(false);
    toast(mine ? "แก้คำตอบแล้ว" : "ส่งการบ้านแล้ว");
  };

  return (
    <section className="ar-hw">
      <header className="ar-hw-head">
        <Art name="clip" tint="t-amb" size="sm" />
        <div>
          <span className="ar-hw-k">
              การบ้านท้ายบทความ
              {homework.due && <span className={"ar-hw-due" + (isLate(homework.due) ? " is-late" : "")}>{isLate(homework.due) ? "เลยกำหนดส่ง" : "ส่งภายใน"} {dueLabel(homework.due)}</span>}
            </span>
          <strong>{homework.q}</strong>
        </div>
      </header>
      {homework.steps.length > 0 && (
        <>
          <p className="ar-hw-sub">คำตอบควรมี</p>
          <ol className="ar-hw-steps">
            {homework.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </>
      )}
      {editing ? (
        <>
          <textarea className="ar-hw-input" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="เขียนคำตอบของเราที่นี่" maxLength={2000} />
          <div className="ar-hw-actions">
            {mine && (
              <Button variant="outline small" onClick={() => (setText(mine.answer), setEditing(false))}>
                ยกเลิก
              </Button>
            )}
            <Button variant="black small" onClick={send} disabled={!text.trim()}>
              {mine ? "ส่งคำตอบที่แก้" : "ส่งการบ้านให้อาจารย์"}
            </Button>
          </div>
        </>
      ) : (
        <div className="ar-hw-done">
          <span className="status-chip green">
            <Icon name="check" size={12} />
            ส่งแล้ว {timeAgo(mine.date)}
          </span>
          <p className="pre-wrap">{mine.answer}</p>
          <Button variant="outline small" icon="edit" onClick={() => setEditing(true)}>
            แก้คำตอบ
          </Button>
        </div>
      )}
    </section>
  );
}

/** บทนี้มีงานใน To Do: การ์ดสั้น ๆ พาไปหน้างาน (ส่งไฟล์ได้ที่นั่น) แทนช่องตอบการบ้านแบบเดิม */
function LinkedWork({ asg, content }) {
  const { data, user, role, setModal } = Q();
  const isStudent = role === "student";
  const st = isStudent ? workStatus(asg, workOf(data, asg.id, user.id)) : null;
  const sent = data.submissions.filter((s) => s.assignmentId === asg.id && isTurnedIn(s)).length;
  return (
    <button type="button" className="ar-work" onClick={() => setModal({ type: "assignment", id: asg.id, back: { type: "content", id: content.id } })}>
      <Art name="clip" tint="t-amb" size="sm" />
      <span className="ar-work-txt">
        <small>งานของบทนี้{asg.due ? ` · ส่งภายใน ${dueLabel(asg.due)}` : ""}</small>
        <strong>{asg.title}</strong>
      </span>
      {isStudent ? <span className={"status-chip " + st.color}>{st.label}</span> : <span className="status-chip gray">ส่งแล้ว {sent} คน</span>}
      <Icon name="chevronRight" size={18} />
    </button>
  );
}

export function ArticleView({ content }) {
  const { data } = Q();
  const a = articleOf(content);
  const teacher = data.users.find((u) => u.id === content.teacherId);
  const linked = data.assignments.find((x) => x.contentId === content.id);
  return (
    <article className="ar">
      <div className="ar-meta">
        <span className="status-chip violet">{content.category}</span>
        <span>
          {teacher?.name ? `อาจารย์${teacher.name.replace(/^(คุณครู|ครู)/, "")}` : "อาจารย์"}
          {content.date ? ` · ${timeAgo(content.date)}` : ""} · อ่าน {a.minutes} นาที
        </span>
      </div>
      {a.blocks.map((b, i) => (
        <Block b={b} key={i} />
      ))}
      <AttachmentList items={content.attachments} />
      {linked ? <LinkedWork asg={linked} content={content} /> : a.homework && <Homework content={content} homework={a.homework} />}
    </article>
  );
}
