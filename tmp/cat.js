import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import { getSupabase } from "@/lib/supabase";
import { slugify } from "@/lib/commerce";
import { Plus, Layers, ToggleLeft, ToggleRight, Trash2, ImageIcon, Pencil, X, ArrowUp, ArrowDown } from "lucide-react";
async function uploadCategoryImage(file) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Storage is not configured.");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `categories/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from("banners").upload(path, file, { upsert: false, cacheControl: "31536000" });
  if (error) throw error;
  const { data } = supabase.storage.from("banners").getPublicUrl(path);
  return data.publicUrl;
}
const EMPTY_FORM = {
  name: "",
  slug: "",
  parent_id: "",
  description: "",
  menu_group: "use",
  sort_order: "100",
  seo_title: "",
  seo_description: "",
  seo_focus_keyword: "",
  seo_social_title: "",
  seo_social_description: ""
};
function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [counts, setCounts] = useState({});
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [reassignTo, setReassignTo] = useState("");
  const loadCategories = async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setCategories([]);
      setMessage("Store database is not configured.");
      return;
    }
    const [catRes, prodRes] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order"),
      supabase.from("catalogue_products").select("id, category_slug").limit(5e3)
    ]);
    if (catRes.error) {
      setCategories([]);
      setMessage(`Could not load categories: ${catRes.error.message}`);
      return;
    }
    const cats = catRes.data ?? [];
    setCategories(cats);
    const c = {};
    (prodRes.data ?? []).forEach((p) => {
      c[p.category_slug] = (c[p.category_slug] || 0) + 1;
    });
    setCounts(c);
  };
  useEffect(() => {
    loadCategories();
  }, []);
  const sorted = useMemo(() => [...categories].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)), [categories]);
  const byId = useMemo(() => {
    const m = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);
  const childrenByParent = useMemo(() => {
    const m = {};
    for (const c of sorted) {
      const key = c.parent_id || "";
      if (!m[key]) m[key] = [];
      m[key].push(c);
    }
    return m;
  }, [sorted]);
  const roots = sorted.filter((c) => !c.parent_id);
  const siblingIndex = useMemo(() => {
    const m = {};
    for (const c of sorted) {
      const siblings = childrenByParent[c.parent_id || ""];
      const idx = siblings.findIndex((x) => x.id === c.id);
      m[c.id] = { siblings, idx };
    }
    return m;
  }, [sorted, childrenByParent]);
  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };
  const handleNameChange = (nameVal) => setForm((p) => ({ ...p, name: nameVal, slug: slugify(nameVal) }));
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const supabase = getSupabase();
    if (!supabase) {
      setError("Store database is not configured.");
      return;
    }
    const slug = form.slug.trim() || slugify(form.name);
    if (!form.name.trim() || !slug) {
      setError("Name and slug are required.");
      return;
    }
    const dup = categories.find((c) => c.slug === slug && c.id !== editingId);
    if (dup) {
      setError(`A category with slug "${slug}" already exists.`);
      return;
    }
    if (editingId && form.parent_id === editingId) {
      setError("A category cannot be its own parent.");
      return;
    }
    const payload = {
      name: form.name.trim(),
      slug,
      parent_id: form.parent_id || null,
      description: form.description.trim(),
      menu_group: form.menu_group,
      sort_order: Number(form.sort_order) || 100,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
      seo_focus_keyword: form.seo_focus_keyword.trim() || null,
      seo_social_title: form.seo_social_title.trim() || null,
      seo_social_description: form.seo_social_description.trim() || null
    };
    setLoading(true);
    if (editingId) {
      const { error: error2 } = await supabase.from("categories").update(payload).eq("id", editingId);
      if (error2) setError(`Update failed: ${error2.message}`);
      else {
        setMessage(`Category "${payload.name}" updated.`);
        resetForm();
        loadCategories();
      }
    } else {
      const { error: error2 } = await supabase.from("categories").insert({ ...payload, is_active: true });
      if (error2) setError(`Create failed: ${error2.message}`);
      else {
        setMessage(`Category "${payload.name}" created.`);
        resetForm();
        loadCategories();
      }
    }
    setLoading(false);
  };
  const toggleActive = async (cat) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const next = !cat.is_active;
    const { error: error2 } = await supabase.from("categories").update({ is_active: next }).eq("id", cat.id);
    if (error2) setError(`Could not update ${cat.name}: ${error2.message}`);
    else setMessage(`${cat.name} ${next ? "activated" : "deactivated"}.`);
    loadCategories();
  };
  const handleImageUpload = async (cat, file) => {
    if (!file) return;
    const supabase = getSupabase();
    if (!supabase) {
      setError("Storage is not configured.");
      return;
    }
    setMessage(`Uploading image for ${cat.name}\u2026`);
    try {
      const url = await uploadCategoryImage(file);
      const { error: error2 } = await supabase.from("categories").update({ image_url: url }).eq("id", cat.id);
      if (error2) throw error2;
      setMessage(`Image updated for ${cat.name}.`);
      loadCategories();
    } catch (err) {
      setError(`Image upload failed: ${err.message}`);
    }
  };
  const performDelete = async (cat, reassignToId) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setError(null);
    setMessage(null);
    if (reassignToId) {
      const { error: upErr } = await supabase.from("products").update({ category_id: reassignToId }).eq("category_id", cat.id);
      if (upErr) {
        setError(`Could not reassign products: ${upErr.message}`);
        return;
      }
      const { error: childErr } = await supabase.from("categories").update({ parent_id: reassignToId }).eq("parent_id", cat.id);
      if (childErr) {
        setError(`Could not reassign subcategories: ${childErr.message}`);
        return;
      }
    }
    const { error: error2 } = await supabase.from("categories").delete().eq("id", cat.id);
    if (error2) {
      setError(`Delete failed: ${error2.message}`);
      return;
    }
    setMessage(reassignToId ? `Category "${cat.name}" deleted; its products and subcategories were moved.` : `Category "${cat.name}" deleted.`);
    if (editingId === cat.id) resetForm();
    setPendingDelete(null);
    setReassignTo("");
    loadCategories();
  };
  const handleDelete = (cat) => {
    setError(null);
    setMessage(null);
    const productCount = counts[cat.slug] || 0;
    const hasChildren = categories.some((c) => c.parent_id === cat.id);
    if (productCount > 0 || hasChildren) {
      setReassignTo("");
      setPendingDelete(cat);
      return;
    }
    if (!window.confirm(`Delete category "${cat.name}"? This cannot be undone.`)) return;
    void performDelete(cat, null);
  };
  const move = async (cat, dir) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const siblings = sorted.filter((c) => c.parent_id === cat.parent_id);
    const idx = siblings.findIndex((c) => c.id === cat.id);
    const swap = siblings[idx + dir];
    if (!swap) return;
    await supabase.from("categories").update({ sort_order: swap.sort_order }).eq("id", cat.id);
    await supabase.from("categories").update({ sort_order: cat.sort_order }).eq("id", swap.id);
    loadCategories();
  };
  const startEdit = (cat) => {
    setEditingId(cat.id);
    setForm({
      name: cat.name,
      slug: cat.slug,
      parent_id: cat.parent_id || "",
      description: cat.description || "",
      menu_group: cat.menu_group || "use",
      sort_order: String(cat.sort_order),
      seo_title: cat.seo_title || "",
      seo_description: cat.seo_description || "",
      seo_focus_keyword: cat.seo_focus_keyword || "",
      seo_social_title: cat.seo_social_title || "",
      seo_social_description: cat.seo_social_description || ""
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const parentOptions = roots.filter((c) => c.id !== editingId);
  return /* @__PURE__ */ jsxs(AdminLayout, { title: "Product Categories", subtitle: "Create, edit, reorder and manage departments, subcategories and SEO", children: [
    message && /* @__PURE__ */ jsx("div", { className: "mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep", children: message }),
    error && /* @__PURE__ */ jsx("div", { className: "mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error", children: error }),
    /* @__PURE__ */ jsxs("div", { className: "grid gap-8 lg:grid-cols-[1fr_380px]", children: [
      /* @__PURE__ */ jsxs("div", { className: "overflow-hidden rounded-xl border border-line bg-card shadow-xs", children: [
        /* @__PURE__ */ jsx("div", { className: "border-b border-line bg-mist px-5 py-3", children: /* @__PURE__ */ jsxs("h2", { className: "font-display text-sm font-bold text-ink", children: [
          "Categories (",
          categories.length,
          ")"
        ] }) }),
        /* @__PURE__ */ jsxs("table", { className: "w-full text-left text-xs", children: [
          /* @__PURE__ */ jsx("thead", { className: "border-b border-line text-[11px] font-extrabold uppercase text-muted", children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Name & Slug" }),
            /* @__PURE__ */ jsx("th", { className: "px-3 py-3", children: "Parent" }),
            /* @__PURE__ */ jsx("th", { className: "px-3 py-3", children: "Products" }),
            /* @__PURE__ */ jsx("th", { className: "px-3 py-3", children: "Status" }),
            /* @__PURE__ */ jsx("th", { className: "px-3 py-3 text-right", children: "Actions" })
          ] }) }),
          /* @__PURE__ */ jsx("tbody", { className: "divide-y divide-line", children: sorted.map((c) => {
            const parent = byId[c.parent_id || ""];
            const siblings = childrenByParent[c.parent_id || ""] || [];
            const idx = siblingIndex[c.id]?.idx ?? -1;
            return /* @__PURE__ */ jsxs("tr", { className: `hover:bg-mist/40 ${c.parent_id ? "bg-mist/20" : ""}`, children: [
              /* @__PURE__ */ jsx("td", { className: "px-4 py-3", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                /* @__PURE__ */ jsx("div", { className: "h-10 w-10 shrink-0 overflow-hidden rounded border border-line bg-mist", children: c.image_url ? /* @__PURE__ */ jsx("img", { src: c.image_url, alt: c.name, className: "h-full w-full object-cover" }) : /* @__PURE__ */ jsx("div", { className: "grid h-full w-full place-items-center text-muted", children: /* @__PURE__ */ jsx(ImageIcon, { className: "h-4 w-4" }) }) }),
                /* @__PURE__ */ jsxs("div", { children: [
                  /* @__PURE__ */ jsxs("p", { className: "font-bold text-ink", children: [
                    c.parent_id ? "\u21B3 " : "",
                    c.name
                  ] }),
                  /* @__PURE__ */ jsx("p", { className: "text-[11px] text-muted", children: c.slug })
                ] })
              ] }) }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-3 text-[11px] text-muted", children: parent?.name || "\u2014" }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-3 font-mono font-bold text-ink", children: counts[c.slug] || 0 }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-3", children: /* @__PURE__ */ jsx("span", { className: `rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${c.is_active ? "bg-mint text-tealdeep" : "bg-mist text-muted"}`, children: c.is_active ? "Active" : "Disabled" }) }),
              /* @__PURE__ */ jsx("td", { className: "px-3 py-3", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-end gap-1", children: [
                /* @__PURE__ */ jsx("button", { type: "button", onClick: () => move(c, -1), disabled: idx === 0, title: "Move up", className: "rounded p-1 text-muted hover:text-teal disabled:opacity-30", children: /* @__PURE__ */ jsx(ArrowUp, { className: "h-3.5 w-3.5" }) }),
                /* @__PURE__ */ jsx("button", { type: "button", onClick: () => move(c, 1), disabled: idx === siblings.length - 1, title: "Move down", className: "rounded p-1 text-muted hover:text-teal disabled:opacity-30", children: /* @__PURE__ */ jsx(ArrowDown, { className: "h-3.5 w-3.5" }) }),
                /* @__PURE__ */ jsx("button", { type: "button", onClick: () => startEdit(c), title: "Edit", className: "rounded p-1 text-muted hover:text-primary", children: /* @__PURE__ */ jsx(Pencil, { className: "h-3.5 w-3.5" }) }),
                /* @__PURE__ */ jsx(Link, { to: `/admin/products/new?category=${c.slug}`, title: "Add product to this category", className: "rounded p-1 text-muted hover:text-teal", children: /* @__PURE__ */ jsx(Plus, { className: "h-3.5 w-3.5" }) }),
                /* @__PURE__ */ jsx("button", { type: "button", onClick: () => toggleActive(c), title: "Toggle active", children: c.is_active ? /* @__PURE__ */ jsx(ToggleRight, { className: "h-5 w-5 text-teal" }) : /* @__PURE__ */ jsx(ToggleLeft, { className: "h-5 w-5 text-muted" }) }),
                /* @__PURE__ */ jsxs("label", { className: "cursor-pointer rounded border border-line bg-mist px-2 py-1 text-[10px] font-bold text-ink hover:border-teal hover:text-teal", title: "Upload image", children: [
                  "Upload",
                  /* @__PURE__ */ jsx("input", { type: "file", accept: "image/*", className: "hidden", onChange: (e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(c, f);
                    e.target.value = "";
                  } })
                ] }),
                /* @__PURE__ */ jsx("button", { type: "button", onClick: () => handleDelete(c), title: "Delete", className: "rounded p-1 text-error hover:bg-error/10", children: /* @__PURE__ */ jsx(Trash2, { className: "h-3.5 w-3.5" }) })
              ] }) })
            ] }, c.id);
          }) })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "h-fit rounded-xl border border-line bg-card p-6 shadow-xs", children: [
        /* @__PURE__ */ jsxs("h2", { className: "font-display text-sm font-bold text-ink flex items-center gap-2", children: [
          /* @__PURE__ */ jsx(Layers, { className: "h-4 w-4 text-teal" }),
          " ",
          editingId ? "Edit Category" : "Add New Category",
          editingId && /* @__PURE__ */ jsxs("button", { type: "button", onClick: resetForm, className: "ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-muted hover:text-error", children: [
            /* @__PURE__ */ jsx(X, { className: "h-3.5 w-3.5" }),
            "Cancel"
          ] })
        ] }),
        /* @__PURE__ */ jsxs("form", { onSubmit: handleSubmit, className: "mt-4 space-y-4", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Category Name *" }),
            /* @__PURE__ */ jsx("input", { type: "text", required: true, value: form.name, onChange: (e) => handleNameChange(e.target.value), placeholder: "e.g. Gaming Laptops", className: "input mt-1.5 w-full text-xs font-bold" })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "URL Slug *" }),
            /* @__PURE__ */ jsx("input", { type: "text", required: true, value: form.slug, onChange: (e) => setForm({ ...form, slug: e.target.value }), placeholder: "gaming-laptops", className: "input mt-1.5 w-full text-xs" })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Parent Category (optional)" }),
            /* @__PURE__ */ jsxs("select", { value: form.parent_id, onChange: (e) => setForm({ ...form, parent_id: e.target.value }), className: "input mt-1.5 w-full text-xs font-bold", children: [
              /* @__PURE__ */ jsx("option", { value: "", children: "\u2014 None (top-level department) \u2014" }),
              parentOptions.map((p) => /* @__PURE__ */ jsx("option", { value: p.id, children: p.name }, p.id))
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Menu Group *" }),
            /* @__PURE__ */ jsxs("select", { value: form.menu_group, onChange: (e) => setForm({ ...form, menu_group: e.target.value }), className: "input mt-1.5 w-full text-xs font-bold", children: [
              /* @__PURE__ */ jsx("option", { value: "laptops", children: "Laptops" }),
              /* @__PURE__ */ jsx("option", { value: "use", children: "Shop by Use (Business, Gaming, Student)" }),
              /* @__PURE__ */ jsx("option", { value: "accessories", children: "Computer Accessories" })
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Sort Order" }),
            /* @__PURE__ */ jsx("input", { type: "number", value: form.sort_order, onChange: (e) => setForm({ ...form, sort_order: e.target.value }), className: "input mt-1.5 w-full text-xs" })
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Description" }),
            /* @__PURE__ */ jsx("input", { type: "text", value: form.description, onChange: (e) => setForm({ ...form, description: e.target.value }), placeholder: "Brief category summary", className: "input mt-1.5 w-full text-xs" })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "border-t border-line pt-4", children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display text-xs font-bold uppercase tracking-wider text-muted mb-3", children: "SEO Settings" }),
            /* @__PURE__ */ jsxs("div", { className: "grid gap-4", children: [
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "SEO Title" }),
                /* @__PURE__ */ jsx("input", { type: "text", value: form.seo_title, onChange: (e) => setForm({ ...form, seo_title: e.target.value }), placeholder: "SEO title (max 60 chars)", className: "input mt-1.5 w-full text-xs" })
              ] }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "SEO Description" }),
                /* @__PURE__ */ jsx("input", { type: "text", value: form.seo_description, onChange: (e) => setForm({ ...form, seo_description: e.target.value }), placeholder: "Meta description (max 160 chars)", className: "input mt-1.5 w-full text-xs" })
              ] }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Focus Keyword" }),
                /* @__PURE__ */ jsx("input", { type: "text", value: form.seo_focus_keyword, onChange: (e) => setForm({ ...form, seo_focus_keyword: e.target.value }), placeholder: "laptops Kenya", className: "input mt-1.5 w-full text-xs" })
              ] }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Social Title" }),
                /* @__PURE__ */ jsx("input", { type: "text", value: form.seo_social_title, onChange: (e) => setForm({ ...form, seo_social_title: e.target.value }), placeholder: "Open Graph title", className: "input mt-1.5 w-full text-xs" })
              ] }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("label", { className: "block text-xs font-bold text-muted", children: "Social Description" }),
                /* @__PURE__ */ jsx("input", { type: "text", value: form.seo_social_description, onChange: (e) => setForm({ ...form, seo_social_description: e.target.value }), placeholder: "Open Graph description", className: "input mt-1.5 w-full text-xs" })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs("button", { type: "submit", disabled: loading, className: "btn btn-emerald w-full !h-10 text-xs font-bold shadow-xs disabled:opacity-50", children: [
            editingId ? /* @__PURE__ */ jsx(Pencil, { className: "h-4 w-4" }) : /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" }),
            " ",
            editingId ? "Save Changes" : "Create Category"
          ] })
        ] })
      ] })
    ] }),
    pendingDelete && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 grid place-items-center bg-black/40 p-4", role: "dialog", "aria-modal": "true", children: /* @__PURE__ */ jsxs("div", { className: "w-full max-w-md rounded-xl border border-line bg-card p-5 shadow-xl", children: [
      /* @__PURE__ */ jsxs("h3", { className: "font-display text-base font-extrabold text-ink", children: [
        "Delete \u201C",
        pendingDelete.name,
        "\u201D?"
      ] }),
      /* @__PURE__ */ jsxs("p", { className: "mt-1 text-xs text-muted", children: [
        "This category has ",
        counts[pendingDelete.slug] || 0,
        " product(s) and/or subcategories. Choose a destination to move them to, then the empty category will be deleted."
      ] }),
      /* @__PURE__ */ jsxs("label", { className: "mt-4 block", children: [
        /* @__PURE__ */ jsx("span", { className: "text-[11px] font-bold uppercase text-muted", children: "Move products & subcategories to" }),
        /* @__PURE__ */ jsxs("select", { value: reassignTo, onChange: (e) => setReassignTo(e.target.value), className: "input mt-1.5 w-full text-xs font-bold", children: [
          /* @__PURE__ */ jsx("option", { value: "", children: "Select a destination\u2026" }),
          categories.filter((x) => x.id !== pendingDelete.id && x.parent_id !== pendingDelete.id).map((x) => /* @__PURE__ */ jsx("option", { value: x.id, children: x.name }, x.id))
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "mt-5 flex justify-end gap-2", children: [
        /* @__PURE__ */ jsx("button", { type: "button", onClick: () => {
          setPendingDelete(null);
          setReassignTo("");
        }, className: "btn btn-outline !h-9 text-xs font-bold", children: "Cancel" }),
        /* @__PURE__ */ jsx("button", { type: "button", disabled: !reassignTo, onClick: () => void performDelete(pendingDelete, reassignTo), className: "btn btn-primary !h-9 text-xs font-bold disabled:opacity-50", children: "Reassign & Delete" })
      ] })
    ] }) })
  ] });
}
export {
  AdminCategories as default
};
//# sourceMappingURL=cat.js.map
