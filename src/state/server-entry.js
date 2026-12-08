// state/server-entry.js
// v78: reducer + migration ตัวเดียวกับแอป ให้เซิร์ฟเวอร์รัน action เอง (npm run build -> db/shared-state.js)
export { Up } from "./reducer.js";
export { Qh, upgradeState } from "./migrate.js";
