import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import { getSupabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import { formatKES, slugify } from "@/lib/commerce";
import { Plus, Search, Edit, Trash2, Eye, CheckCircle2, ShieldCheck, RefreshCw, Upload, FileText, XCircle, Undo2 } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { generateProductSeo } from "@/lib/productSeo";
const PLACEHOLDER = "/images/products/laptop-placeholder.svg";
const STATUS_OPTIONS = [
  { value: "draft", label: "Draft", color: "bg-mist text-muted" },
  { value: "pending_approval", label: "Pending Approval", color: "bg-amber/15 text-amberdeep" },
  { value: "approved", label: "Approved", color: "bg-teal/15 text-tealdeep" },
  { value: "published", label: "Published", color: "bg-mint text-tealdeep" },
  { value: "rejected", label: "Rejected", color: "bg-error/15 text-error" },
  { value: "archived", label: "Archived", color: "bg-line text-muted" }
];
function AdminProducts() {
  const { user, logout } = useAuthStore();
  const isOwner = user?.role === "owner";
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(/* @__PURE__ */ new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkField, setBulkField] = useState("price");
  const [bulkValue, setBulkValue] = useState("");
  const [csvModal, setCsvModal] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [csvPreview, setCsvPreview] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);
  const [csvImporting, setCsvImporting] = useState(false);
  const [quickStockId, setQuickStockId] = useState(null);
  const [quickStockDelta, setQuickStockDelta] = useState(0);
  const handleQuickStock = async (productId, delta) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setLoading(true);
    try {
      const { error } = await supabase.rpc("adjust_stock", {
        p_product_id: productId,
        p_bucket: "owned",
        p_delta: delta,
        p_notes: delta > 0 ? "Quick stock add" : "Quick stock remove"
      });
      if (error) throw error;
      setQuickStockId(null);
      setQuickStockDelta(0);
      await loadProducts();
      setMessage(`Stock adjusted by ${delta > 0 ? "+" : ""}${delta}.`);
    } catch (err) {
      setMessage(`Stock adjustment failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  const loadProducts = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("products").select(`
          id, slug, name, model, description, category_id, brand_id,
          selling_price, comparison_price, laptop_condition, publication_status,
          featured, created_at, updated_at, deleted_at,
          processor_manufacturer, processor_model, processor_generation,
          ram, ram_type, storage_capacity, storage_type,
          screen_size, screen_resolution, graphics, operating_system,
          warranty, battery_condition, keyboard_layout, weight, colour,
          seo_title, seo_description, seo_focus_keyword,
          seo_secondary_keywords, seo_social_title, seo_social_description,
          categories(name),
          brands(name),
          inventory_balances(owned_qty, supplier_qty, reserved_qty),
          product_images(url, is_primary, sort_order)
        `).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      if (data) {
        setProducts(
          data.map((p) => ({
            id: p.id,
            slug: p.slug,
            name: p.name,
            model: p.model,
            description: p.description,
            category_id: p.category_id,
            brand_id: p.brand_id,
            selling_price: Number(p.selling_price),
            comparison_price: p.comparison_price ? Number(p.comparison_price) : null,
            laptop_condition: p.laptop_condition,
            publication_status: p.publication_status,
            featured: p.featured,
            created_at: p.created_at,
            updated_at: p.updated_at,
            deleted_at: p.deleted_at,
            category_name: p.categories?.name || null,
            brand_name: p.brands?.name || null,
            owned_available: Math.max(0, (p.inventory_balances?.[0]?.owned_qty || 0) - (p.inventory_balances?.[0]?.reserved_qty || 0)),
            supplier_available: Math.max(0, (p.inventory_balances?.[0]?.supplier_qty || 0) - (p.inventory_balances?.[0]?.supplier_reserved_qty || 0)),
            image_url: p.product_images?.filter((img) => img.is_primary).sort((a, b) => a.sort_order - b.sort_order)[0]?.url || p.product_images?.[0]?.url || null,
            processor_manufacturer: p.processor_manufacturer,
            processor_model: p.processor_model,
            processor_generation: p.processor_generation,
            ram: p.ram,
            ram_type: p.ram_type,
            storage_capacity: p.storage_capacity,
            storage_type: p.storage_type,
            screen_size: p.screen_size,
            screen_resolution: p.screen_resolution,
            graphics: p.graphics,
            operating_system: p.operating_system,
            warranty: p.warranty,
            battery_condition: p.battery_condition,
            keyboard_layout: p.keyboard_layout,
            weight: p.weight,
            colour: p.colour,
            seo_title: p.seo_title,
            seo_description: p.seo_description,
            seo_focus_keyword: p.seo_focus_keyword,
            seo_secondary_keywords: p.seo_secondary_keywords,
            seo_social_title: p.seo_social_title,
            seo_social_description: p.seo_social_description
          }))
        );
      }
    } catch (err) {
      setMessage(`Error loading products: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadProducts();
  }, []);
  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    const selectable = filtered.filter((product) => !product.deleted_at);
    if (selected.size === selectable.length) {
      setSelected(/* @__PURE__ */ new Set());
    } else {
      setSelected(new Set(selectable.map((product) => product.id)));
    }
  };
  const filtered = products.filter((p) => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.slug.toLowerCase().includes(search.toLowerCase()) || p.brand_name && p.brand_name.toLowerCase().includes(search.toLowerCase()) || p.category_name && p.category_name.toLowerCase().includes(search.toLowerCase());
    const showRemoved = statusFilter === "removed";
    const matchRemoval = showRemoved ? Boolean(p.deleted_at) : !p.deleted_at;
    const matchStatus = statusFilter === "all" || showRemoved || p.publication_status === statusFilter;
    return matchSearch && matchStatus && matchRemoval;
  });
  const handleArchive = async (id, name) => {
    if (!isOwner) {
      setMessage("Only the Owner can remove a product from the storefront.");
      return;
    }
    if (!window.confirm(`Remove "${name}" from the storefront? It will stop showing and selling, while existing order history is kept. You can restore it later.`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { error } = await supabase.from("products").update({ deleted_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", id);
      if (error) throw error;
      setSelected((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      setMessage(`"${name}" was removed from the storefront. Its order history is preserved.`);
      await loadProducts();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
  };
  const handleRestore = async (id, name) => {
    if (!isOwner) return;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { error } = await supabase.from("products").update({ deleted_at: null }).eq("id", id);
      if (error) throw error;
      setMessage(`"${name}" restored to active products. Review its publication status before making it available for sale.`);
      await loadProducts();
    } catch (error) {
      setMessage(`Could not restore product: ${error.message}`);
    }
  };
  const handlePublish = async (id, name) => {
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { error } = await supabase.rpc("decide_product", { p_id: id, p_decision: "published", p_note: "Published from admin panel" });
      if (error) throw error;
      setMessage(`"${name}" published.`);
      loadProducts();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
  };
  const handleApprove = async (id, name) => {
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { error } = await supabase.rpc("decide_product", { p_id: id, p_decision: "approved", p_note: "Approved from admin panel" });
      if (error) throw error;
      setMessage(`"${name}" approved.`);
      loadProducts();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    }
  };
  const handleBulkSave = async (e) => {
    e.preventDefault();
    if (selected.size === 0) return;
    const supabase = getSupabase();
    if (!supabase) return;
    if (bulkField === "archive" && !isOwner) {
      setMessage("Only the Owner can remove products from the storefront.");
      return;
    }
    setLoading(true);
    const ids = Array.from(selected);
    try {
      let update = {};
      if (bulkField === "price") {
        const price = Number(bulkValue);
        if (!Number.isFinite(price) || price < 0) throw new Error("Invalid price");
        update = { selling_price: price };
      } else if (bulkField === "status") {
        update = { publication_status: bulkValue };
      } else if (bulkField === "archive") {
        update = { deleted_at: (/* @__PURE__ */ new Date()).toISOString() };
      }
      const { error } = await supabase.from("products").update(update).in("id", ids);
      if (error) throw error;
      setMessage(`Bulk update applied to ${ids.length} product(s).`);
      setSelected(/* @__PURE__ */ new Set());
      setBulkModal(false);
      loadProducts();
    } catch (err) {
      setMessage(`Bulk update error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    if (!isOwner) {
      setMessage("Only the Owner can delete products.");
      return;
    }
    const names = products.filter((p) => selected.has(p.id)).map((p) => p.name).join(", ");
    if (!window.confirm(`Delete ${selected.size} product(s): ${names}? This removes them from the storefront but keeps order history.`)) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setLoading(true);
    const ids = Array.from(selected);
    try {
      const { error } = await supabase.from("products").update({ deleted_at: (/* @__PURE__ */ new Date()).toISOString() }).in("id", ids);
      if (error) throw error;
      setMessage(`${ids.length} product(s) removed from the storefront. Order history is preserved.`);
      setSelected(/* @__PURE__ */ new Set());
      loadProducts();
    } catch (err) {
      setMessage(`Bulk delete error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  const exportCsv = () => {
    const rows = filtered.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      model: p.model || "",
      category: p.category_name || "",
      brand: p.brand_name || "",
      selling_price: p.selling_price,
      comparison_price: p.comparison_price || "",
      condition: p.laptop_condition,
      publication_status: p.publication_status,
      owned_available: p.owned_available,
      supplier_available: p.supplier_available,
      image_url: p.image_url || "",
      image_url_2: p.images?.slice(1, 2)?.[0]?.toString() || "",
      image_url_3: p.images?.slice(2, 3)?.[0]?.toString() || "",
      processor_manufacturer: p.processor_manufacturer || "",
      processor_model: p.processor_model || "",
      processor_generation: p.processor_generation || "",
      ram: p.ram || "",
      ram_type: p.ram_type || "",
      storage_capacity: p.storage_capacity || "",
      storage_type: p.storage_type || "",
      screen_size: p.screen_size || "",
      screen_resolution: p.screen_resolution || "",
      graphics: p.graphics || "",
      operating_system: p.operating_system || "",
      warranty: p.warranty || "",
      battery_condition: p.battery_condition || "",
      keyboard_layout: p.keyboard_layout || "",
      weight: p.weight || "",
      colour: p.colour || "",
      seo_title: p.seo_title || "",
      seo_description: p.seo_description || "",
      seo_focus_keyword: p.seo_focus_keyword || "",
      seo_secondary_keywords: p.seo_secondary_keywords || "",
      seo_social_title: p.seo_social_title || "",
      seo_social_description: p.seo_social_description || ""
    }));
    downloadCsv(`OREMITECH_products_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, rows);
    setMessage("Product CSV exported.");
  };
  const downloadSampleCsv = () => {
    const sampleRows = [
      {
        name: "HP EliteBook 840 G8",
        slug: "hp-elitebook-840-g8",
        category: "Laptops",
        brand: "HP",
        model: "EliteBook 840 G8",
        selling_price: "85000",
        comparison_price: "95000",
        condition: "refurbished",
        description: "Core i7 11th Gen, 16GB RAM, 512GB SSD, 14-inch FHD, Windows 11 Pro",
        processor_manufacturer: "Intel",
        processor_model: "Core i7 11th Gen",
        processor_generation: "11th Gen",
        ram: "16GB",
        ram_type: "DDR4",
        storage_capacity: "512GB",
        storage_type: "SSD",
        screen_size: "14-inch FHD",
        screen_resolution: "1920x1080",
        graphics: "Integrated Intel Iris Xe",
        operating_system: "Windows 11 Pro",
        warranty: "6 months",
        battery_condition: "Healthy (100%)",
        keyboard_layout: "Standard QWERTY",
        weight: "1.4 kg",
        colour: "Silver",
        initial_stock: "1",
        image_url: "https://example.com/images/hp-elitebook-840-g8.jpg",
        image_url_2: "",
        image_url_3: "",
        seo_title: "",
        seo_description: "",
        seo_focus_keyword: "",
        seo_secondary_keywords: "",
        seo_social_title: "",
        seo_social_description: ""
      },
      {
        name: "Dell Latitude 5430",
        slug: "dell-latitude-5430",
        category: "Business Laptops",
        brand: "Dell",
        model: "Latitude 5430",
        selling_price: "72000",
        comparison_price: "",
        condition: "used_excellent",
        description: "Core i5 12th Gen, 8GB RAM, 256GB SSD, 14-inch FHD, Windows 10 Pro",
        processor_manufacturer: "Intel",
        processor_model: "Core i5 12th Gen",
        processor_generation: "12th Gen",
        ram: "8GB",
        ram_type: "DDR4",
        storage_capacity: "256GB",
        storage_type: "SSD",
        screen_size: "14-inch FHD",
        screen_resolution: "1920x1080",
        graphics: "Integrated Intel Iris Xe",
        operating_system: "Windows 10 Pro",
        warranty: "3 months",
        battery_condition: "Good (85%)",
        keyboard_layout: "Standard QWERTY",
        weight: "1.37 kg",
        colour: "Grey",
        initial_stock: "1",
        image_url: "https://example.com/images/dell-latitude-5430.jpg",
        image_url_2: "",
        image_url_3: "",
        seo_title: "",
        seo_description: "",
        seo_focus_keyword: "",
        seo_secondary_keywords: "",
        seo_social_title: "",
        seo_social_description: ""
      },
      {
        name: "Apple MacBook Pro M1",
        slug: "apple-macbook-pro-m1",
        category: "Laptops",
        brand: "Apple",
        model: "MacBook Pro M1",
        selling_price: "110000",
        comparison_price: "135000",
        condition: "open_box",
        description: "Apple M1 chip, 8GB RAM, 256GB SSD, 13.3-inch Retina, macOS",
        processor_manufacturer: "Apple",
        processor_model: "M1",
        processor_generation: "M1",
        ram: "8GB",
        ram_type: "Unified Memory",
        storage_capacity: "256GB",
        storage_type: "SSD",
        screen_size: "13.3-inch Retina",
        screen_resolution: "2560x1600",
        graphics: "Apple M1 8-core GPU",
        operating_system: "macOS",
        warranty: "3 months",
        battery_condition: "Excellent (95%)",
        keyboard_layout: "Standard QWERTY (US)",
        weight: "1.4 kg",
        colour: "Space Grey",
        initial_stock: "1",
        image_url: "https://example.com/images/apple-macbook-pro-m1.jpg",
        image_url_2: "",
        image_url_3: "",
        seo_title: "",
        seo_description: "",
        seo_focus_keyword: "",
        seo_secondary_keywords: "",
        seo_social_title: "",
        seo_social_description: ""
      }
    ];
    downloadCsv("OREMITECH_sample_products_template.csv", sampleRows);
    setMessage("Sample CSV template downloaded. Use it as a format reference for bulk import.");
  };
  const parseCsv = (text) => {
    const records = [];
    let record = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const character = text[i];
      if (character === '"') {
        if (quoted && text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = !quoted;
      } else if (character === "," && !quoted) {
        record.push(cell.trim());
        cell = "";
      } else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && text[i + 1] === "\n") i += 1;
        record.push(cell.trim());
        if (record.some((value) => value !== "")) records.push(record);
        record = [];
        cell = "";
      } else cell += character;
    }
    record.push(cell.trim());
    if (record.some((value) => value !== "")) records.push(record);
    if (records.length < 2) return [];
    const headers = records[0].map((header) => header.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s-]+/g, "_"));
    return records.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ""])));
  };
  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result;
      const parsed = parseCsv(text).map((row) => {
        const seo = generateProductSeo({
          name: row.name || "",
          model: row.model,
          brand: row.brand,
          condition: row.condition,
          processor: row.processor_model,
          ram: row.ram,
          storage: row.storage_capacity,
          category: row.category,
          warranty: row.warranty
        });
        return {
          ...row,
          slug: row.slug || seo.slug,
          seo_title: row.seo_title || seo.seo_title,
          seo_description: row.seo_description || seo.seo_description,
          seo_focus_keyword: row.seo_focus_keyword || seo.seo_focus_keyword,
          seo_secondary_keywords: row.seo_secondary_keywords || seo.seo_secondary_keywords,
          seo_social_title: row.seo_social_title || seo.seo_social_title,
          seo_social_description: row.seo_social_description || seo.seo_social_description
        };
      });
      setCsvPreview(parsed);
      setCsvErrors(validateCsvRows(parsed));
    };
    reader.readAsText(file);
  };
  const updateCsvField = (index, field, value) => {
    const next = csvPreview.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row);
    setCsvPreview(next);
    setCsvErrors(validateCsvRows(next));
  };
  const validateCsvRows = (rows) => {
    const errors = [];
    rows.forEach((row, index) => {
      if (!row.name) errors.push(`Row ${index + 2}: Missing product name`);
      if (!row.selling_price || !Number.isFinite(Number(row.selling_price)) || Number(row.selling_price) <= 0) errors.push(`Row ${index + 2}: Enter a valid selling price greater than zero`);
      if (!row.category) errors.push(`Row ${index + 2}: Missing product category`);
      if ((row.seo_title || "").length > 60) errors.push(`Row ${index + 2}: SEO title must be 60 characters or less`);
      if ((row.seo_description || "").length > 160) errors.push(`Row ${index + 2}: SEO description must be 160 characters or less`);
      if (!row.slug?.trim()) errors.push(`Row ${index + 2}: Add a URL slug`);
      if (row.initial_stock && (!Number.isInteger(Number(row.initial_stock)) || Number(row.initial_stock) < 0)) errors.push(`Row ${index + 2}: Initial stock must be a whole number of zero or more`);
      if (row.comparison_price && (!Number.isFinite(Number(row.comparison_price)) || Number(row.comparison_price) <= Number(row.selling_price))) {
        errors.push(`Row ${index + 2}: Comparison price must be greater than the selling price`);
      }
    });
    return errors;
  };
  const handleCsvImport = async () => {
    if (!csvFile || csvPreview.length === 0 || csvErrors.length > 0) return;
    const supabase = getSupabase();
    if (!supabase) return;
    setCsvImporting(true);
    try {
      const [catRes, brandRes] = await Promise.all([
        supabase.from("categories").select("id, name, slug"),
        supabase.from("brands").select("id, name, slug")
      ]);
      if (catRes.error) throw catRes.error;
      if (brandRes.error) throw brandRes.error;
      const categories = catRes.data ?? [];
      const brands = brandRes.data ?? [];
      const slugsToCheck = csvPreview.map((r) => r.slug || slugify(r.name || "")).filter(Boolean);
      const { data: existingProducts } = await supabase.from("products").select("slug").in("slug", slugsToCheck);
      const existingSlugs = new Set((existingProducts ?? []).map((p) => p.slug));
      const successes = [];
      const failures = [];
      const skipped = [];
      for (const row of csvPreview) {
        const catName = row.category || "";
        const brandName = row.brand || "";
        const cat = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase() || c.slug === catName.toLowerCase());
        const brand = brands.find((b) => b.name.toLowerCase() === brandName.toLowerCase() || b.slug === brandName.toLowerCase());
        if (!cat) {
          failures.push(`${row.name || "unknown"}: Category "${catName}" not found`);
          continue;
        }
        if (brandName && !brand) {
          failures.push(`${row.name}: Brand "${brandName}" was not found. Choose an existing brand or leave the brand blank.`);
          continue;
        }
        const slug = row.slug || slugify(row.name || "");
        const sellingPrice = Number(row.selling_price || 0);
        const comparisonPrice = row.comparison_price ? Number(row.comparison_price) : null;
        if (comparisonPrice !== null && (!Number.isFinite(comparisonPrice) || comparisonPrice <= sellingPrice)) {
          failures.push(`${row.name}: Comparison price must be greater than the selling price.`);
          continue;
        }
        if (existingSlugs.has(slug)) {
          skipped.push(`${row.name} (slug: ${slug}) \u2014 already exists`);
          continue;
        }
        const { data: product, error } = await supabase.from("products").insert({
          slug,
          name: row.name,
          model: row.model || null,
          description: row.description || "",
          category_id: cat.id,
          brand_id: brand?.id || null,
          selling_price: sellingPrice,
          comparison_price: comparisonPrice,
          laptop_condition: row.condition || "unspecified",
          processor_manufacturer: row.processor_manufacturer || null,
          processor_model: row.processor_model || null,
          processor_generation: row.processor_generation || null,
          ram: row.ram || null,
          ram_type: row.ram_type || null,
          storage_capacity: row.storage_capacity || null,
          storage_type: row.storage_type || null,
          screen_size: row.screen_size || null,
          screen_resolution: row.screen_resolution || null,
          graphics: row.graphics || null,
          operating_system: row.operating_system || null,
          warranty: row.warranty || null,
          battery_condition: row.battery_condition || null,
          keyboard_layout: row.keyboard_layout || null,
          weight: row.weight || null,
          colour: row.colour || null,
          seo_title: row.seo_title || null,
          seo_description: row.seo_description || null,
          seo_focus_keyword: row.seo_focus_keyword || null,
          seo_secondary_keywords: row.seo_secondary_keywords || null,
          seo_social_title: row.seo_social_title || null,
          seo_social_description: row.seo_social_description || null,
          publication_status: "draft"
        }).select("id").single();
        if (error) {
          failures.push(`${row.name}: ${error.message}`);
        } else {
          existingSlugs.add(slug);
          const initialStock = Number(row.initial_stock || 0);
          if (initialStock > 0) {
            const { error: stockError } = await supabase.rpc("adjust_stock", {
              p_product_id: product.id,
              p_bucket: "owned",
              p_delta: Math.floor(initialStock),
              p_notes: "Initial stock from product CSV import"
            });
            if (stockError) {
              failures.push(`${row.name}: Product created as a draft, but initial stock was not added: ${stockError.message}`);
              continue;
            }
          }
          successes.push(row.name);
        }
      }
      setCsvImporting(false);
      setCsvModal(false);
      setCsvFile(null);
      setCsvPreview([]);
      setCsvErrors([]);
      loadProducts();
      const parts = [];
      if (successes.length) parts.push(`Imported ${successes.length} product(s) as drafts`);
      if (skipped.length) parts.push(`Skipped ${skipped.length} existing product(s): ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? " \u2026" : ""}`);
      if (failures.length) parts.push(`${failures.length} row(s) failed: ${failures.slice(0, 3).join(" \u2022 ")}`);
      setMessage(parts.join(". ") + ". Review products, inspection, and publication before they go live.");
    } catch (err) {
      setCsvImporting(false);
      setMessage(`CSV import error: ${err.message}`);
    }
  };
  const statusLabel = (status) => {
    const opt = STATUS_OPTIONS.find((o) => o.value === status);
    return opt ? /* @__PURE__ */ jsx("span", { className: `rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${opt.color}`, children: opt.label }) : /* @__PURE__ */ jsx("span", { className: "text-[10px] text-muted", children: status });
  };
  return /* @__PURE__ */ jsxs(
    AdminLayout,
    {
      title: "Product Catalogue Management",
      subtitle: "Create, edit, approve, publish, and archive products. Staff roles per RLS policy.",
      actions: /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: () => {
              setCsvFile(null);
              setCsvPreview([]);
              setCsvErrors([]);
              setCsvModal(true);
            },
            className: "btn btn-emerald !h-9 gap-1.5 text-xs font-bold",
            children: [
              /* @__PURE__ */ jsx(Upload, { className: "h-3.5 w-3.5" }),
              " Import CSV"
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: downloadSampleCsv,
            className: "btn btn-emerald !h-9 gap-1.5 text-xs font-bold",
            children: [
              /* @__PURE__ */ jsx(FileText, { className: "h-3.5 w-3.5" }),
              " Download Template"
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: exportCsv,
            className: "btn btn-emerald !h-9 gap-1.5 text-xs font-bold",
            children: [
              /* @__PURE__ */ jsx(RefreshCw, { className: "h-3.5 w-3.5" }),
              " Export CSV"
            ]
          }
        ),
        /* @__PURE__ */ jsxs(Link, { to: "/admin/products/new", className: "btn btn-emerald !h-9 text-xs font-bold shadow-xs", children: [
          /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" }),
          " Add Product"
        ] })
      ] }),
      children: [
        message && /* @__PURE__ */ jsxs("div", { className: "mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between", children: [
          /* @__PURE__ */ jsx("span", { children: message }),
          /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setMessage(null), className: "text-muted hover:text-ink", children: "\u2715" })
        ] }),
        selected.size > 0 && /* @__PURE__ */ jsxs("div", { className: "mb-4 rounded-xl border border-teal/30 bg-mint/50 p-3 flex items-center justify-between gap-3", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-xs font-bold text-tealdeep", children: [
            /* @__PURE__ */ jsxs("span", { children: [
              selected.size,
              " product(s) selected"
            ] }),
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => setSelected(/* @__PURE__ */ new Set()),
                className: "text-muted hover:text-ink",
                children: "Clear selection"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => {
                  setBulkField("price");
                  setBulkValue("");
                  setBulkModal(true);
                },
                className: "btn btn-emerald !h-8 text-[10px] font-bold",
                children: "Bulk Price"
              }
            ),
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => {
                  setBulkField("status");
                  setBulkValue("");
                  setBulkModal(true);
                },
                className: "btn btn-emerald !h-8 text-[10px] font-bold",
                children: "Bulk Status"
              }
            ),
            isOwner && /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => {
                  setBulkField("archive");
                  setBulkModal(true);
                },
                className: "btn btn-emerald !h-8 text-[10px] font-bold",
                children: "Archive Selected"
              }
            ),
            isOwner && /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: handleBulkDelete,
                disabled: loading,
                className: "btn btn-error !h-8 text-[10px] font-bold shadow-xs disabled:opacity-50",
                children: loading ? "Deleting\u2026" : "Delete Selected"
              }
            )
          ] })
        ] }),
        bulkModal && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs", children: /* @__PURE__ */ jsxs("div", { className: "w-full max-w-md rounded-xl border border-line bg-card p-6 shadow-xl", children: [
          /* @__PURE__ */ jsxs("h3", { className: "font-display text-base font-bold text-ink", children: [
            "Bulk Update ",
            selected.size,
            " Product(s)"
          ] }),
          /* @__PURE__ */ jsxs("form", { onSubmit: handleBulkSave, className: "mt-4 space-y-4 text-xs", children: [
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("label", { className: "block font-bold text-muted", children: "Field to Update *" }),
              /* @__PURE__ */ jsxs(
                "select",
                {
                  value: bulkField,
                  onChange: (e) => setBulkField(e.target.value),
                  className: "input mt-1.5 w-full text-xs font-semibold",
                  children: [
                    /* @__PURE__ */ jsx("option", { value: "price", children: "Selling Price (KES)" }),
                    /* @__PURE__ */ jsx("option", { value: "status", children: "Publication Status" }),
                    isOwner && /* @__PURE__ */ jsx("option", { value: "archive", children: "Remove from storefront" })
                  ]
                }
              )
            ] }),
            bulkField === "price" && /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("label", { className: "block font-bold text-muted", children: "New Selling Price (KES) *" }),
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "number",
                  required: true,
                  value: bulkValue,
                  onChange: (e) => setBulkValue(e.target.value),
                  placeholder: "85000",
                  className: "input mt-1.5 w-full text-xs font-bold text-teal"
                }
              )
            ] }),
            bulkField === "status" && /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("label", { className: "block font-bold text-muted", children: "New Publication Status *" }),
              /* @__PURE__ */ jsxs(
                "select",
                {
                  value: bulkValue,
                  onChange: (e) => setBulkValue(e.target.value),
                  className: "input mt-1.5 w-full text-xs font-semibold",
                  children: [
                    /* @__PURE__ */ jsx("option", { value: "draft", children: "Draft" }),
                    /* @__PURE__ */ jsx("option", { value: "pending_approval", children: "Pending Approval" }),
                    /* @__PURE__ */ jsx("option", { value: "approved", children: "Approved" }),
                    /* @__PURE__ */ jsx("option", { value: "published", children: "Published" }),
                    /* @__PURE__ */ jsx("option", { value: "rejected", children: "Rejected" })
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "border-t border-line pt-4 flex justify-end gap-2", children: [
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setBulkModal(false),
                  className: "btn btn-outline !h-9 text-xs font-bold",
                  children: "Cancel"
                }
              ),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "submit",
                  disabled: loading || bulkField === "price" && !bulkValue || bulkField === "status" && !bulkValue,
                  className: "btn btn-emerald !h-9 text-xs font-bold shadow-xs",
                  children: loading ? "Applying\u2026" : "Apply to Selected"
                }
              )
            ] })
          ] })
        ] }) }),
        /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-4 shadow-xs mb-6", children: [
          /* @__PURE__ */ jsxs("div", { className: "relative flex-1 sm:max-w-xs", children: [
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                value: search,
                onChange: (e) => setSearch(e.target.value),
                placeholder: "Search by name, slug, brand, or category\u2026",
                className: "input !h-9 w-full pr-8 text-xs"
              }
            ),
            /* @__PURE__ */ jsx(Search, { className: "absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-xs", children: [
            /* @__PURE__ */ jsx("span", { className: "font-bold text-muted", children: "Status:" }),
            /* @__PURE__ */ jsxs(
              "select",
              {
                value: statusFilter,
                onChange: (e) => setStatusFilter(e.target.value),
                className: "input !h-9 text-xs font-semibold",
                children: [
                  /* @__PURE__ */ jsx("option", { value: "all", children: "All Statuses" }),
                  /* @__PURE__ */ jsx("option", { value: "draft", children: "Draft" }),
                  /* @__PURE__ */ jsx("option", { value: "pending_approval", children: "Pending Approval" }),
                  /* @__PURE__ */ jsx("option", { value: "approved", children: "Approved" }),
                  /* @__PURE__ */ jsx("option", { value: "published", children: "Published" }),
                  /* @__PURE__ */ jsx("option", { value: "rejected", children: "Rejected" }),
                  /* @__PURE__ */ jsx("option", { value: "archived", children: "Archived" }),
                  /* @__PURE__ */ jsx("option", { value: "removed", children: "Removed from storefront" })
                ]
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "overflow-hidden rounded-xl border border-line bg-card shadow-xs", children: [
          /* @__PURE__ */ jsxs("div", { className: "border-b border-line bg-mist px-5 py-3 flex items-center justify-between", children: [
            /* @__PURE__ */ jsxs("h2", { className: "font-display text-sm font-bold text-ink", children: [
              "Products (",
              filtered.length,
              ")"
            ] }),
            /* @__PURE__ */ jsx("span", { className: "text-[11px] text-muted", children: "UUID-based identifiers \xB7 slugs for public URLs" })
          ] }),
          /* @__PURE__ */ jsx("div", { className: "overflow-x-auto", children: /* @__PURE__ */ jsxs("table", { className: "w-full text-left text-xs", children: [
            /* @__PURE__ */ jsx("thead", { className: "border-b border-line text-[11px] font-extrabold uppercase tracking-wider text-muted", children: /* @__PURE__ */ jsxs("tr", { children: [
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3 text-center", children: selected.size > 0 ? /* @__PURE__ */ jsx(
                "input",
                {
                  type: "checkbox",
                  checked: selected.size === filtered.filter((product) => !product.deleted_at).length && filtered.some((product) => !product.deleted_at),
                  onChange: toggleSelectAll,
                  className: "h-4 w-4 rounded text-teal"
                }
              ) : null }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Product" }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Brand & Category" }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Price" }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Stock" }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3", children: "Status" }),
              /* @__PURE__ */ jsx("th", { className: "px-4 py-3 text-right", children: "Actions" })
            ] }) }),
            /* @__PURE__ */ jsx("tbody", { className: "divide-y divide-line", children: loading ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: 7, className: "py-12 text-center text-muted font-semibold", children: "Loading products\u2026" }) }) : filtered.length === 0 ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", { colSpan: 7, className: "py-12 text-center text-muted", children: "No products matched your search." }) }) : filtered.map((product) => {
              const isSelected = selected.has(product.id);
              return /* @__PURE__ */ jsxs("tr", { className: "hover:bg-mist/50", children: [
                /* @__PURE__ */ jsx("td", { className: "px-4 py-3 text-center", children: !product.deleted_at && /* @__PURE__ */ jsx(
                  "input",
                  {
                    type: "checkbox",
                    checked: isSelected,
                    onChange: () => toggleSelect(product.id),
                    className: "h-4 w-4 rounded text-teal"
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { className: "px-4 py-3", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
                  /* @__PURE__ */ jsx(
                    "img",
                    {
                      src: product.image_url || PLACEHOLDER,
                      alt: "",
                      className: "h-10 w-10 shrink-0 rounded-lg border border-line bg-mist object-contain p-1",
                      onError: (e) => {
                        e.currentTarget.src = PLACEHOLDER;
                      }
                    }
                  ),
                  /* @__PURE__ */ jsxs("div", { className: "min-w-0 max-w-xs", children: [
                    /* @__PURE__ */ jsx("p", { className: "truncate font-bold text-ink", children: product.name }),
                    /* @__PURE__ */ jsxs("p", { className: "text-[11px] text-muted", children: [
                      "Slug: ",
                      product.slug
                    ] }),
                    product.model && /* @__PURE__ */ jsxs("p", { className: "text-[10px] text-muted", children: [
                      "Model: ",
                      product.model
                    ] })
                  ] })
                ] }) }),
                /* @__PURE__ */ jsxs("td", { className: "px-4 py-3", children: [
                  /* @__PURE__ */ jsx("p", { className: "font-semibold text-ink", children: product.brand_name || "Generic" }),
                  /* @__PURE__ */ jsx("p", { className: "text-[11px] text-muted", children: product.category_name || "Uncategorized" })
                ] }),
                /* @__PURE__ */ jsx("td", { className: "px-4 py-3 font-extrabold text-ink", children: formatKES(product.selling_price) }),
                /* @__PURE__ */ jsxs("td", { className: "px-4 py-3", children: [
                  /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                    /* @__PURE__ */ jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => handleQuickStock(product.id, -1),
                        disabled: loading || Boolean(product.deleted_at),
                        className: "rounded p-1 text-muted hover:text-error disabled:opacity-50",
                        title: "Remove 1 stock",
                        children: /* @__PURE__ */ jsx("span", { className: "text-xs font-bold", children: "\u2212" })
                      }
                    ),
                    /* @__PURE__ */ jsx("span", { className: "font-bold text-ink w-8 text-center", children: product.owned_available }),
                    /* @__PURE__ */ jsx(
                      "button",
                      {
                        type: "button",
                        onClick: () => handleQuickStock(product.id, 1),
                        disabled: loading || Boolean(product.deleted_at),
                        className: "rounded p-1 text-muted hover:text-teal disabled:opacity-50",
                        title: "Add 1 stock",
                        children: /* @__PURE__ */ jsx("span", { className: "text-xs font-bold", children: "+" })
                      }
                    ),
                    /* @__PURE__ */ jsx("span", { className: "text-[10px] text-muted", children: "owned" })
                  ] }),
                  product.supplier_available > 0 && /* @__PURE__ */ jsxs("span", { className: "block text-[10px] text-teal", children: [
                    "+",
                    product.supplier_available,
                    " supplier"
                  ] })
                ] }),
                /* @__PURE__ */ jsx("td", { className: "px-4 py-3", children: product.deleted_at ? /* @__PURE__ */ jsx("span", { className: "rounded-full bg-line px-2 py-0.5 text-[10px] font-extrabold uppercase text-muted", children: "Removed" }) : statusLabel(product.publication_status) }),
                /* @__PURE__ */ jsx("td", { className: "px-4 py-3 text-right", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-end gap-1", children: [
                  !product.deleted_at && /* @__PURE__ */ jsx(
                    Link,
                    {
                      to: `/product/${product.slug}`,
                      target: "_blank",
                      className: "rounded p-1 text-muted hover:text-teal",
                      title: "View on site",
                      children: /* @__PURE__ */ jsx(Eye, { className: "h-4 w-4" })
                    }
                  ),
                  !product.deleted_at && /* @__PURE__ */ jsx(
                    Link,
                    {
                      to: `/admin/products/edit/${product.id}`,
                      className: "rounded p-1 text-muted hover:text-ink",
                      title: "Edit product",
                      children: /* @__PURE__ */ jsx(Edit, { className: "h-4 w-4" })
                    }
                  ),
                  !product.deleted_at && product.publication_status === "approved" && isOwner && /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => handlePublish(product.id, product.name),
                      className: "rounded p-1 text-tealdeep hover:bg-mint/50",
                      title: "Publish",
                      children: /* @__PURE__ */ jsx(ShieldCheck, { className: "h-4 w-4" })
                    }
                  ),
                  !product.deleted_at && product.publication_status === "pending_approval" && isOwner && /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => handleApprove(product.id, product.name),
                      className: "rounded p-1 text-teal hover:bg-mint/50",
                      title: "Approve",
                      children: /* @__PURE__ */ jsx(CheckCircle2, { className: "h-4 w-4" })
                    }
                  ),
                  product.deleted_at && isOwner ? /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => void handleRestore(product.id, product.name),
                      className: "rounded p-1 text-teal hover:bg-mint/50",
                      title: "Restore product",
                      children: /* @__PURE__ */ jsx(Undo2, { className: "h-4 w-4" })
                    }
                  ) : !product.deleted_at && isOwner && /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => handleArchive(product.id, product.name),
                      className: "rounded p-1 text-muted hover:text-error",
                      title: "Archive product",
                      children: /* @__PURE__ */ jsx(Trash2, { className: "h-4 w-4" })
                    }
                  )
                ] }) })
              ] }, product.id);
            }) })
          ] }) })
        ] }),
        csvModal && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs", children: /* @__PURE__ */ jsxs("div", { className: "max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-xl", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between mb-4", children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display text-base font-bold text-ink", children: "Import Products from CSV" }),
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: () => setCsvModal(false),
                className: "rounded-lg p-1 text-muted hover:text-ink",
                children: /* @__PURE__ */ jsx(XCircle, { className: "h-5 w-5" })
              }
            )
          ] }),
          /* @__PURE__ */ jsx("p", { className: "text-xs text-muted mb-4", children: "Upload many products at once with the downloaded template. SEO suggestions are filled automatically for blanks. Review and edit every product\u2019s title, description, keywords, and social text below before importing. All imported products stay Draft until you inspect and publish them." }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "block font-bold text-muted mb-1", children: "Select CSV File" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "file",
                accept: ".csv",
                onChange: handleCsvFile,
                className: "block w-full text-xs text-muted file:mr-4 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-teal file:text-tealdeep hover:file:bg-tealdeep"
              }
            )
          ] }),
          csvFile && /* @__PURE__ */ jsxs("div", { className: "mt-4", children: [
            /* @__PURE__ */ jsxs("p", { className: "text-xs font-bold text-ink mb-1", children: [
              "Preview (",
              csvPreview.length,
              " rows)"
            ] }),
            csvErrors.length > 0 && /* @__PURE__ */ jsxs("div", { className: "rounded bg-error/10 border border-error/20 p-2 text-xs text-error mb-2", children: [
              csvErrors.slice(0, 5).map((e, i) => /* @__PURE__ */ jsx("div", { children: e }, i)),
              csvErrors.length > 5 && /* @__PURE__ */ jsxs("div", { className: "text-[10px]", children: [
                "\u2026and ",
                csvErrors.length - 5,
                " more"
              ] })
            ] }),
            /* @__PURE__ */ jsx("div", { className: "overflow-x-auto max-h-[55vh] overflow-y-auto border border-line rounded mb-3", children: /* @__PURE__ */ jsxs("table", { className: "w-full text-left text-[10px]", children: [
              /* @__PURE__ */ jsx("thead", { className: "bg-mist", children: /* @__PURE__ */ jsxs("tr", { children: [
                /* @__PURE__ */ jsx("th", { className: "px-2 py-2 font-bold text-muted", children: "Product" }),
                /* @__PURE__ */ jsx("th", { className: "px-2 py-2 font-bold text-muted", children: "Category" }),
                /* @__PURE__ */ jsx("th", { className: "px-2 py-2 font-bold text-muted", children: "Price" }),
                /* @__PURE__ */ jsx("th", { className: "min-w-64 px-2 py-2 font-bold text-muted", children: "SEO title" }),
                /* @__PURE__ */ jsx("th", { className: "min-w-80 px-2 py-2 font-bold text-muted", children: "SEO description" }),
                /* @__PURE__ */ jsx("th", { className: "min-w-48 px-2 py-2 font-bold text-muted", children: "Focus keyword" }),
                /* @__PURE__ */ jsx("th", { className: "min-w-56 px-2 py-2 font-bold text-muted", children: "Social & extra SEO" })
              ] }) }),
              /* @__PURE__ */ jsx("tbody", { children: csvPreview.map((row, i) => /* @__PURE__ */ jsxs("tr", { className: "border-b border-line/50 align-top", children: [
                /* @__PURE__ */ jsxs("td", { className: "min-w-48 px-2 py-2 font-bold text-ink", children: [
                  row.name,
                  /* @__PURE__ */ jsx("span", { className: "block font-normal text-muted", children: row.slug })
                ] }),
                /* @__PURE__ */ jsx("td", { className: "min-w-32 px-2 py-2", children: row.category }),
                /* @__PURE__ */ jsx("td", { className: "min-w-24 px-2 py-2", children: formatKES(Number(row.selling_price) || 0) }),
                /* @__PURE__ */ jsx("td", { className: "px-2 py-2", children: /* @__PURE__ */ jsx("input", { maxLength: 60, "aria-label": `SEO title for ${row.name}`, value: row.seo_title || "", onChange: (event) => updateCsvField(i, "seo_title", event.target.value), className: "input min-w-64 text-[10px]" }) }),
                /* @__PURE__ */ jsxs("td", { className: "px-2 py-2", children: [
                  /* @__PURE__ */ jsx("textarea", { maxLength: 160, rows: 3, "aria-label": `SEO description for ${row.name}`, value: row.seo_description || "", onChange: (event) => updateCsvField(i, "seo_description", event.target.value), className: "input min-w-80 py-1 text-[10px]" }),
                  /* @__PURE__ */ jsxs("span", { className: "block text-right text-muted", children: [
                    (row.seo_description || "").length,
                    "/160"
                  ] })
                ] }),
                /* @__PURE__ */ jsx("td", { className: "px-2 py-2", children: /* @__PURE__ */ jsx("input", { "aria-label": `Focus keyword for ${row.name}`, value: row.seo_focus_keyword || "", onChange: (event) => updateCsvField(i, "seo_focus_keyword", event.target.value), className: "input min-w-48 text-[10px]" }) }),
                /* @__PURE__ */ jsx("td", { className: "px-2 py-2", children: /* @__PURE__ */ jsxs("details", { children: [
                  /* @__PURE__ */ jsx("summary", { className: "cursor-pointer font-bold text-teal", children: "Review all SEO fields" }),
                  /* @__PURE__ */ jsxs("div", { className: "mt-2 min-w-64 space-y-2", children: [
                    /* @__PURE__ */ jsxs("label", { className: "block font-semibold text-muted", children: [
                      "Related keywords",
                      /* @__PURE__ */ jsx("input", { value: row.seo_secondary_keywords || "", onChange: (event) => updateCsvField(i, "seo_secondary_keywords", event.target.value), className: "input mt-1 w-full text-[10px]" })
                    ] }),
                    /* @__PURE__ */ jsxs("label", { className: "block font-semibold text-muted", children: [
                      "Social title",
                      /* @__PURE__ */ jsx("input", { maxLength: 60, value: row.seo_social_title || "", onChange: (event) => updateCsvField(i, "seo_social_title", event.target.value), className: "input mt-1 w-full text-[10px]" })
                    ] }),
                    /* @__PURE__ */ jsxs("label", { className: "block font-semibold text-muted", children: [
                      "Social description",
                      /* @__PURE__ */ jsx("textarea", { maxLength: 160, rows: 3, value: row.seo_social_description || "", onChange: (event) => updateCsvField(i, "seo_social_description", event.target.value), className: "input mt-1 w-full py-1 text-[10px]" })
                    ] })
                  ] })
                ] }) })
              ] }, i)) })
            ] }) }),
            /* @__PURE__ */ jsxs("div", { className: "flex justify-end gap-2", children: [
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setCsvModal(false),
                  className: "btn btn-outline !h-9 text-xs font-bold",
                  children: "Cancel"
                }
              ),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: handleCsvImport,
                  disabled: csvImporting || csvErrors.length > 0,
                  className: "btn btn-emerald !h-9 text-xs font-bold shadow-xs",
                  children: csvImporting ? "Importing\u2026" : "Import Products"
                }
              )
            ] })
          ] })
        ] }) })
      ]
    }
  );
}
export {
  AdminProducts as default
};
//# sourceMappingURL=prod.js.map
