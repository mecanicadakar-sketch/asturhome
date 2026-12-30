import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { BellRing, Check, MessageCircle } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { CalculatorSection } from './components/CalculatorSection';
import { CatalogBookModal } from './components/CatalogBookModal';
import { CatalogSection } from './components/CatalogSection';
import { CategoryStrip } from './components/CategoryStrip';
import { DistributorContact } from './components/DistributorContact';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QuoteDrawer } from './components/QuoteDrawer';
import {
  CategoryId,
  PRODUCTS as DEFAULT_PRODUCTS,
  PriceTier,
  Product,
  ProductVariant,
} from './data/catalog';
import { auth, isAuthorizedAdmin } from './firebase/config';
import {
  DEFAULT_IVA_PERCENT,
  fetchPublicCatalog,
  fetchStoreIvaPercent,
} from './firebase/catalogService';
import { subscribeNewOrdersCountForAdmin } from './firebase/orderService';
import { QuoteItem, buildWhatsAppLink } from './utils/format';
import { playNewOrderChime } from './utils/orderAlertSound';

const STORAGE_QUOTE_KEY = 'asturhome_quote_v1';
const STORAGE_TIER_KEY = 'asturhome_tier_v1';
const SESSION_ADMIN_KEY = 'asturhome_in_admin_v1';

