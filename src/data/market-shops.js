// data/market-shops.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ร้านตัวอย่างเพิ่มเติมในตลาดนัด (8 ร้าน 24 สินค้า) พร้อมรีวิวและออเดอร์ที่ส่งมอบแล้ว
// รูปสินค้าอยู่ใน assets/products (ที่มาใน CREDITS.md)

const img = (file) => "/assets/products/" + file + ".jpg";

const STUDENTS = [
  { id: "student5", name: "น้ำฝน", classId: "c2" },
  { id: "student6", name: "กานต์", classId: "c2" },
  { id: "student7", name: "แพรว", classId: "c1" },
  { id: "student8", name: "ภีม", classId: "c2" },
  { id: "student9", name: "ข้าวหอม", classId: "c1" },
  { id: "student10", name: "นิว", classId: "c2" },
  { id: "student11", name: "เบลล่า", classId: "c1" },
  { id: "student12", name: "โจ้", classId: "c2" },
];

// [shopId, owner, partner, name, tagline, color, booth, hours, products]
// product: [id, name, price, cost, stock, category, image, description, leadDays, views, wishBase]
const SHOPS = [
  ["s4", "student5", "student6", "ชาเย็นหน้าเสาธง", "เครื่องดื่มเย็น ๆ ช่วงพัก", "sky", "ศาลาหน้าเสาธง", "พักเช้า 10:20–10:40 น.", [
    ["p101", "ชานมไข่มุก หวานน้อย", 35, 14, 30, "อาหาร & เครื่องดื่ม", "bubble-tea", "ชานมชงสดทุกเช้า ไข่มุกต้มใหม่ เลือกความหวานได้", 0, 84, 12],
    ["p102", "กาแฟเย็น นมสด", 35, 15, 20, "อาหาร & เครื่องดื่ม", "iced-coffee", "กาแฟคั่วกลาง นมสดเต็มแก้ว", 0, 61, 7],
    ["p103", "มะนาวโซดา", 25, 8, 25, "อาหาร & เครื่องดื่ม", "lemon-soda", "มะนาวคั้นสด โซดาซ่า ๆ ดับร้อน", 0, 47, 5],
  ]],
  ["s5", "student7", "student9", "อบอุ่นเบเกอรี่", "ขนมอบใหม่ทุกเช้าวันจันทร์–ศุกร์", "peach", "โรงอาหารกลาง", "พักเช้า 10:20–10:40 น.", [
    ["p104", "ครัวซองต์เนยสด", 30, 13, 15, "อาหาร & เครื่องดื่ม", "croissant", "อบเช้าวันนี้ กรอบนอกนุ่มใน", 0, 72, 10],
    ["p105", "คุกกี้ช็อกชิป 3 ชิ้น", 25, 9, 24, "อาหาร & เครื่องดื่ม", "cookies", "ช็อกโกแลตชิปเต็มคำ ถุงละ 3 ชิ้น", 0, 66, 9],
    ["p106", "มัฟฟินบลูเบอร์รี่", 28, 11, 12, "อาหาร & เครื่องดื่ม", "muffin", "บลูเบอร์รี่สดในเนื้อมัฟฟิน สั่งล่วงหน้า 1 วัน", 1, 38, 4],
  ]],
  ["s6", "student8", "student10", "ผลไม้เย็นใจ", "ผลไม้สดหั่นพร้อมทาน", "lime", "ใต้ตึกเรียน 3", "พักเที่ยง 12:00–13:00 น.", [
    ["p107", "แตงโมหั่นเย็น", 20, 7, 20, "อาหาร & เครื่องดื่ม", "watermelon", "แตงโมหวานกรอบ แช่เย็นจัด", 0, 53, 6],
    ["p108", "ข้าวเหนียวมะม่วง", 45, 22, 10, "อาหาร & เครื่องดื่ม", "mango-sticky-rice", "มะม่วงน้ำดอกไม้ ข้าวเหนียวมูนกะทิ", 1, 91, 15],
    ["p109", "ผลไม้รวมถ้วย", 30, 12, 18, "อาหาร & เครื่องดื่ม", "fruit-cup", "ผลไม้ตามฤดูกาล 5 อย่างในถ้วยเดียว", 0, 44, 5],
  ]],
  ["s7", "student6", "student12", "ข้าวกล่องพักเที่ยง", "อิ่มท้อง ราคานักเรียน", "yellow", "โรงอาหารกลาง", "พักเที่ยง 12:00–13:00 น.", [
    ["p110", "ข้าวผัดไข่ดาว", 40, 18, 20, "อาหาร & เครื่องดื่ม", "fried-rice-egg", "ข้าวผัดหอมกระทะ ไข่ดาวกรอบ", 0, 77, 8],
    ["p111", "ข้าวผัดหน้าไข่เจียว", 40, 18, 15, "อาหาร & เครื่องดื่ม", "omelette-rice", "ไข่เจียวฟูหนานุ่มบนข้าวผัด", 0, 58, 6],
    ["p112", "ข้าวผัดต้นหอม", 35, 15, 15, "อาหาร & เครื่องดื่ม", "fried-rice", "ข้าวผัดสูตรบ้าน โรยต้นหอม", 0, 31, 3],
  ]],
  ["s8", "student11", "student5", "ไหมพรมยิ้ม", "ของถักมือ ชิ้นเดียวในโรงเรียน", "pink", "หน้าห้องพักครู", "หลังเลิกเรียน 15:30–16:30 น.", [
    ["p113", "ตะกร้าโครเชต์ใส่ของ", 89, 38, 6, "แฮนด์เมด", "crochet-basket", "ถักจากเชือกผ้าคอตตอน ใส่ปากกาหรือของจุกจิก", 3, 49, 11],
    ["p114", "ยางรัดผมผ้าลายดอก", 29, 9, 30, "แฮนด์เมด", "scrunchies", "ผ้าคอตตอนลายดอก ไม่ดึงผม", 0, 63, 14],
    ["p115", "กระเป๋าผ้าลายหัวใจ", 120, 55, 5, "แฮนด์เมด", "tote-bag", "เย็บมือ ใส่หนังสือ A4 ได้", 5, 40, 9],
  ]],
  ["s9", "student9", "student7", "หอมละมุน", "เทียนหอมและสบู่ทำมือ", "lavender", "ศาลาหน้าเสาธง", "หลังเลิกเรียน 15:30–16:30 น.", [
    ["p116", "เทียนหอมในโหล", 69, 28, 10, "แฮนด์เมด", "candle", "ไขถั่วเหลือง กลิ่นวานิลลา จุดได้ 15 ชั่วโมง", 2, 35, 6],
    ["p117", "สบู่ทำมือ ก้อนละ", 35, 12, 20, "แฮนด์เมด", "soap", "สบู่น้ำมันมะพร้าว อ่อนโยนต่อผิว", 0, 29, 4],
    ["p118", "เทียนหอมลาเวนเดอร์", 79, 32, 8, "แฮนด์เมด", "candle-bottle", "กลิ่นลาเวนเดอร์ ช่วยให้ผ่อนคลายก่อนนอน", 2, 26, 5],
  ]],
  ["s10", "student10", "student8", "เครื่องเขียนพาสเทล", "ของใช้ในห้องเรียน สีสบายตา", "lime", "หน้าห้องพักครู", "พักเที่ยง 12:00–13:00 น.", [
    ["p119", "ปากกาไฮไลต์สีพาสเทล", 15, 6, 40, "เครื่องเขียน", "highlighter", "สีอ่อน ไม่ทะลุกระดาษ", 0, 58, 7],
    ["p120", "ดินสอสี 12 สี", 45, 24, 15, "เครื่องเขียน", "colored-pencils", "สีสด เหลาง่าย พร้อมกล่อง", 0, 33, 3],
    ["p121", "ที่คั่นหนังสือวาดมือ", 19, 5, 25, "เครื่องเขียน", "bookmark", "วาดลายเส้นทีละชิ้น เคลือบกันน้ำ", 0, 42, 8],
  ]],
  ["s11", "student12", "student11", "ต้นไม้จิ๋วบนโต๊ะ", "แคคตัสและไม้อวบน้ำ เลี้ยงง่าย", "peach", "ใต้ตึกเรียน 3", "พักเที่ยง 12:00–13:00 น.", [
    ["p122", "แคคตัสกระถางดินเผา", 59, 25, 12, "แฮนด์เมด", "cactus-clay", "รดน้ำสัปดาห์ละครั้ง วางริมหน้าต่าง", 0, 46, 9],
    ["p123", "ไม้อวบน้ำกระถางฟ้า", 65, 28, 8, "แฮนด์เมด", "succulent", "กระถางเพ้นท์มือ เลือกสีได้", 1, 39, 7],
    ["p124", "แคคตัสกระถางขาว", 49, 20, 10, "แฮนด์เมด", "cactus-white", "ขนาดพอดีโต๊ะเรียน", 0, 28, 4],
  ]],
];

