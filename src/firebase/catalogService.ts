import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CATEGORIES,
  PRODUCTS as DEFAULT_PRODUCTS,
  Product,
  ProductImage,
  ProductVariant,
  slugifyCategoryId,
} from '../data/catalog';
import { OperationType, auth, db, handleFirestoreError } from './config';

export { slugifyCategoryId };

export const PRODUCTS_COLLECTION = 'products';
export const CONFIG_COLLECTION = 'config';
export const STORE_CONFIG_DOC_ID = 'store';
export const DEFAULT_IVA_PERCENT = 10;

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const HEX_PATTERN = /^#[0-9a-fA-F]{3,8}$/;

export interface CatalogProduct extends Product {
  active: boolean;
  sortOrder?: number;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function slugifyProductId(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || `producto-${Date.now()}`).slice(0, 80);
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampNumber(val: unknown, fallback = 0): number {
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(num, 100000000);
}

export function getCategoryLabel(category: Product['category']): string {
  return CATEGORIES.find((c) => c.id === category)?.title || category;
}

function sanitizeImages(images: ProductImage[]): ProductImage[] {
  const valid = (images || [])
    .map((img) => ({
      src: clampString(img.src || '', 600),
      label: clampString(img.label || 'Imagen', 80),
    }))
    .filter((img) => img.src.length > 0 && img.label.length > 0)
    .slice(0, 8);
  return valid;
}

function sanitizeVariants(variants?: ProductVariant[]): ProductVariant[] | undefined {
  if (!variants || variants.length === 0) return undefined;
  const cleaned = variants
    .map((v, idx) => ({
      id: clampString(v.id || `var-${idx + 1}`, 40).replace(/[^a-zA-Z0-9_-]/g, '-'),
      label: clampString(v.label || '', 60),
      publicPrice: Math.round(clampNumber(v.publicPrice)),
      distributorPrice: Math.round(clampNumber(v.distributorPrice)),
      unitLabel: clampString(v.unitLabel || 'pieza', 24),
    }))
    .filter((v) => v.label.length > 0)
    .slice(0, 6);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function buildFirestorePayload(
  input: Omit<CatalogProduct, 'createdAt' | 'updatedAt' | 'updatedBy'>,
  mode: 'create' | 'update',
  existingCreatedAt?: Timestamp | null
): Record<string, unknown> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Debes iniciar sesión como administrador autorizado.');
  }

  const id = slugifyProductId(input.id);
  if (!ID_PATTERN.test(id)) {
    throw new Error('El identificador del producto solo puede contener letras, números, guiones y guiones bajos.');
  }

  const code = clampString(input.code, 40);
  const name = clampString(input.name, 120);
  const colorName = clampString(input.colorName, 80);
  const swatchHex = HEX_PATTERN.test(input.swatchHex.trim())
    ? input.swatchHex.trim()
    : '#966A24';
  const shortDescription = clampString(input.shortDescription, 400);
  const unitLabel = clampString(input.unitLabel, 24);
  const measures = clampString(input.measures, 80);
  const installation = clampString(input.installation, 160);
  const applications = clampString(input.applications, 160);
  const images = sanitizeImages(input.images);

  if (!code || !name || !colorName || !shortDescription || !unitLabel || !measures || !installation || !applications) {
    throw new Error('Completá todos los campos obligatorios antes de guardar.');
  }
  if (images.length === 0) {
    throw new Error('Agregá al menos una imagen válida para el producto.');
  }

  const categorySlug = slugifyCategoryId(input.category || '');
  if (!categorySlug || !/^[a-z0-9_-]+$/.test(categorySlug)) {
    throw new Error('Ingresá un nombre válido para la categoría.');
  }
  const categoryLabel = clampString(
    input.categoryLabel || getCategoryLabel(categorySlug),
    60
  );

