import { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CategoryId, PriceTier, Product, getAvailableCategories } from '../data/catalog';
import { formatGs } from '../utils/format';
import { ScrollToTopButton } from './ScrollToTopButton';

interface CategoryStripProps {
  products?: Product[];
  priceTier: PriceTier;
  activeCategory: CategoryId;
  onSelectCategory: (category: Exclude<CategoryId, 'todos'>) => void;
}

export function CategoryStrip({
  products = [],
  priceTier,
  activeCategory,
  onSelectCategory,
}: CategoryStripProps) {
  const categories = useMemo(() => getAvailableCategories(products), [products]);
  return (
    <section id="categorias" className="border-b border-marble-line bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-stone-muted">Líneas de producto</p>
            <h2 className="title-float mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
              Explorá por categoría
            </h2>
          </div>
          <p className="max-w-md text-sm text-stone-ink">
            Seleccioná una línea para filtrar modelos, medidas y precios vigentes con IVA en lista{' '}
            <span className="font-semibold text-obsidian">
              {priceTier === 'distribuidor' ? 'distribuidor' : 'público'}
            </span>
            .
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => {
            const price =
              priceTier === 'distribuidor'
                ? category.startingDistributorPrice
                : category.startingPublicPrice;
            const isSelected = activeCategory === category.id;

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-all duration-200 ${
                  isSelected
                    ? 'border-bronze bg-bronze-soft/40'
                    : 'border-marble-line bg-alabaster hover:-translate-y-0.5 hover:border-obsidian/30'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                  <img
                    src={category.heroImage}
                    alt={category.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-obsidian">{category.title}</h3>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-stone-muted transition-colors group-hover:text-bronze" />
                    </div>
                    <p className="mt-1 text-xs text-stone-muted">
                      {category.colorCountText} · {category.specsSummary}
                    </p>
                  </div>

                  <p className="mt-3 text-sm font-semibold tabular-nums text-bronze-dark">
                    Desde {formatGs(price)} / {category.unitLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <ScrollToTopButton />
      </div>
    </section>
  );
}
