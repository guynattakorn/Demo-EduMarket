// App.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { isProductLive } from "./lib/product-review.js";
import { dropJoinParam } from "./components/ClassGate.jsx";
import { classCodeOf } from "./lib/accounts.js";
import { isShopOpen } from "./lib/shop-verify.js";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Avatar } from "./components/Avatar.jsx";
import { Icon } from "./components/ui.jsx";
import { PullSpinner } from "./components/PullSpinner.jsx";
import { isStandalone, useBackButton, useOnline, usePullToRefresh, useTopBounce } from "./lib/mobile.js";
import { rejectText, stampAction, useServerSync } from "./lib/sync.js";
import { Gu, dmThreadKey, isNoCap, shopThreadKey } from "./config/constants.js";
import { CartDrawer } from "./modals/CartDrawer.jsx";
import { ModalRouter } from "./modals/ModalRouter.jsx";
import { AdminPage } from "./pages/AdminPage.jsx";
import { ClassroomPage } from "./pages/ClassroomPage.jsx";
import { LearnPage } from "./pages/LearnPage.jsx";
import { LessonViewer } from "./pages/LessonViewer.jsx";
import { SetupFlowPage } from "./pages/SetupFlowPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { MarketPage } from "./pages/MarketPage.jsx";
import { MyShopPage } from "./pages/MyShopPage.jsx";
import { NotificationsPage } from "./pages/NotificationsPage.jsx";
import { TeacherShopsPage } from "./pages/TeacherShopsPage.jsx";
import { Yp } from "./state/context.js";
import { Qh, upgradeState } from "./state/migrate.js";
import { Up } from "./state/reducer.js";
import { hasValidToken, setToken } from "./lib/auth-token.js";

const AUTH_KEY = "edumarket_auth_user";
const ACTIVE_SHOP_KEY = "edumarket_active_shop";

const NAV = {
  student: [
    ["market", "ตลาดนัด", "cart"],
    ["lessons", "ห้องเรียน", "book"],
    ["messages", "ข้อความ", "chat"],
    ["shop", "ร้านของฉัน", "store"],
  ],
  teacher: [
    ["market", "ตลาดนัด", "cart"],
    ["classroom", "ห้องเรียน", "book"],
    ["messages", "ข้อความ", "chat"],
    ["analytics", "ร้านนักเรียน", "store"],
  ],
};

const TAB_KEY = "edumarket_tab"; // sessionStorage: reopen the same tab after a refresh

/** Server copy -> app state (same migration as the local copy); null when unusable. */
const migrateServerState = (raw) => (raw && raw.schema === 2 ? upgradeState(Qh(raw)) : null);

const savedTabFor = (role) => {
  try {
    const t = sessionStorage.getItem(TAB_KEY);
    return (NAV[role] || []).some(([key]) => key === t) ? t : null;
  } catch {
    return null;
  }
};

/** ?product=<id> deep link (from the share button) */
const takeProductLink = () => {
  try {
    const params = new URLSearchParams(location.search);
    const id = params.get("product");
    if (!id) return null;
    params.delete("product");
    const rest = params.toString();
    history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    return id;
  } catch {
    return null;
  }
};

/** ?shop=<code> ลิงก์ชวนเป็นเจ้าของร้าน */
const takeShopInvite = () => {
  try {
    const params = new URLSearchParams(location.search);
    const code = params.get("shop");
    if (!code) return null;
    params.delete("shop");
    const rest = params.toString();
    history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    return code;
  } catch {
    return null;
  }
};

/** v111: โครงข้อมูลว่าง (ไม่มีข้อมูลจำลอง) ใช้ระหว่างรอ /api/state จาก Supabase */
const emptyState = () => ({
  schema: 2,
  users: [],
  classes: [],
  shops: [],
  products: [],
  orders: [],
  reviews: [],
  progress: {},
  assignments: [],
  submissions: [],
  contents: [],
  logs: [],
  notifications: [],
  messages: [],
  feedback: [],
  promotions: [],
});

/** แคชในเครื่องจากครั้งก่อน (ข้อมูลจริงที่เคยโหลดจากเซิร์ฟเวอร์) · ไม่มีแคช = ข้อมูลว่างแล้วรอเซิร์ฟเวอร์ */
const hasCachedState = () => {
  try {
    return JSON.parse(localStorage.getItem(Gu))?.schema === 2;
  } catch {
    return false;
  }
};

