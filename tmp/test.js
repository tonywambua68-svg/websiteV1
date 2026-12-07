import { useEffect, useRef, useState, useMemo } from "react";
import { getSupabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { formatKES } from "@/lib/commerce";
const LOCAL_READ_KEY = "oremitech_admin_read_notifs_v1";
const LOCAL_ARCHIVE_KEY = "oremitech_admin_archived_notifs_v1";
function loadIdSet(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw)) : /* @__PURE__ */ new Set();
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
function saveIdSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-300)));
  } catch {
  }
}
async function buildLiveOperationalAlerts(existingRefs) {
  const supabase = getSupabase();
  if (!supabase) return [];
  const alerts = [];
  try {
    const [ordersRes, inqRes, retRes, invRes] = await Promise.all([
      supabase.from("orders").select("id, order_number, guest_name, total, status, created_at, payment_records(status)").in("status", ["pending", "awaiting_payment", "awaiting_supplier_confirmation"]).order("created_at", { ascending: false }).limit(8),
      supabase.from("customer_inquiries").select("id, name, email, phone, message, status, created_at").in("status", ["new", "open"]).order("created_at", { ascending: false }).limit(5),
      supabase.from("returns").select("id, reference_code, reason, status, created_at").eq("status", "requested").order("created_at", { ascending: false }).limit(5),
      supabase.from("inventory_balances").select("product_id, owned_qty, reserved_qty, reorder_level, updated_at, products!inner(name, deleted_at, publication_status)").limit(50)
    ]);
    for (const o of ordersRes.data || []) {
      const refKey = `order:${o.id}`;
      if (existingRefs.has(refKey)) continue;
      const paid = (o.payment_records || []).some((p) => p.status === "confirmed");
      alerts.push({
        id: `live-order-${o.id}`,
        category: paid ? "payment" : "order",
        priority: "high",
        title: `New Order #${o.order_number}`,
        body: `${formatKES(Number(o.total || 0))} \xB7 ${o.guest_name || "Customer"}`,
        href: `/admin/orders/${o.id}`,
        reference_type: "order",
        reference_id: o.id,
        reference_code: o.order_number,
        actor_name: o.guest_name || null,
        actor_email: null,
        actor_phone: null,
        meta: { total: Number(o.total || 0) },
        read_at: null,
        archived_at: null,
        created_at: o.created_at,
        isSynthetic: true
      });
    }
    for (const q of inqRes.data || []) {
      const refKey = `inquiry:${q.id}`;
      if (existingRefs.has(refKey)) continue;
      alerts.push({
        id: `live-inq-${q.id}`,
        category: "support",
        priority: "normal",
        title: "New Customer Enquiry",
        body: q.message ? String(q.message).slice(0, 90) : `From ${q.name || "Customer"}`,
        href: "/admin/support",
        reference_type: "inquiry",
        reference_id: q.id,
        reference_code: null,
        actor_name: q.name || null,
        actor_email: q.email || null,
        actor_phone: q.phone || null,
        meta: {},
        read_at: null,
        archived_at: null,
        created_at: q.created_at,
        isSynthetic: true
      });
    }
    for (const r of retRes.data || []) {
      const refKey = `return:${r.id}`;
      if (existingRefs.has(refKey)) continue;
      alerts.push({
        id: `live-ret-${r.id}`,
        category: "return",
        priority: "high",
        title: `Return Request ${r.reference_code || ""}`.trim(),
        body: r.reason || "Awaiting review",
        href: "/admin/returns",
        reference_type: "return",
        reference_id: r.id,
        reference_code: r.reference_code || null,
        actor_name: null,
        actor_email: null,
        actor_phone: null,
        meta: {},
        read_at: null,
        archived_at: null,
        created_at: r.created_at,
        isSynthetic: true
      });
    }
    for (const inv of invRes.data || []) {
      const p = inv.products;
      if (!p || p.deleted_at !== null || p.publication_status !== "published") continue;
      const avail = Math.max(0, Number(inv.owned_qty || 0) - Number(inv.reserved_qty || 0));
      const reorder = Number(inv.reorder_level ?? 1);
      if (avail <= reorder) {
        const refKey = `product:${inv.product_id}`;
        if (existingRefs.has(refKey)) continue;
        alerts.push({
          id: `live-stock-${inv.product_id}`,
          category: "product",
          priority: avail === 0 ? "critical" : "high",
          title: "Low Stock Alert",
          body: `${p.name} (${avail} left)`,
          href: "/admin/inventory",
          reference_type: "product",
          reference_id: inv.product_id,
          reference_code: null,
          actor_name: p.name,
          actor_email: null,
          actor_phone: null,
          meta: { available: avail },
          read_at: null,
          archived_at: null,
          created_at: inv.updated_at || (/* @__PURE__ */ new Date()).toISOString(),
          isSynthetic: true
        });
      }
    }
  } catch {
  }
  return alerts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 20);
}
let sharedChannel = null;
let sharedInterval = null;
let subscriberCount = 0;
let sharedNotifications = [];
let sharedLoading = true;
let sharedError = null;
let sharedLocalReads = loadIdSet(LOCAL_READ_KEY);
let sharedLocalArchives = loadIdSet(LOCAL_ARCHIVE_KEY);
const subscribers = /* @__PURE__ */ new Set();
function notifySubscribers() {
  for (const cb of subscribers) cb();
}
const fetchNotifications = async () => {
  const supabase = getSupabase();
  if (!supabase) {
    sharedError = "Database not configured";
    sharedLoading = false;
    notifySubscribers();
    return;
  }
  try {
    const { data, error: err } = await supabase.from("admin_notifications").select("*").is("archived_at", null).order("created_at", { ascending: false }).limit(100);
    const dbRows = err ? [] : data ?? [];
    const existingRefs = new Set(
      dbRows.filter((n) => n.reference_type && n.reference_id).map((n) => `${n.reference_type}:${n.reference_id}`)
    );
    const liveAlerts = await buildLiveOperationalAlerts(existingRefs);
    sharedNotifications = [...dbRows, ...liveAlerts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    sharedError = err && sharedNotifications.length === 0 ? err.message : null;
  } catch (err) {
    sharedError = err.message;
  } finally {
    sharedLoading = false;
  }
  notifySubscribers();
};
function setupRealtime() {
  const supabase = getSupabase();
  if (!supabase) return;
  const channel = supabase.channel("admin_notifications_realtime").on(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "admin_notifications" },
    (payload) => {
      const newNotif = payload.new;
      if (sharedNotifications.some((n) => n.id === newNotif.id)) return;
      sharedNotifications = [newNotif, ...sharedNotifications].slice(0, 100);
      notifySubscribers();
    }
  ).on(
    "postgres_changes",
    { event: "UPDATE", schema: "public", table: "admin_notifications" },
    (payload) => {
      const updated = payload.new;
      sharedNotifications = sharedNotifications.map((n) => n.id === updated.id ? updated : n);
      notifySubscribers();
    }
  ).subscribe();
  sharedChannel = channel;
  sharedInterval = window.setInterval(fetchNotifications, 12e4);
}
function cleanupRealtime() {
  if (sharedInterval !== null) {
    window.clearInterval(sharedInterval);
    sharedInterval = null;
  }
  if (sharedChannel) {
    try {
      getSupabase()?.removeChannel(sharedChannel);
    } catch {
    }
    sharedChannel = null;
  }
}
function useAdminNotifications() {
  const [, forceUpdate] = useState({});
  const [localReads, setLocalReads] = useState(() => loadIdSet(LOCAL_READ_KEY));
  const [localArchives, setLocalArchives] = useState(() => loadIdSet(LOCAL_ARCHIVE_KEY));
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    const onChange = () => {
      if (mountedRef.current) forceUpdate({});
    };
    subscribers.add(onChange);
    subscriberCount += 1;
    if (subscriberCount === 1) {
      sharedLoading = true;
      sharedError = null;
      setupRealtime();
      void fetchNotifications();
    }
    return () => {
      subscribers.delete(onChange);
      subscriberCount -= 1;
      if (subscriberCount <= 0) {
        cleanupRealtime();
      }
    };
  }, [fetchNotifications]);
  const markAsRead = async (id) => {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const nextReads = new Set(sharedLocalReads);
    nextReads.add(id);
    sharedLocalReads = nextReads;
    saveIdSet(LOCAL_READ_KEY, nextReads);
    setLocalReads(nextReads);
    sharedNotifications = sharedNotifications.map(
      (n) => n.id === id ? { ...n, read_at: n.read_at || now } : n
    );
    notifySubscribers();
    const target = sharedNotifications.find((n) => n.id === id);
    if (!target || target.isSynthetic) return;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      await supabase.from("admin_notifications").update({ read_at: now }).eq("id", id);
    } catch {
    }
  };
  const markAllAsRead = async () => {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const nextReads = new Set(sharedLocalReads);
    sharedNotifications.forEach((n) => nextReads.add(n.id));
    sharedLocalReads = nextReads;
    saveIdSet(LOCAL_READ_KEY, nextReads);
    setLocalReads(nextReads);
    sharedNotifications = sharedNotifications.map(
      (n) => n.read_at ? n : { ...n, read_at: now }
    );
    notifySubscribers();
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      await supabase.from("admin_notifications").update({ read_at: now }).is("read_at", null).is("archived_at", null);
    } catch {
    }
  };
  const archive = async (id) => {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const nextArchives = new Set(sharedLocalArchives);
    nextArchives.add(id);
    sharedLocalArchives = nextArchives;
    saveIdSet(LOCAL_ARCHIVE_KEY, nextArchives);
    setLocalArchives(nextArchives);
    sharedNotifications = sharedNotifications.filter((n) => n.id !== id);
    notifySubscribers();
    const target = sharedNotifications.find((n) => n.id === id);
    if (!target || target.isSynthetic) return;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      await supabase.from("admin_notifications").update({ archived_at: now }).eq("id", id);
    } catch {
    }
  };
  const effectiveNotifications = useMemo(
    () => sharedNotifications.filter((n) => !n.archived_at && !sharedLocalArchives.has(n.id)).map((n) => n.read_at || !sharedLocalReads.has(n.id) ? n : { ...n, read_at: "read" }),
    [sharedNotifications, sharedLocalReads, sharedLocalArchives]
  );
  const unreadCount = useMemo(
    () => effectiveNotifications.filter((n) => !n.read_at).length,
    [effectiveNotifications]
  );
  return {
    notifications: effectiveNotifications,
    unreadCount,
    loading: sharedLoading,
    error: sharedError,
    markAsRead,
    markAllAsRead,
    archive,
    refetch: fetchNotifications
  };
}
function useNotificationSound() {
  const { user } = useAuthStore();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    (async () => {
      try {
        const { data } = await supabase.from("admin_notification_preferences").select("sound_enabled").eq("user_id", user.id).maybeSingle();
        if (data) setEnabled(data.sound_enabled);
      } catch {
      }
    })();
  }, [user]);
  const play = useCallback(() => {
    if (!enabled) return;
    try {
      const audio = new Audio("/sounds/notification.mp3");
      audio.volume = 0.3;
      audio.play().catch(() => {
      });
    } catch {
    }
  }, [enabled]);
  return { enabled, setEnabled, play };
}
export {
  useAdminNotifications,
  useNotificationSound
};
//# sourceMappingURL=test.js.map
