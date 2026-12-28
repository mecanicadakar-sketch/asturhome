import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  Trash2,
} from 'lucide-react';
import { PriceTier, Product } from '../data/catalog';
import { updateProductStockInFirestore } from '../firebase/catalogService';
import {
  CLIENT_TYPE_LABELS,
  ClientRecord,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PurchaseItem,
  PurchaseRecord,
  createPurchaseInFirestore,
  deletePurchaseFromFirestore,
  todayIsoDate,
} from '../firebase/crmService';
import { formatGs, formatIvaRate, getIvaBreakdown } from '../utils/format';

interface AdminPurchasesTabProps {
  clients: ClientRecord[];
  purchases: PurchaseRecord[];
  catalogProducts: Product[];
  hasFirestoreProducts?: boolean;
  ivaPercent: number;
  loading: boolean;
  preselectedClientCode?: string;
  onClearPreselectedClient?: () => void;
  onPurchasesChanged: () => Promise<void>;
  onStockChanged?: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminPurchasesTab({
  clients,
  purchases,
  catalogProducts,
  hasFirestoreProducts = false,
  ivaPercent,
  loading,
  preselectedClientCode,
  onClearPreselectedClient,
  onPurchasesChanged,
  onStockChanged,
  onNotice,
  onError,
}: AdminPurchasesTabProps) {
  const [clientCodeInput, setClientCodeInput] = useState(preselectedClientCode || '');
  const [priceTier, setPriceTier] = useState<PriceTier>('publico');
  const [purchaseDate, setPurchaseDate] = useState(todayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Draft purchase line items
  const [selectedProdId, setSelectedProdId] = useState<string>(catalogProducts[0]?.id || '');
  const [draftQty, setDraftQty] = useState('1');
  const [manualName, setManualName] = useState('');
  const [manualUnit, setManualUnit] = useState('unidad');
  const [manualPrice, setManualPrice] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [deductStock, setDeductStock] = useState(true);
  const [saving, setSaving] = useState(false);

  // History list filters & deletion
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<PurchaseRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const matchedClient = useMemo(() => {
    const norm = clientCodeInput.trim().toLowerCase();
    if (!norm) return null;
    return (
      clients.find(
        (c) => c.code.toLowerCase() === norm || c.id.toLowerCase() === norm
      ) || null
    );
  }, [clients, clientCodeInput]);

  useEffect(() => {
    if (preselectedClientCode) {
      setClientCodeInput(preselectedClientCode);
      const match = clients.find(
        (c) => c.code.toLowerCase() === preselectedClientCode.toLowerCase()
      );
      if (match) {
        setPriceTier(match.clientType === 'distribuidor' ? 'distribuidor' : 'publico');
      }
      onClearPreselectedClient?.();
    }
  }, [preselectedClientCode, clients, onClearPreselectedClient]);

  useEffect(() => {
    if (!selectedProdId && catalogProducts.length > 0) {
      setSelectedProdId(catalogProducts[0].id);
    }
  }, [catalogProducts, selectedProdId]);

  const handleSelectClientFromDropdown = (codeVal: string) => {
    setClientCodeInput(codeVal);
    const found = clients.find((c) => c.code === codeVal);
    if (found) {
      setPriceTier(found.clientType === 'distribuidor' ? 'distribuidor' : 'publico');
    }
  };

  const handleAddCatalogProduct = () => {
    const prod = catalogProducts.find((p) => p.id === selectedProdId);
    if (!prod) return;
    const qty = Number(draftQty.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      onError('Ingresá una cantidad mayor a cero.');
      return;
    }
    const unitPrice = priceTier === 'distribuidor' ? prod.distributorPrice : prod.publicPrice;
    const subtotal = Math.round(qty * unitPrice);
    setItems((prev) => [
      ...prev,
      {
        code: prod.code,
        name: prod.name,
        unitLabel: prod.unitLabel,
        quantity: qty,
        unitPrice,
        subtotal,
      },
    ]);
    setDraftQty('1');
  };

  const handleAddManualItem = () => {
    const name = manualName.trim();
    const qty = Number(draftQty.replace(',', '.'));
    const price = Number(manualPrice.replace(',', '.'));
    if (!name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      onError('Completá descripción, cantidad y precio válidos para el ítem manual.');
      return;
    }
    const unitPrice = Math.round(price);
    setItems((prev) => [
      ...prev,
      {
        code: 'VAR',
        name,
        unitLabel: manualUnit.trim() || 'unidad',
        quantity: qty,
        unitPrice,
        subtotal: Math.round(qty * unitPrice),
      },
    ]);
    setManualName('');
    setManualPrice('');
    setDraftQty('1');
  };

  const updateItemField = (idx: number, field: 'quantity' | 'unitPrice', rawVal: string) => {
    const parsed = Number(rawVal.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextQty = field === 'quantity' ? parsed : item.quantity;
        const nextPrice = field === 'unitPrice' ? Math.round(parsed) : item.unitPrice;
        return {
          ...item,
          quantity: nextQty,
          unitPrice: nextPrice,
          subtotal: Math.round(nextQty * nextPrice),
        };
      })
    );
  };

