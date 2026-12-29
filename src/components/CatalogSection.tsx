import { useMemo, useState } from 'react';
import { Search, Send, X } from 'lucide-react';
import {
  CategoryId,
  PriceTier,
  Product,
  getAvailableCategories,
} from '../data/catalog';
import { ProductCard } from './ProductCard';
import { ScrollToTopButton } from './ScrollToTopButton';
import { SendCatalogModal } from './SendCatalogModal';

interface CatalogSectionProps {
  products: Product[];
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  priceTier: PriceTier;
  onPriceTierChange: (tier: PriceTier) => void;
  ivaPercent: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenDetail: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenBook?: () => void;
}

export function CatalogSection({
  products,
  activeCategory,
  onCategoryChange,
  priceTier,
  onPriceTierChange,
  ivaPercent,
  searchQuery,
  onSearchChange,
  onOpenDetail,
  onQuickAdd,
  onOpenBook,
}: CatalogSectionProps) {
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = products.filter((p) => {
    const matchesCategory = activeCategory === 'todos' || p.category === activeCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    const haystack = [p.name, p.code, p.colorName, p.categoryLabel, p.shortDescription, p.applications]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const availableCategories = useMemo(
    () => getAvailableCategories(products),
    [products]
  );

  const filterTabs = useMemo<{ id: CategoryId; label: string }[]>(
    () => [
      { id: 'todos', label: 'Todos' },
      ...availableCategories.map((c) => ({ id: c.id as CategoryId, label: c.shortTitle })),
    ],
    [availableCategories]
  );

  const activeCategoryMeta =
    activeCategory === 'todos'
      ? null
      : availableCategories.find((c) => c.id === activeCategory);

  const filteredScopeLabel = normalizedQuery
    ? `Resultados para "${searchQuery.trim()}"`
    : activeCategoryMeta
      ? activeCategoryMeta.title
      : undefined;

  return (
    <section id="catalogo" className="border-b border-marble-line bg-alabaster py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-medium text-stone-muted">Catálogo completo</p>
            <h2 className="title-float mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
              {activeCategoryMeta ? activeCategoryMeta.title : 'Todos los productos'}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-stone-ink">
              {activeCategoryMeta
                ? `${activeCategoryMeta.description} ${activeCategoryMeta.specsSummary}.`
                : 'Elegí el acabado y compará precios al público y a distribuidor con IVA incluido.'}
            </p>
          </div>

          {/* Interactive Price Tier Switch (inside workspace toolbar, never in header) */}
          <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:items-end">
            <span className="text-xs font-medium text-stone-muted">Ver precios para</span>
            <div
              role="group"
              aria-label="Seleccionar lista de precios"
              className="flex w-full rounded-lg border border-marble-line bg-white p-1 sm:inline-flex sm:w-auto"
            >
              <button
                type="button"
                onClick={() => onPriceTierChange('publico')}
                className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none sm:px-4 ${
                  priceTier === 'publico'
                    ? 'bg-obsidian text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                Público (IVA incl.)
              </button>
              <button
                type="button"
                onClick={() => onPriceTierChange('distribuidor')}
                className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none sm:px-4 ${
                  priceTier === 'distribuidor'
                    ? 'bg-bronze text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                Distribuidor (IVA incl.)
              </button>
            </div>
            {priceTier === 'distribuidor' && (
              <p className="text-[11px] font-medium text-bronze-dark">
                Compra mínima distribuidor: 10 cajas.
              </p>
            )}
          </div>
        </div>

        {/* Search & Category Tabs Toolbar */}
        <div className="mt-8 flex flex-col gap-4 border-y border-marble-line py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {filterTabs.map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onCategoryChange(tab.id)}
                  className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-obsidian text-white'
                      : 'bg-white text-stone-ink border border-marble-line hover:border-obsidian/30 hover:text-obsidian'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar código, color o producto..."
              aria-label="Buscar en el catálogo"
              className="h-10 w-full rounded-md border border-marble-line bg-white pl-9 pr-9 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-muted hover:text-obsidian"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results count & Send catalog action */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-muted tabular-nums">
            Mostrando {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'producto' : 'productos'}
          </p>

          <button
            type="button"
            onClick={() => setSendModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-bronze/40 bg-white px-4 py-1.5 text-xs font-semibold text-obsidian shadow-xs transition-colors hover:border-bronze hover:bg-bronze-soft"
          >
            <Send className="h-3.5 w-3.5 shrink-0 text-bronze-dark" />
            <span>Enviar catálogo al cliente</span>
          </button>
        </div>

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                priceTier={priceTier}
                onOpenDetail={onOpenDetail}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-lg border border-marble-line bg-white p-12 text-center">
            <p className="text-base font-semibold text-obsidian">
              No encontramos productos para tu búsqueda
            </p>
            <p className="mt-1 text-sm text-stone-ink">
              Probá otro término o volvé a mostrar todas las categorías.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('todos');
              }}
              className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-obsidian px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze"
            >
              Mostrar todo el catálogo
            </button>
          </div>
        )}

        <ScrollToTopButton />
      </div>

      <SendCatalogModal
        open={sendModalOpen}
        allProducts={products}
        filteredProducts={filteredProducts}
        filteredScopeLabel={filteredScopeLabel}
        initialPriceTier={priceTier}
        ivaPercent={ivaPercent}
        onOpenBook={onOpenBook}
        onClose={() => setSendModalOpen(false)}
      />
    </section>
  );
}
