// data/seed.js
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
import { ls, vl } from "../config/constants.js";
import { ct } from "../utils/format.js";
import { addMarketExtras, addSamplePromotions } from "./market-shops.js";

export { addMarketExtras, addSamplePromotions };

/** ข้อมูลเริ่มต้น (seed) ของทั้งระบบ — ใช้ทั้งฝั่งหน้าเว็บและ db/seed-data.js (สร้างจากไฟล์นี้ตอน npm run build) */
export function Mn() {
  let t = [
      {
        id: "student1",
        name: "มินต์",
        role: "student",
        avatar: "👩🏻",
        classId: "c1",
        gender: "F",
        grade: "ม.4",
      },
      {
        id: "student2",
        name: "ปัน",
        role: "student",
        avatar: "👦🏻",
        classId: "c1",
        gender: "M",
        grade: "ม.4",
      },
      {
        id: "student3",
        name: "ฟ้า",
        role: "student",
        avatar: "👩🏽",
        classId: "c1",
        gender: "F",
        grade: "ม.4",
      },
      {
        id: "student4",
        name: "ต้น",
        role: "student",
        avatar: "👨🏻",
        classId: "c2",
        gender: "M",
        grade: "ม.5",
      },
      {
        id: "teacher1",
        name: "ครูพลอย",
        role: "teacher",
        avatar: "👩🏻‍🏫",
        gender: "F",
      },
      {
        id: "teacher2",
        name: "ครูนนท์",
        role: "teacher",
        avatar: "👨🏻‍🏫",
        gender: "M",
      },
      {
        id: "admin1",
        name: "ผู้ดูแลระบบ",
        role: "admin",
        avatar: "🧑🏻‍💻",
      },
    ],
    e = [
      {
        id: "s1",
        name: "มินต์กับเพื่อน",
        tagline: "ของอร่อย ของน่ารัก จากพวกเรา ม.4/1",
        members: ["student1", "student2"],
        classId: "c1",
        emoji: "🥑",
        color: "lime",
        ownerId: "student1",
        boothLocation: "ลานอเนกประสงค์",
        openHours: "พักเที่ยง 12:00–13:00 น.",
      },
      {
        id: "s2",
        name: "ฟ้าทำเอง",
        tagline: "งานแฮนด์เมดเล็ก ๆ ที่ตั้งใจทำ",
        members: ["student3"],
        classId: "c1",
        emoji: "🌸",
        color: "lavender",
        ownerId: "student3",
        boothLocation: "หน้าโรงอาหาร",
        openHours: "พักเช้า 10:30–11:00 น.",
      },
      {
        id: "s3",
        name: "ชมรมวันดีดี",
        tagline: "เติมความสดใสให้ทุกวันเรียน",
        members: ["student4"],
        classId: "c2",
        emoji: "🍊",
        color: "peach",
        ownerId: "student4",
        boothLocation: "ใต้ตึกเรียน 3",
        openHours: "หลังเลิกเรียน 16:00–16:30 น.",
      },
    ],
    a = [
      {
        id: "p1",
        image: "/assets/products/sandwich.jpg",
        shopId: "s1",
        name: "แซนด์วิชไข่ อิ่มก่อนเรียน",
        price: 35,
        cost: 22,
        stock: 12,
        category: "อาหาร & เครื่องดื่ม",
        emoji: "🥪",
        color: "lime",
        description: "ขนมปังนุ่ม ไข่ต้มเต็มคำ ทำสดตอนเช้า • มีไข่ นม และแป้งสาลี",
        views: 124,
        wishBase: 18,
        wishedBy: [],
        leadDays: 0,
      },
      {
        id: "p2",
        image: "/assets/products/bracelet.jpg",
        shopId: "s2",
        name: "กำไลลูกปัด สีของเธอ",
        price: 49,
        cost: 24,
        stock: 8,
        category: "แฮนด์เมด",
        emoji: "📿",
        color: "lavender",
        description: "กำไลลูกปัดทำมือ เลือกโทนสีได้ ทักมาคุยกันได้เลย",
        views: 86,
        wishBase: 24,
        wishedBy: [],
        leadDays: 3,
      },
      {
        id: "p3",
        image: "/assets/products/notebook.jpg",
        shopId: "s1",
        name: "สมุดโน้ต ไอเดียเล็ก ๆ",
        price: 29,
        cost: 18,
        stock: 3,
        category: "เครื่องเขียน",
        emoji: "📒",
        color: "pink",
        description: "สมุดพกขนาด A6 กระดาษถนอมสายตา สำหรับไอเดียใหม่ของทุกวัน",
        views: 65,
        wishBase: 9,
        wishedBy: [],
        leadDays: 0,
      },
      {
        id: "p4",
        image: "/assets/products/orange-juice.jpg",
        shopId: "s3",
        name: "ส้มสดใส น้ำส้มคั้น",
        price: 25,
        cost: 17,
        stock: 15,
        category: "อาหาร & เครื่องดื่ม",
        emoji: "🍊",
        color: "peach",
        description: "น้ำส้มคั้นสดขวดเล็ก แช่เย็นพร้อมดื่ม รับที่โรงอาหารช่วงพัก",
        views: 152,
        wishBase: 21,
        wishedBy: ["student1"],
        leadDays: 0,
      },
      {
        id: "p5",
        image: "/assets/products/stickers.jpg",
        shopId: "s2",
        name: "สติกเกอร์ วันเรียนแสนดี",
        price: 20,
        cost: 9,
        stock: 20,
        category: "เครื่องเขียน",
        emoji: "🌼",
        color: "yellow",
        description: "สติกเกอร์วาดเอง 1 ชุด 8 ชิ้น แต่งสมุดให้น่าเปิดทุกวัน",
        views: 74,
        wishBase: 12,
        wishedBy: [],
        leadDays: 0,
      },
      {
        id: "p6",
        image: "/assets/products/brownie.jpg",
        shopId: "s3",
        name: "บราวนี ช็อกเต็มคำ",
        price: 30,
        cost: 34,
        stock: 6,
        category: "อาหาร & เครื่องดื่ม",
        emoji: "🍫",
        color: "sky",
        description: "ช็อกโกแลตเข้มข้น อบสด รับจองสำหรับวันพรุ่งนี้ • มีไข่ นม แป้งสาลี",
        views: 98,
        wishBase: 15,
        wishedBy: [],
        leadDays: 1,
      },
    ];
  a.forEach((i) => {
    i.createdAt = new Date(Date.now() - 20 * 864e5).toISOString();
    i.active = true;
  });
  let l = [];
  a.forEach((i, c) => {
    for (let u = 0; u < 5; u++)
      l.push({
        id: `seed-o-${c}-${u}`,
        buyer: "student2",
        shopId: i.shopId,
        items: [
          {
            productId: i.id,
            name: i.name,
            price: i.price,
            cost: i.cost,
            qty: 1 + ((c + u) % 3),
          },
        ],
        status: u === 4 ? "awaiting" : "delivered",
        pickupType: "meetup",
        pickup: vl[c % 4],
        time: ls[u % 3],
        date: new Date(Date.now() - ((c === 1 ? 18 : 5) - u) * 864e5).toISOString(),
        demo: true,
      });
  });
  let n = a.flatMap((i, c) => [
    {
      id: `r${c}a`,
      productId: i.id,
      userId: "student2",
      rating: c === 5 ? 3 : 5,
      text: c === 5 ? "รสชาติดี แต่อยากให้นัดรับตรงเวลาขึ้นค่ะ" : "น่ารักมาก รับของสะดวก ไว้มาอุดหนุนอีกนะ",
      date: ct(),
    },
    {
      id: `r${c}b`,
      productId: i.id,
      userId: "student3",
      rating: 4,
      text: "ของตรงปก ร้านตอบเร็วค่ะ",
      date: ct(),
    },
  ]);
  const state = {
    schema: 2,
    users: t,
    classes: [
      {
        id: "c1",
        name: "ผู้ประกอบการรุ่นจิ๋ว \xB7 ม.4/1",
        code: "BIZ401",
        teacherId: "teacher1",
      },
      {
        id: "c2",
        name: "ธุรกิจสร้างสรรค์ \xB7 ม.4/2",
        code: "BIZ402",
        teacherId: "teacher2",
      },
    ],
    shops: e,
    products: a,
    orders: l,
    reviews: n,
    progress: {
      student1: [],
      student2: ["cost"],
      student3: ["cost", "demand"],
      student4: ["cost"],
    },
    assignments: [
      {
        id: "a1",
        classId: "c1",
        teacherId: "teacher1",
        title: "ตั้งราคาสินค้าชิ้นแรกของเรา",
        body: "เลือกสินค้า 1 ชิ้น แยกต้นทุนคงที่และต้นทุนผันแปร แล้วอธิบายเหตุผลในการตั้งราคา พร้อมคำนวณจำนวนที่ต้องขายให้คุ้มทุน",
        due: "2026-10-12",
      },
    ],
    submissions: [],
    contents: [
      {
        id: "ct1",
        classId: "c1",
        title: "คิดแบบผู้ประกอบการ",
        category: "แนวคิดธุรกิจ",
        body: "เริ่มจากปัญหาเล็ก ๆ รอบตัว สังเกตว่าเพื่อนต้องการอะไร แล้วทดลองทำในจำนวนน้อยก่อน การทดลองแต่ละครั้งควรมีคำถามและสิ่งที่อยากเรียนรู้",
      },
      {
        id: "ct2",
        classId: "c1",
        title: "การตลาดที่เริ่มจากการฟัง",
        category: "การตลาด",
        body: "ลองถามเพื่อน 5 คนว่าอยากได้สินค้าประเภทไหนและยินดีจ่ายเท่าไร บันทึกคำตอบ แล้วเปรียบเทียบกับยอดขายจริง ความสนใจยังไม่เท่ากับการซื้อ",
      },
      {
        id: "ct3",
        classId: "c1",
        title: "โปสเตอร์หนึ่งใบต้องมีอะไร",
        category: "ภาพ & โปสเตอร์",
        body: "ใช้ภาพสินค้าที่ชัดเจน บอกชื่อ จุดเด่น ราคา และจุดนัดรับ อ่านง่ายบนหน้าจอเล็ก หลีกเลี่ยงการอ้างผลเกินจริง",
      },
      {
        id: "ct4",
        classId: "c1",
        title: "หยุดคิด แล้วลองใหม่",
        category: "วิเคราะห์ & สะท้อนผล",
        body: "หลังขายแต่ละครั้ง เขียนสิ่งที่คาดการณ์ ผลที่เกิดขึ้น และสิ่งที่จะเปลี่ยนในครั้งหน้า อย่าดูแค่ยอดขาย ให้ดูต้นทุน สินค้าเหลือ และความคิดเห็นของลูกค้าด้วย",
      },
    ],
    logs: [
      {
        id: "l1",
        shopId: "s1",
        productId: "p1",
        date: new Date(Date.now() - 864e5).toISOString(),
        type: "ราคา",
        before: 30,
        after: 35,
        reason: "เพิ่มไส้ไข่และคำนวณค่าบรรจุภัณฑ์แล้ว",
        actor: "student1",
      },
      {
        id: "l2",
        shopId: "s1",
        productId: "p3",
        date: ct(),
        type: "สต็อก",
        before: 10,
        after: 3,
        reason: "ขายในช่วงพักกลางวัน 7 เล่ม",
        actor: "student1",
      },
    ],
    notifications: [
      {
        id: "n1",
        to: "student1",
        title: "ครูพลอยมอบหมายงานใหม่",
        text: "ตั้งราคาสินค้าชิ้นแรกของเรา \xB7 ส่งภายใน 12 ต.ค.",
        type: "teacher",
        date: ct(),
        read: false,
      },
      {
        id: "n2",
        to: "student1",
        title: "เริ่มต้นเล็ก ๆ เรียนรู้ได้ทุกวัน",
        text: "เลือกเรียนบทไหนก็ได้ แล้วนำไปลองใช้กับร้านของเรา",
        type: "lesson",
        date: ct(),
        read: false,
      },
    ],
    messages: [
      {
        id: "m1",
        from: "student3",
        to: "student1",
        text: "รับแซนด์วิชที่โรงอาหารช่วง 12:00 ได้ไหมคะ?",
        date: ct(),
      },
    ],
    feedback: [],
  };
  addMarketExtras(state);
  // v52: ร้านตัวอย่างอนุมัติแล้ว ใช้เบอร์พร้อมเพย์ตัวอย่างที่ไม่มีบัญชีจริง (ฟ้าทำเอง = รอครูอนุมัติ ไว้สาธิต)
  for (const s of state.shops) {
    if (s.approval) continue;
    const first = s.members[0];
    const cls = state.classes.find((c) => c.id === s.classId);
    s.verify = {
      realName: `${state.users.find((u) => u.id === first)?.name || "นักเรียน"} (ชื่อตัวอย่าง)`,
      room: cls?.name || "",
      studentNo: "",
      payName: "ร้านตัวอย่าง (ห้ามโอนจริง)",
      payOwner: "self",
      promptpay: "0000000000",
      submittedBy: first,
      submittedAt: "2026-11-20T08:00:00.000Z",
      ...(s.id === "s2" ? {} : { reviewedBy: cls?.teacherId || "admin1", reviewedAt: "2026-11-21T08:00:00.000Z" }),
    };
    s.approval = s.id === "s2" ? "pending" : "approved";
  }
  addSamplePromotions(state);
  state.marketPromosV1 = true;
  return state;
}
