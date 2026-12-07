import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { useProductStore } from "@/store/productStore";
import { useCartStore } from "@/store/cartStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { useAuthStore } from "@/store/authStore";
import { usePageMeta } from "@/components/Analytics";
import { useSettingsStore } from "@/store/settingsStore";
import { getSupabase } from "@/lib/supabase";
import { trackActivity } from "@/lib/activity";
import ProductRow from "@/components/ProductRow/ProductRow";
import ImageGallery from "@/components/ImageGallery/ImageGallery";
import RecentlyViewed, { recordRecentlyViewed } from "@/components/RecentlyViewed";
import { formatKES, whatsappHref, clampQuantity, availableUnits } from "@/lib/commerce";
import { KENYA_COUNTIES } from "@/lib/kenyaCounties";
import DOMPurify from "dompurify";
import parse from "html-react-parser";
import {
  Heart,
  ShoppingCart,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Minus,
  Plus,
  Star,
  User,
  Store,
  RotateCcw,
  X,
  Tag,
  Zap,
  Home,
  ChevronRight,
  Loader2,
  Package,
  Check
} from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
const PLACEHOLDER = "/images/products/laptop-placeholder.svg";
function toRowItem(p) {
  return {
    id: p.id,
    name: p.name,
    price: p.selling_price,
    old_price: p.comparison_price ?? 0,
    rating: p.rating ?? 0,
    reviews: p.review_count ?? 0,
    image: p.image_url ?? "",
    link: `/product/${p.slug}`
  };
}
function RatingDistribution({ productId, avgRating, reviewCount }) {
  const supabase = getSupabase();
  const [distribution, setDistribution] = useState({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!supabase || !productId) {
      setLoading(false);
      return;
    }
    let active = true;
    supabase.from("product_reviews").select("rating").eq("product_id", productId).eq("status", "published").then(({ data }) => {
      if (!active) return;
      const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      if (data) {
        data.forEach((r) => {
          dist[r.rating] = (dist[r.rating] || 0) + 1;
        });
      }
      setDistribution(dist);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [supabase, productId]);
  if (loading || reviewCount === 0) return null;
  const maxCount = Math.max(...Object.values(distribution));
  return /* @__PURE__ */ jsx("div", { className: "space-y-2", children: [5, 4, 3, 2, 1].map((star) => {
    const count = distribution[star] || 0;
    const pct = maxCount > 0 ? count / maxCount * 100 : 0;
    return /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
      /* @__PURE__ */ jsx("span", { className: "text-sm text-muted w-6 text-right", children: star }),
      /* @__PURE__ */ jsx(Star, { className: "h-4 w-4 fill-primary text-primary" }),
      /* @__PURE__ */ jsx("div", { className: "flex-1 h-2 bg-line rounded-full overflow-hidden", children: /* @__PURE__ */ jsx(
        "div",
        {
          className: "h-full bg-primary rounded-full transition-all",
          style: { width: `${pct}%` }
        }
      ) }),
      /* @__PURE__ */ jsx("span", { className: "text-sm text-muted w-16 text-right", children: count })
    ] }, star);
  }) });
}
function FlashCountdown({ endsAt }) {
  const end = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, end - Date.now()));
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, end - Date.now())), 1e3);
    return () => clearInterval(t);
  }, [end]);
  if (remaining <= 0) return /* @__PURE__ */ jsx("span", { className: "text-sm font-bold text-error", children: "Sale ended" });
  const d = Math.floor(remaining / 864e5);
  const h = Math.floor(remaining % 864e5 / 36e5);
  const m = Math.floor(remaining % 36e5 / 6e4);
  const s = Math.floor(remaining % 6e4 / 1e3);
  const pad = (n) => String(n).padStart(2, "0");
  return /* @__PURE__ */ jsxs("span", { className: "text-sm font-bold text-primary", children: [
    "Ends in: ",
    d ? `${d}d ` : "",
    pad(h),
    ":",
    pad(m),
    ":",
    pad(s)
  ] });
}
function ProductDetail() {
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164);
  const { user } = useAuthStore();
  const { slug, id } = useParams();
  const identifier = slug || id;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const buyIntent = searchParams.get("buy") === "1";
  const buyHandled = useRef(false);
  const { fetchProductBySlug, fetchRelated } = useProductStore();
  const addItem = useCartStore((state) => state.addItem);
  const inWishlist = useWishlistStore((state) => identifier ? state.has(identifier) : false);
  const toggleWishlist = useWishlistStore((state) => state.toggle);
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [moreFromStore, setMoreFromStore] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [mainImg, setMainImg] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [userReview, setUserReview] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewBody, setReviewBody] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState(null);
  const [canReview, setCanReview] = useState(null);
  const [enqName, setEnqName] = useState("");
  const [enqPhone, setEnqPhone] = useState("");
  const [enqMessage, setEnqMessage] = useState("");
  const [submittingEnq, setSubmittingEnq] = useState(false);
  const [enqFeedback, setEnqFeedback] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("spec");
  const [reportDetails, setReportDetails] = useState("");
  const [reportName, setReportName] = useState("");
  const [reportContact, setReportContact] = useState("");
  const [reportState, setReportState] = useState("idle");
  const [reportError, setReportError] = useState(null);
  const [activeTab, setActiveTab] = useState("description");
  const [specsExpanded, setSpecsExpanded] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [specTemplate, setSpecTemplate] = useState([]);
  const [deliveryCounty, setDeliveryCounty] = useState("Nairobi");
  const [deliveryArea, setDeliveryArea] = useState("");
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [flashSale, setFlashSale] = useState(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [promotions, setPromotions] = useState([]);
  const [isSidebarSticky, setIsSidebarSticky] = useState(false);
  const sidebarRef = useRef(null);
  const mainContentRef = useRef(null);
  const pageTitle = product ? product.seo_title || product.name : "Product \xB7 OREMITECH";
  const pageDescription = product ? product.seo_description || product.description || "" : "";
  usePageMeta(pageTitle, pageDescription);
  useEffect(() => {
    if (!product?.category_slug) {
      setSpecTemplate([]);
      return;
    }
    let active = true;
    const supabase = getSupabase();
    if (!supabase) return;
    supabase.from("spec_templates").select("fields, categories!inner(slug)").eq("categories.slug", product.category_slug).eq("is_active", true).limit(1).maybeSingle().then(({ data }) => {
      if (active) setSpecTemplate(data?.fields || []);
    });
    return () => {
      active = false;
    };
  }, [product?.category_slug]);
  useEffect(() => {
    let isMounted = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMainImg(0);
    if (!identifier) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchProductBySlug(identifier).then(async (found) => {
      if (!isMounted) return;
      setProduct(found);
      if (found) {
        recordRecentlyViewed(found.id);
        void trackActivity({
          eventType: "product_viewed",
          productId: found.id,
          metadata: { slug: found.slug, name: found.name }
        });
        const supabase = getSupabase();
        if (supabase) {
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          supabase.from("flash_sales").select("promo_price, ends_at, stock_limit, units_sold").eq("product_id", found.id).eq("is_active", true).lte("starts_at", nowIso).gt("ends_at", nowIso).order("created_at", { ascending: false }).limit(1).then(({ data }) => {
            if (isMounted) setFlashSale(data && data[0] ? data[0] : null);
          });
          supabase.rpc("get_store_follower_count").then(({ data }) => {
            if (isMounted) setFollowerCount(Number(data) || 0);
          });
          if (user) {
            supabase.rpc("current_user_follows_store").then(({ data }) => {
              if (isMounted) setIsFollowing(Boolean(data));
            });
          }
          supabase.from("promotional_banners").select("id, title, subtitle, image_url, href").eq("is_active", true).lte("sort_order", 10).order("sort_order").limit(3).then(({ data }) => {
            if (isMounted && data) {
              setPromotions(data.map((p) => ({
                id: p.id,
                title: p.title,
                description: p.subtitle || "",
                icon: p.image_url || "",
                type: "banner"
              })));
            }
          });
        }
        fetchRelated(found).then((rel) => {
          if (isMounted) setRelated(rel);
        });
        if (supabase && found.brand_slug) {
          supabase.from("catalogue_products").select("*").eq("brand_slug", found.brand_slug).neq("id", found.id).limit(4).then(({ data }) => {
            if (isMounted && data) {
              const mapped = data.map((row) => {
                const p = row;
                return {
                  id: p.id,
                  slug: p.slug,
                  name: p.name,
                  selling_price: p.selling_price,
                  comparison_price: p.comparison_price,
                  image_url: p.image_url,
                  brand_name: p.brand_name,
                  category_slug: p.category_slug,
                  category_name: p.category_name,
                  availability: p.availability,
                  rating: p.rating,
                  review_count: p.review_count
                };
              });
              setMoreFromStore(mapped);
            }
          });
        }
        await loadReviews(found.id);
      }
      setLoading(false);
    }).catch(() => {
      if (isMounted) {
        setProduct(null);
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [identifier, fetchProductBySlug, fetchRelated, user]);
  useEffect(() => {
    if (!product || !deliveryArea.trim()) {
      setDeliveryInfo(null);
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    let active = true;
    setDeliveryLoading(true);
    supabase.functions.invoke("get-delivery-fees", {
      body: { county: deliveryCounty, town: deliveryArea.trim(), subtotal: product.selling_price }
    }).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) {
        setDeliveryInfo({ supported: false, fee: 0, zone: null, message: "Delivery is temporarily unavailable. Please try again later.", cod: false, method: null });
      } else {
        setDeliveryInfo({
          supported: data.supported ?? false,
          fee: data.delivery_fee ?? 0,
          zone: data.zone_name ?? null,
          message: data.message ?? null,
          cod: data.cod_eligible ?? false,
          method: data.delivery_method ?? null
        });
      }
    }).catch(() => {
      if (active) setDeliveryInfo({ supported: false, fee: 0, zone: null, message: "Delivery is temporarily unavailable.", cod: false, method: null });
    }).finally(() => {
      if (active) setDeliveryLoading(false);
    });
    return () => {
      active = false;
    };
  }, [product, deliveryCounty, deliveryArea]);
  useEffect(() => {
    const sidebar = sidebarRef.current;
    const mainContent = mainContentRef.current;
    if (!sidebar || !mainContent) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSidebarSticky(!entry.isIntersecting);
      },
      { rootMargin: "0px", threshold: 0 }
    );
    observer.observe(mainContent);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!buyIntent || !user || !product || buyHandled.current) return;
    const max = availableUnits(product.owned_available, product.supplier_available);
    if (max <= 0) return;
    buyHandled.current = true;
    addItem(product, 1).then((ok) => {
      if (ok) navigate("/checkout");
      else navigate("/cart");
    });
  }, [buyIntent, user, product, addItem, navigate]);
  const loadReviews = async (productId) => {
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const [publishedRes, ownRes] = await Promise.all([
        supabase.from("product_reviews").select(`id, rating, body, created_at, profiles(full_name)`).eq("product_id", productId).eq("status", "published").order("created_at", { ascending: false }),
        user ? supabase.from("product_reviews").select("id, rating, body, status").eq("product_id", productId).eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null, error: null })
      ]);
      if (publishedRes.error) throw publishedRes.error;
      const rows = publishedRes.data ?? [];
      setReviews(rows);
      setReviewCount(rows.length);
      setAvgRating(rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.rating, 0) / rows.length * 10) / 10 : 0);
      if (ownRes && !ownRes.error && ownRes.data) setUserReview(ownRes.data);
      if (user) {
        const { data: eligible, error: eligErr } = await supabase.rpc("has_purchased_product", { p_product_id: productId });
        if (!eligErr) setCanReview(Boolean(eligible));
      }
    } catch (err) {
      setReviewFeedback(`Could not load reviews: ${err.message}`);
    }
  };
  useEffect(() => {
    if (!product) return;
    const head = document.head;
    const baseUrl = window.location.origin;
    const productUrl = `${baseUrl}/product/${product.slug}`;
    const title = product.seo_title || `${product.name} \xB7 OREMITECH`;
    const description = product.seo_description || product.description || "";
    const imageUrl = product.images?.[0]?.url || product.image_url || "";
    head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    const addMeta = (name, content, property) => {
      const meta = document.createElement("meta");
      meta.setAttribute("data-seo", "true");
      if (property) meta.setAttribute("property", name);
      else meta.setAttribute("name", name);
      meta.setAttribute("content", content);
      head.appendChild(meta);
    };
    document.title = title;
    const existingCanonical = head.querySelector('link[rel="canonical"][data-seo]');
    if (!existingCanonical) {
      const link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      link.setAttribute("href", productUrl);
      link.setAttribute("data-seo", "true");
      head.appendChild(link);
    }
    addMeta("description", description);
    addMeta("robots", "index,follow");
    addMeta("og:type", "product", true);
    addMeta("og:title", product.seo_social_title || title, true);
    addMeta("og:description", product.seo_social_description || description, true);
    addMeta("og:url", productUrl, true);
    if (imageUrl) addMeta("og:image", imageUrl, true);
    addMeta("og:price:amount", String(product.selling_price), true);
    addMeta("og:price:currency", "KES", true);
    addMeta("product:price:amount", String(product.selling_price), true);
    addMeta("product:price:currency", "KES", true);
    addMeta("product:availability", product.availability, true);
    const jsonLd = document.createElement("script");
    jsonLd.setAttribute("type", "application/ld+json");
    jsonLd.setAttribute("data-seo", "true");
    const offerAvailability = product.availability === "in_stock" ? "https://schema.org/InStock" : product.availability === "supplier" ? "https://schema.org/LimitedAvailability" : "https://schema.org/OutOfStock";
    const structuredData = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name: product.name,
      image: imageUrl || null,
      description: description || null,
      brand: { "@type": "Brand", name: product.brand_name || null },
      offers: { "@type": "Offer", price: String(product.selling_price), priceCurrency: "KES", availability: offerAvailability, url: productUrl }
    };
    if (product.comparison_price && product.comparison_price > product.selling_price) {
      structuredData.aggregateOffer = { "@type": "AggregateOffer", lowPrice: String(product.selling_price), highPrice: String(product.comparison_price), priceCurrency: "KES" };
    }
    jsonLd.textContent = JSON.stringify(structuredData);
    head.appendChild(jsonLd);
    return () => {
      head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    };
  }, [product]);
  const handleFollow = async () => {
    if (!user) {
      navigate("/login", { state: { from: `/product/${product?.slug}` } });
      return;
    }
    setFollowLoading(true);
    const supabase = getSupabase();
    if (!supabase) {
      setFollowLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase.rpc("toggle_store_follow");
      if (error) throw error;
      const nowFollowing = data;
      setIsFollowing(nowFollowing);
      setFollowerCount((prev) => nowFollowing ? prev + 1 : prev - 1);
    } catch (err) {
      console.error("Follow error:", err);
    } finally {
      setFollowLoading(false);
    }
  };
  const handleAddToCart = async () => {
    if (!isAvailable) return;
    const success = await addItem(product, quantity);
    if (success) {
      setFeedback(`Added ${quantity} item(s) to your cart!`);
      setTimeout(() => setFeedback(null), 3500);
      void trackActivity({
        eventType: "product_added_to_cart",
        productId: product.id,
        metadata: { name: product.name, slug: product.slug, quantity }
      });
    } else {
      setFeedback("Unable to add item. Check available stock.");
    }
  };
  const handleBuyNow = async () => {
    if (!isAvailable) return;
    if (!user) {
      navigate("/login", { state: { from: `/product/${product?.slug}?buy=1` } });
      return;
    }
    const success = await addItem(product, quantity);
    if (success) {
      void trackActivity({
        eventType: "product_added_to_cart",
        productId: product.id,
        metadata: { name: product.name, slug: product.slug, buyNow: true, quantity }
      });
      navigate("/checkout");
    }
  };
  const submitReport = async (e) => {
    e.preventDefault();
    setReportError(null);
    if (!product) return;
    setReportState("sending");
    const supabase = getSupabase();
    if (!supabase) {
      setReportError("Database not configured.");
      setReportState("idle");
      return;
    }
    const { error } = await supabase.from("product_reports").insert({
      product_id: product.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
      name: reportName.trim() || null,
      contact: reportContact.trim() || null
    });
    if (error) {
      setReportError(error.message);
      setReportState("idle");
      return;
    }
    setReportState("done");
  };
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: product?.name, url: window.location.href }).catch(() => {
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setFeedback("Link copied!");
      setTimeout(() => setFeedback(null), 2e3);
    }
  };
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      setReviewFeedback("Please sign in to leave a review.");
      return;
    }
    if (userReview) {
      setReviewFeedback("You have already submitted a review for this product.");
      return;
    }
    if (!reviewRating || reviewRating < 1 || reviewRating > 5) {
      setReviewFeedback("Please select a rating between 1 and 5 stars.");
      return;
    }
    if (!reviewBody || reviewBody.trim().length < 2) {
      setReviewFeedback("Please write a short review (2+ characters).");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      const { error } = await supabase.from("product_reviews").insert({ product_id: product.id, user_id: user.id, rating: reviewRating, body: reviewBody.trim() });
      if (error) throw error;
      setReviewFeedback("Thanks! Your review is pending approval before it appears.");
      setReviewRating(0);
      setReviewBody("");
      setUserReview({ id: "", rating: reviewRating, body: reviewBody.trim(), status: "pending" });
      await loadReviews(product.id);
    } catch (err) {
      setReviewFeedback(`Could not submit review: ${err.message}`);
    } finally {
      setSubmittingReview(false);
    }
  };
  const handleSubmitEnquiry = async (e) => {
    e.preventDefault();
    if (!enqName || enqName.trim().length < 2) {
      setEnqFeedback("Please enter your name.");
      return;
    }
    if (!enqMessage || enqMessage.trim().length < 5) {
      setEnqFeedback("Please write a short message (5+ characters).");
      return;
    }
    const supabase = getSupabase();
    if (!supabase) return;
    setSubmittingEnq(true);
    setEnqFeedback(null);
    try {
      const { error } = await supabase.from("customer_inquiries").insert({ name: enqName.trim(), phone: enqPhone.trim() || null, message: enqMessage.trim(), product_id: product.id });
      if (error) throw error;
      setEnqFeedback("Your enquiry has been logged. We'll contact you shortly.");
      setEnqName("");
      setEnqPhone("");
      setEnqMessage("");
    } catch (err) {
      setEnqFeedback(`Could not log enquiry: ${err.message}`);
    } finally {
      setSubmittingEnq(false);
    }
  };
  if (loading) {
    return /* @__PURE__ */ jsxs("div", { className: "wrap py-8", children: [
      /* @__PURE__ */ jsxs("div", { className: "mb-8 animate-pulse", children: [
        /* @__PURE__ */ jsx("div", { className: "h-6 w-48 bg-muted/50 rounded mb-2" }),
        /* @__PURE__ */ jsx("div", { className: "h-4 w-64 bg-muted/50 rounded" })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "grid gap-8 lg:grid-cols-[1fr_380px]", children: [
        /* @__PURE__ */ jsx("div", { className: "lg:col-span-1", children: /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
          /* @__PURE__ */ jsx("div", { className: "aspect-square rounded-xl border border-line bg-muted/50 mb-3" }),
          /* @__PURE__ */ jsx("div", { className: "flex gap-2", children: [...Array(4)].map((_, i) => /* @__PURE__ */ jsx("div", { className: "w-20 rounded-lg border border-line bg-muted/50 shrink-0" }, i)) })
        ] }) }),
        /* @__PURE__ */ jsx("div", { className: "lg:col-span-1 min-w-0", children: /* @__PURE__ */ jsxs("div", { className: "card p-5 space-y-4 animate-pulse", children: [
          /* @__PURE__ */ jsx("div", { className: "h-4 w-32 bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-8 w-full bg-muted/50 rounded" }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ jsx("div", { className: "h-5 w-20 bg-muted/50 rounded" }),
            /* @__PURE__ */ jsx("div", { className: "h-5 w-24 bg-muted/50 rounded" })
          ] }),
          /* @__PURE__ */ jsx("div", { className: "h-10 w-32 bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-12 w-full bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-12 w-48 bg-primary/10 rounded" })
        ] }) }),
        /* @__PURE__ */ jsx("div", { className: "lg:col-span-1 hidden lg:block", children: /* @__PURE__ */ jsx("div", { className: "sticky top-24 space-y-4", children: /* @__PURE__ */ jsxs("div", { className: "h-fit rounded-xl border border-line bg-white p-5 shadow-sm space-y-4 animate-pulse", children: [
          /* @__PURE__ */ jsx("div", { className: "h-10 w-full bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-10 w-full bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-10 w-full bg-muted/50 rounded" }),
          /* @__PURE__ */ jsx("div", { className: "h-12 w-full bg-primary/10 rounded" })
        ] }) }) })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "mt-8 space-y-4 animate-pulse", children: [
        /* @__PURE__ */ jsx("div", { className: "flex gap-4", children: [...Array(3)].map((_, i) => /* @__PURE__ */ jsx("div", { className: "h-8 w-24 bg-muted/50 rounded" }, i)) }),
        /* @__PURE__ */ jsx("div", { className: "space-y-3", children: [...Array(5)].map((_, i) => /* @__PURE__ */ jsx("div", { className: "h-6 w-full bg-muted/50 rounded" }, i)) })
      ] })
    ] });
  }
  if (!product) {
    return /* @__PURE__ */ jsx("div", { className: "page py-16", children: /* @__PURE__ */ jsxs("div", { className: "wrap text-center", children: [
      /* @__PURE__ */ jsx("h1", { className: "text-2xl font-bold text-ink", children: "Product Not Found" }),
      /* @__PURE__ */ jsx("p", { className: "mt-2 text-muted", children: "The requested product could not be found or may no longer be available." }),
      /* @__PURE__ */ jsxs(Link, { to: "/shop", className: "btn btn-primary mt-6 inline-flex", children: [
        /* @__PURE__ */ jsx(ShoppingCart, { className: "h-5 w-5 mr-2" }),
        "Browse All Products"
      ] })
    ] }) });
  }
  const maxStock = availableUnits(product.owned_available, product.supplier_available);
  const isAvailable = maxStock > 0;
  const images = product.images?.length > 0 ? product.images.map((img) => ({ url: img.url, alt: img.alt || product.name })) : [{ url: product.image_url || PLACEHOLDER, alt: product.name }];
  const activeImg = images[mainImg] || images[0];
  const discountPercent = product.comparison_price && product.comparison_price > product.selling_price ? Math.round((1 - product.selling_price / product.comparison_price) * 100) : 0;
  const stockLabel = !isAvailable ? "Out of stock" : maxStock <= 3 ? `Only ${maxStock} left` : "In stock";
  const stockColor = !isAvailable ? "text-error" : maxStock <= 3 ? "text-primary" : "text-success";
  const fallbackSpecs = {
    processor_model: product.processor_model || "",
    ram: product.ram ? `${product.ram} ${product.ram_type || ""}`.trim() : "",
    storage_capacity: product.storage_capacity ? product.storage_type && !product.storage_capacity.toUpperCase().includes(product.storage_type.toUpperCase()) ? `${product.storage_capacity} ${product.storage_type}`.trim() : product.storage_capacity : "",
    screen_size: product.screen_size || "",
    screen_resolution: product.screen_resolution || "",
    graphics: product.graphics || "",
    operating_system: product.operating_system || "",
    battery_condition: product.battery_condition || "",
    keyboard_layout: product.keyboard_layout || "",
    warranty: product.warranty || "",
    weight: product.weight || "",
    colour: product.colour || ""
  };
  const specs = [];
  if (product.brand_name) specs.push({ label: "Brand", value: product.brand_name });
  const templateLabels = new Set(specTemplate.map((f) => f.label));
  if (specTemplate.length > 0) {
    for (const f of specTemplate) {
      const value = product.extra_specs?.[f.key] || fallbackSpecs[f.key] || "";
      if (value) specs.push({ label: f.label, value });
    }
  }
  if (product.operating_system && !templateLabels.has("Operating System"))
    specs.push({ label: "Operating System", value: product.operating_system });
  if (product.processor_model && !templateLabels.has("Processor"))
    specs.push({ label: "Processor", value: product.processor_model });
  if (product.ram && !templateLabels.has("RAM"))
    specs.push({ label: "RAM", value: `${product.ram} ${product.ram_type || ""}`.trim() });
  if (product.storage_capacity && !templateLabels.has("Storage"))
    specs.push({ label: "Storage", value: product.storage_type && !product.storage_capacity.toUpperCase().includes(product.storage_type.toUpperCase()) ? `${product.storage_capacity} ${product.storage_type}`.trim() : product.storage_capacity });
  if (product.screen_size && !templateLabels.has("Screen Size"))
    specs.push({ label: "Screen Size", value: product.screen_size });
  if (product.graphics && !templateLabels.has("Graphics"))
    specs.push({ label: "Graphics", value: product.graphics });
  if (product.battery_condition && !templateLabels.has("Battery"))
    specs.push({ label: "Battery", value: product.battery_condition });
  if (product.keyboard_layout && !templateLabels.has("Keyboard"))
    specs.push({ label: "Keyboard", value: product.keyboard_layout });
  if (product.warranty && !templateLabels.has("Warranty"))
    specs.push({ label: "Warranty", value: product.warranty });
  if (product.weight && !templateLabels.has("Weight"))
    specs.push({ label: "Weight", value: product.weight });
  if (product.colour && !templateLabels.has("Colour"))
    specs.push({ label: "Colour", value: product.colour });
  const waText = `Hello OREMITECH, I am interested in: ${product.name} (Price: ${formatKES(product.selling_price)}). Is it currently available for delivery?`;
  const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null;
  const deliveryOptions = [
    {
      id: "express",
      icon: Zap,
      title: "Express Delivery",
      subtitle: "Fastest delivery option",
      fee: deliveryInfo?.fee || 0,
      date: "Tomorrow, 9AM - 1PM",
      badge: "Recommended",
      highlight: true
    },
    {
      id: "pickup",
      icon: Store,
      title: "Pickup Station",
      subtitle: "Collect from nearest station",
      fee: Math.max(0, (deliveryInfo?.fee || 200) - 100),
      date: "Tomorrow, 10AM - 6PM",
      badge: "Save KES 100",
      highlight: false
    },
    {
      id: "door",
      icon: Home,
      title: "Door Delivery",
      subtitle: "Delivered to your address",
      fee: deliveryInfo?.fee || 200,
      date: "Tomorrow - Day after, 8AM - 8PM",
      badge: "Standard",
      highlight: false
    }
  ];
  return /* @__PURE__ */ jsx("div", { className: "min-h-screen bg-[#F1F1F2] pb-20 lg:pb-12", children: /* @__PURE__ */ jsxs("div", { className: "wrap py-5", children: [
    /* @__PURE__ */ jsx("div", { className: "mb-4 rounded-lg border border-line bg-white px-3.5 py-2 shadow-2xs", children: /* @__PURE__ */ jsxs("nav", { className: "flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted", "aria-label": "Breadcrumb", children: [
      /* @__PURE__ */ jsx(Link, { to: "/", className: "hover:text-primary", children: "Home" }),
      /* @__PURE__ */ jsx(ChevronRight, { className: "h-3.5 w-3.5" }),
      /* @__PURE__ */ jsx(Link, { to: "/shop", className: "hover:text-primary", children: "Shop" }),
      /* @__PURE__ */ jsx(ChevronRight, { className: "h-3.5 w-3.5" }),
      /* @__PURE__ */ jsx(Link, { to: `/shop?category=${product.category_slug}`, className: "hover:text-primary", children: product.category_name }),
      /* @__PURE__ */ jsx(ChevronRight, { className: "h-3.5 w-3.5" }),
      /* @__PURE__ */ jsx("span", { className: "truncate max-w-[240px] sm:max-w-md font-bold text-ink", children: product.name })
    ] }) }),
    /* @__PURE__ */ jsxs("div", { className: "grid gap-6 lg:grid-cols-[1fr_380px]", children: [
      /* @__PURE__ */ jsxs("div", { className: "lg:col-span-1", ref: mainContentRef, children: [
        /* @__PURE__ */ jsxs("div", { className: "grid gap-6 mb-6 lg:grid-cols-[380px_1fr]", children: [
          /* @__PURE__ */ jsx("div", { className: "lg:sticky lg:top-24", children: /* @__PURE__ */ jsx(
            ImageGallery,
            {
              images,
              mainImg,
              setMainImg,
              flashSale: !!flashSale,
              discountPercent
            }
          ) }),
          /* @__PURE__ */ jsx("div", { className: "space-y-6", children: /* @__PURE__ */ jsxs("div", { className: "card p-5", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2 mb-3", children: [
              flashSale && /* @__PURE__ */ jsx("span", { className: "bg-error text-white text-[10px] font-bold px-2 py-1 rounded", children: "Flash Sale" }),
              /* @__PURE__ */ jsx("span", { className: "bg-primary/10 text-primary text-[10px] font-bold px-2 py-1 rounded", children: product.brand_name || "Verified Tech" }),
              product.laptop_condition && /* @__PURE__ */ jsx("span", { className: "bg-muted/10 text-muted text-[10px] font-semibold px-2 py-1 rounded", children: product.laptop_condition === "new" ? "Brand New" : product.laptop_condition === "refurbished" ? "Certified Refurbished" : "Open Box" })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-start justify-between gap-3 mb-3", children: [
              /* @__PURE__ */ jsx("h1", { className: "text-xl font-bold text-ink leading-snug flex-1 pr-4", children: product.name }),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => toggleWishlist(product.id),
                  className: `p-2 rounded border transition-colors ${inWishlist ? "border-primary text-primary bg-primary/10" : "border-line text-muted hover:border-primary hover:text-primary"}`,
                  "aria-label": inWishlist ? "Remove from wishlist" : "Add to wishlist",
                  children: /* @__PURE__ */ jsx(Heart, { className: `h-5 w-5 ${inWishlist ? "fill-current" : ""}` })
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("p", { className: "text-sm text-muted mb-3 truncate", children: [
              product.brand_name,
              " \xB7 ",
              product.category_name
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 mb-4", children: [
              /* @__PURE__ */ jsx("div", { className: "flex gap-0.5", children: [1, 2, 3, 4, 5].map((s) => /* @__PURE__ */ jsx(
                Star,
                {
                  className: `h-5 w-5 ${s <= Math.round(avgRating) ? "fill-primary text-primary" : "text-line"}`
                },
                s
              )) }),
              /* @__PURE__ */ jsx("span", { className: "font-bold text-ink", children: avgRating > 0 ? avgRating.toFixed(1) : "New" }),
              /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  onClick: () => setActiveTab("reviews"),
                  className: "text-primary hover:underline text-sm font-medium",
                  children: [
                    "(",
                    reviewCount,
                    " reviews)"
                  ]
                }
              ),
              /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-success/10 text-success ml-2", children: [
                /* @__PURE__ */ jsx(CheckCircle2, { className: "h-3 w-3 mr-1" }),
                " Genuine Product"
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-end gap-3 flex-wrap mb-3", children: [
              /* @__PURE__ */ jsx("span", { className: "text-2xl sm:text-3xl font-extrabold text-ink tabular-nums", children: formatKES(product.selling_price) }),
              product.comparison_price && product.comparison_price > product.selling_price && /* @__PURE__ */ jsx("span", { className: "text-base sm:text-lg text-muted line-through self-end tabular-nums", children: formatKES(product.comparison_price) }),
              discountPercent > 0 && /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center px-2 py-0.5 rounded text-xs font-extrabold bg-error/10 text-error self-end", children: [
                "-",
                discountPercent,
                "%"
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "lg:hidden mb-4 space-y-3 rounded-xl border border-line bg-page/60 p-3.5", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between text-xs", children: [
                /* @__PURE__ */ jsx("span", { className: `font-extrabold ${stockColor}`, children: stockLabel }),
                maxStock > 0 && maxStock <= 10 && /* @__PURE__ */ jsxs("span", { className: "text-muted", children: [
                  "(",
                  maxStock,
                  " available)"
                ] })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-3", children: [
                /* @__PURE__ */ jsx("span", { className: "text-xs font-bold text-muted", children: "Quantity" }),
                /* @__PURE__ */ jsxs("div", { className: "flex items-center rounded-lg border border-line bg-white overflow-hidden", children: [
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => setQuantity((q) => clampQuantity(q - 1, maxStock)),
                      disabled: quantity <= 1,
                      className: "grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40",
                      "aria-label": "Decrease quantity",
                      children: /* @__PURE__ */ jsx(Minus, { className: "h-4 w-4" })
                    }
                  ),
                  /* @__PURE__ */ jsx("span", { className: "w-10 text-center text-sm font-bold text-ink border-x border-line", children: quantity }),
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => setQuantity((q) => clampQuantity(q + 1, maxStock)),
                      disabled: quantity >= maxStock,
                      className: "grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40",
                      "aria-label": "Increase quantity",
                      children: /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" })
                    }
                  )
                ] })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2", children: [
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    onClick: handleAddToCart,
                    disabled: !isAvailable,
                    className: "btn btn-primary !h-10 gap-1.5 text-xs font-extrabold",
                    children: [
                      /* @__PURE__ */ jsx(ShoppingCart, { className: "h-4 w-4" }),
                      " Add to Cart"
                    ]
                  }
                ),
                /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    onClick: handleBuyNow,
                    disabled: !isAvailable,
                    className: "btn btn-dark !h-10 text-xs font-extrabold",
                    children: "Buy Now"
                  }
                )
              ] }),
              feedback && /* @__PURE__ */ jsx("div", { className: "rounded-lg border border-primary/20 bg-primary/10 p-2 text-center text-xs font-bold text-primary", children: feedback }),
              waLink && /* @__PURE__ */ jsxs("a", { href: waLink, target: "_blank", rel: "noreferrer", className: "btn btn-outline w-full !h-10 gap-2 text-xs font-bold", children: [
                /* @__PURE__ */ jsx(WhatsAppIcon, { className: "h-4 w-4 text-[#25D366]" }),
                "Inquire via WhatsApp"
              ] })
            ] }),
            flashSale && (() => {
              const left = flashSale.stock_limit ? Math.max(0, flashSale.stock_limit - flashSale.units_sold) : Math.max(0, maxStock);
              const limit = flashSale.stock_limit ?? Math.max(left, 1);
              const pct = Math.min(100, Math.round(left / limit * 100));
              return /* @__PURE__ */ jsxs("div", { className: "mb-4 p-3 bg-primary/10 border border-primary/20 rounded-lg", children: [
                /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-2 mb-2", children: [
                  /* @__PURE__ */ jsx("span", { className: "text-sm font-bold text-primary", children: "Flash Sale" }),
                  /* @__PURE__ */ jsx(FlashCountdown, { endsAt: flashSale.ends_at })
                ] }),
                /* @__PURE__ */ jsx("div", { className: "h-2 w-full bg-line rounded-full overflow-hidden", children: /* @__PURE__ */ jsx("div", { className: "h-full bg-primary rounded-full transition-all", style: { width: `${pct}%` } }) }),
                /* @__PURE__ */ jsx("p", { className: "mt-1 text-xs text-muted", children: left > 0 ? `${left} items left at this price` : "Sold out" })
              ] });
            })(),
            specs.length > 0 && /* @__PURE__ */ jsxs("div", { className: "mb-4", children: [
              /* @__PURE__ */ jsx("dl", { className: "grid grid-cols-2 gap-x-4 gap-y-2 text-sm", children: (specsExpanded ? specs : specs.slice(0, 6)).map((s) => /* @__PURE__ */ jsxs("div", { className: "flex justify-between gap-2 border-b border-line pb-1", children: [
                /* @__PURE__ */ jsx("dt", { className: "text-muted font-medium", children: s.label }),
                /* @__PURE__ */ jsx("dd", { className: "text-right font-medium text-ink", children: s.value })
              ] }, s.label)) }),
              specs.length > 6 && /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setSpecsExpanded((v) => !v),
                  className: "mt-2 text-sm font-medium text-primary hover:underline",
                  children: specsExpanded ? "See less" : "See more specifications"
                }
              )
            ] }),
            product.description && /* @__PURE__ */ jsxs("div", { className: "mb-4 pt-4 border-t border-line", children: [
              /* @__PURE__ */ jsx("h3", { className: "text-sm font-bold text-ink mb-2", children: "About this item" }),
              /* @__PURE__ */ jsx(
                "div",
                {
                  className: `prose prose-sm max-w-none text-ink ${descriptionExpanded ? "" : "line-clamp-4"}`,
                  children: parse(DOMPurify.sanitize(product.description))
                }
              ),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setDescriptionExpanded((v) => !v),
                  className: "mt-2 text-sm font-medium text-primary hover:underline",
                  children: descriptionExpanded ? "See less" : "See more"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                onClick: () => toggleWishlist(product.id),
                className: "btn btn-outline w-full mt-4 gap-2",
                children: [
                  /* @__PURE__ */ jsx(Heart, { className: `h-5 w-5 ${inWishlist ? "fill-current" : ""}` }),
                  inWishlist ? "Saved to Wishlist" : "Add to Wishlist"
                ]
              }
            )
          ] }) })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "card overflow-hidden mb-6", children: [
          /* @__PURE__ */ jsx("div", { className: "border-b border-line", children: /* @__PURE__ */ jsxs("nav", { className: "flex gap-1", role: "tablist", "aria-label": "Product information tabs", children: [
            /* @__PURE__ */ jsx(
              "button",
              {
                role: "tab",
                "aria-selected": activeTab === "description",
                onClick: () => setActiveTab("description"),
                className: `px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${activeTab === "description" ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`,
                id: "tab-description",
                children: "Product Details"
              }
            ),
            /* @__PURE__ */ jsx(
              "button",
              {
                role: "tab",
                "aria-selected": activeTab === "specifications",
                onClick: () => setActiveTab("specifications"),
                className: `px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${activeTab === "specifications" ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`,
                id: "tab-specifications",
                children: "Specifications"
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                role: "tab",
                "aria-selected": activeTab === "reviews",
                onClick: () => setActiveTab("reviews"),
                className: `px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${activeTab === "reviews" ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`,
                id: "tab-reviews",
                children: [
                  "Customer Feedback (",
                  reviewCount,
                  ")"
                ]
              }
            )
          ] }) }),
          /* @__PURE__ */ jsxs("div", { className: "p-6", children: [
            activeTab === "description" && /* @__PURE__ */ jsx("div", { className: "prose prose-lg max-w-none text-ink", children: product.description ? parse(DOMPurify.sanitize(product.description)) : /* @__PURE__ */ jsx("p", { className: "text-muted", children: "No description available for this product." }) }),
            activeTab === "specifications" && /* @__PURE__ */ jsx("div", { className: "space-y-6", children: specs.length > 0 ? /* @__PURE__ */ jsxs("div", { className: "grid gap-4 md:grid-cols-2", children: [
              /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
                /* @__PURE__ */ jsx("h4", { className: "font-bold text-ink mb-3", children: "Key Features" }),
                /* @__PURE__ */ jsx("ul", { className: "space-y-2", children: specs.slice(0, Math.ceil(specs.length / 2)).map((s) => /* @__PURE__ */ jsxs("li", { className: "flex justify-between gap-4 text-sm", children: [
                  /* @__PURE__ */ jsx("span", { className: "text-muted", children: s.label }),
                  /* @__PURE__ */ jsx("span", { className: "font-medium text-ink text-right", children: s.value })
                ] }, s.label)) })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
                /* @__PURE__ */ jsx("h4", { className: "font-bold text-ink mb-3", children: "What's in the Box" }),
                /* @__PURE__ */ jsx("ul", { className: "space-y-2", children: specs.slice(Math.ceil(specs.length / 2)).map((s) => /* @__PURE__ */ jsxs("li", { className: "flex justify-between gap-4 text-sm", children: [
                  /* @__PURE__ */ jsx("span", { className: "text-muted", children: s.label }),
                  /* @__PURE__ */ jsx("span", { className: "font-medium text-ink text-right", children: s.value })
                ] }, s.label)) })
              ] })
            ] }) : /* @__PURE__ */ jsx("p", { className: "text-muted", children: "No specifications available." }) }),
            activeTab === "reviews" && /* @__PURE__ */ jsxs("div", { className: "space-y-6", children: [
              reviewCount > 0 && /* @__PURE__ */ jsxs("div", { className: "grid gap-6 md:grid-cols-[200px_1fr]", children: [
                /* @__PURE__ */ jsxs("div", { className: "text-center py-4 border-r border-line md:border-r-0 md:border-b md:pb-6 md:border-line", children: [
                  /* @__PURE__ */ jsx("div", { className: "text-5xl font-extrabold text-ink mb-2", children: avgRating.toFixed(1) }),
                  /* @__PURE__ */ jsx("div", { className: "flex items-center justify-center gap-1 mb-2", children: [1, 2, 3, 4, 5].map((s) => /* @__PURE__ */ jsx(
                    Star,
                    {
                      className: `h-6 w-6 ${s <= Math.round(avgRating) ? "fill-primary text-primary" : "text-line"}`
                    },
                    s
                  )) }),
                  /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                    reviewCount,
                    " verified review",
                    reviewCount !== 1 ? "s" : ""
                  ] })
                ] }),
                /* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(RatingDistribution, { productId: product.id, avgRating, reviewCount }) })
              ] }),
              reviews.length === 0 ? /* @__PURE__ */ jsxs("div", { className: "text-center py-12", children: [
                /* @__PURE__ */ jsx(Star, { className: "h-12 w-12 text-line mx-auto mb-4" }),
                /* @__PURE__ */ jsx("h3", { className: "text-lg font-bold text-ink mb-2", children: "No customer reviews yet" }),
                /* @__PURE__ */ jsx("p", { className: "text-muted", children: "Be the first to share your experience with this product." })
              ] }) : /* @__PURE__ */ jsx("div", { className: "space-y-4", children: reviews.map((r) => /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
                /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between mb-2", children: [
                  /* @__PURE__ */ jsx("span", { className: "font-bold text-ink", children: r.profiles?.full_name || "Verified Buyer" }),
                  /* @__PURE__ */ jsx("span", { className: "text-sm text-muted", children: r.created_at.slice(0, 10) })
                ] }),
                /* @__PURE__ */ jsx("div", { className: "flex gap-0.5 mb-2", children: [1, 2, 3, 4, 5].map((s) => /* @__PURE__ */ jsx(
                  Star,
                  {
                    className: `h-5 w-5 ${s <= r.rating ? "fill-primary text-primary" : "text-line"}`
                  },
                  s
                )) }),
                /* @__PURE__ */ jsx("p", { className: "text-ink", children: r.body })
              ] }, r.id)) }),
              user && !userReview && canReview !== false && /* @__PURE__ */ jsxs("div", { className: "card p-4 mt-4 border-primary/20 bg-primary/5", children: [
                /* @__PURE__ */ jsx("h3", { className: "font-bold text-ink mb-4", children: "Write a Review" }),
                /* @__PURE__ */ jsxs("form", { onSubmit: handleSubmitReview, className: "space-y-4", children: [
                  /* @__PURE__ */ jsxs("div", { children: [
                    /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-2", children: "Your Rating" }),
                    /* @__PURE__ */ jsx("div", { className: "flex gap-1", onMouseLeave: () => setHoverRating(0), children: [1, 2, 3, 4, 5].map((s) => /* @__PURE__ */ jsx(
                      "button",
                      {
                        type: "button",
                        onMouseEnter: () => setHoverRating(s),
                        onFocus: () => setHoverRating(s),
                        onBlur: () => setHoverRating(0),
                        onClick: () => setReviewRating(s),
                        "aria-label": `Rate ${s} stars`,
                        "aria-pressed": reviewRating === s,
                        className: `p-1 rounded transition-colors ${s <= (hoverRating || reviewRating) ? "text-primary" : "text-line"}`,
                        children: /* @__PURE__ */ jsx(Star, { className: `h-7 w-7 ${s <= (hoverRating || reviewRating) ? "fill-primary" : ""}` })
                      },
                      s
                    )) })
                  ] }),
                  /* @__PURE__ */ jsx(
                    "textarea",
                    {
                      value: reviewBody,
                      onChange: (e) => setReviewBody(e.target.value),
                      rows: 4,
                      placeholder: "Share your experience with this product...",
                      className: "input resize-none"
                    }
                  ),
                  reviewFeedback && /* @__PURE__ */ jsx("p", { className: "text-sm font-semibold text-error", children: reviewFeedback }),
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "submit",
                      disabled: submittingReview || !reviewRating || !reviewBody.trim(),
                      className: "btn btn-primary w-full",
                      children: submittingReview ? "Submitting..." : "Submit Review"
                    }
                  )
                ] })
              ] }),
              user && userReview && /* @__PURE__ */ jsx("p", { className: "text-sm font-semibold text-success", children: "Your review is pending approval." }),
              !user && /* @__PURE__ */ jsxs("p", { className: "text-sm text-muted text-center py-4", children: [
                /* @__PURE__ */ jsx(Link, { to: "/login", className: "text-primary hover:underline", children: "Sign in" }),
                " to leave a review."
              ] })
            ] })
          ] })
        ] }),
        related.length > 0 && /* @__PURE__ */ jsx("div", { className: "mb-6", children: /* @__PURE__ */ jsx(
          ProductRow,
          {
            config: {
              title: "Related Products",
              subtitle: "Similar items you might like.",
              color: "blue",
              see_all_link: `/shop?category=${product.category_slug}`,
              products: related.map(toRowItem)
            }
          }
        ) }),
        moreFromStore.length > 0 && /* @__PURE__ */ jsx("div", { className: "mb-6", children: /* @__PURE__ */ jsx(
          ProductRow,
          {
            config: {
              title: "More from OREMITECH",
              subtitle: "Explore other products from our store.",
              color: "green",
              see_all_link: `/shop?brand=${product.brand_slug}`,
              products: moreFromStore.map(toRowItem)
            }
          }
        ) }),
        /* @__PURE__ */ jsx(RecentlyViewed, { currentProductId: product.id })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "lg:col-span-1", ref: sidebarRef, children: /* @__PURE__ */ jsxs("div", { className: `lg:sticky lg:top-24 space-y-4 transition-all duration-300 ${isSidebarSticky ? "lg:shadow-lg" : ""}`, children: [
        /* @__PURE__ */ jsxs("div", { className: "card hidden lg:block p-5 space-y-4", children: [
          /* @__PURE__ */ jsxs("div", { className: "space-y-2", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-end gap-3 flex-wrap", children: [
              /* @__PURE__ */ jsx("span", { className: "text-2xl font-extrabold text-ink tabular-nums", children: formatKES(product.selling_price) }),
              product.comparison_price && product.comparison_price > product.selling_price && /* @__PURE__ */ jsx("span", { className: "text-base text-muted line-through self-end tabular-nums", children: formatKES(product.comparison_price) }),
              discountPercent > 0 && /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-error/10 text-error self-end", children: [
                "-",
                discountPercent,
                "%"
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-sm", children: [
              /* @__PURE__ */ jsx("span", { className: `font-medium ${stockColor}`, children: stockLabel }),
              maxStock > 0 && maxStock <= 10 && /* @__PURE__ */ jsxs("span", { className: "text-muted", children: [
                "(",
                maxStock,
                " available)"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3 pt-2 border-t border-line", children: [
            /* @__PURE__ */ jsx("label", { className: "text-sm font-bold text-muted w-12 shrink-0", children: "Qty" }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center border border-line rounded-lg overflow-hidden", children: [
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setQuantity((q) => clampQuantity(q - 1, maxStock)),
                  disabled: quantity <= 1,
                  className: "h-9 w-9 flex items-center justify-center hover:bg-muted/10 disabled:opacity-40",
                  "aria-label": "Decrease quantity",
                  children: /* @__PURE__ */ jsx(Minus, { className: "h-4 w-4" })
                }
              ),
              /* @__PURE__ */ jsx("span", { className: "w-10 text-center font-bold text-ink border-x border-line", children: quantity }),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setQuantity((q) => clampQuantity(q + 1, maxStock)),
                  disabled: quantity >= maxStock,
                  className: "h-9 w-9 flex items-center justify-center hover:bg-muted/10 disabled:opacity-40",
                  "aria-label": "Increase quantity",
                  children: /* @__PURE__ */ jsx(Plus, { className: "h-4 w-4" })
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("span", { className: "text-sm text-muted", children: [
              "Max ",
              Math.min(10, maxStock)
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "space-y-3 pt-2", children: [
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                onClick: handleAddToCart,
                disabled: !isAvailable,
                className: "btn btn-primary w-full gap-2 py-3 text-base",
                children: [
                  /* @__PURE__ */ jsx(ShoppingCart, { className: "h-5 w-5" }),
                  "Add to Cart"
                ]
              }
            ),
            /* @__PURE__ */ jsx(
              "button",
              {
                type: "button",
                onClick: handleBuyNow,
                disabled: !isAvailable,
                className: "btn btn-dark w-full gap-2 py-3 text-base",
                children: "Buy Now"
              }
            ),
            feedback && /* @__PURE__ */ jsx("div", { className: "rounded-lg border border-primary/20 bg-primary/10 p-2 text-center text-sm font-bold text-primary", children: feedback })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "space-y-2 pt-2 border-t border-line", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 p-3", children: [
              /* @__PURE__ */ jsx(ShieldCheck, { className: "h-5 w-5 text-primary shrink-0" }),
              /* @__PURE__ */ jsx("span", { className: "text-sm font-medium text-ink", children: "Pay easily with M-Pesa. Confirm payment on your phone." })
            ] }),
            waLink && /* @__PURE__ */ jsxs("a", { href: waLink, target: "_blank", rel: "noreferrer", className: "btn btn-outline w-full gap-2", "aria-label": "Chat on WhatsApp", children: [
              /* @__PURE__ */ jsx(WhatsAppIcon, { className: "h-5 w-5 text-[#25D366]" }),
              "Inquire via WhatsApp"
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-3 gap-2 pt-2 border-t border-line text-center", children: [
            /* @__PURE__ */ jsxs("div", { className: "p-2", children: [
              /* @__PURE__ */ jsx(RotateCcw, { className: "h-6 w-6 text-success mx-auto mb-1" }),
              /* @__PURE__ */ jsx("p", { className: "text-[10px] font-medium text-ink", children: "7-Day Returns" })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "p-2", children: [
              /* @__PURE__ */ jsx(ShieldCheck, { className: "h-6 w-6 text-success mx-auto mb-1" }),
              /* @__PURE__ */ jsx("p", { className: "text-[10px] font-medium text-ink", children: "Genuine Products" })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "p-2", children: [
              /* @__PURE__ */ jsx(Truck, { className: "h-6 w-6 text-success mx-auto mb-1" }),
              /* @__PURE__ */ jsx("p", { className: "text-[10px] font-medium text-ink", children: "Delivery Available" })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
          /* @__PURE__ */ jsxs("h3", { className: "text-base font-bold text-ink flex items-center gap-2 mb-4", children: [
            /* @__PURE__ */ jsx(Truck, { className: "h-5 w-5 text-primary" }),
            "Delivery & Returns"
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "space-y-3 mb-4", children: [
            /* @__PURE__ */ jsx("label", { className: "text-sm font-bold text-muted block mb-1", children: "City / Region" }),
            /* @__PURE__ */ jsx(
              "select",
              {
                value: deliveryCounty,
                onChange: (e) => setDeliveryCounty(e.target.value),
                className: "input appearance-none bg-white cursor-pointer",
                style: { backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center", paddingRight: "40px" },
                children: KENYA_COUNTIES.map((c) => /* @__PURE__ */ jsx("option", { value: c, children: c }, c))
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "space-y-3 mb-4", children: [
            /* @__PURE__ */ jsx("label", { className: "text-sm font-bold text-muted block mb-1", children: "Area / Pickup Zone" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                value: deliveryArea,
                onChange: (e) => setDeliveryArea(e.target.value),
                placeholder: "e.g. Westlands, CBD, Ruiru",
                className: "input"
              }
            )
          ] }),
          deliveryLoading && /* @__PURE__ */ jsx("div", { className: "text-center text-sm text-muted py-4", children: /* @__PURE__ */ jsxs("div", { className: "inline-flex items-center gap-2", children: [
            /* @__PURE__ */ jsx(Loader2, { className: "h-4 w-4 animate-spin text-primary" }),
            "Checking delivery options..."
          ] }) }),
          !deliveryLoading && deliveryInfo && /* @__PURE__ */ jsx(Fragment, { children: deliveryInfo.supported ? deliveryOptions.map((opt) => /* @__PURE__ */ jsxs(
            "label",
            {
              className: `relative flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${opt.highlight ? "border-primary bg-primary/5" : "border-line hover:border-primary"}`,
              children: [
                /* @__PURE__ */ jsx(
                  "input",
                  {
                    type: "radio",
                    name: "delivery",
                    className: "mt-1 h-4 w-4 text-primary focus:ring-primary"
                  }
                ),
                /* @__PURE__ */ jsx(opt.icon, { className: "h-6 w-6 text-primary shrink-0" }),
                /* @__PURE__ */ jsxs("div", { className: "flex-1 min-w-0", children: [
                  /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                    /* @__PURE__ */ jsx("span", { className: "font-bold text-ink", children: opt.title }),
                    opt.badge && /* @__PURE__ */ jsx("span", { className: "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary", children: opt.badge })
                  ] }),
                  /* @__PURE__ */ jsx("p", { className: "text-sm text-muted mt-0.5", children: opt.subtitle }),
                  /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between mt-2", children: [
                    /* @__PURE__ */ jsxs("span", { className: "font-bold text-ink", children: [
                      "KES ",
                      opt.fee.toLocaleString(),
                      opt.fee === 0 && /* @__PURE__ */ jsx("span", { className: "text-success ml-1", children: "Free" })
                    ] }),
                    /* @__PURE__ */ jsx("span", { className: "text-sm text-muted", children: opt.date })
                  ] })
                ] })
              ]
            },
            opt.id
          )) : /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: deliveryInfo.message || "Enter your area to see delivery options." }) }),
          !deliveryLoading && !deliveryInfo && /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: "Select your city and area to see delivery options." }),
          /* @__PURE__ */ jsxs("div", { className: "mt-4 pt-4 border-t border-line", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-2 text-sm", children: [
              /* @__PURE__ */ jsx(RotateCcw, { className: "h-5 w-5 text-success shrink-0 mt-0.5" }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("p", { className: "font-semibold text-ink", children: "7-Day Return Policy" }),
                /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                  "Free returns within 7 days. ",
                  /* @__PURE__ */ jsx(Link, { to: "/policies/returns", className: "text-primary hover:underline", children: "Details" })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "mt-3 flex items-start gap-2 text-sm", children: [
              /* @__PURE__ */ jsx(Package, { className: "h-5 w-5 text-primary shrink-0 mt-0.5" }),
              /* @__PURE__ */ jsxs("div", { children: [
                /* @__PURE__ */ jsx("p", { className: "font-semibold text-ink", children: "Pay on Delivery" }),
                /* @__PURE__ */ jsxs("p", { className: "text-muted", children: [
                  "Available for eligible orders. ",
                  /* @__PURE__ */ jsx(Link, { to: "/policies/payment", className: "text-primary hover:underline", children: "Details" })
                ] })
              ] })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
          /* @__PURE__ */ jsxs("h3", { className: "text-base font-bold text-ink flex items-center gap-2 mb-4", children: [
            /* @__PURE__ */ jsx(Store, { className: "h-5 w-5 text-primary" }),
            "Seller Information"
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "space-y-4", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
                /* @__PURE__ */ jsx("div", { className: "h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center", children: /* @__PURE__ */ jsx(Store, { className: "h-6 w-6 text-primary" }) }),
                /* @__PURE__ */ jsxs("div", { children: [
                  /* @__PURE__ */ jsx("p", { className: "font-bold text-ink", children: "OREMITECH SOLUTIONS" }),
                  /* @__PURE__ */ jsx("p", { className: "text-sm text-muted", children: "Official Store" })
                ] })
              ] }),
              /* @__PURE__ */ jsx(
                "button",
                {
                  onClick: handleFollow,
                  disabled: followLoading,
                  className: `btn btn-outline text-sm px-3 h-8 ${isFollowing ? "bg-primary text-white border-primary" : ""}`,
                  children: followLoading ? /* @__PURE__ */ jsx(Loader2, { className: "h-4 w-4 animate-spin" }) : isFollowing ? /* @__PURE__ */ jsxs(Fragment, { children: [
                    "Following ",
                    /* @__PURE__ */ jsx(Check, { className: "h-4 w-4 ml-1" })
                  ] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
                    /* @__PURE__ */ jsx(User, { className: "h-4 w-4 mr-1" }),
                    " Follow"
                  ] })
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "text-center py-2", children: [
              /* @__PURE__ */ jsx("p", { className: "text-2xl font-bold text-primary", children: followerCount.toLocaleString() }),
              /* @__PURE__ */ jsx("p", { className: "text-[10px] text-muted", children: "Followers" })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "space-y-2 pt-2 border-t border-line", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between text-sm", children: [
                /* @__PURE__ */ jsx("span", { className: "text-muted", children: "Store Status" }),
                /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1 font-semibold text-success", children: [
                  /* @__PURE__ */ jsx(CheckCircle2, { className: "h-3 w-3" }),
                  " Verified Business"
                ] })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between text-sm", children: [
                /* @__PURE__ */ jsx("span", { className: "text-muted", children: "Customer Support" }),
                /* @__PURE__ */ jsx("span", { className: "font-semibold text-ink", children: "Available" })
              ] }),
              reviewCount > 0 && /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between text-sm", children: [
                /* @__PURE__ */ jsx("span", { className: "text-muted", children: "Customer Rating" }),
                /* @__PURE__ */ jsxs("span", { className: "flex items-center gap-1 font-semibold text-ink", children: [
                  /* @__PURE__ */ jsx(Star, { className: "h-4 w-4 fill-primary text-primary" }),
                  avgRating.toFixed(1),
                  " (",
                  reviewCount,
                  " reviews)"
                ] })
              ] }),
              reviewCount === 0 && /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between text-sm", children: [
                /* @__PURE__ */ jsx("span", { className: "text-muted", children: "Customer Rating" }),
                /* @__PURE__ */ jsx("span", { className: "font-semibold text-muted", children: "No ratings yet" })
              ] })
            ] })
          ] })
        ] }),
        promotions.length > 0 && /* @__PURE__ */ jsxs("div", { className: "card p-4", children: [
          /* @__PURE__ */ jsxs("h3", { className: "text-base font-bold text-ink flex items-center gap-2 mb-4", children: [
            /* @__PURE__ */ jsx(Tag, { className: "h-5 w-5 text-primary" }),
            "Active Promotions"
          ] }),
          /* @__PURE__ */ jsx("div", { className: "space-y-3 text-sm", children: promotions.map((promo) => /* @__PURE__ */ jsxs("div", { className: "flex items-start gap-3 p-3 rounded-lg bg-muted/10", children: [
            /* @__PURE__ */ jsx("div", { className: "h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0", children: promo.icon ? /* @__PURE__ */ jsx("img", { src: promo.icon, alt: "", className: "h-5 w-5" }) : /* @__PURE__ */ jsx(Tag, { className: "h-5 w-5 text-primary" }) }),
            /* @__PURE__ */ jsxs("div", { className: "flex-1 min-w-0", children: [
              /* @__PURE__ */ jsx("p", { className: "font-semibold text-ink", children: promo.title }),
              promo.description && /* @__PURE__ */ jsx("p", { className: "text-muted", children: promo.description })
            ] })
          ] }, promo.id)) })
        ] })
      ] }) })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-line shadow-lg px-3 py-2.5 z-50", children: /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2.5", children: [
      /* @__PURE__ */ jsxs("div", { className: "min-w-0 shrink-0", children: [
        /* @__PURE__ */ jsx("span", { className: "block text-[10px] font-bold uppercase text-muted", children: "Price" }),
        /* @__PURE__ */ jsx("span", { className: "block text-sm font-extrabold text-ink tabular-nums", children: formatKES(product.selling_price) })
      ] }),
      /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: handleAddToCart,
          disabled: !isAvailable,
          className: "btn btn-outline flex-1 !h-11 gap-1.5 text-xs font-extrabold",
          children: [
            /* @__PURE__ */ jsx(ShoppingCart, { className: "h-4 w-4" }),
            "Add to Cart"
          ]
        }
      ),
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          onClick: handleBuyNow,
          disabled: !isAvailable,
          className: "btn btn-primary flex-1 !h-11 gap-1.5 text-xs font-extrabold",
          children: "Buy Now"
        }
      )
    ] }) }),
    /* @__PURE__ */ jsx("div", { className: "lg:hidden h-20" }),
    reportOpen && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4", onClick: () => setReportOpen(false), role: "dialog", "aria-modal": "true", children: /* @__PURE__ */ jsxs("div", { className: "bg-white rounded-lg max-w-md w-full p-6", onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between mb-4", children: [
        /* @__PURE__ */ jsx("h2", { className: "text-lg font-bold text-ink", children: "Report Incorrect Information" }),
        /* @__PURE__ */ jsx("button", { onClick: () => setReportOpen(false), className: "p-1 text-muted hover:text-ink", children: /* @__PURE__ */ jsx(X, { className: "h-5 w-5" }) })
      ] }),
      /* @__PURE__ */ jsxs("form", { onSubmit: submitReport, className: "space-y-4", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Reason" }),
          /* @__PURE__ */ jsxs("select", { value: reportReason, onChange: (e) => setReportReason(e.target.value), className: "select", children: [
            /* @__PURE__ */ jsx("option", { value: "spec", children: "Wrong specifications" }),
            /* @__PURE__ */ jsx("option", { value: "price", children: "Wrong price" }),
            /* @__PURE__ */ jsx("option", { value: "image", children: "Wrong image" }),
            /* @__PURE__ */ jsx("option", { value: "desc", children: "Wrong description" }),
            /* @__PURE__ */ jsx("option", { value: "other", children: "Other" })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Details" }),
          /* @__PURE__ */ jsx("textarea", { value: reportDetails, onChange: (e) => setReportDetails(e.target.value), rows: 3, placeholder: "Describe the issue...", className: "input" })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Your Name (optional)" }),
          /* @__PURE__ */ jsx("input", { type: "text", value: reportName, onChange: (e) => setReportName(e.target.value), placeholder: "Your name", className: "input" })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Contact (optional)" }),
          /* @__PURE__ */ jsx("input", { type: "tel", value: reportContact, onChange: (e) => setReportContact(e.target.value), placeholder: "Phone or email", className: "input" })
        ] }),
        reportError && /* @__PURE__ */ jsx("p", { className: "text-sm text-error", children: reportError }),
        reportState === "done" && /* @__PURE__ */ jsx("p", { className: "text-sm text-success", children: "Report submitted. Thank you!" }),
        /* @__PURE__ */ jsxs("div", { className: "flex gap-2 pt-2", children: [
          /* @__PURE__ */ jsx("button", { type: "button", onClick: () => setReportOpen(false), className: "btn btn-secondary flex-1", children: "Cancel" }),
          /* @__PURE__ */ jsx("button", { type: "submit", disabled: reportState === "sending", className: "btn btn-primary flex-1", children: reportState === "sending" ? "Sending..." : "Submit Report" })
        ] })
      ] })
    ] }) }),
    (enqName || enqPhone || enqMessage) && /* @__PURE__ */ jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4", role: "dialog", "aria-modal": "true", children: /* @__PURE__ */ jsxs("div", { className: "bg-white rounded-lg max-w-md w-full p-6", onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsx("div", { className: "flex items-center justify-between mb-4", children: /* @__PURE__ */ jsx("h2", { className: "text-lg font-bold text-ink", children: "Product Enquiry" }) }),
      /* @__PURE__ */ jsxs("form", { onSubmit: handleSubmitEnquiry, className: "space-y-4", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Name" }),
          /* @__PURE__ */ jsx("input", { type: "text", value: enqName, onChange: (e) => setEnqName(e.target.value), placeholder: "Your name", className: "input", required: true })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Phone" }),
          /* @__PURE__ */ jsx("input", { type: "tel", value: enqPhone, onChange: (e) => setEnqPhone(e.target.value), placeholder: "Your phone", className: "input" })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "block text-sm font-medium text-muted mb-1", children: "Message" }),
          /* @__PURE__ */ jsx("textarea", { value: enqMessage, onChange: (e) => setEnqMessage(e.target.value), rows: 3, placeholder: "Your question about this product...", className: "input", required: true })
        ] }),
        enqFeedback && /* @__PURE__ */ jsx("p", { className: "text-sm text-error", children: enqFeedback }),
        /* @__PURE__ */ jsxs("div", { className: "flex gap-2 pt-2", children: [
          /* @__PURE__ */ jsx("button", { type: "button", onClick: () => {
            setEnqName("");
            setEnqPhone("");
            setEnqMessage("");
          }, className: "btn btn-secondary flex-1", children: "Cancel" }),
          /* @__PURE__ */ jsx("button", { type: "submit", disabled: submittingEnq, className: "btn btn-primary flex-1", children: submittingEnq ? "Sending..." : "Send Enquiry" })
        ] })
      ] })
    ] }) })
  ] }) });
}
export {
  ProductDetail as default
};
//# sourceMappingURL=pd.js.map
