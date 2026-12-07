// pages/LearnPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้า "ภารกิจปั้นร้าน": ภาพรวม (Setup Roadmap) ก่อนเริ่มตั้งร้าน — เห็นทั้งเส้นทางก่อนลงมือ
// เปิดร้าน -> วางแผนและลงขาย 6 ภารกิจ -> ขายจริงแล้วกลับมาดู Learning Loop ในร้านของฉัน
// ท้ายหน้า: บทเรียนจากอาจารย์ (อาจารย์โพสต์จากหน้าห้องเรียน แล้วขึ้นที่นี่ของนักเรียนในห้อง)
import { lastRoundOf } from "../modals/RelistModal.jsx";
import { useState } from "react";
import { Art } from "../components/Art.jsx";
import { AttachmentList } from "../components/Attachments.jsx";
import { Button, Icon, StatusChip } from "../components/ui.jsx";
import { articleOf, dueLabel, isLate } from "../data/teacher-articles.js";
import { setupProgress } from "../lib/setup-flow.js";
import { Q } from "../state/context.js";
import { Pt, timeAgo } from "../utils/format.js";

// "งานจากครู" (assignments timeline + teacher materials) is hidden on the student page for now.
// Set to true to bring it back; the teacher side (Classroom page) is unchanged.
const SHOW_TEACHER_WORK = false;

const endOfDay = (due) => new Date(`${due}T23:59:59`).getTime();

/** สถานะงานของนักเรียน: ส่งแล้ว / รอส่ง / เลยกำหนด */
export function assignmentStatus(assignment, submission) {
  if (submission) return submission.score !== undefined ? ["green", `ตรวจแล้ว ${submission.score}/100`] : ["green", "ส่งแล้ว"];
  if (assignment.due && endOfDay(assignment.due) < Date.now()) return ["red", "เลยกำหนด"];
  return ["yellow", "รอส่ง"];
}

const STATE_CHIP = { todo: "gray", need: "red", done: "green", live: "lime" };

/** ภาพประกอบของบทเรียนจากอาจารย์ ตามหมวดที่อาจารย์เลือกตอนโพสต์ */
const POST_ART = {
  แนวคิดธุรกิจ: ["lens", "t-vio"],
  การตลาด: ["people", "t-sky"],
  "ภาพ & โปสเตอร์": ["camera", "t-vio"],
  "วิเคราะห์ & สะท้อนผล": ["bars", "t-sky"],
};
const POSTS_SHOWN = 4;

/** แถวหนึ่งขั้นของเส้นทาง: ภาพประกอบ + ชื่อ + สิ่งที่จะได้รู้/ได้ตัดสินใจ + สถานะ */
function RoadRow({ art, tint, kicker, title, learn, decide, text, clamp, state = "todo", note, onClick, disabled, current }) {
  return (
    <button type="button" className={"bh-row is-" + state + (current ? " is-current" : "")} onClick={onClick} disabled={disabled}>
      <Art name={art} tint={tint} />
      <span className="bh-row-main">
        {kicker && <span className="bh-kicker">{kicker}</span>}
        <strong>{title}</strong>
        {text && <span className={"bh-line" + (clamp ? " line-clamp-2" : "")}>{text}</span>}
        {learn && (
          <span className="bh-line">
            <i className="bh-dot k-learn" aria-hidden="true" />
            <span>
              <b>ได้รู้</b> {learn}
            </span>
          </span>
        )}
        {decide && (
          <span className="bh-line">
            <i className="bh-dot k-mine" aria-hidden="true" />
            <span>
              <b>ได้ตัดสินใจ</b> {decide}
            </span>
          </span>
        )}
      </span>
      <span className="bh-row-end">
        {note && (
          <span className={"status-chip " + (STATE_CHIP[state] || "gray")}>
            {(state === "done" || state === "live") && <Icon name="check" size={12} />}
            {note}
          </span>
        )}
        {!disabled && <Icon name="chevronRight" size={18} />}
      </span>
    </button>
  );
}

