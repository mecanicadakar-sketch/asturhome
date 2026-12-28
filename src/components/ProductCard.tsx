import { Plus } from 'lucide-react';
import { PriceTier, Product } from '../data/catalog';
import { formatGs } from '../utils/format';

interface ProductCardProps {
  product: Product;
  priceTier: PriceTier;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  priceTier,
  onOpenDetail,
  onQuickAdd,
}: ProductCardProps) {
  const hasSecondaryImage = product.images.length > 1;
  const activePrice =
    priceTier === 'distribuidor' ? product.distributorPrice : product.publicPrice;
  const altPrice =
    priceTier === 'distribuidor' ? product.publicPrice : product.distributorPrice;
  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const displayMinPrice = hasVariants
    ? Math.min(
        ...product.variants!.map((v) =>
          priceTier === 'distribuidor' ? v.distributorPrice : v.publicPrice
        )
      )
    : activePrice;
  const hasStock = typeof product.stock === 'number';
  const isOutOfStock = hasStock && product.stock! <= 0;
  const isLowStock = hasStock && product.stock! > 0 && product.stock! <= 5;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-marble-line bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-obsidian/5">
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        aria-label={`Ver detalles de ${product.name}`}
        className="relative aspect-square w-full overflow-hidden bg-alabaster text-left"
      >
        <img
          src={product.images[0].src}
          alt={product.name}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            hasSecondaryImage ? 'group-hover:opacity-0' : ''
          }`}
        />
        {hasSecondaryImage && (
          <img
            src={product.images[1].src}
            alt={`${product.name} — ${product.images[1].label}`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-stone-muted">
          <span>{product.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{product.code}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="mt-1.5 text-left"
        >
          <h3 className="text-base font-semibold leading-snug text-obsidian transition-colors group-hover:text-bronze">
            {product.name}
          </h3>
        </button>

        <div className="mt-2 flex items-center gap-2 text-xs text-stone-ink">
          <span
            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
            style={{
              background: product.swatchGradient || product.swatchHex,
            }}
            aria-hidden="true"
          />
          <span className="truncate">{product.measures}</span>
        </div>

        <div className="mt-auto border-t border-marble-line/70 pt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-base font-semibold tabular-nums text-obsidian">
                {hasVariants ? 'Desde ' : ''}
                {formatGs(displayMinPrice)}
                <span className="text-xs font-normal text-stone-muted">
                  {' '}
                  / {product.unitLabel}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] tabular-nums text-stone-muted">
                IVA incl. ·{' '}
                {priceTier === 'distribuidor' ? 'Público: ' : 'Distrib.: '}
                {formatGs(altPrice)}
              </p>
              {isOutOfStock && (
                <p className="mt-1 text-[11px] font-semibold text-red-700">
                  Sin stock
                </p>
              )}
              {isLowStock && (
                <p className="mt-1 text-[11px] font-medium tabular-nums text-bronze-dark">
                  Últimas {product.stock} {product.unitLabel}
                  {product.stock === 1 ? '' : 's'}
                </p>
              )}
            </div>

            {hasVariants ? (
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="inline-flex min-h-[40px] items-center rounded-md border border-obsidian/20 px-3.5 py-2 text-xs font-semibold text-obsidian transition-colors hover:border-bronze hover:bg-bronze hover:text-white whitespace-nowrap shrink-0"
              >
                Elegir medida
              </button>
            ) : isOutOfStock ? (
              <button
                type="button"
                onClick={() => onOpenDetail(product)}
                className="inline-flex min-h-[40px] items-center rounded-md border border-marble-line bg-alabaster px-3.5 py-2 text-xs font-semibold text-stone-muted transition-colors hover:border-obsidian/40 hover:text-obsidian whitespace-nowrap shrink-0"
              >
                Consultar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onQuickAdd(product)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-md bg-alabaster px-3.5 py-2 text-xs font-semibold text-obsidian transition-colors hover:bg-obsidian hover:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
