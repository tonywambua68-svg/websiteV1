import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import { getSupabase } from "@/lib/supabase";
import { triggerEmailOutbox } from "@/lib/emailTrigger";
import { formatKES, formatNairobi } from "@/lib/commerce";
import { orderStatusLabel, ORDER_STATUS_TONE } from "@/lib/orderStatus";
import {
  ShoppingCart,
  CheckCircle2,
  Clock,
  Truck,
  CreditCard,
  AlertCircle,
  Eye,
  X,
  ShieldCheck,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  Mail,
  Download,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { requestInvoice, openInvoiceDownload } from "@/lib/invoice";
function StatusBadge({ status }) {
  const tone = ORDER_STATUS_TONE[status] || "bg-mist text-ink";
  return /* @__PURE__ */ jsx("span", { className: `inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`, children: orderStatusLabel(status) });
}
function SummaryCard({ title, value, icon: Icon, color }) {
  return /* @__PURE__ */ jsx("div", { className: "rounded-xl border border-line bg-card p-4 shadow-sm", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between", children: [
    /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("p", { className: "text-[11px] font-bold uppercase tracking-wider text-muted", children: title }),
      /* @__PURE__ */ jsx("p", { className: "mt-1 font-display text-2xl font-black text-ink", children: value })
    ] }),
    /* @__PURE__ */ jsx("div", { className: `grid h-12 w-12 place-items-center rounded-lg ${color}`, children: /* @__PURE__ */ jsx(Icon, { className: "h-6 w-6 text-white" }) })
  ] }) });
}
const STATUS_OPTIONS = [
  "all",
  "pending",
  "awaiting_supplier_confirmation",
  "confirmed",
  "awaiting_payment",
  "paid",
  "processing",
  "ready_for_delivery",
  "dispatched",
  "delivered",
  "cancelled",
  "refunded"
];
const STATUS_TRANSITIONS = {
  pending: { next: "confirmed", label: "Confirm Order", variant: "emerald" },
  awaiting_supplier_confirmation: { next: "confirmed", label: "Confirm Order", variant: "emerald" },
  confirmed: { next: "processing", label: "Mark Processing", variant: "emerald" },
  paid: { next: "processing", label: "Mark Processing", variant: "emerald" },
  processing: { next: "ready_for_delivery", label: "Ready for Delivery", variant: "emerald" },
  ready_for_delivery: { next: "dispatched", label: "Mark Dispatched", variant: "emerald" },
  dispatched: { next: "delivered", label: "Mark Delivered", variant: "emerald" }
};
function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentRefCode, setPaymentRefCode] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [message, setMessage] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: "created_at", direction: "desc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [openMenu, setOpenMenu] = useState(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openMenu]);
  const menuOrder = openMenu ? orders.find((o) => o.id === openMenu.id) ?? null : null;
  const stats = useMemo(() => {
    const counts = {
      total: orders.length,
      new: orders.filter((o) => ["pending", "awaiting_supplier_confirmation"].includes(o.status)).length,
      pendingPayment: orders.filter((o) => ["awaiting_payment", "pending"].includes(o.status) && o.payment_method === "mpesa_paybill").length,
      paid: orders.filter((o) => o.status === "paid").length,
      processing: orders.filter((o) => o.status === "processing").length,
      dispatched: orders.filter((o) => o.status === "dispatched").length,
      delivered: orders.filter((o) => o.status === "delivered").length,
      cancelled: orders.filter((o) => ["cancelled", "refunded"].includes(o.status)).length,
      refunded: orders.filter((o) => o.status === "refunded").length
    };
    return counts;
  }, [orders]);
  const loadOrders = async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setOrders([]);
      setMessage("Orders cannot be loaded because the store database is not configured.");
      setLoading(false);
      return [];
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.from("orders").select("*, payment_records(*)", { count: "exact" }).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      const freshOrders = data ?? [];
      setOrders(freshOrders);
      setLastUpdated(/* @__PURE__ */ new Date());
      setSelectedOrder((current) => current ? freshOrders.find((order) => order.id === current.id) ?? current : null);
      return freshOrders;
    } catch (error) {
      setMessage(`Could not load orders: ${error?.message || "check the database connection and your staff permissions."}`);
      return [];
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => {
      void loadOrders();
    }, 12e4);
    return () => window.clearInterval(timer);
  }, []);
  const handleAdvanceStatus = async (orderId, nextStatus) => {
    const supabase = getSupabase();
    if (!supabase) {
      setMessage("Orders cannot be updated because the store database is not configured.");
      return;
    }
    try {
      const { error } = await supabase.rpc("update_order_status", {
        p_order_id: orderId,
        p_status: nextStatus,
        p_note: `Order advanced to ${nextStatus.replace(/_/g, " ")} by staff`
      });
      if (error) {
        setMessage(`Error: ${error.message}`);
        return;
      }
      setMessage(`Order updated to ${nextStatus.replace(/_/g, " ")}.`);
      triggerEmailOutbox();
      const refreshed = await loadOrders();
      setSelectedOrder(refreshed.find((order) => order.id === orderId) ?? null);
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
  };
  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !paymentRefCode.trim()) return;
    const supabase = getSupabase();
    if (!supabase) {
      setMessage("Payments cannot be verified because the store database is not configured.");
      return;
    }
    try {
      const { error } = await supabase.rpc("record_payment", {
        p_order_id: selectedOrder.id,
        p_provider: "manual",
        p_status: "confirmed",
        p_reference: paymentRefCode.trim().toUpperCase(),
        p_amount: Number(paymentAmount)
      });
      if (error) {
        setMessage(`Error: ${error.message}`);
        return;
      }
      setMessage(`M-PESA transaction ${paymentRefCode.toUpperCase()} confirmed and linked to order!`);
      triggerEmailOutbox();
      setPaymentModalOpen(false);
      setPaymentRefCode("");
      setPaymentAmount("");
      await loadOrders();
      setSelectedOrder(null);
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
  };
  const handleSendInvoice = async (orderId) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error } = await supabase.rpc("queue_order_invoice", { p_order_id: orderId });
    if (error) {
      setMessage(`Could not queue invoice: ${error.message}`);
      return;
    }
    if (!data?.queued) {
      setMessage("This order has no customer email address on file.");
      return;
    }
    triggerEmailOutbox();
    setMessage(`Invoice queued for delivery to ${data.recipient}.`);
  };
  const handleDownloadInvoice = async (order) => {
    const phone = order.guest_phone || order.customer_phone;
    if (!phone) {
      setMessage("No phone number on this order.");
      return;
    }
    try {
      const res = await requestInvoice({ order_id: order.id, phone });
      openInvoiceDownload(res);
    } catch (err) {
      setMessage(err.message || "Invoice unavailable.");
    }
  };
  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc"
    }));
  };
  const getNextAction = (order) => {
    const transition = STATUS_TRANSITIONS[order.status];
    return transition ? { label: transition.label, nextStatus: transition.next, variant: transition.variant } : null;
  };
  const canAdvance = (order) => {
    return !!getNextAction(order);
  };
  const hasPendingPayment = (order) => {
    return order.payment_method === "mpesa_paybill" && !["paid", "delivered", "cancelled", "refunded"].includes(order.status) && !order.payment_records?.some((p) => p.status === "confirmed");
  };
  const renderActions = (ord) => {
    const nextAction = getNextAction(ord);
    const pendingPayment = hasPendingPayment(ord);
    const total = ord.total ?? ord.total_amount;
    return /* @__PURE__ */ jsx("td", { className: "px-4 py-3 text-right", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-end gap-2", children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: () => navigate(`/admin/orders/${ord.id}`),
          className: "inline-flex items-center justify-center rounded-lg p-1.5 text-muted hover:text-teal transition-colors",
          title: "View order details",
          children: /* @__PURE__ */ jsx(Eye, { className: "h-4 w-4" })
        }
      ),
      pendingPayment && /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: () => {
            setSelectedOrder(ord);
            setPaymentAmount(String(total));
            setPaymentModalOpen(true);
          },
          className: "inline-flex items-center gap-1 rounded border border-teal/40 bg-mint/50 px-2 py-1 text-[10px] font-bold text-tealdeep hover:bg-mint transition-colors",
          title: "Verify M-PESA payment",
          children: [
            /* @__PURE__ */ jsx(ShieldCheck, { className: "h-3 w-3" }),
            "Verify Payment"
          ]
        }
      ),
      canAdvance(ord) && /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: () => handleAdvanceStatus(ord.id, nextAction.nextStatus),
          className: `inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold transition-colors ${nextAction.variant === "emerald" ? "btn-emerald !h-8 text-white" : "btn-outline !h-8 text-ink"}`,
          title: nextAction.label,
          children: nextAction.label
        }
      ),
      /* @__PURE__ */ jsx("div", { className: "relative inline-block", children: /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: (e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const left = Math.max(8, Math.min(r.right - 190, window.innerWidth - 198));
            setOpenMenu(openMenu?.id === ord.id ? null : { id: ord.id, top: r.bottom + 4, left });
          },
          className: "inline-flex items-center justify-center rounded-lg p-1.5 text-muted hover:text-teal transition-colors",
          title: "More actions",
          children: /* @__PURE__ */ jsx(MoreHorizontal, { className: "h-4 w-4" })
        }
      ) })
    ] }) });
  };
  const visibleOrders = useMemo(() => {
    let filtered = orders.filter((order) => {
      const statusMatch = statusFilter === "all" || order.status === statusFilter;
      const haystack = `${order.order_number || ""} ${order.guest_name || ""} ${order.guest_phone || ""} ${order.delivery_location || ""}`.toLowerCase();
      return statusMatch && haystack.includes(search.trim().toLowerCase());
    });
    filtered.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];
      if (sortConfig.key === "created_at") {
        aVal = new Date(aVal).getTime();
        bVal = new Date(bVal).getTime();
      } else if (typeof aVal === "string") {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
    return filtered;
  }, [orders, statusFilter, search, sortConfig]);
  const totalPages = Math.ceil(visibleOrders.length / pageSize) || 1;
  if (currentPage > totalPages) setCurrentPage(totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return visibleOrders.slice(start, start + pageSize);
  }, [visibleOrders, currentPage]);
  return /* @__PURE__ */ jsxs(
    AdminLayout,
    {
      title: "Sales & Customer Orders",
      subtitle: "Fulfill customer orders, verify genuine M-PESA references, and coordinate Kenya dispatches",
      children: [
        message && /* @__PURE__ */ jsxs("div", { className: "mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between", children: [
          /* @__PURE__ */ jsx("span", { children: message }),
          /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setMessage(null), className: "text-muted hover:text-ink", children: "\u2715" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4", children: [
          /* @__PURE__ */ jsx(SummaryCard, { title: "Total Orders", value: stats.total, icon: ShoppingCart, color: "bg-blue-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "New / Awaiting", value: stats.new, icon: Clock, color: "bg-amber-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Pending Payment", value: stats.pendingPayment, icon: CreditCard, color: "bg-orange-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Paid", value: stats.paid, icon: CheckCircle2, color: "bg-emerald-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Processing", value: stats.processing, icon: Package, color: "bg-purple-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Dispatched", value: stats.dispatched, icon: Truck, color: "bg-indigo-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Delivered", value: stats.delivered, icon: CheckCircle2, color: "bg-teal-500" }),
          /* @__PURE__ */ jsx(SummaryCard, { title: "Cancelled / Refunded", value: stats.cancelled, icon: AlertCircle, color: "bg-red-500" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "overflow-hidden rounded-xl border border-line bg-card shadow-xs", children: [
          /* @__PURE__ */ jsxs("div", { className: "border-b border-line bg-mist px-5 py-3 flex flex-wrap items-center justify-between gap-3", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
              /* @__PURE__ */ jsxs("h2", { className: "font-display text-sm font-bold text-ink", children: [
                "All Customer Orders (",
                orders.length,
                ")"
              ] }),
              totalPages > 1 && /* @__PURE__ */ jsxs("span", { className: "text-[11px] text-muted", children: [
                "Page ",
                currentPage,
                " of ",
                totalPages,
                " \xB7 ",
                visibleOrders.length,
                " of ",
                orders.length
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
              /* @__PURE__ */ jsx("span", { className: "text-[11px] text-muted", children: lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString("en-KE")}` : "Loading\u2026" }),
              /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => void loadOrders(), disabled: loading, className: "inline-flex items-center gap-1 rounded border border-line px-2 py-1 font-bold hover:text-teal disabled:opacity-50", children: [
                /* @__PURE__ */ jsx(RefreshCw, { className: `h-3 w-3 ${loading ? "animate-spin" : ""}` }),
                " Refresh"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "grid gap-2 border-b border-line p-4 sm:grid-cols-[1fr_220px_160px]", children: [
            /* @__PURE__ */ jsxs("label", { className: "relative", children: [
              /* @__PURE__ */ jsx(Search, { className: "absolute left-3 top-2.5 h-4 w-4 text-muted" }),
              /* @__PURE__ */ jsx("input", { className: "input w-full pl-9 text-xs", value: search, onChange: (e) => setSearch(e.target.value), placeholder: "Search order, customer, phone, or destination" })
            ] }),
            /* @__PURE__ */ jsx("select", { className: "input text-xs", value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), "aria-label": "Filter orders by status", children: STATUS_OPTIONS.map((status) => /* @__PURE__ */ jsx("option", { value: status, children: status === "all" ? "All statuses" : status.replace(/_/g, " ") }, status)) })
          ] }),
          /* @__PURE__ */ jsx("div", { className: "overflow-x-auto", children: /* @__PURE__ */ jsxs("table", { className: "w-full text-left text-xs", children: [
            /* @__PURE__ */ jsx("thead", { className: "border-b border-line text-[11px] font-extrabold uppercase text-muted", children: /* @__PURE__ */ jsxs("tr", { children: [
              [
                { key: "order_number", label: "Order #" },
                { key: "guest_name", label: "Customer" },
                { key: "guest_phone", label: "Contact" },
                { key: "delivery_location", label: "Destination" },
                { key: "total", label: "Amount" },
                { key: "status", label: "Status" },
                { key: "created_at", label: "Date" }
              ].map((col) => /* @__PURE__ */ jsx("th", { className: "px-4 py-3 cursor-pointer hover:text-teal select-none", onClick: () => handleSort(col.key), children: /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1", children: [
                col.label,
                sortConfig.key === col.key && /* @__PURE__ */ jsx("span", { className: "inline-flex", children: sortConfig.direction === "asc" ? /* @__PURE__ */ jsx(ChevronUp, { className: "h-3 w-3" }) : /* @__PURE__ */ jsx(ChevronDown, { className: "h-3 w-3" }) })
              ] }) }, col.key)),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3 text-right", children: "Actions" })
            ] }) }),
            /* @__PURE__ */ jsx("tbody", { className: "divide-y divide-line", children: loading ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: 8, className: "py-12 text-center text-muted font-semibold", children: "Loading orders\u2026" }) }) : visibleOrders.length === 0 ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: 8, className: "py-12 text-center text-muted", children: orders.length === 0 ? "No orders recorded yet." : "No orders match these filters." }) }) : paginatedOrders.map((ord) => {
              const num = ord.order_number || ord.id;
              const status = ord.status || "pending";
              const total = ord.total ?? ord.total_amount;
              return /* @__PURE__ */ jsxs("tr", { className: "hover:bg-mist/40", children: [
                /* @__PURE__ */ jsxs("td", { className: "px-4 py-3 font-mono font-bold text-ink", children: [
                  "#",
                  num
                ] }),
                /* @__PURE__ */ jsxs("td", { className: "px-3 py-3", children: [
                  /* @__PURE__ */ jsx("p", { className: "font-bold text-ink", children: ord.guest_name || ord.customer_name || "Customer" }),
                  /* @__PURE__ */ jsx("p", { className: "text-[11px] text-muted", children: ord.guest_phone || ord.customer_phone })
                ] }),
                /* @__PURE__ */ jsx("td", { className: "px-3 py-3 text-muted", children: ord.guest_phone || ord.customer_phone }),
                /* @__PURE__ */ jsx("td", { className: "px-3 py-3 text-muted max-w-xs truncate", children: ord.delivery_location || ord.destination || "Kenya" }),
                /* @__PURE__ */ jsx("td", { className: "px-3 py-3 font-extrabold text-teal", children: formatKES(total) }),
                /* @__PURE__ */ jsx("td", { className: "px-3 py-3", children: /* @__PURE__ */ jsx(StatusBadge, { status }) }),
                /* @__PURE__ */ jsx("td", { className: "px-3 py-3 text-muted", children: formatNairobi(ord.created_at) }),
                renderActions(ord)
              ] }, ord.id);
            }) })
          ] }) }),
          totalPages > 1 && /* @__PURE__ */ jsxs("div", { className: "border-t border-line px-4 py-3 flex items-center justify-between", children: [
            /* @__PURE__ */ jsxs("span", { className: "text-xs text-muted", children: [
              "Showing ",
              (currentPage - 1) * pageSize + 1,
              " to ",
              Math.min(currentPage * pageSize, visibleOrders.length),
              " of ",
              visibleOrders.length
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-1", children: [
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setCurrentPage((p) => Math.max(1, p - 1)),
                  disabled: currentPage === 1,
                  className: "inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50 disabled:cursor-not-allowed",
                  children: /* @__PURE__ */ jsx(ChevronLeft, { className: "h-3.5 w-3.5" })
                }
              ),
              /* @__PURE__ */ jsx("span", { className: "px-2 text-xs font-bold text-ink", children: currentPage }),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setCurrentPage((p) => Math.min(totalPages, p + 1)),
                  disabled: currentPage === totalPages,
                  className: "inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50 disabled:cursor-not-allowed",
                  children: /* @__PURE__ */ jsx(ChevronRight, { className: "h-3.5 w-3.5" })
                }
              )
            ] })
          ] })
        ] }),
        selectedOrder && !paymentModalOpen && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs", children: /* @__PURE__ */ jsxs("div", { className: "max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-xl", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between border-b border-line pb-3", children: [
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsxs("h3", { className: "font-display text-base font-bold text-ink", children: [
                "Order #",
                selectedOrder.order_number || selectedOrder.id
              ] }),
              /* @__PURE__ */ jsx("p", { className: "text-xs text-muted", children: formatNairobi(selectedOrder.created_at) })
            ] }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setSelectedOrder(null), className: "rounded-lg p-1 text-muted hover:text-ink", children: /* @__PURE__ */ jsx(X, { className: "h-5 w-5" }) })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "mt-4 space-y-4 text-xs", children: [
            /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-line bg-mist p-3", children: [
              /* @__PURE__ */ jsxs("p", { className: "font-bold text-ink", children: [
                "Customer: ",
                selectedOrder.guest_name || selectedOrder.customer_name || "Customer"
              ] }),
              /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                "Phone: ",
                selectedOrder.guest_phone || selectedOrder.customer_phone
              ] }),
              /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                "Email: ",
                selectedOrder.guest_email || selectedOrder.customer_email || "\u2014"
              ] }),
              /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                "Destination: ",
                selectedOrder.delivery_location || selectedOrder.destination || "Kenya"
              ] }),
              /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                "Payment: ",
                String(selectedOrder.payment_method || "pending").replace(/_/g, " ")
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-line p-3", children: [
              /* @__PURE__ */ jsx("p", { className: "mb-2 font-bold text-ink", children: "Items" }),
              /* @__PURE__ */ jsxs("div", { className: "space-y-1.5", children: [
                (selectedOrder.order_items || []).map((item) => /* @__PURE__ */ jsxs("div", { className: "flex justify-between gap-3 text-muted", children: [
                  /* @__PURE__ */ jsxs("span", { children: [
                    item.quantity,
                    " \xD7 ",
                    item.product_name
                  ] }),
                  /* @__PURE__ */ jsx("span", { className: "shrink-0 font-semibold text-ink", children: formatKES(item.line_total) })
                ] }, item.id)),
                (!selectedOrder.order_items || selectedOrder.order_items.length === 0) && /* @__PURE__ */ jsx("p", { className: "text-muted", children: "No item details were returned." })
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-line p-3", children: [
              /* @__PURE__ */ jsx("p", { className: "mb-2 font-bold text-ink", children: "Payment Records" }),
              /* @__PURE__ */ jsxs("div", { className: "space-y-1.5", children: [
                [...selectedOrder.payment_records || []].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((payment) => /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap justify-between gap-2 text-muted", children: [
                  /* @__PURE__ */ jsxs("span", { className: "capitalize", children: [
                    payment.provider,
                    " \xB7 ",
                    payment.status,
                    payment.reference ? ` \xB7 ${payment.reference}` : ""
                  ] }),
                  /* @__PURE__ */ jsx("span", { children: formatKES(payment.amount) })
                ] }, payment.id)),
                (!selectedOrder.payment_records || selectedOrder.payment_records.length === 0) && /* @__PURE__ */ jsx("p", { className: "text-muted", children: "No payment attempts recorded." })
              ] })
            ] }),
            selectedOrder.shipments && selectedOrder.shipments.length > 0 && /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-line bg-slate-50 p-3", children: [
              /* @__PURE__ */ jsx("p", { className: "mb-2 text-xs font-bold uppercase tracking-wider text-muted", children: "Shipment" }),
              /* @__PURE__ */ jsx("div", { className: "space-y-1.5", children: [...selectedOrder.shipments].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((ship) => /* @__PURE__ */ jsxs("div", { className: "text-muted", children: [
                /* @__PURE__ */ jsx("p", { className: "font-semibold capitalize text-ink", children: ship.status.replace(/_/g, " ") }),
                ship.waybill && /* @__PURE__ */ jsxs("p", { children: [
                  "Waybill: ",
                  /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: ship.waybill })
                ] }),
                ship.provider && /* @__PURE__ */ jsxs("p", { children: [
                  "Provider: ",
                  /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: ship.provider })
                ] }),
                ship.rider_name && /* @__PURE__ */ jsxs("p", { children: [
                  "Courier: ",
                  /* @__PURE__ */ jsxs("span", { className: "font-semibold text-ink", children: [
                    ship.rider_name,
                    ship.rider_phone ? ` \xB7 ${ship.rider_phone}` : ""
                  ] })
                ] }),
                ship.expected_delivery_at && /* @__PURE__ */ jsxs("p", { children: [
                  "Expected: ",
                  /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: formatNairobi(ship.expected_delivery_at) })
                ] }),
                ship.delivered_at && /* @__PURE__ */ jsxs("p", { children: [
                  "Delivered: ",
                  /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: formatNairobi(ship.delivered_at) })
                ] }),
                ship.proof_of_delivery_ref && /* @__PURE__ */ jsxs("p", { children: [
                  "POD ref: ",
                  /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: ship.proof_of_delivery_ref })
                ] })
              ] }, ship.id)) })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-line p-3", children: [
              /* @__PURE__ */ jsx("p", { className: "mb-2 font-bold text-ink", children: "Order Progress" }),
              /* @__PURE__ */ jsxs("ol", { className: "space-y-2", children: [
                [...selectedOrder.order_status_history || []].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map((entry) => /* @__PURE__ */ jsxs("li", { className: "border-l-2 border-teal/30 pl-3", children: [
                  /* @__PURE__ */ jsx("p", { className: "font-bold capitalize text-ink", children: entry.status.replace(/_/g, " ") }),
                  entry.note && /* @__PURE__ */ jsx("p", { className: "text-xs text-muted", children: entry.note }),
                  /* @__PURE__ */ jsx("p", { className: "text-xs text-muted", children: formatNairobi(entry.created_at) })
                ] }, entry.id)),
                (!selectedOrder.order_status_history || selectedOrder.order_status_history.length === 0) && /* @__PURE__ */ jsx("li", { className: "text-muted", children: "No status history recorded." })
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex justify-between border-t border-line pt-2 text-sm font-extrabold", children: [
              /* @__PURE__ */ jsx("span", { className: "text-ink", children: "Total Order Value:" }),
              /* @__PURE__ */ jsx("span", { className: "text-teal", children: formatKES(selectedOrder.total ?? selectedOrder.total_amount) })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "border-t border-line pt-4", children: [
              /* @__PURE__ */ jsx("p", { className: "font-bold text-muted mb-2", children: "Advance Workflow Status:" }),
              /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap gap-2", children: [
                (() => {
                  const nextAction = getNextAction(selectedOrder);
                  if (!nextAction) return null;
                  return /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => handleAdvanceStatus(selectedOrder.id, nextAction.nextStatus),
                      className: `inline-flex items-center gap-1 rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${nextAction.variant === "emerald" ? "btn-emerald !h-8 text-white" : "btn-outline !h-8 text-ink"}`,
                      children: nextAction.label
                    }
                  );
                })(),
                !["cancelled", "refunded", "delivered", "paid"].includes(selectedOrder.status) && /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    onClick: () => handleAdvanceStatus(selectedOrder.id, "cancelled"),
                    className: "btn-outline !h-8 text-[11px] font-bold text-error",
                    children: "Cancel Order"
                  }
                ),
                selectedOrder.guest_email && /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    onClick: () => handleSendInvoice(selectedOrder.id),
                    className: "btn-outline !h-8 text-[11px] font-bold",
                    children: [
                      /* @__PURE__ */ jsx(Mail, { className: "mr-1.5 h-3.5 w-3.5" }),
                      " Send Invoice Email"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    onClick: () => handleDownloadInvoice(selectedOrder),
                    className: "btn-outline !h-8 text-[11px] font-bold",
                    children: [
                      /* @__PURE__ */ jsx(Download, { className: "mr-1.5 h-3.5 w-3.5" }),
                      " Download Invoice"
                    ]
                  }
                )
              ] })
            ] })
          ] })
        ] }) }),
        paymentModalOpen && selectedOrder && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs", children: /* @__PURE__ */ jsxs("div", { className: "w-full max-w-md rounded-xl border border-line bg-card p-6 shadow-xl", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between border-b border-line pb-3", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-teal", children: [
              /* @__PURE__ */ jsx(ShieldCheck, { className: "h-5 w-5" }),
              /* @__PURE__ */ jsx("h3", { className: "font-display text-base font-bold text-ink", children: "Record Genuine M-PESA Payment" })
            ] }),
            /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setPaymentModalOpen(false), className: "rounded-lg p-1 text-muted hover:text-ink", children: /* @__PURE__ */ jsx(X, { className: "h-5 w-5" }) })
          ] }),
          /* @__PURE__ */ jsxs("form", { onSubmit: handleRecordPayment, className: "mt-4 space-y-4 text-xs", children: [
            /* @__PURE__ */ jsxs("p", { className: "text-muted leading-relaxed", children: [
              "Enter the ",
              /* @__PURE__ */ jsx("strong", { children: "M-PESA transaction code" }),
              " (e.g., TCH12345ABC) and the ",
              /* @__PURE__ */ jsx("strong", { children: "exact amount" }),
              " paid by the customer. This will mark the order as paid and trigger confirmation emails."
            ] }),
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("label", { className: "mb-1 block text-sm font-bold text-ink", children: "Transaction Reference" }),
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "text",
                  value: paymentRefCode,
                  onChange: (e) => setPaymentRefCode(e.target.value),
                  placeholder: "e.g., TCH9A8B7C6D",
                  className: "input w-full text-sm uppercase",
                  required: true
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("label", { className: "mb-1 block text-sm font-bold text-ink", children: "Amount Paid (KES)" }),
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "number",
                  value: paymentAmount,
                  onChange: (e) => setPaymentAmount(e.target.value),
                  placeholder: "e.g., 134200",
                  className: "input w-full text-sm",
                  required: true,
                  min: "1"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex gap-2 pt-2", children: [
              /* @__PURE__ */ jsx("button", { type: "button", onClick: () => {
                setPaymentModalOpen(false);
                setPaymentRefCode("");
                setPaymentAmount("");
              }, className: "flex-1 btn-outline !h-9 text-sm font-bold", children: "Cancel" }),
              /* @__PURE__ */ jsx("button", { type: "submit", className: "flex-1 btn-emerald !h-9 text-sm font-bold", children: "Confirm & Record Payment" })
            ] })
          ] })
        ] }) }),
        openMenu && menuOrder && createPortal(
          /* @__PURE__ */ jsxs(Fragment, { children: [
            /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-[59]", onClick: () => setOpenMenu(null) }),
            /* @__PURE__ */ jsxs(
              "div",
              {
                className: "fixed z-[60] min-w-[190px] rounded-lg border border-line bg-card py-1 shadow-xl",
                style: { top: openMenu.top, left: openMenu.left },
                children: [
                  menuOrder.guest_email && /* @__PURE__ */ jsxs(
                    "button",
                    {
                      type: "button",
                      onClick: () => {
                        setOpenMenu(null);
                        handleSendInvoice(menuOrder.id);
                      },
                      className: "w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-mist",
                      children: [
                        /* @__PURE__ */ jsx(Mail, { className: "h-3.5 w-3.5" }),
                        " Send Invoice Email"
                      ]
                    }
                  ),
                  /* @__PURE__ */ jsxs(
                    "button",
                    {
                      type: "button",
                      onClick: () => {
                        setOpenMenu(null);
                        handleDownloadInvoice(menuOrder);
                      },
                      className: "w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-mist",
                      children: [
                        /* @__PURE__ */ jsx(Download, { className: "h-3.5 w-3.5" }),
                        " Download Invoice"
                      ]
                    }
                  ),
                  !["cancelled", "refunded", "delivered", "paid"].includes(menuOrder.status) && /* @__PURE__ */ jsxs(
                    "button",
                    {
                      type: "button",
                      onClick: () => {
                        setOpenMenu(null);
                        handleAdvanceStatus(menuOrder.id, "cancelled");
                      },
                      className: "w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-error hover:bg-mist",
                      children: [
                        /* @__PURE__ */ jsx(X, { className: "h-3.5 w-3.5" }),
                        " Cancel Order"
                      ]
                    }
                  )
                ]
              }
            )
          ] }),
          document.body
        )
      ]
    }
  );
}
export {
  AdminOrders as default
};
//# sourceMappingURL=ord.js.map
