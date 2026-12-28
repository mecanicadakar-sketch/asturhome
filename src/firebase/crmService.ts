import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { PriceTier } from '../data/catalog';
import { OperationType, auth, db, handleFirestoreError } from './config';

export const CLIENTS_COLLECTION = 'clients';
export const PURCHASES_COLLECTION = 'purchases';

export type ClientType = 'particular' | 'distribuidor' | 'arquitecto' | 'empresa';
export type PaymentMethod = 'efectivo' | 'transferencia' | 'tarjeta' | 'cheque' | 'credito';

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  particular: 'Particular',
  distribuidor: 'Distribuidor',
  arquitecto: 'Arquitecto / Obra',
  empresa: 'Empresa / Comercio',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  cheque: 'Cheque',
  credito: 'Crédito / Cuenta',
};

export const PARAGUAY_DEPARTMENTS = [
  'Asunción (Capital)',
  'Alto Paraguay',
  'Alto Paraná',
  'Amambay',
  'Boquerón',
  'Caaguazú',
  'Caazapá',
  'Canindeyú',
  'Central',
  'Concepción',
  'Cordillera',
  'Guairá',
  'Itapúa',
  'Misiones',
  'Ñeembucú',
  'Paraguarí',
  'Presidente Hayes',
  'San Pedro',
] as const;

