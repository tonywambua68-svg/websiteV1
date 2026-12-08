import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Heart,
  LogOut,
  Menu,
  ShoppingCart,
  User,
  MapPin,
  ChevronDown,
  HelpCircle,
  Zap,
  Building2,
  ShieldCheck,
  Truck,
  Package,
  Phone,
  MoreHorizontal,
  ChevronRight as MoreChevronRight
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import Logo from "@/components/Logo";
import SearchBox from "@/components/SearchBox";
import MegaMenu from "@/components/MegaMenu";
import CategoryDrawer from "@/components/CategoryDrawer";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { homeForRole } from "@/lib/permissions";
import { formatKES } from "@/lib/commerce";
const ICON_MAP = {
  Zap,
  Truck,
  Building2,
  Package,
  Phone
};
const DEFAULT_MENU_LINKS = [
  { label: "Flash Sale", icon: "Zap", link: "/shop?offers=1", order: 1, show: true },
  { label: "Latest Arrivals", icon: "Truck", link: "/shop?sort=newest", order: 2, show: true },
  { label: "Business & Bulk", icon: "Building2", link: "/business-sales", order: 3, show: true },
  { label: "Placing Orders", icon: "Package", link: "/bulk-orders", order: 4, show: true },
  { label: "Contact Us", icon: "Phone", link: "/contact", order: 5, show: true }
];
function Header() {
  const items = useCartStore((state) => state.items);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const { user, isAuthenticated, logout, checkAuth } = useAuthStore();
  const { settings } = useSettingsStore();
  const saved = useWishlistStore((state) => state.ids.length);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreItems, setMoreItems] = useState([]);
  const navRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const menuLinks = (() => {
    try {
      const parsed = JSON.parse(settings.menu_links || "[]");
      return Array.isArray(parsed) && parsed.length > 0 ? parsed.sort((a, b) => a.order - b.order) : DEFAULT_MENU_LINKS;
    } catch {
      return DEFAULT_MENU_LINKS;
    }
  })();
  const visibleMenuLinks = menuLinks.filter((l) => l.show);
  useEffect(() => {
    const container = navRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      updateOverflow();
    });
    observer.observe(container);
    updateOverflow();
    return () => observer.disconnect();
  }, []);
  const updateOverflow = () => {
    const container = navRef.current;
    if (!container) return;
    const links = container.querySelectorAll(".nav-link-item");
    if (links.length === 0) return;
    const visibleItems = [];
    const overflowItems = [];
    links.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      if (idx === links.length - 1) {
        visibleItems.push(el.id);
        return;
      }
      if (rect.left >= containerRect.left && rect.right <= containerRect.right) {
        visibleItems.push(el.id);
      } else {
        overflowItems.push(el.id);
      }
    });
    setMoreItems(overflowItems);
  };
  useEffect(() => {
    const handler = () => setDrawerOpen(true);
    window.addEventListener("open-category-drawer", handler);
    return () => window.removeEventListener("open-category-drawer", handler);
  }, []);
  useEffect(() => {
    setMegaOpen(false);
  }, [location.pathname, location.search]);
  return /* @__PURE__ */ jsxs("header", { className: "sticky top-0 z-40 w-full shadow-md", children: [
    /* @__PURE__ */ jsx("div", { className: "bg-[#0b1117] text-[11px] text-slate-300 border-b border-white/10", children: /* @__PURE__ */ jsxs("div", { className: "wrap flex h-8 items-center justify-between gap-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-4 truncate", children: [
        /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1.5 font-semibold text-white", children: [
          /* @__PURE__ */ jsx(ShieldCheck, { className: "h-3.5 w-3.5 text-cyan shrink-0" }),
          "Verified Tech & Transparent KSh Pricing"
        ] }),
        /* @__PURE__ */ jsxs("span", { className: "hidden md:inline-flex items-center gap-1.5 text-slate-400", children: [
          /* @__PURE__ */ jsx(Truck, { className: "h-3.5 w-3.5 text-primary shrink-0" }),
          "Delivery across Kenya"
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "flex items-center gap-3 shrink-0", children: /* @__PURE__ */ jsx(Link, { to: "/order-tracking", className: "font-semibold hover:text-white transition-colors", children: "Track Order" }) })
    ] }) }),
    /* @__PURE__ */ jsxs("div", { className: "bg-ink text-white py-2.5", children: [
      /* @__PURE__ */ jsxs("div", { className: "wrap flex items-center gap-2.5 sm:gap-5", children: [
        /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            className: "flex items-center justify-center p-2 text-white lg:hidden rounded-lg hover:bg-white/10",
            onClick: () => setDrawerOpen(true),
            "aria-label": "Open mobile menu",
            children: /* @__PURE__ */ jsx(Menu, { className: "h-5 w-5" })
          }
        ),
        /* @__PURE__ */ jsx("div", { className: "shrink-0", children: /* @__PURE__ */ jsx(Logo, { light: true }) }),
        /* @__PURE__ */ jsxs("div", { className: "hidden xl:flex items-center gap-1.5 text-left px-2 py-1 rounded-lg border border-transparent hover:border-white/15 transition-colors", children: [
          /* @__PURE__ */ jsx(MapPin, { className: "h-4 w-4 text-cyan shrink-0" }),
          /* @__PURE__ */ jsxs("div", { className: "leading-tight", children: [
            /* @__PURE__ */ jsx("span", { className: "block text-[10px] text-slate-400 font-medium", children: "Deliver to" }),
            /* @__PURE__ */ jsx("span", { className: "block text-xs font-bold text-white", children: "Kenya (Nairobi)" })
          ] })
        ] }),
        /* @__PURE__ */ jsx("div", { className: "hidden md:flex flex-1 max-w-2xl min-w-0", children: /* @__PURE__ */ jsx(SearchBox, {}) }),
        /* @__PURE__ */ jsxs("div", { className: "ml-auto flex items-center gap-1 sm:gap-2.5 shrink-0", children: [
          isAuthenticated ? /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1", children: [
            /* @__PURE__ */ jsxs(
              Link,
              {
                to: homeForRole(user?.role),
                className: "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors",
                children: [
                  /* @__PURE__ */ jsx(User, { className: "h-4 w-4 text-cyan shrink-0" }),
                  /* @__PURE__ */ jsxs("div", { className: "hidden sm:block leading-tight", children: [
                    /* @__PURE__ */ jsxs("span", { className: "block text-[10px] text-slate-400", children: [
                      "Hello, ",
                      user?.full_name?.split(" ")[0] || "User"
                    ] }),
                    /* @__PURE__ */ jsx("span", { className: "block text-xs font-bold text-white", children: "My Account" })
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => logout().then(() => navigate("/")),
                className: "p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10",
                "aria-label": "Log out",
                title: "Log out",
                children: /* @__PURE__ */ jsx(LogOut, { className: "h-4 w-4" })
              }
            )
          ] }) : /* @__PURE__ */ jsxs(
            Link,
            {
              to: "/login",
              className: "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors",
              children: [
                /* @__PURE__ */ jsx(User, { className: "h-4 w-4 text-slate-300 shrink-0" }),
                /* @__PURE__ */ jsxs("div", { className: "hidden sm:block leading-tight", children: [
                  /* @__PURE__ */ jsx("span", { className: "block text-[10px] text-slate-400", children: "Sign In" }),
                  /* @__PURE__ */ jsx("span", { className: "block text-xs font-bold text-white", children: "Account" })
                ] })
              ]
            }
          ),
          /* @__PURE__ */ jsxs("div", { className: "group relative hidden sm:block", children: [
            /* @__PURE__ */ jsxs(
              Link,
              {
                to: "/help",
                className: "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors",
                "aria-haspopup": "true",
                children: [
                  /* @__PURE__ */ jsx(HelpCircle, { className: "h-4 w-4 text-cyan shrink-0" }),
                  /* @__PURE__ */ jsxs("div", { className: "leading-tight", children: [
                    /* @__PURE__ */ jsx("span", { className: "block text-[10px] text-slate-400", children: "Support" }),
                    /* @__PURE__ */ jsx("span", { className: "block text-xs font-bold text-white", children: "Help" })
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxs("div", { className: "invisible absolute right-0 z-50 mt-1 w-60 translate-y-1 rounded-xl border border-line bg-white p-2 text-ink opacity-0 shadow-xl transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100", children: [
              /* @__PURE__ */ jsx("p", { className: "px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted", children: "Help & Support" }),
              /* @__PURE__ */ jsx(Link, { to: "/help", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Help Centre" }),
              /* @__PURE__ */ jsx(Link, { to: "/how-to-order", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "How to Order" }),
              /* @__PURE__ */ jsx(Link, { to: "/policies/delivery", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Delivery Information" }),
              /* @__PURE__ */ jsx(Link, { to: "/policies/returns", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Returns & Refunds" }),
              /* @__PURE__ */ jsx(Link, { to: "/policies/warranty", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Warranty" }),
              /* @__PURE__ */ jsx(Link, { to: "/policies/payment", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Payment Information" }),
              /* @__PURE__ */ jsx(Link, { to: "/faq", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "FAQs" }),
              /* @__PURE__ */ jsx(Link, { to: "/contact", className: "block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary", children: "Contact Us" })
            ] })
          ] }),
          /* @__PURE__ */ jsxs(
            Link,
            {
              to: "/wishlist",
              className: "relative hidden sm:flex items-center justify-center p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors",
              "aria-label": "Wishlist",
              title: "Saved items",
              children: [
                /* @__PURE__ */ jsx(Heart, { className: "h-5 w-5" }),
                saved > 0 && /* @__PURE__ */ jsx("span", { className: "absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] font-bold text-white", children: saved })
              ]
            }
          ),
          /* @__PURE__ */ jsxs(
            Link,
            {
              to: "/cart",
              className: "flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover shadow-sm transition-all",
              "aria-label": `Shopping cart with ${count} items`,
              children: [
                /* @__PURE__ */ jsxs("div", { className: "relative", children: [
                  /* @__PURE__ */ jsx(ShoppingCart, { className: "h-5 w-5" }),
                  count > 0 && /* @__PURE__ */ jsx("span", { className: "absolute -top-2 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-amber text-[10px] font-extrabold text-ink px-1", children: count })
                ] }),
                /* @__PURE__ */ jsxs("div", { className: "hidden md:block leading-tight", children: [
                  /* @__PURE__ */ jsx("span", { className: "block text-[10px] text-blue-100 font-semibold uppercase", children: "Cart" }),
                  /* @__PURE__ */ jsx("span", { className: "block text-xs font-extrabold text-white whitespace-nowrap", children: count > 0 ? formatKES(subtotal) : "KSh 0" })
                ] })
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "wrap pt-2.5 md:hidden", children: /* @__PURE__ */ jsx(SearchBox, { onNavigate: () => setDrawerOpen(false) }) })
    ] }),
    /* @__PURE__ */ jsx("nav", { className: "bg-[#1E3A5F] text-white border-t border-white/10", "aria-label": "Main navigation", children: /* @__PURE__ */ jsxs("div", { ref: navRef, className: "wrap flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5 text-xs font-semibold relative", children: [
      /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: () => {
            if (typeof window !== "undefined" && window.innerWidth < 1024) {
              setDrawerOpen(true);
            } else {
              setMegaOpen(!megaOpen);
            }
          },
          className: `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-extrabold transition-colors ${megaOpen ? "bg-primary text-white" : "bg-white/10 text-white hover:bg-white/20"} min-h-[44px] md:min-h-auto`,
          "aria-expanded": megaOpen,
          "aria-haspopup": "true",
          children: [
            /* @__PURE__ */ jsx(Menu, { className: "h-5 w-5" }),
            /* @__PURE__ */ jsx("span", { className: "text-xs md:text-sm", children: "All Categories" }),
            /* @__PURE__ */ jsx(ChevronDown, { className: `h-3.5 w-3.5 transition-transform ${megaOpen ? "rotate-180" : ""}` })
          ]
        }
      ),
      /* @__PURE__ */ jsx("div", { className: "mx-1 h-4 w-px shrink-0 bg-white/15", "aria-hidden": "true" }),
      /* @__PURE__ */ jsx("div", { ref: navRef, className: "flex items-center gap-1 shrink-0", children: visibleMenuLinks.map((link) => {
        const Icon = ICON_MAP[link.icon] || Zap;
        return /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsxs(
            Link,
            {
              id: `nav-${link.label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
              to: link.link,
              className: "nav-link-item shrink-0 rounded-lg px-2.5 py-2.5 md:py-1 items-center gap-1 flex whitespace-nowrap transition-colors text-slate-200 hover:bg-white/10 hover:text-white border-b-2 border-transparent hover:border-white/40 min-h-[44px] md:min-h-auto",
              children: [
                /* @__PURE__ */ jsx(Icon, { className: "h-4 w-4 md:h-3.5 md:w-3.5" }),
                " ",
                link.label
              ]
            },
            link.link
          ),
          /* @__PURE__ */ jsx("div", { className: "mx-1 h-4 w-px shrink-0 bg-white/15", "aria-hidden": "true" })
        ] });
      }) }),
      moreItems.length > 0 && /* @__PURE__ */ jsxs("div", { className: "relative group", children: [
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: () => setMoreOpen(!moreOpen),
            className: "flex items-center gap-1 rounded-lg px-2.5 py-2.5 md:py-1 items-center gap-1 flex whitespace-nowrap transition-colors text-slate-200 hover:bg-white/10 hover:text-white border-b-2 border-transparent hover:border-white/40 min-h-[44px] md:min-h-auto",
            children: [
              /* @__PURE__ */ jsx(MoreHorizontal, { className: "h-4 w-4 md:h-3.5 md:w-3.5" }),
              " More",
              /* @__PURE__ */ jsx(MoreChevronRight, { className: `h-3 w-3 transition-transform ${moreOpen ? "rotate-90" : ""}` })
            ]
          }
        ),
        moreOpen && /* @__PURE__ */ jsx("div", { className: "absolute left-0 top-full z-50 mt-1 w-48 rounded-xl border border-line bg-white p-2 text-ink shadow-xl", children: moreItems.map((id) => {
          const item = [
            { id: "nav-flash-sale", label: "Flash Sale", to: "/shop?offers=1", icon: /* @__PURE__ */ jsx(Zap, { className: "h-3 w-3" }) },
            { id: "nav-latest-arrivals", label: "Latest Arrivals", to: "/shop?sort=newest", icon: /* @__PURE__ */ jsx(Truck, { className: "h-3 w-3" }) },
            { id: "nav-business-bulk", label: "Business & Bulk", to: "/business-sales", icon: /* @__PURE__ */ jsx(Building2, { className: "h-3 w-3" }) },
            { id: "nav-placing-orders", label: "Placing Orders", to: "/bulk-orders", icon: /* @__PURE__ */ jsx(Package, { className: "h-3 w-3" }) },
            { id: "nav-contact-us", label: "Contact Us", to: "/contact", icon: /* @__PURE__ */ jsx(Phone, { className: "h-3 w-3" }) }
          ].find((x) => x.id === id);
          if (!item) return null;
          return /* @__PURE__ */ jsxs(
            Link,
            {
              to: item.to,
              onClick: () => setMoreOpen(false),
              className: "flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap hover:bg-blue-50 hover:text-primary",
              children: [
                item.icon,
                item.label
              ]
            },
            item.id
          );
        }) })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "absolute right-0 top-0 bottom-0 w-20 pointer-events-none bg-gradient-to-r from-[#1E3A5F] to-transparent md:hidden" }),
      /* @__PURE__ */ jsx("div", { className: "ml-auto shrink-0", children: /* @__PURE__ */ jsxs(
        Link,
        {
          to: "/shop?offers=1",
          className: "inline-flex shrink-0 items-center gap-1 rounded-full bg-amber/20 px-3 py-2.5 md:py-1 text-[11px] font-extrabold text-amber-300 hover:bg-amber/30 whitespace-nowrap border-b-2 border-amber/40 min-h-[44px] md:min-h-auto",
          children: [
            /* @__PURE__ */ jsx(Zap, { className: "h-4 w-4 md:h-3.5 md:w-3.5" }),
            " Tech Deals"
          ]
        }
      ) })
    ] }) }),
    /* @__PURE__ */ jsx("div", { className: "hidden md:block", children: /* @__PURE__ */ jsx(MegaMenu, { isOpen: megaOpen, onClose: () => setMegaOpen(false) }) }),
    /* @__PURE__ */ jsx(CategoryDrawer, { isOpen: drawerOpen, onClose: () => setDrawerOpen(false) })
  ] });
}
export {
  Header as default
};
//# sourceMappingURL=header.js.map
