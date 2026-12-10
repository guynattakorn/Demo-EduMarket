// modals/ModalRouter.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { PassedModal } from "./PassedModal.jsx";
import { createPortal } from "react-dom";
import { ArticleView } from "../components/ArticleView.jsx";
import { OrderList } from "../components/OrderList.jsx";
import { Button, Modal } from "../components/ui.jsx";
import { Q } from "../state/context.js";
import { AddMemberModal } from "./AddMemberModal.jsx";
import { AnnounceModal } from "./AnnounceModal.jsx";
import { AssignmentFormModal } from "./AssignmentFormModal.jsx";
import { AssignmentPage } from "./AssignmentPage.jsx";
import { CalculatorModal } from "./CalculatorModal.jsx";
import { ClassFormModal } from "./ClassFormModal.jsx";
import { ContentFormModal } from "./ContentFormModal.jsx";
import { GradeModal } from "./GradeModal.jsx";
import { JoinClassModal } from "./JoinClassModal.jsx";
import { MediaViewer } from "./MediaViewer.jsx";
import { OrderDetailModal } from "./OrderDetailModal.jsx";
import { ProductDetailModal } from "./ProductDetailModal.jsx";
import { ProductFormModal } from "./ProductFormModal.jsx";
import { ProfileModal } from "./ProfileModal.jsx";
import { ShopReportModal } from "./ShopReportModal.jsx";
import { PromoFormModal } from "./PromoFormModal.jsx";
import { RestockModal } from "./RestockModal.jsx";
import { ProductPlanEditor } from "./ProductPlanEditor.jsx";
import { ShopFormModal } from "./ShopFormModal.jsx";
import { ShopVerifyModal } from "./ShopVerifyModal.jsx";
import { StoreModal } from "./StoreModal.jsx";
import { UserFormModal } from "./UserFormModal.jsx";

