// state/reducer.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ACTIVE_ORDER_STATUSES, Ea, PICKUP_TYPES, dmThreadKey, leadDaysOf, readyByDate, shopThreadKey, timeLabel, vl } from "../config/constants.js";
import { cartTotals } from "../lib/pricing.js";

import { canReviewShop, isShopOpen } from "../lib/shop-verify.js";
import { isProductLive, reviewOf, stampPreorder } from "../lib/product-review.js";
import { St, ct, nowMs, withActionContext } from "../utils/format.js";
import { canCoach, shopSnapshot } from "../lib/coaching.js";

/** การเปลี่ยนสถานะออเดอร์ที่อนุญาต: from -> { to: ใครกดได้ }
 *  v51: สั่งแล้วคือซื้อเลย ไม่มียกเลิก/คืนของ · ขั้นของร้าน รับออเดอร์ -> ทำเสร็จ -> ส่งมอบ */
// v79: ผู้ซื้อกด "ยืนยันรับของแล้ว" ได้หลังร้านกด "ทำเสร็จแล้ว" เท่านั้น (เดิมกดได้ตั้งแต่ร้านรับออเดอร์ ทั้งที่ยังไม่ได้ของ)
const TRANSITIONS = {
  awaiting: { confirmed: ["shop"] },
  confirmed: { ready: ["shop"] },
  preparing: { ready: ["shop"] },
  ready: { delivered: ["shop", "buyer"] },
};

export const canChangeOrder = (order, to, side) => Boolean(TRANSITIONS[order.status]?.[to]?.includes(side));

// v90: ออเดอร์ใหม่ไม่มีจุดนัดรับ/เวลา จนกว่าจะยืนยันนัดในแชท
const pickupText = (o) =>
  o.pickup ? `${o.pickupType === "booth" ? "รับที่บูธ " : ""}${o.pickup}${o.time ? ` (${timeLabel(o.time)} น.)` : ""}` : "นัดรับในแชท";

/** Reducer หลักของแอป — ทุก action ที่เปลี่ยนข้อมูลผ่านฟังก์ชันนี้ */
// v73: จด id ที่ลบ ให้เซิร์ฟเวอร์ลบแถวใน Supabase และลบบัญชีเข้าสู่ระบบด้วย (db/supabase.js applyDeletes)
function tomb(a, table, id) {
  a.deletedRecords = [...(a.deletedRecords || []).filter((r) => !(r.table === table && r.id === id)), { table, id, at: ct() }].slice(-200);
}
function untomb(a, table, id) {
  if (a.deletedRecords?.length) a.deletedRecords = a.deletedRecords.filter((r) => !(r.table === table && r.id === id));
}

export function Up(state, action) {
  // Whole state pulled from the server (auto refresh / pull-to-refresh) — already migrated by the caller.
  if (action.type === "REPLACE_STATE") return action.state;
  // v78: id และเวลาที่สร้างใน reducer มาจาก action.__id / __at ทั้งในแอปและที่เซิร์ฟเวอร์ (src/lib/sync.js, db/store.js)
  return withActionContext(action, () => reduce(state, action));
}

