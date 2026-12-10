// lib/sync.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
//
// v78: ระบบซิงก์ใหม่ (แทน sync-bridge.js เดิม)
// เดิม: ทุกการกดในเครื่อง = ส่งข้อมูลทั้งระบบในเครื่องขึ้นไปทับเซิร์ฟเวอร์ เครื่องที่ถือของเก่าจึงลบงานของคนอื่น
//       (นักเรียนที่ครูนำออกกลับมา, ออเดอร์หาย, สถานะออเดอร์เด้งกลับ, ข้อความแชทหาย, ของที่แอดมินลบกลับมา)
// ใหม่: 1) ทุกการกด = action หนึ่งอัน ใส่คิว (เก็บใน localStorage ด้วย เผื่อเน็ตหลุด/ปิดแอป) แล้วส่งไป /api/action ทีละอัน
//       2) เซิร์ฟเวอร์รัน reducer ตัวเดียวกันกับข้อมูลตัวจริง แล้วส่งข้อมูลล่าสุดกลับมา
//       3) เครื่องแทนที่ข้อมูลด้วยของเซิร์ฟเวอร์ แล้วรัน action ที่ยังอยู่ในคิวซ้ำทับ (ผู้ใช้จึงเห็นสิ่งที่เพิ่งกดทันที)
//       เครื่องไม่ส่งข้อมูลทั้งก้อนขึ้นไปอีกเลย และเปิดแอปเมื่อไรจะดึงของล่าสุดลงมาก่อนเสมอ
import { useCallback, useEffect, useRef, useState } from "react";
import { Up } from "../state/reducer.js";
import { authHeaders, getToken } from "./auth-token.js";

const OUTBOX_PREFIX = "edumarket_outbox:";
const PULL_EVERY_MS = 12000;

let counter = 0;
/** id ของ action (ไม่ซ้ำข้ามเครื่อง เรียงตามเวลา) */
export const newActionId = () =>
  `${Date.now().toString(36)}${(counter++ % 1296).toString(36).padStart(2, "0")}${Math.random().toString(36).slice(2, 6)}`;

/** ใส่ข้อมูลประจำ action: id, เวลาที่กด, ผู้กด */
export const stampAction = (action, actorId) => ({
  ...action,
  __id: newActionId(),
  __at: new Date().toISOString(),
  __actor: actorId,
  __q: Date.now() * 10000 + (counter % 10000),
});

function readOutbox() {
  const list = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(OUTBOX_PREFIX)) continue;
      try {
        const action = JSON.parse(localStorage.getItem(key));
        if (action && action.__id) list.push(action);
      } catch {
        localStorage.removeItem(key);
      }
    }
  } catch {}
  return list.sort((a, b) => (a.__q || 0) - (b.__q || 0));
}
const saveEntry = (action) => {
  try {
    localStorage.setItem(OUTBOX_PREFIX + action.__id, JSON.stringify(action));
  } catch {}
};
const dropEntry = (id) => {
  try {
    localStorage.removeItem(OUTBOX_PREFIX + id);
  } catch {}
};

