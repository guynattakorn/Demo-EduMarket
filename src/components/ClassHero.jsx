// components/ClassHero.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v136: แบนเนอร์หัวห้องเรียนแนว Google Classroom (ใช้ทั้งหน้านักเรียนและหน้าครู)
// พื้นไล่สี + ฉากโต๊ะเรียนสามมิติทางขวา (Microsoft Fluent Emoji 3D, MIT · assets/class/)
import { Avatar } from "./Avatar.jsx";
import { Icon } from "./ui.jsx";

/** ชื่อห้อง "วิชา · ม.4/2" → [ชื่อวิชา, ป้ายห้อง] */
export function splitClassName(name) {
  const parts = String(name || "").split("·").map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 ? [parts.slice(0, -1).join(" · "), parts[parts.length - 1]] : [name, null];
}

export function ClassHero({ cls, teacher, studentCount, onPeople }) {
  const [subject, room] = splitClassName(cls.name);
  return (
    <section className="cr-banner cr-hero" aria-label="ห้องเรียน">
      <div className="cr-hero-art" aria-hidden="true">
        <span className="cr-hero-desk" />
        <span className="cr-hero-ring" />
        <img className="cr-hero-laptop" src="/assets/class/laptop.png" alt="" />
        <img className="cr-hero-books" src="/assets/class/books.png" alt="" />
        <img className="cr-hero-chart" src="/assets/class/chart.png" alt="" />
        <img className="cr-hero-bulb" src="/assets/class/bulb.png" alt="" />
        <img className="cr-hero-cap" src="/assets/class/cap.png" alt="" />
      </div>
      {onPeople && (
        <button type="button" className="cr-hero-people" onClick={onPeople} aria-label="ครูและเพื่อนร่วมห้อง" title="เพื่อนร่วมห้อง">
          <Icon name="users" size={20} />
        </button>
      )}
      <div className="cr-banner-t">
        {room && <span className="cr-hero-room">{room}</span>}
        <h1>{subject}</h1>
        <p className="cr-hero-meta">
          {teacher && (
            <span className="cr-hero-teacher">
              <Avatar name={teacher.name} id={teacher.id} size="small" />
              <span className="truncate">{teacher.name}</span>
            </span>
          )}
          <span className="cr-hero-count tabular">นักเรียน {studentCount} คน</span>
        </p>
      </div>
    </section>
  );
}
