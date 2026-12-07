// components/SetupRoad.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หน้า "ตั้งร้านค้าใหม่": เส้นทาง 3 ช่วง / 6 ขั้น (เปิดร้าน -> วางแผนและลงขาย -> ขายจริงและปรับปรุง)
// เปิดจากปุ่ม "เพิ่มสินค้า" ในร้านของฉัน (เดิมอยู่ในแท็บปั้นร้าน) กดขั้นไหนก็เปิดขั้นนั้นใน setup/
import { Art } from "./Art.jsx";
import { Button, Icon } from "./ui.jsx";
import { setupProgress } from "../lib/setup-flow.js";
import { Q } from "../state/context.js";

const STATE_CHIP = { todo: "gray", need: "red", done: "green", live: "lime" };

/** แถวหนึ่งขั้นของเส้นทาง: ภาพประกอบ + ชื่อ + สถานะ (ใช้ร่วมกับแถวบทความในหน้าบทเรียน) */
export function RoadRow({ art, tint, kicker, title, text, clamp, state = "todo", note, onClick, disabled, current }) {
  return (
    <button type="button" className={"bh-row is-" + state + (current ? " is-current" : "")} onClick={onClick} disabled={disabled}>
      <Art name={art} tint={tint} />
      <span className="bh-row-main">
        {kicker && <span className="bh-kicker">{kicker}</span>}
        <strong>{title}</strong>
        {text && <span className={"bh-line" + (clamp ? " line-clamp-2" : "")}>{text}</span>}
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

/** หน้า "เพิ่มสินค้า" (ตั้งร้านค้าใหม่): เหลือแค่ 6 ขั้นวางแผนและลงขาย เป็นบล็อกแยกใหญ่ ๆ 6 บล็อก
 *  (เอาช่วงที่ 1 เปิดร้าน ช่วงที่ 3 ดูผลการขาย และการ์ดภาพรวมสีม่วงออกตามที่เจ้าของสั่ง v43) */
export function SetupRoad({ shop }) {
  const { user, setModal, openSetup, setTab, setShopTab, closeNewProduct } = Q();
  const flow = setupProgress(user.id);
  const openLoop = () => {
    closeNewProduct();
    setShopTab("insights");
    setTab("shop");
  };

  // ยังไม่มีร้าน: ต้องเปิดร้านก่อน (กรณีนี้ไม่ควรเกิดเพราะเข้าหน้านี้จากร้านของฉัน)
  if (!shop)
    return (
      <div className="sr">
        <Button variant="black full" icon="plus" onClick={() => setModal({ type: "shopForm" })}>
          เปิดร้านก่อนเริ่ม
        </Button>
      </div>
    );

  let cta;
  if (flow.published) cta = { label: "ดูผลการขายในร้านของฉัน", onClick: openLoop };
  else if (flow.started && flow.next) cta = { label: `ทำต่อ ขั้นที่ ${flow.next.index + 1}`, onClick: () => openSetup(flow.next.id) };
  else cta = { label: "เริ่มขั้นที่ 1", onClick: () => openSetup("s-prod") };

  return (
    <div className="sr">
      <ol className="sr-steps">
        {flow.steps.map((step) => {
          const current = !flow.published && flow.next?.id === step.id;
          const done = step.state === "done" || step.state === "live";
          return (
            <li key={step.id}>
              <button
                type="button"
                className={"sr-step is-" + step.state + (current ? " is-current" : "")}
                onClick={() => openSetup(step.id)}
                aria-label={`ขั้นที่ ${step.index + 1} ${step.title} ${step.note}`}
              >
                <span className="sr-art">
                  <Art name={step.art} tint={step.tint} size="lg" />
                  {done && (
                    <span className="sr-tick" aria-hidden="true">
                      <Icon name="check" size={14} />
                    </span>
                  )}
                </span>
                <span className="sr-txt">
                  <span className="sr-k">ขั้นที่ {step.index + 1}</span>
                  <strong>{step.title}</strong>
                  <span className={"status-chip " + (STATE_CHIP[step.state] || "gray")}>{step.note}</span>
                </span>
                <span className="sr-go" aria-hidden="true">
                  <Icon name="chevronRight" size={20} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="sr-cta">
        <Button variant="primary full sr-cta-btn" onClick={cta.onClick}>
          {cta.label}
        </Button>
        {flow.published && (
          <Button variant="outline full" onClick={() => openSetup("s-review")}>
            เปิดแผนของ {flow.name || "สินค้าที่ลงขายแล้ว"}
          </Button>
        )}
      </div>
    </div>
  );
}