const REVIEW_TEXT = [
  [5, "อร่อยมาก ไว้มาซื้ออีกนะ"],
  [5, "รับของตรงเวลา ร้านน่ารัก"],
  [4, "คุ้มราคา ของตรงรูป"],
  [5, "ชอบมาก บอกเพื่อนต่อแล้ว"],
  [4, "ดีค่ะ อยากให้มีหลายแบบกว่านี้"],
];
const BUYERS = ["student1", "student2", "student3", "student4", "student5", "student7", "student9", "student11"];

/** ร้าน สินค้า ผู้ขาย รีวิว และออเดอร์ส่งมอบแล้วของตลาดตัวอย่าง (เวลาอิงจาก now) */
export function marketExtras(now = Date.now()) {
  const at = (daysAgo, hour) => {
    const d = new Date(now - daysAgo * 864e5);
    d.setUTCHours(hour - 7, (daysAgo * 7) % 50, 0, 0);
    return d.toISOString();
  };
  const users = STUDENTS.map((s) => ({ ...s, role: "student", avatar: "" }));
  const shops = [],
    products = [],
    reviews = [],
    orders = [];
  SHOPS.forEach(([id, ownerId, partner, name, tagline, color, boothLocation, openHours, items], si) => {
    shops.push({ id, name, tagline, members: [ownerId, partner], classId: STUDENTS.find((s) => s.id === ownerId).classId, emoji: "", color, ownerId, boothLocation, openHours });
    items.forEach(([pid, pname, price, cost, stock, category, image, description, leadDays, views, wishBase], pi) => {
      products.push({ id: pid, shopId: id, active: true, name: pname, price, cost, stock, category, description, emoji: "", color, image: img(image), createdAt: at(20 + si, 9), views, wishBase, wishedBy: [], leadDays });
      // 2 รีวิวต่อสินค้า
      [0, 1].forEach((k) => {
        const [rating, text] = REVIEW_TEXT[(si + pi + k * 2) % REVIEW_TEXT.length];
        const userId = BUYERS[(si * 3 + pi + k * 4) % BUYERS.length];
        reviews.push({ id: `r${pid}${k}`, productId: pid, userId, rating, text, date: at(1 + ((si + pi + k) % 9), 13) });
      });
      // ออเดอร์ส่งมอบแล้ว 2 รายการต่อสินค้า กระจายใน 14 วันที่ผ่านมา
      [0, 1].forEach((k) => {
        const day = (si * 2 + pi * 3 + k * 5) % 14;
        const qty = 1 + ((si + pi + k) % 3);
        const buyer = BUYERS[(si + pi * 2 + k * 3) % BUYERS.length];
        const created = at(day + 1, [10, 12, 16][(pi + k) % 3]);
        const delivered = at(day, [10, 12, 16][(pi + k) % 3]);
        orders.push({
          id: `order_m${pid}_${k}`,
          buyer,
          shopId: id,
          items: [{ productId: pid, name: pname, price, originalPrice: price, cost, qty }],
          status: "delivered",
          pickupType: "booth",
          pickup: boothLocation,
          time: ["10:30", "12:00", "16:00"][(pi + k) % 3],
          subtotal: price * qty,
          discountAmount: 0,
          voucherId: null,
          promoCode: null,
          total: price * qty,
          date: created,
          history: [
            { status: "awaiting", by: buyer, date: created },
            { status: "confirmed", by: ownerId, date: created },
            { status: "delivered", by: ownerId, date: delivered },
          ],
        });
      });
    });
  });
  return { users, shops, products, reviews, orders };
}

