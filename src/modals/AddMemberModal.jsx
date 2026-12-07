// modals/AddMemberModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// เพิ่มสมาชิก = ส่งรหัสเชิญ 8 หลักให้เพื่อน (ไม่ต้องกดเพิ่มเพื่อนทีละคน)
import { EmptyState } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { InviteBox } from "./ShopFormModal.jsx";

export function AddMemberModal({ shopId }) {
  const { data } = Q();
  const shop = data.shops.find((s) => s.id === shopId);
  if (!shop) return <EmptyState>ไม่พบร้านค้า</EmptyState>;
  return <InviteBox shop={shop} />;
}