/** ข้อความเมื่อเซิร์ฟเวอร์ไม่รับ action (ข้อมูลจริงเปลี่ยนไปก่อนแล้ว) · ไม่มีในนี้ = ไม่ต้องแจ้ง */
const REJECT_TEXT = {
  ORDER: "สั่งซื้อไม่สำเร็จ สินค้าอาจหมดหรือร้านปิดรับแล้ว ลองดูอีกครั้ง",
  ORDER_STATUS: "อัปเดตออเดอร์ไม่สำเร็จ สถานะออเดอร์เปลี่ยนไปแล้ว",
  DELIVER: "อัปเดตออเดอร์ไม่สำเร็จ สถานะออเดอร์เปลี่ยนไปแล้ว",
  PAY_CHECK: "อัปเดตการชำระเงินไม่สำเร็จ ข้อมูลออเดอร์เปลี่ยนไปแล้ว",
  PAY_SLIP: "ส่งสลิปไม่สำเร็จ ข้อมูลออเดอร์เปลี่ยนไปแล้ว",
  JOIN: "เข้าห้องเรียนไม่สำเร็จ ตรวจรหัสห้องอีกครั้ง",
  SHOP_JOIN: "เข้าร่วมร้านไม่สำเร็จ ตรวจรหัสเชิญอีกครั้ง",
  SHOP_VERIFY: "ส่งข้อมูลยืนยันตัวตนไม่สำเร็จ ลองอีกครั้ง",
  SHOP_REVIEW: "บันทึกการอนุมัติร้านไม่สำเร็จ ข้อมูลร้านเปลี่ยนไปแล้ว",
  GRADE: "บันทึกคะแนนไม่สำเร็จ ลองอีกครั้ง",
  // v111: งานของครูและแอดมิน
  ANNOUNCE: "โพสต์ประกาศไม่สำเร็จ ลองอีกครั้ง",
  ANNOUNCE_DELETE: "ลบประกาศไม่สำเร็จ ลองอีกครั้ง",
  ASSIGN: "บันทึกงานไม่สำเร็จ ลองอีกครั้ง",
  ASSIGN_DELETE: "ลบงานไม่สำเร็จ ลองอีกครั้ง",
  CONTENT: "บันทึกสื่อการสอนไม่สำเร็จ ลองอีกครั้ง",
  CONTENT_DELETE: "ลบสื่อการสอนไม่สำเร็จ ลองอีกครั้ง",
  FEEDBACK: "ส่งคอมเมนต์ไม่สำเร็จ ลองอีกครั้ง",
  FEEDBACK_DELETE: "ลบคอมเมนต์ไม่สำเร็จ ลองอีกครั้ง",
  CLASS: "บันทึกห้องเรียนไม่สำเร็จ ลองอีกครั้ง",
  CLASS_REMOVE_STUDENT: "นำนักเรียนออกไม่สำเร็จ ข้อมูลห้องเปลี่ยนไปแล้ว",
  DELETE_CLASS: "ลบห้องเรียนไม่สำเร็จ ลองอีกครั้ง",
  DELETE_USER: "ลบบัญชีไม่สำเร็จ บัญชีนี้อาจเป็นครูประจำห้องอยู่",
  USER: "บันทึกบัญชีไม่สำเร็จ ลองอีกครั้ง",
  TEACHER_REVIEW: "บันทึกการอนุมัติครูไม่สำเร็จ ลองอีกครั้ง",
  PRODUCT_REVIEW: "บันทึกการตรวจสินค้าไม่สำเร็จ สินค้าอาจเปลี่ยนไปแล้ว",
  SHOP_REPORT_CLOSE: "ปิดรายงานไม่สำเร็จ ลองอีกครั้ง",
  PRODUCT: "บันทึกสินค้าไม่สำเร็จ ลองอีกครั้ง",
  DELETE_PRODUCT: "ลบสินค้าไม่สำเร็จ ลองอีกครั้ง",
  PROMO_SAVE: "บันทึกโปรโมชันไม่สำเร็จ ลองอีกครั้ง",
};
export const rejectText = (action, body) =>
  body?.error === "not-allowed" ? "บัญชีนี้ทำรายการนี้ไม่ได้" : REJECT_TEXT[action?.type] || null;

/**
 * ซิงก์กับเซิร์ฟเวอร์: ส่งคิว action → ดึงข้อมูลล่าสุด → รันคิวที่เหลือซ้ำทับ
 * ทำตอนเปิดแอป, ทุก 12 วินาทีขณะเปิดหน้าจออยู่, ตอนกลับมาที่แอป, ตอนเน็ตกลับมา, ตอนลากลงเพื่อรีเฟรช และหลังทุกการกด
 */
