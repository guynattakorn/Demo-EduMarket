// components/ShopLoopView.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// v110: หน้า "สรุปผล" (เดิม Learning Loop) แบ่ง 2 หน้า ไม่มีแท็บ
//   หน้าร้าน: ข้อมูลร้าน → เงินทั้งร้าน → ยอดขายรายวัน → ดูทีละสินค้า (แถว แตะเพื่อเข้า) → คอมเมนต์จากครู
//   หน้าสินค้า (ProductResult): ข้อเท็จจริงเป็นบล็อกจากบนลงล่าง แล้วจบด้วย AI วิเคราะห์
// readOnly = มุมมองครู: ดูอย่างเดียว ไม่มีถาม AI แทนนักเรียน (คอมเมนต์ครูมีหน้าของครูเองแล้ว)
import { useEffect, useMemo, useState } from "react";
import { ProductResult } from "./ProductResult.jsx";
import { LoopHead, LoopNote, LoopRow, MoneyBars, VBars, baht } from "./LoopUI.jsx";
import { Button, EmptyState, Icon } from "./ui.jsx";
import { liveRoundOf, shopMoney, shopSalesDays } from "../lib/loop-data.js";
import { deriveRoundMetrics, fmtNum, fmtUnit } from "../lib/learning-loop.js";
import { shopFacts } from "../lib/result-facts.js";
import { commentsOf } from "../lib/coaching.js";
import { Q } from "../state/context.js";
import { Pt } from "../utils/format.js";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";

/** แถบหัวหน้า: ← ย้อนกลับ + ชื่อหน้า */
function PageBar({ title, onBack }) {
  return (
    <div className="lp-bar">
      <button type="button" className="lp-back" onClick={onBack} aria-label="ย้อนกลับ">
        <Icon name="back" size={20} /> <span className="lp-back-t">ย้อนกลับ</span>
      </button>
      <h1 title={title}>{title}</h1>
    </div>
  );
}