  const payload: Record<string, unknown> = {
    id,
    code,
    name,
    category: categorySlug,
    categoryLabel: categoryLabel || categorySlug,
    colorName,
    swatchHex,
    shortDescription,
    publicPrice: Math.round(clampNumber(input.publicPrice)),
    distributorPrice: Math.round(clampNumber(input.distributorPrice)),
    unitLabel,
    measures,
    installation,
    applications,
    images,
    active: Boolean(input.active),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (mode === 'create') {
    payload.createdAt = serverTimestamp();
  } else if (existingCreatedAt) {
    payload.createdAt = existingCreatedAt;
  }

  if (input.swatchGradient && input.swatchGradient.trim()) {
    payload.swatchGradient = clampString(input.swatchGradient, 240);
  }
  if (input.thickness && input.thickness.trim()) {
    payload.thickness = clampString(input.thickness, 60);
  }
  if (input.coverageLabel && input.coverageLabel.trim()) {
    payload.coverageLabel = clampString(input.coverageLabel, 80);
  }
  if (typeof input.coverageM2 === 'number' && Number.isFinite(input.coverageM2) && input.coverageM2 >= 0) {
    payload.coverageM2 = clampNumber(input.coverageM2);
  }
  if (typeof input.lengthM === 'number' && Number.isFinite(input.lengthM) && input.lengthM >= 0) {
    payload.lengthM = clampNumber(input.lengthM);
  }
  if (input.boxInfo && input.boxInfo.trim()) {
    payload.boxInfo = clampString(input.boxInfo, 100);
  }
  if (input.relatedAccessoryId && input.relatedAccessoryId.trim()) {
    payload.relatedAccessoryId = clampString(input.relatedAccessoryId, 80);
  }
  if (typeof input.featured === 'boolean') {
    payload.featured = input.featured;
  }
  if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder) && input.sortOrder >= 0) {
    payload.sortOrder = clampNumber(input.sortOrder);
  }
  if (typeof input.stock === 'number' && Number.isFinite(input.stock) && input.stock >= 0) {
    payload.stock = Math.round(clampNumber(input.stock));
  }

  const cleanVariants = sanitizeVariants(input.variants);
  if (cleanVariants) {
    payload.variants = cleanVariants;
  }

  return payload;
}

function mapSnapshotDoc(data: Record<string, unknown>, docId: string): CatalogProduct {
  return {
    id: String(data.id || docId),
    code: String(data.code || ''),
    name: String(data.name || ''),
    category: data.category as Product['category'],
    categoryLabel: String(data.categoryLabel || ''),
    colorName: String(data.colorName || ''),
    swatchHex: String(data.swatchHex || '#966A24'),
    swatchGradient: typeof data.swatchGradient === 'string' ? data.swatchGradient : undefined,
    shortDescription: String(data.shortDescription || ''),
    publicPrice: Number(data.publicPrice || 0),
    distributorPrice: Number(data.distributorPrice || 0),
    unitLabel: String(data.unitLabel || 'pieza'),
    measures: String(data.measures || ''),
    thickness: typeof data.thickness === 'string' ? data.thickness : undefined,
    coverageLabel: typeof data.coverageLabel === 'string' ? data.coverageLabel : undefined,
    coverageM2: typeof data.coverageM2 === 'number' ? data.coverageM2 : undefined,
    lengthM: typeof data.lengthM === 'number' ? data.lengthM : undefined,
    boxInfo: typeof data.boxInfo === 'string' ? data.boxInfo : undefined,
    installation: String(data.installation || ''),
    applications: String(data.applications || ''),
    images: Array.isArray(data.images) ? (data.images as ProductImage[]) : [],
    variants: Array.isArray(data.variants) ? (data.variants as ProductVariant[]) : undefined,
    relatedAccessoryId:
      typeof data.relatedAccessoryId === 'string' ? data.relatedAccessoryId : undefined,
    featured: Boolean(data.featured),
    active: data.active !== false,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 999,
    stock: typeof data.stock === 'number' && Number.isFinite(data.stock) ? data.stock : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
  };
}

