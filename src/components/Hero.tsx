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
      {/* Horizontal compact brand banner at top of page (zero cropping) */}
      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8">
        <div className="relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-marble-line bg-[#F5F2EC] sm:h-[215px] lg:h-[270px]">
          <img
            src={BRAND_INFO.bannerImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover object-center blur-2xl opacity-90 sm:block"
          />
          <img
            src={BRAND_INFO.bannerImage}
            alt="AsturHome — Revestimiento y Accesorios"
            referrerPolicy="no-referrer"
            className="relative z-10 block h-auto w-full object-contain sm:h-full sm:w-auto sm:max-w-full"
          />
        </div>
      </div>

      {/* Crisp editorial intro bar below banner */}
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 lg:px-8 lg:pt-6 lg:pb-12">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-bronze">
              Asunción, Paraguay · Pisos y revestimientos arquitectónicos
            </p>
            <h1 className="title-float-hero mt-2.5 font-display text-[clamp(2rem,3.6vw,3.15rem)] font-semibold leading-[1.1] tracking-tight text-obsidian">
              Renová tus espacios sin obras y con acabado premium
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-stone-ink">
              Descubrí nuestra línea completa de pisos SPC, pisos autoadhesivos, paneles WPC ripado,
              placas PVC mármol, wall stickers y accesorios de terminación con entrega en todo Paraguay.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-5 lg:justify-end">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-obsidian px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
            >
              <span>Ver catálogo completo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#calculadora"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-obsidian/20 bg-white px-5 py-2.5 text-sm font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze whitespace-nowrap shrink-0"
            >
              <Calculator className="h-4 w-4" />
              <span>Calcular materiales</span>
            </a>
            <button
              type="button"
              onClick={onOpenBook}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 py-2 text-sm font-medium text-stone-ink underline decoration-marble-line underline-offset-4 transition-colors hover:text-obsidian hover:decoration-bronze whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4" />
              <span>Ver catálogo PDF</span>
            </button>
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
