"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Phone,
  MessageSquare,
  CheckCircle2,
  CreditCard,
  Lock,
  Search,
  X,
  FileText,
  User,
  KeyRound,
  Truck,
  RefreshCw,
  ShieldCheck,
  BadgeCheck,
  Store,
  UserPlus,
  Banknote,
  ShoppingBag,
  Package,
  LayoutGrid,
  Zap,
  ShoppingCart,
  ArrowRight,
  Percent,
  Check,
  ChevronDown,
  Building2,
  Headphones,
  Baby,
  UtensilsCrossed,
  Wallet,
  Laptop,
  Sparkles,
  Plane,
  Dumbbell,
  Watch,
  Globe,
  Route,
  ChevronRight,
  Menu,
  LucideIcon,
} from "lucide-react";
import { INITIAL_WHOLESALE_CATALOG } from "./initialCatalog";
import { WholesaleProduct, WholesaleCartItem, ResellerUser, WholesaleOrderConfirmation } from "./types";
import { ResellerLoginModal } from "./ResellerLoginModal";
import { WholesaleCartDrawer } from "./WholesaleCartDrawer";
import { WholesaleCheckoutModal } from "./WholesaleCheckoutModal";
import { WholesaleOrderConfirmationModal } from "./WholesaleOrderConfirmationModal";
import { MyOrdersDrawer } from "./MyOrdersDrawer";
import { BangladeshDistributionMap } from "./BangladeshDistributionMap";