function reduce(state, action) {
  const a = structuredClone(state);

  /** สร้างแจ้งเตือน: target = { targetType, targetId, shopId, buyerId, threadKey, peerId } */
  // v81: สินค้าใหม่รอแอดมินตรวจ
  const askAdmins = (p) =>
    a.users
      .filter((u) => u.role === "admin")
      .forEach((u) => notify(u.id, `สินค้ารอตรวจ: ${p.name}`, shopById(p.shopId)?.name || "", "system", { targetType: "productReview", productId: p.id }));
  const notify = (to, title, text, type = "teacher", target = {}) => {
    if (!to) return;
    a.notifications.unshift({ id: St("n"), to, title, text, type, date: ct(), read: false, ...target });
  };
  const studentsOf = (classId) => a.users.filter((u) => u.role === "student" && u.classId === classId);
  const shopById = (id) => a.shops.find((s) => s.id === id);
  const userName = (id) => a.users.find((u) => u.id === id)?.name || "ผู้ใช้";
  /** มีเพื่อนร่วมทีมร้าน (นอกจาก userId) อยู่ห้อง classId ไหม */
  const teammateIn = (shop, userId, classId) => Boolean(classId) && shop.members.some((m) => m !== userId && a.users.find((u) => u.id === m)?.classId === classId);
  const log = (entry) => a.logs.unshift({ id: St("log"), date: ct(), ...entry });
  // v111: ราคา/สต็อกเปลี่ยน = จดประวัติ (logs) + บันทึกการทดลอง (experiments) ให้หน้าสรุปผลและ AI เทียบก่อน-หลังได้
  const recordExperiment = (p, next, reason, actor) => {
    const changes = [];
    for (const [field, label] of [
      ["price", "ราคา"],
      ["stock", "สต็อก"],
    ]) {
      if (next[field] === undefined || p[field] === next[field]) continue;
      log({ shopId: p.shopId, productId: p.id, type: label, before: p[field], after: next[field], reason, actor });
      changes.push({
        field,
        label,
        before: field === "price" ? `${p[field]} บาท` : `${p[field]} ชิ้น`,
        after: field === "price" ? `${next[field]} บาท` : `${next[field]} ชิ้น`,
      });
    }
    if (!changes.length) return;
    if (!Array.isArray(a.experiments)) a.experiments = [];
    let orderedQty = 0;
    let revenue = 0;
    for (const o of a.orders || []) {
      if (o.shopId !== p.shopId || o.status === "cancelled") continue;
      for (const it of o.items || []) {
        if (it.productId !== p.id) continue;
        orderedQty += Number(it.qty || 0);
        revenue += Number(it.qty || 0) * Number(it.price || 0);
      }
    }
    a.experiments.unshift({
      id: St("exp"),
      shopId: p.shopId,
      productId: p.id,
      productName: next.name || p.name,
      createdAt: ct(),
      actor: actor || null,
      changes,
      hypothesis: String(reason || "").trim() || "ปรับแผนการขาย",
      note: "",
      baseline: {
        orderedQty,
        soldQty: orderedQty,
        revenue: Math.round(revenue * 100) / 100,
        views: Number(p.views || 0),
        price: Number(p.price || 0),
        stock: Number(p.stock || 0),
      },
    });
  };

  switch (action.type) {
    case "WISH": {
      const p = a.products.find((x) => x.id === action.id);
      if (!p) return state;
      p.wishedBy = p.wishedBy.includes(action.user) ? p.wishedBy.filter((u) => u !== action.user) : [...p.wishedBy, action.user];
      break;
    }
    case "SHOP_REPORT": {
      // v65: รายงานร้าน → เก็บที่ data.shopReports แจ้งเตือนแอดมิน
      const shop = a.shops.find((x) => x.id === action.item.shopId);
      if (!shop || shop.members.includes(action.item.by)) return state;
      a.shopReports = a.shopReports || [];
      if (a.shopReports.some((r) => r.shopId === shop.id && r.by === action.item.by && r.status === "open")) return state;
      a.shopReports.unshift({ status: "open", date: ct(), ...action.item });
      // v111: รายงานร้านส่งถึงแอดมินอย่างเดียว (ไม่ส่งเข้าแชทของครูแล้ว)
      a.users.filter((u) => u.role === "admin").forEach((u) => notify(u.id, `มีคนรายงานร้าน ${shop.name}`, action.item.reason, "report", { targetType: "shop", shopId: shop.id }));
      break;
    }
    case "SHOP_REPORT_CLOSE": {
      const r = (a.shopReports || []).find((x) => x.id === action.id);
      if (!r) return state;
      r.status = "closed";
      r.closedBy = action.user;
      r.closedAt = ct();
      break;
    }
    case "SHOP_FOLLOW": {
      // ติดตามร้าน: กดซ้ำ = เลิกติดตาม (เก็บรายชื่อผู้ติดตามไว้ที่ shop.followers)
      const shop = a.shops.find((x) => x.id === action.shopId);
      if (!shop) return state;
      const list = shop.followers || [];
      const on = !list.includes(action.user);
      shop.followers = on ? [...list, action.user] : list.filter((u) => u !== action.user);
      if (on) {
        const name = a.users.find((u) => u.id === action.user)?.name || "มีคน";
        shop.members.forEach((m) => notify(m, `${name} ติดตามร้าน ${shop.name}`, "จะเห็นสินค้าใหม่ของร้านคุณ", "follow", { targetType: "shop", shopId: shop.id }));
      }
      break;
    }
    case "VIEW": {
      const p = a.products.find((x) => x.id === action.id);
      if (p) p.views++;
      break;
    }
    case "COMPLETE":
      a.progress[action.user] = [...new Set([...(a.progress[action.user] || []), action.module])];
      break;
    case "GRANT":
      a.progress[action.user] = Ea.map((m) => m.id);
      notify(action.user, "ได้รับเหรียญคู่มือเสริม", "ผู้ดูแลมอบเหรียญสำหรับการสาธิตระบบ", "lesson", { targetType: "lessons" });
      break;

    // ---------------------------------------------------------------- classroom
    case "CONTENT": {
      // โพสต์เดิม = แก้ไข (ไม่แจ้งซ้ำ) / โพสต์ใหม่ = ขึ้นบนสุดของ "การบ้านจากอาจารย์" ในหน้าปั้นร้านของนักเรียนทั้งห้อง
      const existing = a.contents.find((x) => x.id === action.item.id);
      if (existing) {
        Object.assign(existing, action.item);
        break;
      }
      a.contents.unshift({ attachments: [], ...action.item });
      studentsOf(action.item.classId).forEach((s) =>
        notify(s.id, "การบ้านจากอาจารย์ มีโพสต์ใหม่", action.item.title, "teacher", { targetType: "content", targetId: action.item.id }),
      );
      break;
    }
    case "HOMEWORK_SAVE": {
      // การบ้านท้ายการบ้าน: หนึ่งคนต่อหนึ่งการบ้าน ส่งซ้ำ = แก้คำตอบเดิม
      if (!Array.isArray(a.homework)) a.homework = [];
      const it = action.item;
      const old = a.homework.find((h) => h.contentId === it.contentId && h.userId === it.userId);
      if (old) Object.assign(old, it, { id: old.id });
      else {
        a.homework.unshift(it);
        const post = a.contents.find((c) => c.id === it.contentId);
        if (post) notify(a.classes.find((c) => c.id === post.classId)?.teacherId || post.teacherId, "นักเรียนส่งการบ้าน", `${userName(it.userId)} · ${post.title}`, "teacher", { targetType: "content", targetId: post.id });
      }
      break;
    }
    case "CONTENT_DELETE":
      a.contents = a.contents.filter((x) => x.id !== action.id);
      // แจ้งเตือนของโพสต์ที่ลบแล้ว กดไปก็ไม่เจออะไร จึงเอาออกด้วย
      a.notifications = a.notifications.filter((n) => !(n.targetType === "content" && n.targetId === action.id));
      break;
    case "ASSIGN": {
      const existing = a.assignments.find((x) => x.id === action.item.id);
      if (existing) {
        Object.assign(existing, action.item);
        break;
      }
      a.assignments.unshift({ attachments: [], ...action.item });
      studentsOf(action.item.classId).forEach((s) =>
        notify(s.id, "มีงานใหม่จากครู", action.item.title, "teacher", { targetType: "assignment", targetId: action.item.id }),
      );
      break;
    }
    case "ANNOUNCE": {
      // v102: id เดิม = แก้ประกาศ (ไม่แจ้งซ้ำ) · หัวข้อไม่บังคับแล้ว แจ้งเตือนใช้ข้อความต้นแทน
      const old = a.announcements.find((x) => x.id === action.item.id);
      if (old) {
        Object.assign(old, action.item);
        break;
      }
      a.announcements.unshift({ images: [], attachments: [], ...action.item });
      studentsOf(action.item.classId).forEach((s) =>
        notify(s.id, `ประกาศ: ${action.item.title || String(action.item.text || "").slice(0, 40)}`, action.item.text, "teacher", { targetType: "announcement", targetId: action.item.id }),
      );
      break;
    }
    case "ANNOUNCE_DELETE":
      a.announcements = a.announcements.filter((x) => x.id !== action.id);
      a.notifications = a.notifications.filter((n) => !(n.targetType === "announcement" && n.targetId === action.id));
      break;
    case "ASSIGN_DELETE":
      // v102: ลบงานที่สร้างผิด พร้อมงานที่นักเรียนส่งมาและแจ้งเตือนที่ผูกกับงานนี้
      a.assignments = a.assignments.filter((x) => x.id !== action.id);
      a.submissions = a.submissions.filter((x) => x.assignmentId !== action.id);
      a.notifications = a.notifications.filter((n) => !(n.targetType === "assignment" && n.targetId === action.id));
      break;
    case "SUBMIT": {
      const asg = a.assignments.find((x) => x.id === action.item.assignmentId);
      if (!asg) return state;
      a.submissions = a.submissions.filter((x) => !(x.assignmentId === action.item.assignmentId && x.userId === action.item.userId));
      a.submissions.push(action.item);
      notify(a.classes.find((c) => c.id === asg.classId)?.teacherId || asg.teacherId, "นักเรียนส่งงานแล้ว", `${userName(action.item.userId)} \xB7 ${asg.title}`, "submission", {
        targetType: "assignment",
        targetId: asg.id,
      });
      break;
    }
    // งานของนักเรียนแบบ Google Classroom: แนบไฟล์ไว้ก่อน (WORK_SAVE) แล้วค่อยกดส่ง (WORK_TURN_IN) หรือยกเลิกการส่ง (WORK_UNSUBMIT)
    case "WORK_SAVE": {
      const { assignmentId, userId, files, text } = action.item;
      let sub = a.submissions.find((x) => x.assignmentId === assignmentId && x.userId === userId);
      if (!sub) {
        sub = { id: action.item.id, assignmentId, userId, files: [], text: "", turnedIn: false, date: action.item.date };
        a.submissions.push(sub);
      }
      if (sub.turnedIn !== false) return state;
      if (files) sub.files = files;
      if (text !== undefined) sub.text = text;
      break;
    }
    case "WORK_TURN_IN": {
      const asg = a.assignments.find((x) => x.id === action.assignmentId);
      const sub = a.submissions.find((x) => x.assignmentId === action.assignmentId && x.userId === action.userId);
      if (!asg || !sub) return state;
      sub.turnedIn = true;
      sub.date = action.date;
      notify(a.classes.find((c) => c.id === asg.classId)?.teacherId || asg.teacherId, "นักเรียนส่งงานแล้ว", `${userName(sub.userId)} \xB7 ${asg.title}`, "submission", { targetType: "assignment", targetId: asg.id });
      break;
    }
    case "WORK_UNSUBMIT": {
      const sub = a.submissions.find((x) => x.assignmentId === action.assignmentId && x.userId === action.userId);
      if (!sub) return state;
      sub.turnedIn = false;
      break;
    }
    case "GRADE": {
      const sub = a.submissions.find((x) => x.id === action.id);
      if (!sub) return state;
      sub.score = action.score;
      sub.feedback = action.feedback;
      notify(sub.userId, "ครูตรวจงานของเราแล้ว", `${action.score}/100 คะแนน \xB7 ${action.feedback}`, "teacher", {
        targetType: "assignment",
        targetId: sub.assignmentId,
      });
      break;
    }
    case "FEEDBACK": {
      // v85: Coaching Timeline · id ใหม่ = โพสต์คอมเมนต์เพิ่ม (แนบตัวเลขร้าน ณ ตอนนี้) · id เดิม = แก้ข้อความของตัวเอง
      const item = action.item || {};
      const text = String(item.text || "").trim();
      const shop = shopById(item.shopId);
      const actor = a.users.find((u) => u.id === item.teacherId);
      if (!text || !shop || !canCoach(a, actor, shop)) return state;
      const at = a.feedback.findIndex((f) => f.id === item.id);
      if (at >= 0) {
        const f = a.feedback[at];
        if (f.teacherId !== item.teacherId) return state;
        a.feedback[at] = { ...f, text, editedAt: ct() };
        break;
      }
      a.feedback.unshift({ id: item.id, shopId: shop.id, teacherId: item.teacherId, text, date: item.date || ct(), snapshot: shopSnapshot(a, shop.id), readAt: null, readBy: null });
      shop.members.forEach((m) =>
        notify(m, "ครูคอมเมนต์ร้านของเรา", text, "teacher", { targetType: "shop", shopId: shop.id, targetId: "insights" }),
      );
      break;
    }
    case "FEEDBACK_DELETE": {
      const f = a.feedback.find((x) => x.id === action.id);
      const actor = a.users.find((u) => u.id === action.by);
      if (!f || !actor || (f.teacherId !== actor.id && actor.role !== "admin")) return state;
      a.feedback = a.feedback.filter((x) => x.id !== action.id);
      tomb(a, "feedback", action.id);
      break;
    }
    case "FEEDBACK_READ": {
      // ทีมร้านกด "รับทราบแล้ว" = ทุกคอมเมนต์ของร้านที่ยังไม่อ่าน
      const shop = shopById(action.shopId);
      if (!shop || !shop.members.includes(action.user)) return state;
      const unread = a.feedback.filter((f) => f.shopId === shop.id && !f.readAt);
      if (!unread.length) return state;
      const now = ct();
      unread.forEach((f) => Object.assign(f, { readAt: now, readBy: action.user }));
      const teachers = [...new Set(unread.map((f) => f.teacherId).filter(Boolean))];
      const who = a.users.find((u) => u.id === action.user)?.name || "นักเรียน";
      teachers.forEach((t) => notify(t, `${shop.name} รับทราบคอมเมนต์แล้ว`, `${who} กดรับทราบแล้ว`, "system", { targetType: "shop", shopId: shop.id }));
      break;
    }

    // ---------------------------------------------------------------- products
    case "PRODUCT": {
      // v81: สถานะตรวจสินค้าแก้ผ่าน PRODUCT_REVIEW ของแอดมินเท่านั้น
      {
        const { review, reviewReason, reviewedBy, reviewedAt, ...item } = action.item;
        action = { ...action, item };
      }
      untomb(a, "products", action.item.id);
      const p = a.products.find((x) => x.id === action.item.id);
      if (p) {
        recordExperiment(p, action.item, action.reason || "ปรับแผนการขาย", action.user);
        Object.assign(p, action.item);
        // v81: แก้สินค้าที่แอดมินขอให้แก้ → ส่งตรวจใหม่
        if (reviewOf(p) === "rejected") {
          p.review = "pending";
          p.submittedAt = ct();
          askAdmins(p);
        }
      } else {
        a.products.unshift({ active: true, ...action.item, review: "pending", submittedAt: ct(), views: 0, wishBase: 0, wishedBy: [] });
        askAdmins(action.item);
        log({
          shopId: action.item.shopId,
          productId: action.item.id,
          type: "เปิดขาย",
          before: 0,
          after: action.item.stock,
          reason: "เริ่มขายสินค้าใหม่",
          actor: action.user,
        });
      }
      break;
    }
    case "PRODUCT_QUICK": {
      // Inline edit from My Shop (no reason required — logged automatically).
      const p = a.products.find((x) => x.id === action.id);
      if (!p) return state;
      const { review, reviewReason, reviewedBy, reviewedAt, ...patch } = action.patch || {}; // v81: สถานะตรวจแก้ผ่าน PRODUCT_REVIEW เท่านั้น
      if (patch.stock !== undefined) patch.stock = Math.max(0, Math.round(Number(patch.stock) || 0));
      if (patch.price !== undefined) patch.price = Math.max(0, Number(patch.price) || 0);
      for (const [field, label] of [
        ["price", "ราคา"],
        ["stock", "สต็อก"],
      ])
        if (patch[field] !== undefined && patch[field] !== p[field])
          log({ shopId: p.shopId, productId: p.id, type: label, before: p[field], after: patch[field], reason: "ปรับสต็อก/ราคาจากหน้าร้าน", actor: action.user });
      if (patch.active !== undefined && patch.active !== (p.active !== false))
        log({
          shopId: p.shopId,
          productId: p.id,
          type: "สถานะการขาย",
          before: p.active !== false ? 1 : 0,
          after: patch.active ? 1 : 0,
          reason: patch.active ? "เปิดขายจากหน้าร้าน" : "ปิดการขายชั่วคราวจากหน้าร้าน",
          actor: action.user,
        });
      Object.assign(p, patch);
      break;
    }

    // ---------------------------------------------------------------- shops & team
    case "SHOP": {
      // สถานะอนุมัติและข้อมูลยืนยันตัวตนแก้ผ่าน SHOP_VERIFY / SHOP_REVIEW เท่านั้น
      const { approval, verify, ...item } = action.item;
      action = { ...action, item };
      const shop = shopById(action.item.id);
      if (shop) Object.assign(shop, action.item);
      else {
        const members = action.item.members?.length ? action.item.members : [action.user].filter(Boolean);
        // v78: ร้านใหม่ยังเปิดขายไม่ได้จนกว่าครูประจำห้องอนุมัติ (approval "none" = ยังไม่ส่งข้อมูลยืนยันตัวตน)
        // v81: เปิดร้านได้เลย ไม่ต้องรอครู (สินค้าแต่ละชิ้นให้แอดมินตรวจแทน)
        a.shops.push({ ownerId: action.user || members[0] || null, boothLocation: "", openHours: "", ...action.item, members, approval: "approved" });
      }
      break;
    }
    case "SHOP_VERIFY": {
      // นักเรียนส่งข้อมูลยืนยันตัวตน + บัญชีพร้อมเพย์ที่รับเงิน → รอครูอนุมัติ (ร้านปิดขายระหว่างรอ)
      const shop = shopById(action.shopId);
      const v = action.verify || {};
      if (!shop || !shop.members.includes(action.user)) return state;
      // v112: บัญชีรับเงิน = รูป (qrImage) + ข้อความใต้รูป (payNote) · เอาเลขบัญชีออก
      const qrImage = String(v.qrImage || "");
      const payNote = String(v.payNote || "").trim();
      if (!qrImage) return state;
      shop.verify = {
        qrImage,
        payNote,
        submittedBy: action.user,
        submittedAt: ct(),
      };
      // v81: ข้อมูลนี้ใช้รับเงินผ่านพร้อมเพย์เท่านั้น ร้านไม่ต้องรอครูอนุมัติแล้ว
      shop.approval = "approved";
      break;
    }
    case "SHOP_REVIEW": {
      // ครูประจำห้องหรือแอดมินอนุมัติ / ขอให้แก้ข้อมูล
      const shop = shopById(action.shopId);
      const reviewer = a.users.find((u) => u.id === action.user);
      if (!shop || !shop.verify || !canReviewShop(a, reviewer, shop)) return state;
      if (action.approve) {
        shop.approval = "approved";
        shop.verify.reason = "";
      } else {
        if (!String(action.reason || "").trim()) return state;
        shop.approval = "rejected";
        shop.verify.reason = action.reason.trim();
      }
      shop.verify.reviewedBy = action.user;
      shop.verify.reviewedAt = ct();
      shop.members.forEach((m) =>
        notify(
          m,
          action.approve ? `ร้าน ${shop.name} เปิดขายได้แล้ว` : `ครูขอให้แก้ข้อมูลร้าน ${shop.name}`,
          action.approve ? `${userName(action.user)} อนุมัติร้านแล้ว` : shop.verify.reason,
          "system",
          { targetType: "shop", shopId: shop.id },
        ),
      );
      break;
    }
    case "SHOP_INVITE_CODE": {
      // ลิงก์ชวนเป็นเจ้าของร้าน: สร้างรหัสครั้งเดียว ใช้ซ้ำได้
      const shop = shopById(action.shopId);
      if (!shop || /^\d{8}$/.test(shop.inviteCode || "") || !shop.members.includes(action.by)) return state;
      shop.inviteCode = action.code;
      break;
    }
    case "SHOP_JOIN": {
      // เพื่อนกดลิงก์ชวน หรือวางลิงก์ชวน = เข้าร่วมเป็นเจ้าของร้านด้วยกัน
      const shop = a.shops.find((s) => s.inviteCode && s.inviteCode === action.code);
      if (!shop || shop.members.includes(action.user)) return state;
      shop.members.push(action.user);
      shop.members
        .filter((m) => m !== action.user)
        .forEach((m) => notify(m, `${userName(action.user)} เข้าร่วมร้าน ${shop.name}`, "เข้ามาเป็นเจ้าของร้านด้วยกันผ่านลิงก์ชวน", "invite", { targetType: "shop", shopId: shop.id, targetId: "team" }));
      break;
    }
    case "SHOP_MEMBER_ADD": {
      const shop = shopById(action.shopId);
      if (!shop || shop.members.includes(action.userId)) return state;
      if (!shop.members.includes(action.by)) return state;
      shop.members.push(action.userId);
      notify(action.userId, `คุณได้รับเชิญเข้าร่วมทีมร้าน ${shop.name}`, `${userName(action.by)} ชวนคุณมาช่วยขาย`, "invite", {
        targetType: "shop",
        shopId: shop.id,
        targetId: "team",
      });
      break;
    }
    case "SHOP_MEMBER_REMOVE": {
      const shop = shopById(action.shopId);
      if (!shop || !shop.members.includes(action.userId)) return state;
      const leaving = action.userId === action.by;
      const isOwner = (shop.ownerId || shop.members[0]) === action.by;
      if (!leaving && !isOwner) return state;
      if (shop.members.length <= 1) return state; // a shop always keeps at least one member
      shop.members = shop.members.filter((m) => m !== action.userId);
      if (shop.ownerId === action.userId) shop.ownerId = shop.members[0];
      if (leaving) notify(shop.ownerId, "สมาชิกออกจากร้าน", `${userName(action.userId)} ออกจากทีมร้าน ${shop.name}`, "system", { targetType: "shop", shopId: shop.id, targetId: "team" });
      else notify(action.userId, "คุณถูกนำออกจากทีมร้าน", shop.name, "system", { targetType: "shop", shopId: shop.id });
      break;
    }

    // v139: ลบร้าน: เจ้าของร้าน (ผู้สร้าง) หรือแอดมินเท่านั้น · สินค้าลบจริง โปรโมชันปิด
    //   ตัวร้านเป็น "ลบแล้ว" (deleted + ไม่มีสมาชิก) ไม่ลบแถวจริง เพราะใน Supabase ลบแถวร้านแล้วออเดอร์เก่าจะหายตาม (ON DELETE CASCADE)
    case "DELETE_SHOP": {
      const shop = shopById(action.shopId);
      if (!shop || shop.deleted) return state;
      const actor = a.users.find((u) => u.id === action.by);
      const isOwner = (shop.ownerId || shop.members[0]) === action.by;
      if (!isOwner && actor?.role !== "admin") return state;
      a.products.filter((p) => p.shopId === shop.id).forEach((p) => tomb(a, "products", p.id));
      a.products = a.products.filter((p) => p.shopId !== shop.id);
      (a.promotions || []).filter((pr) => pr.shopId === shop.id).forEach((pr) => Object.assign(pr, { deleted: true, active: false }));
      shop.members.filter((m) => m !== action.by).forEach((m) => notify(m, "ร้านถูกลบแล้ว", `${userName(action.by)} ลบร้าน ${shop.name}`, "system", { targetType: "shop" }));
      Object.assign(shop, { deleted: true, deletedAt: ct(), deletedBy: action.by, members: [], inviteCode: null, paused: true });
      break;
    }
    // v139: รีเซ็ตรหัสเชิญ (สมาชิกร้าน) รหัสเก่าใช้ไม่ได้อีก
    case "SHOP_INVITE_RESET": {
      const shop = shopById(action.shopId);
      if (!shop || !shop.members.includes(action.by) || !/^\d{8}$/.test(action.code || "")) return state;
      shop.inviteCode = action.code;
      break;
    }

    // ---------------------------------------------------------------- orders
    case "ORDER": {
      // New shape: { user, groups: [{ shopId, items:[{productId, qty}], pickupType, pickup, time, promoCode }] }
      // Legacy shape: { user, cart, pickup, time }
      let groups = action.groups;
      if (!groups && action.cart) {
        const byShop = {};
        for (const it of action.cart) {
          const p = a.products.find((x) => x.id === it.productId);
          if (p) (byShop[p.shopId] ??= []).push(it);
        }
        groups = Object.entries(byShop).map(([shopId, items]) => ({ shopId, items, pickupType: "meetup", pickup: action.pickup, time: action.time }));
      }
      if (!groups?.length) return state;

      // Validate everything first so a multi-shop checkout is all-or-nothing.
      const need = new Map();
      for (const g of groups) {
        const shop = shopById(g.shopId);
        if (!shop || shop.members.includes(action.user) || !isShopOpen(shop)) return state;
        // v52: จ่ายผ่าน QR พร้อมเพย์ต้องแนบสลิปมาด้วย
        // v92: ต้องโอนพร้อมเพย์และแนบสลิปเท่านั้น (ไม่มีเงินสดตอนรับของแล้ว)
        if (g.payment?.method !== "promptpay" || !(shop.verify?.promptpay || shop.verify?.qrImage) || !g.payment.slipUrl) return state;
        if (!PICKUP_TYPES[g.pickupType]) return state;
        if (!g.items?.length) return state;
        for (const it of g.items) {
          if (!Number.isInteger(it.qty) || it.qty < 1) return state;
          const p = a.products.find((x) => x.id === it.productId);
          if (!p || p.shopId !== g.shopId || !isProductLive(p)) return state;
          need.set(p.id, (need.get(p.id) || 0) + it.qty);
        }
      }
      for (const [productId, qty] of need) if (a.products.find((x) => x.id === productId).stock < qty) return state;

      // v79: โปรซื้อครบนับรวมทุกออเดอร์ของร้านเดียวกันในตะกร้านี้ (lib/pricing.js cartTotals)
      const allTotals = cartTotals(a, groups, nowMs());
      const counted = new Set(); // นับการใช้โปรครั้งเดียวต่อการสั่งซื้อ
      for (const [gi, g] of groups.entries()) {
        const payShop = shopById(g.shopId);
        const totals = allTotals[gi];
        const order = {
          id: St("order"),
          buyer: action.user,
          shopId: g.shopId,
          items: totals.lines.map((l) => ({
            productId: l.productId,
            name: l.product.name,
            price: l.price,
            originalPrice: l.originalPrice,
            cost: l.product.cost ?? null,
            qty: l.qty,
          })),
          status: "awaiting",
          pickupType: g.pickupType,
          pickup: String(g.pickup).trim(),
          time: String(g.time).trim(),
          subtotal: totals.subtotal,
          discountAmount: totals.discountAmount,
          voucherId: totals.voucher?.id || null,
          promoCode: totals.codePromo?.code || null,
          total: totals.total,
          payment:
            g.payment?.method === "promptpay"
              ? { method: "promptpay", status: "slip_sent", slipUrl: g.payment.slipUrl, amount: totals.total, payTo: payShop.verify.promptpay || "", payName: payShop.verify.payName || "", payQr: payShop.verify.qrImage || "", payNote: payShop.verify.payNote || "", slipAt: ct() }
              : { method: "cash", status: "cash" },
          date: ct(),
          history: [{ status: "awaiting", by: action.user, date: ct() }],
        };
        // Longest preparation time among the items decides when the order can be handed over.
        const leadDays = Math.max(0, ...totals.lines.map((l) => leadDaysOf(l.product)));
        if (leadDays > 0) {
          order.leadDays = leadDays;
          order.readyBy = readyByDate(leadDays, new Date(nowMs()));
        }
        for (const l of totals.lines) l.product.stock -= l.qty;
        for (const promo of [totals.voucher, totals.codePromo].filter(Boolean)) {
          if (counted.has(promo.id)) continue;
          counted.add(promo.id);
          const stored = a.promotions.find((p) => p.id === promo.id);
          if (stored) stored.usedCount = (Number(stored.usedCount) || 0) + 1;
        }
        a.orders.unshift(order);
        const shop = shopById(g.shopId);
        const target = { targetType: "order", targetId: order.id, shopId: g.shopId, buyerId: action.user };
        const paid = order.payment.method === "promptpay";
        shop.members.forEach((m) => notify(m, paid ? "มีคำสั่งซื้อใหม่ ตรวจสลิปด้วย" : "มีคำสั่งซื้อใหม่", `${userName(action.user)} \xB7 ${Number(order.total)} บาท \xB7 ${pickupText(order)}`, "order", target));
        notify(action.user, "ส่งคำสั่งซื้อแล้ว", `${shop.name} \xB7 ${paid ? "รอร้านตรวจยอดเงิน" : "รอร้านค้ายืนยัน"}`, "order", target);
      }
      break;
    }
    case "PAY_CHECK": {
      // ร้านตรวจยอดในแอปธนาคารแล้ว: received = เงินเข้าแล้ว (รับออเดอร์เลย) / ไม่เข้า = แจ้งผู้ซื้อให้แนบสลิปใหม่
      const order = a.orders.find((o) => o.id === action.id);
      const shop = shopById(order?.shopId);
      if (!order || order.status !== "awaiting" || order.payment?.method !== "promptpay" || !shop?.members.includes(action.user)) return state;
      const target = { targetType: "order", targetId: order.id, shopId: order.shopId, buyerId: order.buyer };
      if (action.received) {
        order.payment.status = "paid";
        order.payment.paidAt = ct();
        order.payment.checkedBy = action.user;
        order.status = "confirmed";
        order.updatedAt = ct();
        (order.history ||= []).push({ status: "confirmed", by: action.user, date: ct(), note: "ได้รับเงินแล้ว" });
        notify(order.buyer, "ร้านตรวจสอบยอดเงินเรียบร้อย รับออเดอร์แล้ว", `${shop.name} \xB7 ${pickupText(order)}`, "order", target);
      } else {
        order.payment.status = "not_received";
        order.payment.checkedBy = action.user;
        notify(order.buyer, "ร้านยังไม่เห็นเงินเข้า", `${shop.name} \xB7 เช็กการโอนอีกครั้ง แล้วแนบสลิปใหม่ หรือทักแชทร้าน`, "order", target);
      }
      break;
    }
    case "PAY_SLIP": {
      // ผู้ซื้อแนบสลิปใหม่หลังร้านแจ้งว่าเงินยังไม่เข้า
      const order = a.orders.find((o) => o.id === action.id);
      if (!order || order.buyer !== action.user || order.status !== "awaiting" || order.payment?.method !== "promptpay" || !action.slipUrl) return state;
      order.payment.slipUrl = action.slipUrl;
      order.payment.status = "slip_sent";
      order.payment.slipAt = ct();
      const shop = shopById(order.shopId);
      shop?.members.forEach((m) => notify(m, "ผู้ซื้อแนบสลิปใหม่", `${userName(order.buyer)} \xB7 ${Number(order.total)} บาท`, "order", { targetType: "order", targetId: order.id, shopId: order.shopId, buyerId: order.buyer }));
      break;
    }
    case "DELIVER":
      // v79: action เก่า · ต้องผ่านกติกาเดียวกับ ORDER_STATUS (เดิมข้ามการตรวจสิทธิ์ ใครส่งมาก็ปิดออเดอร์คนอื่นได้)
      return reduce(state, { ...action, type: "ORDER_STATUS", status: "delivered" });
    case "ORDER_STATUS": {
      const order = a.orders.find((o) => o.id === action.id);
      if (!order) return state;
      const shop = shopById(order.shopId);
      const side = shop?.members.includes(action.user) ? "shop" : order.buyer === action.user ? "buyer" : null;
      const allowed = side && canChangeOrder(order, action.status, side);
      if (!allowed) return state;
      // ออเดอร์ที่จ่ายผ่านพร้อมเพย์ ร้านต้องยืนยันว่าเงินเข้าก่อน (PAY_CHECK) ถึงจะรับออเดอร์ได้
      if (order.status === "awaiting" && order.payment?.method === "promptpay" && order.payment.status !== "paid") return state;
      // v112: ร้านต้องมีนัดรับที่ยืนยันแล้วก่อนจึงจะกด "ส่งมอบแล้ว" ได้ (ผู้ซื้อยืนยันรับเองได้ตามปกติ)
      if (action.status === "delivered" && side === "shop" && order.status === "ready") {
        const tk = shopThreadKey(order.shopId, order.buyer);
        if (!(a.chatAppointments || []).some((x) => x.threadKey === tk && x.confirmed)) return state;
      }
      order.status = action.status;
      order.updatedAt = ct();
      (order.history ||= []).push({ status: action.status, by: action.user, date: ct() });
      const target = { targetType: "order", targetId: order.id, shopId: order.shopId, buyerId: order.buyer };
      const notifyShop = (title, text) => shop?.members.filter((m) => m !== action.user).forEach((m) => notify(m, title, text, "order", target));
      switch (action.status) {
        case "confirmed":
          notify(order.buyer, "ร้านรับออเดอร์แล้ว", `${shop?.name} \xB7 ${pickupText(order)}`, "order", target);
          break;
        case "preparing":
          notify(order.buyer, "ร้านกำลังเตรียมสินค้าให้คุณ", shop?.name, "order", target);
          break;
        case "ready":
          notify(order.buyer, order.pickup ? `ร้านทำเสร็จแล้ว รับได้ที่ ${order.pickup} (${timeLabel(order.time)} น.)` : "ร้านทำเสร็จแล้ว นัดรับกับร้านในแชทได้เลย", shop?.name, "order", target);
          break;
        case "delivered":
          if (side === "buyer") notifyShop("ผู้ซื้อยืนยันรับของแล้ว", `${userName(order.buyer)} \xB7 ออเดอร์เสร็จสมบูรณ์`);
          else notify(order.buyer, "ส่งมอบแล้ว", `${shop?.name} \xB7 แวะเขียนรีวิวให้ร้านได้เลย`, "order", target);
          break;
        case "cancelled":
          // Return stock and the promo-code usage.
          for (const it of order.items) {
            const p = a.products.find((x) => x.id === it.productId);
            if (p) p.stock += it.qty;
          }
          for (const code of [order.promoCode].filter(Boolean)) {
            const promo = a.promotions.find((p) => p.shopId === order.shopId && p.type === "code" && p.code === code);
            if (promo) promo.usedCount = Math.max(0, (Number(promo.usedCount) || 0) - 1);
          }
          if (side === "buyer") notifyShop("ผู้ซื้อยกเลิกคำสั่งซื้อ", `${userName(order.buyer)} \xB7 คืนสต็อกแล้ว`);
          else notify(order.buyer, "ร้านยกเลิกคำสั่งซื้อ", shop?.name, "order", target);
          break;
      }
      break;
    }

    // ---------------------------------------------------------------- reviews & chat
    case "REVIEW": {
      const existing = a.reviews.find((r) => r.productId === action.item.productId && r.userId === action.item.userId);
      existing ? Object.assign(existing, action.item) : a.reviews.unshift(action.item);
      const product = a.products.find((p) => p.id === action.item.productId);
      shopById(product?.shopId)?.members.forEach((m) =>
        notify(m, "มีรีวิวใหม่ให้ร้านของเรา", `${action.item.rating} ดาว \xB7 ${action.item.text}`, "review", {
          targetType: "review",
          shopId: product.shopId,
        }),
      );
      break;
    }
    case "MESSAGE": {
      const m = { kind: "text", ...action.item };
      if (!m.threadKey) m.threadKey = m.shopId ? shopThreadKey(m.shopId, m.buyerId) : dmThreadKey(m.from, m.to);
      a.messages.push(m);
      const preview = m.imageUrl ? "ส่งรูปภาพ" : m.text;
      if (m.shopId) {
        const shop = shopById(m.shopId);
        const target = { targetType: "chat", shopId: m.shopId, buyerId: m.buyerId, threadKey: m.threadKey };
        if (m.from === m.buyerId) shop?.members.forEach((member) => notify(member, `ลูกค้าทักร้าน ${shop.name}`, `${userName(m.from)}: ${preview}`, "message", target));
        else notify(m.buyerId, `ข้อความจาก ${shop?.name}`, preview, "message", target);
      } else {
        notify(m.to, `ข้อความจาก ${userName(m.from)}`, preview, "message", { targetType: "chat", threadKey: m.threadKey, peerId: m.from });
      }
      break;
    }
    case "APPOINTMENT_SET": {
      const { threadKey, shopId, buyerId, location, time, user } = action;
      if (!String(location || "").trim() || !String(time || "").trim()) return state;
      // v112: ห้องแชทต้องมีผู้ซื้อเสมอ (กันข้อความนัดรับหลุดไปห้อง shop:x:null)
      if (!shopId || !buyerId || threadKey !== shopThreadKey(shopId, buyerId)) return state;
      const appt = a.chatAppointments.find((x) => x.threadKey === threadKey);
      const next = { threadKey, shopId, buyerId, location: location.trim(), time: time.trim(), proposedBy: user, confirmed: false, confirmedBy: null, updatedAt: ct() };
      appt ? Object.assign(appt, next) : a.chatAppointments.push({ id: St("appt"), ...next });
      a.messages.push({
        id: St("msg"),
        threadKey,
        shopId,
        buyerId,
        from: user,
        senderName: userName(user),
        kind: "system",
        appt: "proposal", // v111: แชทแสดงเป็นการ์ดนัดรับ มีปุ่มยืนยันให้อีกฝ่าย
        to: user === buyerId ? shopById(shopId)?.members.find((m) => m !== user) || null : buyerId,
        text: `เสนอนัดรับ: ${location.trim()} \xB7 ${timeLabel(time.trim())} น.`,
        date: ct(),
      });
      const shop = shopById(shopId);
      const target = { targetType: "chat", shopId, buyerId, threadKey };
      if (user === buyerId) shop?.members.forEach((member) => notify(member, "ลูกค้าเสนอจุดนัดรับใหม่", `${location} \xB7 ${timeLabel(time)} น.`, "message", target));
      else notify(buyerId, `${shop?.name} เสนอจุดนัดรับใหม่`, `${location} \xB7 ${timeLabel(time)} น.`, "message", target);
      break;
    }
    case "APPOINTMENT_CONFIRM": {
      let appt = a.chatAppointments.find((x) => x.threadKey === action.threadKey);
      // v111: ยังไม่มีใครเสนอนัดในแชท แต่ผู้ซื้อเลือกจุดรับไว้ตอนสั่ง → ร้านยืนยันจุดรับของออเดอร์นั้นได้เลย
      if (!appt && action.shopId && action.buyerId) {
        const ord = a.orders.find((o) => o.shopId === action.shopId && o.buyer === action.buyerId && ACTIVE_ORDER_STATUSES.includes(o.status) && o.pickup);
        if (!ord) return state;
        appt = { id: St("appt"), threadKey: action.threadKey, shopId: action.shopId, buyerId: action.buyerId, location: ord.pickup, time: ord.time || "", proposedBy: action.buyerId, confirmed: false, confirmedBy: null, updatedAt: ct() };
        a.chatAppointments.push(appt);
      }
      if (!appt || appt.confirmed) return state;
      // Only the other side may confirm (buyer <-> any shop member).
      const sideOf = (uid) => (uid === appt.buyerId ? "buyer" : shopById(appt.shopId)?.members.includes(uid) ? "shop" : null);
      const confirmer = sideOf(action.user);
      if (!confirmer || confirmer === sideOf(appt.proposedBy)) return state;
      appt.confirmed = true;
      appt.confirmedBy = action.user;
      appt.updatedAt = ct();
      const shop = shopById(appt.shopId);
      a.orders
        .filter((o) => o.shopId === appt.shopId && o.buyer === appt.buyerId && ACTIVE_ORDER_STATUSES.includes(o.status))
        .forEach((o) => {
          o.pickup = appt.location;
          o.time = appt.time;
          o.pickupType = shop && appt.location === shop.boothLocation ? "booth" : "meetup";
          o.updatedAt = ct();
        });
      a.messages.push({
        id: St("msg"),
        threadKey: appt.threadKey,
        shopId: appt.shopId,
        buyerId: appt.buyerId,
        from: action.user,
        senderName: userName(action.user),
        kind: "system",
        appt: "confirmed",
        to: action.user === appt.buyerId ? appt.proposedBy : appt.buyerId,
        text: `ยืนยันนัดรับแล้ว: ${appt.location}${appt.time ? ` \xB7 ${timeLabel(appt.time)} น.` : ""}`,
        date: ct(),
      });
      notify(appt.proposedBy, "ยืนยันนัดรับแล้ว", `${appt.location} \xB7 ${timeLabel(appt.time)} น.`, "message", {
        targetType: "chat",
        shopId: appt.shopId,
        buyerId: appt.buyerId,
        threadKey: appt.threadKey,
      });
      break;
    }
    case "READ":
      a.notifications.filter((n) => n.to === action.user).forEach((n) => (n.read = true));
      break;
    case "READ_ONE": {
      const n = a.notifications.find((x) => x.id === action.id);
      if (!n || n.read) return state;
      n.read = true;
      break;
    }
    case "READ_SYSTEM":
      // ห้อง "แจ้งเตือนจากระบบ" ในแชท: เปิดแล้วถือว่าอ่านแจ้งเตือนที่ไม่ใช่ข้อความแชททั้งหมด
      a.notifications.filter((n) => n.to === action.user && !n.read && n.type !== "message").forEach((n) => (n.read = true));
      break;
    case "READ_THREAD":
      a.notifications
        .filter((n) => n.to === action.user && !n.read && n.type === "message" && n.threadKey === action.threadKey)
        .forEach((n) => (n.read = true));
      break;

    // ---------------------------------------------------------------- promotions
    case "PROMO_SAVE": {
      const existing = a.promotions.find((p) => p.id === action.item.id);
      const isNew = !existing;
      existing ? Object.assign(existing, action.item) : a.promotions.unshift({ usedCount: 0, active: true, createdAt: ct(), createdBy: action.user, ...action.item });
      if (isNew && action.broadcast) {
        const shop = shopById(action.item.shopId);
        a.users
          .filter((u) => u.role === "student" && !shop?.members.includes(u.id))
          .forEach((u) => notify(u.id, `${shop?.name}: ${action.item.title}`, action.summary || "มีโปรโมชันใหม่จากร้านในโรงเรียน", "promo", { targetType: "shop", shopId: action.item.shopId }));
      }
      break;
    }
    case "PROMO_TOGGLE": {
      const promo = a.promotions.find((p) => p.id === action.id);
      if (!promo) return state;
      promo.active = promo.active === false;
      break;
    }
    case "PROMO_DELETE": {
      const promo = a.promotions.find((p) => p.id === action.id);
      if (!promo) return state;
      promo.deleted = true;
      promo.active = false;
      break;
    }

    // ---------------------------------------------------------------- admin & users
    case "CLASS": {
      untomb(a, "classes", action.item.id);
      const c = a.classes.find((x) => x.id === action.item.id);
      c ? Object.assign(c, action.item) : a.classes.push(action.item);
      break;
    }
    case "CLASS_REMOVE_STUDENT": {
      // v74: ครูนำนักเรียนที่เข้าห้องผิดออก (บัญชีและร้านยังอยู่ · ร้านเดี่ยวของนักเรียนออกจากห้องด้วย)
      const cls = a.classes.find((c) => c.id === action.classId);
      const student = a.users.find((u) => u.id === action.user && u.role === "student");
      if (!cls || !student || student.classId !== cls.id) return state;
      student.classId = null;
      // v79: ร้านกลุ่มออกจากห้องด้วย ถ้าไม่เหลือเพื่อนในทีมอยู่ห้องนี้แล้ว
      a.shops.filter((s) => s.classId === cls.id && s.members.includes(student.id) && !teammateIn(s, student.id, cls.id)).forEach((s) => (s.classId = null));
      notify(student.id, "ครูนำคุณออกจากห้องเรียน", cls.name, "system", { targetType: "lessons" });
      break;
    }
    case "JOIN": {
      const code = action.code.trim().split("join=").pop().split("&")[0].toUpperCase();
      const cls = a.classes.find((c) => c.code === code);
      const user = a.users.find((u) => u.id === action.user);
      if (!cls || !user || user.role !== "student") return state;
      if (user.classId === cls.id) return state;
      const from = user.classId;
      user.classId = cls.id;
      // v79: ร้านของนักเรียน (รวมร้านกลุ่ม) ย้ายตามมา เมื่อยังไม่มีห้อง หรือไม่เหลือเพื่อนในทีมอยู่ห้องเดิมแล้ว
      const moved = a.shops.filter((s) => s.members.includes(user.id) && s.classId !== cls.id && (!s.classId || (s.classId === from && !teammateIn(s, user.id, from))));
      moved.forEach((s) => (s.classId = cls.id));
      notify(user.id, "เข้าร่วมห้องเรียนแล้ว", cls.name, "system", { targetType: "lessons" });
      // v79: ครูประจำห้องรู้ว่ามีนักเรียนเข้าห้อง (นำออกได้ถ้าเข้าผิดห้อง) และเห็นร้านที่รออนุมัติซึ่งย้ายมาด้วย
      if (cls.teacherId) {
        notify(cls.teacherId, `${user.name} เข้าห้อง ${cls.name}`, "ถ้าเข้าห้องผิด นำออกได้ที่บล็อกนักเรียน", "system", { targetType: "classroom", classId: cls.id, section: "students" });
      }
      break;
    }
    case "TEACHER_REVIEW": {
      // v55: แอดมินอนุมัติ / ไม่อนุมัติ ครูที่สมัครเอง
      const admin = a.users.find((u) => u.id === action.by);
      const t = a.users.find((u) => u.id === action.id && u.role === "teacher");
      if (!t || admin?.role !== "admin") return state;
      t.approval = action.approve ? "approved" : "rejected";
      t.reviewedBy = action.by;
      t.reviewedAt = ct();
      break;
    }
    case "USER": {
      untomb(a, "users", action.item.id);
      // v111: รหัสผ่านเปลี่ยนได้ทางเซิร์ฟเวอร์ (/api/auth/*) เท่านั้น ไม่รับจาก action
      const { authPassword, authUsername, ...item } = action.item;
      const u = a.users.find((x) => x.id === item.id);
      u ? Object.assign(u, item) : (a.users.push(item), (a.progress[item.id] = []));
      break;
    }
    case "DELETE_USER": {
      if (action.id === "admin1" || a.classes.some((c) => c.teacherId === action.id)) return state;
      a.users = a.users.filter((u) => u.id !== action.id);
      a.shops.forEach((s) => {
        s.members = s.members.filter((m) => m !== action.id);
        if (s.ownerId === action.id) s.ownerId = s.members[0] || null;
        // v111: ร้านที่ไม่เหลือสมาชิก = ปิดการขายสินค้าทั้งหมด (ไม่ให้เป็นร้านผีที่ยังรับออเดอร์)
        if (!s.members.length) a.products.forEach((p) => p.shopId === s.id && (p.active = false));
      });
      delete a.progress[action.id];
      tomb(a, "users", action.id);
      break;
    }
    case "DELETE_CLASS":
      a.classes = a.classes.filter((c) => c.id !== action.id);
      a.users.forEach((u) => u.classId === action.id && (u.classId = null));
      a.shops.forEach((s) => s.classId === action.id && (s.classId = null));
      tomb(a, "classes", action.id);
      break;
    case "DELETE_PRODUCT": {
      const p = a.products.find((x) => x.id === action.id);
      if (!p) return state;
      a.products = a.products.filter((x) => x.id !== action.id);
      a.reviews = a.reviews.filter((r) => r.productId !== action.id);
      if (Array.isArray(a.promotions)) {
        a.promotions.forEach((pr) => {
          if (Array.isArray(pr.productIds) && pr.productIds.includes(action.id)) {
            pr.productIds = pr.productIds.filter((pid) => pid !== action.id);
          }
        });
      }
      tomb(a, "products", action.id);
      break;
    }
    case "MOCK": {
      const p = a.products.find((x) => x.id === action.productId);
      if (!p || p.stock < 1) return state;
      p.stock--;
      a.orders.unshift({
        id: St("demo"),
        buyer: "student2",
        shopId: p.shopId,
        items: [{ productId: p.id, name: p.name, price: p.price, cost: p.cost ?? null, qty: 1 }],
        status: "delivered",
        pickupType: "meetup",
        pickup: vl[0],
        time: "12:00",
        subtotal: p.price,
        discountAmount: 0,
        total: p.price,
        date: ct(),
        demo: true,
      });
      a.reviews.unshift({ id: St("r"), productId: p.id, userId: "student2", rating: 5, text: "[ข้อมูลทดลอง] สินค้าดี นัดรับสะดวก", date: ct() });
      break;
    }

    // ---------------------------------------------------------------- ปั้นร้าน -> สินค้า + รอบขาย
    case "PRODUCT_REVIEW": {
      // v81: แอดมินตรวจสินค้าที่ลงใหม่ อนุมัติ = ขึ้นตลาดนัด · ไม่อนุมัติต้องบอกว่าให้แก้อะไร
      const p = a.products.find((x) => x.id === action.productId);
      const admin = a.users.find((u) => u.id === action.user);
      if (!p || admin?.role !== "admin" || reviewOf(p) !== "pending") return state;
      const shop = shopById(p.shopId);
      const members = shop?.members || [];
      if (action.approve) {
        p.review = "approved";
        p.reviewReason = "";
        // ผ่านบททดสอบ: คนที่ลงขายสินค้านี้จากปั้นร้าน ได้ผ่านครั้งแรก
        const by = (a.sellingRounds || []).find((r) => r.productId === p.id)?.setup?.by;
        (by ? [by] : members).forEach((id) => {
          const u = a.users.find((x) => x.id === id);
          if (u && u.role === "student" && !u.setupPassed) u.setupPassed = ct();
        });
        // v82: รับจองเริ่มนับวันตั้งแต่วันที่อนุมัติ
        (a.sellingRounds || []).filter((r) => r.productId === p.id && r.status === "active").forEach((r) => stampPreorder(r, nowMs()));
        members.forEach((m) => notify(m, "สินค้าขึ้นตลาดนัดแล้ว", `${p.name} ผ่านการตรวจแล้ว`, "system", { targetType: "shop", shopId: p.shopId, targetId: "inventory" }));
      } else {
        const reason = String(action.reason || "").trim();
        if (!reason) return state;
        p.review = "rejected";
        p.reviewReason = reason;
        members.forEach((m) => notify(m, `แอดมินขอให้แก้ ${p.name}`, reason, "system", { targetType: "shop", shopId: p.shopId, targetId: "inventory" }));
      }
      p.reviewedBy = action.user;
      p.reviewedAt = ct();
      break;
    }
    case "SETUP_PUBLISH": {
      // กด "ลงขาย" จากปั้นร้าน: สร้าง (หรืออัปเดต) สินค้าและรอบขายพร้อมกัน
      // รอบขายเก็บแผนและการตัดสินใจทุกข้อไว้ใน round.setup เพื่อให้ Learning Loop ย้อนกลับมาเทียบกับผลขายจริงได้
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const { round } = action;
      if (!action.product || !round) return state;
      const { review, reviewReason, reviewedBy, reviewedAt, ...product } = action.product;
      const p = a.products.find((x) => x.id === product.id);
      if (p) {
        recordExperiment(p, product, "แก้แผนจากปั้นร้าน", action.user);
        Object.assign(p, product);
        // แอดมินเคยขอให้แก้ → แก้แล้วส่งตรวจใหม่
        if (reviewOf(p) === "rejected") {
          p.review = "pending";
          p.submittedAt = ct();
          askAdmins(p);
        }
      } else {
        // v81: ลงขายใหม่ = รอแอดมินตรวจก่อนขึ้นตลาดนัด
        a.products.unshift({ active: true, views: 0, wishBase: 0, wishedBy: [], ...product, review: "pending", submittedAt: ct() });
        askAdmins(product);
        log({ shopId: product.shopId, productId: product.id, type: "เปิดขาย", before: 0, after: product.stock, reason: "ลงขายจากปั้นร้าน", actor: action.user });
      }
      const r = a.sellingRounds.find((x) => x.id === round.id);
      // v82: แก้แผนรับจองของรอบที่เปิดอยู่แล้ว = เก็บวันเปิดเดิม คิดวันปิด/นัดรับใหม่
      const openDate = r?.preorderPlan?.openDate || null;
      if (r) {
        // แก้แผนของรอบเดิม: เก็บ snapshot ตั้งต้น ผลจริง และแผนรอบถัดไปที่บันทึกไว้
        const keep = { roundNo: r.roundNo, status: r.status, startedAt: r.startedAt, closedAt: r.closedAt, initialSnapshot: r.initialSnapshot, actuals: r.actuals, nextExperiment: r.nextExperiment, aiCoach: r.aiCoach, archivedOrders: r.archivedOrders };
        Object.assign(r, round, keep);
      } else a.sellingRounds.push(round);
      const live = a.sellingRounds.find((x) => x.id === round.id);
      if (live?.preorderPlan && openDate) live.preorderPlan.openDate = openDate;
      if (reviewOf(a.products.find((x) => x.id === product.id)) === "approved") stampPreorder(live, nowMs());
      break;
    }

    // ---------------------------------------------------------------- learning loop rounds
    case "ROUND_CREATE": {
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      if (!action.round) return state;
      a.sellingRounds.push(action.round);
      break;
    }
    case "ROUND_RECORD_ACTUALS": {
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const r = a.sellingRounds.find((x) => x.id === action.roundId);
      if (!r) return state;
      r.actuals = {
        ...(r.actuals || {}),
        producedQty: action.actuals.producedQty ?? null,
        leftoverQty: action.actuals.leftoverQty ?? null,
        actualTotalCost: action.actuals.actualTotalCost ?? null,
        missedDemandCount: action.actuals.missedDemandCount ?? null,
        note: String(action.actuals.note || "").trim(),
        updatedAt: ct(),
      };
      break;
    }
    case "ROUND_SAVE_AI_COACH": {
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const r = a.sellingRounds.find((x) => x.id === action.roundId);
      if (!r) return state;
      r.aiCoach = action.aiCoach || null;
      break;
    }
    case "ROUND_SAVE_EXPERIMENT": {
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const r = a.sellingRounds.find((x) => x.id === action.roundId);
      if (!r) return state;
      const now = ct();
      const exp = {
        focus: action.experiment.focus || null,
        plannedPrice: action.experiment.plannedPrice ?? null,
        plannedQty: action.experiment.plannedQty ?? null,
        plannedBottleneckFix: String(action.experiment.plannedBottleneckFix || "").trim(),
        reason: String(action.experiment.reason || "").trim(),
        savedAt: now,
      };
      r.nextExperiment = exp;

      if (action.startNextRound) {
        r.status = "closed";
        r.closedAt = r.closedAt || now;
        const sameProductRounds = a.sellingRounds.filter((x) => x.productId === r.productId);
        const nextNo = Math.max(...sameProductRounds.map((x) => Number(x.roundNo || 0)), 0) + 1;
        const nextPrice = exp.plannedPrice !== null ? Number(exp.plannedPrice) : Number(r.price);
        const nextQty =
          exp.plannedQty !== null
            ? Number(exp.plannedQty)
            : r.saleMode === "preorder"
              ? r.preorderPlan?.bookingCap ?? null
              : r.readyPlan?.preparedQty ?? null;

        const nextRound = {
          ...structuredClone(r),
          id: `r-${r.productId}-${nextNo}-${nowMs().toString(36).slice(-3)}`,
          roundNo: nextNo,
          status: "active",
          startedAt: now,
          closedAt: null,
          price: nextPrice,
          archivedOrders: null,
          readyPlan:
            r.saleMode === "ready"
              ? {
                  ...(r.readyPlan || {}),
                  preparedQty: nextQty,
                  demandReason: exp.reason || r.readyPlan?.demandReason || "",
                }
              : null,
          preorderPlan:
            r.saleMode === "preorder"
              ? {
                  ...(r.preorderPlan || {}),
                  bookingCap: nextQty,
                  bottleneck: exp.plannedBottleneckFix || r.preorderPlan?.bottleneck || "",
                }
              : null,
          initialSnapshot: {
            capturedAt: now,
            price: nextPrice,
            preparedQty: r.saleMode === "ready" ? nextQty : null,
            bookingCap: r.saleMode === "preorder" ? nextQty : null,
          },
          actuals: {
            producedQty: null,
            leftoverQty: null,
            actualTotalCost: null,
            missedDemandCount: null,
            note: "",
            updatedAt: null,
          },
          nextExperiment: {
            focus: null,
            plannedPrice: null,
            plannedQty: null,
            plannedBottleneckFix: "",
            reason: "",
            savedAt: null,
          },
        };
        a.sellingRounds.push(nextRound);
        log({
          shopId: r.shopId,
          productId: r.productId,
          type: `เปิดรอบขายที่ ${nextNo}`,
          before: `รอบ ${r.roundNo}`,
          after: `รอบ ${nextNo} (${nextPrice} บาท)`,
          reason: exp.reason || "ต่อยอดแผนจากสรุปผล",
          actor: action.user || "student1",
        });
      }
      break;
    }
    case "PLAN_RELIST": {
      // หน้าแก้ไขสินค้า กด "ลงขายรอบที่ N": อัปเดตสินค้าด้วยแผนชุดใหม่ ปิดรอบเดิม แล้วเปิดรอบใหม่ (ผลของรอบเดิมยังอยู่ให้ Learning Loop)
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const { round } = action;
      // v111: สถานะตรวจสินค้าแก้ผ่าน PRODUCT_REVIEW ของแอดมินเท่านั้น
      const { review, reviewReason, reviewedBy, reviewedAt, ...product } = action.product || {};
      const p = a.products.find((x) => x.id === product?.id);
      if (!p || !round) return state;
      const now = ct();
      recordExperiment(p, product, "ขายอีกรอบ", action.user);
      Object.assign(p, product, { active: true });
      // แอดมินเคยขอให้แก้ → แก้แล้วส่งตรวจใหม่
      if (reviewOf(p) === "rejected") {
        p.review = "pending";
        p.submittedAt = now;
        askAdmins(p);
      }
      for (const r of a.sellingRounds)
        if (r.productId === p.id && r.status !== "closed") {
          r.status = "closed";
          r.closedAt = r.closedAt || now;
        }
      a.sellingRounds.push(round);
      if (round.preorderPlan) round.preorderPlan.openDate = null;
      if (reviewOf(p) === "approved") stampPreorder(round, nowMs());
      log({ shopId: p.shopId, productId: p.id, type: `เปิดรอบขายที่ ${round.roundNo}`, before: `รอบ ${round.roundNo - 1}`, after: `รอบ ${round.roundNo} (${round.price} บาท)`, reason: "ขายอีกรอบ", actor: action.user });
      break;
    }
    case "PRODUCT_RESTOCK": {
      // v144 เติมของ (รีสต็อก): เพิ่มจำนวนเข้าไปในรอบขายที่เปิดอยู่ ไม่เปิดรอบใหม่
      //   สต็อกสินค้า + จำนวนที่เตรียมของรอบ (พร้อมส่ง) หรือจำนวนรับจอง (พรีออเดอร์) เพิ่มเท่ากัน หน้าหลังร้านจึงคิดของเหลือถูก
      const p = a.products.find((x) => x.id === action.productId);
      const qty = Math.round(Number(action.qty) || 0);
      if (!p || qty <= 0 || qty > 9999) return state;
      const before = Math.max(0, Number(p.stock) || 0);
      p.stock = before + qty;
      if (p.active === false) p.active = true;
      const now = ct();
      const rounds = (a.sellingRounds || []).filter((r) => r.productId === p.id).sort((x, y) => Number(x.roundNo || 0) - Number(y.roundNo || 0));
      const cur = rounds[rounds.length - 1];
      if (cur && cur.status !== "closed") {
        if (cur.readyPlan) cur.readyPlan.preparedQty = Math.max(0, Number(cur.readyPlan.preparedQty) || 0) + qty;
        if (cur.preorderPlan) cur.preorderPlan.bookingCap = Math.max(0, Number(cur.preorderPlan.bookingCap) || 0) + qty;
        cur.restocks = [...(cur.restocks || []), { at: now, qty, by: action.user || null }];
      }
      log({ shopId: p.shopId, productId: p.id, type: "สต็อก", before, after: p.stock, reason: `เติมของ ${qty} ชิ้น`, actor: action.user });
      break;
    }
    case "ROUND_RELIST": {
      // ขายอีกรอบ: แก้รูป/ราคา/ต้นทุน/จำนวนของสินค้าเดิม แล้วเปิดรอบขายใหม่ ไม่ต้องสร้างสินค้าใหม่
      if (!Array.isArray(a.sellingRounds)) a.sellingRounds = [];
      const p = a.products.find((x) => x.id === action.productId);
      if (!p) return state;
      const now = ct();
      const v = action.values || {};
      const num = (x) => (x === "" || x === null || x === undefined || Number.isNaN(Number(x)) ? null : Number(x));
      const price = num(v.price) ?? Number(p.price || 0);
      const qty = Math.max(0, Math.round(num(v.qty) ?? Number(p.stock || 0)));
      const unitCost = num(v.unitCost);
      const otherCost = num(v.otherCost);
      if (p.price !== price) log({ shopId: p.shopId, productId: p.id, type: "ราคา", before: p.price, after: price, reason: "ขายอีกรอบ", actor: action.user });
      if (p.stock !== qty) log({ shopId: p.shopId, productId: p.id, type: "สต็อก", before: p.stock, after: qty, reason: "ขายอีกรอบ", actor: action.user });
      Object.assign(p, { price, stock: qty, cost: unitCost, active: true, ...(v.image !== undefined ? { image: v.image, images: v.image ? [v.image, ...(p.images || []).slice(1).filter((x) => x !== v.image)] : (p.images || []).slice(1) } : {}) });

      const rounds = a.sellingRounds.filter((x) => x.productId === p.id).sort((x, y) => Number(x.roundNo || 0) - Number(y.roundNo || 0));
      const cur = rounds[rounds.length - 1] || null;
      const isPre = cur ? cur.saleMode === "preorder" : Number(p.leadDays || 0) > 0;
      for (const r of rounds)
        if (r.status !== "closed") {
          r.status = "closed";
          r.closedAt = r.closedAt || now;
        }
      const nextNo = (cur ? Number(cur.roundNo || 0) : 1) + 1;
      const costItems = [
        ...(unitCost !== null ? [{ id: `c-${p.id}-${nextNo}-v`, name: "ต้นทุนต่อชิ้น", type: "variable", amount: unitCost, coversUnits: 1 }] : []),
        ...(otherCost !== null && otherCost > 0 ? [{ id: `c-${p.id}-${nextNo}-f`, name: "ค่าใช้จ่ายอื่นของรอบนี้", type: "fixed", amount: otherCost }] : []),
      ];
      const base = cur ? structuredClone(cur) : {};
      a.sellingRounds.push({
        ...base,
        id: `r-${p.id}-${nextNo}-${nowMs().toString(36).slice(-3)}`,
        productId: p.id,
        shopId: p.shopId,
        roundNo: nextNo,
        status: "active",
        startedAt: now,
        closedAt: null,
        pickupDate: base.pickupDate || null,
        targetAudience: base.targetAudience || "",
        saleMode: isPre ? "preorder" : "ready",
        unitType: base.unitType || "piece",
        piecesPerPack: base.piecesPerPack ?? null,
        unitLabel: base.unitLabel || "ชิ้น",
        costsChecked: costItems.length > 0,
        costItems,
        price,
        archivedOrders: null,
        readyPlan: isPre ? null : { ...(base.readyPlan || { expectedDemand: null, demandReason: "", uncertaintyPct: null }), preparedQty: qty },
        preorderPlan: isPre ? { ...(base.preorderPlan || { capacityQty: qty, bottleneck: "", closeDate: null, prepDays: Number(p.leadDays || 1) }), bookingCap: qty } : null,
        initialSnapshot: { capturedAt: now, price, preparedQty: isPre ? null : qty, bookingCap: isPre ? qty : null },
        actuals: { producedQty: null, leftoverQty: null, actualTotalCost: null, missedDemandCount: null, note: "", updatedAt: null },
        nextExperiment: { focus: null, plannedPrice: null, plannedQty: null, plannedBottleneckFix: "", reason: "", savedAt: null },
      });
      log({ shopId: p.shopId, productId: p.id, type: `เปิดรอบขายที่ ${nextNo}`, before: cur ? `รอบ ${cur.roundNo}` : "รอบ 1", after: `รอบ ${nextNo} (${price} บาท)`, reason: "ขายอีกรอบ", actor: action.user });
      break;
    }
    default:
      return state;
  }
  return a;
}
