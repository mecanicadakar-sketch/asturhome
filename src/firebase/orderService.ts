import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { PriceTier } from '../data/catalog';
import {
  DeliveryType,
  QuoteItem,
  getItemUnitPrice,
} from '../utils/format';
import { OperationType, auth, db, handleFirestoreError } from './config';
import { PurchaseItem } from './crmService';

export const ORDERS_COLLECTION = 'orders';

export type OrderStatus = 'nuevo' | 'contactado' | 'confirmado' | 'cancelado';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  nuevo: 'Nuevo',
  contactado: 'Contactado',
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
};

export interface OrderRecord {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  priceTier: PriceTier;
  deliveryType: DeliveryType;
  clientCode?: string;
  customerName?: string;
  rucOrCi?: string;
  phone?: string;
  city?: string;
  notes?: string;
  itemsSummary: string;
  items: PurchaseItem[];
  subtotal: number;
  ivaPercent: number;
  total: number;
  linkedClientId?: string;
  linkedPurchaseId?: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function clampString(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function normalizeStatus(raw: unknown): OrderStatus {
  const s = String(raw || 'nuevo');
  if (s === 'contactado' || s === 'confirmado' || s === 'cancelado') return s;
  return 'nuevo';
}

function normalizeDelivery(raw: unknown): DeliveryType {
  const d = String(raw || 'retiro');
  if (d === 'retiro-sucursal' || d === 'domicilio' || d === 'envio') return d;
  return 'retiro';
}

function mapOrderDoc(data: Record<string, unknown>, docId: string): OrderRecord {
  const itemsRaw = Array.isArray(data.items) ? data.items : [];
  const items: PurchaseItem[] = itemsRaw
    .map((entry) => {
      const obj = (entry || {}) as Record<string, unknown>;
      return {
        code: String(obj.code || 'ITEM'),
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
    orderNumber: String(data.orderNumber || docId.slice(0, 12).toUpperCase()),
    status: normalizeStatus(data.status),
    priceTier: data.priceTier === 'distribuidor' ? 'distribuidor' : 'publico',
    deliveryType: normalizeDelivery(data.deliveryType),
    clientCode: typeof data.clientCode === 'string' ? data.clientCode : undefined,
    customerName: typeof data.customerName === 'string' ? data.customerName : undefined,
    rucOrCi: typeof data.rucOrCi === 'string' ? data.rucOrCi : undefined,
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    city: typeof data.city === 'string' ? data.city : undefined,
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    itemsSummary: String(data.itemsSummary || ''),
    items,
    subtotal: Number(data.subtotal || 0),
    ivaPercent: Number(data.ivaPercent ?? 10),
    total: Number(data.total || 0),
    linkedClientId:
      typeof data.linkedClientId === 'string' ? data.linkedClientId : undefined,
    linkedPurchaseId:
      typeof data.linkedPurchaseId === 'string' ? data.linkedPurchaseId : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
  };
}

export function generateOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `PED-${yy}${mm}${dd}-${rand}`;
}

export async function submitOrderRequest(input: {
  items: QuoteItem[];
  priceTier: PriceTier;
  ivaPercent: number;
  customer: {
    clientCode?: string;
    name: string;
    rucOrCi?: string;
    phone?: string;
    city: string;
    deliveryType: DeliveryType;
    notes: string;
  };
}): Promise<{ id: string; orderNumber: string }> {
  const cleanItems: PurchaseItem[] = input.items
    .slice(0, 30)
    .map((item) => {
      const qty = Math.max(0.01, Math.min(100000, Number(item.quantity) || 1));
      const price = Math.max(
        0,
        Math.min(100000000, Math.round(getItemUnitPrice(item, input.priceTier)))
      );
      const subtotal = Math.min(500000000, Math.round(qty * price));
      const label = item.variantLabel ? `${item.name} (${item.variantLabel})` : item.name;
      return {
        code: clampString(item.code || 'ITEM', 40),
        name: clampString(label, 120),
        unitLabel: clampString(item.unitLabel || 'unidad', 24),
        quantity: qty,
        unitPrice: price,
        subtotal,
      };
    })
    .filter((i) => i.name.length > 0 && i.quantity > 0);

  if (cleanItems.length === 0) {
    throw new Error('No hay productos para registrar en el pedido.');
  }

  const total = Math.min(
    500000000,
    cleanItems.reduce((acc, i) => acc + i.subtotal, 0)
  );
  const itemsSummary = clampString(
    cleanItems.map((i) => `${i.quantity} × ${i.name}`).join(', '),
    400
  );
  const ivaSafe = Math.max(0, Math.min(100, Number(input.ivaPercent) || 0));

  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const id = `ord-${stamp}-${rand}`.slice(0, 80);
  const orderNumber = generateOrderNumber();

  const payload: Record<string, unknown> = {
    id,
    orderNumber,
    status: 'nuevo',
    priceTier: input.priceTier,
    deliveryType: input.customer.deliveryType,
    itemsSummary,
    items: cleanItems,
    subtotal: total,
    ivaPercent: ivaSafe,
    total,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const clientCode = clampString(input.customer.clientCode?.toUpperCase(), 40);
  const customerName = clampString(input.customer.name, 120);
  const rucOrCi = clampString(input.customer.rucOrCi, 40);
  const phone = clampString(input.customer.phone, 40);
  const city = clampString(input.customer.city, 120);
  const notes = clampString(input.customer.notes, 500);

  if (clientCode) payload.clientCode = clientCode;
  if (customerName) payload.customerName = customerName;
  if (rucOrCi) payload.rucOrCi = rucOrCi;
  if (phone) payload.phone = phone;
  if (city) payload.city = city;
  if (notes) payload.notes = notes;

  const path = `${ORDERS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, ORDERS_COLLECTION, id), payload);
    return { id, orderNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeOrdersForAdmin(
  onOrders: (orders: OrderRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapOrderDoc(d.data(), d.id));
      onOrders(list);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error('No se pudieron escuchar los pedidos.'));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
      } catch {
        // Already forwarded via onError callback
      }
    }
  );
}

export function subscribeNewOrdersCountForAdmin(
  onCount: (count: number, latestOrderNumber?: string) => void
): () => void {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    where('status', '==', 'nuevo'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const sorted = snap.docs
        .map((d) => mapOrderDoc(d.data(), d.id))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onCount(sorted.length, sorted[0]?.orderNumber);
    },
    () => {
      // Quietly ignore if permissions are not yet ready during auth transitions
    }
  );
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  status: OrderStatus,
  extras?: { linkedClientId?: string; linkedPurchaseId?: string; notes?: string }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Debes iniciar sesión como administrador autorizado.');

  const payload: Record<string, unknown> = {
    status,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (extras?.linkedClientId) {
    payload.linkedClientId = clampString(extras.linkedClientId, 80);
  }
  if (extras?.linkedPurchaseId) {
    payload.linkedPurchaseId = clampString(extras.linkedPurchaseId, 80);
  }
  if (extras?.notes !== undefined) {
    payload.notes = clampString(extras.notes, 500);
  }

  const path = `${ORDERS_COLLECTION}/${orderId}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderFromFirestore(orderId: string): Promise<void> {
  const path = `${ORDERS_COLLECTION}/${orderId}`;
  try {
    await deleteDoc(doc(db, ORDERS_COLLECTION, orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