function isStandaloneLaunch(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function StorefrontApp() {
  const [view, setView] = useState<'store' | 'admin'>(() => {
    if (window.location.hash !== '#admin') return 'store';
    // Prevent installed home-screen shortcuts saved on #admin from bypassing the storefront
    if (isStandaloneLaunch()) {
      try {
        if (sessionStorage.getItem(SESSION_ADMIN_KEY) === '1') {
          return 'admin';
        }
      } catch {
        // Fall through to storefront
      }
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return 'store';
    }
    return 'admin';
  });

  const [catalogProducts, setCatalogProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [ivaPercent, setIvaPercent] = useState<number>(DEFAULT_IVA_PERCENT);
  const [activeCategory, setActiveCategory] = useState<CategoryId>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [priceTier, setPriceTier] = useState<PriceTier>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_TIER_KEY);
      return saved === 'distribuidor' ? 'distribuidor' : 'publico';
    } catch {
      return 'publico';
    }
  });
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_QUOTE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isStoreAdmin, setIsStoreAdmin] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [storeOrderAlert, setStoreOrderAlert] = useState<string | null>(null);
  const prevPendingCountRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setIsStoreAdmin(isAuthorizedAdmin(user));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isStoreAdmin || view === 'admin') {
      if (!isStoreAdmin) {
        setPendingOrdersCount(0);
        prevPendingCountRef.current = null;
      }
      return;
    }
    const unsub = subscribeNewOrdersCountForAdmin((count, latestNum) => {
      if (
        prevPendingCountRef.current !== null &&
        count > prevPendingCountRef.current
      ) {
        playNewOrderChime();
        setStoreOrderAlert(
          latestNum
            ? `Nuevo pedido recibido (${latestNum})`
            : 'Nuevo pedido recibido'
        );
        window.setTimeout(() => setStoreOrderAlert(null), 6000);
      }
      prevPendingCountRef.current = count;
      setPendingOrdersCount(count);
    });
    return unsub;
  }, [isStoreAdmin, view]);

  const loadLiveCatalog = useCallback(async () => {
    try {
      const remoteProducts = await fetchPublicCatalog();
      if (remoteProducts.length > 0) {
        setCatalogProducts(remoteProducts);
      }
    } catch {
      // Keep bundled catalog visible if Firestore is empty or offline
    }
  }, []);

  useEffect(() => {
    void loadLiveCatalog();
  }, [loadLiveCatalog]);

  useEffect(() => {
    let mounted = true;
    fetchStoreIvaPercent()
      .then((val) => {
        if (mounted) setIvaPercent(val);
      })
      .catch(() => {
        // Keep default 10% IVA if store config is not yet created or offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') setView('admin');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_QUOTE_KEY, JSON.stringify(quoteItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [quoteItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TIER_KEY, priceTier);
    } catch {
      // Ignore storage quota errors
    }
  }, [priceTier]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.clearTimeout((window as unknown as { __ahToast?: number }).__ahToast);
    (window as unknown as { __ahToast?: number }).__ahToast = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const scrollToCatalog = () => {
    const el = document.getElementById('catalogo');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectCategory = (cat: Exclude<CategoryId, 'todos'>) => {
    setActiveCategory(cat);
    setSearchQuery('');
    scrollToCatalog();
  };

  const handleOpenAdmin = () => {
    try {
      sessionStorage.setItem(SESSION_ADMIN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    window.location.hash = 'admin';
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBackToStore = () => {
    try {
      sessionStorage.removeItem(SESSION_ADMIN_KEY);
    } catch {
      // Ignore storage errors
    }
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setView('store');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAddToQuote = (
    product: Product,
    quantity = 1,
    variant?: ProductVariant
  ) => {
    const key = variant ? `${product.id}__${variant.id}` : product.id;
    const unitPublic = variant ? variant.publicPrice : product.publicPrice;
    const unitDistributor = variant
      ? variant.distributorPrice
      : product.distributorPrice;
    const unitLabel = variant ? variant.unitLabel : product.unitLabel;

    setQuoteItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          variantId: variant?.id,
          variantLabel: variant?.label,
          code: product.code,
          name: product.name,
          colorName: product.colorName,
          image: product.images[0]?.src || '',
          unitLabel,
          publicPrice: unitPublic,
          distributorPrice: unitDistributor,
          quantity,
        },
      ];
    });

    showToast(
      `${quantity} × ${product.name}${variant ? ` (${variant.label})` : ''} agregado`
    );
  };

  const handleUpdateQty = (key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setQuoteItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setQuoteItems((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i))
    );
  };

  const handleRemoveItem = (key: string) => {
    setQuoteItems((prev) => prev.filter((i) => i.key !== key));
  };

  const handleClearAll = () => {
    setQuoteItems([]);
  };

  const handleActivateDistributor = () => {
    setPriceTier('distribuidor');
    scrollToCatalog();
    showToast('Precios actualizados a lista Distribuidor');
  };

  if (view === 'admin') {
    return (
      <AdminPanel
        ivaPercent={ivaPercent}
        onIvaUpdated={setIvaPercent}
        onBackToStore={handleBackToStore}
        onCatalogMutated={() => void loadLiveCatalog()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white text-obsidian">
      <Header
        quoteCount={quoteItems.length}
        pendingOrdersCount={pendingOrdersCount}
        onOpenQuote={() => setDrawerOpen(true)}
        onOpenAdmin={handleOpenAdmin}
      />

      <main>
        <Hero
          onExploreCatalog={scrollToCatalog}
          onOpenBook={() => setBookOpen(true)}
        />

        <CategoryStrip
          products={catalogProducts}
          priceTier={priceTier}
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
        />

        <CatalogSection
          products={catalogProducts}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          priceTier={priceTier}
          onPriceTierChange={setPriceTier}
          ivaPercent={ivaPercent}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenDetail={setSelectedProduct}
          onQuickAdd={(product) => handleAddToQuote(product, 1)}
          onOpenBook={() => setBookOpen(true)}
        />

        <CalculatorSection
          products={catalogProducts}
          priceTier={priceTier}
          onPriceTierChange={setPriceTier}
          onAddToQuote={(product, qty) => handleAddToQuote(product, qty)}
        />

        <DistributorContact
          products={catalogProducts}
          priceTier={priceTier}
          ivaPercent={ivaPercent}
          onActivateDistributor={handleActivateDistributor}
          onOpenBook={() => setBookOpen(true)}
        />
      </main>

      <Footer
        products={catalogProducts}
        onSelectCategory={handleSelectCategory}
        onOpenAdmin={handleOpenAdmin}
      />

      <CatalogBookModal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
      />

      <ProductDetailModal
        product={selectedProduct}
        allProducts={catalogProducts}
        priceTier={priceTier}
        onClose={() => setSelectedProduct(null)}
        onSwitchProduct={setSelectedProduct}
        onAddToQuote={handleAddToQuote}
      />

      <QuoteDrawer
        open={drawerOpen}
        items={quoteItems}
        priceTier={priceTier}
        ivaPercent={ivaPercent}
        onPriceTierChange={setPriceTier}
        onClose={() => setDrawerOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearAll={handleClearAll}
      />

      {/* Compact WhatsApp quick contact button */}
      <a
        href={buildWhatsAppLink('Hola AsturHome, quiero consultar por sus productos y precios.')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escribir a AsturHome por WhatsApp"
        className="fixed bottom-5 right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#1E6B45] text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#175536] sm:h-12 sm:w-auto sm:gap-2 sm:px-4"
      >
        <MessageCircle className="h-5 w-5 shrink-0" />
        <span className="hidden text-xs font-semibold sm:inline whitespace-nowrap">
          WhatsApp
        </span>
      </a>

      {/* Real-time new order toast for signed-in admin browsing storefront */}
      {storeOrderAlert && view === 'store' && (
        <div
          role="alert"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-md border border-bronze bg-obsidian px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          <BellRing className="h-4 w-4 shrink-0 text-bronze" />
          <span className="whitespace-nowrap">{storeOrderAlert}</span>
          <button
            type="button"
            onClick={() => {
              setStoreOrderAlert(null);
              handleOpenAdmin();
            }}
            className="ml-1 underline decoration-white/40 underline-offset-2 hover:text-bronze-soft whitespace-nowrap"
          >
            Ver pedido
          </button>
        </div>
      )}

      {/* Inline non-blocking feedback toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-md bg-obsidian px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          <Check className="h-3.5 w-3.5 shrink-0 text-bronze" />
          <span className="max-w-[260px] truncate sm:max-w-md">{toastMsg}</span>
          <button
            type="button"
            onClick={() => {
              setToastMsg(null);
              setDrawerOpen(true);
            }}
            className="ml-2 underline decoration-white/40 underline-offset-2 hover:text-bronze-soft whitespace-nowrap"
          >
            Ver lista
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
