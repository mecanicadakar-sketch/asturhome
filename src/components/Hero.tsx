import { ArrowRight, BookOpen, Calculator } from 'lucide-react';
import { BRAND_INFO } from '../data/catalog';

interface HeroProps {
  onExploreCatalog: () => void;
  onOpenBook: () => void;
}

const VALUE_STRIP = [
  {
    title: 'Instalación sin obras',
    detail: 'Pisos click, autoadhesivos, placas PVC y paneles listos para colocar.',
  },
  {
    title: 'Precios con IVA incluido',
    detail: 'Tarifas claras al público y lista distribuidor (compra mínima: 10 cajas).',
  },
  {
    title: 'Envíos a todo el país',
    detail: 'Despachamos desde Asunción hacia Central e interior de Paraguay.',
  },
  {
    title: 'Stock de líneas combinables',
    detail: 'Zócalos SPC, terminaciones WPC y clips en los mismos tonos del catálogo.',
  },
];

export function Hero({ onExploreCatalog, onOpenBook }: HeroProps) {
  return (
    <section id="inicio" className="border-b border-marble-line bg-alabaster">
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Uncropped brand banner (top on mobile, right side on desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-marble-line bg-white shadow-sm">
              <img
                src={BRAND_INFO.bannerImage}
                alt="AsturHome — Revestimiento y Accesorios"
                referrerPolicy="no-referrer"
                className="block h-auto w-full object-contain"
              />
            </div>
          </div>

          {/* Editorial intro & actions */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-bronze">
              Asunción, Paraguay · Pisos y revestimientos arquitectónicos
            </p>
            <h1 className="title-float-hero mt-2.5 font-display text-[clamp(1.85rem,3vw,2.75rem)] font-semibold leading-[1.12] tracking-tight text-obsidian">
              Renová tus espacios sin obras y con acabado premium
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-ink sm:text-base">
              Descubrí nuestra línea completa de pisos SPC, pisos autoadhesivos, paneles WPC ripado,
              placas PVC mármol, wall stickers y accesorios de terminación con entrega en todo Paraguay.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-obsidian px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
              >
                <span>Ver catálogo completo</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#calculadora"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-obsidian/20 bg-white px-4 py-2 text-sm font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze whitespace-nowrap shrink-0"
              >
                <Calculator className="h-4 w-4" />
                <span>Calcular materiales</span>
              </a>
              <button
                type="button"
                onClick={onOpenBook}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-2 py-1.5 text-sm font-medium text-stone-ink underline decoration-marble-line underline-offset-4 transition-colors hover:text-obsidian hover:decoration-bronze whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4" />
                <span>Ver catálogo PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4-column structural value strip below hero */}
        <div className="mt-10 grid grid-cols-1 gap-6 border-t border-marble-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_STRIP.map((item) => (
            <div key={item.title}>
              <h2 className="text-sm font-semibold text-obsidian">{item.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-ink">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
