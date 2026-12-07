// pages/NotificationsPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้า "ข้อความ": มีแค่แชท แจ้งเตือนจากระบบ (งานจากอาจารย์ คำสั่งซื้อ ฯลฯ) อยู่เป็นห้องแชทห้องหนึ่งที่ปักไว้บนสุด
import { ChatPanel } from "../components/ChatPanel.jsx";

export function NotificationsPage() {
  return (
    <div className="inbox page-enter mode-chat">
      <div className="inbox-head">
        <h1>ข้อความ</h1>
      </div>
      <ChatPanel />
    </div>
  );
}
