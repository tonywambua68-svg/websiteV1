import { jsx, jsxs } from "react/jsx-runtime";
import { Link } from "react-router-dom";
import { ShieldCheck, Store } from "lucide-react";
import { usePaymentAnnouncement } from "@/lib/announcement";
function PaymentAnnouncement() {
  const { enabled, title, body } = usePaymentAnnouncement();
  if (!enabled) return null;
  return /* @__PURE__ */ jsx(
    "section",
    {
      className: "border-b border-primary/20 bg-[#101d38] text-[#FFFFFF] text-sm",
      "aria-label": "Payment options announcement",
      children: /* @__PURE__ */ jsxs("div", { className: "wrap px-4 py-3 sm:px-6 sm:flex sm:items-center sm:justify-between sm:gap-4", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-3 sm:items-center mb-3 sm:mb-0", children: [
          /* @__PURE__ */ jsx("div", { className: "flex shrink-0 items-center justify-center h-8 w-8 rounded-full bg-[#1674e8] text-[#FFFFFF] mt-0.5 sm:mt-0", children: /* @__PURE__ */ jsx(ShieldCheck, { className: "h-4 w-4" }) }),
          /* @__PURE__ */ jsxs("div", { className: "leading-tight", children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display font-bold text-[#FFFFFF] sm:text-base", children: title }),
            /* @__PURE__ */ jsx("p", { className: "mt-1 text-[#c7d2fe] text-[12px] leading-relaxed sm:text-sm", children: body })
          ] })
        ] }),
        /* @__PURE__ */ jsx("div", { className: "flex flex-col sm:flex-row items-center gap-3 sm:justify-end w-full sm:w-auto", children: /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/shop",
            className: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1674e8] px-5 py-2.5 text-xs font-bold text-[#FFFFFF] shadow-sm hover:bg-[#398cff] hover:shadow-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#398cff] focus-visible:ring-offset-2 sm:text-sm sm:px-6 sm:py-3",
            children: [
              /* @__PURE__ */ jsx(Store, { className: "h-4 w-4" }),
              /* @__PURE__ */ jsx("span", { children: "Explore Products" })
            ]
          }
        ) })
      ] })
    }
  );
}
export {
  PaymentAnnouncement as default
};
//# sourceMappingURL=ann.js.map
