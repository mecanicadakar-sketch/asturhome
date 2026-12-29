import { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageCircle,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ClientRecord,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  createPurchaseInFirestore,
  normalizeClientId,
  saveClientToFirestore,
  suggestNextClientCode,
  todayIsoDate,
} from '../firebase/crmService';
import {
  ORDER_STATUS_LABELS,
  OrderRecord,
  OrderStatus,
  deleteOrderFromFirestore,
  updateOrderStatusInFirestore,
} from '../firebase/orderService';
import {
  DELIVERY_TYPE_LABELS,
  buildWhatsAppToClientLink,
  formatGs,
} from '../utils/format';

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  clients: ClientRecord[];
  loading: boolean;
  onCrmChanged: () => void | Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const STATUS_FILTERS: Array<{ id: 'todos' | OrderStatus; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'nuevo', label: 'Nuevos' },
  { id: 'contactado', label: 'Contactados' },
  { id: 'confirmado', label: 'Confirmados' },
  { id: 'cancelado', label: 'Cancelados' },
];

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  nuevo: 'border-bronze bg-bronze-soft text-obsidian font-semibold',
  contactado: 'border-obsidian/25 bg-alabaster text-obsidian',
  confirmado: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  cancelado: 'border-marble-line bg-alabaster text-stone-muted line-through',
};