/** เลือก Modal ตาม modal.type — เดิมชื่อ m1 */
export function ModalRouter({ modal }) {
  const { data, setModal } = Q();
  // กล่องที่เปิดซ้อนจากหน้าอื่น (เช่น ตรวจงานจากหน้างาน) ปิดแล้วกลับไปหน้าเดิม
  const close = () => setModal(modal.back || null);
  let title = "";
  let body = null;
  let wide = false;

  switch (modal.type) {
    case "product":
      // หน้าสินค้าเต็มจอ มีแถบบนและแถบล่างของตัวเอง (ไม่ใช้กรอบ Modal)
      return createPortal(<ProductDetailModal id={modal.id} />, document.body);
    case "profile":
      title = "โปรไฟล์";
      body = <ProfileModal />;
      break;
    case "store":
      // หน้าร้านเต็มจอแบบโปรไฟล์ (มีแถบบนของตัวเอง) — เปิดจากหน้าสินค้า กดย้อนกลับแล้วกลับไปหน้าสินค้าเดิม
      return createPortal(<StoreModal id={modal.id} back={modal.back || null} />, document.body);
    case "shopReport":
      title = "รายงานร้านค้า";
      body = <ShopReportModal shopId={modal.shopId} back={modal.back || null} />;
      break;
    case "orders":
      title = "คำสั่งซื้อ";
      body = <OrderList />;
      break;
    case "sellerOrders":
      title = "คำสั่งซื้อของร้าน";
      body = <OrderList sellerShop={modal.shopId} />;
      break;
    case "orderDetail":
      title = "คำสั่งซื้อ";
      body = <OrderDetailModal id={modal.id} />;
      break;
    case "assignment":
      // หน้างานเต็มจอแบบ Google Classroom (เปิดจากการบ้าน / แจ้งเตือน / ห้องเรียน) กดย้อนกลับแล้วกลับไปหน้าที่เปิดมา
      return createPortal(<AssignmentPage id={modal.id} back={modal.back || null} />, document.body);

    case "content": {
      const content = data.contents.find((c) => c.id === modal.id);
      title = content?.title || "การบ้านจากอาจารย์";
      wide = true;
      body = content ? <ArticleView content={content} /> : <p>ไม่พบการบ้านนี้ อาจารย์อาจลบไปแล้ว</p>;
      break;
    }
    case "media":
      title = modal.title || "สื่อการสอน";
      body = <MediaViewer item={modal} />;
      wide = true;
      break;
    case "announce":
      title = modal.id ? "แก้ประกาศ" : "ประกาศถึงห้อง";
      body = <AnnounceModal classId={modal.classId} id={modal.id} />;
      break;
    case "image":
      title = "รูปภาพ";
      body = <img className="lightbox-img" src={modal.src} alt={modal.alt || "รูปภาพในแชท"} />;
      wide = true;
      break;
    case "productEdit":
      // แก้ไขสินค้าเต็มจอ ปรับได้ทุกค่าเหมือนตอนปั้นร้าน (แทนฟอร์มเดิมและ "ขายอีกรอบ")
      return createPortal(<ProductPlanEditor id={modal.id} back={modal.back || null} />, document.body);
    case "productForm":
      if (modal.id) return createPortal(<ProductPlanEditor id={modal.id} back={modal.back || null} />, document.body);
      title = "เพิ่มสินค้า";
      body = <ProductFormModal {...modal} />;
      wide = true;
      break;
    case "relist":
      return createPortal(<ProductPlanEditor id={modal.productId} back={modal.back || null} />, document.body);
    case "shopVerify":
      title = "บัญชีรับเงินของร้าน";
      body = <ShopVerifyModal shopId={modal.shopId} />;
      break;
    case "shopForm":
      title = modal.id ? "ตั้งค่าร้าน" : modal.invite ? "เข้าร่วมร้านของเพื่อน" : "เปิดร้านใหม่";
      body = <ShopFormModal {...modal} />;
      break;
    case "addMember":
      title = "ชวนเพื่อนเป็นเจ้าของร้าน";
      body = <AddMemberModal {...modal} />;
      break;
    case "restock":
      title = "เติมของ";
      body = <RestockModal productId={modal.productId} />;
      break;
    case "promoForm":
      title = (modal.id ? "แก้ไข" : "") + (modal.promoType === "voucher" ? "ซื้อครบลด" : "ส่วนลดสินค้า");
      body = <PromoFormModal shopId={modal.shopId} initialType={modal.promoType} />;
      break;
    case "calculator":
      title = "คำนวณจุดคุ้มทุน";
      body = <CalculatorModal />;
      break;
    case "classForm":
      title = modal.id ? "แก้ไขห้องเรียน" : "สร้างห้องเรียน";
      body = <ClassFormModal {...modal} />;
      break;
    case "studentForm":
      title = modal.id ? "จัดการนักเรียน" : "เพิ่มนักเรียน";
      body = <UserFormModal {...modal} teacherMode={true} />;
      break;
    case "userForm":
      title = modal.id ? "แก้ไขสมาชิก" : "เพิ่มสมาชิก";
      body = <UserFormModal {...modal} />;
      break;
    case "contentForm":
      title = modal.id ? "แก้ไขสื่อการสอน / บทความ" : "สื่อการสอน / บทความ";
      body = <ContentFormModal {...modal} />;
      break;
    case "assignForm":
      title = modal.id ? "แก้ไขงาน" : "มอบหมายงาน";
      body = <AssignmentFormModal {...modal} />;
      break;
    case "grade":
      title = "ตรวจงาน";
      body = <GradeModal key={modal.id} {...modal} />;
      break;
    case "join":
      title = "เข้าร่วมห้องเรียน";
      body = <JoinClassModal code={modal.code} />;
      break;
    case "invite":
      title = "ลิงก์เชิญ";
      body = <input aria-label="ลิงก์เชิญ" readOnly value={modal.link} onFocus={(e) => e.target.select()} />;
      break;
    case "passed":
      title = "ยินดีด้วย";
      body = <PassedModal />;
      break;
    case "confirm":
      title = modal.title;
      body = (
        <>
          <p>{modal.body}</p>
          <div className="actions">
            <Button variant="outline" onClick={close}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                modal.action();
                close();
              }}
            >
              {modal.confirmLabel || "ยืนยันลบ"}
            </Button>
          </div>
        </>
      );
      break;
    default:
      return null;
  }
  return (
    <Modal title={title} onClose={close} wide={wide} key={modal.type + (modal.id || modal.to || "")}>
      {body}
    </Modal>
  );
}