/** สินค้าเพิ่มเติม 20 รายการพร้อมภาพถ่ายจริง (p7–p26) */
const EXTRA_CATALOG = [
  ["p24", "s5", "ซอฟต์คุกกี้สมอร์ ช็อกมาร์ชแมลโลว์", 32, 14, 18, "อาหาร & เครื่องดื่ม", "smores-cookie", "คุกกี้เนื้อนุ่ม ช็อกโกแลตเข้มข้น ท็อปมาร์ชแมลโลว์ย่างหอม", 0, 88, 16],
  ["p19", "s4", "นมสดสตอเบอร์รี่เกาหลี", 38, 16, 18, "อาหาร & เครื่องดื่ม", "strawberry-milk", "นมสดเย็นจัด คู่ซอสสตอเบอร์รี่กวนเนื้อเน้น ๆ หวานกำลังดี", 0, 94, 19],
  ["p21", "s8", "พวงกุญแจดอกทิวลิปไหมพรม", 49, 18, 14, "แฮนด์เมด", "tulip-keychain", "ถักมือทุกดอก สีพาสเทลละมุน ห้อยกระเป๋านักเรียนน่ารักมาก", 0, 76, 15],
  ["p23", "s5", "วาฟเฟิลช็อกโกแลตชิป กรอบนอกนุ่มใน", 35, 15, 15, "อาหาร & เครื่องดื่ม", "choc-waffle", "อบสดใหม่ก่อนพักเที่ยง หอมเนยสด ช็อกชิปเยิ้มเต็มคำ", 0, 71, 13],
  ["p17", "s4", "ชานมไต้หวันบราวน์ชูการ์ไข่มุก", 40, 16, 22, "อาหาร & เครื่องดื่ม", "brown-sugar-boba", "ไข่มุกเคี่ยวบราวน์ชูการ์หนึบหนับ หอมคาราเมล นมสดแท้", 0, 92, 18],
  ["p18", "s4", "ชาเขียวมะลิส้มยูซุสดชื่น", 35, 14, 20, "อาหาร & เครื่องดื่ม", "yuzu-green-tea", "ชาเขียวมะลิหอมสดชื่น ผสมน้ำส้มยูซุแท้ เปรี้ยวอมหวานดับร้อน", 0, 64, 11],
  ["p7", "s5", "เค้กกล้วยหอมทองครีมชีส", 38, 18, 14, "อาหาร & เครื่องดื่ม", "banana-cake", "เค้กกล้วยหอมเนื้อฉ่ำ ท็อปครีมชีสเนียนนุ่ม โรยวอลนัทอบ", 0, 68, 12],
  ["p8", "s5", "คุกกี้ข้าวโอ๊ตแครนเบอร์รี่", 29, 12, 20, "อาหาร & เครื่องดื่ม", "oatmeal-cookie", "หอมข้าวโอ๊ต หวานน้อย แครนเบอร์รี่หนึบเต็มชิ้น กินเพลิน", 0, 52, 8],
  ["p9", "s5", "ขนมปังปิ้งสังขยาใบเตยแท้", 32, 14, 16, "อาหาร & เครื่องดื่ม", "pandan-toast", "ขนมปังเนยสดปิ้งกรอบนอกนุ่มใน เสิร์ฟคู่สังขยาใบเตยคั้นสด", 0, 61, 10],
  ["p25", "s5", "ปังกระเทียมครีมชีส เกาหลีโฮมเมด", 39, 18, 12, "อาหาร & เครื่องดื่ม", "garlic-cream-bread", "ขนมปังนุ่มสอดไส้ครีมชีสเต็มก้อน ชุบซอสเนยกระเทียมอบหอม", 0, 79, 14],
  ["p20", "s8", "เคสใส่ยาดมหงส์ไทย ไหมพรมรูปเป็ด", 59, 24, 10, "แฮนด์เมด", "duck-inhaler-case", "ปลอกถักไหมพรมเป็ดน้อย พอดีกระปุกยาดมหงส์ไทย พกง่ายไม่หล่น", 1, 83, 17],
  ["p10", "s2", "จานรองแก้วเรซิ่น ลายหินอ่อนทอง", 55, 22, 10, "แฮนด์เมด", "resin-coaster", "เรซิ่นทำมือลายหินอ่อนขาวแทรกทองคำเปลว สวยหรูวางโต๊ะเรียน", 1, 58, 11],
  ["p11", "s2", "กริ๊บต๊อก (Griptok) ลายท้องฟ้าคราม", 45, 18, 15, "แฮนด์เมด", "sky-griptok", "ลายก้อนเมฆท้องฟ้าใส เคลือบเงาเรซิ่น จับมือถือถนัดมือ", 0, 66, 12],
  ["p12", "s2", "พวงกุญแจชิบะดินโพลิเมอร์", 59, 24, 9, "แฮนด์เมด", "cactus-clay", "ปั้นมือด้วยดินโพลิเมอร์ เคลือบกันน้ำ แข็งแรงน่ารัก", 1, 54, 9],
  ["p22", "s8", "กระเป๋าเหรียญไหมพรมถักมีซับใน", 65, 28, 8, "แฮนด์เมด", "crochet-basket", "ถักแน่นมีซับในผ้าคอตตอนพร้อมซิป ใส่เหรียญและหูฟังได้", 2, 47, 8],
  ["p26", "s8", "พวงกุญแจหัวใจไหมพรม มินิมอล", 39, 15, 15, "แฮนด์เมด", "tote-bag", "หัวใจไหมพรมทรงพอง สีพาสเทลมินิมอล ห้อยกระเป๋าหรือกุญแจ", 0, 49, 9],
  ["p13", "s10", "ชีทสรุปชีวะ ม.4: เซลล์และพันธุศาสตร์", 35, 12, 25, "เครื่องเขียน", "colored-pencils", "สรุปครบเข้าใจง่าย วาดแผนภาพสีสันอ่านเพลินก่อนสอบ", 0, 62, 13],
  ["p14", "s10", "ชีทสรุปเคมี: ตารางธาตุและพันธะเคมี", 35, 12, 25, "เครื่องเขียน", "highlighter", "รวมจุดออกสอบบ่อย พร้อมเทคนิคจำตารางธาตุและพันธะเคมี", 0, 59, 11],
  ["p15", "s10", "แพลนเนอร์รายเดือน B5 พิมพ์สี่สี", 45, 20, 18, "เครื่องเขียน", "notebook", "กระดาษถนอมสายตา 100 แกรม วางแผนอ่านหนังสือและส่งงานครบเดือน", 0, 55, 10],
  ["p16", "s10", "เซ็ตกระดาษโน้ต Memo Pad ลายเบเกอรี่", 29, 10, 24, "เครื่องเขียน", "bookmark", "กระดาษโน้ตลายขนมปังน่ารัก 50 แผ่น เขียนลื่นไม่ซึม", 0, 48, 8],
];

