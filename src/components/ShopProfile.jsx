// components/ShopProfile.jsx
// แหล่งโค้ดจริงของ app.js — แก้ไขไฟล์ใน src/ แล้วรัน `npm run build`
// หัวโปรไฟล์ร้านแบบหน้าโปรไฟล์เฟซบุ๊ก (ภาพปก · โลโก้ใหญ่ทับขอบปก · ชื่อ · ตัวเลขสั้น ๆ · ปุ่ม · ข้อมูลร้าน · เจ้าของร้าน)
// ใช้ร่วมกันสองที่: "ร้านของฉัน" (mine = แก้ไขได้) และหน้าร้านที่คนอื่นกดเข้ามาดู (mine = false: ไม่มีปุ่มแก้ไข มีปุ่มติดตาม)
import { isProductLive } from "../lib/product-review.js";
import { Avatar, ShopLogo } from "./Avatar.jsx";
import { useState } from "react";
import { ProductCard } from "./ProductCard.jsx";
import { PromoChips } from "./PromoChips.jsx";
import { ReviewList } from "./ReviewList.jsx";
import { Button, Icon } from "./ui.jsx";
import { commentsOf } from "../lib/coaching.js";
import { Q } from "../state/context.js";
import { na, soldCountMap } from "../state/selectors.js";
import { Nt } from "../utils/format.js";
import { freshDraftForNewProduct } from "../lib/setup-flow.js";
import { ACTIVE_ORDER_STATUSES } from "../config/constants.js";

/** ภาพปก: รูปเดียวเต็มกว้าง (รูปสินค้าจริงของร้าน รูปแรกที่มี) ถ้ายังไม่มีรูปใช้สีพื้นตามโทนร้าน */
function Cover({ shop, products }) {
  // v139: รูปปกที่เจ้าของอัปโหลดเองมาก่อน ถ้าไม่มีใช้รูปสินค้ารูปแรก
  const src = shop.coverImage || products.map((p) => p.images?.[0] || p.image).find(Boolean);
  return (
    <div className={"sp-cover tone-" + (shop.color || "lime")} aria-hidden="true">
      {src && <img src={src} alt="" />}
    </div>
  );
}