export function ShopLoopView({ shop, readOnly = false, onExit = null }) {
  const { data, user, openNewProduct } = Q();
  const products = data.products.filter((p) => p.shopId === shop.id);
  const [page, setPage] = useState(null); // null | "comments" | { product: id }
  const money = useMemo(() => shopMoney(data, shop), [data, shop]);
  const comments = readOnly ? [] : commentsOf(data, shop.id);
  const unread = comments.filter((c) => !c.readAt).length;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);
  // หน้าเต็มของนักเรียน: พื้นหลังสีเทาเรียบ อ่านตัวเลขและกราฟง่ายกว่าพื้นลายหญ้า
  useEffect(() => {
    if (!onExit) return;
    document.body.classList.add("lp-plain");
    return () => document.body.classList.remove("lp-plain");
  }, [onExit]);

  if (readOnly && !products.length) return <EmptyState icon="chart">ร้านนี้ยังไม่มีสินค้า</EmptyState>;
  // v111: ร้านยังไม่มีสินค้า = กล่องว่างกล่องเดียว + ปุ่มเพิ่มสินค้า (ไม่โชว์บล็อกตัวเลขว่าง ๆ)
  if (!products.length)
    return (
      <div className="lp-page">
        {onExit && <PageBar title="สรุปผล" onBack={onExit} />}
        <EmptyState
          icon="chart"
          action={
            openNewProduct && (
              <Button variant="black small" icon="plus" onClick={() => (freshDraftForNewProduct(user.id), openNewProduct())}>
                เพิ่มสินค้า
              </Button>
            )
          }
        >
          ยังไม่มีสินค้า
        </EmptyState>
      </div>
    );

  if (page === "comments")
    return (
      <div className="lp-page">
        <PageBar title="คอมเมนต์จากครู" onBack={() => setPage(null)} />
        <CommentsPage shop={shop} onDone={() => setPage(null)} />
      </div>
    );

  const picked = page?.product ? products.find((p) => p.id === page.product) : null;
  if (picked)
    return (
      <div className="lp-page">
        <PageBar title={picked.name} onBack={() => setPage(null)} />
        <ProductResult shop={shop} product={picked} readOnly={readOnly} />
      </div>
    );

  const latest = comments[0];
  return (
    <div className="lp-page">
      {onExit && <PageBar title="สรุปผล" onBack={onExit} />}
      <div className="lp-groups">
        <ShopInfo shop={shop} readOnly={readOnly} />
        <ShopResult shop={shop} money={money} />

        <section className="lp-group">
          <LoopHead icon="bag" title="ดูทีละสินค้า" sub="แตะสินค้าเพื่อดูสรุปผลของชิ้นนั้น" />
          <div className="rs-plist">
            {products.map((p) => (
              <ProductRow shop={shop} product={p} money={money} onOpen={() => setPage({ product: p.id })} key={p.id} />
            ))}
          </div>
        </section>

        {!readOnly && (
          <div className="lp-list">
            <LoopRow
              icon="chat"
              title="คอมเมนต์จากครู"
              sub={comments.length ? `${fmtNum(comments.length)} ข้อความ · ล่าสุด ${Pt(latest.date)}` : "ยังไม่มีคอมเมนต์"}
              badge={unread ? `ใหม่ ${unread}` : null}
              onClick={() => setPage("comments")}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** แถวสินค้า 1 ชิ้น: รูป · ชื่อ · ราคา ขายแล้ว ผล · ลูกศร */
function ProductRow({ shop, product, money, onOpen }) {
  const { data } = Q();
  const m = useMemo(() => deriveRoundMetrics(data, liveRoundOf(data, product).round, product), [data, product]);
  const r = money.rows.find((x) => x.id === product.id);
  const res = !r ? { text: "ยังไม่กรอกต้นทุน", cls: "is-na" } : r.net < 0 ? { text: `ขาดทุน ${baht(-r.net)}`, cls: "is-neg" } : r.net > 0 ? { text: `กำไร ${baht(r.net)}`, cls: "is-pos" } : { text: "เท่าทุน", cls: "" };
  return (
    <button type="button" className="rs-prow" onClick={onOpen}>
      {product.image ? (
        <img src={product.image} alt="" className="rs-prow-img" />
      ) : (
        <span className="rs-prow-img is-empty" aria-hidden="true">
          <Icon name="bag" size={20} />
        </span>
      )}
      <span className="rs-prow-t">
        <strong className="truncate">{product.name}</strong>
        <small className="tabular">
          {fmtNum(m.price)} บาท · ขายแล้ว {fmtUnit(m.soldQty, m.unit)}
        </small>
        <b className={"rs-chip tabular " + res.cls}>{res.text}</b>
      </span>
      <Icon name="chevronRight" size={22} />
    </button>
  );
}

/** ข้อมูลพื้นฐานของร้าน */
function ShopInfo({ shop, readOnly }) {
  const { data } = Q();
  const f = useMemo(() => shopFacts(data, shop), [data, shop]);
  const cells = [
    ["สินค้า", `${fmtNum(f.productCount)} รายการ`],
    ["ออเดอร์", `${fmtNum(f.orderCount)} รายการ`],
    ["ส่งมอบแล้ว", `${fmtNum(f.deliveredCount)} รายการ`],
    ["ลูกค้า", `${fmtNum(f.buyerCount)} คน`],
    ["รีวิว", f.rating != null ? `${f.rating} ดาว (${fmtNum(f.reviewCount)})` : "ยังไม่มี"],
    ["เปิดขายมาแล้ว", f.days != null ? `${fmtNum(f.days)} วัน` : "–"],
  ];
  return (
    <section className="lp-group">
      {/* v111: หน้าครูมีหัวร้านอยู่แล้ว ไม่ต้องซ้ำชื่อร้าน/สมาชิก */}
      {readOnly ? <LoopHead icon="flag" title="ข้อมูลร้าน" /> : <LoopHead icon="flag" title={shop.name} sub={f.members.length ? `สมาชิก ${f.members.join(", ")}` : "ข้อมูลร้าน"} />}
      <div className="lp-card">
        <div className="rs-info">
          {cells.map(([k, v]) => (
            <div className="rs-info-c" key={k}>
              <small>{k}</small>
              <strong className="tabular">{v}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** เงินทั้งร้าน (เงินเข้า − เงินออก = ผล) + ยอดขายรายวันของทั้งร้าน แยกเป็น 2 บล็อก */
function ShopResult({ shop, money }) {
  const { data } = Q();
  const days = useMemo(() => shopSalesDays(data, shop.id, null, 7), [data, shop.id]);
  return (
    <>
      <section className="lp-group">
        <LoopHead icon="money" title="เงินทั้งร้าน" sub={money.rows.length ? (money.net < 0 ? `ขาดทุน ${baht(-money.net)}` : money.net > 0 ? `กำไร ${baht(money.net)}` : "เท่าทุน") : "ทุกสินค้ารวมกัน"} />
        <div className="lp-card">
          {money.rows.length > 0 ? <MoneyBars income={money.income} cost={money.cost} /> : <p className="lp-muted lp-empty">ยังไม่มีสินค้าที่กรอกต้นทุน</p>}
          {money.missing.length > 0 && <LoopNote>ยังไม่นับ: {money.missing.join(", ")} (ยังไม่กรอกต้นทุน)</LoopNote>}
        </div>
      </section>
      <section className="lp-group">
        {/* v111: ไม่โชว์ "รวม" ของกราฟ (นับแค่ 7 วันที่ขายได้ล่าสุด ไม่ตรงกับเงินเข้าด้านบน) */}
        <LoopHead icon="chart" title="ยอดขายรายวัน" sub={days.length ? `${fmtNum(days.length)} วันล่าสุดที่ขายได้` : "ยังไม่มีคำสั่งซื้อที่ส่งของแล้ว"} />
        {days.length > 0 && (
          <div className="lp-card">
            <VBars data={days} fmt={(v) => fmtNum(v)} label="ยอดขายต่อวัน (บาท)" />
          </div>
        )}
      </section>
    </>
  );
}

/** กลุ่ม "คอมเมนต์จากครู": ข้อความทั้งหมดพร้อมวันที่ (ไม่มีคะแนน) */
function CommentsPage({ shop, onDone }) {
  const { data, user, dispatch, toast } = Q();
  const list = commentsOf(data, shop.id);
  const unread = list.some((f) => !f.readAt);
  const nameOf = (id) => data.users.find((u) => u.id === id)?.name || "ครู";
  if (!list.length) return <EmptyState icon="chat">ครูยังไม่ได้คอมเมนต์ร้านนี้</EmptyState>;
  return (
    <div className="lp-groups">
      <div className="lp-com-top">
        <p className="tabular">
          {fmtNum(list.length)} ข้อความ · ล่าสุด {Pt(list[0].date)}
        </p>
        {unread && (
          <Button
            variant="black small"
            icon="check"
            onClick={() => {
              dispatch({ type: "FEEDBACK_READ", shopId: shop.id, user: user.id });
              toast("รับทราบแล้ว ครูจะเห็นว่าทีมอ่านแล้ว");
              onDone?.();
            }}
          >
            รับทราบแล้ว
          </Button>
        )}
      </div>
      <div className="lp-card">
        {list.map((f) => (
          <article className={"lp-com" + (f.readAt ? "" : " is-new")} key={f.id}>
            <p className="lp-com-meta">
              <b>{Pt(f.date)}</b>
              <span>{nameOf(f.teacherId)}</span>
              {!f.readAt && <i className="lp-pill is-lime">ใหม่</i>}
            </p>
            <p className="pre-wrap">{f.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