/** เติมร้านตัวอย่างที่ยังไม่มีในข้อมูล (ไม่แตะของที่มีอยู่แล้ว) */
export function addMarketExtras(state, now = Date.now()) {
  const x = marketExtras(now);
  const add = (key) => {
    const ids = new Set((state[key] || []).map((v) => v.id));
    state[key] = [...(state[key] || []), ...x[key].filter((v) => !ids.has(v.id))];
  };
  ["users", "shops", "products", "reviews", "orders"].forEach(add);
  addExtraCatalog(state, now);
  return state;
}

/** เติมสินค้าเพิ่มเติม 20 ชิ้นพร้อมภาพถ่ายจริง (idempotent) */
export function addExtraCatalog(state, now = Date.now()) {
  const existing = new Set((state.products || []).map((p) => p.id));
  const shopIds = new Set((state.shops || []).map((s) => s.id));
  const createdAt = new Date(now - 5 * 864e5).toISOString();
  EXTRA_CATALOG.forEach(([id, shopId, name, price, cost, stock, category, image, description, leadDays, views, wishBase], idx) => {
    if (existing.has(id) || !shopIds.has(shopId)) return;
    state.products.push({
      id,
      shopId,
      active: true,
      name,
      price,
      cost,
      stock,
      category,
      description,
      emoji: "",
      color: "lime",
      image: img(image),
      createdAt,
      views,
      wishBase,
      wishedBy: [],
      leadDays,
    });
    const revId = `rx_${id}`;
    if (!(state.reviews || []).some((r) => r.id === revId)) {
      state.reviews.push({
        id: revId,
        productId: id,
        userId: BUYERS[idx % BUYERS.length],
        rating: idx % 3 === 0 ? 5 : 4,
        text: REVIEW_TEXT[idx % REVIEW_TEXT.length][1],
        date: new Date(now - (1 + (idx % 6)) * 864e5).toISOString(),
      });
    }
  });
  return state;
}

