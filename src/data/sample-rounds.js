// data/sample-rounds.js
// ข้อมูลตัวอย่างรอบขายสำหรับ Learning Loop (พร้อมขาย 2 รอบ + พรีออเดอร์ 1 รอบ)
// ใช้เติมครั้งเดียวใน upgradeState (idempotent) เพื่อให้เห็นวงจร ก่อนขาย -> หลังขาย -> รอบถัดไป ทันที

export function addSampleSellingRounds(state) {
  if (!Array.isArray(state.sellingRounds)) state.sellingRounds = [];
  const existingIds = new Set(state.sellingRounds.map((r) => r.id));

  const samples = [
    // =========================================================================
    // 1. แซนด์วิชไข่ อิ่มก่อนเรียน (p1 / ร้าน s1 มินต์กับเพื่อน) — พร้อมขาย (แพ็ก)
    //    รอบที่ 1 (ปิดรอบแล้ว — มีผลจริงครบ + แสดงค่า 0 จริง vs ยังไม่มีข้อมูล)
    // =========================================================================
    {
      id: "r-p1-1",
      productId: "p1",
      shopId: "s1",
      roundNo: 1,
      status: "closed",
      startedAt: "2026-11-18T01:00:00Z",
      closedAt: "2026-11-24T10:00:00Z",
      pickupDate: "2026-11-24",
      targetAudience: "เพื่อน ม.4 ที่เรียนคาบเช้าแล้วหิวก่อนพักเที่ยง ซื้อแบ่งกันกินกับเพื่อน 2 คน",
      saleMode: "ready",
      unitType: "pack",
      piecesPerPack: 2,
      unitLabel: "แพ็ก",
      costsChecked: true,
      costItems: [
        { id: "c-p1-1a", name: "ขนมปัง + ไข่ต้ม + มายองเนส", type: "variable", amount: 300, coversUnits: 20 },
        { id: "c-p1-1b", name: "กล่องกระดาษ + สติกเกอร์ร้าน", type: "variable", amount: 80, coversUnits: 20 },
        { id: "c-p1-1c", name: "ค่าป้ายตั้งโต๊ะและถุงหิ้วรวม", type: "fixed", amount: 100, coversUnits: null },
      ],
      price: 35,
      readyPlan: {
        expectedDemand: 15,
        demandReason: "ลองสำรวจเพื่อนในห้อง ม.4/1 มีคนสนใจประมาณ 15 คน",
        uncertaintyPct: 20,
        preparedQty: 18,
      },
      preorderPlan: null,
      initialSnapshot: {
        capturedAt: "2026-11-18T01:00:00Z",
        price: 35,
        preparedQty: 18,
        bookingCap: null,
      },
      archivedOrders: {
        orderedUnits: 16,
        deliveredUnits: 16,
        cancelledUnits: 0,
        orderCount: 11,
        deliveredRevenue: 560,
      },
      actuals: {
        producedQty: 18,
        leftoverQty: 2,
        actualTotalCost: 442,
        missedDemandCount: 0, // 0 จริง (ไม่ใช่ยังไม่มีข้อมูล)
        note: "เหลือ 2 แพ็กช่วงบ่ายเพราะขนมปังเริ่มนิ่ม",
        updatedAt: "2026-11-24T10:30:00Z",
      },
      funnel: {
        impressions: 290,
        impressionsNote: "กลุ่มแชตห้อง ม.4/1 170 ครั้ง • ป้ายหน้าร้านบูธ A1 120 ครั้ง",
        inquiries: 48,
        insight: "เพื่อนในห้องทักจองช่วงเช้าไวมาก แต่ช่วงบ่ายคนเดินผ่านบูธน้อยลงทำให้เหลือ 2 แพ็กท้ายรอบ",
      },
      audienceCheck: {
        matchScore: 88,
        targetSide: {
          label: "เพื่อน ม.4 ที่หิวก่อนพักเที่ยง ซื้อแบ่งกันกิน",
          soldText: "ซื้อจริง 14 แพ็ก (88%)",
          statusBadge: "ตรงตามแผนชัดเจน",
          detail: "สั่งผ่านแชตห้องและแวะรับช่วงพักเช้า 10:30 น. ตรงกับกลุ่มที่วางแผนไว้",
        },
        newSide: {
          label: "รุ่นพี่ ม.5 แวะซื้อหน้าบูธ A1 ช่วงเที่ยง",
          soldText: "ซื้อจริง 2 แพ็ก (12%)",
          statusBadge: "โอกาสขยายตลาดใหม่",
          detail: "เห็นป้ายหน้าร้านแล้วลองซื้อชิมพร้อมเพื่อน",
        },
      },
      nextExperiment: {
        focus: "quantity",
        plannedPrice: 35,
        plannedQty: 24,
        plannedBottleneckFix: "",
        reason: "รอบ 1 ขายได้ 16 แพ็ก รอบ 2 จะตั้งบูธหน้าโรงอาหารช่วงพักเช้าเพิ่ม ลองเตรียม 24 แพ็ก",
        savedAt: "2026-11-25T02:00:00Z",
      },
    },

    // =========================================================================
    // 2. แซนด์วิชไข่ อิ่มก่อนเรียน (p1 / ร้าน s1 มินต์กับเพื่อน) — รอบที่ 2 (ปัจจุบัน)
    //    มี Snapshot ตั้งต้น ฿35 -> ลดระหว่างรอบเหลือ ฿30 และช่องผลจริงยังเว้นว่าง
    // =========================================================================
    {
      id: "r-p1-2",
      productId: "p1",
      shopId: "s1",
      roundNo: 2,
      status: "active",
      startedAt: "2026-11-26T01:00:00Z",
      closedAt: null,
      pickupDate: "2026-12-06",
      targetAudience: "เพื่อน ม.4–ม.5 ช่วงพัก 10 โมงที่อยากได้ของรองท้องแบบแบ่งกันกินเป็นแพ็ก",
      saleMode: "ready",
      unitType: "pack",
      piecesPerPack: 2,
      unitLabel: "แพ็ก",
      costsChecked: true,
      costItems: [
        { id: "c-p1-2a", name: "ขนมปัง + ไข่ต้ม + มายองเนส", type: "variable", amount: 300, coversUnits: 20 },
        { id: "c-p1-2b", name: "กล่องกระดาษ + สติกเกอร์ร้าน", type: "variable", amount: 80, coversUnits: 20 },
        { id: "c-p1-2c", name: "ค่าป้ายโปรโมชัน + น้ำแข็งแช่เย็น", type: "fixed", amount: 120, coversUnits: null },
      ],
      price: 30,
      readyPlan: {
        expectedDemand: 20,
        demandReason: "อ้างอิงจากรอบ 1 ที่ขายได้ 16 แพ็ก และรอบนี้ย้ายมาหน้าโรงอาหาร + ทำโปรลด ฿5",
        uncertaintyPct: 20,
        preparedQty: 24,
      },
      preorderPlan: null,
      initialSnapshot: {
        capturedAt: "2026-11-26T01:00:00Z",
        price: 35,
        preparedQty: 24,
        bookingCap: null,
      },
      archivedOrders: {
        orderedUnits: 11,
        deliveredUnits: 9,
        cancelledUnits: 1,
        orderCount: 8,
        deliveredRevenue: 270,
      },
      actuals: {
        producedQty: 24,
        leftoverQty: null,        // ยังไม่มีข้อมูล (ยังไม่ปิดรอบ)
        actualTotalCost: null,    // ยังไม่มีข้อมูล
        missedDemandCount: null,  // ยังไม่มีข้อมูล
        note: "",
        updatedAt: null,
      },
      funnel: {
        impressions: 420,
        impressionsNote: "กลุ่มแชตหอพัก/ห้องเรียน 260 ครั้ง • ป้ายหน้าร้านบูธ A1 160 ครั้ง",
        inquiries: 64,
        insight: "กลุ่มแชตสร้างการมองเห็นได้ถึง 260 ครั้งและปิดการขายไว แต่ยังมีคนทักถามช่วงเย็นที่ยังไม่ได้ปิดออเดอร์",
      },
      audienceCheck: {
        matchScore: 85,
        targetSide: {
          label: "เพื่อน ม.4–ม.5 ช่วงพัก 10 โมงที่ซื้อแบ่งกันกินเป็นแพ็ก",
          soldText: "ซื้อจริง 85% ของยอดขาย",
          statusBadge: "ตรงตามแผนชัดเจน",
          detail: "สั่งซื้อผ่านแชตช่วงพักเช้าและแวะรับที่บูธ A1 ตรงตามแผนที่วางไว้",
        },
        newSide: {
          label: "คุณครูและเจ้าหน้าที่แวะซื้อหน้าบูธช่วงพักเที่ยง",
          soldText: "ซื้อจริง 15% ของยอดขาย",
          statusBadge: "โอกาสขยายตลาดใหม่",
          detail: "เห็นป้ายโปรลด ฿5 หน้าบูธ A1 ช่วงเที่ยงแล้วแวะซื้อคู่กับเครื่องดื่ม",
        },
      },
      nextExperiment: {
        focus: null,
        plannedPrice: null,
        plannedQty: null,
        plannedBottleneckFix: "",
        reason: "",
        savedAt: null,
      },
    },

    // =========================================================================
    // 3. สมุดโน้ต ไอเดียเล็ก ๆ (p3 / ร้าน s1 มินต์กับเพื่อน) — พรีออเดอร์ (ชิ้น)
    //    โชว์กำลังผลิต ขั้นตอนคอขวด และเพดานรับจอง
    // =========================================================================
    {
      id: "r-p3-1",
      productId: "p3",
      shopId: "s1",
      roundNo: 1,
      status: "active",
      startedAt: "2026-11-25T01:00:00Z",
      closedAt: null,
      pickupDate: "2026-12-08",
      targetAudience: "เพื่อนที่ชอบจดสรุปสั้นๆ พกใส่กระเป๋ากระโปรง/กางเกงได้ เลือกลายปกได้",
      saleMode: "preorder",
      unitType: "piece",
      piecesPerPack: null,
      unitLabel: "ชิ้น",
      costsChecked: true,
      costItems: [
        { id: "c-p3-1a", name: "กระดาษถนอมสายตา + ปกคราฟต์", type: "variable", amount: 150, coversUnits: 10 },
        { id: "c-p3-1b", name: "ด้ายเย็บสัน + ซองใส", type: "variable", amount: 30, coversUnits: 10 },
        { id: "c-p3-1c", name: "ตรายางลายร้าน (ใช้ซ้ำได้ทั้งรอบ)", type: "fixed", amount: 90, coversUnits: null },
      ],
      price: 29,
      readyPlan: null,
      preorderPlan: {
        capacityQty: 15,
        bottleneck: "ขั้นตอนเย็บสันสมุดและปั๊มลายปกด้วยมือ (ทำได้ 3 เล่ม/วัน)",
        bookingCap: 12,
        closeDate: "2026-12-06",
        prepDays: 4,
      },
      initialSnapshot: {
        capturedAt: "2026-11-25T01:00:00Z",
        price: 29,
        preparedQty: null,
        bookingCap: 12,
      },
      archivedOrders: {
        orderedUnits: 11,
        deliveredUnits: 9,
        cancelledUnits: 0,
        orderCount: 9,
        deliveredRevenue: 261,
      },
      actuals: {
        producedQty: null,
        leftoverQty: 0,           // พรีออเดอร์ทำตามสั่ง -> ของเหลือ 0 ชิ้นจริง
        actualTotalCost: null,
        missedDemandCount: 3,     // มีเพื่อนมาถามหลังใกล้เต็มโควตา 3 คน
        note: "เพื่อนขอสั่งเพิ่มหลังใกล้เต็มโควตา 3 เล่ม",
        updatedAt: "2026-12-04T09:00:00Z",
      },
      funnel: {
        impressions: 310,
        impressionsNote: "โพสต์ตลาดนัด 190 ครั้ง • สตอรี่/เพื่อนบอกต่อ 120 ครั้ง",
        inquiries: 34,
        insight: "คนที่ทักแชทเข้ามาตัดสินใจจองสูงมาก แต่สัดส่วนคนเห็นโพสต์แล้วทักถามยังเพิ่มได้ถ้าใส่รูปตัวอย่างลายปกจริงเพิ่มในโพสต์แรก",
      },
      audienceCheck: {
        matchScore: 91,
        targetSide: {
          label: "เพื่อนที่ชอบจดสรุปสั้นๆ พกใส่กระเป๋าและเลือกลายปกได้",
          soldText: "ซื้อจริง 91% ของยอดจอง",
          statusBadge: "ตรงกลุ่มเป้าหมายสูงมาก",
          detail: "สั่งจองเพื่อใช้จดสรุปก่อนสอบและเลือกลายปกตามกลุ่มเป้าหมายหลัก",
        },
        newSide: {
          label: "เพื่อนที่สั่งทำเป็นของขวัญวันเกิดให้เพื่อนสนิท",
          soldText: "ซื้อจริง 9% ของยอดจอง",
          statusBadge: "เพิ่มการ์ดอวยพรได้",
          detail: "ทักถามขอเพิ่มป้ายเขียนชื่อบนปกเพื่อมอบเป็นของขวัญ",
        },
      },
      nextExperiment: {
        focus: null,
        plannedPrice: null,
        plannedQty: null,
        plannedBottleneckFix: "",
        reason: "",
        savedAt: null,
      },
    },

    // =========================================================================
    // 4. กำไลลูกปัด สีของเธอ (p2 / ร้าน s2 ฟ้าทำเอง) — พรีออเดอร์ (ชิ้น)
    // =========================================================================
    {
      id: "r-p2-1",
      productId: "p2",
      shopId: "s2",
      roundNo: 1,
      status: "active",
      startedAt: "2026-11-25T01:00:00Z",
      closedAt: null,
      pickupDate: "2026-12-07",
      targetAudience: "เพื่อนที่อยากได้กำไลโทนสีเข้ากับชุดกีฬาสีหรือของขวัญวันเกิดเพื่อน",
      saleMode: "preorder",
      unitType: "piece",
      piecesPerPack: null,
      unitLabel: "ชิ้น",
      costsChecked: true,
      costItems: [
        { id: "c-p2-1a", name: "ลูกปัด + เอ็นยืด + ตะขอ", type: "variable", amount: 220, coversUnits: 10 },
        { id: "c-p2-1b", name: "การ์ดรองกำไล + ซองซิป", type: "variable", amount: 40, coversUnits: 10 },
        { id: "c-p2-1c", name: "คีมและถาดจัดลูกปัด", type: "fixed", amount: 85, coversUnits: null },
      ],
      price: 49,
      readyPlan: null,
      preorderPlan: {
        capacityQty: 12,
        bottleneck: "ร้อยลูกปัดตามโทนสีที่ลูกค้าสั่งและผูกปมเก็บงาน",
        bookingCap: 10,
        closeDate: "2026-12-05",
        prepDays: 3,
      },
      initialSnapshot: {
        capturedAt: "2026-11-25T01:00:00Z",
        price: 49,
        preparedQty: null,
        bookingCap: 10,
      },
      archivedOrders: {
        orderedUnits: 8,
        deliveredUnits: 6,
        cancelledUnits: 0,
        orderCount: 7,
        deliveredRevenue: 294,
      },
      actuals: {
        producedQty: null,
        leftoverQty: null,
        actualTotalCost: null,
        missedDemandCount: null,
        note: "",
        updatedAt: null,
      },
      funnel: {
        impressions: 240,
        impressionsNote: "หน้าตลาด EduMarket 150 ครั้ง • สตอรี่เพื่อน 90 ครั้ง",
        inquiries: 26,
        insight: "ลูกค้าที่ทักเลือกโทนสีมีโอกาสจองสูง แนะนำลงรูปจับคู่ 3 โทนสียอดนิยมในภาพแรก",
      },
      audienceCheck: {
        matchScore: 89,
        targetSide: {
          label: "เพื่อนที่อยากได้กำไลโทนสีเข้ากับชุดกีฬาสี",
          soldText: "ซื้อจริง 89% ของยอดจอง",
          statusBadge: "ตรงตามแผนชัดเจน",
          detail: "ทักเลือกโทนสีประจำสีและสั่งทำพร้อมเพื่อนในกลุ่ม",
        },
        newSide: {
          label: "ลูกค้าสั่งทำเป็นของขวัญวันเกิด",
          soldText: "ซื้อจริง 11% ของยอดจอง",
          statusBadge: "โอกาสขยายตลาดใหม่",
          detail: "ขอเพิ่มการ์ดเขียนข้อความสั้นๆ คู่กับกำไล",
        },
      },
      nextExperiment: {
        focus: null,
        plannedPrice: null,
        plannedQty: null,
        plannedBottleneckFix: "",
        reason: "",
        savedAt: null,
      },
    },
  ];

  for (const r of samples) {
    if (!existingIds.has(r.id)) {
      state.sellingRounds.push(r);
    }
  }
}

/** เติมข้อมูล funnel และ audienceCheck ให้รอบขายตัวอย่างเดิม (idempotent) */
export function enrichExistingRounds(state) {
  if (!Array.isArray(state.sellingRounds)) return;
  const fresh = { sellingRounds: [] };
  addSampleSellingRounds(fresh);
  const byId = new Map(fresh.sellingRounds.map((r) => [r.id, r]));
  for (const r of state.sellingRounds) {
    const ref = byId.get(r.id);
    if (!ref) continue;
    if (!r.funnel && ref.funnel) r.funnel = ref.funnel;
    if (!r.audienceCheck && ref.audienceCheck) r.audienceCheck = ref.audienceCheck;
  }
}
