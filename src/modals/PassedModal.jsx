// modals/PassedModal.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v81: สินค้าชิ้นแรกที่ลงขายจากปั้นร้านผ่านการตรวจของแอดมิน = ผ่านบททดสอบ (ขึ้นครั้งเดียว)
import { useEffect } from "react";
import { Art } from "../components/Art.jsx";
import { Button } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { ct } from "../utils/format.js";

export function PassedModal() {
  const { data, user, dispatch, setModal, openNewProduct, setShopTab, setTab } = Q();
  // ขึ้นแล้วครั้งหนึ่ง ไม่ต้องขึ้นอีก
  useEffect(() => {
    if (user?.id && !user.setupCongratsSeen) dispatch({ type: "USER", item: { id: user.id, setupCongratsSeen: ct() } });
  }, []);
  const first = (data.sellingRounds || [])
    .filter((r) => r.setup?.by === user.id)
    .map((r) => data.products.find((p) => p.id === r.productId))
    .find((p) => p && (p.review || "approved") === "approved");
  return (
    <div className="passed">
      <Art name="flag" tint="t-lime" />
      <h2>คุณผ่านบททดสอบแล้ว</h2>
      <p>{first ? `${first.name} ผ่านการตรวจและขึ้นตลาดนัดแล้ว` : "สินค้าชิ้นแรกของคุณผ่านการตรวจและขึ้นตลาดนัดแล้ว"}</p>
      <p className="muted">ลงขายครั้งต่อไป เนื้อหาเรียนรู้ของแต่ละขั้นจะพับเก็บไว้ เหลือแค่ช่องกรอกและตัวช่วยคำนวณ อยากทวนเมื่อไร กด "ทวนเนื้อหา" ได้ทุกขั้น</p>
      <div className="passed-actions">
        <Button
          variant="black full"
          onClick={() => {
            setModal(null);
            setShopTab("inventory");
            setTab("shop");
          }}
        >
          ไปที่ร้านของฉัน
        </Button>
        <Button
          variant="text full"
          onClick={() => {
            setModal(null);
            openNewProduct();
          }}
        >
          ลงขายสินค้าชิ้นต่อไป
        </Button>
      </div>
    </div>
  );
}
