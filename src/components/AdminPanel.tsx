import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  BellRing,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Minus,
  Pencil,
  Percent,
  Plus,
  ReceiptText,
  ScanBarcode,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import {
  BRAND_INFO,
  CategoryId,
  PRODUCTS as DEFAULT_PRODUCTS,
  getAvailableCategories,
} from '../data/catalog';
import {
  CatalogProduct,
  deleteProductFromFirestore,
  fetchAllProductsForAdmin,
  saveStoreIvaPercent,
  seedInitialCatalogToFirestore,
  toggleProductActiveInFirestore,
  updateProductStockInFirestore,
} from '../firebase/catalogService';
import {
  ClientRecord,
  PurchaseRecord,
  fetchAllClientsForAdmin,
  fetchAllPurchasesForAdmin,
} from '../firebase/crmService';
import {
  auth,
  googleProvider,
  isAuthorizedAdmin,
} from '../firebase/config';
import {
  OrderRecord,
  subscribeOrdersForAdmin,
} from '../firebase/orderService';
import { formatGs, formatIvaRate } from '../utils/format';
import { playNewOrderChime } from '../utils/orderAlertSound';
import { AdminClientsTab } from './AdminClientsTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminProductForm } from './AdminProductForm';
import { AdminPurchasesTab } from './AdminPurchasesTab';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { SendCatalogModal } from './SendCatalogModal';

interface AdminPanelProps {
  ivaPercent: number;
  onIvaUpdated: (nextIva: number) => void;
  onBackToStore: () => void;
  onCatalogMutated: () => void;
}

