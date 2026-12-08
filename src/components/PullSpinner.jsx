// components/PullSpinner.jsx
// v74: ลากลงเพื่อรีเฟรชแบบ IG: ขีด 8 ขีดค่อย ๆ ขึ้นตามระยะที่ลาก ลากพอแล้วปล่อย = หมุนจนข้อมูลมาครบ
const RAYS = 8;
const READY_AT = 60; // ต้องตรงกับ usePullToRefresh ใน lib/mobile.js

export function PullSpinner({ pull, refreshing }) {
  const shown = refreshing ? RAYS : Math.max(1, Math.round((Math.min(pull, READY_AT) / READY_AT) * RAYS));
  return (
    <div className="ptr2" style={{ height: refreshing ? 56 : Math.max(pull, 0) }} role="status" aria-label={refreshing ? "กำลังอัปเดตข้อมูล" : "ลากลงเพื่ออัปเดต"}>
      <svg
        className={"ptr2-spin" + (refreshing ? " is-spinning" : "")}
        viewBox="0 0 28 28"
        width="28"
        height="28"
        style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }}
        aria-hidden="true"
      >
        {Array.from({ length: RAYS }, (_, i) => (
          <line
            key={i}
            x1="14"
            y1="3.5"
            x2="14"
            y2="8.5"
            transform={`rotate(${i * (360 / RAYS)} 14 14)`}
            style={{ opacity: i < shown ? 0.25 + (0.75 * (i + 1)) / RAYS : 0 }}
          />
        ))}
      </svg>
    </div>
  );
}