function formatOrderDate(order: OrderRecord): string {
  if (!order.createdAt) return 'Recién recibido';
  try {
    return order.createdAt.toDate().toLocaleString('es-PY', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recién recibido';
  }
}

export function AdminOrdersTab({
  orders,
  clients,
  loading,
  onCrmChanged,
  onNotice,
  onError,
}: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'todos' | OrderStatus>('todos');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<OrderRecord | null>(null);
  const [convertingOrder, setConvertingOrder] = useState<OrderRecord | null>(null);

  const newCount = useMemo(
    () => orders.filter((o) => o.status === 'nuevo').length,
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'todos' && o.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        o.orderNumber,
        o.customerName || '',
        o.clientCode || '',
        o.phone || '',
        o.city || '',
        o.itemsSummary,
        o.notes || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, statusFilter, search]);

  const handleStatusChange = async (order: OrderRecord, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    setBusyId(order.id);
    try {
      await updateOrderStatusInFirestore(order.id, nextStatus);
      onNotice(
        `Pedido ${order.orderNumber} marcado como "${ORDER_STATUS_LABELS[nextStatus]}".`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deleteOrderFromFirestore(confirmDelete.id);
      onNotice(`Pedido ${confirmDelete.orderNumber} eliminado.`);
      setConfirmDelete(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo eliminar el pedido.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-marble-line bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pedido, cliente, código o producto..."
              className="h-10 w-full rounded-md border border-marble-line bg-alabaster pl-9 pr-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-muted">
            {newCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-bronze bg-bronze-soft px-2.5 py-1 font-semibold text-obsidian tabular-nums">
                <BellRing className="h-3.5 w-3.5 text-bronze-dark" />
                <span>
                  {newCount} {newCount === 1 ? 'nuevo' : 'nuevos'}
                </span>
              </span>
            )}
            <span className="tabular-nums whitespace-nowrap">
              {filtered.length} de {orders.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            const count =
              f.id === 'todos'
                ? orders.length
                : orders.filter((o) => o.status === f.id).length;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-obsidian bg-obsidian text-white'
                    : 'border-marble-line bg-alabaster text-stone-ink hover:border-obsidian/30 hover:text-obsidian'
                }`}
              >
                {f.label}{' '}
                <span className={`tabular-nums ${active ? 'text-white/75' : 'text-stone-muted'}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-marble-line bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-bronze" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-marble-line bg-white px-6 py-14 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-stone-muted" />
          <h2 className="mt-3 text-base font-semibold text-obsidian">
            {orders.length === 0
              ? 'Todavía no hay pedidos registrados'
              : 'No hay pedidos que coincidan con el filtro'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-ink">
            Cada vez que un cliente envíe un presupuesto por WhatsApp desde la tienda, quedará guardado aquí automáticamente con alerta en vivo.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const isBusy = busyId === order.id;
            const waMsg = `Hola${order.customerName ? ` ${order.customerName}` : ''}, te escribimos de AsturHome sobre tu pedido ${order.orderNumber} por ${formatGs(order.total)}.`;
            return (
              <article
                key={order.id}
                className={`rounded-xl border bg-white p-5 transition-colors ${
                  order.status === 'nuevo'
                    ? 'border-bronze/60 shadow-xs'
                    : 'border-marble-line'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 border-b border-marble-line pb-4 sm:flex-row sm:items-start">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-obsidian">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] ${STATUS_BADGE_CLASSES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <span className="rounded border border-marble-line bg-alabaster px-2 py-0.5 text-[11px] font-medium text-stone-ink">
                        {order.priceTier === 'distribuidor'
                          ? 'Lista Distribuidor'
                          : 'Lista Público'}
                      </span>
                      <span className="rounded border border-marble-line bg-white px-2 py-0.5 text-[11px] text-stone-muted">
                        {DELIVERY_TYPE_LABELS[order.deliveryType]}
                      </span>
                    </div>

                    <p className="text-xs text-stone-muted tabular-nums">
                      Recibido: {formatOrderDate(order)}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-obsidian">
                      <span className="font-semibold">
                        {order.customerName || 'Cliente sin nombre'}
                      </span>
                      {order.clientCode && (
                        <span className="font-mono text-[11px] font-semibold text-bronze-dark">
                          [{order.clientCode}]
                        </span>
                      )}
                      {order.phone && (
                        <span className="text-stone-ink">Tel.: {order.phone}</span>
                      )}
                      {order.city && (
                        <span className="text-stone-ink">{order.city}</span>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-xs text-stone-muted">Total estimado</p>
                    <p className="text-xl font-semibold tabular-nums text-obsidian">
                      {formatGs(order.total)}
                    </p>
                    {order.linkedPurchaseId && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Registrado en compras</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-xs">
                    <thead>
                      <tr className="text-[11px] text-stone-muted">
                        <th className="pb-1.5 font-medium">Código</th>
                        <th className="pb-1.5 font-medium">Producto</th>
                        <th className="pb-1.5 text-right font-medium">Cant.</th>
                        <th className="pb-1.5 text-right font-medium">Unit.</th>
                        <th className="pb-1.5 text-right font-medium">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-marble-line/60">
                      {order.items.map((item, idx) => (
                        <tr key={`${order.id}-${idx}`}>
                          <td className="py-1.5 font-mono text-stone-muted">
                            {item.code}
                          </td>
                          <td className="py-1.5 font-medium text-obsidian">
                            {item.name}
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-stone-ink">
                            {item.quantity} {item.unitLabel}
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-stone-ink">
                            {formatGs(item.unitPrice)}
                          </td>
                          <td className="py-1.5 text-right font-semibold tabular-nums text-obsidian">
                            {formatGs(item.subtotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {order.notes && (
                  <p className="mt-3 rounded-md bg-alabaster px-3 py-2 text-xs text-stone-ink">
                    <span className="font-semibold text-obsidian">Nota:</span>{' '}
                    {order.notes}
                  </p>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-marble-line pt-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['nuevo', 'contactado', 'confirmado', 'cancelado'] as OrderStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(order, st)}
                          className={`min-h-[32px] rounded-md border px-2.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                            order.status === st
                              ? 'border-obsidian bg-obsidian text-white'
                              : 'border-marble-line bg-white text-stone-ink hover:border-obsidian/40 hover:text-obsidian'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[st]}
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.phone && (
                      <a
                        href={buildWhatsAppToClientLink(order.phone, waMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[#1E6B45] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#175536]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Responder</span>
                      </a>
                    )}

                    {!order.linkedPurchaseId && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConvertingOrder(order)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-bronze bg-bronze-soft px-3 text-xs font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white disabled:opacity-50"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>Registrar como compra</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDelete(order)}
                      aria-label={`Eliminar pedido ${order.orderNumber}`}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-marble-line bg-white text-stone-muted hover:border-red-300 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Delete confirmation modal */}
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
            <h3 className="text-base font-semibold text-obsidian">
              Eliminar pedido
            </h3>
            <p className="mt-2 text-sm text-stone-ink">
              ¿Querés eliminar el pedido{' '}
              <span className="font-semibold text-obsidian">
                {confirmDelete.orderNumber}
              </span>
              ? Esta acción no se puede deshacer.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[38px] rounded-md border border-marble-line px-4 text-xs font-semibold text-obsidian hover:bg-alabaster"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={() => void handleDelete()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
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

      {/* Convert order to client purchase modal */}
      {convertingOrder && (
        <ConvertOrderToPurchaseModal
          order={convertingOrder}
          clients={clients}
          onClose={() => setConvertingOrder(null)}
          onConverted={async (msg) => {
            setConvertingOrder(null);
            await onCrmChanged();
            onNotice(msg);
          }}
        />
      )}
    </div>
  );
}

interface ConvertModalProps {
  order: OrderRecord;
  clients: ClientRecord[];
  onClose: () => void;
  onConverted: (msg: string) => void | Promise<void>;
}

function ConvertOrderToPurchaseModal({
  order,
  clients,
  onClose,
  onConverted,
}: ConvertModalProps) {
  const matchedClient = useMemo(() => {
    if (!order.clientCode) return undefined;
    const norm = normalizeClientId(order.clientCode);
    return clients.find(
      (c) =>
        c.id === norm ||
        c.code.toUpperCase() === order.clientCode?.toUpperCase()
    );
  }, [order.clientCode, clients]);

  const [mode, setMode] = useState<'existing' | 'new'>(
    matchedClient || clients.length > 0 ? 'existing' : 'new'
  );
  const [selectedClientId, setSelectedClientId] = useState(
    matchedClient?.id || clients[0]?.id || ''
  );
  const [newCode, setNewCode] = useState(
    order.clientCode?.toUpperCase() || suggestNextClientCode(clients)
  );
  const [newName, setNewName] = useState(order.customerName || '');
  const [newPhone, setNewPhone] = useState(order.phone || '');
  const [newCity, setNewCity] = useState(order.city || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    setSaving(true);
    try {
      let targetClient: ClientRecord | undefined;

      if (mode === 'existing') {
        targetClient = clients.find((c) => c.id === selectedClientId);
        if (!targetClient) {
          setError('Seleccioná un cliente de la lista o creá uno nuevo.');
          setSaving(false);
          return;
        }
      } else {
        if (!newCode.trim() || !newName.trim()) {
          setError('Completá el código y el nombre para crear el cliente.');
          setSaving(false);
          return;
        }
        targetClient = await saveClientToFirestore(
          {
            code: newCode.trim().toUpperCase(),
            name: newName.trim(),
            clientType:
              order.priceTier === 'distribuidor' ? 'distribuidor' : 'particular',
            phone: newPhone.trim() || undefined,
            city: newCity.trim() || undefined,
            rucOrCi: order.rucOrCi || undefined,
          },
          'create'
        );
      }

      const purchase = await createPurchaseInFirestore({
        client: targetClient,
        priceTier: order.priceTier,
        purchaseDate: todayIsoDate(),
        items: order.items,
        ivaPercent: order.ivaPercent,
        paymentMethod,
        invoiceNumber: invoiceNumber.trim() || undefined,
        notes: [
          `Origen: ${order.orderNumber}`,
          `Entrega: ${DELIVERY_TYPE_LABELS[order.deliveryType]}`,
          order.notes || '',
        ]
          .filter(Boolean)
          .join(' · '),
      });

      await updateOrderStatusInFirestore(order.id, 'confirmado', {
        linkedClientId: targetClient.id,
        linkedPurchaseId: purchase.id,
      });

      await onConverted(
        `Pedido ${order.orderNumber} registrado como compra de ${targetClient.code} — ${targetClient.name}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar la compra en la agenda.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-marble-line px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-obsidian">
              Registrar pedido como compra
            </h3>
            <p className="text-xs text-stone-muted">
              {order.orderNumber} · {formatGs(order.total)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-marble-line text-obsidian hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {clients.length > 0 && (
            <div className="flex rounded-lg border border-marble-line bg-alabaster p-1">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`min-h-[34px] flex-1 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'existing'
                    ? 'bg-obsidian text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                Cliente registrado
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'new'
                    ? 'bg-bronze text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Crear cliente</span>
              </button>
            </div>
          )}

          {mode === 'existing' ? (
            <div>
              <label className="block text-xs font-medium text-stone-muted">
                Asociar compra al cliente
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-marble-line bg-alabaster px-3 text-xs font-medium text-obsidian focus:border-bronze focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="block text-[11px] font-medium text-stone-muted">
                    Código *
                  </label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    className="mt-1 h-9 w-full rounded-md border border-marble-line px-2.5 font-mono text-xs uppercase text-obsidian focus:border-bronze focus:outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-stone-muted">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nombre del cliente"
                    className="mt-1 h-9 w-full rounded-md border border-marble-line px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Teléfono"
                  className="h-9 w-full rounded-md border border-marble-line px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
                />
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Ciudad"
                  className="h-9 w-full rounded-md border border-marble-line px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-stone-muted">
                Medio de pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 h-9 w-full rounded-md border border-marble-line bg-alabaster px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-muted">
                Factura (opcional)
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="001-001-..."
                className="mt-1 h-9 w-full rounded-md border border-marble-line px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-md border border-marble-line px-4 text-xs font-semibold text-obsidian hover:bg-alabaster"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-obsidian px-4 text-xs font-semibold text-white hover:bg-bronze disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Confirmar compra</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
