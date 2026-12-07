import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Users, ShoppingBag, MessageSquare, Mail, Phone, Calendar } from "lucide-react";
import AdminLayout from "@/pages/admin/AdminLayout";
import { getSupabase } from "@/lib/supabase";
import { formatKES } from "@/lib/commerce";
const norm = (v) => (v || "").trim().toLowerCase();
const digits = (v) => (v || "").replace(/\D/g, "");
function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState(null);
  const navigate = useNavigate();
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    Promise.all([
      supabase.from("customers").select("id, full_name, email, phone, created_at").order("created_at", { ascending: false }).limit(500),
      supabase.from("orders").select("id, order_number, customer_id, guest_email, guest_phone, status, total, created_at").order("created_at", { ascending: false }).limit(1e3),
      supabase.from("customer_inquiries").select("id, name, email, phone, message, status, created_at").order("created_at", { ascending: false }).limit(500)
    ]).then(([c, o, i]) => {
      setCustomers(c.data || []);
      setOrders(o.data || []);
      setInquiries(i.data || []);
      setLoading(false);
    });
  }, []);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ordersById = /* @__PURE__ */ new Map();
    const ordersByEmail = /* @__PURE__ */ new Map();
    const ordersByPhone = /* @__PURE__ */ new Map();
    for (const o of orders) {
      if (o.customer_id) {
        const arr = ordersById.get(o.customer_id) || [];
        arr.push(o);
        ordersById.set(o.customer_id, arr);
      }
      if (o.guest_email) {
        const key = norm(o.guest_email);
        const arr = ordersByEmail.get(key) || [];
        arr.push(o);
        ordersByEmail.set(key, arr);
      }
      if (o.guest_phone) {
        const key = digits(o.guest_phone);
        const arr = ordersByPhone.get(key) || [];
        arr.push(o);
        ordersByPhone.set(key, arr);
      }
    }
    const inqByEmail = /* @__PURE__ */ new Map();
    const inqByPhone = /* @__PURE__ */ new Map();
    for (const i of inquiries) {
      if (i.email) {
        const key = norm(i.email);
        const arr = inqByEmail.get(key) || [];
        arr.push(i);
        inqByEmail.set(key, arr);
      }
      if (i.phone) {
        const key = digits(i.phone);
        const arr = inqByPhone.get(key) || [];
        arr.push(i);
        inqByPhone.set(key, arr);
      }
    }
    const seen = /* @__PURE__ */ new Set();
    return customers.map((cust) => {
      const orderSet = /* @__PURE__ */ new Set();
      for (const o of ordersById.get(cust.id) || []) orderSet.add(o);
      if (cust.email) for (const o of ordersByEmail.get(norm(cust.email)) || []) orderSet.add(o);
      if (cust.phone) for (const o of ordersByPhone.get(digits(cust.phone)) || []) orderSet.add(o);
      const custOrders = Array.from(orderSet);
      const inqSet = /* @__PURE__ */ new Set();
      if (cust.email) for (const i of inqByEmail.get(norm(cust.email)) || []) inqSet.add(i);
      if (cust.phone) for (const i of inqByPhone.get(digits(cust.phone)) || []) inqSet.add(i);
      const custInq = Array.from(inqSet);
      const totalSpent = custOrders.reduce((s, o) => s + Number(o.total || 0), 0);
      return { cust, orders: custOrders, inquiries: custInq, totalSpent };
    }).filter((r) => {
      if (seen.has(r.cust.id)) return false;
      seen.add(r.cust.id);
      return !q || norm(r.cust.full_name).includes(q) || norm(r.cust.email || "").includes(q) || norm(r.cust.phone || "").includes(q);
    });
  }, [customers, orders, inquiries, search]);
  const active = rows.find((r) => r.cust.id === activeId) || null;
  return /* @__PURE__ */ jsxs(AdminLayout, { title: "Customers", subtitle: "Registered customers, order history, enquiries and support activity", children: [
    /* @__PURE__ */ jsxs("div", { className: "mb-4 flex flex-wrap items-center gap-3", children: [
      /* @__PURE__ */ jsxs("div", { className: "relative", children: [
        /* @__PURE__ */ jsx(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" }),
        /* @__PURE__ */ jsx(
          "input",
          {
            value: search,
            onChange: (e) => setSearch(e.target.value),
            placeholder: "Search name, email or phone",
            className: "w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary sm:w-80"
          }
        )
      ] }),
      /* @__PURE__ */ jsxs("span", { className: "text-xs font-bold text-muted", children: [
        rows.length,
        " customer(s)"
      ] })
    ] }),
    loading ? /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: "Loading customers\u2026" }) : rows.length === 0 ? /* @__PURE__ */ jsx("p", { className: "rounded-lg border border-line bg-card p-6 text-sm text-muted", children: "No customers found." }) : /* @__PURE__ */ jsxs("div", { className: "grid gap-4 lg:grid-cols-[1fr_380px]", children: [
      /* @__PURE__ */ jsx("div", { className: "overflow-x-auto rounded-xl border border-line bg-card", children: /* @__PURE__ */ jsxs("table", { className: "w-full text-left text-xs", children: [
        /* @__PURE__ */ jsx("thead", { className: "bg-mist text-[10px] uppercase tracking-wide text-muted", children: /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("th", { className: "px-4 py-2.5", children: "Customer" }),
          /* @__PURE__ */ jsx("th", { className: "px-3 py-2.5", children: "Contact" }),
          /* @__PURE__ */ jsx("th", { className: "px-3 py-2.5 text-center", children: "Orders" }),
          /* @__PURE__ */ jsx("th", { className: "px-3 py-2.5 text-center", children: "Enquiries" }),
          /* @__PURE__ */ jsx("th", { className: "px-3 py-2.5 text-right", children: "Total spent" }),
          /* @__PURE__ */ jsx("th", { className: "px-3 py-2.5", children: "Registered" })
        ] }) }),
        /* @__PURE__ */ jsx("tbody", { children: rows.map((r) => /* @__PURE__ */ jsxs(
          "tr",
          {
            onClick: () => navigate(`/admin/customers/${r.cust.id}`),
            className: `cursor-pointer border-t border-line hover:bg-blue-50/50 ${activeId === r.cust.id ? "bg-blue-50/60" : ""}`,
            children: [
              /* @__PURE__ */ jsx("td", { className: "px-4 py-2.5 font-bold text-ink", children: r.cust.full_name }),
              /* @__PURE__ */ jsxs("td", { className: "px-3 py-2.5 text-muted", children: [
                /* @__PURE__ */ jsx("span", { className: "block", children: r.cust.email || "\u2014" }),
                /* @__PURE__ */ jsx("span", { className: "block text-[10px]", children: r.cust.phone || "" })
              ] }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-2.5 text-center font-bold", children: r.orders.length }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-2.5 text-center font-bold", children: r.inquiries.length }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-2.5 text-right font-extrabold text-ink", children: formatKES(r.totalSpent) }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-2.5 text-muted", children: new Date(r.cust.created_at).toLocaleDateString("en-KE") })
            ]
          },
          r.cust.id
        )) })
      ] }) }),
      /* @__PURE__ */ jsx("aside", { className: "rounded-xl border border-line bg-card p-4", children: !active ? /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: "Select a customer to view order history, enquiries and support activity." }) : /* @__PURE__ */ jsxs("div", { className: "space-y-4", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("h2", { className: "font-display text-lg font-bold text-ink", children: active.cust.full_name }),
          /* @__PURE__ */ jsxs("div", { className: "mt-1 space-y-0.5 text-xs text-muted", children: [
            /* @__PURE__ */ jsxs("p", { className: "flex items-center gap-1.5", children: [
              /* @__PURE__ */ jsx(Mail, { className: "h-3.5 w-3.5" }),
              active.cust.email || "No email"
            ] }),
            /* @__PURE__ */ jsxs("p", { className: "flex items-center gap-1.5", children: [
              /* @__PURE__ */ jsx(Phone, { className: "h-3.5 w-3.5" }),
              active.cust.phone || "No phone"
            ] }),
            /* @__PURE__ */ jsxs("p", { className: "flex items-center gap-1.5", children: [
              /* @__PURE__ */ jsx(Calendar, { className: "h-3.5 w-3.5" }),
              "Registered ",
              new Date(active.cust.created_at).toLocaleDateString("en-KE")
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("h3", { className: "flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-muted", children: [
            /* @__PURE__ */ jsx(ShoppingBag, { className: "h-3.5 w-3.5" }),
            "Order history (",
            active.orders.length,
            ")"
          ] }),
          active.orders.length === 0 ? /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-muted", children: "No orders." }) : /* @__PURE__ */ jsx("ul", { className: "mt-1 space-y-1", children: active.orders.map((o) => /* @__PURE__ */ jsxs("li", { className: "rounded border border-line px-2.5 py-1.5 text-xs", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex justify-between font-bold text-ink", children: [
              /* @__PURE__ */ jsx("span", { children: o.order_number }),
              /* @__PURE__ */ jsx("span", { children: formatKES(o.total) })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "text-[10px] text-muted", children: [
              o.status,
              " \xB7 ",
              new Date(o.created_at).toLocaleDateString("en-KE")
            ] })
          ] }, o.id)) })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("h3", { className: "flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-muted", children: [
            /* @__PURE__ */ jsx(MessageSquare, { className: "h-3.5 w-3.5" }),
            "Enquiries & support (",
            active.inquiries.length,
            ")"
          ] }),
          active.inquiries.length === 0 ? /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-muted", children: "No enquiries." }) : /* @__PURE__ */ jsx("ul", { className: "mt-1 space-y-1", children: active.inquiries.map((i) => /* @__PURE__ */ jsxs("li", { className: "rounded border border-line px-2.5 py-1.5 text-xs", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex justify-between font-bold text-ink", children: [
              /* @__PURE__ */ jsx("span", { className: "truncate", children: i.message.slice(0, 60) }),
              /* @__PURE__ */ jsx("span", { className: "ml-2 shrink-0 rounded bg-mist px-1.5 text-[10px] uppercase text-muted", children: i.status })
            ] }),
            /* @__PURE__ */ jsx("div", { className: "text-[10px] text-muted", children: new Date(i.created_at).toLocaleDateString("en-KE") })
          ] }, i.id)) })
        ] }),
        /* @__PURE__ */ jsx(Link, { to: "/admin/support", className: "btn btn-outline !h-9 w-full text-xs font-bold", children: "Open Customer Support" })
      ] }) })
    ] }),
    /* @__PURE__ */ jsxs("p", { className: "mt-4 flex items-center gap-1.5 text-[11px] text-muted", children: [
      /* @__PURE__ */ jsx(Users, { className: "h-3.5 w-3.5" }),
      "Only authorised administrators can view this private customer data."
    ] })
  ] });
}
export {
  AdminCustomers as default
};
//# sourceMappingURL=cust.js.map
