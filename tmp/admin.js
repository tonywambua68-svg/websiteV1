import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { LogoMark } from "@/components/Logo";
import Guard from "@/components/Guard";
import NotificationBell from "@/components/admin/NotificationBell";
import { registerServiceWorker, subscribeUserToPush } from "@/lib/push";
import AdminSearch from "@/components/admin/AdminSearch";
import {
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  FileText,
  RotateCcw,
  Package,
  UploadCloud,
  Layers,
  Boxes,
  Users,
  MessageSquare,
  Star,
  Headphones,
  Building2,
  Truck,
  Tags,
  Percent,
  Megaphone,
  LayoutTemplate,
  Mail,
  BarChart3,
  LineChart,
  DollarSign,
  Store,
  Wallet,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ChevronDown,
  Home,
  Bell,
  Activity,
  MapPin
} from "lucide-react";
const NAV_GROUPS = [
  { group: "Overview", items: [{ label: "Dashboard", to: "/admin", icon: LayoutDashboard }] },
  {
    group: "Sales",
    items: [
      { label: "Orders", to: "/admin/orders", icon: ShoppingCart },
      { label: "Cancellations", to: "/admin/cancellations", icon: X },
      { label: "Payments", to: "/admin/orders", icon: CreditCard },
      { label: "Invoices", to: "/admin/invoices", icon: FileText },
      { label: "Returns & Refunds", to: "/admin/returns", icon: RotateCcw }
    ]
  },
  {
    group: "Catalogue",
    items: [
      { label: "Products", to: "/admin/products", icon: Package },
      { label: "Collections", to: "/admin/collections", icon: Layers },
      { label: "Product Import", to: "/admin/product-import", icon: UploadCloud },
      { label: "Categories", to: "/admin/categories", icon: Layers },
      { label: "Inventory", to: "/admin/inventory", icon: Boxes }
    ]
  },
  {
    group: "Customers",
    items: [
      { label: "Customers", to: "/admin/customers", icon: Users },
      { label: "Enquiries", to: "/admin/business-enquiries", icon: MessageSquare },
      { label: "Reviews", to: "/admin/reviews", icon: Star },
      { label: "Customer Support", to: "/admin/support", icon: Headphones }
    ]
  },
  {
    group: "Business Operations",
    items: [
      { label: "Suppliers", to: "/admin/suppliers", icon: Building2 },
      { label: "Procurement", to: "/admin/suppliers", icon: Truck },
      { label: "Product Costs", to: "/admin/finance", icon: DollarSign, ownerOnly: true },
      { label: "Pricing", to: "/admin/pricing-rules", icon: Tags }
    ]
  },
  {
    group: "Growth",
    items: [
      { label: "Marketing", to: "/admin/marketing", icon: Megaphone },
      { label: "Coupons", to: "/admin/marketing", icon: Percent },
      { label: "Banners", to: "/admin/banners", icon: LayoutTemplate },
      { label: "Newsletter", to: "/admin/newsletter", icon: Mail },
      { label: "Abandoned Carts", to: "/admin/abandoned-carts", icon: ShoppingCart }
    ]
  },
  {
    group: "Analytics",
    items: [
      { label: "Sales Analytics", to: "/admin/sales-insights", icon: BarChart3 },
      { label: "Product Performance", to: "/admin/product-reports", icon: LineChart },
      { label: "Customer Analytics", to: "/admin/customers", icon: Users },
      { label: "Customer Insights", to: "/admin/customer-insights", icon: Activity },
      { label: "Financial Reports", to: "/admin/finance", icon: DollarSign, ownerOnly: true }
    ]
  },
  {
    group: "Settings",
    items: [
      { label: "Store Settings", to: "/admin/settings", icon: Store, ownerOnly: true },
      { label: "Payment Settings", to: "/admin/payment-settings", icon: Wallet },
      { label: "Delivery Settings", to: "/admin/delivery-zones", icon: Truck },
      { label: "Delivery Management", to: "/admin/delivery-management", icon: MapPin },
      { label: "Email Settings", to: "/admin/email-log", icon: Mail }
    ]
  }
];
function AdminLayout({ title, subtitle, actions, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, checkAuth } = useAuthStore();
  const isOwner = user?.role === "owner";
  const [collapsed, setCollapsed] = useState({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);
  useEffect(() => {
    void registerServiceWorker();
    if (user?.id && "Notification" in window && Notification.permission === "granted") {
      void subscribeUserToPush(user.id);
    }
  }, [user?.id]);
  const initials = (user?.full_name || "Admin").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const isActive = (to) => to === "/admin" ? location.pathname === "/admin" : location.pathname === to || location.pathname.startsWith(to + "/");
  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.ownerOnly || isOwner)
  })).filter((g) => g.items.length > 0);
  const sidebar = /* @__PURE__ */ jsxs("div", { className: "flex h-full flex-col bg-[#101D38]", children: [
    /* @__PURE__ */ jsxs("div", { className: "flex h-16 items-center gap-2 border-b border-white/10 px-4", children: [
      /* @__PURE__ */ jsx(LogoMark, { className: "h-8 w-8" }),
      /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx("p", { className: "whitespace-nowrap text-[11px] font-extrabold uppercase tracking-wider text-white", children: "OREMITECH" }),
        /* @__PURE__ */ jsx("p", { className: "whitespace-nowrap text-[8px] font-bold uppercase tracking-[0.14em] text-[#CBD5E1]", children: "Admin" })
      ] }),
      /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setMobileOpen(false), className: "ml-auto rounded p-1 text-slate-400 hover:text-white lg:hidden", "aria-label": "Close menu", children: /* @__PURE__ */ jsx(X, { className: "h-5 w-5" }) })
    ] }),
    /* @__PURE__ */ jsx("nav", { className: "flex-1 space-y-3 overflow-y-auto px-2.5 py-3", children: groups.map((group) => /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: () => setCollapsed((p) => ({ ...p, [group.group]: !p[group.group] })),
          className: "flex w-full items-center justify-between px-2.5 pb-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-500 hover:text-slate-300",
          "aria-expanded": !collapsed[group.group],
          children: [
            group.group,
            /* @__PURE__ */ jsx(ChevronDown, { className: `h-3 w-3 transition-transform ${collapsed[group.group] ? "-rotate-90" : ""}` })
          ]
        }
      ),
      !collapsed[group.group] && /* @__PURE__ */ jsx("div", { className: "space-y-0.5", children: group.items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to);
        return /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: () => {
              navigate(item.to);
              setMobileOpen(false);
            },
            className: `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold transition ${active ? "bg-[#1674E8] text-white shadow-sm" : "text-slate-400 hover:bg-white/5 hover:text-white"}`,
            children: [
              /* @__PURE__ */ jsx(Icon, { className: `h-4 w-4 shrink-0 ${active ? "text-white" : "text-slate-400"}` }),
              /* @__PURE__ */ jsx("span", { className: "truncate", children: item.label })
            ]
          },
          item.label
        );
      }) })
    ] }, group.group)) }),
    /* @__PURE__ */ jsx("div", { className: "border-t border-white/10 p-3", children: /* @__PURE__ */ jsxs(Link, { to: "/", target: "_blank", className: "flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-slate-200 hover:border-[#1674E8] hover:text-white transition", children: [
      /* @__PURE__ */ jsx(ExternalLink, { className: "h-3.5 w-3.5" }),
      " View Storefront"
    ] }) })
  ] });
  return /* @__PURE__ */ jsxs(Guard, { roles: ["owner", "manager"], children: [
    /* @__PURE__ */ jsxs("div", { className: "min-h-screen w-full bg-[#F5F7FB] text-[#101828]", children: [
      /* @__PURE__ */ jsx("aside", { className: "fixed inset-y-0 left-0 z-40 hidden w-64 lg:block", children: sidebar }),
      mobileOpen && /* @__PURE__ */ jsxs("div", { className: "fixed inset-0 z-50 lg:hidden", children: [
        /* @__PURE__ */ jsx("div", { className: "absolute inset-0 bg-black/50", onClick: () => setMobileOpen(false) }),
        /* @__PURE__ */ jsx("div", { className: "absolute left-0 top-0 h-full w-72 max-w-[85%] shadow-2xl", children: sidebar })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex min-h-screen flex-col lg:ml-64", children: [
        /* @__PURE__ */ jsxs("header", { className: "sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white px-3 sm:px-5", children: [
          /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setMobileOpen(true), className: "rounded-lg p-2 text-slate-500 hover:bg-mist lg:hidden", "aria-label": "Open menu", children: /* @__PURE__ */ jsx(Menu, { className: "h-5 w-5" }) }),
          /* @__PURE__ */ jsx("div", { className: "hidden min-w-0 flex-1 sm:block", children: /* @__PURE__ */ jsx(AdminSearch, {}) }),
          /* @__PURE__ */ jsx("div", { className: "flex-1 sm:hidden" }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 sm:gap-3", children: [
            /* @__PURE__ */ jsx(NotificationBell, {}),
            /* @__PURE__ */ jsxs("span", { className: "hidden items-center gap-1.5 rounded-full bg-[#16A34A]/10 px-2 py-1 text-[10px] font-extrabold text-[#16A34A] sm:flex", children: [
              /* @__PURE__ */ jsx("span", { className: "h-2 w-2 rounded-full bg-[#16A34A]" }),
              " Online"
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "relative", children: [
              /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => setProfileOpen((p) => !p), className: "flex items-center gap-2 rounded-lg p-1 hover:bg-mist", children: [
                /* @__PURE__ */ jsx("span", { className: "grid h-8 w-8 place-items-center rounded-full bg-[#1674E8] text-[11px] font-extrabold text-white", children: initials }),
                /* @__PURE__ */ jsxs("span", { className: "hidden text-left sm:block min-w-0", children: [
                  /* @__PURE__ */ jsx("span", { className: "block truncate text-[11px] font-bold leading-tight text-ink", children: user?.full_name || "Admin" }),
                  /* @__PURE__ */ jsx("span", { className: "block truncate text-[9px] font-bold uppercase leading-tight text-muted", children: user?.role })
                ] }),
                /* @__PURE__ */ jsx(ChevronDown, { className: "hidden h-3.5 w-3.5 text-slate-400 sm:block" })
              ] }),
              profileOpen && /* @__PURE__ */ jsxs(Fragment, { children: [
                /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-40", onClick: () => setProfileOpen(false) }),
                /* @__PURE__ */ jsxs("div", { className: "absolute right-0 top-full z-50 mt-1 w-48 rounded-lg border border-line bg-white py-1 shadow-xl", children: [
                  /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => {
                    navigate("/account");
                    setProfileOpen(false);
                  }, className: "flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-ink hover:bg-mist", children: [
                    /* @__PURE__ */ jsx(Users, { className: "h-3.5 w-3.5" }),
                    " My Account"
                  ] }),
                  /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => logout().then(() => navigate("/login")), className: "flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-mist", children: [
                    /* @__PURE__ */ jsx(LogOut, { className: "h-3.5 w-3.5" }),
                    " Log out"
                  ] })
                ] })
              ] })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("main", { className: "w-full min-w-0 flex-1 px-3 pb-24 sm:px-5 lg:px-6 lg:pb-6", children: [
          /* @__PURE__ */ jsxs("div", { className: "mb-3 flex items-end justify-between gap-3", children: [
            /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
              /* @__PURE__ */ jsx("h1", { className: "truncate font-display text-lg font-bold text-[#101828] sm:text-xl", children: title }),
              subtitle && /* @__PURE__ */ jsx("p", { className: "truncate text-[11px] text-muted sm:text-xs", children: subtitle })
            ] }),
            actions && /* @__PURE__ */ jsx("div", { className: "hidden min-w-0 shrink items-center gap-2 sm:flex", children: actions })
          ] }),
          actions && /* @__PURE__ */ jsx("div", { className: "mb-3 flex flex-wrap items-center gap-2 sm:hidden", children: actions }),
          children
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsx("nav", { className: "fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-line bg-white lg:hidden", "aria-label": "Mobile navigation", children: [
      { label: "Home", to: "/admin", icon: Home },
      { label: "Orders", to: "/admin/orders", icon: ShoppingCart },
      { label: "Alerts", to: "/admin/activity-centre", icon: Bell },
      { label: "More", to: "#more", icon: Menu }
    ].map((item) => {
      const Icon = item.icon;
      const active = item.to !== "#more" && isActive(item.to);
      return item.to === "#more" ? /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => setMobileOpen(true), className: "flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold text-slate-500", children: [
        /* @__PURE__ */ jsx(Icon, { className: "h-5 w-5" }),
        " ",
        item.label
      ] }, item.label) : /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => navigate(item.to), className: `flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold ${active ? "text-[#1674E8]" : "text-slate-500"}`, children: [
        /* @__PURE__ */ jsx(Icon, { className: "h-5 w-5" }),
        " ",
        item.label
      ] }, item.label);
    }) })
  ] });
}
export {
  AdminLayout as default
};
//# sourceMappingURL=admin.js.map