/** เจ้าของร้าน: บัญชีของสมาชิกทุกคนในทีม เป็นการ์ดโปรไฟล์คนละใบ */
function Owners({ shop, mine }) {
  const { data, user, dispatch, setModal, toast, setActiveShopId } = Q();
  const ownerId = shop.ownerId || shop.members[0];
  const isOwner = ownerId === user.id;
  const members = shop.members.map((id) => data.users.find((u) => u.id === id)).filter(Boolean);
  const remove = (member) =>
    setModal({
      type: "confirm",
      title: member.id === user.id ? `ออกจากร้าน ${shop.name}?` : `นำ ${member.name} ออกจากทีม?`,
      body: member.id === user.id ? "คุณจะไม่เห็นออเดอร์และแชทของร้านนี้อีก" : "สมาชิกจะไม่สามารถจัดการร้านนี้ได้อีก",
      confirmLabel: member.id === user.id ? "ออกจากร้าน" : "นำออก",
      action: () => {
        dispatch({ type: "SHOP_MEMBER_REMOVE", shopId: shop.id, userId: member.id, by: user.id });
        if (member.id === user.id) setActiveShopId(null);
        toast(member.id === user.id ? "ออกจากร้านแล้ว" : "นำสมาชิกออกจากทีมแล้ว");
      },
    });
  return (
    <section className="sp-block" aria-label="เจ้าของร้าน">
      <div className="sp-block-h">
        <h2>เจ้าของร้าน</h2>
        {mine ? (
          <button type="button" className="sp-invite" onClick={() => setModal({ type: "addMember", shopId: shop.id })}>
            <Icon name="plus" size={15} /> ชวนเพื่อน
          </button>
        ) : (
          <span className="sp-count">{members.length} คน</span>
        )}
      </div>
      <div className="sp-owners">
        {members.map((m) => (
          <div className="sp-owner" key={m.id}>
            <Avatar name={m.name} id={m.id} className="sp-owner-av" />
            <span className="sp-owner-txt">
              <strong className="truncate">
                {m.name}
                {m.id === user.id && <small> (คุณ)</small>}
              </strong>
              <small className="truncate">{m.id === ownerId ? "ผู้สร้างร้าน" : "หุ้นส่วน"}</small>
            </span>
            {mine && members.length > 1 && (isOwner ? m.id !== user.id : m.id === user.id) && (
              <button type="button" className="sp-owner-x" onClick={() => remove(m)} aria-label={m.id === user.id ? "ออกจากร้าน" : `นำ ${m.name} ออกจากทีม`}>
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** รีวิวของร้าน (เน้นให้ใหญ่): คะแนนเฉลี่ยตัวใหญ่ + จำนวนรีวิวแต่ละดาว แล้วรีวิว 3 อันล่าสุด กดดูทั้งหมดได้ */
function Reviews({ shop, stats }) {
  const { data } = Q();
  const [all, setAll] = useState(false);
  const ids = data.products.filter((p) => p.shopId === shop.id).map((p) => p.id);
  const list = data.reviews.filter((r) => ids.includes(r.productId));
  const count = list.length;
  return (
    <section className={"sp-block sp-reviews" + (all ? " is-all" : "")} aria-label="รีวิวร้าน">
      <div className="sp-block-h">
        <h2>รีวิวจากลูกค้า</h2>
      </div>
      {count > 0 && (
        <div className="sp-rate">
          <div className="sp-rate-big">
            <strong className="tabular">{stats.rating.toFixed(1)}</strong>
            <span className="sp-rate-stars" aria-hidden="true">
              {"★".repeat(Math.round(stats.rating))}
              {"☆".repeat(5 - Math.round(stats.rating))}
            </span>
            <small>{count} รีวิว</small>
          </div>
          <ul className="sp-rate-bars">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = list.filter((r) => Number(r.rating) === n).length;
              return (
                <li key={n}>
                  <span className="tabular">{n}</span>
                  <i aria-label={`${n} ดาว ${c} รีวิว`}>
                    <b style={{ width: `${(c / count) * 100}%` }} />
                  </i>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ReviewList shopId={shop.id} />
      {count > 3 && (
        <button type="button" className="sp-more" onClick={() => setAll((v) => !v)}>
          {all ? "ย่อ" : `ดูรีวิวทั้งหมด ${count} รีวิว`}
        </button>
      )}
    </section>
  );
}

export function ShopProfile({ shop, mine = false }) {
  const { data, user, role, dispatch, setModal, openChat, toast, setTab, setShopTab, openNewProduct } = Q();
  const stats = na(data, shop.id);
  // v112: จำนวนออเดอร์ที่ยังต้องส่ง → โชว์เป็นป้ายบนปุ่ม "ออเดอร์ร้าน"
  const pendingOrders = data.orders.filter((o) => o.shopId === shop.id && ACTIVE_ORDER_STATUSES.includes(o.status)).length;
  const unreadComments = mine ? commentsOf(data, shop.id).filter((f) => !f.readAt).length : 0;
  // v81: สินค้าที่รอแอดมินตรวจ เห็นเฉพาะคนในร้าน
  // v91: ขายดีขึ้นก่อน · 2 อันดับแรกที่ขายได้แล้วติดป้าย "คนสั่งเยอะ"
  const sold = soldCountMap(data);
  const products = data.products
    .filter((p) => p.shopId === shop.id && p.active !== false && (mine || isProductLive(p)))
    .sort((x, y) => (sold.get(y.id) || 0) - (sold.get(x.id) || 0));
  const hotIds = new Set(products.filter((p) => (sold.get(p.id) || 0) > 0).slice(0, 2).map((p) => p.id));
  const followers = shop.followers || [];
  const following = followers.includes(user.id);
  const isMember = shop.members.includes(user.id);
  const canFollow = !isMember && role === "student";

  const follow = () => {
    dispatch({ type: "SHOP_FOLLOW", shopId: shop.id, user: user.id });
    toast(following ? `เลิกติดตาม ${shop.name} แล้ว` : `ติดตาม ${shop.name} แล้ว`);
  };

  return (
    <div className="sp">
      <section className="sp-head">
        <Cover shop={shop} products={products} />
        <div className="sp-sheet">
          <ShopLogo shop={shop} className="sp-logo" />
          <h1 className="sp-name">{shop.name}</h1>
          <p className="sp-stats tabular">
            <span>
              <b>{Nt(followers.length)}</b> ผู้ติดตาม
            </span>
            <span>
              <b>{Nt(stats.sold)}</b> ชิ้นที่ขายแล้ว
            </span>
            <span>
              <b>★ {stats.reviewCount ? stats.rating.toFixed(1) : "–"}</b>
            </span>
          </p>
          <div className="sp-avs">
            <span className="sp-avs-pics" aria-hidden="true">
              {shop.members.slice(0, 4).map((id) => (
                <Avatar name={data.users.find((u) => u.id === id)?.name} id={id} size="small" key={id} />
              ))}
            </span>
            <span className="truncate">
              {shop.members
                .map((id) => data.users.find((u) => u.id === id)?.name)
                .filter(Boolean)
                .join(" และ ")}
            </span>
          </div>
        </div>

        <div className={"sp-actions" + (mine ? " is-mine" : "")}>
          {mine ? (
            <>
              <Button variant="primary" icon="plus" className="btn sp-btn-main" onClick={() => (freshDraftForNewProduct(user.id), openNewProduct())}>
                เพิ่มสินค้า
              </Button>
              <Button variant="soft" icon="bag" className="btn sp-btn-2" onClick={() => (setModal(null), setShopTab("orders"))}>
                ออเดอร์ร้าน{pendingOrders > 0 && <b className="sp-btn-badge tabular">{pendingOrders}</b>}
              </Button>
              <Button variant="soft" icon="settings" className="btn sp-btn-2" onClick={() => setModal({ type: "shopForm", id: shop.id })}>
                แก้ไขร้าน
              </Button>
              {/* v141: ปุ่มที่ 4 = หลังร้านทั้งหมด (ยอดขาย กำไร สินค้า & โปร คอมเมนต์ครู) เห็นเฉพาะเจ้าของร้าน */}
              <Button variant="soft" icon="chart" className="btn sp-btn-2" onClick={() => setShopTab("insights")}>
                หลังร้าน{unreadComments > 0 && <b className="sp-btn-badge tabular">{unreadComments}</b>}
              </Button>
            </>
          ) : (
            <>
              {canFollow && (
                <Button variant="primary" icon={following ? "check" : "plus"} className={"btn sp-btn-main" + (following ? " is-on" : "")} aria-pressed={following} onClick={follow}>
                  {following ? "กำลังติดตาม" : "ติดตาม"}
                </Button>
              )}
              {canFollow && (
                <Button variant="soft" icon="chat" className="btn sp-btn-2" onClick={() => (setModal(null), openChat({ shopId: shop.id }))}>
                  ส่งข้อความ
                </Button>
              )}
              {isMember && (
                <Button variant="soft" icon="store" className="btn sp-btn-2" onClick={() => (setModal(null), setTab("shop"))}>
                  ไปที่ร้านของฉัน
                </Button>
              )}
            </>
          )}
        </div>
      </section>

      {/* สินค้าที่ร้านนี้ขาย: เลื่อนดูไปข้าง ๆ · v127: "ร้านของฉัน" ไม่แสดง (ซ้ำกับเมนู "สินค้า & โปร") */}
      {!mine && (
      <section className="sp-block sp-goods" aria-label="สินค้าที่ร้านขาย">
        <div className="sp-block-h">
          <h2>สินค้าที่ร้านขาย</h2>
          <span className="sp-count">{products.length} รายการ</span>
        </div>
        <PromoChips shopId={shop.id} />
        {products.length ? (
          <div className="pgrid sp-grid">
            {products.map((p) => (
              <ProductCard p={p} observer={role === "teacher"} soldCount={sold.get(p.id) || 0} hot={hotIds.has(p.id)} showReview={mine || isMember} key={p.id} />
            ))}
          </div>
        ) : (
          <p className="sp-empty">ยังไม่มีสินค้าที่เปิดขาย</p>
        )}
      </section>
      )}

      <Reviews shop={shop} stats={stats} />
      <Owners shop={shop} mine={mine} />
    </div>
  );
}
