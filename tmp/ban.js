import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import AdminLayout from "./AdminLayout";
import { getSupabase } from "@/lib/supabase";
import { Trash2, Plus, Monitor, Smartphone, ImageIcon, CheckCircle, Edit, X } from "lucide-react";
const PLACEMENTS = [
  ["hero", "Homepage hero"],
  ["home", "Homepage banner"],
  ["category", "Category page"],
  ["deals", "Deals page"],
  ["blog", "Blog / guides"]
];
const EMPTY = {
  placement: "hero",
  title: "",
  subtitle: "",
  button_label: "",
  link: "",
  sort_order: "0",
  is_active: true,
  starts_at: "",
  ends_at: ""
};
function AdminBanners() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [desktop, setDesktop] = useState(null);
  const [mobile, setMobile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const desktopPreview = useMemo(() => desktop ? URL.createObjectURL(desktop) : "", [desktop]);
  const mobilePreview = useMemo(() => mobile ? URL.createObjectURL(mobile) : "", [mobile]);
  useEffect(() => () => {
    if (desktopPreview) URL.revokeObjectURL(desktopPreview);
  }, [desktopPreview]);
  useEffect(() => () => {
    if (mobilePreview) URL.revokeObjectURL(mobilePreview);
  }, [mobilePreview]);
  const load = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.from("banners").select("*").order("placement").order("sort_order");
    setRows(data || []);
  };
  useEffect(() => {
    void load();
  }, []);
  const upload = async (file) => {
    const supabase = getSupabase();
    if (!supabase) throw new Error("Storage not configured");
    const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    const { error } = await supabase.storage.from("banners").upload(path, file, { upsert: false });
    if (error) throw error;
    return supabase.storage.from("banners").getPublicUrl(path).data.publicUrl;
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (!desktop) throw new Error("Upload a desktop banner image first.");
      const desktopUrl = await upload(desktop);
      const mobileUrl = mobile ? await upload(mobile) : null;
      const supabase = getSupabase();
      if (!supabase) throw new Error("Database not configured");
      if (editingId) {
        const { error } = await supabase.from("banners").update({
          placement: form.placement,
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          button_label: form.button_label.trim(),
          link: form.link.trim(),
          desktop_url: desktopUrl,
          mobile_url: mobileUrl,
          sort_order: Number(form.sort_order) || 0,
          is_active: form.is_active,
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null
        }).eq("id", editingId);
        if (error) throw error;
        setMessage("Banner updated.");
      } else {
        const { error } = await supabase.from("banners").insert({
          placement: form.placement,
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          button_label: form.button_label.trim(),
          link: form.link.trim(),
          desktop_url: desktopUrl,
          mobile_url: mobileUrl,
          sort_order: Number(form.sort_order) || 0,
          is_active: form.is_active,
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null
        });
        if (error) throw error;
        setMessage("Banner published.");
      }
      setForm(EMPTY);
      setDesktop(null);
      setMobile(null);
      setEditingId(null);
      await load();
    } catch (err) {
      setMessage(`Could not save banner: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id) => {
    if (!window.confirm("Delete this banner?")) return;
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.from("banners").delete().eq("id", id);
    await load();
  };
  const toggle = async (row) => {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.from("banners").update({ is_active: !row.is_active }).eq("id", row.id);
    await load();
  };
  const edit = (row) => {
    setEditingId(row.id);
    setForm({
      placement: row.placement,
      title: row.title,
      subtitle: row.subtitle,
      button_label: row.button_label,
      link: row.link,
      sort_order: String(row.sort_order),
      is_active: row.is_active,
      starts_at: row.starts_at || "",
      ends_at: row.ends_at || ""
    });
    desktop = null;
    mobile = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return /* @__PURE__ */ jsx(AdminLayout, { title: "Banner Manager", subtitle: "Upload Canva banners and choose their placement", children: /* @__PURE__ */ jsxs("div", { className: "mx-auto max-w-5xl space-y-6", children: [
    /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { className: "font-display text-2xl font-extrabold text-ink", children: "Banner Manager" }),
      /* @__PURE__ */ jsx("p", { className: "mt-1 text-sm text-muted", children: "Upload Canva designs and choose where they appear. No code changes needed." })
    ] }),
    message && /* @__PURE__ */ jsxs("div", { className: "rounded-lg border border-green/30 bg-green/10 p-3 flex items-start gap-2 text-xs font-bold text-green", children: [
      /* @__PURE__ */ jsx(CheckCircle, { className: "h-4 w-4 mt-0.5 shrink-0" }),
      /* @__PURE__ */ jsx("span", { children: message })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-line bg-card p-4 text-xs text-muted", children: [
      /* @__PURE__ */ jsxs("p", { className: "mb-2 flex items-center gap-1.5 font-extrabold text-ink", children: [
        /* @__PURE__ */ jsx(ImageIcon, { className: "h-4 w-4 text-primary" }),
        " Recommended Canva sizes"
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "grid gap-2 sm:grid-cols-2", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-2", children: [
          /* @__PURE__ */ jsx(Monitor, { className: "mt-0.5 h-4 w-4 shrink-0 text-primary" }),
          /* @__PURE__ */ jsxs("p", { children: [
            /* @__PURE__ */ jsx("span", { className: "font-bold text-ink", children: "Desktop:" }),
            " 1920 \xD7 600 px (wide, ~3.2:1). Keep key text in the centre; important content away from edges."
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-2", children: [
          /* @__PURE__ */ jsx(Smartphone, { className: "mt-0.5 h-4 w-4 shrink-0 text-primary" }),
          /* @__PURE__ */ jsxs("p", { children: [
            /* @__PURE__ */ jsx("span", { className: "font-bold text-ink", children: "Mobile:" }),
            " 1080 \xD7 1350 px (portrait, 4:5) or 750 \xD7 1000. Big readable text, minimal detail."
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "mt-2", children: "Images keep their proportions (never stretched). If you omit a mobile image, the desktop image is shown responsively on phones." })
    ] }),
    /* @__PURE__ */ jsxs("form", { onSubmit: save, className: "rounded-xl border border-line bg-card p-5", children: [
      /* @__PURE__ */ jsxs("div", { className: "grid gap-4 sm:grid-cols-2", children: [
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Placement" }),
          /* @__PURE__ */ jsx("select", { value: form.placement, onChange: (e) => setForm({ ...form, placement: e.target.value }), className: "input mt-1 w-full text-xs", children: PLACEMENTS.map(([v, l]) => /* @__PURE__ */ jsx("option", { value: v, children: l }, v)) })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Sort order" }),
          /* @__PURE__ */ jsx("input", { type: "number", value: form.sort_order, onChange: (e) => setForm({ ...form, sort_order: e.target.value }), className: "input mt-1 w-full text-xs" })
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "sm:col-span-2", children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Heading" }),
          /* @__PURE__ */ jsx("input", { value: form.title, onChange: (e) => setForm({ ...form, title: e.target.value }), className: "input mt-1 w-full text-xs", placeholder: "Mega Tech Deals" })
        ] }),
        /* @__PURE__ */ jsxs("label", { className: "sm:col-span-2", children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Supporting text" }),
          /* @__PURE__ */ jsx("input", { value: form.subtitle, onChange: (e) => setForm({ ...form, subtitle: e.target.value }), className: "input mt-1 w-full text-xs" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Button label" }),
          /* @__PURE__ */ jsx("input", { value: form.button_label, onChange: (e) => setForm({ ...form, button_label: e.target.value }), className: "input mt-1 w-full text-xs", placeholder: "Shop now" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Destination URL" }),
          /* @__PURE__ */ jsx("input", { value: form.link, onChange: (e) => setForm({ ...form, link: e.target.value }), className: "input mt-1 w-full text-xs", placeholder: "/shop?offers=1" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Starts (optional)" }),
          /* @__PURE__ */ jsx("input", { type: "datetime-local", value: form.starts_at, onChange: (e) => setForm({ ...form, starts_at: e.target.value }), className: "input mt-1 w-full text-xs" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Ends (optional)" }),
          /* @__PURE__ */ jsx("input", { type: "datetime-local", value: form.ends_at, onChange: (e) => setForm({ ...form, ends_at: e.target.value }), className: "input mt-1 w-full text-xs" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Desktop image *" }),
          /* @__PURE__ */ jsx("input", { type: "file", accept: "image/*", onChange: (e) => setDesktop(e.target.files?.[0] || null), className: "input mt-1 w-full text-xs" })
        ] }),
        /* @__PURE__ */ jsxs("label", { children: [
          /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Mobile image" }),
          /* @__PURE__ */ jsx("input", { type: "file", accept: "image/*", onChange: (e) => setMobile(e.target.files?.[0] || null), className: "input mt-1 w-full text-xs" })
        ] })
      ] }),
      (desktopPreview || mobilePreview) && /* @__PURE__ */ jsxs("div", { className: "mt-4 grid gap-3 sm:grid-cols-2", children: [
        desktopPreview && /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("p", { className: "mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted", children: [
            /* @__PURE__ */ jsx(Monitor, { className: "h-3.5 w-3.5" }),
            " Desktop preview"
          ] }),
          /* @__PURE__ */ jsx("div", { className: "overflow-hidden rounded-lg border border-line bg-slate-50", children: /* @__PURE__ */ jsx("img", { src: desktopPreview, alt: "Desktop preview", className: "max-h-48 w-full object-contain" }) }),
          (form.title || form.button_label) && /* @__PURE__ */ jsxs("div", { className: "mt-1 rounded-lg bg-ink/90 p-2 text-center text-white", children: [
            form.title && /* @__PURE__ */ jsx("p", { className: "text-xs font-extrabold", children: form.title }),
            form.button_label && /* @__PURE__ */ jsx("span", { className: "mt-1 inline-block rounded bg-white px-2 py-0.5 text-[10px] font-bold text-primary", children: form.button_label })
          ] })
        ] }),
        mobilePreview && /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("p", { className: "mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted", children: [
            /* @__PURE__ */ jsx(Smartphone, { className: "h-3.5 w-3.5" }),
            " Mobile preview"
          ] }),
          /* @__PURE__ */ jsx("div", { className: "overflow-hidden rounded-lg border border-line bg-slate-50", children: /* @__PURE__ */ jsx("img", { src: mobilePreview, alt: "Mobile preview", className: "mx-auto max-h-48 w-auto object-contain" }) })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "mt-3 flex items-center justify-between", children: [
        /* @__PURE__ */ jsxs("label", { className: "flex items-center gap-2 text-xs font-bold text-ink", children: [
          /* @__PURE__ */ jsx("input", { type: "checkbox", checked: form.is_active, onChange: (e) => setForm({ ...form, is_active: e.target.checked }) }),
          "Active"
        ] }),
        editingId ? /* @__PURE__ */ jsxs("div", { className: "flex gap-2", children: [
          /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => setEditingId(null), className: "btn btn-outline !h-10 text-xs font-bold disabled:opacity-50", children: [
            /* @__PURE__ */ jsx(X, { className: "h-4 w-4" }),
            "Cancel edit"
          ] }),
          /* @__PURE__ */ jsxs("button", { disabled: busy, className: "btn btn-primary !h-10 text-xs font-bold disabled:opacity-50", children: [
            /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" }),
            busy ? "Saving\u2026" : "Update banner"
          ] })
        ] }) : /* @__PURE__ */ jsxs("button", { disabled: busy, className: "btn btn-primary !h-10 text-xs font-bold disabled:opacity-50", children: [
          /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" }),
          busy ? "Saving\u2026" : "Publish banner"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxs("div", { className: "space-y-2", children: [
      (() => {
        const byPlacement = /* @__PURE__ */ new Map();
        for (const row of rows) {
          const arr = byPlacement.get(row.placement) || [];
          arr.push(row);
          byPlacement.set(row.placement, arr);
        }
        return Array.from(byPlacement.entries()).map(([placement, placementRows]) => {
          const label = PLACEMENTS.find(([v]) => v === placement)?.[1] || placement;
          return /* @__PURE__ */ jsxs("section", { className: "rounded-xl border border-line bg-card p-4 mb-2", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-2 mb-3", children: [
              /* @__PURE__ */ jsxs("h3", { className: "text-sm font-extrabold text-ink flex items-center gap-1.5", children: [
                /* @__PURE__ */ jsx(ImageIcon, { className: "h-3.5 w-3.5 text-primary" }),
                " ",
                label
              ] }),
              /* @__PURE__ */ jsxs("span", { className: "text-[10px] font-bold tracking-wider text-muted uppercase", children: [
                placementRows.length,
                " banner",
                placementRows.length !== 1 ? "s" : ""
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "space-y-2", children: [
              placementRows.map((row) => /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-3 rounded-lg border border-line bg-white/50 p-3 sm:flex-row sm:items-center", children: [
                /* @__PURE__ */ jsx("img", { src: row.desktop_url, alt: row.title || "Banner", className: "h-12 w-32 rounded object-cover" }),
                /* @__PURE__ */ jsxs("div", { className: "min-w-0 flex-1", children: [
                  /* @__PURE__ */ jsx("p", { className: "truncate text-sm font-bold text-ink", children: row.title || "(no heading)" }),
                  /* @__PURE__ */ jsxs("p", { className: "text-[11px] text-muted", children: [
                    "order ",
                    row.sort_order,
                    " \xB7 ",
                    row.is_active ? "active" : "hidden",
                    " \xB7 ",
                    row.link || "/shop"
                  ] })
                ] }),
                /* @__PURE__ */ jsxs("div", { className: "flex gap-2", children: [
                  /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => edit(row), className: "link-pill text-primary", children: [
                    /* @__PURE__ */ jsx(Edit, { className: "inline h-3.5 w-3.5 mr-1" }),
                    "Edit"
                  ] }),
                  /* @__PURE__ */ jsx("button", { type: "button", onClick: () => toggle(row), className: "link-pill", children: row.is_active ? "Hide" : "Show" }),
                  /* @__PURE__ */ jsxs("button", { type: "button", onClick: () => remove(row.id), className: "admin-btn-danger-sm", children: [
                    /* @__PURE__ */ jsx(Trash2, { className: "inline h-3.5 w-3.5" }),
                    " Delete"
                  ] })
                ] })
              ] }, row.id)),
              placementRows.length === 0 && /* @__PURE__ */ jsx("p", { className: "text-[11px] text-muted", children: "No banners for this placement." })
            ] })
          ] }, placement);
        });
      })(),
      rows.length === 0 && /* @__PURE__ */ jsx("p", { className: "rounded-xl border border-line bg-card p-6 text-center text-sm text-muted", children: "No banners yet. Publish your first banner above." })
    ] })
  ] }) });
}
export {
  AdminBanners as default
};
//# sourceMappingURL=ban.js.map
