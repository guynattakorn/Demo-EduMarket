// pages/SetupFlowPage.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// ปั้นร้าน 6 ขั้น (setup/index.html) เปิดเต็มพื้นที่เนื้อหา แล้วเชื่อมกับข้อมูลจริงของแอป:
// กด "ลงขาย" = สร้างสินค้าในร้าน + รอบขายที่เก็บแผนทั้งหมดไว้ให้ Learning Loop ใช้ต่อ
import { useLayoutEffect, useRef, useState } from "react";
import { CATEGORIES } from "../config/constants.js";
import { draftKey, planToRecords } from "../lib/setup-flow.js";
import { hasPassedSetup, reviewOf } from "../lib/product-review.js";
import { Q } from "../state/context.js";
import { uploadDataUrl } from "../utils/upload.js";
import { St } from "../utils/format.js";

export function SetupFlowPage({ startAt = null }) {
  const ctx = Q();
  const { data, user, activeShopId } = ctx;
  const myShops = data.shops.filter((s) => s.members.includes(user.id));
  const shop = myShops.find((s) => s.id === activeShopId) || myShops[0] || null;

  // ฟังก์ชันใน bridge ต้องเห็นข้อมูลล่าสุดเสมอ (iframe ถือ object เดิมตลอดอายุหน้า)
  const latest = useRef(null);
  latest.current = { ...ctx, shop };
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    window.EduMarketSetup = {
      draftKey: draftKey(user.id),
      startAt,
      categories: CATEGORIES,
      shopName: shop?.name || "",
      // v81: ลงขายรอบสอง (ผ่านครั้งแรกแล้ว หรือร้านมีสินค้าอยู่แล้ว) = เนื้อหาเรียนรู้พับใน "ทวนเนื้อหา" เหลือช่องกรอกและตัวช่วยคำนวณ
      returning: hasPassedSetup(data, user) || Boolean(shop && data.products.some((p) => p.shopId === shop.id)),
      exit: () => latest.current.closeSetup(),
      openShop: () => {
        const c = latest.current;
        c.closeSetup();
        c.closeNewProduct();
        c.setShopTab("insights");
        c.setTab("shop");
      },
      publish: async (plan) => {
        const c = latest.current;
        if (!c.shop) throw new Error("ยังไม่มีร้าน กลับไปหน้าภาพรวมแล้วเปิดร้านก่อน");
        // รูปที่ถ่ายในขั้นเป็น data URL: อัปโหลดให้เหลือแค่ URL ใน state (ถ้าออฟไลน์ ใช้รูปเดิมไปก่อน)
        const toUrl = async (src) => {
          if (!src || !src.startsWith("data:")) return src || "";
          try {
            const mimeType = src.slice(5, src.indexOf(";"));
            const uploaded = await uploadDataUrl({ filename: "product.jpg", mimeType, dataUrl: src });
            return uploaded?.url || src;
          } catch {
            return src; // ออฟไลน์: ใช้รูปเดิมไปก่อน
          }
        };
        const images = (await Promise.all((plan.images?.length ? plan.images : [plan.image]).map(toUrl))).filter(Boolean);
        const image = images[0] || "";
        const { product, round } = planToRecords(plan, { data: c.data, shop: c.shop, user: c.user, image, images });
        c.dispatch({ type: "SETUP_PUBLISH", product, round, user: c.user.id });
        // v141: โปรที่เลือกในขั้นหน้าประกาศ = โปรของร้านแบบเดียวกับที่สร้างในร้านของฉัน (ส่วนลดสินค้า = ผูกกับชิ้นนี้)
        //   ลงขายซ้ำ = แก้โปรเดิม (id เดิม) · ไม่ส่งแจ้งเตือน เพราะสินค้าใหม่ยังรอแอดมินตรวจ
        let promoId = null;
        if (plan.promo) {
          const prev = plan.promo.id ? (c.data.promotions || []).find((x) => x.id === plan.promo.id && x.shopId === c.shop.id && !x.deleted) : null;
          promoId = prev?.id || St("promo");
          const item = {
            id: promoId,
            shopId: c.shop.id,
            type: plan.promo.type === "voucher" ? "voucher" : "discount",
            title: plan.promo.title,
            productIds: plan.promo.type === "voucher" ? [] : [product.id],
            discountType: plan.promo.discountType === "percent" ? "percent" : "amount",
            value: Number(plan.promo.value) || 0,
            minSpend: 0,
            minQty: plan.promo.type === "voucher" ? Math.round(Number(plan.promo.minQty) || 0) : 0,
            code: null,
            maxUses: 0,
            expiresAt: prev?.expiresAt || null,
          };
          c.dispatch({ type: "PROMO_SAVE", item, broadcast: false, summary: item.title, user: c.user.id });
        }
        // v81: สินค้าใหม่ (หรือที่แอดมินขอให้แก้) รอแอดมินตรวจก่อนขึ้นตลาดนัด
        const before = plan.productId ? c.data.products.find((p) => p.id === plan.productId) : null;
        const review = before && reviewOf(before) === "approved" ? "approved" : "pending";
        c.toast(review === "pending" ? "ส่งให้แอดมินตรวจแล้ว สินค้าจะขึ้นตลาดนัดเมื่ออนุมัติ" : "บันทึกแผนและอัปเดตสินค้าแล้ว");
        return { productId: product.id, roundId: round.id, review, promoId };
      },
    };
    setReady(true);
    return () => {
      delete window.EduMarketSetup;
    };
  }, [user.id, startAt]);

  return (
    <div className="setup-layer" role="region" aria-label="ปั้นร้าน">
      {ready && <iframe className="setup-frame" title="ปั้นร้าน" src="/setup/index.html" />}
    </div>
  );
}
