// components/HubBlocks.jsx
// v73: หน้าแรกของแอดมินและครู = 4 บล็อกใหญ่ กดบล็อกแล้วค่อยเปิดรายละเอียด (กดย้อนกลับมาหน้าบล็อก)
import { Art } from "./Art.jsx";
import { Button, Icon } from "./ui.jsx";

/** items: [{ key, label, value, art, tint, badge, wide }] · wide = เต็มแถว */
export function HubBlocks({ items, onOpen }) {
  return (
    <div className="hub-grid">
      {items.map((it) => (
        <button type="button" className={"hub-block" + (it.wide ? " is-wide" : "") + (it.badge > 0 ? " has-badge" : "")} onClick={() => onOpen(it.key)} key={it.key}>
          <Art name={it.art} tint={it.tint} size="sm" />
          <span className="hub-label">{it.label}</span>
          <strong className="hub-value tabular">{it.value}</strong>
          {it.badge > 0 && <b className="hub-badge tabular">{it.badge}</b>}
          <Icon name="chevronRight" size={18} />
        </button>
      ))}
    </div>
  );
}

/** หัวของหน้ารายละเอียด: ← ย้อนกลับ · ชื่อบล็อก · ปุ่มเพิ่ม (ถ้ามี) */
export function HubHead({ title, onBack, action }) {
  return (
    <div className="hub-head">
      <button type="button" className="hub-back" onClick={onBack} aria-label="กลับหน้าหลัก">
        <Icon name="back" size={20} />
      </button>
      <h2>{title}</h2>
      {action && (
        <Button variant="black small" icon="plus" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
