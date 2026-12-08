import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/ProductCard";
function isDark(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = n >> 16 & 255;
  const g = n >> 8 & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}
function CollectionSection({
  id,
  title,
  subtitle,
  to,
  ctaLabel = "See all",
  products,
  background = "#FFFFFF",
  headingColor,
  textColor,
  accentColor = "#087BFF",
  headerGradient,
  layout = "carousel",
  countdownEndsAt,
  headerExtra,
  className = ""
}) {
  const trackRef = useRef(null);
  const dark = isDark(background);
  const useBannerHeader = Boolean(headerGradient);
  const heading = headingColor ?? (useBannerHeader ? "#FFFFFF" : isDark(accentColor) ? "#FFFFFF" : "#101820");
  const text = textColor ?? (useBannerHeader ? "rgba(255,255,255,0.85)" : dark ? "#E2E8F0" : "#64748B");
  const asCarousel = layout === "carousel" && products.length > 0;
  const showArrows = asCarousel && products.length > 2;
  const scrollBy = (dir) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  if (products.length === 0) return null;
  return /* @__PURE__ */ jsx("section", { id, className: `wrap mt-6 scroll-mt-36 ${className}`, children: /* @__PURE__ */ jsxs(
    "div",
    {
      className: "overflow-hidden rounded-xl border shadow-xs",
      style: { background, borderColor: dark ? "rgba(255,255,255,0.12)" : "#E2E8F0" },
      children: [
        /* @__PURE__ */ jsxs(
          "div",
          {
            className: `flex flex-wrap items-center justify-between gap-3 ${useBannerHeader ? "px-4 py-3 text-white" : "px-3 pt-3 sm:px-4 sm:pt-4"}`,
            style: useBannerHeader ? { background: headerGradient } : void 0,
            children: [
              /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
                /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
                  useBannerHeader ? /* @__PURE__ */ jsx("h2", { className: "font-display text-base font-extrabold tracking-tight text-white sm:text-lg", children: title }) : /* @__PURE__ */ jsx(
                    "h2",
                    {
                      className: "inline-flex max-w-full items-center truncate rounded-lg px-3 py-1.5 font-display text-base font-extrabold shadow-xs sm:text-lg",
                      style: { background: accentColor, color: heading },
                      children: title
                    }
                  ),
                  headerExtra
                ] }),
                subtitle && /* @__PURE__ */ jsx("p", { className: `${useBannerHeader ? "mt-0.5" : "mt-1.5"} truncate text-[11px] sm:text-xs`, style: { color: text }, children: subtitle })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "flex shrink-0 items-center gap-2", children: [
                countdownEndsAt && /* @__PURE__ */ jsx(CountdownPill, { endsAt: countdownEndsAt, dark: dark || useBannerHeader }),
                showArrows && /* @__PURE__ */ jsxs(Fragment, { children: [
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => scrollBy(-1),
                      "aria-label": `Scroll ${title} left`,
                      className: `hidden h-8 w-8 place-items-center rounded-full border transition-colors sm:grid ${dark || useBannerHeader ? "border-white/30 bg-white/15 text-white hover:bg-white/25" : "border-line bg-white text-ink hover:border-primary hover:text-primary"}`,
                      children: /* @__PURE__ */ jsx(ChevronLeft, { className: "h-4 w-4" })
                    }
                  ),
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => scrollBy(1),
                      "aria-label": `Scroll ${title} right`,
                      className: `hidden h-8 w-8 place-items-center rounded-full border transition-colors sm:grid ${dark || useBannerHeader ? "border-white/30 bg-white/15 text-white hover:bg-white/25" : "border-line bg-white text-ink hover:border-primary hover:text-primary"}`,
                      children: /* @__PURE__ */ jsx(ChevronRight, { className: "h-4 w-4" })
                    }
                  )
                ] }),
                to && (dark || useBannerHeader ? /* @__PURE__ */ jsxs(
                  Link,
                  {
                    to,
                    className: "inline-flex min-h-8 items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-ink shadow-xs transition hover:bg-slate-100",
                    children: [
                      ctaLabel,
                      " ",
                      /* @__PURE__ */ jsx(ArrowRight, { className: "h-3.5 w-3.5" })
                    ]
                  }
                ) : /* @__PURE__ */ jsxs(Link, { to, className: "link-pill", children: [
                  ctaLabel,
                  " ",
                  /* @__PURE__ */ jsx(ArrowRight, { className: "h-3.5 w-3.5" })
                ] }))
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsx("div", { className: "p-3 sm:p-4", children: asCarousel ? /* @__PURE__ */ jsx("div", { ref: trackRef, className: "product-row-track", children: products.map((p, i) => /* @__PURE__ */ jsx("div", { className: "product-row-card", children: /* @__PURE__ */ jsx(ProductCard, { product: p, priority: i < 6 }) }, p.id)) }) : /* @__PURE__ */ jsx("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6", children: products.map((p, i) => /* @__PURE__ */ jsx(ProductCard, { product: p, priority: i < 6 }, p.id)) }) })
      ]
    }
  ) });
}
function CountdownPill({ endsAt, dark }) {
  const end = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, end - Date.now()));
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, end - Date.now())), 1e3);
    return () => clearInterval(t);
  }, [end]);
  if (remaining <= 0) return null;
  const h = Math.floor(remaining / 36e5);
  const m = Math.floor(remaining % 36e5 / 6e4);
  const s = Math.floor(remaining % 6e4 / 1e3);
  const pad = (n) => String(n).padStart(2, "0");
  return /* @__PURE__ */ jsxs(
    "span",
    {
      className: `inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-extrabold tabular-nums ${dark ? "bg-white text-ink" : "bg-ink text-white"}`,
      children: [
        "Ends in ",
        pad(h),
        ":",
        pad(m),
        ":",
        pad(s)
      ]
    }
  );
}
export {
  CountdownPill,
  CollectionSection as default
};
//# sourceMappingURL=cs.js.map