export interface ClientRecord {
  id: string;
  code: string;
  name: string;
  clientType: ClientType;
  rucOrCi?: string;
  phone?: string;
  email?: string;
  city?: string;
  department?: string;
  address?: string;
  notes?: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PurchaseItem {
  code: string;
  name: string;
  unitLabel: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PurchaseRecord {
  id: string;
  clientId: string;
  clientCode: string;
  clientName: string;
  priceTier: PriceTier;
  purchaseDate: string; // YYYY-MM-DD
  itemsSummary: string;
  items: PurchaseItem[];
  subtotal: number;
  ivaPercent: number;
  total: number;
  paymentMethod: PaymentMethod;
  invoiceNumber?: string;
  notes?: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function normalizeClientId(code: string): string {
  const cleaned = code
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, 80);
}

export function suggestNextClientCode(clients: ClientRecord[]): string {
  let maxNum = 0;
  clients.forEach((c) => {
    const match = c.code.match(/(\d+)\s*$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  });
  return `CLI-${String(maxNum + 1).padStart(3, '0')}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function clampString(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function mapClientDoc(data: Record<string, unknown>, docId: string): ClientRecord {
  const rawType = String(data.clientType || 'particular');
  const validType: ClientType =
    rawType === 'distribuidor' || rawType === 'arquitecto' || rawType === 'empresa'
      ? rawType
      : 'particular';

  return {
    id: String(data.id || docId),
    code: String(data.code || ''),
    name: String(data.name || ''),
    clientType: validType,
    rucOrCi: typeof data.rucOrCi === 'string' ? data.rucOrCi : undefined,
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    email: typeof data.email === 'string' ? data.email : undefined,
    city: typeof data.city === 'string' ? data.city : undefined,
    department: typeof data.department === 'string' ? data.department : undefined,
    address: typeof data.address === 'string' ? data.address : undefined,
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
  };
}

function mapPurchaseDoc(data: Record<string, unknown>, docId: string): PurchaseRecord {
  const rawMethod = String(data.paymentMethod || 'efectivo');
  const validMethod: PaymentMethod =
    rawMethod === 'transferencia' ||
    rawMethod === 'tarjeta' ||
    rawMethod === 'cheque' ||
    rawMethod === 'credito'
      ? rawMethod
      : 'efectivo';

  const itemsRaw = Array.isArray(data.items) ? data.items : [];
  const items: PurchaseItem[] = itemsRaw
    .map((entry) => {
      const obj = (entry || {}) as Record<string, unknown>;
      return {
        code: String(obj.code || '-'),
        name: String(obj.name || ''),
        unitLabel: String(obj.unitLabel || 'unidad'),
        quantity: Number(obj.quantity || 0),
        unitPrice: Number(obj.unitPrice || 0),
        subtotal: Number(obj.subtotal || 0),
      };
    })
    .filter((i) => i.name.length > 0);

  return {
    id: String(data.id || docId),
    clientId: String(data.clientId || ''),
    clientCode: String(data.clientCode || ''),
    clientName: String(data.clientName || ''),
    priceTier: data.priceTier === 'distribuidor' ? 'distribuidor' : 'publico',
    purchaseDate: String(data.purchaseDate || todayIsoDate()),
    itemsSummary: String(data.itemsSummary || ''),
    items,
    subtotal: Number(data.subtotal || 0),
    ivaPercent: Number(data.ivaPercent ?? 10),
    total: Number(data.total || 0),
    paymentMethod: validMethod,
    invoiceNumber: typeof data.invoiceNumber === 'string' ? data.invoiceNumber : undefined,
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
  };
}

export async function fetchAllClientsForAdmin(): Promise<ClientRecord[]> {
  try {
    const q = query(collection(db, CLIENTS_COLLECTION), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapClientDoc(d.data(), d.id))
      .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CLIENTS_COLLECTION);
  }
}

export async function fetchClientByCodeForAdmin(rawCode: string): Promise<ClientRecord | null> {
  const cleaned = rawCode.trim();
  if (!cleaned) return null;
  const targetId = normalizeClientId(cleaned);
  const path = `${CLIENTS_COLLECTION}/${targetId || cleaned}`;
  try {
    if (targetId && ID_PATTERN.test(targetId)) {
      const snap = await getDoc(doc(db, CLIENTS_COLLECTION, targetId));
      if (snap.exists()) {
        return mapClientDoc(snap.data(), snap.id);
      }
    }
    const q = query(
      collection(db, CLIENTS_COLLECTION),
      where('code', '==', cleaned.toUpperCase()),
      limit(1)
    );
    const listSnap = await getDocs(q);
    if (!listSnap.empty) {
      const d = listSnap.docs[0];
      return mapClientDoc(d.data(), d.id);
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveClientToFirestore(
  input: Omit<ClientRecord, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
  mode: 'create' | 'update',
  existingClient?: ClientRecord | null
): Promise<ClientRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Debes iniciar sesión como administrador autorizado.');

  const code = clampString(input.code.toUpperCase(), 40);
  const name = clampString(input.name, 120);
  if (!code || !name) {
    throw new Error('Completá el código y el nombre del cliente.');
  }

  const targetId = mode === 'create' ? normalizeClientId(code) : existingClient?.id || '';
  if (!targetId || !ID_PATTERN.test(targetId)) {
    throw new Error('El código debe contener letras, números o guiones.');
  }

  const payload: Record<string, unknown> = {
    code,
    name,
    clientType: input.clientType,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  const rucOrCi = clampString(input.rucOrCi, 40);
  const phone = clampString(input.phone, 40);
  const email = clampString(input.email, 120);
  const city = clampString(input.city, 80);
  const department = clampString(input.department, 80);
  const address = clampString(input.address, 180);
  const notes = clampString(input.notes, 400);

  if (rucOrCi) payload.rucOrCi = rucOrCi;
  if (phone) payload.phone = phone;
  if (email) payload.email = email;
  if (city) payload.city = city;
  if (department) payload.department = department;
  if (address) payload.address = address;
  if (notes) payload.notes = notes;

  const path = `${CLIENTS_COLLECTION}/${targetId}`;
  try {
    const ref = doc(db, CLIENTS_COLLECTION, targetId);
    if (mode === 'create') {
      payload.id = targetId;
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }

    return {
      id: targetId,
      code,
      name,
      clientType: input.clientType,
      rucOrCi: rucOrCi || undefined,
      phone: phone || undefined,
      email: email || undefined,
      city: city || undefined,
      department: department || undefined,
      address: address || undefined,
      notes: notes || undefined,
      updatedBy: uid,
      createdAt: existingClient?.createdAt || null,
      updatedAt: null,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes('Missing or insufficient permissions') &&
      !error.message.includes('permission-denied')
    ) {
      throw error;
    }
    handleFirestoreError(error, mode === 'create' ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteClientFromFirestore(clientId: string): Promise<void> {
  const path = `${CLIENTS_COLLECTION}/${clientId}`;
  try {
    await deleteDoc(doc(db, CLIENTS_COLLECTION, clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllPurchasesForAdmin(): Promise<PurchaseRecord[]> {
  try {
    const q = query(collection(db, PURCHASES_COLLECTION), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPurchaseDoc(d.data(), d.id))
      .sort((a, b) => {
        const dateDiff = b.purchaseDate.localeCompare(a.purchaseDate);
        if (dateDiff !== 0) return dateDiff;
        const tA = a.createdAt?.toMillis() ?? 0;
        const tB = b.createdAt?.toMillis() ?? 0;
        return tB - tA;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PURCHASES_COLLECTION);
  }
}

export async function createPurchaseInFirestore(input: {
  client: ClientRecord;
  priceTier: PriceTier;
  purchaseDate: string;
  items: PurchaseItem[];
  ivaPercent: number;
  paymentMethod: PaymentMethod;
  invoiceNumber?: string;
  notes?: string;
}): Promise<PurchaseRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Debes iniciar sesión como administrador autorizado.');

  const cleanItems: PurchaseItem[] = input.items
    .map((item) => {
      const qty = Math.max(0.01, Math.min(100000, Number(item.quantity)));
      const price = Math.max(0, Math.min(100000000, Math.round(Number(item.unitPrice))));
      const sub = Math.min(500000000, Math.round(qty * price));
      return {
        code: clampString(item.code || 'ITEM', 40),
        name: clampString(item.name, 120),
        unitLabel: clampString(item.unitLabel || 'unidad', 24),
        quantity: qty,
        unitPrice: price,
        subtotal: sub,
      };
    })
    .filter((i) => i.name.length > 0 && Number.isFinite(i.quantity) && i.quantity > 0)
    .slice(0, 30);

  if (cleanItems.length === 0) {
    throw new Error('Agregá al menos un producto o ítem a la compra.');
  }

  const total = Math.min(
    500000000,
    cleanItems.reduce((acc, i) => acc + i.subtotal, 0)
  );
  const summaryRaw = cleanItems
    .map((i) => `${i.quantity} × ${i.name}`)
    .join(', ');
  const itemsSummary = clampString(summaryRaw, 400);
  const purchaseDate = clampString(input.purchaseDate || todayIsoDate(), 20);
  const ivaSafe = Math.max(0, Math.min(100, Number(input.ivaPercent) || 0));
  const invoiceNumber = clampString(input.invoiceNumber, 60);
  const notes = clampString(input.notes, 400);

  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const id = `cmp-${purchaseDate.replace(/[^0-9]/g, '')}-${stamp}-${rand}`.slice(0, 80);

  const payload: Record<string, unknown> = {
    id,
    clientId: input.client.id,
    clientCode: clampString(input.client.code, 40),
    clientName: clampString(input.client.name, 120),
    priceTier: input.priceTier,
    purchaseDate,
    itemsSummary,
    items: cleanItems,
    subtotal: total,
    ivaPercent: ivaSafe,
    total,
    paymentMethod: input.paymentMethod,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (invoiceNumber) payload.invoiceNumber = invoiceNumber;
  if (notes) payload.notes = notes;

  const path = `${PURCHASES_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, PURCHASES_COLLECTION, id), payload);
    return {
      id,
      clientId: input.client.id,
      clientCode: clampString(input.client.code, 40),
      clientName: clampString(input.client.name, 120),
      priceTier: input.priceTier,
      purchaseDate,
      itemsSummary,
      items: cleanItems,
      subtotal: total,
      ivaPercent: ivaSafe,
      total,
      paymentMethod: input.paymentMethod,
      invoiceNumber: invoiceNumber || undefined,
      notes: notes || undefined,
      updatedBy: uid,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes('Missing or insufficient permissions') &&
      !error.message.includes('permission-denied')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePurchaseFromFirestore(purchaseId: string): Promise<void> {
  const path = `${PURCHASES_COLLECTION}/${purchaseId}`;
  try {
    await deleteDoc(doc(db, PURCHASES_COLLECTION, purchaseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