export function AdminPanel({
  ivaPercent,
  onIvaUpdated,
  onBackToStore,
  onCatalogMutated,
}: AdminPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<CategoryId>('todos');
  const [editingProduct, setEditingProduct] = useState<
    CatalogProduct | null | undefined
  >(undefined); // undefined=closed, null=new, object=edit
  const [confirmDelete, setConfirmDelete] = useState<CatalogProduct | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ivaInput, setIvaInput] = useState<string>(() => String(ivaPercent));
  const [savingIva, setSavingIva] = useState(false);

  const [activeTab, setActiveTab] = useState<'catalogo' | 'pedidos' | 'clientes' | 'compras'>('catalogo');
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingCrm, setLoadingCrm] = useState(false);
  const [preselectedClientCode, setPreselectedClientCode] = useState<string | undefined>(undefined);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [sendCatalogOpen, setSendCatalogOpen] = useState(false);
  const [liveOrderAlert, setLiveOrderAlert] = useState<string | null>(null);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    setIvaInput(String(ivaPercent));
  }, [ivaPercent]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const authorized = isAuthorizedAdmin(user);

  const loadProducts = useCallback(async () => {
    if (!authorized) return;
    setLoadingList(true);
    setListError(null);
    try {
      const data = await fetchAllProductsForAdmin();
      setProducts(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar catálogo.';
      setListError(msg.includes('permission') ? 'Sin permisos para leer todos los productos.' : msg);
    } finally {
      setLoadingList(false);
    }
  }, [authorized]);

  const loadCrmData = useCallback(async () => {
    if (!authorized) return;
    setLoadingCrm(true);
    try {
      const [clientsData, purchasesData] = await Promise.all([
        fetchAllClientsForAdmin(),
        fetchAllPurchasesForAdmin(),
      ]);
      setClients(clientsData);
      setPurchases(purchasesData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar agenda privada.';
      setListError(msg.includes('permission') ? 'Sin permisos para acceder a la agenda de clientes.' : msg);
    } finally {
      setLoadingCrm(false);
    }
  }, [authorized]);

  useEffect(() => {
    if (authReady && authorized) {
      void loadProducts();
      void loadCrmData();
    }
  }, [authReady, authorized, loadProducts, loadCrmData]);

  useEffect(() => {
    if (!authReady || !authorized) {
      setOrders([]);
      knownOrderIdsRef.current = null;
      return;
    }
    setLoadingOrders(true);
    const unsub = subscribeOrdersForAdmin(
      (nextOrders) => {
        setLoadingOrders(false);
        const prevIds = knownOrderIdsRef.current;
        if (prevIds !== null) {
          const fresh = nextOrders.filter(
            (o) => o.status === 'nuevo' && !prevIds.has(o.id)
          );
          if (fresh.length > 0) {
            const latest = fresh[0];
            playNewOrderChime();
            setLiveOrderAlert(
              `Nuevo pedido recibido: ${latest.orderNumber}${
                latest.customerName ? ` — ${latest.customerName}` : ''
              } (${formatGs(latest.total)})`
            );
            window.setTimeout(() => setLiveOrderAlert(null), 6500);
          }
        }
        knownOrderIdsRef.current = new Set(nextOrders.map((o) => o.id));
        setOrders(nextOrders);
      },
      (err) => {
        setLoadingOrders(false);
        setListError(err.message);
      }
    );
    return unsub;
  }, [authReady, authorized]);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'nuevo').length,
    [orders]
  );

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      console.error('Auth error:', code || msg);
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed')) {
        setAuthError('Se cerró la ventana de inicio de sesión.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthError('El navegador bloqueó la ventana emergente. Permití popups para ingresar.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setAuthError(
          `El dominio "${window.location.hostname}" no está autorizado en Firebase Authentication.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('El inicio de sesión con Google no está habilitado en Firebase Authentication.');
      } else {
        setAuthError(
          code
            ? `No se pudo iniciar sesión con Google (${code}).`
            : 'No se pudo iniciar sesión con Google. Intentá nuevamente.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProducts([]);
    setClients([]);
    setPurchases([]);
    setOrders([]);
    knownOrderIdsRef.current = null;
    setActiveTab('catalogo');
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setListError(null);
    try {
      const count = await seedInitialCatalogToFirestore();
      await loadProducts();
      onCatalogMutated();
      showNotice(`Se cargaron ${count} productos del catálogo inicial en Firebase.`);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo inicial.');
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleActive = async (prod: CatalogProduct) => {
    setBusyId(prod.id);
    try {
      await toggleProductActiveInFirestore(prod.id, !prod.active);
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, active: !prod.active } : p))
      );
      onCatalogMutated();
      showNotice(
        !prod.active
          ? `${prod.code} ahora está visible en la tienda.`
          : `${prod.code} quedó oculto de la tienda.`
      );
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdjustStock = async (prod: CatalogProduct, nextStock: number) => {
    const safeStock = Math.max(0, Math.min(100000000, Math.round(nextStock)));
    setBusyId(prod.id);
    setListError(null);
    try {
      const savedStock = await updateProductStockInFirestore(prod.id, safeStock);
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, stock: savedStock } : p))
      );
      onCatalogMutated();
      showNotice(`Stock de ${prod.code} actualizado a ${savedStock} ${prod.unitLabel}.`);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudo actualizar el stock.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deleteProductFromFirestore(confirmDelete.id);
      setProducts((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      onCatalogMutated();
      showNotice(`Producto ${confirmDelete.code} eliminado.`);
      setConfirmDelete(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudo eliminar el producto.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveIva = async (valueOverride?: number) => {
    setListError(null);
    const parsed =
      valueOverride !== undefined
        ? valueOverride
        : Number(ivaInput.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      setListError('Ingresá un porcentaje de IVA válido entre 0 y 100.');
      return;
    }
    setSavingIva(true);
    try {
      const saved = await saveStoreIvaPercent(parsed);
      setIvaInput(String(saved));
      onIvaUpdated(saved);
      showNotice(`IVA vigente actualizado a ${formatIvaRate(saved)}.`);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'No se pudo guardar el IVA.');
    } finally {
      setSavingIva(false);
    }
  };

  const availableCategories = useMemo(
    () => getAvailableCategories(products),
    [products]
  );

  const filtered = products.filter((p) => {
    const matchCat = catFilter === 'todos' || p.category === catFilter;
    if (!matchCat) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [p.code, p.name, p.colorName, p.categoryLabel]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-alabaster">
        <Loader2 className="h-6 w-6 animate-spin text-bronze" />
      </div>
    );
  }

  // Not signed in
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-alabaster px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-marble-line bg-white p-8 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <img
              src="/icon-192.png"
              alt={BRAND_INFO.name}
              className="h-14 w-14 shrink-0 rounded-lg border border-marble-line bg-white object-contain p-1"
            />
            <div>
              <p className="font-display text-2xl font-semibold leading-tight text-obsidian">
                {BRAND_INFO.name}
              </p>
              <h1 className="text-sm font-semibold text-bronze-dark">
                Panel administrador
              </h1>
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-stone-ink">
            Acceso exclusivo para administradores autorizados.
          </p>

          {authError && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-obsidian px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-60"
          >
            {signingIn && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Ingresar con Google</span>
          </button>

          <button
            type="button"
            onClick={onBackToStore}
            className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border border-marble-line bg-white px-4 py-2 text-xs font-medium text-stone-ink transition-colors hover:text-obsidian"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a la tienda</span>
          </button>
        </div>
      </div>
    );
  }

  // Signed in but unauthorized email
  if (!authorized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-alabaster px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-marble-line bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-700" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-obsidian">
            Acceso restringido
          </h1>
          <p className="mt-2 text-sm text-stone-ink">
            La cuenta <span className="font-semibold text-obsidian">{user.email}</span> no está autorizada para administrar el catálogo de {BRAND_INFO.name}.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-obsidian px-5 py-2 text-sm font-semibold text-white hover:bg-bronze"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión y cambiar de cuenta</span>
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border border-marble-line px-4 py-2 text-xs font-medium text-stone-ink hover:text-obsidian"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver a la tienda</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Admin Dashboard
  return (
    <div className="min-h-screen bg-alabaster text-obsidian">
      <header className="sticky top-0 z-30 border-b border-marble-line bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-marble-line px-3 py-1.5 text-xs font-medium text-obsidian transition-colors hover:bg-alabaster shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tienda</span>
            </button>
            <span className="inline-flex items-center gap-2 truncate">
              <img
                src="/logo-ah.png"
                alt="Logo AsturHome"
                className="h-7 w-auto shrink-0 object-contain mix-blend-multiply"
              />
              <span className="font-display text-xl font-semibold text-obsidian truncate">
                {BRAND_INFO.name}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden text-xs text-stone-muted md:inline truncate max-w-[220px]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-marble-line px-3 py-1.5 text-xs font-semibold text-obsidian transition-colors hover:border-obsidian/40 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="title-float font-display text-3xl font-semibold text-obsidian">
              Panel de administración
            </h1>
            <p className="mt-1 text-sm text-stone-ink">
              Gestioná el catálogo público, el IVA vigente y la agenda privada de clientes y compras.
            </p>
          </div>

          {activeTab === 'catalogo' && (
            <div className="flex flex-wrap items-center gap-2.5">
              {products.length === 0 && !loadingList && (
                <button
                  type="button"
                  onClick={handleSeedCatalog}
                  disabled={seeding}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-bronze bg-bronze-soft px-4 py-2 text-xs font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white disabled:opacity-60 whitespace-nowrap"
                >
                  {seeding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Database className="h-4 w-4" />
                  )}
                  <span>Cargar catálogo inicial (28)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-obsidian px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Nuevo producto</span>
              </button>
            </div>
          )}
        </div>

        {/* Admin Section Tabs */}
        <div
          role="tablist"
          aria-label="Secciones del panel administrador"
          className="mt-6 flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-marble-line sm:gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalogo'}
            onClick={() => setActiveTab('catalogo')}
            className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm ${
              activeTab === 'catalogo'
                ? 'text-obsidian after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-bronze'
                : 'text-stone-muted hover:text-obsidian'
            }`}
          >
            <Database className="h-4 w-4" />
            <span>Catálogo</span>
            <span className="text-xs font-normal tabular-nums text-stone-muted">
              ({products.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pedidos'}
            onClick={() => setActiveTab('pedidos')}
            className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm ${
              activeTab === 'pedidos'
                ? 'text-obsidian after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-bronze'
                : 'text-stone-muted hover:text-obsidian'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>Pedidos</span>
            {newOrdersCount > 0 ? (
              <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-bronze px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">
                {newOrdersCount}
              </span>
            ) : (
              <span className="text-xs font-normal tabular-nums text-stone-muted">
                ({orders.length})
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clientes'}
            onClick={() => setActiveTab('clientes')}
            className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm ${
              activeTab === 'clientes'
                ? 'text-obsidian after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-bronze'
                : 'text-stone-muted hover:text-obsidian'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Agenda de clientes</span>
            <span className="text-xs font-normal tabular-nums text-stone-muted">
              ({clients.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'compras'}
            onClick={() => setActiveTab('compras')}
            className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm ${
              activeTab === 'compras'
                ? 'text-obsidian after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-bronze'
                : 'text-stone-muted hover:text-obsidian'
            }`}
          >
            <ReceiptText className="h-4 w-4" />
            <span>Registro de compras</span>
            <span className="text-xs font-normal tabular-nums text-stone-muted">
              ({purchases.length})
            </span>
          </button>
        </div>

        {newOrdersCount > 0 && activeTab !== 'pedidos' && (
          <div className="mt-5 flex flex-col gap-3 rounded-lg border border-bronze/60 bg-bronze-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-xs font-medium text-obsidian">
              <BellRing className="h-4 w-4 shrink-0 text-bronze-dark" />
              <span>
                Tenés{' '}
                <strong className="tabular-nums">{newOrdersCount}</strong>{' '}
                {newOrdersCount === 1
                  ? 'pedido nuevo esperando respuesta.'
                  : 'pedidos nuevos esperando respuesta.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('pedidos')}
              className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-md bg-obsidian px-3.5 text-xs font-semibold text-white transition-colors hover:bg-bronze"
            >
              Ver pedidos
            </button>
          </div>
        )}

        {liveOrderAlert && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-3 rounded-md border border-bronze bg-obsidian px-4 py-3 text-xs font-medium text-white shadow-md"
          >
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 shrink-0 text-bronze" />
              <span>{liveOrderAlert}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveOrderAlert(null);
                setActiveTab('pedidos');
              }}
              className="shrink-0 underline decoration-white/40 underline-offset-2 hover:text-bronze-soft"
            >
              Abrir
            </button>
          </div>
        )}

        {notice && (
          <div className="mt-5 rounded-md border border-bronze/40 bg-bronze-soft px-4 py-3 text-xs font-medium text-obsidian">
            {notice}
          </div>
        )}

        {listError && (
          <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {listError}
          </div>
        )}

        {activeTab === 'pedidos' && (
          <AdminOrdersTab
            orders={orders}
            clients={clients}
            loading={loadingOrders}
            onCrmChanged={loadCrmData}
            onNotice={showNotice}
            onError={(msg) => setListError(msg)}
          />
        )}

        {activeTab === 'clientes' && (
          <AdminClientsTab
            clients={clients}
            purchases={purchases}
            loading={loadingCrm}
            onClientsChanged={loadCrmData}
            onRegisterPurchaseForClient={(client) => {
              setPreselectedClientCode(client.code);
              setActiveTab('compras');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNotice={showNotice}
            onError={(msg) => setListError(msg)}
          />
        )}

        {activeTab === 'compras' && (
          <AdminPurchasesTab
            clients={clients}
            purchases={purchases}
            catalogProducts={products.length > 0 ? products : DEFAULT_PRODUCTS}
            hasFirestoreProducts={products.length > 0}
            ivaPercent={ivaPercent}
            loading={loadingCrm}
            preselectedClientCode={preselectedClientCode}
            onClearPreselectedClient={() => setPreselectedClientCode(undefined)}
            onPurchasesChanged={loadCrmData}
            onStockChanged={() => {
              void loadProducts();
              onCatalogMutated();
            }}
            onNotice={showNotice}
            onError={(msg) => setListError(msg)}
          />
        )}

        {activeTab === 'catalogo' && (
          <>

        {/* Global IVA Configuration */}
        <div className="mt-6 flex flex-col gap-3 rounded-lg border border-marble-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-bronze/30 bg-bronze-soft text-obsidian">
              <Percent className="h-4 w-4 text-bronze-dark" />
            </div>
            <div>
              <p className="text-sm font-semibold text-obsidian">
                IVA vigente:{' '}
                <span className="tabular-nums text-bronze-dark">
                  {formatIvaRate(ivaPercent)}
                </span>
              </p>
              <p className="text-xs text-stone-muted">
                Se usa para calcular el desglose en presupuestos, PDF y asistente de precios al cargar productos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[10, 5, 0].map((preset) => {
              const activePreset = Number(ivaInput.replace(',', '.')) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={savingIva}
                  onClick={() => {
                    setIvaInput(String(preset));
                    void handleSaveIva(preset);
                  }}
                  className={`min-h-[36px] rounded-md border px-3 text-xs font-semibold tabular-nums transition-colors disabled:opacity-50 ${
                    activePreset && ivaPercent === preset
                      ? 'border-obsidian bg-obsidian text-white'
                      : 'border-marble-line bg-alabaster text-obsidian hover:border-bronze'
                  }`}
                >
                  {preset}%
                </button>
              );
            })}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                aria-label="Porcentaje de IVA personalizado"
                value={ivaInput}
                onChange={(e) => setIvaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveIva();
                  }
                }}
                placeholder="10"
                className="h-9 w-16 rounded-md border border-marble-line bg-alabaster px-2.5 text-center text-xs font-semibold tabular-nums text-obsidian focus:border-bronze focus:outline-none"
              />
              <span className="text-xs font-medium text-stone-muted">%</span>
            </div>

            <button
              type="button"
              disabled={savingIva}
              onClick={() => void handleSaveIva()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-obsidian px-3.5 text-xs font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-60 whitespace-nowrap"
            >
              {savingIva && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Guardar IVA</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-col gap-3 rounded-lg border border-marble-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2 sm:max-w-md">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, nombre o color..."
                className="h-10 w-full rounded-md border border-marble-line bg-alabaster pl-9 pr-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="Buscar producto escaneando código de barras o QR"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-marble-line bg-alabaster px-3 text-xs font-semibold text-obsidian transition-colors hover:border-bronze hover:bg-bronze-soft"
            >
              <ScanBarcode className="h-4 w-4 text-bronze-dark" />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as CategoryId)}
              aria-label="Filtrar por categoría"
              className="h-10 rounded-md border border-marble-line bg-alabaster px-3 text-xs font-medium text-obsidian focus:border-bronze focus:outline-none"
            >
              <option value="todos">Todas las categorías</option>
              {availableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
            <span className="text-xs tabular-nums text-stone-muted whitespace-nowrap">
              {filtered.length} de {products.length}
            </span>
            <button
              type="button"
              onClick={() => setSendCatalogOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-bronze/40 bg-bronze-soft/70 px-3 text-xs font-semibold text-obsidian transition-colors hover:border-bronze hover:bg-bronze-soft whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5 text-bronze-dark" />
              <span>Enviar catálogo</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="mt-5 overflow-hidden rounded-xl border border-marble-line bg-white">
          {loadingList ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-bronze" />
            </div>
          ) : products.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Database className="mx-auto h-9 w-9 text-stone-muted" />
              <h2 className="mt-3 text-base font-semibold text-obsidian">
                La base de datos Firestore aún está vacía
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-stone-ink">
                La tienda pública sigue mostrando el catálogo base incluido. Hacé clic en «Cargar catálogo inicial (28)» para importarlo a Firebase y editarlo desde acá.
              </p>
              <button
                type="button"
                onClick={handleSeedCatalog}
                disabled={seeding}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-obsidian px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-60"
              >
                {seeding && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Cargar catálogo inicial (28 productos)</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-marble-line bg-alabaster text-xs font-semibold text-stone-ink">
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3 text-right">
                      Público {ivaPercent > 0 ? `(IVA ${formatIvaRate(ivaPercent)})` : '(sin IVA)'}
                    </th>
                    <th className="px-4 py-3 text-right">
                      Distrib. {ivaPercent > 0 ? `(IVA ${formatIvaRate(ivaPercent)})` : '(sin IVA)'}
                    </th>
                    <th className="px-4 py-3 text-center">Stock</th>
                    <th className="px-4 py-3 text-center">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-marble-line/70">
                  {filtered.map((prod) => (
                    <tr
                      key={prod.id}
                      className={`transition-colors hover:bg-alabaster/60 ${
                        !prod.active ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={prod.images[0]?.src}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 shrink-0 rounded-md border border-marble-line object-cover bg-alabaster"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-obsidian">
                              {prod.name}
                            </p>
                            <p className="text-xs text-stone-muted">
                              {prod.code} · {prod.colorName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-ink">
                        {prod.categoryLabel}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-obsidian">
                        {formatGs(prod.publicPrice)}
                        <span className="font-normal text-stone-muted">
                          {' '}
                          / {prod.unitLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-bronze-dark">
                        {formatGs(prod.distributorPrice)}
                        <span className="font-normal text-stone-muted">
                          {' '}
                          / {prod.unitLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {typeof prod.stock === 'number' ? (
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <div className="inline-flex items-center overflow-hidden rounded-md border border-marble-line bg-white">
                              <button
                                type="button"
                                disabled={busyId === prod.id || prod.stock <= 0}
                                onClick={() => void handleAdjustStock(prod, prod.stock! - 1)}
                                aria-label={`Descontar 1 unidad de stock a ${prod.name}`}
                                className="flex h-7 w-7 items-center justify-center text-obsidian transition-colors hover:bg-alabaster disabled:opacity-35"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span
                                className={`min-w-[2.5rem] px-2 text-center text-xs font-semibold tabular-nums ${
                                  prod.stock === 0
                                    ? 'text-red-700'
                                    : prod.stock <= 5
                                    ? 'text-amber-700'
                                    : 'text-obsidian'
                                }`}
                              >
                                {prod.stock}
                              </span>
                              <button
                                type="button"
                                disabled={busyId === prod.id}
                                onClick={() => void handleAdjustStock(prod, prod.stock! + 1)}
                                aria-label={`Sumar 1 unidad de stock a ${prod.name}`}
                                className="flex h-7 w-7 items-center justify-center text-obsidian transition-colors hover:bg-alabaster disabled:opacity-35"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            {prod.stock === 0 ? (
                              <span className="text-[10px] font-semibold text-red-700">
                                Sin stock
                              </span>
                            ) : prod.stock <= 5 ? (
                              <span className="text-[10px] font-medium text-amber-700">
                                Stock bajo
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === prod.id}
                            onClick={() => void handleAdjustStock(prod, 0)}
                            title="Habilitar seguimiento de stock para este producto"
                            className="inline-flex min-h-[28px] items-center rounded-md border border-dashed border-marble-line bg-alabaster px-2.5 py-1 text-[11px] font-medium text-stone-muted transition-colors hover:border-bronze hover:text-obsidian disabled:opacity-50"
                          >
                            Cargar stock
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          disabled={busyId === prod.id}
                          onClick={() => handleToggleActive(prod)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-marble-line bg-white px-2.5 py-1 text-xs font-medium text-obsidian transition-colors hover:border-obsidian/40 disabled:opacity-50"
                        >
                          {prod.active ? (
                            <>
                              <Eye className="h-3.5 w-3.5 text-bronze-dark" />
                              <span>Visible</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-stone-muted" />
                              <span>Oculto</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingProduct(prod)}
                            aria-label={`Editar ${prod.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-marble-line bg-white text-obsidian hover:border-bronze hover:text-bronze"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(prod)}
                            aria-label={`Eliminar ${prod.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-marble-line bg-white text-stone-muted hover:border-red-300 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
          </>
        )}
      </main>

      {editingProduct !== undefined && (
        <AdminProductForm
          product={editingProduct}
          availableCategories={availableCategories}
          ivaPercent={ivaPercent}
          onClose={() => setEditingProduct(undefined)}
          onSaved={() => {
            setEditingProduct(undefined);
            void loadProducts();
            onCatalogMutated();
            showNotice('Producto guardado correctamente en Firebase.');
          }}
        />
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-obsidian">
              Eliminar producto
            </h2>
            <p className="mt-2 text-sm text-stone-ink">
              ¿Querés eliminar <span className="font-semibold text-obsidian">{confirmDelete.name}</span> ({confirmDelete.code}) de la base de datos? Esta acción no se puede deshacer.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[38px] rounded-md border border-marble-line px-4 py-1.5 text-xs font-semibold text-obsidian hover:bg-alabaster"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={handleConfirmDelete}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-red-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {busyId === confirmDelete.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        title="Buscar producto por código"
        onClose={() => setScannerOpen(false)}
        onDetected={(scanned) => {
          setScannerOpen(false);
          setCatFilter('todos');
          setSearch(scanned);
          showNotice(`Código escaneado: ${scanned}`);
        }}
      />

      <SendCatalogModal
        open={sendCatalogOpen}
        allProducts={
          products.filter((p) => p.active).length > 0
            ? products.filter((p) => p.active)
            : DEFAULT_PRODUCTS
        }
        filteredProducts={
          filtered.filter((p) => p.active).length > 0
            ? filtered.filter((p) => p.active)
            : undefined
        }
        filteredScopeLabel={
          search.trim()
            ? `Resultados para "${search.trim()}"`
            : catFilter !== 'todos'
              ? availableCategories.find((c) => c.id === catFilter)?.title
              : undefined
        }
        initialPriceTier="publico"
        ivaPercent={ivaPercent}
        adminClients={clients.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          phone: c.phone,
          email: c.email,
        }))}
        onClose={() => setSendCatalogOpen(false)}
      />
    </div>
  );
}
