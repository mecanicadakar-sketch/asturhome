import { useEffect, useState } from 'react';
import { Check, MessageCircle, Minus, Plus, X } from 'lucide-react';
import {
  PriceTier,
  Product,
  ProductVariant,
} from '../data/catalog';
import { buildWhatsAppLink, formatGs } from '../utils/format';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts: Product[];
  priceTier: PriceTier;
  onClose: () => void;
  onSwitchProduct: (product: Product) => void;
  onAddToQuote: (product: Product, quantity: number, variant?: ProductVariant) => void;
}

export function ProductDetailModal({
  product,
  allProducts,
  priceTier,
  onClose,
  onSwitchProduct,
  onAddToQuote,
}: ProductDetailModalProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
    setJustAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [product, onClose]);

  if (!product) return null;

  const siblings = allProducts.filter((p) => p.category === product.category);
  const activeVariant =
    product.variants && product.variants.length > 0
      ? product.variants[selectedVariantIdx] || product.variants[0]
      : undefined;

  const unitPublic = activeVariant ? activeVariant.publicPrice : product.publicPrice;
  const unitDistributor = activeVariant
    ? activeVariant.distributorPrice
    : product.distributorPrice;
  const activePrice = priceTier === 'distribuidor' ? unitDistributor : unitPublic;
  const subtotal = activePrice * quantity;
  const activeImage = product.images[selectedImageIdx] || product.images[0];
  const relatedAccessory = product.relatedAccessoryId
    ? allProducts.find((p) => p.id === product.relatedAccessoryId)
    : undefined;

  const whatsappText = `Hola AsturHome, me interesa consultar por: ${product.name}${
    activeVariant ? ` (${activeVariant.label})` : ''
  } [${product.code}] — Cantidad: ${quantity} ${product.unitLabel}${
    quantity > 1 ? 's' : ''
  }. Lista ${priceTier === 'distribuidor' ? 'Distribuidor' : 'Público'}: ${formatGs(
    activePrice
  )} / ${product.unitLabel} con IVA.`;

  const handleAdd = () => {
    onAddToQuote(product, quantity, activeVariant);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle de producto"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-marble-line bg-white text-obsidian transition-colors hover:bg-alabaster"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Gallery */}
          <div className="border-b border-marble-line bg-alabaster p-6 lg:col-span-6 lg:border-b-0 lg:border-r">
            <div className="aspect-square w-full overflow-hidden rounded-lg bg-white">
              <img
                src={activeImage.src}
                alt={`${product.name} — ${activeImage.label}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={img.src}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`group flex w-24 shrink-0 flex-col overflow-hidden rounded-md border text-left transition-colors ${
                      idx === selectedImageIdx
                        ? 'border-bronze'
                        : 'border-marble-line hover:border-obsidian/40'
                    }`}
                  >
                    <div className="aspect-square w-full overflow-hidden bg-white">
                      <img
                        src={img.src}
                        alt={img.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="truncate bg-white px-2 py-1 text-[10px] font-medium text-stone-ink">
                      {img.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="flex flex-col p-6 sm:p-8 lg:col-span-6">
            <div className="pr-8">
              <p className="text-xs font-medium text-stone-muted">
                {product.categoryLabel} · <span className="tabular-nums">{product.code}</span>
              </p>
              <h2
                id="pdp-title"
                className="title-float mt-2 font-display text-2xl font-semibold leading-tight text-obsidian sm:text-3xl"
              >
                {product.name}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-ink">
                {product.shortDescription}
              </p>
            </div>

            {/* Pricing box echoing PDF's warm bronze-gold accent */}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-bronze/30 bg-bronze-soft p-4">
              <div>
                <p className="text-xs font-medium text-stone-ink">Precio al público</p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    priceTier === 'publico' ? 'text-obsidian' : 'text-stone-ink'
                  }`}
                >
                  {formatGs(unitPublic)}
                </p>
                <p className="text-[11px] text-stone-muted">por {product.unitLabel} con IVA</p>
              </div>
              <div className="border-l border-bronze/25 pl-3">
                <p className="text-xs font-medium text-stone-ink">Precio distribuidor</p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    priceTier === 'distribuidor' ? 'text-bronze-dark' : 'text-stone-ink'
                  }`}
                >
                  {formatGs(unitDistributor)}
                </p>
                <p className="text-[11px] text-stone-muted">
                  por {product.unitLabel} con IVA · Mín. 10 cajas
                </p>
              </div>
            </div>

            {typeof product.stock === 'number' && (
              <p
                className={`mt-3 text-xs font-semibold tabular-nums ${
                  product.stock <= 0
                    ? 'text-red-700'
                    : product.stock <= 5
                    ? 'text-amber-700'
                    : 'text-stone-ink'
                }`}
              >
                {product.stock <= 0
                  ? 'Sin stock disponible por el momento — consultá fecha de reposición por WhatsApp.'
                  : product.stock <= 5
                  ? `Últimas ${product.stock} ${product.unitLabel}${product.stock === 1 ? '' : 's'} en stock.`
                  : `Stock disponible: ${product.stock} ${product.unitLabel}${product.stock === 1 ? '' : 's'}.`}
              </p>
            )}

            {/* Color / Finish Swatches */}
            {siblings.length > 1 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-stone-muted">
                  Color / modelo: <span className="text-obsidian">{product.colorName}</span>
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {siblings.map((sib) => {
                    const selected = sib.id === product.id;
                    return (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => onSwitchProduct(sib)}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-obsidian bg-obsidian text-white'
                            : 'border-marble-line bg-white text-obsidian hover:border-obsidian/40'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
                          style={{ background: sib.swatchGradient || sib.swatchHex }}
                          aria-hidden="true"
                        />
                        <span>{sib.colorName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Variants (e.g., Terminación WPC Ancha / Estrecha) */}
            {product.variants && product.variants.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-stone-muted">Medida de terminación</p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {product.variants.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`flex min-h-[48px] items-center justify-between rounded-md border px-3.5 py-2 text-left transition-colors ${
                        idx === selectedVariantIdx
                          ? 'border-obsidian bg-obsidian text-white'
                          : 'border-marble-line bg-white text-obsidian hover:border-obsidian/40'
                      }`}
                    >
                      <span className="text-xs font-semibold">{v.label}</span>
                      <span className="text-xs tabular-nums opacity-90">
                        {formatGs(
                          priceTier === 'distribuidor' ? v.distributorPrice : v.publicPrice
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Actions */}
            <div className="mt-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center rounded-md border border-marble-line bg-alabaster">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Disminuir cantidad"
                    className="flex h-11 w-10 items-center justify-center text-obsidian transition-colors hover:bg-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setQuantity(Number.isFinite(val) && val > 0 ? val : 1);
                    }}
                    aria-label="Cantidad"
                    className="h-11 w-14 bg-transparent text-center text-sm font-semibold tabular-nums text-obsidian focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Aumentar cantidad"
                    className="flex h-11 w-10 items-center justify-center text-obsidian transition-colors hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="text-right">
                  <p className="text-xs text-stone-muted">
                    Subtotal ({quantity} {product.unitLabel}
                    {quantity > 1 ? 's' : ''})
                  </p>
                  <p className="text-lg font-semibold tabular-nums text-obsidian">
                    {formatGs(subtotal)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleAdd}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md bg-obsidian px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze"
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Agregado</span>
                    </>
                  ) : (
                    <span>Agregar al presupuesto</span>
                  )}
                </button>

                <a
                  href={buildWhatsAppLink(whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md border border-obsidian/20 bg-white px-5 py-2.5 text-sm font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Consultar por WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Technical Specs */}
            <dl className="mt-6 divide-y divide-marble-line border-t border-marble-line text-xs">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-stone-muted">Medidas</dt>
                <dd className="text-right font-medium tabular-nums text-obsidian">
                  {product.measures}
                </dd>
              </div>
              {product.thickness && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-muted">Espesor</dt>
                  <dd className="text-right font-medium tabular-nums text-obsidian">
                    {product.thickness}
                  </dd>
                </div>
              )}
              {product.boxInfo && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-muted">Presentación</dt>
                  <dd className="text-right font-medium tabular-nums text-obsidian">
                    {product.boxInfo}
                  </dd>
                </div>
              )}
              {product.coverageLabel && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-stone-muted">Rendimiento</dt>
                  <dd className="text-right font-medium tabular-nums text-obsidian">
                    {product.coverageLabel}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-stone-muted">Instalación</dt>
                <dd className="text-right font-medium text-obsidian">{product.installation}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-stone-muted">Uso recomendado</dt>
                <dd className="text-right font-medium text-obsidian">{product.applications}</dd>
              </div>
            </dl>

            {/* Matching accessory suggestion */}
            {relatedAccessory && (
              <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-marble-line bg-alabaster p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={relatedAccessory.images[0].src}
                    alt={relatedAccessory.name}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-md object-cover bg-white"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-stone-muted">Combinable con</p>
                    <p className="truncate text-xs font-semibold text-obsidian">
                      {relatedAccessory.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchProduct(relatedAccessory)}
                  className="min-h-[36px] shrink-0 rounded-md border border-marble-line bg-white px-3 py-1.5 text-xs font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze"
                >
                  Ver
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
