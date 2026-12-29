import { useEffect, useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { BRAND_INFO } from '../data/catalog';

interface HeaderProps {
  quoteCount: number;
  pendingOrdersCount?: number;
  onOpenQuote: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { href: '#categorias', id: 'categorias', label: 'Categorías' },
  { href: '#catalogo', id: 'catalogo', label: 'Catálogo' },
  { href: '#calculadora', id: 'calculadora', label: 'Calculadora' },
  { href: '#distribuidores', id: 'distribuidores', label: 'Precios' },
  { href: '#contacto', id: 'contacto', label: 'Contacto' },
];

export function Header({
  quoteCount,
  pendingOrdersCount = 0,
  onOpenQuote,
  onOpenAdmin,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');

  useEffect(() => {
    const handleScroll = () => {
      const markerY = window.scrollY + 140;
      if (window.scrollY < 160) {
        setActiveSection('');
        return;
      }
      let current = '';
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.id);
        if (el && el.offsetTop <= markerY) {
          current = link.id;
        }
      }
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        current = 'contacto';
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm">
      <header className="border-b border-marble-line">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
          <a
            href="#inicio"
            onClick={() => setActiveSection('')}
            className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap shrink sm:gap-2.5"
          >
            <img
              src="/logo-ah.png"
              alt="Logo AsturHome"
              className="h-7 w-auto shrink-0 object-contain mix-blend-multiply sm:h-9"
            />
            <span className="truncate font-display text-lg font-semibold tracking-tight text-obsidian sm:text-2xl">
              {BRAND_INFO.name}
            </span>
          </a>

          <nav aria-label="Navegación principal" className="hidden items-center gap-5 md:flex lg:gap-7">
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => setActiveSection(link.id)}
                  className={`relative text-sm transition-colors after:absolute after:-bottom-1 after:left-0 after:h-[2px] after:bg-bronze after:transition-all after:duration-200 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'font-semibold text-bronze-dark after:w-full'
                      : 'font-medium text-stone-ink hover:text-obsidian after:w-0 hover:after:w-full'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="relative inline-flex items-center gap-1.5 text-sm font-medium text-bronze transition-colors hover:text-obsidian after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-bronze after:transition-all after:duration-200 hover:after:w-full whitespace-nowrap shrink-0"
            >
              <span>Admin</span>
              {pendingOrdersCount > 0 && (
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-bronze px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">
                  {pendingOrdersCount}
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0 sm:gap-3">
            <button
              type="button"
              onClick={onOpenQuote}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-obsidian px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-2 sm:px-4 sm:py-2"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>Presupuesto</span>
              {quoteCount > 0 && (
                <span className="tabular-nums text-white/85">({quoteCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-obsidian/20 bg-alabaster text-obsidian transition-colors hover:border-bronze hover:bg-white md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Navegación móvil"
            className="border-t border-marble-line bg-white px-4 py-2 shadow-lg md:hidden"
          >
            <div className="flex flex-col divide-y divide-marble-line/70">
              {NAV_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={() => {
                      setActiveSection(link.id);
                      setMobileOpen(false);
                    }}
                    className={`py-3 text-sm transition-colors ${
                      isActive
                        ? 'font-semibold text-bronze-dark'
                        : 'font-medium text-obsidian hover:text-bronze'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenQuote();
                }}
                className="flex items-center justify-between py-3 text-left text-sm font-medium text-obsidian transition-colors hover:text-bronze"
              >
                <span>Ver presupuesto</span>
                {quoteCount > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-bronze-dark">
                    {quoteCount} {quoteCount === 1 ? 'ítem' : 'ítems'}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAdmin();
                }}
                className="flex items-center justify-between py-3 text-left text-sm font-semibold text-bronze transition-colors hover:text-obsidian"
              >
                <span>Panel administrador</span>
                {pendingOrdersCount > 0 && (
                  <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-bronze px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            </div>
          </nav>
        )}
      </header>
    </div>
  );
}