export function useServerSync({ dispatch, migrate, getData, onRejected, onAccountRemoved, onAuthRequired }) {
  const outbox = useRef(null);
  if (outbox.current === null) outbox.current = readOutbox();
  const cb = useRef({});
  cb.current = { dispatch, migrate, getData, onRejected, onAccountRemoved, onAuthRequired };
  const busy = useRef(null); // งานซิงก์ที่กำลังทำอยู่ (มีได้ทีละงาน)
  const again = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  /** รับข้อมูลจากเซิร์ฟเวอร์ แล้วรัน action ที่ยังค้างในคิวซ้ำทับ */
  const adopt = useCallback((raw) => {
    if (!raw || typeof raw !== "object") return;
    const { __sync: meta, ...serverState } = raw;
    if (meta?.applied?.length) {
      // action ที่เซิร์ฟเวอร์ทำไปแล้ว (เช่น เน็ตหลุดตอนรอคำตอบ) ไม่ต้องส่งและไม่ต้องรันซ้ำ
      const done = new Set(meta.applied);
      outbox.current = outbox.current.filter((a) => {
        if (!done.has(a.__id)) return true;
        dropEntry(a.__id);
        return false;
      });
    }
    let next = cb.current.migrate(serverState);
    if (!next) return;
    for (const action of outbox.current) {
      try {
        next = Up(next, action);
      } catch {}
    }
    const current = cb.current.getData();
    if (current && JSON.stringify(next) === JSON.stringify(current)) return;
    cb.current.dispatch({ type: "REPLACE_STATE", state: next });
  }, []);

  const cycle = useCallback(async () => {
    let latest = null;
    while (outbox.current.length) {
      const action = outbox.current[0];
      let res;
      try {
        res = await fetch("/api/action", {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ action }),
        });
      } catch {
        return; // ออฟไลน์: เก็บคิวไว้ ส่งใหม่รอบหน้า
      }
      if (res.status >= 500) return; // เซิร์ฟเวอร์มีปัญหา: ลองใหม่รอบหน้า
      let body = null;
      try {
        body = await res.json();
      } catch {}
      outbox.current = outbox.current.filter((a) => a.__id !== action.__id);
      dropEntry(action.__id);
      // v146: token ไม่มี/หมดอายุ: ทิ้งคิวของเครื่องนี้ แล้วให้แอปพาไปเข้าสู่ระบบใหม่
      if (res.status === 401 && body?.error === "auth-required") {
        outbox.current.forEach((a) => dropEntry(a.__id));
        outbox.current = [];
        cb.current.onAuthRequired?.();
        latest = null;
        break;
      }
      if (res.status === 403 && body?.error === "account-removed") {
        outbox.current.forEach((a) => dropEntry(a.__id));
        outbox.current = [];
        cb.current.onAccountRemoved?.();
        latest = null;
        break;
      }
      if (body && body.ok === false && !body.duplicate) cb.current.onRejected?.(action, body);
      if (body?.state) latest = body.state;
    }
    if (!latest) {
      // v146: ข้อมูลอ่านได้เฉพาะคนที่ล็อกอินแล้ว · ยังไม่ล็อกอิน = ไม่ดึง
      if (!getToken()) return;
      try {
        const res = await fetch("/api/state", { cache: "no-store", headers: authHeaders() });
        if (res.status === 401) return cb.current.onAuthRequired?.();
        if (res.status === 403) {
          const body = await res.json().catch(() => null);
          if (body?.error === "account-removed") cb.current.onAccountRemoved?.();
          return;
        }
        if (!res.ok) return;
        latest = await res.json();
      } catch {
        return;
      }
    }
    adopt(latest);
  }, [adopt]);

  /** ซิงก์หนึ่งรอบ ถ้ากำลังซิงก์อยู่ = ต่อคิวอีกรอบหลังรอบนี้ */
  const sync = useCallback(() => {
    if (busy.current) {
      again.current = true;
      return busy.current;
    }
    busy.current = (async () => {
      try {
        do {
          again.current = false;
          await cycle();
        } while (again.current);
      } finally {
        busy.current = null;
      }
    })();
    return busy.current;
  }, [cycle]);

  /** ส่ง action ที่ผู้ใช้กด (ต้องประทับ stampAction มาแล้ว) */
  const send = useCallback(
    (action) => {
      outbox.current.push(action);
      saveEntry(action);
      sync();
    },
    [sync],
  );

  /** ลากลงเพื่อรีเฟรช / เรียกเอง: ซิงก์แล้วโชว์วงหมุนครู่หนึ่ง */
  const refresh = useCallback(
    async (manual = false) => {
      if (!manual) return sync();
      setRefreshing(true);
      const started = Date.now();
      try {
        await sync();
      } finally {
        const wait = 700 - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        setRefreshing(false);
      }
    },
    [sync],
  );

  useEffect(() => {
    sync(); // เปิดแอป: ส่งคิวที่ค้างจากครั้งก่อน (ถ้ามี) แล้วดึงข้อมูลล่าสุดลงมาทันที
    const whenVisible = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("online", whenVisible);
    const timer = setInterval(whenVisible, PULL_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener("online", whenVisible);
      clearInterval(timer);
    };
  }, [sync]);

  /** v111: ออกจากระบบ = ล้าง action ที่ค้างในคิวของบัญชีนั้น (ไม่ให้ไปถูกส่งตอนคนอื่นเข้าระบบบนเครื่องเดียวกัน) */
  const clearOutbox = useCallback((actorId) => {
    outbox.current = outbox.current.filter((a) => {
      if (actorId && a.__actor !== actorId) return true;
      dropEntry(a.__id);
      return false;
    });
  }, []);

  return { send, refresh, refreshing, clearOutbox, pending: () => outbox.current.length };
}