/** หน้า "ภารกิจปั้นร้าน" ของนักเรียน — เดิมคือหน้ารายการคู่มือ (Wh) */
export function LearnPage() {
  const { data, user, setModal, openSetup, setTab, setShopTab, activeShopId } = Q();
  const cls = data.classes.find((c) => c.id === user.classId);
  const assignments = data.assignments.filter((a) => a.classId === user.classId).sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const contents = data.contents.filter((c) => c.classId === user.classId);
  const announcements = (data.announcements || []).filter((a) => a.classId === user.classId).slice(0, 3);
  const submissionOf = (a) => data.submissions.find((s) => s.assignmentId === a.id && s.userId === user.id);

  const myShops = data.shops.filter((s) => s.members.includes(user.id));
  const shop = myShops.find((s) => s.id === activeShopId) || myShops[0] || null;
  const flow = setupProgress(user.id);
  const shopProducts = shop ? data.products.filter((p) => p.shopId === shop.id) : [];
  const hasSales = shop ? data.orders.some((o) => o.shopId === shop.id) : false;

  const [showAllPosts, setShowAllPosts] = useState(false);
  const openShopForm = () => setModal({ type: "shopForm" });
  const openLoop = () => {
    setShopTab("insights");
    setTab("shop");
  };

  // ปุ่มหลักของหน้า: สิ่งถัดไปที่ควรทำ
  let cta;
  if (!shop) cta = { label: "เปิดร้านก่อนเริ่มภารกิจ", onClick: openShopForm };
  else if (flow.published) cta = { label: "ดูผลการขายและคำแนะนำในร้านของฉัน", onClick: openLoop };
  else if (flow.started && flow.next)
    cta = { label: `ทำต่อ ภารกิจที่ ${flow.next.index + 1} ${flow.next.title}`, onClick: () => openSetup(flow.next.id) };
  else cta = { label: "เริ่มภารกิจที่ 1 สินค้าและวิธีขาย", onClick: () => openSetup("s-prod") };

  return (
    <div className="learn bh page-enter">
      <div className="learn-head">
        <div>
          <h1>ภารกิจปั้นร้าน</h1>
          {!cls && <p className="learn-class">ยังไม่มีห้องเรียน</p>}
        </div>
        {!cls ? (
          <Button variant="black" icon="plus" onClick={() => setModal({ type: "join" })}>
            เข้าห้องเรียน
          </Button>
        ) : (
          <span className="status-chip lime tabular">
            ทำแล้ว {flow.doneCount}/{flow.steps.length} ภารกิจ
          </span>
        )}
      </div>

      {announcements.length > 0 && (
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

      {/* ภาพรวม: เรียนรู้ไปพร้อมกับลงมือทำ */}
      <section className="em-intro" aria-label="ภาพรวม">
        <span className="em-pill is-learn">
          <Icon name="flag" size={13} />
          ภาพรวม
        </span>
        <h2>เรียนรู้ไปพร้อมกับตั้งร้านและขายจริง</h2>
        <p>
          ทำ 6 ภารกิจด้วยข้อมูลจริงของร้านเรา สินค้าจะขึ้นขายใน<b>ตลาดนัด</b> แล้วแอปจะบอกว่ารอบหน้าควรปรับอะไร
        </p>
        <ol className="bh-steps" aria-label="สามช่วงของการปั้นร้าน">
          <li>เปิดร้าน</li>
          <li>วางแผนและลงขาย</li>
          <li>ขายจริงและปรับปรุง</li>
        </ol>
      </section>

      {/* เส้นทางทั้งหมด: ก้อนเดียว ไล่จากเปิดร้านจนถึงดูผลการขาย */}
      <section className="bh-road" aria-label="เส้นทางการปั้นร้าน">
        <div className="bh-list">
          {/* ขายอีกรอบ: สินค้าที่เคยลงขายแล้ว เปิดรอบใหม่ได้เลย ไม่ต้องสร้างใหม่ */}
          {shop && shopProducts.length > 0 && (
            <>
              <h2 className="bh-sub bh-sub-relist">
                ขายอีกรอบ
              </h2>
              {shopProducts.map((p) => {
                const r = lastRoundOf(data, p.id);
                return (
                  <div className="bh-relist-row" key={p.id}>
                    <span className="bh-relist-img">{p.image ? <img src={p.image} alt="" loading="lazy" /> : <Art name="bag" tint="t-lime" size="xs" />}</span>
                    <span className="bh-relist-txt">
                      <strong className="truncate">{p.name}</strong>
                      <small>
                        รอบที่ {r?.roundNo || 1} · {p.price} บาท
                      </small>
                    </span>
                    <button type="button" className="bh-relist-go" onClick={() => setModal({ type: "relist", productId: p.id })}>
                      <Icon name="refresh" size={16} />
                      ลงขายอีกครั้ง
                    </button>
                  </div>
                );
              })}
            </>
          )}

          <h2 className="bh-sub">
            <span className="bh-sub-k">ช่วงที่ 1</span>
            เปิดร้าน
          </h2>
          <RoadRow
            art="name"
            tint="t-lime"
            title={shop ? shop.name : "เปิดร้านของเรา"}
            state={shop ? "done" : "todo"}
            note={shop ? "เปิดร้านแล้ว" : "ยังไม่ได้เปิดร้าน"}
            onClick={shop ? () => setModal({ type: "shopForm", id: shop.id }) : openShopForm}
            current={!shop}
          />

          <h2 className="bh-sub">
            <span className="bh-sub-k">ช่วงที่ 2</span>
            วางแผนและลงขาย
          </h2>
          {flow.steps.map((step) => (
            <RoadRow
              key={step.id}
              art={step.art}
              tint={step.tint}
              kicker={`ภารกิจที่ ${step.index + 1}`}
              title={step.title}
              state={step.state}
              note={step.note}
              onClick={() => openSetup(step.id)}
              disabled={!shop}
              current={Boolean(shop) && !flow.published && flow.next?.id === step.id}
            />
          ))}

          <h2 className="bh-sub">
            <span className="bh-sub-k">ช่วงที่ 3</span>
            ขายจริงและปรับปรุง
          </h2>
          <RoadRow
            art="bars"
            tint="t-sky"
            title="ดูผลการขายและคำแนะนำ"
            state={hasSales ? "done" : "todo"}
            note={hasSales ? "มีผลการขายแล้ว" : shopProducts.length ? "รอผลการขาย" : "ลงขายก่อน"}
            onClick={openLoop}
            disabled={!shop || !shopProducts.length}
          />
        </div>

        <div className="bh-cta">
          <Button variant="black full" onClick={cta.onClick}>
            {cta.label} <Icon name="arrow" />
          </Button>
          {shop && flow.published && (
            <Button variant="outline full" onClick={() => openSetup("s-review")}>
              เปิดแผนของ {flow.name || "สินค้าที่ลงขายแล้ว"}
            </Button>
          )}
        </div>
      </section>

      {/* Horizontal schedule timeline */}
      {SHOW_TEACHER_WORK && assignments.length > 0 && (
        <section className="timeline-section" aria-label="ตารางส่งงาน">
          <h2 className="section-h">กำหนดส่ง</h2>
          <div className="timeline">
            {assignments.map((a) => {
              const [color, label] = assignmentStatus(a, submissionOf(a));
              return (
                <button className={"timeline-card t-" + color} onClick={() => setModal({ type: "assignment", id: a.id })} key={a.id}>
                  <span className="timeline-date">{a.due ? Pt(a.due) : "ไม่กำหนด"}</span>
                  <strong className="line-clamp-2">{a.title}</strong>
                  <StatusChip color={color}>{label}</StatusChip>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Teacher missions & media (collapses to a 48px bar when empty) */}
      {SHOW_TEACHER_WORK && <MissionBlock assignments={assignments} contents={contents} submissionOf={submissionOf} />}

      {/* บทเรียนจากอาจารย์: ฟีดบทความที่อาจารย์โพสต์ (มีรูปอธิบาย + การบ้านท้ายบทความ) */}
      <section aria-label="บทเรียนจากอาจารย์">
        <h2 className="bh-group">
          บทเรียนจากอาจารย์
        </h2>
        {contents.length === 0 ? (
          <p className="bh-empty">
            {cls ? "อาจารย์ยังไม่ได้โพสต์ เมื่ออาจารย์โพสต์ บทความใหม่จะขึ้นที่นี่" : "เข้าห้องเรียนก่อน แล้วบทความที่อาจารย์โพสต์จะขึ้นที่นี่"}
          </p>
        ) : (
          <div className="bh-list bh-teacher">
            {(showAllPosts ? contents : contents.slice(0, POSTS_SHOWN)).map((c) => (
              <ArticleRow key={c.id} content={c} />
            ))}
          </div>
        )}
        {contents.length > POSTS_SHOWN && (
          <button type="button" className="bh-more" onClick={() => setShowAllPosts((v) => !v)}>
            {showAllPosts ? "ย่อรายการ" : `ดูทั้งหมด ${contents.length} บทความ`}
          </button>
        )}
      </section>
    </div>
  );
}

/** แถวบทความของอาจารย์: ภาพเล็ก + ชื่อหัวข้อ + ป้ายการบ้านพร้อมกำหนดส่ง */
function ArticleRow({ content }) {
  const { data, user, setModal } = Q();
  const a = articleOf(content);
  const sent = (data.homework || []).some((h) => h.contentId === content.id && h.userId === user.id);
  const [art, tint] = POST_ART[content.category] || a.cover;
  const due = a.homework?.due;
  let note = "";
  let state = "todo";
  if (a.homework) {
    if (sent) (note = "ส่งแล้ว"), (state = "done");
    else if (isLate(due)) (note = `เลยกำหนด ${dueLabel(due)}`), (state = "need");
    else note = due ? `การบ้าน · ส่ง ${dueLabel(due)}` : "มีการบ้าน";
  }
  return <RoadRow art={art} tint={tint} title={content.title} state={state} note={note} onClick={() => setModal({ type: "content", id: content.id })} />;
}

function MissionBlock({ assignments, contents, submissionOf }) {
  const { setModal } = Q();
  const items = [
    ...assignments.map((a) => ({ kind: "assignment", item: a })),
    ...contents.map((c) => ({ kind: "content", item: c })),
  ];
  // Expand the first mission still waiting to be sent (fallback: the first item).
  const [open, setOpen] = useState(() => {
    const due = items.find((x) => x.kind === "assignment" && assignmentStatus(x.item, submissionOf(x.item))[0] === "yellow") || items[0];
    return due ? `${due.kind}:${due.item.id}` : null;
  });

  if (!items.length)
    return (
      <div className="mission-empty" role="status">
        <strong>งานจากครู</strong>
        <span className="status-chip gray">ยังไม่มีงาน</span>
      </div>
    );

  return (
    <section className="missions" aria-label="งานจากครู">
      <h2 className="section-h">งานจากครู</h2>
      {items.map(({ kind, item }) => {
        const key = `${kind}:${item.id}`;
        const expanded = open === key;
        const sub = kind === "assignment" ? submissionOf(item) : null;
        const status = kind === "assignment" ? assignmentStatus(item, sub) : null;
        return (
          <article className={"mission" + (expanded ? " open" : "")} key={key}>
            <button className="mission-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)}>
              <span className="mission-kind" aria-hidden="true">
                <Icon name={kind === "assignment" ? "edit" : "book"} size={18} />
              </span>
              <span className="mission-title">
                <strong className="truncate">{item.title}</strong>
                <small>{kind === "assignment" ? `ส่ง ${item.due ? Pt(item.due) : "-"}` : item.category || "สื่อการสอน"}</small>
              </span>
              {status && <StatusChip color={status[0]}>{status[1]}</StatusChip>}
              <Icon name="chevronDown" size={18} />
            </button>
            {expanded && (
              <div className="mission-body">
                {(item.body || "").trim() && <p className="pre-wrap mission-text">{item.body}</p>}
                <AttachmentList items={item.attachments} />
                {kind === "content" && item.file && (
                  <a className="attach-btn pdf" href={item.file.url || item.file.data} download={item.file.name}>
                    <span className="attach-kind">ไฟล์</span>
                    <span className="truncate">{item.file.name}</span>
                  </a>
                )}
                <div className="mission-actions">
                  {kind === "assignment" ? (
                    <Button variant="black small" onClick={() => setModal({ type: "assignment", id: item.id })}>
                      {sub ? (sub.score !== undefined ? "ดูคะแนน" : "แก้ไขงานที่ส่ง") : "ส่งงาน"}
                    </Button>
                  ) : (
                    <Button variant="outline small" onClick={() => setModal({ type: "content", id: item.id })}>
                      อ่านเต็ม
                    </Button>
                  )}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
