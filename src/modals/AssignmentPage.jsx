// modals/AssignmentPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้างานเต็มจอ ฟีลเดียวกับ Google Classroom (v46 เจ้าของส่งภาพตัวอย่างมา): เป็นโพสต์ข้อความธรรมดาที่อาจารย์เขียนเอง
// ชื่องาน · คะแนน · เส้นคั่น · คำสั่ง (ข้อความล้วน) · ไฟล์แนบ (ภาพตัวอย่าง + ชื่อไฟล์)
// ล่างสุดเป็นแผ่น "งานของคุณ" : วันส่ง/สถานะ · ไฟล์ที่แนบ · ปุ่ม เพิ่มงาน / ส่งงาน / ยกเลิกการส่ง
// ไม่มีไอคอน ภาพประกอบ หรือกล่องสีเพิ่ม ใช้แค่โทนสีของแอป
// v111: ส่งงานแบบพิมพ์ข้อความอย่างเดียวได้ · ปุ่ม "เพิ่ม" เด่น "ปิด" รอง · Enter ในช่องลิงก์ = เพิ่มลิงก์
//       ภาพตัวอย่าง PDF เป็นป้าย PDF แทน iframe (iframe บล็อกการเลื่อนบน iOS Safari)
import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/ui.jsx";
import { dueLabel } from "../data/teacher-articles.js";
import { isGraded, isPastDue, isTurnedIn, turnedInLate, workOf, workStatus } from "../lib/classwork.js";
import { Q } from "../state/context.js";
import { Pt, St, ct, timeAgo } from "../utils/format.js";
import { isXlsx, uploadImage, uploadPdf, uploadXlsx } from "../utils/upload.js";

const KIND = { pdf: "PDF", xlsx: "Excel", image: "รูป", link: "ลิงก์", canva: "Canva" };
const isExternal = (f) => f.type === "link" || f.type === "canva";
// Excel เปิดในเบราว์เซอร์ไม่ได้ → ดาวน์โหลดไปเปิดในเครื่อง
const isDownload = (f) => f.type === "xlsx";
const fileName = (f) => (/\.xlsx$/i.test(f.title) ? f.title : f.title + ".xlsx");

