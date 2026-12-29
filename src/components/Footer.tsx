import { BRAND_INFO, CategoryId, Product, getAvailableCategories } from '../data/catalog';

interface FooterProps {
  products?: Product[];
  onSelectCategory: (cat: Exclude<CategoryId, 'todos'>) => void;
  onOpenAdmin: () => void;
}

export function Footer({ products = [], onSelectCategory, onOpenAdmin }: FooterProps) {
  const categories = getAvailableCategories(products);
  const splitIdx = Math.ceil(categories.length / 2);

  return (
    <footer className="border-t border-marble-line bg-obsidian text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="inline-flex rounded-lg bg-white p-2 shadow-xs">
              <img
                src="/icon-192.png"
                alt={BRAND_INFO.name}
                className="h-16 w-16 object-contain"
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-white/70">
              {BRAND_INFO.tagline}
            </p>
            <p className="mt-3 text-xs text-white/60">
              Casa Central: {BRAND_INFO.location} · {BRAND_INFO.shipping}
            </p>
            <div className="mt-3 text-xs">
              <p className="font-semibold text-white/90">Sucursales</p>
              <p className="text-white/65">{BRAND_INFO.branches}</p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Productos</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/70">
              {categories.slice(0, splitIdx).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="transition-colors hover:text-white"
                  >
                    {cat.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Más líneas</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/70">
              {categories.slice(splitIdx).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="transition-colors hover:text-white"
                  >
                    {cat.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white">Contacto</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/70">
              <li>
                <a
                  href={`mailto:${BRAND_INFO.email}`}
                  className="transition-colors hover:text-white"
                >
                  {BRAND_INFO.email}
                </a>
              </li>
              <li className="tabular-nums">
                <a
                  href={`tel:${BRAND_INFO.phoneDisplay.replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-white"
                >
                  {BRAND_INFO.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={BRAND_INFO.catalogPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
                >
                  Descargar catálogo PDF
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/15 pt-6 text-xs text-white/55 sm:flex-row sm:items-center">
          <p>
            © Todos los Derechos Reservados {BRAND_INFO.name} 2026 · {BRAND_INFO.location}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <span>Precios expresados en guaraníes (Gs.) con IVA incluido.</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-semibold text-white/90 underline decoration-bronze/70 underline-offset-4 transition-colors hover:text-bronze-soft hover:decoration-white"
            >
              Panel administrador
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
