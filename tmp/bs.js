import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
function BannerSlot({ placement, className = "" }) {
  const [banners, setBanners] = useState([]);
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    supabase.from("banners").select("id, title, subtitle, button_label, link, desktop_url, mobile_url").eq("placement", placement).eq("is_active", true).or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gt.${nowIso}`).order("sort_order").then(({ data }) => {
      setBanners(data || []);
      setIndex(0);
    });
  }, [placement]);
  if (banners.length === 0) return null;
  const count = banners.length;
  const banner = banners[index];
  useEffect(() => {
    if (count <= 1) return;
    if (hovering) return;
    const timer = setInterval(() => setIndex((p) => (p + 1) % count), 5e3);
    return () => clearInterval(timer);
  }, [count, hovering]);
  const go = useCallback((target) => {
    setIndex((target % count + count) % count);
  }, [count]);
  const prev = useCallback(() => go(index - 1), [go, index]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const inner = /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsxs("picture", { children: [
      banner.mobile_url && /* @__PURE__ */ jsx("source", { media: "(max-width: 640px)", srcSet: banner.mobile_url }),
      /* @__PURE__ */ jsx("img", { src: banner.desktop_url, alt: banner.title || "OREMITECH promotion", loading: "lazy", className: "h-full w-full object-cover" })
    ] }),
    (banner.title || banner.button_label) && /* @__PURE__ */ jsxs("div", { className: "absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white", children: [
      banner.title && /* @__PURE__ */ jsx("p", { className: "font-display text-lg font-extrabold sm:text-2xl", children: banner.title }),
      banner.subtitle && /* @__PURE__ */ jsx("p", { className: "max-w-xl text-xs sm:text-sm", children: banner.subtitle }),
      banner.button_label && /* @__PURE__ */ jsx("span", { className: "mt-1 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-primary", children: banner.button_label })
    ] })
  ] });
  const cls = "relative block aspect-[16/9] w-full overflow-hidden rounded-xl border border-line bg-page sm:aspect-[16/5]";
  return /* @__PURE__ */ jsxs("div", { className: `space-y-3 ${className}`, onMouseEnter: () => setHovering(true), onMouseLeave: () => setHovering(false), children: [
    banner.link ? /* @__PURE__ */ jsx(Link, { to: banner.link, className: cls, children: inner }) : /* @__PURE__ */ jsx("div", { className: cls, children: inner }),
    count > 1 && /* @__PURE__ */ jsx("div", { className: "absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2", children: banners.map((_, i) => /* @__PURE__ */ jsx(
      "button",
      {
        type: "button",
        onClick: () => go(i),
        "aria-label": `Go to banner ${i + 1}`,
        className: `h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-primary" : "w-1.5 bg-white/50"}`
      },
      i
    )) }),
    count > 1 && /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: prev,
          "aria-label": "Previous banner",
          className: "absolute left-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
          children: /* @__PURE__ */ jsx(ChevronLeft, { className: "h-5 w-5" })
        }
      ),
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: next,
          "aria-label": "Next banner",
          className: "absolute right-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
          children: /* @__PURE__ */ jsx(ChevronRight, { className: "h-5 w-5" })
        }
      )
    ] })
  ] });
}
export {
  BannerSlot as default
};
//# sourceMappingURL=bs.js.map
