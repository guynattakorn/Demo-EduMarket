// lib/mobile.js
// พฤติกรรมแบบแอปมือถือ: ปุ่มย้อนกลับ, ดึงข้อมูลใหม่จากเซิร์ฟเวอร์, ลากลงเพื่อรีเฟรช, สถานะออนไลน์
import { useCallback, useEffect, useRef, useState } from "react";

/** แอปถูกเปิดจากไอคอนบนหน้าจอโฮม (ไม่มีแถบเบราว์เซอร์) */
export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

/**
 * Hardware/gesture "back" (Android back button, iOS swipe-back in the installed app).
 * While `active` (a modal, sheet, chat room or non-home tab is open) we keep one extra
 * history entry; popping it calls onBack() to close the top layer instead of leaving the app.
 */
export function useBackButton(active, onBack) {
  const pushed = useRef(false);
  const ignoreNextPop = useRef(false);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const [pops, setPops] = useState(0);

  useEffect(() => {
    const onPop = () => {
      if (ignoreNextPop.current) {
        ignoreNextPop.current = false;
        return;
      }
      if (!pushed.current) return;
      pushed.current = false;
      onBackRef.current();
      setPops((n) => n + 1); // re-arm if something is still open after closing the top layer
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (active && !pushed.current) {
      window.history.pushState({ eduLayer: true }, "");
      pushed.current = true;
    } else if (!active && pushed.current) {
      // Closed from the UI (X button etc.): drop our extra entry so "back" stays in step.
      pushed.current = false;
      ignoreNextPop.current = true;
      window.history.back();
    }
  }, [active, pops]);
}

// v78: การซิงก์กับเซิร์ฟเวอร์ย้ายไป src/lib/sync.js (useServerSync)

/** Pull down at the top of the page to refresh (v74: ทุกบทบาท ทั้งในเบราว์เซอร์และแอปที่ติดตั้ง) */
export function usePullToRefresh(onRefresh, enabled) {
  const [pull, setPull] = useState(0);
  const start = useRef(null);
  const pullRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    // v131: ล็อกทิศ: ลากเฉียงหรือปัดซ้าย-ขวา (เช่นแถบหมวด) ไม่นับเป็นดึงรีเฟรช — เผื่อระยะดึงเฉพาะด้านบน
    const startX = { current: 0 };
    const locked = { current: null }; // null = ยังไม่รู้ทิศ · "y" = ดึงลง · "x" = ปัดข้าง (ไม่รีเฟรช)
    const onStart = (e) => {
      start.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      startX.current = e.touches[0]?.clientX || 0;
      locked.current = null;
    };
    const onMove = (e) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      const dx = e.touches[0].clientX - startX.current;
      if (locked.current === null && Math.hypot(dx, dy) > 8) locked.current = Math.abs(dx) > Math.abs(dy) * 0.8 ? "x" : "y";
      if (locked.current !== "y") return;
      pullRef.current = dy > 0 ? Math.min(dy * 0.5, 90) : 0;
      setPull(pullRef.current);
    };
    const onEnd = () => {
      if (start.current !== null && pullRef.current >= 60) onRefresh(true);
      start.current = null;
      pullRef.current = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, onRefresh]);

  return pull;
}

/**
 * Online state for the "offline" banner. navigator.onLine can say "offline" while the app server
 * is still reachable (e.g. a hotspot without internet, a local server, some VPNs), so a false
 * "offline" is double-checked against /api/health before the banner is shown.
 */
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (navigator.onLine !== false) return alive && setOnline(true);
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (alive) setOnline(res.ok);
      } catch {
        if (alive) setOnline(false);
      }
    };
    const on = () => setOnline(true);
    check();
    window.addEventListener("online", on);
    window.addEventListener("offline", check);
    const timer = setInterval(check, 15000);
    return () => {
      alive = false;
      window.removeEventListener("online", on);
      window.removeEventListener("offline", check);
      clearInterval(timer);
    };
  }, []);
  return online;
}

/**
 * iOS keyboard: keep full-screen panels (chat room) inside the visible area by exposing
 * the visual viewport as CSS variables --vv-height / --vv-top.
 */
export function useVisualViewportVars() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--vv-height", `${vv.height}px`);
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      root.style.removeProperty("--vv-height");
      root.style.removeProperty("--vv-top");
    };
  }, []);
}

/**
 * v124: เลื่อนขึ้นเร็ว ๆ จนชนขอบบน → เนื้อหาเด้งลงนิดหนึ่งแล้วคืนที่แบบสปริง (คล้าย iOS)
 * เบราว์เซอร์ถูกปิดการเด้งไว้ (overscroll-behavior-y: none ใน tone.css) เลยหยุดกึก จึงจำลองเองเฉพาะตอนชนขอบบน
 * ไม่ยุ่งกับการลากลงเพื่อรีเฟรช: ทำงานเฉพาะตอนปล่อยนิ้วแล้ว (แรงเหวี่ยง) หรือเลื่อนด้วยเมาส์/แทร็กแพด
 */
export function useTopBounce(ref, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let v = 0; // px/ms (บวก = กำลังเลื่อนขึ้น)
    let touching = false;
    let anim = null;
    // v126: สปริงจริงแบบหน่วงวิกฤต (critically damped แบบขอบเลื่อนของ iOS): x(t) = v0·t·e^(−ωt)
    // แล้วบีบด้วยสูตรยางยืด (rubber band) ให้ปัดแรงแค่ไหนก็เด้งไม่เกิน ~20px · สุ่มตัวอย่างทุก 1/60 วินาที
    const OMEGA = 13; // ความแข็งสปริง (rad/s): จุดสูงสุดที่ ~77ms คืนที่สนิทใน ~0.55s
    const LIMIT = 22; // เพดานระยะเด้ง (px)
    const bounce = (vel) => {
      const v0 = Math.min(vel, 8) * 1000; // px/s
      const frames = [];
      const steps = 36; // 36 เฟรม × 16.7ms ≈ 600ms
      for (let i = 0; i <= steps; i++) {
        const t = i / 60;
        const raw = v0 * t * Math.exp(-OMEGA * t);
        const y = (LIMIT * raw) / (raw + LIMIT); // ยางยืด: ยิ่งไกลยิ่งหนืด
        frames.push({ transform: `translate3d(0, ${i === steps ? 0 : y.toFixed(2)}px, 0)` });
      }
      anim?.cancel();
      el.classList.add("is-bouncing");
      anim = el.animate(frames, { duration: (steps / 60) * 1000, easing: "linear" });
      const done = () => {
        el.classList.remove("is-bouncing");
        anim = null;
      };
      anim.onfinish = done;
      anim.oncancel = done;
    };
    const onScroll = () => {
      const y = window.scrollY;
      const t = performance.now();
      const dt = t - lastT;
      const inst = (lastY - y) / Math.max(1, dt);
      v = dt > 120 ? inst : v * 0.4 + inst * 0.6;
      if (y <= 0 && lastY > 0 && !touching && v > 0.4) bounce(v);
      lastY = y;
      lastT = t;
    };
    const down = () => (touching = true);
    const up = () => (touching = false);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    window.addEventListener("touchcancel", up, { passive: true });
    return () => {
      anim?.cancel();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [ref, enabled]);
}