export function WinWholesaleShop() {
  // Catalog State
  const [catalog, setCatalog] = useState<WholesaleProduct[]>(INITIAL_WHOLESALE_CATALOG);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [categorySearchQuery, setCategorySearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "margin">("featured");
  const [currency, setCurrency] = useState<"BDT" | "USD">("BDT");

  // Cart State
  const [cart, setCart] = useState<WholesaleCartItem[]>([]);
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Reseller Authentication State
  const [user, setUser] = useState<ResellerUser | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(2450); // Default simulated initial balance

  // Modals & Drawers
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<WholesaleOrderConfirmation | null>(null);

  // FAQ Accordion State
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  // Initialize quantities with product MOQ
  useEffect(() => {
    const initQtys: Record<string, number> = {};
    catalog.forEach((p) => {
      initQtys[p.id] = p.moq;
    });
    setCardQuantities((prev) => ({ ...initQtys, ...prev }));
  }, [catalog]);

  // Check saved session on mount
  useEffect(() => {
    try {
      const savedUserStr = localStorage.getItem("wholesale_user");
      const token = localStorage.getItem("wholesale_token") || localStorage.getItem("student_token");
      if (savedUserStr && token) {
        const parsed = JSON.parse(savedUserStr);
        setUser(parsed);
        // Fetch fresh profile and wallet balance
        fetchProfile(token);
      }
    } catch (e) {
      console.error("Error restoring session", e);
    }
  }, []);

  // Fetch public catalog dynamically from API if available
  useEffect(() => {
    fetch("/api/v1/wholesale/catalog")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.items && data.items.length > 0) {
          // Merge dynamic products with seed catalog
          const dynamicItems: WholesaleProduct[] = data.items.map((item: any) => ({
            id: item.id,
            sku: item.sku,
            title: item.title,
            category: item.category?.name || "General",
            moq: 5,
            margin: "65%",
            price: Number(item.basePrice),
            msrp: Math.round(Number(item.basePrice) * 2.2),
            stockQuantity: item.stockQuantity || 100,
            image: item.masterImages?.[0] || INITIAL_WHOLESALE_CATALOG[0].image,
            description: item.masterDescription,
          }));

          // Keep unique items
          const map = new Map<string, WholesaleProduct>();
          INITIAL_WHOLESALE_CATALOG.forEach((p) => map.set(p.sku, p));
          dynamicItems.forEach((p) => map.set(p.sku, p));
          setCatalog(Array.from(map.values()));
        }
      })
      .catch(() => {
        // Fallback to seeded initial catalog
      });
  }, []);

  const fetchProfile = async (token: string) => {
    try {
      const res = await fetch("/api/v1/student/wholesale/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) setUser(data.user);
        if (data.walletBalance !== undefined) setWalletBalance(data.walletBalance);
      }
    } catch (err) {
      console.error("Profile fetch error", err);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleLoginSuccess = (loggedInUser: ResellerUser, token: string) => {
    setUser(loggedInUser);
    fetchProfile(token);
    showToast(`Welcome back, ${loggedInUser.fullName}! Wholesale pricing unlocked.`);
  };

  const handleLogout = () => {
    localStorage.removeItem("wholesale_token");
    localStorage.removeItem("student_token");
    localStorage.removeItem("wholesale_user");
    setUser(null);
    showToast("Signed out of B2B portal.");
  };

  // Quantity control on product cards
  const updateCardQuantity = (productId: string, delta: number, moq: number) => {
    setCardQuantities((prev) => {
      const current = prev[productId] || moq;
      const next = Math.max(moq, current + delta);
      return { ...prev, [productId]: next };
    });
  };

  // Add to Purchase Order Cart
  const handleAddToCart = (product: WholesaleProduct) => {
    const qty = cardQuantities[product.id] || product.moq;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + qty };
        return updated;
      }
      return [...prev, { product, quantity: qty }];
    });
    showToast(`Added ${qty}x ${product.title} to Purchase Order`);
  };

  const handleUpdateCartQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const next = item.quantity + delta;
            return next >= item.product.moq ? { ...item, quantity: next } : item;
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartAmount = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  // Curated Categories List from design
  const categoryDirectory: { name: string; count: string; icon: LucideIcon; filterKey: string }[] = [
    { name: "Baby & Toddler Items", count: "42 Wholesale Items", icon: Baby, filterKey: "Baby" },
    { name: "Kitchen & Pantry Ware", count: "68 Wholesale Items", icon: UtensilsCrossed, filterKey: "Kitchenware" },
    { name: "Women's Fashion & Bags", count: "84 Wholesale Items", icon: ShoppingBag, filterKey: "Fashion" },
    { name: "Men's Leather Goods", count: "52 Wholesale Items", icon: Wallet, filterKey: "Leather" },
    { name: "Fast-Moving Gadgets", count: "115 Wholesale Items", icon: Laptop, filterKey: "Smart Gadgets" },
    { name: "Flash Liquidations", count: "29 Clearance Deals", icon: Zap, filterKey: "Flash" },
    { name: "Skincare & Beauty", count: "64 Wholesale Items", icon: Sparkles, filterKey: "Beauty & Care" },
    { name: "Travel Gear & Luggage", count: "37 Wholesale Items", icon: Plane, filterKey: "Travel" },
    { name: "Health & Therapy", count: "48 Wholesale Items", icon: Dumbbell, filterKey: "Health" },
    { name: "Watches & Jewelry", count: "56 Wholesale Items", icon: Watch, filterKey: "Watches" },
  ];

  // Filter Categories in Section 2 search
  const filteredCategoryCards = useMemo(() => {
    if (!categorySearchQuery) return categoryDirectory;
    return categoryDirectory.filter((c) =>
      c.name.toLowerCase().includes(categorySearchQuery.toLowerCase())
    );
  }, [categorySearchQuery]);

  // Filter and sort catalog items
  const filteredProducts = useMemo(() => {
    return catalog
      .filter((p) => {
        const matchesCategory =
          selectedCategory === "All" ||
          p.category.toLowerCase().includes(selectedCategory.toLowerCase());
        const matchesSearch =
          !searchQuery ||
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === "price-asc") return a.price - b.price;
        if (sortBy === "price-desc") return b.price - a.price;
        if (sortBy === "margin") return parseInt(b.margin) - parseInt(a.margin);
        return 0; // featured / default
      });
  }, [catalog, selectedCategory, searchQuery, sortBy]);

  const formatPrice = (bdtPrice: number) => {
    if (currency === "USD") {
      return `$${(bdtPrice / 120).toFixed(2)}`;
    }
    return `৳${bdtPrice.toLocaleString()}`;
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-gray-800 font-sans selection:bg-brand selection:text-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-slate-700 animate-in slide-in-from-bottom duration-200">
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* FREEDESH-STYLE STICKY BRAND HEADER                       */}
      {/* ======================================================== */}
      <header className="bg-brand text-white sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-2 sm:gap-4 min-w-0">
          {/* Logo */}
          <a
            href="/"
            aria-label="WIN Wholesale Hub"
            className="flex items-center gap-2.5 shrink-0"
          >
            <img
              src="/brand/win-logo.png"
              alt="WIN Wholesale Hub"
              className="h-9 w-auto rounded-lg object-contain bg-white p-0.5"
              onError={(e) => {
                (e.target as HTMLElement).style.display = "none";
              }}
            />
            <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              WIN Wholesale
            </span>
          </a>

          {/* Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 ml-3 min-w-0">
            <div className="relative group/cat">
              <button
                type="button"
                className="inline-flex items-center gap-1 px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10"
                aria-haspopup="menu"
              >
                <span>Category</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <div className="absolute top-full pt-1 z-50 hidden group-hover/cat:block group-focus-within/cat:block left-0">
                <div className="flex items-start bg-white rounded-xl shadow-xl border border-gray-100" role="menu">
                  <ul className="min-w-[220px] max-h-[70vh] overflow-y-auto py-1.5">
                    {[
                      { label: "All Categories", key: "All" },
                      { label: "Smart Gadgets", key: "Smart Gadgets" },
                      { label: "Kitchenware", key: "Kitchenware" },
                      { label: "Beauty & Care", key: "Beauty & Care" },
                      { label: "Hardware & Tools", key: "Hardware & Tools" },
                      { label: "Home & Living", key: "Home & Living" },
                      { label: "Health & Wellness", key: "Health & Wellness" },
                      { label: "Fitness & Sport", key: "Fitness & Sport" },
                    ].map((cat) => (
                      <li key={cat.key} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setSelectedCategory(cat.key);
                            document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                          }}
                          className="w-full flex items-center justify-between gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-brand text-left"
                        >
                          <span>{cat.label}</span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <a
              href="#categories"
              className="px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10 whitespace-nowrap"
            >
              Top Selling Products
            </a>
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10 whitespace-nowrap"
            >
              Become a Seller
            </button>
            <a
              href="#how-it-works"
              className="px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10 whitespace-nowrap"
            >
              Academy
            </a>
            <a
              href="#faqs"
              className="px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10 whitespace-nowrap"
            >
              FAQ
            </a>
            <a
              href="#pricing"
              className="px-2.5 py-2 text-sm font-medium text-blue-100 hover:text-white rounded-lg hover:bg-white/10 whitespace-nowrap"
            >
              Pricing
            </a>
          </nav>

          {/* Right Actions */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Currency Switcher */}
            <button
              type="button"
              onClick={() => setCurrency(currency === "BDT" ? "USD" : "BDT")}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-blue-100 hover:bg-white/10 hover:text-white"
              title="Switch Currency"
            >
              <span className="uppercase">{currency}</span>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </button>

            <span className="hidden xl:inline-flex px-3.5 py-1.5 rounded-full bg-brand-secondary text-xs font-bold">
              Hotline: +880 1800-946482
            </span>

            {totalCartItems > 0 && (
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{totalCartItems}</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsOrdersOpen(true)}
                  className="hidden sm:inline px-3.5 py-1.5 rounded-full text-blue-100 hover:text-white text-sm font-semibold"
                >
                  {user.fullName} (৳{walletBalance.toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white text-brand hover:bg-blue-50 text-[13px] sm:text-sm font-bold whitespace-nowrap"
                >
                  Logout
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="hidden sm:inline px-4 py-2 rounded-full text-blue-100 hover:text-white text-sm font-semibold"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white text-brand hover:bg-blue-50 text-[13px] sm:text-sm font-bold whitespace-nowrap"
                >
                  <span className="sm:hidden">Register</span>
                  <span className="hidden sm:inline">Start Selling</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="lg:hidden p-2 text-white hover:bg-white/10 rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* SECTION 1: VIBRANT HERO SHOWCASE BANNER                  */}
      {/* ======================================================== */}
      <section className="w-full text-white relative overflow-hidden bg-gradient-to-b from-slate-950 via-[#07142e] to-[#0b1b3a] py-12 lg:py-20 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-brand/25 blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 right-10 w-96 h-96 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"></div>

        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          {/* Left Hero Text Column */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand/15 border border-brand/40 text-blue-200 w-fit backdrop-blur-sm">
              <BadgeCheck className="w-4 h-4 text-blue-300" />
              <span className="text-xs font-bold tracking-wider uppercase">সরাসরি ফ্যাক্টরি থেকে সোর্সিং</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight leading-tight font-extrabold">
              দেশের সেরা{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-300 to-emerald-300">
                ড্রপশিপিং ও পাইকারি
              </span>{" "}
              রিসেলার প্ল্যাটফর্ম
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              আসল ফ্যাক্টরি মূল্যে সংগ্রহ করুন যাচাইকৃত ও দ্রুত বিক্রয়যোগ্য সব পণ্য। আপনার নিজস্ব ব্র্যান্ডের নামে সরাসরি কাস্টমারের কাছে পৌঁছে যাবে অটোমেটেড ব্লাইন্ড-শিপিংয়ে, অথবা শোরুমের জন্য নিন বাল্ক পাইকারি ডেলিভারি।
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#catalog"
                className="px-6 py-3.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm shadow-md shadow-brand/25 flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Store className="w-4 h-4" />
                <span>পাইকারি ক্যাটালগ দেখুন</span>
              </a>
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm border border-white/20 backdrop-blur-sm flex items-center gap-2 transition-all"
              >
                <UserPlus className="w-4 h-4 text-blue-300" />
                <span>রিসেলার অ্যাকাউন্ট খুলুন</span>
              </button>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-white/10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-400" />
                <span className="text-xs font-bold text-slate-200">ভেরিফায়েড ISO 9001</span>
              </div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                <span className="text-xs font-bold text-slate-200">৩০/৬০ দিন B2B ক্রেডিট</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-sky-400" />
                <span className="text-xs font-bold text-slate-200">৯৯.৪% ডিসপ্যাচ নিশ্চয়তা</span>
              </div>
              <div className="flex items-center gap-2">
                <Banknote className="w-5 h-5 text-purple-400" />
                <span className="text-xs font-bold text-slate-200">জিরো পুঁজিতে শুরু</span>
              </div>
            </div>
          </div>

          {/* Right Hero Graphic: Animated Nationwide Distribution Map */}
          <div className="lg:col-span-5 relative">
            <BangladeshDistributionMap />
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 2: TOP SELLING / FEATURED NICHES (FREEDESH)      */}
      {/* ======================================================== */}
      <section id="categories" className="scroll-mt-20 bg-white py-16">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { name: "Tool Set", img: "https://freedesh.com/uploads/products/1789747881087-bc76994f71d7.jpg", filter: "Hardware & Tools" },
              { name: "Indoor Security Cameras", img: "https://freedesh.com/uploads/products/1789747720643-5a1e4797d44f.jpg", filter: "Smart Gadgets" },
              { name: "Gas Compressor", img: "https://freedesh.com/uploads/products/1793444307848-7d799218e0d2.jpg", filter: "Hardware & Tools" },
              { name: "Knee Braces & Supports", img: "https://static-01.daraz.com.bd/p/77c3d7580f3bec7fbc02eacb354878c6.jpg", filter: "Health & Wellness" },
              { name: "Juicer", img: "https://imrs.cartup.com/api/v1/image-resize?imageUrl=https://sl-dev-s3.s3.amazonaws.com/product/ba1d1f6cac5b24c6351a7584f2956ed2-1753173957063.webp&width=1600", filter: "Kitchenware" },
              { name: "Rechargeable LED Flashlights", img: "https://static-01.daraz.com.bd/p/ea4c3db05fa972405b2173a05f44846b.jpg", filter: "Hardware & Tools" },
              { name: "Massager", img: "https://freedesh.com/uploads/products/1794169882212-7cbc5605f431.jpg", filter: "Health & Wellness" },
              { name: "Pedicure", img: "https://img.drz.lazcdn.com/g/kf/Sd5d3af9538cb475b9a4cf25a40919425V.jpg_720x720q80.jpg_.webp", filter: "Beauty & Care" },
              { name: "Digital Quran", img: "https://static-01.daraz.com.bd/p/4e6bc21a3cfb3ab232b06f25d9c0aeac.jpg", filter: "All" },
              { name: "Kinoki Detox Foot Patch", img: "https://sc04.alicdn.com/kf/H185b9d5662b1419fbbce656de71bf8aa7.jpg", filter: "Health & Wellness" },
            ].map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedCategory(item.filter);
                  document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col text-left"
              >
                <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden mb-2 w-full">
                  <img
                    alt={item.name}
                    className="h-full w-full object-cover"
                    src={item.img}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80";
                    }}
                  />
                </div>
                <p className="text-[13px] font-bold text-gray-800 line-clamp-1">{item.name}</p>
              </button>
            ))}
          </div>
          <div className="flex justify-center mt-8">
            <a
              href="#catalog"
              className="px-8 py-2.5 rounded-full on-brand bg-brand-hover text-sm font-bold disabled:opacity-60 inline-block"
            >
              See More
            </a>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 3: PAYMENT & DELIVERY PARTNERS STRIP             */}
      {/* ======================================================== */}
      <section className="border-b border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
            পেমেন্ট ও ডেলিভারি পার্টনার
          </p>
          {["bKash", "Nagad", "Rocket", "SSLCommerz", "Pathao", "Steadfast", "RedX"].map((partner) => (
            <span
              key={partner}
              className="text-sm font-extrabold text-gray-300 hover:text-gray-500 transition select-none"
            >
              {partner}
            </span>
          ))}
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 4: WHY SELLERS CHOOSE US                         */}
      {/* ======================================================== */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-3">
          কেন সেলাররা আমাদের বেছে নেন
        </h2>
        <p className="text-center text-gray-500 mb-10">
          ইনভেন্টরি ছাড়া ই-কমার্স ব্যবসা চালাতে যা যা দরকার, সবই এখানে।
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Package,
              title: "জিরো ইনভেন্টরি",
              desc: "আগে স্টক না কিনেই হাজারো প্রোডাক্ট বিক্রি করুন।",
            },
            {
              icon: Globe,
              title: "নিজস্ব ডোমেইন",
              desc: "সাথে সাথে ফ্রি সাবডোমেইন, প্রো প্ল্যানে SSL সহ কাস্টম ডোমেইন।",
            },
            {
              icon: Route,
              title: "অটো অর্ডার রাউটিং",
              desc: "অর্ডার স্বয়ংক্রিয়ভাবে সাপ্লায়ারের কাছে চলে যায় ফুলফিলমেন্টের জন্য।",
            },
            {
              icon: Wallet,
              title: "দ্রুত পেআউট",
              desc: "যেকোনো সময় বিকাশ, নগদ বা ব্যাংকে টাকা তুলুন।",
            },
          ].map((feat, idx) => (
            <div
              key={idx}
              className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-xl hover:-translate-y-1 hover:border-blue-100 transition-all duration-300"
            >
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <feat.icon className="h-6 w-6 text-brand" />
              </div>
              <h3 className="font-bold text-gray-900 mb-1.5">{feat.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 5: HOW TO DO BUSINESS WITH US                    */}
      {/* ======================================================== */}
      <section id="how-it-works" className="max-w-5xl mx-auto px-4 pb-16">
        <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-3">
          কিভাবে আমাদের মাধ্যমে বিজনেস করবেন
        </h2>
        <p className="text-center text-gray-500 mb-8">
          কোনো ঝামেলা ছাড়াই মাত্র কয়েক ধাপে অনলাইনে নিজের বিজনেস শুরু করুন
        </p>
        <div className="bg-brand rounded-3xl p-6 lg:p-8 space-y-3">
          {[
            {
              num: "1",
              title: "অ্যাকাউন্ট তৈরি করুন",
              desc: "ফ্রিতে অ্যাকাউন্ট খুলুন নিজস্ব ডোমেইনে স্টোর চালু করুন।",
            },
            {
              num: "2",
              title: "ফ্রিতে ই-কমার্স শিখুন",
              desc: "বিনা খরচে হাতে-কলমে ই-কমার্স শিখুন, ব্যবসা শুরু করুন।",
            },
            {
              num: "3",
              title: "বিনা পুঁজিতে পণ্য বিক্রি শুরু করুন",
              desc: "বাকিতে হাজারো পণ্য দেয়া হবে, অনলাইনে বিক্রি শুরু করুন।",
            },
            {
              num: "4",
              title: "প্রতি অর্ডারে ঝামেলাহীন লাভ করুন",
              desc: "প্যাকেজিং ও ডেলিভারির দায়িত্ব আমাদের, লাভ থাকবে আপনার।",
            },
          ].map((step) => (
            <div key={step.num} className="bg-white rounded-2xl px-5 py-4 flex items-center gap-4 min-w-0">
              <span className="h-10 w-10 rounded-full bg-brand-secondary font-extrabold flex items-center justify-center shrink-0">
                {step.num}
              </span>
              <div className="min-w-0">
                <p className="font-bold text-gray-900">{step.title}</p>
                <p className="text-sm text-gray-500">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 6: NEW ARRIVALS                                  */}
      {/* ======================================================== */}
      <section id="new-arrivals" className="scroll-mt-20 bg-gradient-to-b from-slate-50 to-white border-y border-gray-100 py-16">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-3">
            নতুন পণ্য
          </h2>
          <p className="text-center text-gray-500 mb-10 max-w-2xl mx-auto">
            সর্বশেষ যোগ হওয়া প্রোডাক্টগুলো দেখুন — পাইকারি দাম ও লাভ দেখতে রেজিস্ট্রেশন করুন।
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {catalog.slice(0, 10).map((p) => (
              <div
                key={`new-${p.id}`}
                className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden mb-2">
                  <img
                    alt={p.title}
                    className="h-full w-full object-cover"
                    src={p.image}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80";
                    }}
                  />
                </div>
                <p className="text-[13px] font-bold text-gray-800 line-clamp-1">{p.title}</p>
                <p className="text-[11px] text-gray-500 mt-1 mb-2">
                  {user
                    ? `Wholesale: ${formatPrice(p.price)} • Margin ${p.margin}`
                    : "Register to see wholesale price and profit"}
                </p>
                <div className="flex flex-wrap gap-1 mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                    In stock
                  </span>
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(p)}
                    className="mt-auto w-full py-1.5 rounded-full bg-brand-cta text-xs font-bold text-center"
                  >
                    Add to PO
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginModalOpen(true)}
                    className="mt-auto w-full py-1.5 rounded-full bg-brand-cta text-xs font-bold text-center"
                  >
                    Register
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-center mt-8">
            <a
              href="#catalog"
              className="px-8 py-2.5 rounded-full bg-gray-900 text-white text-sm font-bold hover:bg-black disabled:opacity-60 inline-block"
            >
              See More
            </a>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 7: OUR PRODUCTS (CATALOG GRID)                   */}
      {/* ======================================================== */}
      <section id="catalog" className="bg-gradient-to-b from-slate-50 to-blue-50/60 border-y border-gray-100 py-14">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-2">
            আমাদের প্রোডাক্ট সমূহ
          </h2>
          <p className="text-center text-gray-500 text-sm mb-8">
            469+ প্রোডাক্ট, যেগুলো আপনি খুব সহজেই অনলাইনে বিক্রি করতে পারবেন।
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {(filteredProducts.length > 0 ? filteredProducts : catalog).slice(0, 10).map((p) => (
              <div
                key={`cat-${p.id}`}
                className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden mb-2">
                  <img
                    src={p.image}
                    alt={p.title}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80";
                    }}
                  />
                </div>
                <p className="text-[13px] font-bold text-gray-800 line-clamp-1">{p.title}</p>
                <p className="text-[11px] text-gray-500 mt-1 mb-2">
                  {user
                    ? `Wholesale: ${formatPrice(p.price)} • Margin ${p.margin}`
                    : "Register to see wholesale price and profit"}
                </p>
                <div className="flex flex-wrap gap-1 mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                    In stock
                  </span>
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(p)}
                    className="mt-auto w-full py-1.5 rounded-full bg-brand-cta text-xs font-bold text-center"
                  >
                    Add to PO
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginModalOpen(true)}
                    className="mt-auto w-full py-1.5 rounded-full bg-brand-cta text-xs font-bold text-center"
                  >
                    Register
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-center mt-8">
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="px-8 py-2.5 rounded-full bg-gray-900 text-white text-sm font-bold hover:bg-black"
            >
              See More
            </button>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 8: PRICING                                       */}
      {/* ======================================================== */}
      <section className="max-w-6xl mx-auto px-4 py-16" id="pricing">
        <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-3">
          সহজ ও স্বচ্ছ প্রাইসিং
        </h2>
        <p className="text-center text-gray-500 mb-10">
          পেইড প্ল্যান অথবা আলাদা ফ্রি ট্রায়াল প্ল্যান বেছে নিন। যেকোনো সময় আপগ্রেড করতে পারবেন।
        </p>
        <div className="grid sm:grid-cols-2 gap-5 max-w-3xl mx-auto">
          <div
            className="relative bg-white rounded-3xl border p-7 flex flex-col min-w-0 shadow-xl sm:scale-[1.02]"
            style={{ borderColor: "var(--brand)" }}
          >
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-secondary text-[11px] font-extrabold px-3 py-1 rounded-full">
              Most popular
            </span>
            <p className="font-bold text-gray-900 text-lg">E-Commerce Entrepreneur Package</p>
            <p className="text-sm text-gray-500">This package includes:</p>
            <div>
              <p className="text-4xl font-extrabold text-gray-900 mt-4">
                <span className="text-lg font-semibold text-gray-400 line-through decoration-2 mr-2">
                  ৳29,999
                </span>
                <span>৳9,999</span>
                <span className="text-sm font-medium text-gray-400">/year</span>
              </p>
            </div>
            <ul className="mt-5 space-y-2.5 text-sm text-gray-600 flex-1">
              {[
                "1 . Sell Unlimited Products Without Buying Stock",
                "2. Domain, Hosting & React Website",
                "3. Facebook Page Setup & Custom Logo/Cover Photo Design",
                "4. Photo & Video Making Training",
                "5. Business Ads Manager Setup",
                "6. Payment Method Setup",
                "7. Digital Marketing Training",
                "8. Facebook Ad Training",
                "9. Pixel & Event Setup",
                "10. Work as Both Retailer and Supplier",
                "11. 24/7 Support for All Your Business Problems",
              ].map((feat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="mt-6 w-full py-3 rounded-full text-center text-sm font-bold on-brand bg-brand-hover"
            >
              Get started
            </button>
          </div>

          <div
            className="relative bg-white rounded-3xl border p-7 flex flex-col min-w-0 shadow-xl sm:scale-[1.02]"
            style={{ borderColor: "var(--brand)" }}
          >
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-secondary text-[11px] font-extrabold px-3 py-1 rounded-full">
              Most popular
            </span>
            <p className="font-bold text-gray-900 text-lg">WIN Mentor Package</p>
            <p className="text-sm text-gray-500">Learn. Launch. Grow. Succeed.</p>
            <div>
              <p className="text-4xl font-extrabold text-gray-900 mt-4">
                <span className="text-lg font-semibold text-gray-400 line-through decoration-2 mr-2">
                  ৳46,000
                </span>
                <span>৳11,999</span>
                <span className="text-sm font-medium text-gray-400">/year</span>
              </p>
            </div>
            <ul className="mt-5 space-y-2.5 text-sm text-gray-600 flex-1">
              {[
                "Complete A to Z e-commerce training with a dedicated personal mentor who will guide, support, and assist you throughout the year to start, manage, and grow your online business.",
                "Training Modules",
                "1. Facebook Page Setup & Branding",
                "2. AI Image & Video Editing",
                "3. Business Asset Management",
                "4. Payment Gateway Setup & Support",
                "5. Digital Marketing & Facebook Ads Campaign",
                "6. Modern E-commerce Website Development",
                "7. Facebook Pixel & Event Setup",
                "8. E-commerce & Dropshipping Management",
                "9. Personal Mentor Support & Practical Guidance",
                "Income Opportunities After Training",
                "1. Retail Business Opportunity",
                "2. Manufacturer Business Opportunity",
                "3. Supplier Business Opportunity",
                "4. Branch Ownership Opportunity",
                "5. Trainer Career Opportunity",
              ].map((feat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setIsLoginModalOpen(true)}
              className="mt-6 w-full py-3 rounded-full text-center text-sm font-bold on-brand bg-brand-hover"
            >
              Get started
            </button>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 9: FAQ ACCORDION                                 */}
      {/* ======================================================== */}
      <section id="faqs" className="max-w-3xl mx-auto px-4 pb-16">
        <h2 className="text-2xl lg:text-3xl font-extrabold text-center text-gray-900 mb-8">
          সাধারণ জিজ্ঞাসা
        </h2>
        <div className="space-y-3">
          {[
            {
              q: "কিভাবে বিক্রি শুরু করব?",
              a: "ফ্রিতে রেজিস্টার করুন, একটি প্ল্যান বেছে নিন — অনুমোদনের পর আপনার স্টোর নিজস্ব সাবডোমেইনে সাথে সাথে চালু হয়ে যাবে।",
            },
            {
              q: "আমার কি নিজের প্রোডাক্ট লাগবে?",
              a: "না! আমাদের প্ল্যাটফর্মে থাকা শত শত যাচাইকৃত পাইকারি ও ড্রপশিপিং প্রোডাক্ট কোনো স্টক না কিনেই সরাসরি বিক্রি করতে পারবেন।",
            },
            {
              q: "পেআউট কিভাবে কাজ করে?",
              a: "অর্ডার ডেলিভারি সম্পন্ন হওয়ার সাথে সাথে আপনার লাভের অংশ আপনার ওয়ালেটে জমা হয় এবং বিকাশ, নগদ বা ব্যাংকে উত্তোলন করতে পারবেন।",
            },
            {
              q: "নিজের ডোমেইন ব্যবহার করা যাবে?",
              a: "হ্যাঁ, সাথে সাথে ফ্রি সাবডোমেইন পাবেন এবং প্রো প্ল্যানে আপনার নিজস্ব কাস্টম ডোমেইন SSL সহ যুক্ত করতে পারবেন।",
            },
            {
              q: "প্রোডাক্ট ডেলিভারি কে করে?",
              a: "আমাদের অটোমেটেড ফুলফিলমেন্ট টিম প্যাকেজিং থেকে শুরু করে Steadfast, Pathao ও RedX এর মাধ্যমে আপনার ব্র্যান্ডের নামে কাস্টমারের কাছে ডেলিভারি পৌঁছে দেয়।",
            },
          ].map((faq, idx) => {
            const isOpen = expandedFaq === idx;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left"
                >
                  <span className="font-semibold text-gray-800 text-sm min-w-0 pr-2">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-gray-400 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm text-gray-600">{faq.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ======================================================== */}
      {/* SECTION 10: BOTTOM CTA BANNER                            */}
      {/* ======================================================== */}
      <section className="max-w-5xl mx-auto px-4 pb-12">
        <div className="relative overflow-hidden rounded-3xl bg-brand-hero text-white p-10 lg:p-14 text-center">
          <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full opacity-20 bg-brand-secondary blur-3xl" />
          <h2 className="relative text-2xl lg:text-4xl font-extrabold mb-3 tracking-tight">
            আপনার ব্যবসা শুরু করতে প্রস্তুত?
          </h2>
          <p className="relative text-blue-200 mb-7 max-w-xl mx-auto">
            1,269+ সেলার ইনভেন্টরি ছাড়াই আয় করছেন — আজই যুক্ত হোন।
          </p>
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(true)}
            className="relative inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-brand-secondary font-bold shadow-lg transition-all hover:-translate-y-0.5"
          >
            <span>ফ্রিতে আপনার স্টোর তৈরি করুন</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* ======================================================== */}
      {/* FOOTER                                                   */}
      {/* ======================================================== */}
      <footer className="w-full bg-slate-900 text-slate-400 pt-16 pb-12 text-xs border-t border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-12">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <img src="/brand/win-logo.png" alt="WIN B2B Hub" className="h-8 object-contain" />
                <span className="text-sm font-bold text-white tracking-wider uppercase">
                  WIN B2B Hub
                </span>
              </div>
              <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                Next-generation enterprise wholesale platform and automated dropshipping fulfillment infrastructure. Real-time EDI, tiered bulk pricing, and priority blind-shipping logistics.
              </p>
              <div className="space-y-1 text-slate-300 text-[11px]">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-brand-light shrink-0" />
                  <span>Fulfillment Hubs: Dhaka Central (DAC1), Chittagong Port (CTG2)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-brand-light shrink-0" />
                  <span>24/7 Enterprise Tier Support: enterprise@winwholesale.com</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Helpful Links &amp; Policy
              </h4>
              <ul className="space-y-2">
                <li><a href="#" className="hover:text-white transition-colors">Net 30 Credit Application</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Wholesale Return Policy</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Blind Dropshipping Protocol</a></li>
                <li><a href="#" className="hover:text-white transition-colors">EDI API Documentation</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Sourcing Categories
              </h4>
              <ul className="space-y-2">
                <li><a href="#catalog" className="hover:text-white transition-colors">Smart Gadgets &amp; Chargers</a></li>
                <li><a href="#catalog" className="hover:text-white transition-colors">Kitchenware &amp; Bento</a></li>
                <li><a href="#catalog" className="hover:text-white transition-colors">Beauty &amp; Facial Care</a></li>
                <li><a href="#catalog" className="hover:text-white transition-colors">Tools &amp; Hardware</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Certifications
              </h4>
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px]">
                  <span className="font-bold text-white block">ISO 9001:2015</span>
                  <span className="text-slate-400">Certified Quality Management</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px]">
                  <span className="font-bold text-white block">SOC 2 Type II</span>
                  <span className="text-slate-400">Security &amp; Data Privacy</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
            <div>&copy; {new Date().getFullYear()} WIN Wholesale Hub Inc. All rights reserved.</div>
            <div className="flex gap-4">
              <a href="#" className="hover:text-slate-400">Privacy Statement</a>
              <a href="#" className="hover:text-slate-400">Wholesale Master Terms</a>
              <a href="#" className="hover:text-slate-400">Security Compliance</a>
            </div>
          </div>
        </div>
      </footer>

      {/* ======================================================== */}
      {/* INTERACTIVE MODALS & DRAWERS                             */}
      {/* ======================================================== */}
      <ResellerLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      <WholesaleCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onProceedCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
      />

      <WholesaleCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        items={cart}
        user={user}
        walletBalance={walletBalance}
        onOpenLogin={() => {
          setIsCheckoutOpen(false);
          setIsLoginModalOpen(true);
        }}
        onOrderSuccess={(order) => {
          setConfirmedOrder(order);
          setCart([]); // Clear cart upon successful order
          // Refresh profile / balance
          const token = localStorage.getItem("wholesale_token") || localStorage.getItem("student_token");
          if (token) fetchProfile(token);
        }}
      />

      <WholesaleOrderConfirmationModal
        order={confirmedOrder}
        onClose={() => setConfirmedOrder(null)}
        onViewOrders={() => {
          setConfirmedOrder(null);
          setIsOrdersOpen(true);
        }}
      />

      <MyOrdersDrawer
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        user={user}
        onOpenLogin={() => {
          setIsOrdersOpen(false);
          setIsLoginModalOpen(true);
        }}
      />
    </div>
  );
}
