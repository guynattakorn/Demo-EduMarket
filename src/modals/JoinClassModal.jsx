// modals/JoinClassModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v55: ใช้ช่องใส่รหัสห้องชุดเดียวกับหน้ากั้น (ClassGate)
import { ClassCodeForm } from "../components/ClassGate.jsx";
import { Q } from "../state/context.js";

/** เข้าร่วมห้องเรียนด้วยรหัส */
export function JoinClassModal({ code }) {
  const { setModal } = Q();
  return <ClassCodeForm autoFocus replaceNote initialCode={code} onDone={() => setModal(null)} />;
}