/** โปรโมชันตัวอย่าง (ลดราคา 3 สินค้า, คูปองซื้อครบลด 2 ร้าน, โค้ดส่วนลด 1 ร้าน — ไม่ขายขาดทุน) */
export function addSamplePromotions(state, now = Date.now()) {
  if (!Array.isArray(state.promotions)) state.promotions = [];
  const createdAt = new Date(now - 2 * 864e5).toISOString();
  const samples = [
    {
      id: "promo-d1",
      shopId: "s1",
      type: "discount",
      title: "ลด 5 บาท แซนด์วิชไข่ตอนเช้า",
      productIds: ["p1"],
      discountType: "amount",
      value: 5,
      minSpend: 0,
      code: null,
      maxUses: 0,
      usedCount: 3,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student1",
    },
    {
      id: "promo-d2",
      shopId: "s4",
      type: "discount",
      title: "ลด 15% ชานมไข่มุก",
      productIds: ["p101"],
      discountType: "percent",
      value: 15,
      minSpend: 0,
      code: null,
      maxUses: 0,
      usedCount: 5,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student5",
    },
    {
      id: "promo-d3",
      shopId: "s8",
      type: "discount",
      title: "ลด 10 บาท กระเป๋าผ้าลายหัวใจ",
      productIds: ["p115"],
      discountType: "amount",
      value: 10,
      minSpend: 0,
      code: null,
      maxUses: 0,
      usedCount: 2,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student11",
    },
    {
      id: "promo-v1",
      shopId: "s2",
      type: "voucher",
      title: "ซื้อครบ 80 บาท ลด 10 บาท",
      productIds: [],
      discountType: "amount",
      value: 10,
      minSpend: 80,
      code: null,
      maxUses: 0,
      usedCount: 2,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student3",
    },
    {
      id: "promo-v2",
      shopId: "s5",
      type: "voucher",
      title: "ซื้อครบ 60 บาท ลด 10%",
      productIds: [],
      discountType: "percent",
      value: 10,
      minSpend: 60,
      code: null,
      maxUses: 0,
      usedCount: 4,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student7",
    },
    {
      id: "promo-c1",
      shopId: "s2",
      type: "code",
      title: "โค้ด FAH5 ลด 5 บาท",
      productIds: [],
      discountType: "amount",
      value: 5,
      minSpend: 40,
      code: "FAH5",
      maxUses: 30,
      usedCount: 4,
      expiresAt: null,
      active: true,
      createdAt,
      createdBy: "student3",
    },
  ];
  const existing = new Set(state.promotions.map((p) => p.id));
  const shopIds = new Set((state.shops || []).map((s) => s.id));
  for (const p of samples) {
    if (!existing.has(p.id) && shopIds.has(p.shopId)) state.promotions.push(p);
  }
  return state;
}