/** แถวไฟล์หนึ่งชิ้น (ไฟล์ที่นักเรียนแนบ) ใช้ร่วมกับหน้าตรวจงานของอาจารย์ */
export function FileCard({ file, onOpen, onRemove }) {
  const body = (
    <>
      <span className={"wk-kind k-" + file.type} aria-hidden="true">
        {file.type === "image" && file.url ? <img src={file.url} alt="" /> : KIND[file.type] || "ไฟล์"}
      </span>
      <span className="wk-file-txt truncate">{file.title}</span>
    </>
  );
  return (
    <div className="wk-file">
      {isDownload(file) ? (
        <a className="wk-file-main" href={file.url} download={fileName(file)}>
          {body}
        </a>
      ) : isExternal(file) || !onOpen ? (
        <a className="wk-file-main" href={file.url} target="_blank" rel="noopener noreferrer">
          {body}
        </a>
      ) : (
        <button type="button" className="wk-file-main" onClick={() => onOpen(file)}>
          {body}
        </button>
      )}
      {onRemove && (
        <button type="button" className="wk-file-x" onClick={() => onRemove(file)} aria-label={"เอาออก " + file.title}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

/** ไฟล์แนบของอาจารย์แบบ Classroom: ภาพตัวอย่างหน้าแรก + ชื่อไฟล์ด้านล่าง */
function Attachment({ file, onOpen }) {
  const preview =
    file.type === "pdf" ? (
      <span className="wk-att-pdf">
        <Icon name="file" size={30} />
        <b>PDF</b>
      </span>
    ) : file.type === "image" ? (
      <img src={file.url} alt="" />
    ) : file.type === "xlsx" ? (
      <span className="wk-att-sheet" />
    ) : (
      <span className="wk-att-link">{file.url.replace(/^https?:\/\//i, "")}</span>
    );
  const open = () => (isExternal(file) ? window.open(file.url, "_blank", "noopener") : onOpen(file));
  const name = (
    <span className="wk-att-name">
      <span className={"wk-att-kind k-" + file.type}>{KIND[file.type] || "ไฟล์"}</span>
      <span className="truncate">{file.title}</span>
    </span>
  );
  if (isDownload(file))
    return (
      <a className="wk-att" href={file.url} download={fileName(file)} aria-label={"ดาวน์โหลด " + file.title}>
        <span className="wk-att-prev" aria-hidden="true">
          {preview}
        </span>
        {name}
      </a>
    );
  return (
    <button type="button" className="wk-att" onClick={open} aria-label={"เปิด " + file.title}>
      <span className="wk-att-prev" aria-hidden="true">
        {preview}
      </span>
      {name}
    </button>
  );
}

/** ดูไฟล์เต็มจอ (PDF / รูป) ซ้อนบนหน้างาน กดย้อนกลับแล้วกลับมาที่งานเดิม */
function Viewer({ file, onClose }) {
  return (
    <div className="pp wk-view" role="dialog" aria-modal="true" aria-label={file.title}>
      <header className="pp-top">
        <button type="button" className="pp-top-btn" onClick={onClose} aria-label="ย้อนกลับ">
          <Icon name="back" size={22} />
        </button>
        <strong className="wk-view-title truncate">{file.title}</strong>
        <a className="pp-top-btn" href={file.url} target="_blank" rel="noopener noreferrer" aria-label="เปิดในแท็บใหม่">
          <Icon name="external" size={20} />
        </a>
      </header>
      <div className="wk-view-body">{file.type === "image" ? <img src={file.url} alt={file.title} /> : <iframe src={file.url} title={file.title} />}</div>
    </div>
  );
}

/** แผ่น "งานของคุณ" ของนักเรียน (ติดล่างจอ แบบ Classroom) */
function MyWork({ asg, onOpen, text, setText }) {
  const { data, user, dispatch, toast } = Q();
  const sub = workOf(data, asg.id, user.id);
  const st = workStatus(asg, sub);
  const done = isTurnedIn(sub);
  const graded = isGraded(sub);
  const files = sub?.files || [];
  const late = isPastDue(asg.due);
  const [menu, setMenu] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const canSend = files.length > 0 || text.trim().length > 0;

  const save = (patch) => dispatch({ type: "WORK_SAVE", item: { id: sub?.id || St("sub"), assignmentId: asg.id, userId: user.id, date: ct(), ...patch } });

  const addFiles = async (e) => {
    const list = [...(e.target.files || [])];
    e.target.value = "";
    if (!list.length) return;
    setMenu(false);
    setBusy(true);
    const added = [];
    for (const file of list) {
      try {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        const xl = isXlsx(file);
        const res = isPdf ? await uploadPdf(file) : xl ? await uploadXlsx(file) : await uploadImage(file, { maxSide: 1800, maxBytes: 600 * 1024 });
        added.push({ id: St("wf"), type: isPdf ? "pdf" : xl ? "xlsx" : "image", title: file.name, url: res.url });
      } catch (err) {
        toast(err.message);
      }
    }
    setBusy(false);
    if (added.length) save({ files: [...files, ...added] });
  };
  const addLink = () => {
    const url = link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return toast("ใส่ลิงก์ที่ขึ้นต้นด้วย https://");
    save({ files: [...files, { id: St("wf"), type: "link", title: url.replace(/^https?:\/\//i, "").slice(0, 60), url }] });
    setLink("");
    setMenu(false);
  };
  const remove = (f) => save({ files: files.filter((x) => x.id !== f.id) });

  // v146: ปุ่ม "ยกเลิกการส่ง" ขึ้นที่เดียวกับ "ส่งงาน" → แตะสองทีเร็ว ๆ จะส่งแล้วยกเลิกทันที · ล็อกปุ่มสั้น ๆ หลังกด
  const lockRef = useRef(0);
  const locked = () => {
    if (Date.now() < lockRef.current) return true;
    lockRef.current = Date.now() + 800;
    return false;
  };
  const turnIn = () => {
    if (locked()) return;
    if (!files.length && !text.trim()) return toast("เพิ่มงานก่อนส่ง");
    save({ text: text.trim() });
    dispatch({ type: "WORK_TURN_IN", assignmentId: asg.id, userId: user.id, date: ct() });
    toast("ส่งงานแล้ว");
  };
  const unsubmit = () => {
    if (locked()) return;
    dispatch({ type: "WORK_UNSUBMIT", assignmentId: asg.id, userId: user.id });
    toast("ยกเลิกการส่งแล้ว");
  };

  // มุมขวาของหัวแผ่น: คะแนน > สถานะ > วันส่ง
  const right = graded ? (
    <b className="tabular">
      {sub.score}/{asg.points || 100}
    </b>
  ) : done || st.key === "missing" ? (
    <span className={st.key === "missing" ? "is-late" : "is-done"}>{st.label}</span>
  ) : asg.due ? (
    `ส่งภายใน ${dueLabel(asg.due)}`
  ) : (
    "ไม่มีกำหนดส่ง"
  );

  return (
    <section className="wk-sheet" aria-label="งานของคุณ">
      <span className="wk-grab" aria-hidden="true" />
      <div className="wk-sheet-h">
        <h2>งานของคุณ</h2>
        <span className="wk-sheet-r">{right}</span>
      </div>

      {graded && sub.feedback && <p className="wk-feedback pre-wrap">{sub.feedback}</p>}

      {files.length > 0 && (
        <div className="wk-files">
          {files.map((f) => (
            <FileCard file={f} key={f.id} onOpen={onOpen} onRemove={done ? null : remove} />
          ))}
        </div>
      )}

      {done ? (
        <>
          {sub.text && <p className="wk-note-done pre-wrap">{sub.text}</p>}
          <p className="wk-when">
            ส่งเมื่อ {Pt(sub.date)} · {timeAgo(sub.date)}
            {turnedInLate(asg, sub) && " · ช้ากว่ากำหนด"}
          </p>
          {!graded && (
            <button type="button" className="wk-btn is-line" onClick={unsubmit}>
              ยกเลิกการส่ง
            </button>
          )}
        </>
      ) : (
        <>
          <textarea
            className="wk-note"
            rows={text.includes("\n") || text.length > 60 ? 3 : 1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => text !== (sub?.text || "") && save({ text })}
            placeholder="ข้อความถึงครู"
            aria-label="ข้อความถึงครู"
            maxLength={1000}
          />
          {menu && (
            <div className="wk-menu">
              <button type="button" className="wk-menu-opt" onClick={() => fileRef.current?.click()}>
                ไฟล์ PDF, Excel หรือรูป
              </button>
              <div className="wk-link">
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), link.trim() && addLink())}
                  placeholder="วางลิงก์ https://"
                  inputMode="url"
                  enterKeyHint="done"
                  aria-label="ลิงก์งาน"
                />
                <button type="button" className="wk-link-add" onClick={addLink} disabled={!link.trim()}>
                  เพิ่ม
                </button>
              </div>
            </div>
          )}
          <input ref={fileRef} type="file" accept="application/pdf,.pdf,.xlsx,image/*" multiple hidden onChange={addFiles} />
          <button type="button" className={"wk-btn" + (files.length || menu || canSend ? " is-line" : "")} onClick={() => setMenu((v) => !v)} disabled={busy}>
            {busy ? (
              "กำลังอัปโหลด…"
            ) : menu ? (
              "ปิด"
            ) : (
              <>
                <Icon name="plus" size={20} /> เพิ่มงาน
              </>
            )}
          </button>
          {canSend && (
            <button type="button" className="wk-btn" onClick={turnIn} disabled={busy}>
              {late ? "ส่งงาน (เลยกำหนดแล้ว)" : "ส่งงาน"}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** แผ่นล่างของอาจารย์: คนที่ส่งแล้ว กดเพื่อตรวจงาน */
function TeacherSheet({ asg, back }) {
  const { data, setModal } = Q();
  const subs = data.submissions.filter((s) => s.assignmentId === asg.id && isTurnedIn(s));
  return (
    <section className="wk-sheet" aria-label="งานที่ส่งแล้ว">
      <span className="wk-grab" aria-hidden="true" />
      <div className="wk-sheet-h">
        <h2>ส่งแล้ว {subs.length} คน</h2>
        <span className="wk-sheet-r">{asg.due ? `ส่งภายใน ${dueLabel(asg.due)}` : "ไม่มีกำหนดส่ง"}</span>
      </div>
      {subs.length === 0 && <p className="wk-when">ยังไม่มีใครส่ง</p>}
      {subs.map((s) => (
        <button type="button" className="wk-sub" key={s.id} onClick={() => setModal({ type: "grade", id: s.id, back: { type: "assignment", id: asg.id, back } })}>
          <span className="wk-sub-txt">
            <strong className="truncate">{data.users.find((u) => u.id === s.userId)?.name || "นักเรียน"}</strong>
            <small>
              {(s.files || []).length > 0 ? `${s.files.length} ไฟล์ · ` : ""}
              {timeAgo(s.date)}
              {turnedInLate(asg, s) ? " · ช้า" : ""}
            </small>
          </span>
          <span className={s.score === undefined ? "wk-sub-wait" : "tabular"}>{s.score === undefined ? "รอตรวจ" : `${s.score}/${asg.points || 100}`}</span>
        </button>
      ))}
    </section>
  );
}

export function AssignmentPage({ id, back }) {
  const { data, user, role, setModal } = Q();
  const asg = data.assignments.find((a) => a.id === id);
  const [view, setView] = useState(null);
  const viewRef = useRef(null);
  viewRef.current = view;
  const [text, setText] = useState(() => (asg && role === "student" && workOf(data, asg.id, user.id)?.text) || "");
  const close = () => setModal(back || null);

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      if (viewRef.current) setView(null);
      else close();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  const top = (
    <header className="pp-top wk-top">
      <button type="button" className="pp-top-btn" onClick={close} aria-label="ย้อนกลับ">
        <Icon name="back" size={22} />
      </button>
      {asg && role !== "student" && (
        <button type="button" className="pp-top-btn" onClick={() => setModal({ type: "assignForm", id: asg.id, classId: asg.classId })} aria-label="แก้ไขงาน">
          <Icon name="edit" size={20} />
        </button>
      )}
    </header>
  );

  if (!asg)
    return (
      <div className="pp wk" role="dialog" aria-modal="true">
        {top}
        <p className="wk-missing">ไม่พบงานนี้ อาจารย์อาจลบไปแล้ว</p>
      </div>
    );

  return (
    <>
      <div className="pp wk" role="dialog" aria-modal="true" aria-label={asg.title}>
        {top}
        <div className="pp-scroll wk-scroll">
          <article className="wk-post">
            <h1>{asg.title}</h1>
            <p className="wk-pts tabular">{asg.points || 100} คะแนน</p>
            <hr />
            {asg.body && <p className="wk-body pre-wrap">{asg.body}</p>}
            {(asg.attachments || []).length > 0 && (
              <>
                <h2 className="wk-att-h">ไฟล์แนบ</h2>
                <div className="wk-atts">
                  {asg.attachments.map((f) => (
                    <Attachment file={f} key={f.id} onOpen={setView} />
                  ))}
                </div>
              </>
            )}
          </article>
        </div>
        {role === "student" ? <MyWork asg={asg} onOpen={setView} text={text} setText={setText} /> : <TeacherSheet asg={asg} back={back} />}
      </div>
      {view && <Viewer file={view} onClose={() => setView(null)} />}
    </>
  );
}