  const stockDeductionPlan = useMemo(() => {
    if (!hasFirestoreProducts || items.length === 0) return [];
    const byProdId = new Map<string, { product: Product; qty: number }>();
    for (const item of items) {
      if (!item.code || item.code === 'VAR') continue;
      const match = catalogProducts.find(
        (p) => p.code.toLowerCase() === item.code.toLowerCase()
      );
      if (!match || typeof match.stock !== 'number') continue;
      const existing = byProdId.get(match.id);
      if (existing) {
        existing.qty += item.quantity;
      } else {
        byProdId.set(match.id, { product: match, qty: item.quantity });
      }
    }
    return Array.from(byProdId.values()).map(({ product, qty }) => ({
      product,
      qty,
      nextStock: Math.max(0, Math.round(product.stock! - qty)),
    }));
  }, [hasFirestoreProducts, items, catalogProducts]);

  const draftTotal = items.reduce((acc, item) => acc + item.subtotal, 0);
  const { baseSinIva, ivaAmount } = getIvaBreakdown(draftTotal, ivaPercent);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!matchedClient) {
      onError('Ingresá un código de cliente válido previamente agendado.');
      return;
    }
    if (items.length === 0) {
      onError('Agregá al menos un producto a la compra antes de registrar.');
      return;
    }

    setSaving(true);
    try {
      const created = await createPurchaseInFirestore({
        client: matchedClient,
        priceTier,
        purchaseDate,
        items,
        ivaPercent,
        paymentMethod,
        invoiceNumber: invoiceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      let deductedCount = 0;
      if (deductStock && stockDeductionPlan.length > 0) {
        await Promise.all(
          stockDeductionPlan.map((entry) =>
            updateProductStockInFirestore(entry.product.id, entry.nextStock)
          )
        );
        deductedCount = stockDeductionPlan.length;
        onStockChanged?.();
      }

      setItems([]);
      setInvoiceNumber('');
      setNotes('');
      await onPurchasesChanged();
      onNotice(
        deductedCount > 0
          ? `Compra registrada para ${created.clientCode} — ${created.clientName} (${formatGs(created.total)}). Stock actualizado en ${deductedCount} ${deductedCount === 1 ? 'producto' : 'productos'}.`
          : `Compra registrada para ${created.clientCode} — ${created.clientName} (${formatGs(created.total)}).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo registrar la compra.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deletePurchaseFromFirestore(confirmDelete.id);
      await onPurchasesChanged();
      onNotice('Registro de compra eliminado.');
      setConfirmDelete(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo eliminar la compra.');
    } finally {
      setBusyId(null);
    }
  };

  const totalSalesSum = purchases.reduce((acc, p) => acc + p.total, 0);
  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return purchases;
    return purchases.filter((p) =>
      [p.clientCode, p.clientName, p.invoiceNumber || '', p.itemsSummary, p.paymentMethod]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [purchases, search]);

  return (
    <div className="mt-6 space-y-6">
      {/* Compact KPI summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-marble-line bg-white p-4">
          <p className="text-xs text-stone-muted">Compras registradas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-obsidian">
            {purchases.length}
          </p>
        </div>
        <div className="rounded-lg border border-marble-line bg-white p-4">
          <p className="text-xs text-stone-muted">Volumen acumulado</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-bronze-dark">
            {formatGs(totalSalesSum)}
          </p>
        </div>
        <div className="rounded-lg border border-marble-line bg-white p-4">
          <p className="text-xs text-stone-muted">Clientes agendados</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-obsidian">
            {clients.length}
          </p>
        </div>
      </div>

      {/* Register Purchase Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-marble-line bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-marble-line pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-obsidian">Registrar compra por código</h2>
            <p className="text-xs text-stone-muted">
              Escribí el código de un cliente agendado (ej. CLI-001) y cargá los productos vendidos.
            </p>
          </div>
          <span className="text-xs font-medium text-stone-muted">
            IVA vigente: <strong className="text-obsidian tabular-nums">{formatIvaRate(ivaPercent)}</strong>
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="text-xs font-semibold text-obsidian">
              Código de cliente *
            </label>
            <input
              type="text"
              value={clientCodeInput}
              onChange={(e) => setClientCodeInput(e.target.value.toUpperCase())}
              placeholder="Ej. CLI-001"
              className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 font-mono text-sm uppercase text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="text-xs font-medium text-stone-ink">
              O seleccionar de agenda
            </label>
            <select
              value={matchedClient?.code || ''}
              onChange={(e) => handleSelectClientFromDropdown(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-marble-line bg-alabaster px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
            >
              <option value="">Elegir cliente...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-obsidian">Lista aplicada</label>
            <select
              value={priceTier}
              onChange={(e) => setPriceTier(e.target.value as PriceTier)}
              className="mt-1 h-10 w-full rounded-md border border-marble-line bg-white px-2.5 text-sm text-obsidian focus:border-bronze focus:outline-none"
            >
              <option value="publico">Público</option>
              <option value="distribuidor">Distribuidor</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-obsidian">Fecha</label>
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-marble-line px-2.5 text-sm text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>
        </div>

        {/* Matched Client Banner */}
        <div className="mt-3">
          {matchedClient ? (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-bronze/40 bg-bronze-soft px-3.5 py-2 text-xs text-obsidian">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-bronze-dark" />
              <span className="font-semibold">{matchedClient.name}</span>
              <span className="text-stone-ink">
                · {CLIENT_TYPE_LABELS[matchedClient.clientType]}
                {matchedClient.rucOrCi ? ` · RUC/CI: ${matchedClient.rucOrCi}` : ''}
                {matchedClient.city ? ` · ${matchedClient.city}` : ''}
              </span>
            </div>
          ) : clientCodeInput.trim() ? (
            <p className="text-xs font-medium text-red-700">
              No se encontró ningún cliente con el código “{clientCodeInput.trim()}”. Verificá en la pestaña Agenda de clientes.
            </p>
          ) : null}
        </div>

        {/* Add Items Controls */}
        <div className="mt-5 rounded-lg border border-marble-line bg-alabaster p-4">
          <p className="text-xs font-semibold text-obsidian">Agregar productos del catálogo</p>
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedProdId}
              onChange={(e) => setSelectedProdId(e.target.value)}
              className="h-10 flex-1 rounded-md border border-marble-line bg-white px-3 text-xs text-obsidian focus:border-bronze focus:outline-none"
            >
              {catalogProducts.map((p) => {
                const unitPrice = priceTier === 'distribuidor' ? p.distributorPrice : p.publicPrice;
                const stockHint =
                  typeof p.stock === 'number' ? ` · Stock: ${p.stock}` : '';
                return (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name} ({formatGs(unitPrice)} / {p.unitLabel}{stockHint})
                  </option>
                );
              })}
            </select>
            <input
              type="text"
              inputMode="decimal"
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
              placeholder="Cant."
              aria-label="Cantidad"
              className="h-10 w-24 rounded-md border border-marble-line bg-white px-3 text-center text-xs font-semibold tabular-nums text-obsidian focus:border-bronze focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCatalogProduct}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-obsidian px-4 text-xs font-semibold text-white hover:bg-bronze whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Sumar</span>
            </button>
          </div>

          <div className="mt-3 border-t border-marble-line/70 pt-3">
            <p className="text-[11px] font-medium text-stone-muted">
              O agregar un ítem manual (ej. flete, instalación, producto fuera de lista)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Descripción"
                className="h-9 rounded-md border border-marble-line bg-white px-2.5 text-xs text-obsidian sm:col-span-5"
              />
              <input
                type="text"
                value={manualUnit}
                onChange={(e) => setManualUnit(e.target.value)}
                placeholder="Unidad"
                className="h-9 rounded-md border border-marble-line bg-white px-2.5 text-xs text-obsidian sm:col-span-2"
              />
              <input
                type="text"
                inputMode="numeric"
                value={manualPrice}
                onChange={(e) => setManualPrice(e.target.value)}
                placeholder="Precio unit. Gs."
                className="h-9 rounded-md border border-marble-line bg-white px-2.5 text-xs tabular-nums text-obsidian sm:col-span-3"
              />
              <button
                type="button"
                onClick={handleAddManualItem}
                className="inline-flex h-9 items-center justify-center rounded-md border border-marble-line bg-white px-3 text-xs font-semibold text-obsidian hover:border-bronze sm:col-span-2"
              >
                + Manual
              </button>
            </div>
          </div>
        </div>

        {/* Selected Items Table */}
        {items.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-lg border border-marble-line">
            <table className="w-full min-w-[580px] text-left text-xs">
              <thead>
                <tr className="border-b border-marble-line bg-alabaster font-semibold text-stone-ink">
                  <th className="px-3 py-2.5">Ítem</th>
                  <th className="px-3 py-2.5 text-right w-24">Cant.</th>
                  <th className="px-3 py-2.5 text-right w-32">Precio unit.</th>
                  <th className="px-3 py-2.5 text-right w-32">Subtotal</th>
                  <th className="px-3 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-marble-line/60">
                {items.map((item, idx) => (
                  <tr key={`${item.code}-${idx}`}>
                    <td className="px-3 py-2">
                      <p className="font-semibold text-obsidian">{item.name}</p>
                      <p className="text-[11px] text-stone-muted">
                        {item.code} · {item.unitLabel}
                      </p>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) => updateItemField(idx, 'quantity', e.target.value)}
                        className="h-8 w-20 rounded border border-marble-line px-2 text-right tabular-nums text-obsidian"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={item.unitPrice}
                        onChange={(e) => updateItemField(idx, 'unitPrice', e.target.value)}
                        className="h-8 w-28 rounded border border-marble-line px-2 text-right tabular-nums text-obsidian"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-obsidian">
                      {formatGs(item.subtotal)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Quitar ítem"
                        className="text-stone-muted hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Payment, Invoice & Submit */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className="text-xs font-medium text-stone-ink">Medio de pago</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-1 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="text-xs font-medium text-stone-ink">N° Factura / Recibo</label>
            <input
              maxLength={60}
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Ej. 001-001-0001234"
              className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="text-xs font-medium text-stone-ink">Observaciones</label>
            <input
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Entrega, descuento especial, retiro..."
              className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>
        </div>

        {stockDeductionPlan.length > 0 && (
          <div className="mt-4 rounded-md border border-marble-line bg-alabaster px-3.5 py-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-obsidian">
              <input
                type="checkbox"
                checked={deductStock}
                onChange={(e) => setDeductStock(e.target.checked)}
                className="h-4 w-4 accent-obsidian"
              />
              <span>
                Descontar stock automáticamente de los productos con stock cargado ({stockDeductionPlan.length})
              </span>
            </label>
          </div>
        )}

        <div className="mt-5 flex flex-col justify-between gap-4 border-t border-marble-line pt-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs text-stone-muted">
              Total de la compra{' '}
              {ivaPercent > 0 ? `(IVA ${formatIvaRate(ivaPercent)} incl.)` : '(sin IVA)'}
            </p>
            <p className="text-2xl font-semibold tabular-nums text-obsidian">
              {formatGs(draftTotal)}
            </p>
            {ivaPercent > 0 && draftTotal > 0 && (
              <p className="text-[11px] tabular-nums text-stone-muted">
                Base gravada: {formatGs(baseSinIva)} · IVA {formatIvaRate(ivaPercent)}: {formatGs(ivaAmount)}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !matchedClient || items.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-obsidian px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Registrar compra</span>
          </button>
        </div>
      </form>

      {/* Purchase History Table */}
      <div className="overflow-hidden rounded-xl border border-marble-line bg-white">
        <div className="flex flex-col gap-3 border-b border-marble-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-obsidian">Historial privado de compras</h3>
            <p className="text-xs text-stone-muted">
              Todas las operaciones vinculadas a clientes agendados.
            </p>
          </div>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, cliente o factura..."
              className="h-9 w-full rounded-md border border-marble-line bg-alabaster pl-9 pr-3 text-xs text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-bronze" />
          </div>
        ) : purchases.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ReceiptText className="mx-auto h-9 w-9 text-stone-muted" />
            <p className="mt-2 text-sm font-semibold text-obsidian">
              Aún no hay compras registradas
            </p>
            <p className="mt-1 text-xs text-stone-muted">
              Usá el formulario de arriba para cargar la primera compra con un código de cliente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-marble-line bg-alabaster text-xs font-semibold text-stone-ink">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Detalle</th>
                  <th className="px-4 py-3">Pago / Factura</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right w-16" />
                </tr>
              </thead>
              <tbody className="divide-y divide-marble-line/70">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-stone-muted">
                      Sin resultados para ese filtro.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((p) => (
                    <tr key={p.id} className="hover:bg-alabaster/60">
                      <td className="px-4 py-3 text-xs tabular-nums text-stone-ink whitespace-nowrap">
                        {p.purchaseDate}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-obsidian">{p.clientName}</p>
                        <p className="font-mono text-[11px] text-bronze-dark">
                          {p.clientCode} · {p.priceTier === 'distribuidor' ? 'Distrib.' : 'Público'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-ink max-w-xs">
                        <p className="line-clamp-2">{p.itemsSummary}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-ink whitespace-nowrap">
                        <p>{PAYMENT_METHOD_LABELS[p.paymentMethod]}</p>
                        {p.invoiceNumber && (
                          <p className="text-[11px] text-stone-muted">#{p.invoiceNumber}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-obsidian whitespace-nowrap">
                        {formatGs(p.total)}
                        <p className="text-[11px] font-normal text-stone-muted">
                          IVA {formatIvaRate(p.ivaPercent)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(p)}
                          aria-label="Eliminar compra"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-marble-line bg-white text-stone-muted hover:border-red-300 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
            <h3 className="text-base font-semibold text-obsidian">Eliminar compra</h3>
            <p className="mt-2 text-sm text-stone-ink">
              ¿Querés eliminar el registro de compra de{' '}
              <span className="font-semibold text-obsidian">{confirmDelete.clientCode}</span> por{' '}
              <span className="font-semibold tabular-nums text-obsidian">
                {formatGs(confirmDelete.total)}
              </span>
              ?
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
                {busyId === confirmDelete.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
