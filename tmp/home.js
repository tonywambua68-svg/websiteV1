import { jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useProductStore } from "@/store/productStore";
import RecentlyViewed from "@/components/RecentlyViewed";
import ShopByCategory from "@/components/ShopByCategory";
import HeroSlider from "@/components/HeroSlider";
import CollectionSection, { CountdownPill } from "@/components/CollectionSection";
import { getSupabase } from "@/lib/supabase";
import { Truck, ShieldCheck, BadgeCheck, ChevronRight, Zap, CreditCard } from "lucide-react";
import { formatKES } from "@/lib/commerce";
import { CORE_CATEGORIES, normalizeCategorySlug } from "@/lib/categories";
const C = {
  white: "#FFFFFF",
  blue: "#EFF6FF",
  pale: "#EAF2FF",
  neutral: "#F8FAFC",
  tint: "#E9EEF6",
  navy: "#101828",
  electric: "#087BFF",
  amber: "#F59E0B",
  jumiaBg: "#F1F1F2",
  jumiaCard: "#FFFFFF",
  jumiaBorder: "#E0E0E0"
};
const TOP_BRANDS = [
  { name: "HP", slug: "hp", tag: "EliteBook, ProBook & ZBook" },
  { name: "Dell", slug: "dell", tag: "Latitude, XPS & Precision" },
  { name: "Lenovo", slug: "lenovo", tag: "ThinkPad & IdeaPad" },
  { name: "Apple", slug: "apple", tag: "MacBook Air & MacBook Pro" },
  { name: "ASUS", slug: "asus", tag: "ZenBook, VivoBook & ROG" },
  { name: "Acer", slug: "acer", tag: "Swift, Aspire & TravelMate" }
];
const PLACEHOLDER = "/images/products/laptop-placeholder.svg";
const CATEGORY_CARDS = [
  { slug: "laptops", name: "Laptops", desc: "Business, student & gaming", to: "/shop?category=laptops", image: "https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&h=400&fit=crop" },
  { slug: "desktops", name: "Desktops & Workstations", desc: "Towers & all-in-one PCs", to: "/shop?category=desktops", image: "https://images.unsplash.com/photo-1526336618465-29325072796e?w=600&h=400&fit=crop" },
  { slug: "monitors", name: "Monitors & Displays", desc: "Full HD, QHD & 4K", to: "/shop?category=monitors", image: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=400&fit=crop" },
  { slug: "storage-devices", name: "Storage & SSDs", desc: "NVMe, SATA & external", to: "/shop?category=storage-devices", image: "https://images.unsplash.com/photo-1591447883140-5e24bf4d4383?w=600&h=400&fit=crop" },
  { slug: "computer-accessories", name: "Accessories", desc: "Chargers, bags & docks", to: "/shop?category=computer-accessories", image: "https://images.unsplash.com/photo-1588977373148-f26929ba35cf?w=600&h=400&fit=crop" },
  { slug: "input-devices", name: "Keyboards & Mice", desc: "Wireless & mechanical", to: "/shop?category=input-devices", image: "https://images.unsplash.com/photo-1587829741301-dc798b93a407?w=600&h=400&fit=crop" }
];
function dedupSection(items, seen, max) {
  const result = [];
  for (const p of items) {
    if (result.length >= max) break;
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    result.push(p);
  }
  return result;
}
function Home() {
  const { products, fetchProducts, loading } = useProductStore();
  const [flashSales, setFlashSales] = useState([]);
  const [homeSections, setHomeSections] = useState([]);
  const [bestSellerIds, setBestSellerIds] = useState([]);
  const [collections, setCollections] = useState([]);
  const [activeCatSlug, setActiveCatSlug] = useState("laptops");
  useEffect(() => {
    fetchProducts({ pageSize: 120 });
  }, [fetchProducts]);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    supabase.from("flash_sales").select("*").eq("is_active", true).lte("starts_at", nowIso).gt("ends_at", nowIso).order("created_at", { ascending: false }).limit(12).then(({ data }) => setFlashSales(data || []));
    supabase.from("homepage_sections").select("*").eq("is_visible", true).or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gt.${nowIso}`).order("position", { ascending: true }).then(({ data }) => setHomeSections(data || []));
    supabase.rpc("bestseller_product_ids", { p_limit: 12 }).then(({ data }) => setBestSellerIds((data || []).map((row) => row.product_id)));
    supabase.from("product_collections").select("id, name, slug, description, image_url, sort_order, is_active").eq("is_active", true).order("sort_order", { ascending: true }).then(
      ({ data }) => setCollections(
        (data || []).map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          image_url: c.image_url,
          sort_order: c.sort_order,
          is_active: c.is_active
        }))
      )
    );
  }, []);
  const published = useMemo(
    () => products.filter((p) => p.publication_status === "published" || p.availability !== "unavailable"),
    [products]
  );
  const genuineDeals = published.filter((p) => p.comparison_price && p.comparison_price > p.selling_price);
  const featured = published.filter((p) => p.featured);
  const newArrivals = [...published].filter((p) => p.published_at).sort((a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime());
  const bestsellers = published.filter((p) => bestSellerIds.includes(p.id));
  const seen = /* @__PURE__ */ new Set();
  const deals = dedupSection(genuineDeals, seen, 12);
  const featuredItems = dedupSection(featured, seen, 12);
  const newArrivalItems = dedupSection(newArrivals, seen, 12);
  const bestsellerItems = dedupSection(bestsellers, seen, 12);
  const byCategory = (slug) => published.filter((p) => normalizeCategorySlug(p.category_slug) === slug);
  const categorySections = CORE_CATEGORIES.map((cat) => ({
    key: cat.slug,
    title: cat.name,
    shortName: cat.shortName,
    description: cat.description,
    to: `/shop?category=${cat.slug}`,
    accentColor: cat.accentColor,
    headerGradient: cat.accentBg,
    items: dedupSection(byCategory(cat.slug), seen, 10)
  })).filter((s) => s.items.length > 0);
  useEffect(() => {
    if (categorySections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slug = entry.target.getAttribute("data-cat-slug");
            if (slug) setActiveCatSlug(slug);
          }
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 }
    );
    for (const s of categorySections) {
      const el = document.getElementById(`cat-section-${s.key}`);
      if (el) {
        el.setAttribute("data-cat-slug", s.key);
        observer.observe(el);
      }
    }
    return () => observer.disconnect();
  }, [categorySections.length]);
  const collectionSections = collections.map((g) => ({
    key: g.slug,
    title: g.name,
    to: `/shop?collection=${g.slug}`,
    items: dedupSection(
      published.filter((p) => Array.isArray(p.collections) && p.collections.includes(g.name)),
      seen,
      8
    )
  })).filter((s) => s.items.length > 0);
  const repImage = (slug) => published.find((p) => normalizeCategorySlug(p.category_slug) === slug && p.image_url)?.image_url || PLACEHOLDER;
  const scrollToCategory = (slug) => {
    setActiveCatSlug(slug);
    const el = document.getElementById(`cat-section-${slug}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  return /* @__PURE__ */ jsxs("div", { className: "min-h-screen bg-[#F1F1F2] pb-20 sm:pb-16", children: [
    /* @__PURE__ */ jsx(HeroSlider, {}),
    /* @__PURE__ */ jsx("div", { className: "wrap mt-4", children: /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2.5 rounded-xl border border-line bg-white p-3 shadow-xs sm:grid-cols-4 sm:gap-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2.5", children: [
        /* @__PURE__ */ jsx("span", { className: "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary", children: /* @__PURE__ */ jsx(BadgeCheck, { className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "truncate text-xs font-extrabold text-ink", children: "Verified Tech Specs" }),
          /* @__PURE__ */ jsx("p", { className: "truncate text-[10px] text-muted", children: "Honest hardware details" })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2.5", children: [
        /* @__PURE__ */ jsx("span", { className: "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-success", children: /* @__PURE__ */ jsx(Truck, { className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "truncate text-xs font-extrabold text-ink", children: "Nationwide Delivery" }),
          /* @__PURE__ */ jsx("p", { className: "truncate text-[10px] text-muted", children: "Rates shown at checkout" })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2.5", children: [
        /* @__PURE__ */ jsx("span", { className: "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600", children: /* @__PURE__ */ jsx(CreditCard, { className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "truncate text-xs font-extrabold text-ink", children: "M-PESA & COD" }),
          /* @__PURE__ */ jsx("p", { className: "truncate text-[10px] text-muted", children: "Transparent KSh checkout" })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2.5", children: [
        /* @__PURE__ */ jsx("span", { className: "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan/10 text-sky-700", children: /* @__PURE__ */ jsx(ShieldCheck, { className: "h-5 w-5" }) }),
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("p", { className: "truncate text-xs font-extrabold text-ink", children: "Order Tracking" }),
          /* @__PURE__ */ jsx("p", { className: "truncate text-[10px] text-muted", children: "Live updates per order" })
        ] })
      ] })
    ] }) }),
    /* @__PURE__ */ jsx(ShopByCategory, {}),
    /* @__PURE__ */ jsx("section", { className: "wrap mt-6", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-line bg-white shadow-xs p-3 sm:p-4", children: [
      /* @__PURE__ */ jsx("div", { className: "flex items-center justify-between gap-3 pb-3", children: /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx("h2", { className: "inline-flex rounded-lg bg-ink px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg", children: "Quick Access" }),
        /* @__PURE__ */ jsx("p", { className: "mt-1.5 truncate text-[11px] text-muted sm:text-xs", children: "Jump to deals, wholesale, business and support." })
      ] }) }),
      /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5", children: [
        /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/shop?offers=1",
            className: "group flex flex-col items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:border-primary hover:shadow-sm",
            children: [
              /* @__PURE__ */ jsx("div", { className: "grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600", children: /* @__PURE__ */ jsx(Zap, { className: "h-6 w-6" }) }),
              /* @__PURE__ */ jsxs("div", { className: "mt-2 text-center", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: "Flash Sale" }),
                /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted line-clamp-1", children: "Limited-time prices" })
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/bulk-orders",
            className: "group flex flex-col items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:border-primary hover:shadow-sm",
            children: [
              /* @__PURE__ */ jsx("div", { className: "grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary", children: /* @__PURE__ */ jsx(CreditCard, { className: "h-6 w-6" }) }),
              /* @__PURE__ */ jsxs("div", { className: "mt-2 text-center", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: "Bulk Orders" }),
                /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted line-clamp-1", children: "Wholesale pricing" })
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/business-sales",
            className: "group flex flex-col items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:border-primary hover:shadow-sm",
            children: [
              /* @__PURE__ */ jsx("div", { className: "grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-emerald-50 text-success", children: /* @__PURE__ */ jsx(BadgeCheck, { className: "h-6 w-6" }) }),
              /* @__PURE__ */ jsxs("div", { className: "mt-2 text-center", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: "Business Sales" }),
                /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted line-clamp-1", children: "Corporate quotes" })
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/shop?sort=newest",
            className: "group flex flex-col items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:border-primary hover:shadow-sm",
            children: [
              /* @__PURE__ */ jsx("div", { className: "grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600", children: /* @__PURE__ */ jsx(Truck, { className: "h-6 w-6" }) }),
              /* @__PURE__ */ jsxs("div", { className: "mt-2 text-center", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: "Latest Arrivals" }),
                /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted line-clamp-1", children: "New stock added" })
              ] })
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          Link,
          {
            to: "/contact",
            className: "group flex flex-col items-center justify-between rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:border-primary hover:shadow-sm",
            children: [
              /* @__PURE__ */ jsx("div", { className: "grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600", children: /* @__PURE__ */ jsx(ShieldCheck, { className: "h-6 w-6" }) }),
              /* @__PURE__ */ jsxs("div", { className: "mt-2 text-center", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: "Contact Us" }),
                /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted line-clamp-1", children: "Help & support" })
              ] })
            ]
          }
        )
      ] })
    ] }) }),
    loading && products.length === 0 && /* @__PURE__ */ jsx(HomeSkeleton, {}),
    deals.length >= 3 && /* @__PURE__ */ jsx(
      CollectionSection,
      {
        title: "Today's Tech Deals",
        subtitle: "Genuine reference-price reductions only.",
        to: "/shop?offers=1",
        ctaLabel: "See all deals",
        products: deals,
        background: C.navy,
        headerGradient: "linear-gradient(90deg, #101820 0%, #DC2626 100%)",
        accentColor: C.amber
      }
    ),
    /* @__PURE__ */ jsx(
      CollectionSection,
      {
        title: "Featured Products",
        subtitle: "Handpicked laptops, desktops, monitors and SSDs.",
        to: "/shop?featured=1",
        products: featuredItems.length > 0 ? featuredItems : newArrivalItems,
        background: C.white,
        headerGradient: "linear-gradient(90deg, #101820 0%, #087BFF 100%)",
        accentColor: C.electric
      }
    ),
    newArrivalItems.length > 0 && /* @__PURE__ */ jsx(
      CollectionSection,
      {
        title: "New Arrivals",
        subtitle: "Recently added to our catalogue.",
        to: "/shop?sort=newest",
        products: newArrivalItems,
        background: C.white,
        headerGradient: "linear-gradient(90deg, #0C4A6E 0%, #00C8E8 100%)",
        accentColor: C.electric
      }
    ),
    bestsellerItems.length >= 3 && /* @__PURE__ */ jsx(
      CollectionSection,
      {
        title: "Bestsellers",
        subtitle: "Based on actual completed orders.",
        to: "/shop?sort=bestselling",
        products: bestsellerItems,
        background: C.white,
        headerGradient: "linear-gradient(90deg, #101820 0%, #1D4ED8 100%)",
        accentColor: C.electric
      }
    ),
    categorySections.length > 0 && /* @__PURE__ */ jsx("div", { className: "sticky top-[104px] md:top-[126px] z-30 mt-6 border-y border-line bg-white/95 backdrop-blur-md shadow-xs", children: /* @__PURE__ */ jsxs("div", { className: "wrap flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5", children: [
      /* @__PURE__ */ jsx("span", { className: "shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-muted", children: "Browse:" }),
      categorySections.map((sec) => {
        const active = activeCatSlug === sec.key;
        return /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            onClick: () => scrollToCategory(sec.key),
            className: `shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${active ? "text-white shadow-sm scale-[1.02]" : "border border-line bg-page text-ink hover:border-primary/40"}`,
            style: active ? { background: sec.headerGradient } : void 0,
            children: sec.shortName
          },
          sec.key
        );
      })
    ] }) }),
    categorySections.map((section) => /* @__PURE__ */ jsx(
      CollectionSection,
      {
        id: `cat-section-${section.key}`,
        title: section.title,
        subtitle: section.description,
        to: section.to,
        products: section.items,
        background: C.white,
        headerGradient: section.headerGradient,
        accentColor: section.accentColor,
        layout: "carousel"
      },
      section.key
    )),
    collectionSections.map((section, i) => /* @__PURE__ */ jsx(
      CollectionSection,
      {
        title: section.title,
        to: section.to,
        products: section.items,
        background: C.white,
        headerGradient: i % 2 === 0 ? "linear-gradient(90deg, #101820 0%, #087BFF 100%)" : "linear-gradient(90deg, #0F172A 0%, #0284C7 100%)",
        accentColor: C.electric,
        layout: "carousel"
      },
      section.key
    )),
    homeSections.map((section) => {
      const selected = (section.product_ids || []).map((id) => published.find((p) => p.id === id)).filter(Boolean);
      const deduped = dedupSection(selected, seen, section.max_products || 12);
      const items = deduped.slice(0, section.max_products || 12);
      if (items.length === 0 && !section.banner_image) return null;
      return /* @__PURE__ */ jsxs("div", { children: [
        section.banner_image && section.layout === "banner" && /* @__PURE__ */ jsx("div", { className: "wrap mt-6", children: /* @__PURE__ */ jsx(Link, { to: section.banner_link || "/shop", className: "block overflow-hidden rounded-xl border border-line shadow-xs", children: /* @__PURE__ */ jsx("img", { src: section.banner_image, alt: section.title, loading: "lazy", className: "max-h-72 w-full object-cover" }) }) }),
        /* @__PURE__ */ jsx(
          CollectionSection,
          {
            title: section.title,
            subtitle: section.subtitle ?? void 0,
            to: section.banner_link ?? void 0,
            ctaLabel: section.cta_text || "See all",
            products: items,
            background: section.background_color || C.white,
            headingColor: section.heading_color || void 0,
            textColor: section.text_color || void 0,
            accentColor: section.accent_color || C.electric,
            layout: section.layout === "grid" ? "grid" : "carousel"
          }
        )
      ] }, section.id);
    }),
    /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "overflow-hidden rounded-xl border border-line bg-white shadow-xs", children: [
      /* @__PURE__ */ jsxs(
        "div",
        {
          className: "flex items-center justify-between gap-3 px-4 py-3 text-white",
          style: { background: "linear-gradient(90deg, #101820 0%, #087BFF 100%)" },
          children: [
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("h2", { className: "font-display text-base font-extrabold sm:text-lg", children: "Popular Categories" }),
              /* @__PURE__ */ jsx("p", { className: "text-[11px] text-white/85", children: "Browse computers, parts, and electronics by category." })
            ] }),
            /* @__PURE__ */ jsx(Link, { to: "/categories", className: "inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-ink hover:bg-slate-100", children: "All categories \u2192" })
          ]
        }
      ),
      /* @__PURE__ */ jsx("div", { className: "grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-6", children: CATEGORY_CARDS.map((cat) => /* @__PURE__ */ jsxs(
        Link,
        {
          to: cat.to,
          className: "group flex flex-col overflow-hidden rounded-xl border border-line bg-white text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary hover:shadow-md",
          children: [
            /* @__PURE__ */ jsx("div", { className: "aspect-[4/3] w-full overflow-hidden border-b border-line bg-slate-50", children: /* @__PURE__ */ jsx(
              "img",
              {
                src: cat.image,
                alt: cat.name,
                loading: "lazy",
                className: "h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105",
                onError: (e) => {
                  e.currentTarget.src = PLACEHOLDER;
                }
              }
            ) }),
            /* @__PURE__ */ jsxs("div", { className: "p-3", children: [
              /* @__PURE__ */ jsx("p", { className: "font-display text-xs font-bold text-ink group-hover:text-primary", children: cat.name }),
              /* @__PURE__ */ jsx("p", { className: "mt-0.5 text-[10px] text-muted line-clamp-1", children: cat.desc })
            ] })
          ]
        },
        cat.slug
      )) })
    ] }) }),
    /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-ink/10 bg-tint p-3 shadow-xs sm:p-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-3 pb-3", children: [
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("h2", { className: "inline-flex rounded-lg bg-primary px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg", children: "Shop by Brand" }),
          /* @__PURE__ */ jsx("p", { className: "mt-1.5 truncate text-[11px] text-muted sm:text-xs", children: "Leading enterprise and consumer electronics manufacturers." })
        ] }),
        /* @__PURE__ */ jsx(Link, { to: "/shop", className: "link-pill", children: "All brands \u2192" })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6", children: TOP_BRANDS.map((b) => /* @__PURE__ */ jsxs(
        Link,
        {
          to: `/shop?brand=${b.slug}`,
          className: "flex items-center justify-between rounded-xl border border-line bg-white p-3.5 shadow-xs transition hover:border-primary hover:shadow-sm",
          children: [
            /* @__PURE__ */ jsxs("div", { children: [
              /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink", children: b.name }),
              /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted", children: b.tag })
            ] }),
            /* @__PURE__ */ jsx(ChevronRight, { className: "h-4 w-4 text-slate-400" })
          ]
        },
        b.slug
      )) })
    ] }) }),
    collections.length > 0 && /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-3 pb-3", children: [
        /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx("h2", { className: "inline-flex rounded-lg bg-ink px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg", children: "Shop by Use" }),
          /* @__PURE__ */ jsx("p", { className: "mt-1.5 truncate text-[11px] text-muted sm:text-xs", children: "Find the right device for how you work and study." })
        ] }),
        /* @__PURE__ */ jsx(Link, { to: "/shop", className: "link-pill", children: "Shop all \u2192" })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "grid grid-cols-2 gap-3 lg:grid-cols-4", children: collections.map((u) => {
        const count = published.filter((p) => Array.isArray(p.collections) && p.collections.includes(u.name)).length;
        if (count === 0) return null;
        return /* @__PURE__ */ jsxs(
          Link,
          {
            to: `/shop?collection=${u.slug}`,
            className: "group flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-md",
            children: [
              /* @__PURE__ */ jsx("div", { className: "h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-slate-50", children: /* @__PURE__ */ jsx(
                "img",
                {
                  src: u.image_url || repImage("laptops") || PLACEHOLDER,
                  alt: u.name,
                  loading: "lazy",
                  className: "h-full w-full object-contain p-1",
                  onError: (e) => {
                    e.currentTarget.src = PLACEHOLDER;
                  }
                }
              ) }),
              /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
                /* @__PURE__ */ jsx("p", { className: "font-display text-sm font-bold text-ink group-hover:text-primary", children: u.name }),
                /* @__PURE__ */ jsx("p", { className: "mt-0.5 text-[11px] text-muted line-clamp-2", children: u.description }),
                /* @__PURE__ */ jsxs("span", { className: "text-[10px] font-bold text-muted", children: [
                  count,
                  " product",
                  count !== 1 ? "s" : ""
                ] })
              ] })
            ]
          },
          u.slug
        );
      }) })
    ] }) }),
    flashSales.length > 0 && /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-white/10 p-4 shadow-xs sm:p-5", style: { background: C.navy }, children: [
      /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex min-w-0 items-center gap-2.5", children: [
          /* @__PURE__ */ jsx("span", { className: "h-7 w-1.5 shrink-0 rounded-full", style: { background: C.amber }, "aria-hidden": "true" }),
          /* @__PURE__ */ jsxs("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsxs("h2", { className: "flex items-center gap-1.5 truncate font-display text-lg font-extrabold text-white sm:text-xl", children: [
              /* @__PURE__ */ jsx(Zap, { className: "h-4 w-4", style: { color: C.amber } }),
              " Flash Sales"
            ] }),
            /* @__PURE__ */ jsx("p", { className: "truncate text-[11px] text-slate-300 sm:text-xs", children: "Limited-time prices while the timer runs." })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ jsx(CountdownPill, { endsAt: flashSales[0].ends_at, dark: true }),
          /* @__PURE__ */ jsxs(Link, { to: "/shop?offers=1", className: "inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-extrabold text-primary", children: [
            "All offers ",
            /* @__PURE__ */ jsx(ChevronRight, { className: "h-3.5 w-3.5" })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "product-row-track mt-4", children: flashSales.map((f) => {
        const p = published.find((x) => x.id === f.product_id);
        if (!p || seen.has(p.id)) return null;
        seen.add(p.id);
        return /* @__PURE__ */ jsx("div", { className: "product-row-card", children: /* @__PURE__ */ jsxs("div", { className: "market-card group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xs", children: [
          /* @__PURE__ */ jsx(Link, { to: `/product/${p.slug}`, className: "relative block aspect-square border-b border-line bg-white p-3", children: /* @__PURE__ */ jsx(
            "img",
            {
              src: p.image_url || PLACEHOLDER,
              alt: p.name,
              loading: "lazy",
              className: "h-full w-full object-contain",
              onError: (e) => {
                e.currentTarget.src = PLACEHOLDER;
              }
            }
          ) }),
          /* @__PURE__ */ jsxs("div", { className: "flex flex-1 flex-col gap-1.5 p-3", children: [
            /* @__PURE__ */ jsx(Link, { to: `/product/${p.slug}`, className: "line-clamp-2 min-h-[2.4em] text-xs font-semibold text-ink hover:text-primary", children: p.name }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-baseline gap-1.5", children: [
              /* @__PURE__ */ jsx("span", { className: "text-base font-extrabold text-ink", children: formatKES(f.promo_price) }),
              /* @__PURE__ */ jsx("span", { className: "text-[11px] text-muted line-through", children: formatKES(p.selling_price) })
            ] })
          ] })
        ] }) }, f.id);
      }) })
    ] }) }),
    /* @__PURE__ */ jsx(RecentlyViewed, {}),
    /* @__PURE__ */ jsx("div", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between", children: [
      /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: "Questions about an order or a product?" }),
      /* @__PURE__ */ jsx(
        Link,
        {
          to: "/contact",
          className: "inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-primary-hover",
          children: "Contact Us \u2192"
        }
      )
    ] }) }),
    /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsx("div", { className: "rounded-xl border border-line bg-white p-6 shadow-xs sm:p-8", children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h2", { className: "font-display text-xl font-bold text-ink", children: "Learn & Buy Smarter" }),
        /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-muted", children: "Guides and answers to help you choose the right laptop, storage and accessories." })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap gap-2", children: [
        /* @__PURE__ */ jsx(Link, { to: "/laptop-finder", className: "btn btn-primary !h-10 text-xs font-bold", children: "Laptop Finder" }),
        /* @__PURE__ */ jsx(Link, { to: "/blog", className: "btn btn-primary !h-10 text-xs font-bold", children: "Visit the Blog" }),
        /* @__PURE__ */ jsx(Link, { to: "/faq", className: "btn btn-outline !h-10 text-xs font-bold", children: "Buying FAQs" })
      ] })
    ] }) }) }),
    /* @__PURE__ */ jsx("section", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-line bg-white p-6 shadow-xs sm:p-8", children: [
      /* @__PURE__ */ jsxs("div", { className: "mx-auto mb-8 max-w-xl text-center", children: [
        /* @__PURE__ */ jsx("h2", { className: "font-display text-xl font-bold text-ink", children: "Why Buy From OREMITECH?" }),
        /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-muted", children: "Kenyan technology marketplace committed to verified hardware specifications and transparent pricing." })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "grid gap-6 md:grid-cols-3", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-4", children: [
          /* @__PURE__ */ jsx("div", { className: "grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary", children: /* @__PURE__ */ jsx(BadgeCheck, { className: "h-6 w-6" }) }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display text-sm font-bold text-ink", children: "Verified Specifications" }),
            /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs leading-relaxed text-muted", children: "Each listing shows the processor, memory, storage and other specifications provided for that product, so you can compare with confidence." })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-4", children: [
          /* @__PURE__ */ jsx("div", { className: "grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-ink", children: /* @__PURE__ */ jsx(Truck, { className: "h-6 w-6" }) }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display text-sm font-bold text-ink", children: "Delivery Options at Checkout" }),
            /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs leading-relaxed text-muted", children: "Enter your county, town and address at checkout to see the delivery options and any applicable charges for your location before you pay." })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-4", children: [
          /* @__PURE__ */ jsx("div", { className: "grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary", children: /* @__PURE__ */ jsx(ShieldCheck, { className: "h-6 w-6" }) }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("h3", { className: "font-display text-sm font-bold text-ink", children: "Clear Order Tracking" }),
            /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs leading-relaxed text-muted", children: "Follow your order from confirmation through to delivery using your order number and phone number on our order tracking page." })
          ] })
        ] })
      ] })
    ] }) })
  ] });
}
function HomeSkeleton() {
  return /* @__PURE__ */ jsx("div", { className: "wrap mt-8", children: /* @__PURE__ */ jsxs("div", { className: "rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4", children: [
    /* @__PURE__ */ jsx("div", { className: "h-6 w-40 rounded bg-slate-200" }),
    /* @__PURE__ */ jsx("p", { className: "mt-2 text-xs text-muted", children: "Loading products\u2026" }),
    /* @__PURE__ */ jsx("div", { className: "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6", children: Array.from({ length: 6 }).map((_, i) => /* @__PURE__ */ jsxs("div", { className: "overflow-hidden rounded-xl border border-line bg-white", children: [
      /* @__PURE__ */ jsx("div", { className: "aspect-square w-full bg-slate-100" }),
      /* @__PURE__ */ jsxs("div", { className: "space-y-2 p-3", children: [
        /* @__PURE__ */ jsx("div", { className: "h-3 w-3/4 rounded bg-slate-200" }),
        /* @__PURE__ */ jsx("div", { className: "h-3 w-1/2 rounded bg-slate-200" }),
        /* @__PURE__ */ jsx("div", { className: "h-4 w-1/3 rounded bg-slate-200" })
      ] })
    ] }, i)) })
  ] }) });
}
export {
  Home as default
};
//# sourceMappingURL=home.js.map