function sortProducts(list: CatalogProduct[]): CatalogProduct[] {
  return [...list].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    return a.code.localeCompare(b.code, 'es');
  });
}

export async function fetchPublicCatalog(): Promise<CatalogProduct[]> {
  try {
    const q = query(
      collection(db, PRODUCTS_COLLECTION),
      where('active', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return sortProducts(snap.docs.map((d) => mapSnapshotDoc(d.data(), d.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
  }
}

export async function fetchAllProductsForAdmin(): Promise<CatalogProduct[]> {
  try {
    const q = query(collection(db, PRODUCTS_COLLECTION), limit(100));
    const snap = await getDocs(q);
    return sortProducts(snap.docs.map((d) => mapSnapshotDoc(d.data(), d.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
  }
}

export async function fetchStoreIvaPercent(): Promise<number> {
  const path = `${CONFIG_COLLECTION}/${STORE_CONFIG_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, CONFIG_COLLECTION, STORE_CONFIG_DOC_ID));
    if (!snap.exists()) return DEFAULT_IVA_PERCENT;
    const raw = snap.data().ivaPercent;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 && raw <= 100) {
      return raw;
    }
    return DEFAULT_IVA_PERCENT;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStoreIvaPercent(ivaPercent: number): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('No autorizado');
  const safeVal = Math.max(0, Math.min(100, Number(ivaPercent)));
  if (!Number.isFinite(safeVal)) {
    throw new Error('Ingresá un porcentaje de IVA válido (0 a 100).');
  }
  const path = `${CONFIG_COLLECTION}/${STORE_CONFIG_DOC_ID}`;
  try {
    await setDoc(doc(db, CONFIG_COLLECTION, STORE_CONFIG_DOC_ID), {
      ivaPercent: safeVal,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    return safeVal;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProductToFirestore(
  input: Omit<CatalogProduct, 'createdAt' | 'updatedAt' | 'updatedBy'>,
  mode: 'create' | 'update',
  existingCreatedAt?: Timestamp | null
): Promise<string> {
  const safeId = slugifyProductId(input.id);
  const path = `${PRODUCTS_COLLECTION}/${safeId}`;
  try {
    const payload = buildFirestorePayload({ ...input, id: safeId }, mode, existingCreatedAt);
    const ref = doc(db, PRODUCTS_COLLECTION, safeId);
    if (mode === 'create') {
      await setDoc(ref, payload);
    } else {
      // Remove immutable keys before updateDoc so rules diff() stays strictly clean
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.createdAt;
      if (input.stock === undefined) {
        updatePayload.stock = deleteField();
      }
      await updateDoc(ref, updatePayload);
    }
    return safeId;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions') && !error.message.includes('permission-denied')) {
      throw error;
    }
    handleFirestoreError(error, mode === 'create' ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleProductActiveInFirestore(
  productId: string,
  nextActive: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('No autorizado');
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), {
      active: nextActive,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductStockInFirestore(
  productId: string,
  nextStock: number
): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('No autorizado');
  const safeStock = Math.max(0, Math.min(100000000, Math.round(Number(nextStock))));
  if (!Number.isFinite(safeStock)) {
    throw new Error('Ingresá una cantidad de stock válida.');
  }
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), {
      stock: safeStock,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    return safeStock;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `${PRODUCTS_COLLECTION}/${productId}`;
  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialCatalogToFirestore(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('No autorizado');
  try {
    const batch = writeBatch(db);
    DEFAULT_PRODUCTS.forEach((product, idx) => {
      const ref = doc(db, PRODUCTS_COLLECTION, product.id);
      const payload = buildFirestorePayload(
        {
          ...product,
          active: true,
          sortOrder: idx + 1,
        },
        'create'
      );
      batch.set(ref, payload);
    });
    await batch.commit();
    return DEFAULT_PRODUCTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PRODUCTS_COLLECTION);
  }
}
