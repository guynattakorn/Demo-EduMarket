// components/ShopReports.jsx
// v65: รายการรายงานร้าน (ครูเห็นของร้านในห้องตัวเอง · แอดมินเห็นทั้งหมด)
import { useState } from "react";
import { ShopLogo } from "./Avatar.jsx";
import { Q } from "../state/context.js";
import { timeAgo } from "../utils/format.js";

export function ShopReports({ shops }) {
  const { data, user, dispatch, setModal, toast } = Q();
  const [showClosed, setShowClosed] = useState(false);
  const ids = new Set(shops.map((s) => s.id));
  const all = (data.shopReports || []).filter((r) => ids.has(r.shopId));
  const open = all.filter((r) => r.status === "open");
  const list = showClosed ? all : open;
  if (!all.length) return null;
  return (
    <section className="srp" aria-label="รายงานร้าน">
      <div className="srp-h">
        <h2>
          รายงานร้าน {open.length > 0 && <b className="tabular">{open.length}</b>}
        </h2>
        {all.length > open.length && (
          <button type="button" className="srp-toggle" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "ซ่อนที่ปิดแล้ว" : "ดูที่ปิดแล้ว"}
          </button>
        )}
      </div>
      {!list.length && <p className="srp-empty">ไม่มีรายงานที่ต้องตรวจ</p>}
      {list.map((r) => {
        const shop = data.shops.find((s) => s.id === r.shopId);
        const by = data.users.find((u) => u.id === r.by);
        return (
          <article className={"srp-row" + (r.status === "open" ? "" : " is-closed")} key={r.id}>
            <button type="button" className="srp-shop" onClick={() => setModal({ type: "store", id: r.shopId })}>
              <ShopLogo shop={shop} size="small" />
            </button>
            <div className="srp-txt">
              <strong className="truncate">{shop?.name || "ร้านที่ถูกลบ"}</strong>
              <span className="srp-reason">{r.reason}</span>
              {r.detail && <p>{r.detail}</p>}
              <small>
                {by?.name || "ผู้ใช้"} · {timeAgo(r.date)}
                {r.status !== "open" && " · ปิดแล้ว"}
              </small>
            </div>
            {r.status === "open" && (
              <button
                type="button"
                className="srp-close"
                onClick={() => {
                  dispatch({ type: "SHOP_REPORT_CLOSE", id: r.id, user: user.id });
                  toast("ปิดรายงานแล้ว");
                }}
              >
                ตรวจแล้ว
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
