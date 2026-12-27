import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { BRAND_INFO } from '../data/catalog';

interface HeaderProps {
  quoteCount: number;
  onOpenQuote: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { href: '#categorias', label: 'Categorías' },
  { href: '#catalogo', label: 'Catálogo' },
  { href: '#calculadora', label: 'Calculadora' },
  { href: '#contacto', label: 'Contacto' },
];

export function Header({ quoteCount, onOpenQuote, onOpenAdmin }: HeaderProps) {
  const [bannerVisible, setBannerVisible] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm">
      {bannerVisible && (
        <div className="relative flex h-8 items-center justify-center bg-obsidian px-10 text-center text-xs text-white/90">
          <p className="truncate">
            {BRAND_INFO.location}
            <span className="mx-2 text-white/40" aria-hidden="true">·</span>
            {BRAND_INFO.shipping}
            <span className="mx-2 hidden text-white/40 sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">Precios en guaraníes con IVA incluido</span>
          </p>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Cerrar aviso"
            className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-sm text-white/60 transition-colors hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="border-b border-marble-line">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#inicio"
            className="font-display text-2xl font-semibold tracking-tight text-obsidian whitespace-nowrap shrink-0"
          >
            {BRAND_INFO.name}
          </a>

          <nav aria-label="Navegación principal" className="hidden items-center gap-5 md:flex lg:gap-7">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="relative text-sm font-medium text-stone-ink transition-colors hover:text-obsidian after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-bronze after:transition-all after:duration-200 hover:after:w-full whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="relative text-sm font-medium text-bronze transition-colors hover:text-obsidian after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-bronze after:transition-all after:duration-200 hover:after:w-full whitespace-nowrap shrink-0"
            >
              Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenQuote}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-obsidian px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Presupuesto</span>
              {quoteCount > 0 && (
                <span className="ml-0.5 tabular-nums text-white/85">({quoteCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-marble-line text-obsidian transition-colors hover:bg-alabaster md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Navegación móvil"
            className="border-t border-marble-line bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col divide-y divide-marble-line/70">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="py-3 text-sm font-medium text-obsidian transition-colors hover:text-bronze"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAdmin();
                }}
                className="py-3 text-left text-sm font-semibold text-bronze transition-colors hover:text-obsidian"
              >
                Panel administrador
              </button>
            </div>
          </nav>
        )}
      </header>
    </div>
  );
}
