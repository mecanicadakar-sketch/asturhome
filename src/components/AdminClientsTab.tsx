import { FormEvent, useMemo, useState } from 'react';
import {
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CLIENT_TYPE_LABELS,
  ClientRecord,
  ClientType,
  PARAGUAY_DEPARTMENTS,
  PurchaseRecord,
  deleteClientFromFirestore,
  normalizeClientId,
  saveClientToFirestore,
  suggestNextClientCode,
} from '../firebase/crmService';
import { formatGs } from '../utils/format';

interface AdminClientsTabProps {
  clients: ClientRecord[];
  purchases: PurchaseRecord[];
  loading: boolean;
  onClientsChanged: () => Promise<void>;
  onRegisterPurchaseForClient: (client: ClientRecord) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminClientsTab({
  clients,
  purchases,
  loading,
  onClientsChanged,
  onRegisterPurchaseForClient,
  onNotice,
  onError,
}: AdminClientsTabProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | ClientType>('todos');
  const [editing, setEditing] = useState<ClientRecord | null | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState<ClientRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const statsByClient = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    purchases.forEach((p) => {
      const prev = map.get(p.clientId) || { count: 0, total: 0 };
      map.set(p.clientId, { count: prev.count + 1, total: prev.total + p.total });
    });
    return map;
  }, [purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== 'todos' && c.clientType !== typeFilter) return false;
      if (!q) return true;
      return [
        c.code,
        c.name,
        c.rucOrCi || '',
        c.phone || '',
        c.city || '',
        c.department || '',
        c.email || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [clients, search, typeFilter]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deleteClientFromFirestore(confirmDelete.id);
      await onClientsChanged();
      onNotice(`Cliente ${confirmDelete.code} eliminado de la agenda.`);
      setConfirmDelete(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo eliminar el cliente.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-obsidian">Agenda privada de clientes</h2>
          <p className="text-xs text-stone-muted">
            Solo visible para administradores. Cada cliente tiene un código único para vincular sus compras.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing(null)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-obsidian px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo cliente</span>
        </button>
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-col gap-3 rounded-lg border border-marble-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar código, nombre, RUC/CI o teléfono..."
            className="h-10 w-full rounded-md border border-marble-line bg-alabaster pl-9 pr-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'todos' | ClientType)}
            aria-label="Filtrar por tipo de cliente"
            className="h-10 rounded-md border border-marble-line bg-alabaster px-3 text-xs font-medium text-obsidian focus:border-bronze focus:outline-none"
          >
            <option value="todos">Todos los tipos</option>
            {(Object.keys(CLIENT_TYPE_LABELS) as ClientType[]).map((t) => (
              <option key={t} value={t}>
                {CLIENT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <span className="text-xs tabular-nums text-stone-muted whitespace-nowrap">
            {filtered.length} de {clients.length}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-marble-line bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 className="h-6 w-6 animate-spin text-bronze" />
          </div>
        ) : clients.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users className="mx-auto h-9 w-9 text-stone-muted" />
            <h3 className="mt-3 text-base font-semibold text-obsidian">
              Todavía no tenés clientes agendados
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-stone-ink">
              Creá el primer cliente con un código (ej. CLI-001) para llevar su historial privado de compras.
            </p>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="mt-5 inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-obsidian px-5 py-2 text-xs font-semibold text-white hover:bg-bronze"
            >
              <Plus className="h-4 w-4" />
              <span>Agendar primer cliente</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-marble-line bg-alabaster text-xs font-semibold text-stone-ink">
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Cliente / RUC</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3 text-right">Compras</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marble-line/70">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-stone-muted">
                      No se encontraron clientes con ese criterio.
                    </td>
                  </tr>
                ) : (
                  filtered.map((client) => {
                    const stats = statsByClient.get(client.id) || { count: 0, total: 0 };
                    const phoneDigits = (client.phone || '').replace(/\D/g, '');
                    return (
                      <tr key={client.id} className="hover:bg-alabaster/60">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-bronze-dark whitespace-nowrap">
                          {client.code}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-semibold text-obsidian">{client.name}</p>
                          <p className="text-xs text-stone-muted">
                            {client.rucOrCi ? `RUC/CI: ${client.rucOrCi}` : 'Sin RUC/CI'}
                            {client.city ? ` · ${client.city}` : ''}
                            {client.department ? `, ${client.department}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-ink whitespace-nowrap">
                          {CLIENT_TYPE_LABELS[client.clientType]}
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-ink">
                          {client.phone ? (
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums">{client.phone}</span>
                              {phoneDigits.length >= 8 && (
                                <a
                                  href={`https://wa.me/${phoneDigits}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`WhatsApp de ${client.name}`}
                                  className="text-[#1E6B45] hover:opacity-75"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-stone-muted">—</span>
                          )}
                          {client.email && (
                            <p className="text-[11px] text-stone-muted">{client.email}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-xs tabular-nums whitespace-nowrap">
                          <p className="font-semibold text-obsidian">{formatGs(stats.total)}</p>
                          <p className="text-[11px] text-stone-muted">
                            {stats.count} {stats.count === 1 ? 'compra' : 'compras'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onRegisterPurchaseForClient(client)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-bronze/40 bg-bronze-soft px-2.5 py-1 text-xs font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Compra</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(client)}
                              aria-label={`Editar ${client.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-marble-line bg-white text-obsidian hover:border-bronze hover:text-bronze"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(client)}
                              aria-label={`Eliminar ${client.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-marble-line bg-white text-stone-muted hover:border-red-300 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing !== undefined && (
        <ClientFormModal
          client={editing}
          existingClients={clients}
          onClose={() => setEditing(undefined)}
          onSaved={async (savedClient) => {
            setEditing(undefined);
            await onClientsChanged();
            onNotice(`Cliente ${savedClient.code} — ${savedClient.name} guardado.`);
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
            <h3 className="text-base font-semibold text-obsidian">Eliminar cliente</h3>
            <p className="mt-2 text-sm text-stone-ink">
              ¿Querés eliminar a{' '}
              <span className="font-semibold text-obsidian">
                {confirmDelete.name} ({confirmDelete.code})
              </span>{' '}
              de la agenda? Las compras históricas previas se conservan.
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

interface ClientFormModalProps {
  client: ClientRecord | null;
  existingClients: ClientRecord[];
  onClose: () => void;
  onSaved: (client: ClientRecord) => Promise<void>;
}

function ClientFormModal({
  client,
  existingClients,
  onClose,
  onSaved,
}: ClientFormModalProps) {
  const isNew = !client;
  const [code, setCode] = useState(client?.code || suggestNextClientCode(existingClients));
  const [name, setName] = useState(client?.name || '');
  const [clientType, setClientType] = useState<ClientType>(client?.clientType || 'particular');
  const [rucOrCi, setRucOrCi] = useState(client?.rucOrCi || '');
  const [phone, setPhone] = useState(client?.phone || '');
  const [email, setEmail] = useState(client?.email || '');
  const [city, setCity] = useState(client?.city || '');
  const [department, setDepartment] = useState(client?.department || '');
  const [address, setAddress] = useState(client?.address || '');
  const [notes, setNotes] = useState(client?.notes || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || !name.trim()) {
      setErrorMsg('Completá el código y el nombre del cliente.');
      return;
    }

    if (isNew) {
      const candidateId = normalizeClientId(cleanCode);
      if (existingClients.some((c) => c.id === candidateId)) {
        setErrorMsg(`Ya existe un cliente agendado con el código ${cleanCode}.`);
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await saveClientToFirestore(
        {
          code: cleanCode,
          name: name.trim(),
          clientType,
          rucOrCi: rucOrCi.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          city: city.trim() || undefined,
          department: department.trim() || undefined,
          address: address.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        isNew ? 'create' : 'update',
        client
      );
      await onSaved(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar el cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-marble-line px-6 py-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-obsidian">
              {isNew ? 'Nuevo cliente' : `Editar cliente: ${client.code}`}
            </h3>
            <p className="text-xs text-stone-muted">
              Ficha privada — no visible en la página pública.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de cliente"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-marble-line text-obsidian hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-obsidian">Código de cliente *</label>
              <input
                required
                maxLength={40}
                value={code}
                disabled={!isNew}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CLI-001"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 font-mono text-sm uppercase text-obsidian focus:border-bronze focus:outline-none disabled:bg-alabaster disabled:text-stone-muted"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">Tipo de cliente *</label>
              <select
                value={clientType}
                onChange={(e) => setClientType(e.target.value as ClientType)}
                className="mt-1 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              >
                {(Object.keys(CLIENT_TYPE_LABELS) as ClientType[]).map((t) => (
                  <option key={t} value={t}>
                    {CLIENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-obsidian">Nombre o razón social *</label>
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Constructora Sur / María Gómez"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">RUC o CI (opcional)</label>
              <input
                maxLength={40}
                value={rucOrCi}
                onChange={(e) => setRucOrCi(e.target.value)}
                placeholder="Ej. 80012345-6"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">Teléfono / WhatsApp</label>
              <input
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. +595 981 000000"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-ink">Correo electrónico</label>
              <input
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@correo.com"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">Ciudad / Barrio</label>
              <input
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej. Asunción, Encarnación..."
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">Departamento</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              >
                <option value="">Seleccionar departamento...</option>
                {PARAGUAY_DEPARTMENTS.map((dep) => (
                  <option key={dep} value={dep}>
                    {dep}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-ink">Dirección</label>
              <input
                maxLength={180}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle, número o referencia de entrega"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-ink">Notas internas</label>
              <textarea
                rows={2}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferencias, condiciones de pago, vendedor..."
                className="mt-1 w-full rounded-md border border-marble-line px-3 py-2 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-marble-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-md border border-marble-line bg-white px-4 py-2 text-xs font-semibold text-obsidian hover:bg-alabaster"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-obsidian px-5 py-2 text-xs font-semibold text-white hover:bg-bronze disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isNew ? 'Guardar cliente' : 'Guardar cambios'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
