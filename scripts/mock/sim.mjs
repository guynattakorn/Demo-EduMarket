// จำลองการใช้งานจริง 4 สัปดาห์ผ่าน reducer ตัวเดียวกับแอป (ทุก id, แจ้งเตือน, สต็อก, ยอดเงิน เกิดจาก action จริง)
// รันผ่าน scripts/mock/build-mock.js (bundle ด้วย esbuild ก่อน เพราะโค้ดใน src เป็น ESM)
import { Up } from "../../src/state/reducer.js";
import { planToRecords } from "../../src/lib/setup-flow.js";
import { withActionContext } from "../../src/utils/format.js";
import { shopThreadKey } from "../../src/config/constants.js";
import { breakEven } from "../../src/lib/setup-flow.js";
import * as C from "./catalog.mjs";

const HOUR = 3600e3;
const MIN = 60e3;

export function buildMock({ hashPassword }) {
  // ---------- สุ่มแบบกำหนดผลได้ (รันซ้ำได้ข้อมูลชุดเดิม)
  let seed = 20261210;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const chance = (p) => rnd() < p;
  const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const poisson = (lam) => {
    let L = Math.exp(-lam), k = 0, p = 1;
    do { k++; p *= rnd(); } while (p > L);
    return k - 1;
  };

  // ---------- เวลา (โรงเรียนในไทย UTC+7)
  const NOW = Date.parse(C.NOW);
  const START = Date.parse(`${C.START_DAY}T00:00:00+07:00`);
  const workdays = [];
  for (let ms = START; ms < NOW; ms += 24 * HOUR) {
    const dow = new Date(ms + 7 * HOUR).getUTCDay();
    if (dow !== 0 && dow !== 6) workdays.push(ms);
  }
  const dayKey = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 10);
  const at = (dayIdx, hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return workdays[Math.min(dayIdx, workdays.length - 1)] + h * HOUR + m * MIN;
  };
  const dayIdxOf = (ms) => {
    let i = 0;
    while (i + 1 < workdays.length && workdays[i + 1] <= ms) i++;
    return i;
  };
  const nextWorkdayAt = (ms, hhmm) => {
    const d = dayIdxOf(ms);
    const same = at(d, hhmm);
    if (same > ms) return same;
    return d + 1 < workdays.length ? at(d + 1, hhmm) : workdays[workdays.length - 1] + 24 * HOUR * 3 + 9 * HOUR;
  };
  const hm = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(11, 16);

  // ---------- state ว่าง + บัญชี + ห้องเรียน
  const iso = (ms) => new Date(ms).toISOString();
  const users = [];
  const regAt = START - 7 * 24 * HOUR;
  // v145: เบอร์โทรปลอมของบัญชีตัวอย่าง (099-000-0xxx) ให้ปุ่มโทรในแชทใช้ได้ ครู 01x · แอดมิน 001 · นักเรียน 1xx
  const fakePhone = (n) => `0990000${String(n).padStart(3, "0")}`;
  C.TEACHERS.forEach(([id, username, name, gender], i) =>
    users.push({ id, name, role: "teacher", avatar: `/assets/mock/avatar/${id}.svg`, gender, phone: fakePhone(11 + i), approval: "approved", email: C.DEFAULT_EMAILS[id], authUsername: username, authPassword: hashPassword("password123"), registeredAt: iso(regAt) }));
  users.push({ id: "admin1", name: "ผู้ดูแลระบบ", role: "admin", avatar: "/assets/mock/avatar/admin1.svg", phone: fakePhone(1), email: C.DEFAULT_EMAILS.admin1, authUsername: "admin", authPassword: hashPassword("admin123"), registeredAt: iso(regAt) });
  const grades = Object.fromEntries(C.CLASSES.map((c) => [c.id, c.name.match(/ม\.[1-6]/)[0]]));
  C.STUDENTS.forEach(([id, username, name, gender, classId], i) => {
    users.push({
      id, name, role: "student", avatar: `/assets/mock/avatar/${id}.svg`, gender, classId, phone: fakePhone(101 + i),
      ...(classId ? { grade: grades[classId] } : {}),
      email: C.DEFAULT_EMAILS[id] || `${username}.${id}@example.test`,
      authUsername: username,
      authPassword: hashPassword("password123"),
      registeredAt: iso(regAt + i * 37 * MIN),
    });
  });

  let state = {
    schema: 2,
    users,
    classes: C.CLASSES.map((c) => ({ ...c })),
    shops: [], products: [], orders: [], reviews: [], progress: {}, assignments: [], submissions: [], contents: [], logs: [],
    notifications: [], messages: [], feedback: [], promotions: [], chatAppointments: [], announcements: [], sellingRounds: [],
    homework: [], experiments: [], shopReports: [], deletedRecords: [],
    marketPromosV1: true, marketShopsV1: true, extraCatalogV1: true, sellingRoundsV1: true, sellingRoundsV2: true,
  };

  // ---------- คิวเหตุการณ์ตามเวลา
  // min-heap ตามเวลา (เวลาเท่ากัน = ตามลำดับที่ใส่)
  const heap = [];
  let seq = 0;
  const less = (a, b) => a.ms < b.ms || (a.ms === b.ms && a.n < b.n);
  const schedule = (ms, fn) => {
    if (ms > NOW) return; // อนาคต: ยังไม่เกิด
    heap.push({ ms, fn, n: seq++ });
    let i = heap.length - 1;
    while (i > 0) {
      const pI = (i - 1) >> 1;
      if (!less(heap[i], heap[pI])) break;
      [heap[i], heap[pI]] = [heap[pI], heap[i]];
      i = pI;
    }
  };
  const popNext = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]];
        i = m;
      }
    }
    return top;
  };
  let actN = 0;
  const actId = (ms) => `${ms.toString(36)}${(actN++).toString(36).padStart(3, "0")}`;
  const fails = [];
  /** ส่ง action เข้า reducer ของแอป (ไม่ผ่าน = จดไว้) */
  const act = (ms, action) => {
    const prev = state;
    state = Up(state, { ...action, __id: actId(ms), __at: iso(ms) });
    if (state === prev && !action.__soft) fails.push(`${iso(ms)} ${action.type} ${action.id || action.shopId || action.item?.id || ""}`);
    return state !== prev;
  };
  const ctx = (ms, fn) => withActionContext({ __id: actId(ms), __at: iso(ms) }, fn);

  const userById = (id) => state.users.find((u) => u.id === id);
  const shopById = (id) => state.shops.find((s) => s.id === id);
  const particle = (uid) => (userById(uid)?.gender === "M" ? "ครับ" : "ค่ะ");
  const say = (text, uid) => text.replaceAll("{p}", particle(uid));
  const shopCfg = Object.fromEntries(C.SHOPS.map((s) => [s.id, s]));
  const students = C.STUDENTS.map((s) => s[0]);
  const teachers = C.TEACHERS.map((t) => t[0]);
  const classOf = (uid) => userById(uid)?.classId || null;

  // ---------- ร้าน (เปิดร้าน + ยืนยันบัญชีรับเงิน)
  for (const s of C.SHOPS) {
    const owner = s.members[0];
    const t0 = at(s.day, "16:30") + between(0, 50) * MIN;
    schedule(t0, () => {
      act(t0, {
        type: "SHOP",
        user: owner,
        item: { id: s.id, name: s.name, tagline: s.tagline, members: [owner], classId: s.classId, emoji: "", color: s.color, logo: `/assets/mock/logo/${s.id}.svg`, boothLocation: s.booth, openHours: s.hours, inviteCode: String(between(10000000, 99999999)) },
      });
      act(t0 + 5 * MIN, { type: "SHOP_VERIFY", shopId: s.id, user: owner, verify: { qrImage: `/assets/mock/qr/${s.id}.svg`, payNote: `${s.name} · บัญชีทดลอง (โอนจริงไม่ได้)` } });
      s.members.slice(1).forEach((m, i) => act(t0 + (12 + i * 7) * MIN, { type: "SHOP_JOIN", user: m, code: shopById(s.id).inviteCode }));
    });
  }

  // ---------- สินค้า: ลงขายจากปั้นร้าน -> แอดมินตรวจ -> (ขายอีกรอบ)
  const productIdOf = {}; // ชื่อ -> id
  const specOf = {}; // id -> spec
  const planOf = (spec, P, qty) => {
    const be = breakEven(P, spec.V, spec.F);
    return {
      productId: null, roundId: null, name: spec.name, who: spec.who, mode: spec.mode === "pre" ? "pre" : "ready",
      fit: { wait: null, left: null, cost: null },
      costItems: [
        { type: "variable", label: "ต้นทุนต่อชิ้น", what: "", amount: spec.V, coversUnits: 1 },
        ...(spec.F > 0 ? [{ type: "fixed", label: "ต้นทุนครั้งเดียว", what: spec.Fw || "", amount: spec.F, coversUnits: null }] : []),
      ],
      variablePerUnit: spec.V, fixedCost: spec.F, price: P,
      breakEvenUnits: be && !be.none ? be.units : null,
      qty, openDate: null, pickupDate: null, closeDate: null,
      openDays: spec.mode === "pre" ? spec.open : null, prepDays: spec.mode === "pre" ? spec.prep : null,
      image: `/assets/products/${spec.img}.jpg`, images: [`/assets/products/${spec.img}.jpg`], category: spec.cat, description: spec.desc,
    };
  };
  C.PRODUCTS.forEach((spec, idx) => {
    const owner = shopCfg[spec.shop].members[0];
    const maker = spec.relist ? owner : pick(shopCfg[spec.shop].members);
    const t0 = at(spec.day, spec.review === "pending" ? "09:10" : "19:00") + between(0, 90) * MIN;
    schedule(t0, () => {
      const shop = shopById(spec.shop);
      const user = userById(maker);
      const plan = planOf(spec, spec.P, spec.qty);
      const { product, round } = ctx(t0, () => planToRecords(plan, { data: state, shop, user, image: plan.image, images: plan.images }));
      product.id = `p${idx + 1}`;
      product.createdAt = iso(t0);
      round.id = `r-${product.id}-1`;
      round.productId = product.id;
      round.costItems = round.costItems.map((c, i) => ({ ...c, id: `c-${product.id}-${i + 1}` }));
      productIdOf[spec.name] = product.id;
      specOf[product.id] = spec;
      act(t0, { type: "SETUP_PUBLISH", product, round, user: maker });
      if (spec.review === "pending") return;
      const tr = nextWorkdayAt(t0 + 40 * MIN, "07:20") + between(0, 60) * MIN;
      schedule(tr, () =>
        spec.review === "rejected"
          ? act(tr, { type: "PRODUCT_REVIEW", productId: product.id, user: "admin1", approve: false, reason: spec.reason })
          : act(tr, { type: "PRODUCT_REVIEW", productId: product.id, user: "admin1", approve: true }),
      );
      (spec.relist || []).forEach((rl) => {
        const t1 = at(rl.day, "17:30") + between(0, 60) * MIN;
        schedule(t1, () => relist(product.id, rl, t1));
      });
    });
  });

  function relist(pid, rl, t1) {
    const p = state.products.find((x) => x.id === pid);
    const spec = specOf[pid];
    const rounds = state.sellingRounds.filter((r) => r.productId === pid).sort((a, b) => a.roundNo - b.roundNo);
    const cur = rounds[rounds.length - 1];
    const owner = shopCfg[spec.shop].members[0];
    const produced = cur.readyPlan?.preparedQty ?? cur.preorderPlan?.bookingCap ?? p.stock;
    const left = Math.max(0, p.stock);
    const sold = produced - left;
    // บันทึกต้องตรงกับผลจริง: ข้อความ "หมด/เตรียมเพิ่ม" ใช้ได้เมื่อของหมดจริงหรือรอบใหม่เปลี่ยนราคา
    // ของเหลือ = รอบใหม่เตรียมใกล้ยอดที่ขายได้จริง (ไม่เพิ่มจำนวนทั้งที่ยังขายไม่หมด)
    const qty = left > 0 && rl.P === cur.price ? Math.max(8, produced - left + between(2, 5)) : rl.qty;
    const note = left === 0 || rl.P !== cur.price ? rl.note : `ปิดรอบตอนเหลือ ${left} ชิ้น รอบใหม่เตรียม ${qty} ชิ้นให้ใกล้ยอดที่ขายได้จริง`;
    act(t1 - 20 * MIN, {
      type: "ROUND_RECORD_ACTUALS",
      roundId: cur.id,
      user: owner,
      actuals: { producedQty: produced, leftoverQty: left, actualTotalCost: Math.round(spec.V * produced + (cur.roundNo === 1 ? spec.F : 0) + between(-6, 12)), missedDemandCount: left === 0 ? between(2, 6) : 0, note },
    });
    const plan = { ...planOf({ ...spec, F: 0 }, rl.P, qty), productId: pid };
    const nextNo = cur.roundNo + 1;
    const { product, round } = ctx(t1, () => planToRecords(plan, { data: state, shop: shopById(spec.shop), user: userById(owner), image: plan.image, images: plan.images }));
    const fresh = { ...round, id: `r-${pid}-${nextNo}`, roundNo: nextNo, status: "active", startedAt: iso(t1), closedAt: null, archivedOrders: null };
    act(t1, { type: "PLAN_RELIST", product: { ...product, active: true }, round: fresh, user: owner });
    void sold;
  }

  // ---------- โปรโมชัน
  for (const pr of C.PROMOS) {
    const owner = shopCfg[pr.shop].members[0];
    const t = at(pr.day, "18:20") + between(0, 40) * MIN;
    schedule(t, () => {
      const item = {
        id: `promo-${pr.shop}-${pr.day}`,
        shopId: pr.shop, type: pr.type, title: pr.title,
        productIds: pr.type === "discount" ? pr.products.map((n) => productIdOf[n]) : [],
        discountType: pr.discountType, value: pr.value, minSpend: 0, minQty: pr.type === "voucher" ? pr.minQty : 0,
        code: null, maxUses: 0, expiresAt: pr.expires || null,
      };
      act(t, { type: "PROMO_SAVE", item, broadcast: Boolean(pr.broadcast), summary: pr.title, user: owner });
    });
  }

  // ---------- ห้องเรียน: ประกาศ งาน บทความ
  const teacherClasses = C.CLASSES.map((c) => [c.teacherId, c.id]);
  for (const [tid, cid] of teacherClasses) {
    const studentsIn = students.filter((s) => classOf(s) === cid);
    C.ANNOUNCEMENTS.forEach((a, i) => {
      const t = at(a.day, a.time) + between(0, 20) * MIN;
      schedule(t, () => act(t, { type: "ANNOUNCE", item: { id: `ann-${cid}-${i + 1}`, classId: cid, teacherId: tid, title: a.title, text: a.text, date: iso(t) } }));
    });
    C.ASSIGNMENTS.forEach((as, i) => {
      const t = at(as.day, "16:10") + between(0, 30) * MIN;
      const aid = `asg-${cid}-${i + 1}`;
      schedule(t, () =>
        act(t, {
          type: "ASSIGN",
          item: { id: aid, classId: cid, teacherId: tid, title: as.title, body: as.body, due: as.due, attachments: as.attachments.map((x, k) => ({ id: `att-${aid}-${k + 1}`, ...x })), date: iso(t) },
        }),
      );
      studentsIn.forEach((sid) => {
        if (!chance(as.turnIn)) return;
        const ts = t + between(1, 5) * 24 * HOUR + between(17, 21) * HOUR - 16 * HOUR;
        schedule(ts, () => {
          act(ts, { type: "WORK_SAVE", user: sid, item: { id: `sub-${aid}-${sid}`, assignmentId: aid, userId: sid, files: [], text: pick(as.answers), date: iso(ts) } });
          act(ts + 2 * MIN, { type: "WORK_TURN_IN", user: sid, assignmentId: aid, userId: sid, date: iso(ts + 2 * MIN) });
          if (chance(as.graded)) {
            const tg = ts + between(1, 3) * 24 * HOUR;
            schedule(tg, () => act(tg, { type: "GRADE", user: tid, id: `sub-${aid}-${sid}`, score: between(14, 19) * 5, feedback: pick(C.GRADE_NOTES) }));
          }
        });
      });
    });
    C.POSTS.forEach((po, i) => {
      const t = at(po.day, po.time) + between(0, 20) * MIN;
      const cid2 = `post-${cid}-${i + 1}`;
      schedule(t, () => act(t, { type: "CONTENT", item: { id: cid2, classId: cid, teacherId: tid, title: po.title, category: po.category, body: po.body, attachments: [], images: po.images, homework: po.homework, hwDue: po.hwDue, date: iso(t) } }));
      studentsIn.forEach((sid) => {
        if (!chance(0.55)) return;
        const th = t + between(4, 50) * HOUR;
        schedule(th, () => act(th, { type: "HOMEWORK_SAVE", user: sid, item: { id: `hw-${cid2}-${sid}`, contentId: cid2, userId: sid, answer: pick(po.answers), date: iso(th) } }));
      });
    });
    // บทเรียนในแอป (กำไรและต้นทุน / วางแผนสต็อก)
    studentsIn.forEach((sid) => {
      if (chance(0.85)) { const t = at(between(1, 6), "20:00") + between(0, 90) * MIN; schedule(t, () => act(t, { type: "COMPLETE", user: sid, module: "profit-cost" })); }
      if (chance(0.6)) { const t = at(between(7, 14), "20:30") + between(0, 90) * MIN; schedule(t, () => act(t, { type: "COMPLETE", user: sid, module: "stock-plan" })); }
    });
  }

  // ---------- คอมเมนต์ครูถึงร้าน
  for (const [sid, texts] of Object.entries(C.FEEDBACK)) {
    const cfg = shopCfg[sid];
    const tid = C.CLASSES.find((c) => c.id === cfg.classId).teacherId;
    texts.forEach((text, i) => {
      const t = at(i === 0 ? between(6, 11) : between(14, 17), "15:20") + between(0, 60) * MIN;
      schedule(t, () => {
        act(t, { type: "FEEDBACK", item: { id: `fb-${sid}-${i + 1}`, shopId: sid, teacherId: tid, text, date: iso(t) } });
        if (chance(0.7)) {
          const tr = t + between(3, 20) * HOUR;
          schedule(tr, () => act(tr, { type: "FEEDBACK_READ", shopId: sid, user: pick(cfg.members) }));
        }
      });
    });
  }

  // ---------- การซื้อขาย
  const live = (p) => p && p.active !== false && (p.review || "approved") === "approved";
  const buyerFor = (shop) => {
    const pool = chance(0.06) ? teachers : students;
    for (let i = 0; i < 20; i++) {
      const sameClass = chance(0.55);
      const same = pool.filter((u) => classOf(u) === shop.classId);
      const cand = sameClass && same.length ? pick(same) : pick(pool);
      if (cand && !shop.members.includes(cand)) return cand;
    }
    return null;
  };
  const orderTime = (cfg, d) => {
    // สั่งก่อนช่วงนัดรับของร้าน
    const slotH = Number(cfg.slot[0].slice(0, 2));
    if (slotH < 9) return at(d - 1 >= 0 ? d - 1 : 0, "19:00") + between(0, 150) * MIN;
    const fromH = slotH >= 15 ? 9 : 7;
    return at(d, `${String(fromH).padStart(2, "0")}:00`) + between(0, (slotH - fromH) * 60 - 20) * MIN;
  };

  function placeOrder(t, pid) {
    const p = state.products.find((x) => x.id === pid);
    const shop = shopById(p?.shopId);
    if (!live(p) || !shop || shop.paused) return;
    const cfg = shopCfg[shop.id];
    const buyer = buyerFor(shop);
    if (!buyer) return;
    const q = chance(0.7) ? 1 : chance(0.8) ? 2 : 3;
    const items = [{ productId: pid, qty: Math.min(q, p.stock) }];
    if (items[0].qty < 1) return;
    if (chance(0.22)) {
      const other = state.products.filter((x) => x.shopId === shop.id && x.id !== pid && live(x) && x.stock > 0);
      if (other.length) items.push({ productId: pick(other).id, qty: 1 });
    }
    const spec = specOf[pid];
    const tk = shopThreadKey(shop.id, buyer);
    const talker = pick(shop.members);
    if (chance(0.22)) {
      const [q1, a1] = pick(C.CHAT_BEFORE[spec.cat] || C.CHAT_BEFORE["อื่นๆ"]);
      act(t - 25 * MIN, { type: "MESSAGE", item: { id: `m-${actN}`, from: buyer, to: talker, text: say(q1, buyer), date: iso(t - 25 * MIN), shopId: shop.id, buyerId: buyer, threadKey: tk, senderName: userById(buyer).name } });
      act(t - 12 * MIN, { type: "MESSAGE", item: { id: `m-${actN}`, from: talker, to: buyer, text: say(a1, talker), date: iso(t - 12 * MIN), shopId: shop.id, buyerId: buyer, threadKey: tk, senderName: userById(talker).name } });
    }
    const ok = act(t, { type: "ORDER", user: buyer, groups: [{ shopId: shop.id, items, pickupType: "meetup", pickup: "", time: "", payment: { method: "promptpay", slipUrl: `/assets/mock/slip/${shop.id}.svg` } }] });
    if (!ok) return;
    const order = state.orders[0];
    // ร้านตรวจสลิป
    const tPay = t + between(4, 45) * MIN;
    const slipFail = chance(0.03);
    schedule(tPay, () => {
      if (slipFail) {
        act(tPay, { type: "PAY_CHECK", id: order.id, user: talker, received: false });
        const tSlip = tPay + between(10, 50) * MIN;
        schedule(tSlip, () => act(tSlip, { type: "PAY_SLIP", id: order.id, user: buyer, slipUrl: `/assets/mock/slip/${order.shopId}.svg` }));
        const tPay2 = tSlip + between(5, 30) * MIN;
        schedule(tPay2, () => {
          act(tPay2, { type: "PAY_CHECK", id: order.id, user: talker, received: true });
          afterPaid(order.id, tPay2, buyer, talker, cfg);
        });
        return;
      }
      act(tPay, { type: "PAY_CHECK", id: order.id, user: talker, received: true });
      afterPaid(order.id, tPay, buyer, talker, cfg);
    });
  }

  function afterPaid(orderId, tPaid, buyer, talker, cfg) {
    const o = state.orders.find((x) => x.id === orderId);
    const slot = pick(cfg.slot);
    // พร้อมส่งมอบ: ของพร้อมขาย = ช่วงนัดรับถัดไป / รับจอง = เช้าวันที่ทำเสร็จ
    const tReady = o.leadDays ? Math.max(tPaid + HOUR, nextWorkdayAt(Date.parse(o.readyBy) - 12 * HOUR, "07:10")) : Math.max(tPaid + between(5, 30) * MIN, nextWorkdayAt(tPaid, slot) - between(15, 40) * MIN);
    const tk = shopThreadKey(o.shopId, buyer);
    schedule(tReady, () => {
      act(tReady, { type: "ORDER_STATUS", id: orderId, user: talker, status: "ready" });
      const tMeet = nextWorkdayAt(tReady + 5 * MIN, slot);
      const booth = chance(0.7);
      const shop = shopById(o.shopId);
      const loc = booth ? shop.boothLocation : pick(C.PICKUP_SPOTS);
      const proposer = chance(0.75) ? talker : buyer;
      const tSet = tReady + between(1, 8) * MIN;
      schedule(tSet, () => {
        const cur = state.chatAppointments.find((x) => x.threadKey === tk);
        const same = cur && cur.confirmed && cur.location === loc && cur.time === hm(tMeet);
        if (!same) {
          act(tSet, { type: "APPOINTMENT_SET", threadKey: tk, shopId: o.shopId, buyerId: buyer, location: loc, time: hm(tMeet), user: proposer });
          const tConf = tSet + between(2, 25) * MIN;
          schedule(tConf, () => act(tConf, { type: "APPOINTMENT_CONFIRM", threadKey: tk, shopId: o.shopId, buyerId: buyer, user: proposer === buyer ? talker : buyer, __soft: true }));
        }
        const tDone = tMeet + between(0, 12) * MIN;
        schedule(tDone, () => {
          // ร้านกดส่งมอบได้เมื่อมีนัดที่ยืนยันแล้ว (ถ้าออเดอร์ใหม่มาเปลี่ยนนัด ผู้ซื้อยืนยันรับของเอง)
          const done = !chance(0.35) && act(tDone, { type: "ORDER_STATUS", id: orderId, user: talker, status: "delivered", __soft: true });
          if (!done) act(tDone, { type: "ORDER_STATUS", id: orderId, user: buyer, status: "delivered" });
          if (chance(0.12)) {
            const tm = tDone + between(5, 40) * MIN;
            schedule(tm, () => act(tm, { type: "MESSAGE", item: { id: `m-${actN}`, from: buyer, to: talker, text: say(pick(C.CHAT_THANKS), buyer), date: iso(tm), shopId: o.shopId, buyerId: buyer, threadKey: tk, senderName: userById(buyer).name } }));
          }
          if (chance(0.42)) {
            const tr = tDone + between(1, 30) * HOUR;
            schedule(tr, () => {
              for (const it of o.items) {
                const spec = specOf[it.productId];
                if (state.reviews.some((r) => r.productId === it.productId && r.userId === buyer)) continue;
                const roll = rnd();
                const rating = roll < 0.55 ? 5 : roll < 0.9 ? 4 : 3;
                const pool = C.REVIEW_TEXT[spec.cat][rating === 5 ? 0 : rating === 4 ? 1 : 2];
                act(tr, { type: "REVIEW", item: { id: `rv-${it.productId}-${buyer}`, productId: it.productId, userId: buyer, rating, text: pick(pool), date: iso(tr) } });
                break;
              }
            });
          }
        });
      });
    });
  }

  // ความต้องการซื้อรายวัน (ตัดสินตอนเช้าของแต่ละวัน)
  workdays.forEach((_, d) => {
    const t = at(d, "06:30");
    schedule(t, () => {
      const dow = new Date(workdays[d] + 7 * HOUR).getUTCDay();
      const dayFactor = dow === 5 ? 1.25 : dow === 1 ? 0.85 : 1;
      for (const p of state.products) {
        const spec = specOf[p.id];
        if (!spec || !live(p) || !spec.rate) continue;
        const r = state.sellingRounds.filter((x) => x.productId === p.id).sort((a, b) => b.roundNo - a.roundNo)[0];
        const priceUp = r && r.price > spec.P ? 0.85 : 1; // ขึ้นราคาแล้วคนซื้อลดลงเล็กน้อย
        const n = poisson(spec.rate * dayFactor * priceUp * 0.62);
        const cfg = shopCfg[p.shopId];
        for (let k = 0; k < n; k++) {
          const to = orderTime(cfg, d) + k * between(3, 15) * MIN;
          schedule(Math.max(to, Date.parse(p.createdAt) + 2 * HOUR), () => placeOrder(Math.max(to, Date.parse(p.createdAt) + 2 * HOUR), p.id));
        }
      }
    });
  });

  // ---------- ติดตามร้าน กดใจสินค้า
  for (const s of C.SHOPS) {
    const n = between(2, 9);
    for (let i = 0; i < n; i++) {
      const u = pick(students);
      if (s.members.includes(u)) continue;
      const t = at(between(s.day + 1, 17), "20:10") + between(0, 100) * MIN;
      schedule(t, () => {
        const shop = shopById(s.id);
        if (shop && !(shop.followers || []).includes(u)) act(t, { type: "SHOP_FOLLOW", shopId: s.id, user: u });
      });
    }
  }

  // ---------- รันตามเวลา
  let guard = 0;
  while (heap.length) {
    popNext().fn();
    if (++guard > 200000) throw new Error("too many events");
  }

  // ---------- เก็บงานหลังจำลอง
  // ยอดเข้าชม / กดใจ (ไม่เขียนเป็น action ทีละครั้ง: ยอดเข้าชมสัมพันธ์กับจำนวนที่ขายได้จริง)
  for (const p of state.products) {
    const sold = state.orders.reduce((n, o) => n + o.items.filter((it) => it.productId === p.id).reduce((a, it) => a + it.qty, 0), 0);
    p.views = Math.round(sold * (2.2 + rnd() * 1.6) + between(6, 24));
    const shop = shopById(p.shopId);
    const wishers = new Set();
    const nw = Math.round(sold / 6) + between(0, 3);
    for (let i = 0; i < nw; i++) {
      const u = pick(students);
      if (!shop.members.includes(u)) wishers.add(u);
    }
    p.wishedBy = [...wishers];
  }
  // ป๊อปอัป "คุณผ่านบททดสอบแล้ว" ขึ้นครั้งเดียว: คนที่ผ่านมานานกว่า 1 วันเคยเห็นและปิดไปแล้ว
  for (const u of state.users)
    if (u.setupPassed && Date.parse(u.setupPassed) < NOW - 24 * HOUR) u.setupCongratsSeen = iso(Date.parse(u.setupPassed) + between(10, 120) * MIN);
  // แจ้งเตือนเก่ากว่า 1 วัน = อ่านแล้ว · เก็บต่อคนแค่ 40 รายการล่าสุด
  const keep = new Map();
  state.notifications = state.notifications
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .filter((n) => {
      const c = (keep.get(n.to) || 0) + 1;
      keep.set(n.to, c);
      return c <= 40;
    })
    .map((n) => (Date.parse(n.date) < NOW - 24 * HOUR ? { ...n, read: true } : n));
  state.messages.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return { state, fails };
}