function loadInitialState() {
  try {
    const saved = JSON.parse(localStorage.getItem(Gu));
    return upgradeState(saved?.schema === 2 ? Qh(saved) : emptyState());
  } catch {
    return upgradeState(emptyState());
  }
}

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

/** โครงหลักของแอป: state, auth (login/logout/auto-login), แท็บนำทาง — เดิมชื่อ Zh */
export function App() {
  const [data, rawDispatch] = useReducer(Up, null, loadInitialState);
  // v111: ไม่มีแคชในเครื่อง = รอข้อมูลจริงจากเซิร์ฟเวอร์ก่อน (ไม่โชว์ข้อมูลจำลอง) · ช้าเกิน 10 วินาทีค่อยเปิดหน้าให้ใช้ต่อ
  // v146: ไม่มีใครค้างล็อกอินไว้ = ไม่มีข้อมูลให้รอ (ข้อมูลอ่านได้หลังล็อกอินเท่านั้น) เปิดหน้าเข้าสู่ระบบเลย
  const [ready, setReady] = useState(() => hasCachedState() || !(readJson(AUTH_KEY)?.id && hasValidToken()));
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setReady(true), 10000);
    return () => clearTimeout(t);
  }, [ready]);
  const [account, setAccount] = useState(null); // the signed-in account
  const [adminView, setAdminView] = useState("admin"); // admin: "admin" | "student" | "teacher"
  const [adminTab, setAdminTab] = useState(null); // v146: บล็อกที่เปิดอยู่ในหน้าจัดการระบบ (null = หน้ารวม) ใช้ร่วมกับเมนูซ้ายบนเดสก์ท็อป
  const [tab, setTab] = useState("market");
  const [modal, setModalRaw] = useState(null);
  const [toastState, setToastState] = useState(null);
  const toast = useCallback((next) => {
    if (!next) return setToastState(null);
    setToastState(typeof next === "string" ? { text: next } : next);
  }, []);
  const [cart, setCart] = useState([]);
  const [lesson, setLesson] = useState(null);
  const [setup, setSetup] = useState(null); // ขั้นตั้งร้านที่เปิดอยู่ (setup/ ใน iframe): { startAt } | null
  const [newProduct, setNewProduct] = useState(false); // ร้านของฉัน -> "เพิ่มสินค้า" = หน้าตั้งร้านค้าใหม่ (6 ขั้น)
  const [cartOpen, setCartOpen] = useState(false);
  // v60: "ซื้อเลย" = จ่ายเฉพาะสินค้าชิ้นนั้น ไม่ยุ่งกับของในตะกร้า ({ productId, qty } หรือ null)
  const [buyNowLine, setBuyNowLine] = useState(null);
  useEffect(() => {
    if (!cartOpen) setBuyNowLine(null);
  }, [cartOpen]);
  const [inboxMode, setInboxMode] = useState("chat"); // "chat" | "notify"
  const [notifyFilter, setNotifyFilter] = useState("all");
  const [chat, setChat] = useState(null); // { threadKey, shopId, buyerId, peerId, contextProductId, contextOrderId }
  const [shopTab, setShopTab] = useState("home");
  const [activeShopId, setActiveShopIdRaw] = useState(null);
  const [classFocus, setClassFocus] = useState(null); // v74: { classId, section } เปิดหน้าห้องเรียนที่บล็อกนั้น
  // v74: หน้าเต็มจอ (หน้าร้าน/สินค้า/งาน) ล็อกการเลื่อนของหน้าหลักไว้ ถ้าปิดสลับลำดับ ล็อกอาจค้างจนเลื่อนหน้าไม่ได้
  // ไม่มีหน้าเต็มจอเปิดอยู่เมื่อไร ปลดล็อกเสมอ
  useEffect(() => {
    if (!modal && document.body.style.overflow === "hidden") document.body.style.overflow = "";
  }, [modal, tab]);

  // v78: เก็บข้อมูลไว้ในเครื่องเป็นแคชเท่านั้น (เปิดแอปเร็ว/ออฟไลน์) — ไม่ส่งข้อมูลทั้งก้อนขึ้นเซิร์ฟเวอร์อีกแล้ว
  // v146: เก็บเฉพาะตอนล็อกอินอยู่ (ออกจากระบบแล้วไม่เหลือข้อมูลของใครในเครื่อง)
  useEffect(() => {
    if (!account) return;
    try {
      localStorage.setItem(Gu, JSON.stringify(data));
    } catch {
      toast("พื้นที่จัดเก็บเต็ม ข้อมูลล่าสุดยังไม่ถูกบันทึก ลองใช้ไฟล์แนบขนาดเล็กลง");
    }
  }, [data, account]);

  // v146: ลิงก์แชร์สินค้าที่เปิดก่อนล็อกอิน: เปิดสินค้าให้เมื่อข้อมูลมาถึง
  const pendingProductRef = useRef(null);
  useEffect(() => {
    const id = pendingProductRef.current;
    if (!id || !account || !data.products.some((p) => p.id === id)) return;
    pendingProductRef.current = null;
    setModalRaw((m) => m || { type: "product", id });
  }, [account, data.products]);

  // Auto-login from the saved session.
  useEffect(() => {
    try {
      const saved = readJson(AUTH_KEY);
      // v146: ไม่มี token (เข้าระบบก่อนมีระบบ token) หรือ token หมดอายุ = เข้าสู่ระบบใหม่หนึ่งครั้ง
      if (saved && saved.id && !hasValidToken()) {
        localStorage.removeItem(AUTH_KEY);
        setToken("");
      } else if (saved && saved.id) {
        const found = data.users.find((u) => u.id === saved.id) || saved;
        setAccount(found);
        setAdminView(found.role === "admin" ? "admin" : found.role);
        setTab(savedTabFor(found.role) || (found.role === "teacher" ? "classroom" : "market"));
        const productId = takeProductLink();
        if (productId && data.products.some((p) => p.id === productId)) setModalRaw({ type: "product", id: productId });
        const invite = found.role === "student" ? takeShopInvite() : null;
        if (invite) setModalRaw({ type: "shopForm", invite });
        // v79: นักเรียนที่เข้าระบบค้างไว้แล้วเปิดลิงก์ชวนเข้าห้อง = ถามเข้าห้องเลย (เดิมไม่มีอะไรขึ้น)
        else if (found.role === "student") askJoinFromLink(found);
      }
    } catch (err) {}
  }, []);

  // Remember the open tab for this browser session.
  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, tab);
    } catch {}
  }, [tab]);

  // v78: ทุกการกดส่งเป็น action ไปให้เซิร์ฟเวอร์ (src/lib/sync.js) แล้วดึงข้อมูลล่าสุดลงมา
  const dataRef = useRef(data);
  dataRef.current = data;
  const accountRef = useRef(account);
  accountRef.current = account;
  const removedRef = useRef(null);
  const { send, refresh, refreshing, clearOutbox } = useServerSync({
    dispatch: (action) => {
      if (action?.type === "REPLACE_STATE") setReady(true);
      rawDispatch(action);
    },
    migrate: migrateServerState,
    getData: () => dataRef.current,
    onRejected: (action, body) => {
      const text = rejectText(action, body);
      if (text) toast(text);
    },
    onAccountRemoved: () => removedRef.current?.(),
    onAuthRequired: () => authLostRef.current?.(),
  });
  const authLostRef = useRef(null);
  /** dispatch ของแอป: เปลี่ยนในเครื่องทันที + ส่งให้เซิร์ฟเวอร์ · __local = เปลี่ยนเฉพาะในเครื่อง (ไม่ส่ง) */
  const dispatch = useCallback(
    (action) => {
      if (!action || action.type === "REPLACE_STATE" || action.__local || !accountRef.current?.id) return rawDispatch(action);
      const stamped = stampAction(action, accountRef.current.id);
      send(stamped);
      rawDispatch(stamped);
    },
    [send],
  );
  const pull = usePullToRefresh(refresh, Boolean(account));
  const contentRef = useRef(null);
  useTopBounce(contentRef, Boolean(account)); // v124: เด้งเบา ๆ ตอนเลื่อนขึ้นชนขอบบน
  const online = useOnline();

  useEffect(() => {
    if (!toastState) return;
    const timer = setTimeout(() => setToastState(null), 4200);
    return () => clearTimeout(timer);
  }, [toastState]);

  const role = account?.role === "admin" ? adminView : account?.role;
  // Admins "view as" the demo student/teacher account.
  const user =
    (account?.role === "admin" && adminView !== "admin"
      ? data.users.find((u) => u.id === (adminView === "student" ? "student1" : "teacher1")) ||
        data.users.find((u) => u.role === adminView)
      : data.users.find((u) => u.id === account?.id)) || account;

  // v81: สินค้าชิ้นแรกผ่านการตรวจของแอดมิน → ป๊อปอัป "คุณผ่านบททดสอบแล้ว" (ครั้งเดียว ไม่ขึ้นทับปั้นร้านหรือหน้าต่างอื่น)
  useEffect(() => {
    if (account?.role !== "student" || !user?.setupPassed || user.setupCongratsSeen || modal || setup) return;
    setModalRaw({ type: "passed" });
  }, [account?.role, user?.setupPassed, user?.setupCongratsSeen, modal, setup]);

  // Remember the last shop the user managed.
  useEffect(() => {
    if (!user?.id) return;
    const saved = readJson(ACTIVE_SHOP_KEY) || {};
    setActiveShopIdRaw(saved[user.id] || null);
  }, [user?.id]);
  const setActiveShopId = useCallback(
    (shopId) => {
      setActiveShopIdRaw(shopId);
      try {
        const saved = readJson(ACTIVE_SHOP_KEY) || {};
        saved[user?.id] = shopId;
        localStorage.setItem(ACTIVE_SHOP_KEY, JSON.stringify(saved));
      } catch {}
    },
    [user?.id],
  );

  const navigate = useCallback((nextTab) => {
    setNewProduct(false);
    setTab(nextTab);
    setLesson(null);
    setSetup(null);
    setCartOpen(false);
    window.scrollTo?.({ top: 0 });
  }, []);

  const openMyOrders = useCallback(() => {
    setNotifyFilter("orders");
    setInboxMode("notify");
    setTab("messages");
    setLesson(null);
    setCartOpen(false);
    setModalRaw(null);
    window.scrollTo?.({ top: 0 });
  }, []);

  /** Open a chat room: shop thread (shopId + buyerId) or a direct chat (peerId). */
  const openChat = useCallback(
    ({ shopId = null, buyerId = null, peerId = null, contextProductId = null, contextOrderId = null }) => {
      let next;
      if (shopId) {
        const buyer = buyerId || user.id;
        next = { threadKey: shopThreadKey(shopId, buyer), shopId, buyerId: buyer, peerId: null };
      } else if (peerId) {
        // A legacy "chat with person" request: use the shop thread when one side owns a shop.
        const peerShop = data.shops.find((s) => s.members.includes(peerId) && !s.members.includes(user.id));
        const myShop = data.shops.find((s) => s.members.includes(user.id) && !s.members.includes(peerId));
        const peerRole = data.users.find((u) => u.id === peerId)?.role;
        if (peerRole !== "teacher" && role !== "teacher" && peerShop)
          next = { threadKey: shopThreadKey(peerShop.id, user.id), shopId: peerShop.id, buyerId: user.id };
        else if (peerRole !== "teacher" && role !== "teacher" && myShop)
          next = { threadKey: shopThreadKey(myShop.id, peerId), shopId: myShop.id, buyerId: peerId };
        else next = { threadKey: dmThreadKey(user.id, peerId), shopId: null, buyerId: null, peerId };
      } else return;
      // v54: เปิดแชทจากหน้าอื่น (เช่น หน้าสินค้าในตลาดนัด) กดย้อนกลับแล้วกลับไปหน้านั้น ไม่ใช่รายการข้อความ
      setChat({ ...next, contextProductId, contextOrderId, returnTab: tab !== "messages" ? tab : null });
      setModalRaw(null);
      setCartOpen(false);
      setLesson(null);
      setInboxMode("chat");
      setTab("messages");
    },
    [data.shops, data.users, user?.id, role, tab],
  );

  /** ปิดห้องแชท: ถ้าเปิดมาจากแท็บอื่นให้กลับไปแท็บนั้น */
  const closeChat = useCallback(() => {
    const back = chat?.returnTab;
    setChat(null);
    if (back) {
      setInboxMode("chat");
      setTab(back);
    }
  }, [chat]);

  // Backward compatible modal opener: {type:"chat", to} now opens the chat page.
  const setModal = useCallback(
    (next) => {
      if (next?.type === "chat") return openChat({ peerId: next.to, contextOrderId: next.orderId, contextProductId: next.productId });
      if (next?.type === "cart") {
        setModalRaw(null);
        return setCartOpen(true);
      }
      setModalRaw(next);
    },
    [openChat],
  );

  const login = (requestedRole, accountObj) => {
    const next =
      accountObj ||
      (requestedRole === "teacher"
        ? data.users.find((u) => u.id === "teacher1")
        : requestedRole === "admin"
          ? data.users.find((u) => u.id === "admin1")
          : data.users.find((u) => u.id === "student1")) ||
      data.users.find((u) => u.role === requestedRole);
    if (!next) return toast("ยังโหลดข้อมูลไม่เสร็จ ลองใหม่อีกครั้ง");
    // v78: เครื่องใหม่ที่ยังไม่มีรายชื่อนี้ ใส่ไว้ในเครื่องก่อน (ไม่ส่งขึ้นเซิร์ฟเวอร์) แล้วดึงข้อมูลจริงลงมาทันที
    if (!data.users.some((u) => u.id === next.id)) rawDispatch({ type: "USER", item: next, __local: true });
    accountRef.current = next;
    if (!hasCachedState()) setReady(false); // v146: ยังไม่มีข้อมูลในเครื่อง = โชว์กำลังโหลดจนข้อมูลจริงมาถึง
    setAccount(next);
    refresh();
    setAdminView(next.role === "admin" ? "admin" : next.role);
    setTab(next.role === "teacher" ? "classroom" : "market");
    setCart([]);
    const productId = takeProductLink();
    if (productId) pendingProductRef.current = productId;
    const invite = next.role === "student" ? takeShopInvite() : null;
    if (invite) setModalRaw({ type: "shopForm", invite });
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(next));
    } catch (err) {}
    if (next.role === "student" && !invite) askJoinFromLink(next);
  };

  /** ?join=<รหัสห้อง> ขึ้นหน้าต่างเข้าห้อง ถ้ายังไม่ได้อยู่ห้องนั้น */
  function askJoinFromLink(student) {
    const code = new URLSearchParams(location.search).get("join");
    if (!code) return;
    const cls = data.classes.find((c) => c.code === classCodeOf(code));
    // เอารหัสออกจากลิงก์ก่อนเปิดหน้าต่าง (ปิดหน้าต่าง = ย้อนประวัติ ลิงก์เดิมจะไม่กลับมาถามซ้ำ)
    dropJoinParam();
    if (cls && cls.id === student.classId) return;
    setModalRaw({ type: "join", code });
  }

  const logout = () => {
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch (err) {}
    setToken("");
    if (accountRef.current?.id) clearOutbox(accountRef.current.id);
    // v146: ลบข้อมูลที่แคชไว้ในเครื่อง (เครื่องที่ใช้ร่วมกันจะไม่เหลือแชท/เบอร์โทรของใคร)
    try {
      localStorage.removeItem(Gu);
    } catch (err) {}
    rawDispatch({ type: "REPLACE_STATE", state: upgradeState(emptyState()) });
    pendingProductRef.current = null;
    setAdminTab(null);
    accountRef.current = null;
    setAccount(null);
    setModalRaw(null);
    setLesson(null);
    setSetup(null);
    setCart([]);
    setCartOpen(false);
    setChat(null);
    setTab("market");
  };

  // v78: บัญชีถูกแอดมินลบระหว่างใช้งาน -> ออกจากระบบ
  removedRef.current = () => {
    logout();
    toast("บัญชีนี้ถูกลบออกจากระบบแล้ว ติดต่อครูหรือแอดมิน");
  };
  // v146: เซิร์ฟเวอร์ไม่รับ token (ไม่มี/หมดอายุ) -> ออกจากระบบแล้วให้เข้าใหม่
  authLostRef.current = () => {
    if (!accountRef.current) return;
    logout();
    toast("กรุณาเข้าสู่ระบบอีกครั้ง");
  };

  // Phone back button / swipe-back closes the top layer first, then returns to the home tab.
  const homeTab = role === "teacher" ? "classroom" : "market";
  const chatRoomOpen = tab === "messages" && inboxMode === "chat" && Boolean(chat);
  const setupOpen = tab === "shop" && Boolean(setup);
  const newProductOpen = tab === "shop" && newProduct && !setup;
  const hasLayer = Boolean(account) && (Boolean(modal) || cartOpen || Boolean(lesson) || setupOpen || newProductOpen || chatRoomOpen || (role !== "admin" && tab !== homeTab));
  useBackButton(hasLayer, () => {
    if (modal) setModalRaw(null);
    else if (cartOpen) setCartOpen(false);
    else if (setupOpen) setSetup(null);
    else if (newProductOpen) setNewProduct(false);
    else if (lesson) setLesson(null);
    else if (chatRoomOpen) closeChat();
    else if (role !== "admin" && tab !== homeTab) navigate(homeTab);
  });

  const addToCart = useCallback(
    (productId, deltaQty = 1, { silent = false } = {}) => {
      const product = data.products.find((p) => p.id === productId);
      if (!product || !isProductLive(product) || product.stock < 1) {
        toast("สินค้านี้ไม่พร้อมจำหน่ายแล้ว");
        return false;
      }
      if (!isShopOpen(data.shops.find((s) => s.id === product.shopId))) {
        toast("ร้านนี้ยังไม่เปิดขาย");
        return false;
      }
      const existing = cart.find((c) => c.productId === productId);
      const currentQty = existing?.qty || 0;
      const nextQty = currentQty + Math.max(1, Number(deltaQty) || 1);
      if (nextQty > product.stock) {
        toast(`จำนวนในตะกร้าครบสต็อกแล้ว (${product.stock} ชิ้น)`);
        return false;
      }
      setCart(existing ? cart.map((c) => (c.productId === productId ? { ...c, qty: nextQty } : c)) : [...cart, { productId, qty: nextQty }]);
      if (!silent) {
        toast({
          text: deltaQty > 1 ? `เพิ่ม ${deltaQty} ชิ้นลงตะกร้าแล้ว` : "เพิ่มลงตะกร้าแล้ว",
          actionLabel: "ดูตะกร้า ›",
          onAction: () => {
            setModalRaw(null);
            setCartOpen(true);
          },
        });
      }
      return true;
    },
    [data.products, cart, toast],
  );

  /** ซื้อเลย: ตรวจแบบเดียวกับใส่ตะกร้า แล้วเปิดหน้าสั่งซื้อของชิ้นนี้ชิ้นเดียว */
  const buyNow = useCallback(
    (productId, qty = 1) => {
      const product = data.products.find((p) => p.id === productId);
      if (!product || !isProductLive(product) || product.stock < 1) {
        toast("สินค้านี้ไม่พร้อมจำหน่ายแล้ว");
        return false;
      }
      if (!isShopOpen(data.shops.find((s) => s.id === product.shopId))) {
        toast("ร้านนี้ยังไม่เปิดขาย");
        return false;
      }
      setModalRaw(null);
      // v112: ซื้อเลยตามจำนวนที่เลือกจากหน้าสินค้า (จำกัดไม่เกินสต็อก)
      const n = isNoCap(product) ? Math.max(1, qty) : Math.min(Math.max(1, qty), product.stock);
      setBuyNowLine({ productId, qty: n });
      setCartOpen(true);
      return true;
    },
    [data.products, data.shops, toast],
  );

  const unread = data.notifications.filter((n) => n.to === user?.id && !n.read).length;
  // v111: สินค้าที่ถูกลบหรือปิดการขายไปแล้ว เอาออกจากตะกร้าเอง (ไม่ให้ตัวเลขบนตะกร้าค้าง)
  useEffect(() => {
    if (!cart.length || !data.products.length) return;
    const left = cart.filter((c) => data.products.some((p) => p.id === c.productId && p.active !== false));
    if (left.length !== cart.length) setCart(left);
  }, [cart, data.products]);
  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  const navItems = role === "admin" ? [] : NAV[role] || NAV.student;
  // v146: แอดมินบนเดสก์ท็อป: เมนูซ้ายเดิมว่างเปล่า → ใส่บล็อกของหน้าจัดการระบบ (บล็อกเดียวกับการ์ดในหน้ารวม) · มือถือไม่มีแถบล่างเหมือนเดิม
  const adminSide =
    role === "admin"
      ? [
          [null, "ภาพรวม", "grid"],
          ["posts", "ตรวจสินค้า", "check"],
          ["classes", "ห้องเรียน", "school"],
          ["teachers", "คุณครู", "users"],
          ["students", "นักเรียน", "user"],
          ["shops", "ร้านค้า", "store"],
        ]
      : [];

  const ctx = {
    adminTab,
    setAdminTab,
    data,
    dispatch,
    user,
    role,
    account,
    tab,
    setTab: navigate,
    modal,
    setModal,
    toast,
    logout,
    cart,
    setCart,
    addToCart,
    lesson,
    setLesson,
    setup,
    // ขั้นตั้งร้านเปิดในแท็บร้านของฉัน ปิดแล้วกลับหน้าที่เปิดมา (หน้าตั้งร้านค้าใหม่ หรือ Learning Loop)
    openSetup: (startAt = null) => {
      setLesson(null);
      setSetup({ startAt });
      setTab("shop");
    },
    closeSetup: () => setSetup(null),
    newProduct,
    openNewProduct: () => {
      setSetup(null);
      setNewProduct(true);
      setTab("shop");
      window.scrollTo?.({ top: 0 });
    },
    closeNewProduct: () => setNewProduct(false),
    cartOpen,
    buyNow,
    buyNowLine,
    setBuyNowLine,
    setCartOpen,
    inboxMode,
    setInboxMode,
    notifyFilter,
    setNotifyFilter,
    openMyOrders,
    chat,
    setChat,
    closeChat,
    openChat,
    shopTab,
    setShopTab,
    activeShopId,
    setActiveShopId,
    classFocus,
    setClassFocus,
  };

  const page =
    role === "admin" ? (
      <AdminPage />
    ) : tab === "market" ? (
      <MarketPage />
    ) : tab === "lessons" ? ( // v81: ไม่ต้องมีรหัสห้องแล้ว นักเรียนเข้าการบ้านและร้านของฉันได้เลย
      lesson ? <LessonViewer moduleId={lesson} /> : <LearnPage />
    ) : tab === "classroom" ? (
      <ClassroomPage />
    ) : tab === "shop" ? (
      setup ? <SetupFlowPage startAt={setup.startAt} /> : <MyShopPage />
    ) : tab === "analytics" ? (
      <TeacherShopsPage />
    ) : (
      <NotificationsPage />
    );

  const brand = (
    <a
      href="#"
      className="brand"
      onClick={(ev) => {
        ev.preventDefault();
        if (role !== "admin") navigate(role === "teacher" ? "classroom" : "market");
      }}
    >
      <span className="brand-mark">
        e<span>m</span>
      </span>
      <span className="brand-name">
        edu<span className="brand-thin">market</span>
      </span>
    </a>
  );

  if (!ready)
    return (
      <div className="app-loading" role="status" aria-live="polite">
        <span className="brand-mark">
          e<span>m</span>
        </span>
        <p>กำลังโหลดข้อมูล…</p>
      </div>
    );

  return (
    <Yp.Provider value={ctx}>
      {account ? (
        <div className={"shell" + (navItems.length ? " has-nav" : " no-nav") + (account.role === "admin" ? " is-admin" : "")}>
          <aside className="side-nav" aria-label="เมนูหลัก">
            {brand}
            <nav className="side-nav-items">
              {adminSide.map(([key, label, icon]) => (
                <button
                  className={"nav-item" + (adminTab === key ? " active" : "")}
                  aria-current={adminTab === key ? "page" : undefined}
                  onClick={() => (setAdminTab(key), window.scrollTo(0, 0))}
                  key={label}
                >
                  <span className="nav-icon">
                    <Icon name={icon} />
                  </span>
                  <span className="nav-label">{label}</span>
                </button>
              ))}
              {navItems.map(([key, label, icon]) => (
                <button
                  className={"nav-item" + (tab === key ? " active" : "")}
                  aria-current={tab === key ? "page" : undefined}
                  onClick={() => navigate(key)}
                  key={key}
                >
                  <span className="nav-icon">
                    <Icon name={icon} />
                    {key === "messages" && unread > 0 && <b className="badge-count">{unread}</b>}
                  </span>
                  <span className="nav-label">{label}</span>
                </button>
              ))}
            </nav>
            <div className="side-nav-user">
              <Avatar name={user?.name} id={user?.id} />
              <div className="side-nav-user-name">
                <strong className="truncate">{user?.name}</strong>
                <small>{role === "teacher" ? "ครู" : role === "admin" ? "แอดมิน" : "นักเรียน"}</small>
              </div>
              <button className="icon-btn" onClick={logout} aria-label="ออกจากระบบ" title="ออกจากระบบ">
                <Icon name="logout" />
              </button>
            </div>
          </aside>

          <div className="shell-main">
            {account.role === "admin" && (
              <div className="admin-viewbar">
                <div className="segmented-control" role="tablist" aria-label="สลับมุมมอง">
                  {[
                    ["admin", "จัดการระบบ"],
                    ["student", "มุมมองนักเรียน"],
                    ["teacher", "มุมมองครู"],
                  ].map(([key, label]) => (
                    <button
                      role="tab"
                      aria-selected={adminView === key}
                      className={adminView === key ? "selected" : ""}
                      onClick={() => {
                        setAdminView(key);
                        navigate(key === "teacher" ? "classroom" : "market");
                        setModalRaw(null);
                        setCart([]);
                        setChat(null);
                      }}
                      key={key}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(tab !== "market" || role === "admin") && (
              <header className="mobile-topbar">
                {brand}
                <div className="mobile-topbar-user">
                  {/* v133: ตะกร้าอยู่หน้าตลาดนัดเท่านั้น */}
                  {false && (
                    <button
                      type="button"
                      className="icon-btn topbar-cart-btn"
                      onClick={() => setCartOpen(true)}
                      aria-label={`ตะกร้าสินค้า ${cartCount} ชิ้น`}
                    >
                      <Icon name="cart" size={21} />
                      {cartCount > 0 && <b className="badge-count">{cartCount}</b>}
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn topbar-profile-btn"
                    onClick={() => setModal({ type: "profile" })}
                    aria-label={`โปรไฟล์ ${user?.name || ""}`}
                    title="โปรไฟล์"
                  >
                    <Avatar name={user?.name} id={user?.id} size="small" />
                  </button>
                </div>
              </header>
            )}

            {!online && (
              <div className="offline-banner" role="status">
                ออฟไลน์ · จะบันทึกขึ้นเซิร์ฟเวอร์เมื่อกลับมาออนไลน์
              </div>
            )}
            {(pull > 0 || refreshing) && <PullSpinner pull={pull} refreshing={refreshing} />}
            <main className="content" ref={contentRef}>{page}</main>
          </div>

          {navItems.length > 0 && (
            <nav className="bottom-nav" aria-label="เมนูหลัก">
              {navItems.map(([key, label, icon]) => (
                <button
                  className={"bottom-nav-item" + (tab === key ? " active" : "")}
                  aria-current={tab === key ? "page" : undefined}
                  onClick={() => navigate(key)}
                  key={key}
                >
                  <span className="nav-icon">
                    <Icon name={icon} size={22} />
                    {key === "messages" && unread > 0 && <b className="badge-count">{unread}</b>}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      ) : (
        <LoginPage onLogin={login} data={data} />
      )}
      {toastState && (
        <div className="toast" role="status">
          <Icon name="check" size={18} />
          <span className="toast-text">{toastState.text}</span>
          {toastState.actionLabel && toastState.onAction && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                const fn = toastState.onAction;
                setToastState(null);
                fn();
              }}
            >
              {toastState.actionLabel}
            </button>
          )}
        </div>
      )}
      {modal && account && <ModalRouter modal={modal} />}
      {cartOpen && account && <CartDrawer />}
    </Yp.Provider>
  );
}
