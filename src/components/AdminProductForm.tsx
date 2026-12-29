import { FormEvent, useState } from 'react';
import { Loader2, Plus, ScanBarcode, Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  CategoryInfo,
  Product,
  ProductImage,
  ProductVariant,
  slugifyCategoryId,
} from '../data/catalog';
import {
  CatalogProduct,
  getCategoryLabel,
  saveProductToFirestore,
  slugifyProductId,
} from '../firebase/catalogService';
import { formatGs, formatIvaRate, getIvaBreakdown } from '../utils/format';
import { BarcodeScannerModal } from './BarcodeScannerModal';

const NEW_CATEGORY_SENTINEL = '__new_category__';

interface AdminProductFormProps {
  product: CatalogProduct | null; // null = create new
  availableCategories?: CategoryInfo[];
  ivaPercent: number;
  onClose: () => void;
  onSaved: () => void;
}

export function AdminProductForm({
  product,
  availableCategories = CATEGORIES,
  ivaPercent,
  onClose,
  onSaved,
}: AdminProductFormProps) {
  const isNew = !product;

  const [code, setCode] = useState(product?.code || '');
  const [name, setName] = useState(product?.name || '');
  const [category, setCategory] = useState<Product['category']>(
    product?.category || 'placas-pvc'
  );
  const [creatingNewCategory, setCreatingNewCategory] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [colorName, setColorName] = useState(product?.colorName || '');
  const [swatchHex, setSwatchHex] = useState(product?.swatchHex || '#966A24');
  const [swatchGradient, setSwatchGradient] = useState(
    product?.swatchGradient || ''
  );
  const [shortDescription, setShortDescription] = useState(
    product?.shortDescription || ''
  );
  const [publicPrice, setPublicPrice] = useState(
    product ? String(product.publicPrice) : ''
  );
  const [distributorPrice, setDistributorPrice] = useState(
    product ? String(product.distributorPrice) : ''
  );
  const [unitLabel, setUnitLabel] = useState(product?.unitLabel || 'pieza');
  const [measures, setMeasures] = useState(product?.measures || '');
  const [thickness, setThickness] = useState(product?.thickness || '');
  const [coverageLabel, setCoverageLabel] = useState(
    product?.coverageLabel || ''
  );
  const [coverageM2, setCoverageM2] = useState(
    product?.coverageM2 !== undefined ? String(product.coverageM2) : ''
  );
  const [lengthM, setLengthM] = useState(
    product?.lengthM !== undefined ? String(product.lengthM) : ''
  );
  const [boxInfo, setBoxInfo] = useState(product?.boxInfo || '');
  const [installation, setInstallation] = useState(product?.installation || '');
  const [applications, setApplications] = useState(product?.applications || '');
  const [relatedAccessoryId, setRelatedAccessoryId] = useState(
    product?.relatedAccessoryId || ''
  );
  const [sortOrder, setSortOrder] = useState(
    product?.sortOrder !== undefined ? String(product.sortOrder) : '100'
  );
  const [stock, setStock] = useState(
    product?.stock !== undefined ? String(product.stock) : ''
  );
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [active, setActive] = useState(product ? product.active : true);

  const [images, setImages] = useState<ProductImage[]>(
    product && product.images.length > 0
      ? product.images
      : [{ src: '', label: 'Ambiente instalado' }]
  );

  const [variants, setVariants] = useState<ProductVariant[]>(
    product?.variants ? product.variants : []
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleImageChange = (
    idx: number,
    field: keyof ProductImage,
    val: string
  ) => {
    setImages((prev) =>
      prev.map((img, i) => (i === idx ? { ...img, [field]: val } : img))
    );
  };

  const addImageRow = () => {
    if (images.length >= 8) return;
    setImages((prev) => [...prev, { src: '', label: 'Vista adicional' }]);
  };

  const removeImageRow = (idx: number) => {
    if (images.length <= 1) return;
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const addVariantRow = () => {
    if (variants.length >= 6) return;
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${prev.length + 1}`,
        label: '',
        publicPrice: Number(publicPrice) || 0,
        distributorPrice: Number(distributorPrice) || 0,
        unitLabel: unitLabel || 'pieza',
      },
    ]);
  };

  const updateVariant = (
    idx: number,
    field: keyof ProductVariant,
    val: string | number
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: val } : v))
    );
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedPub = Number(publicPrice);
    const parsedDist = Number(distributorPrice);
    if (!Number.isFinite(parsedPub) || parsedPub < 0) {
      setErrorMsg('Ingresá un precio al público válido.');
      return;
    }
    if (!Number.isFinite(parsedDist) || parsedDist < 0) {
      setErrorMsg('Ingresá un precio distribuidor válido.');
      return;
    }

    if (stock.trim()) {
      const parsedStock = Number(stock);
      if (!Number.isFinite(parsedStock) || parsedStock < 0 || parsedStock > 100000000) {
        setErrorMsg('Ingresá una cantidad de stock válida (0 o mayor).');
        return;
      }
    }

    const cleanImages = images
      .map((i) => ({ src: i.src.trim(), label: i.label.trim() || 'Imagen' }))
      .filter((i) => i.src.length > 0);
    if (cleanImages.length === 0) {
      setErrorMsg('Agregá al menos una URL o ruta de imagen.');
      return;
    }

    let finalCategory = category;
    let finalCategoryLabel =
      availableCategories.find((c) => c.id === category)?.title ||
      getCategoryLabel(category);

    if (creatingNewCategory) {
      const trimmedLabel = newCategoryLabel.trim().slice(0, 60);
      const slug = slugifyCategoryId(trimmedLabel);
      if (!trimmedLabel || !slug) {
        setErrorMsg('Escribí un nombre válido para la nueva categoría.');
        return;
      }
      finalCategory = slug;
      finalCategoryLabel = trimmedLabel;
    }

    const targetId = isNew
      ? slugifyProductId(`${code || finalCategory}-${name}`)
      : product.id;

    setSaving(true);
    try {
      await saveProductToFirestore(
        {
          id: targetId,
          code: code.trim(),
          name: name.trim(),
          category: finalCategory,
          categoryLabel: finalCategoryLabel,
          colorName: colorName.trim(),
          swatchHex: swatchHex.trim() || '#966A24',
          swatchGradient: swatchGradient.trim() || undefined,
          shortDescription: shortDescription.trim(),
          publicPrice: Math.round(parsedPub),
          distributorPrice: Math.round(parsedDist),
          unitLabel: unitLabel.trim(),
          measures: measures.trim(),
          thickness: thickness.trim() || undefined,
          coverageLabel: coverageLabel.trim() || undefined,
          coverageM2: coverageM2.trim() ? Number(coverageM2) : undefined,
          lengthM: lengthM.trim() ? Number(lengthM) : undefined,
          boxInfo: boxInfo.trim() || undefined,
          installation: installation.trim(),
          applications: applications.trim(),
          images: cleanImages,
          variants: variants.length > 0 ? variants : undefined,
          relatedAccessoryId: relatedAccessoryId.trim() || undefined,
          featured,
          active,
          sortOrder: sortOrder.trim() ? Number(sortOrder) : 100,
          stock: stock.trim()
            ? Math.max(0, Math.min(100000000, Math.round(Number(stock))))
            : undefined,
        },
        isNew ? 'create' : 'update',
        product?.createdAt
      );
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar el producto.';
      setErrorMsg(msg.includes('permission') ? 'No tenés permisos suficientes para modificar el catálogo.' : msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-form-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-marble-line px-6 py-4">
          <div>
            <h2
              id="admin-form-title"
              className="font-display text-xl font-semibold text-obsidian"
            >
              {isNew ? 'Nuevo producto' : `Editar: ${product.code}`}
            </h2>
            <p className="text-xs text-stone-muted">
              Los cambios se guardan en Firebase Firestore y se reflejan en la tienda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-marble-line text-obsidian hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-obsidian">
                  Código *
                </label>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-bronze-dark hover:text-obsidian whitespace-nowrap"
                >
                  <ScanBarcode className="h-3.5 w-3.5" />
                  <span>Escanear</span>
                </button>
              </div>
              <input
                required
                maxLength={40}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => {
                  // Prevent USB/Bluetooth barcode readers that send Enter from submitting an incomplete form
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
                placeholder="Ej. PVC-05 o escaneá código"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-obsidian">
                  Categoría *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingNewCategory((prev) => !prev);
                    setErrorMsg(null);
                  }}
                  className="text-[11px] font-semibold text-bronze-dark hover:text-obsidian whitespace-nowrap"
                >
                  {creatingNewCategory ? 'Elegir existente' : '+ Nueva categoría'}
                </button>
              </div>
              {creatingNewCategory ? (
                <div>
                  <input
                    required
                    maxLength={60}
                    value={newCategoryLabel}
                    onChange={(e) => setNewCategoryLabel(e.target.value)}
                    placeholder="Ej. Molduras, Deck exterior..."
                    autoFocus
                    className="mt-1 h-10 w-full rounded-md border border-bronze bg-bronze-soft/30 px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                  />
                  {newCategoryLabel.trim() && (
                    <p className="mt-1 text-[11px] text-stone-muted">
                      Identificador:{' '}
                      <span className="font-mono text-obsidian">
                        {slugifyCategoryId(newCategoryLabel)}
                      </span>
                    </p>
                  )}
                </div>
              ) : (
                <select
                  value={category}
                  onChange={(e) => {
                    if (e.target.value === NEW_CATEGORY_SENTINEL) {
                      setCreatingNewCategory(true);
                      return;
                    }
                    setCategory(e.target.value as Product['category']);
                  }}
                  className="mt-1 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title}
                    </option>
                  ))}
                  <option value={NEW_CATEGORY_SENTINEL}>+ Crear nueva categoría...</option>
                </select>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-obsidian">
                Nombre del producto *
              </label>
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Placa PVC mármol Travertino"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">
                Color / acabado *
              </label>
              <input
                required
                maxLength={80}
                value={colorName}
                onChange={(e) => setColorName(e.target.value)}
                placeholder="Ej. Beige cálido"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="text-xs font-semibold text-obsidian">
                  Color muestra (hex) *
                </label>
                <input
                  required
                  value={swatchHex}
                  onChange={(e) => setSwatchHex(e.target.value)}
                  placeholder="#966A24"
                  className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm font-mono text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-obsidian">
                  Tono
                </label>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(swatchHex) ? swatchHex : '#966A24'}
                  onChange={(e) => setSwatchHex(e.target.value)}
                  className="mt-1 h-10 w-full cursor-pointer rounded-md border border-marble-line bg-white p-1"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-obsidian">
                  Precio público (Gs. {ivaPercent > 0 ? `IVA ${formatIvaRate(ivaPercent)} incl.` : 'sin IVA'}) *
                </label>
                {ivaPercent > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(publicPrice);
                      if (Number.isFinite(val) && val > 0) {
                        setPublicPrice(String(Math.round(val * (1 + ivaPercent / 100))));
                      }
                    }}
                    title="Sumar IVA al monto ingresado"
                    className="rounded border border-bronze/40 bg-bronze-soft px-2 py-0.5 text-[11px] font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white whitespace-nowrap"
                  >
                    +{formatIvaRate(ivaPercent)} IVA
                  </button>
                )}
              </div>
              <input
                required
                type="number"
                min={0}
                max={100000000}
                value={publicPrice}
                onChange={(e) => setPublicPrice(e.target.value)}
                placeholder="179000"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
              />
              {(() => {
                const val = Number(publicPrice);
                if (!publicPrice.trim() || !Number.isFinite(val) || val <= 0 || ivaPercent <= 0) {
                  return null;
                }
                const { baseSinIva, ivaAmount } = getIvaBreakdown(val, ivaPercent);
                return (
                  <p className="mt-1 text-[11px] tabular-nums text-stone-muted">
                    Sin IVA: {formatGs(baseSinIva)} · IVA {formatIvaRate(ivaPercent)} incl.: {formatGs(ivaAmount)}
                  </p>
                );
              })()}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-obsidian">
                  Precio distribuidor (Gs. {ivaPercent > 0 ? `IVA ${formatIvaRate(ivaPercent)} incl.` : 'sin IVA'}) *
                </label>
                {ivaPercent > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(distributorPrice);
                      if (Number.isFinite(val) && val > 0) {
                        setDistributorPrice(String(Math.round(val * (1 + ivaPercent / 100))));
                      }
                    }}
                    title="Sumar IVA al monto ingresado"
                    className="rounded border border-bronze/40 bg-bronze-soft px-2 py-0.5 text-[11px] font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white whitespace-nowrap"
                  >
                    +{formatIvaRate(ivaPercent)} IVA
                  </button>
                )}
              </div>
              <input
                required
                type="number"
                min={0}
                max={100000000}
                value={distributorPrice}
                onChange={(e) => setDistributorPrice(e.target.value)}
                placeholder="125000"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
              />
              {(() => {
                const val = Number(distributorPrice);
                if (!distributorPrice.trim() || !Number.isFinite(val) || val <= 0 || ivaPercent <= 0) {
                  return null;
                }
                const { baseSinIva, ivaAmount } = getIvaBreakdown(val, ivaPercent);
                return (
                  <p className="mt-1 text-[11px] tabular-nums text-stone-muted">
                    Sin IVA: {formatGs(baseSinIva)} · IVA {formatIvaRate(ivaPercent)} incl.: {formatGs(ivaAmount)}
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">
                Unidad de venta *
              </label>
              <input
                required
                maxLength={24}
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="pieza, m², tira..."
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">
                Medidas *
              </label>
              <input
                required
                maxLength={80}
                value={measures}
                onChange={(e) => setMeasures(e.target.value)}
                placeholder="1,22 × 2,44 m"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-obsidian">
                Descripción corta *
              </label>
              <textarea
                required
                maxLength={400}
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Descripción breve visible en la ficha del producto..."
                className="mt-1 w-full rounded-md border border-marble-line px-3 py-2 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">
                Instalación *
              </label>
              <input
                required
                maxLength={160}
                value={installation}
                onChange={(e) => setInstallation(e.target.value)}
                placeholder="Pegado directo sin obra..."
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-obsidian">
                Usos recomendados *
              </label>
              <input
                required
                maxLength={160}
                value={applications}
                onChange={(e) => setApplications(e.target.value)}
                placeholder="Baños, cocinas y livings"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">
                Espesor (opcional)
              </label>
              <input
                maxLength={60}
                value={thickness}
                onChange={(e) => setThickness(e.target.value)}
                placeholder="Ej. 2,5 mm"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">
                Presentación caja (opcional)
              </label>
              <input
                maxLength={100}
                value={boxInfo}
                onChange={(e) => setBoxInfo(e.target.value)}
                placeholder="Ej. 12 piezas por caja"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">
                Rendimiento texto (opcional)
              </label>
              <input
                maxLength={80}
                value={coverageLabel}
                onChange={(e) => setCoverageLabel(e.target.value)}
                placeholder="Ej. 2,928 m² por pieza"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-stone-ink">
                  m² / unidad
                </label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={coverageM2}
                  onChange={(e) => setCoverageM2(e.target.value)}
                  placeholder="2.928"
                  className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-ink">
                  Largo (m)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={lengthM}
                  onChange={(e) => setLengthM(e.target.value)}
                  placeholder="2.9"
                  className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-stone-ink">
                ID accesorio combinable (opcional)
              </label>
              <input
                maxLength={80}
                value={relatedAccessoryId}
                onChange={(e) => setRelatedAccessoryId(e.target.value)}
                placeholder="Ej. zoc-8003-1"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-stone-ink">
                  Stock disponible (opcional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000000}
                  step={1}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="Sin definir"
                  className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-stone-ink">
                  Orden visual
                </label>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-stone-ink">
                Gradiente muestra CSS (opcional)
              </label>
              <input
                maxLength={240}
                value={swatchGradient}
                onChange={(e) => setSwatchGradient(e.target.value)}
                placeholder="linear-gradient(...)"
                className="mt-1 h-10 w-full rounded-md border border-marble-line px-3 text-xs font-mono text-obsidian focus:border-bronze focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-6 sm:col-span-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-obsidian">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-obsidian"
                />
                <span>Visible en el catálogo público</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-obsidian">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-bronze"
                />
                <span>Destacado</span>
              </label>
            </div>
          </div>

          {/* Images Section */}
          <div className="mt-6 border-t border-marble-line pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-obsidian">
                Imágenes del producto (1 a 8) *
              </h3>
              <button
                type="button"
                onClick={addImageRow}
                disabled={images.length >= 8}
                className="inline-flex items-center gap-1 rounded-md border border-marble-line px-2.5 py-1 text-xs font-medium text-obsidian hover:bg-alabaster disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar imagen</span>
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {images.map((img, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-md border border-marble-line bg-alabaster p-2"
                >
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded bg-white border border-marble-line">
                    {img.src.trim() && (
                      <img
                        src={img.src}
                        alt={img.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <input
                    value={img.src}
                    onChange={(e) => handleImageChange(idx, 'src', e.target.value)}
                    placeholder="/assets/catalog/img_01_1000x1000.jpg o https://..."
                    className="h-9 flex-1 rounded border border-marble-line bg-white px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none min-w-0"
                  />
                  <input
                    value={img.label}
                    onChange={(e) => handleImageChange(idx, 'label', e.target.value)}
                    placeholder="Etiqueta"
                    className="h-9 w-32 shrink-0 rounded border border-marble-line bg-white px-2.5 text-xs text-obsidian focus:border-bronze focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeImageRow(idx)}
                    disabled={images.length <= 1}
                    aria-label="Quitar imagen"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded text-stone-muted hover:text-red-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Variants Section (e.g. Ancha / Estrecha) */}
          <div className="mt-6 border-t border-marble-line pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-obsidian">
                Variantes opcionales (ej. Ancha / Estrecha)
              </h3>
              <button
                type="button"
                onClick={addVariantRow}
                disabled={variants.length >= 6}
                className="inline-flex items-center gap-1 rounded-md border border-marble-line px-2.5 py-1 text-xs font-medium text-obsidian hover:bg-alabaster disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar variante</span>
              </button>
            </div>

            {variants.length > 0 && (
              <div className="mt-3 space-y-2">
                {variants.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-center gap-2 rounded-md border border-marble-line bg-alabaster p-2"
                  >
                    <input
                      value={v.label}
                      onChange={(e) => {
                        updateVariant(idx, 'label', e.target.value);
                        updateVariant(idx, 'id', slugifyProductId(e.target.value || `var-${idx + 1}`));
                      }}
                      placeholder="Nombre (ej. Ancha)"
                      className="col-span-4 h-9 rounded border border-marble-line bg-white px-2 text-xs text-obsidian"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.publicPrice}
                      onChange={(e) =>
                        updateVariant(idx, 'publicPrice', Number(e.target.value))
                      }
                      placeholder="Público"
                      className="col-span-3 h-9 rounded border border-marble-line bg-white px-2 text-xs tabular-nums text-obsidian"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.distributorPrice}
                      onChange={(e) =>
                        updateVariant(
                          idx,
                          'distributorPrice',
                          Number(e.target.value)
                        )
                      }
                      placeholder="Distrib."
                      className="col-span-3 h-9 rounded border border-marble-line bg-white px-2 text-xs tabular-nums text-obsidian"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      aria-label="Quitar variante"
                      className="col-span-2 flex h-9 items-center justify-center rounded text-stone-muted hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-marble-line pt-5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-md border border-marble-line bg-white px-5 py-2 text-xs font-semibold text-obsidian hover:bg-alabaster"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-obsidian px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isNew ? 'Crear producto' : 'Guardar cambios'}</span>
            </button>
          </div>
        </form>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        title="Escanear código del producto"
        onClose={() => setScannerOpen(false)}
        onDetected={(scanned) => {
          setCode(scanned);
          setScannerOpen(false);
        }}
      />
    </div>
  );
}
