import { useMemo, useRef, useState } from 'react';
import { Calculator, Check, Plus } from 'lucide-react';
import { PriceTier, Product } from '../data/catalog';
import { formatGs, formatNumberEs } from '../utils/format';
import { ScrollToTopButton } from './ScrollToTopButton';

interface CalculatorSectionProps {
  products: Product[];
  priceTier: PriceTier;
  onPriceTierChange: (tier: PriceTier) => void;
  onAddToQuote: (product: Product, quantity: number) => void;
}

type CalcCategory =
  | 'pisos-spc'
  | 'pisos-autoadhesivos'
  | 'placas-pvc'
  | 'paneles-wpc'
  | 'wall-sticker'
  | 'zocalo-spc';

const CALC_OPTIONS: {
  id: CalcCategory;
  label: string;
  mode: 'area' | 'linear';
  help: string;
}[] = [
  {
    id: 'pisos-spc',
    label: 'Pisos SPC',
    mode: 'area',
    help: 'Se vende por m². Caja de 12 piezas (2,679 m²).',
  },
  {
    id: 'pisos-autoadhesivos',
    label: 'Pisos autoadhesivos',
    mode: 'area',
    help: 'Se vende por m². Caja de 36 piezas (≈ 5,02 m²).',
  },
  {
    id: 'placas-pvc',
    label: 'Placas PVC mármol',
    mode: 'area',
    help: 'Se vende por pieza de 1,22 × 2,44 m (2,928 m²/pieza).',
  },
  {
    id: 'paneles-wpc',
    label: 'Paneles WPC ripado',
    mode: 'area',
    help: 'Se vende por tira de 168 × 2.900 mm (0,487 m²/tira).',
  },
  {
    id: 'wall-sticker',
    label: 'Wall sticker mármol',
    mode: 'area',
    help: 'Se vende por rollo de 1,20 × 3 m (3,6 m²/pieza).',
  },
  {
    id: 'zocalo-spc',
    label: 'Zócalo SPC',
    mode: 'linear',
    help: 'Se vende por pieza de 2,4 m lineales.',
  },
];

export function CalculatorSection({
  products,
  priceTier,
  onPriceTierChange,
  onAddToQuote,
}: CalculatorSectionProps) {
  const [category, setCategory] = useState<CalcCategory>('pisos-spc');
  const [width, setWidth] = useState('4');
  const [length, setLength] = useState('3.5');
  const [linearMeters, setLinearMeters] = useState('15');
  const [wastePct, setWastePct] = useState(10);
  const [selectedProductId, setSelectedProductId] = useState('spc-8003-1');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [highlightResult, setHighlightResult] = useState(false);
  const [calcTick, setCalcTick] = useState(0);
  const summaryRef = useRef<HTMLDivElement | null>(null);

  const productsForCat = useMemo(
    () => products.filter((p) => p.category === category),
    [products, category]
  );

  const activeProduct = useMemo(
    () => productsForCat.find((p) => p.id === selectedProductId) || productsForCat[0],
    [productsForCat, selectedProductId]
  );

  const activeConfig = CALC_OPTIONS.find((c) => c.id === category)!;

  const handleCategoryChange = (next: CalcCategory) => {
    setCategory(next);
    const first = products.find((p) => p.category === next);
    if (first) setSelectedProductId(first.id);
    setAddedFeedback(false);
  };

  const calculation = useMemo(() => {
    if (!activeProduct) {
      return {
        rawMeasure: 0,
        withWaste: 0,
        measureUnit: activeConfig.mode === 'linear' ? 'm lineales' : 'm²',
        orderQuantity: 0,
        orderUnitLabel: 'unidades',
        secondaryNote: '',
        estimatedTotal: 0,
        unitPrice: 0,
        suggestedClips: 0,
      };
    }
    const unitPrice =
      priceTier === 'distribuidor'
        ? activeProduct.distributorPrice
        : activeProduct.publicPrice;
    const wasteFactor = 1 + wastePct / 100;

    if (activeConfig.mode === 'linear') {
      const m = Math.max(0, parseFloat(linearMeters.replace(',', '.')) || 0);
      const totalMeters = m * wasteFactor;
      const pieces = m > 0 ? Math.ceil(totalMeters / 2.4) : 0;
      return {
        rawMeasure: m,
        withWaste: totalMeters,
        measureUnit: 'm lineales',
        orderQuantity: pieces,
        orderUnitLabel: pieces === 1 ? 'pieza' : 'piezas',
        secondaryNote: pieces > 0 ? `Cubre hasta ${formatNumberEs(pieces * 2.4, 1)} m lineales` : '',
        estimatedTotal: pieces * unitPrice,
        unitPrice,
        suggestedClips: 0,
      };
    }

    const w = Math.max(0, parseFloat(width.replace(',', '.')) || 0);
    const l = Math.max(0, parseFloat(length.replace(',', '.')) || 0);
    const area = w * l;
    const withWaste = area * wasteFactor;

    if (category === 'pisos-spc') {
      const qtyM2 = Math.ceil(withWaste);
      const boxes = withWaste > 0 ? Math.ceil(withWaste / 2.679) : 0;
      return {
        rawMeasure: area,
        withWaste,
        measureUnit: 'm²',
        orderQuantity: qtyM2,
        orderUnitLabel: 'm²',
        secondaryNote:
          boxes > 0
            ? `Referencia en cajas: ${boxes} ${boxes === 1 ? 'caja' : 'cajas'} de 2,679 m² (${formatNumberEs(
                boxes * 2.679,
                2
              )} m²)`
            : '',
        estimatedTotal: qtyM2 * unitPrice,
        unitPrice,
        suggestedClips: 0,
      };
    }

    if (category === 'pisos-autoadhesivos') {
      const qtyM2 = Math.ceil(withWaste);
      const boxCoverage = 36 * 0.9144 * 0.1524; // ≈ 5.0168 m²
      const boxes = withWaste > 0 ? Math.ceil(withWaste / boxCoverage) : 0;
      return {
        rawMeasure: area,
        withWaste,
        measureUnit: 'm²',
        orderQuantity: qtyM2,
        orderUnitLabel: 'm²',
        secondaryNote:
          boxes > 0
            ? `Referencia en cajas: ${boxes} ${boxes === 1 ? 'caja' : 'cajas'} aprox. (36 piezas c/u)`
            : '',
        estimatedTotal: qtyM2 * unitPrice,
        unitPrice,
        suggestedClips: 0,
      };
    }

    if (category === 'placas-pvc') {
      const pieces = withWaste > 0 ? Math.ceil(withWaste / 2.928) : 0;
      return {
        rawMeasure: area,
        withWaste,
        measureUnit: 'm²',
        orderQuantity: pieces,
        orderUnitLabel: pieces === 1 ? 'pieza' : 'piezas',
        secondaryNote:
          pieces > 0
            ? `Cubre ${formatNumberEs(pieces * 2.928, 2)} m² (placas de 1,22 × 2,44 m)`
            : '',
        estimatedTotal: pieces * unitPrice,
        unitPrice,
        suggestedClips: 0,
      };
    }

    if (category === 'paneles-wpc') {
      const strips = withWaste > 0 ? Math.ceil(withWaste / 0.4872) : 0;
      const boxes = strips > 0 ? Math.ceil(strips / 10) : 0;
      return {
        rawMeasure: area,
        withWaste,
        measureUnit: 'm²',
        orderQuantity: strips,
        orderUnitLabel: strips === 1 ? 'tira' : 'tiras',
        secondaryNote:
          strips > 0
            ? `Equivale a ${boxes} ${boxes === 1 ? 'caja' : 'cajas'} de 10 tiras (o compra por tira)`
            : '',
        estimatedTotal: strips * unitPrice,
        unitPrice,
        suggestedClips: strips * 2,
      };
    }

    // wall-sticker
    const rolls = withWaste > 0 ? Math.ceil(withWaste / 3.6) : 0;
    return {
      rawMeasure: area,
      withWaste,
      measureUnit: 'm²',
      orderQuantity: rolls,
      orderUnitLabel: rolls === 1 ? 'pieza' : 'piezas',
      secondaryNote:
        rolls > 0 ? `Cubre ${formatNumberEs(rolls * 3.6, 2)} m² (rollos de 1,20 × 3 m)` : '',
      estimatedTotal: rolls * unitPrice,
      unitPrice,
      suggestedClips: 0,
    };
  }, [category, activeConfig.mode, width, length, linearMeters, wastePct, activeProduct, priceTier, calcTick]);

  const clipProduct = products.find((p) => p.id === 'clip-wpc');

  const handleCalculate = () => {
    setCalcTick((t) => t + 1);
    setHighlightResult(true);
    setTimeout(() => setHighlightResult(false), 900);
    if (window.innerWidth < 1024 && summaryRef.current) {
      summaryRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleAddCalculated = () => {
    if (!activeProduct || calculation.orderQuantity <= 0) return;
    onAddToQuote(activeProduct, calculation.orderQuantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  if (!activeProduct) return null;

  return (
    <section id="calculadora" className="border-b border-marble-line bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-stone-muted">Herramienta de presupuesto</p>
            <h2 className="title-float mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
              Calculadora de materiales
            </h2>
            <p className="mt-2 text-sm text-stone-ink">
              Estimá cuántas piezas, tiras o m² necesitás según las medidas reales de nuestro catálogo y sumalo directo a tu presupuesto.
            </p>
          </div>

          <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:items-end">
            <span className="text-xs font-medium text-stone-muted">Calcular precios para</span>
            <div
              role="group"
              aria-label="Seleccionar lista de precios en calculadora"
              className="flex w-full rounded-lg border border-marble-line bg-alabaster p-1 sm:inline-flex sm:w-auto"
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
                Público (Minorista)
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
                Distribuidor (Mayorista)
              </button>
            </div>
            {priceTier === 'distribuidor' && (
              <p className="text-[11px] font-medium text-bronze-dark">
                Compra mínima distribuidor: 10 cajas.
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Controls */}
          <div className="rounded-xl border border-marble-line bg-alabaster p-6 sm:p-8 lg:col-span-7">
            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="text-xs font-semibold text-obsidian">
                  1. Elegí el tipo de producto
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {CALC_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleCategoryChange(opt.id)}
                      className={`min-h-[38px] rounded-md border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        category === opt.id
                          ? 'border-obsidian bg-obsidian text-white'
                          : 'border-marble-line bg-white text-stone-ink hover:border-obsidian/30 hover:text-obsidian'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-stone-muted">{activeConfig.help}</p>
              </div>

              <div>
                <label
                  htmlFor="calc-product"
                  className="text-xs font-semibold text-obsidian"
                >
                  2. Seleccioná el color o modelo
                </label>
                <select
                  id="calc-product"
                  value={activeProduct.id}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="mt-2 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
                >
                  {productsForCat.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.colorName} (
                      {formatGs(
                        priceTier === 'distribuidor' ? p.distributorPrice : p.publicPrice
                      )}{' '}
                      / {p.unitLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-xs font-semibold text-obsidian">
                  3. Ingresá las medidas de tu ambiente
                </span>
                {activeConfig.mode === 'area' ? (
                  <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="calc-width" className="text-xs text-stone-muted">
                        Ancho (metros)
                      </label>
                      <input
                        id="calc-width"
                        type="text"
                        inputMode="decimal"
                        value={width}
                        onChange={(e) => setWidth(e.target.value.replace(/[^0-9.,]/g, ''))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCalculate();
                        }}
                        placeholder="Ej. 4 o 4,5"
                        className="mt-1 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-length" className="text-xs text-stone-muted">
                        Largo o alto (metros)
                      </label>
                      <input
                        id="calc-length"
                        type="text"
                        inputMode="decimal"
                        value={length}
                        onChange={(e) => setLength(e.target.value.replace(/[^0-9.,]/g, ''))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCalculate();
                        }}
                        placeholder="Ej. 3,5"
                        className="mt-1 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-2">
                    <label htmlFor="calc-linear" className="text-xs text-stone-muted">
                      Perímetro total de pared a cubrir (metros lineales)
                    </label>
                    <input
                      id="calc-linear"
                      type="text"
                      inputMode="decimal"
                      value={linearMeters}
                      onChange={(e) => setLinearMeters(e.target.value.replace(/[^0-9.,]/g, ''))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCalculate();
                      }}
                      placeholder="Ej. 15"
                      className="mt-1 h-11 w-full max-w-xs rounded-md border border-marble-line bg-white px-3 text-sm tabular-nums text-obsidian focus:border-bronze focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <span className="text-xs font-semibold text-obsidian">
                  4. Margen de desperdicio por cortes
                </span>
                <div className="mt-2 inline-flex rounded-md border border-marble-line bg-white p-1">
                  {[0, 5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setWastePct(pct)}
                      className={`min-h-[34px] rounded px-4 py-1 text-xs font-semibold tabular-nums transition-colors ${
                        wastePct === pct
                          ? 'bg-obsidian text-white'
                          : 'text-stone-ink hover:text-obsidian'
                      }`}
                    >
                      {pct === 10 ? '10% (recomendado)' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-marble-line pt-5">
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-obsidian px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Calcular</span>
                </button>
                <span className="text-xs text-stone-muted">
                  El resultado también se actualiza automáticamente al escribir.
                </span>
              </div>
            </div>
          </div>

          {/* Live Summary */}
          <div
            ref={summaryRef}
            className={`flex flex-col justify-between rounded-xl bg-obsidian p-6 text-white transition-shadow duration-300 sm:p-8 lg:col-span-5 ${
              highlightResult ? 'ring-4 ring-bronze/70' : ''
            }`}
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-white/70">
                <Calculator className="h-4 w-4 text-bronze" />
                <span>
                  Estimación · Lista{' '}
                  {priceTier === 'distribuidor'
                    ? 'Distribuidor (mín. 10 cajas)'
                    : 'Público'}{' '}
                  (IVA incl.)
                </span>
              </div>

              <div className="mt-6 flex items-center gap-3.5 border-b border-white/15 pb-5">
                <img
                  src={activeProduct.images[0].src}
                  alt={activeProduct.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-md object-cover bg-white"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {activeProduct.name}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-white/70">
                    {activeProduct.code} · {formatGs(calculation.unitPrice)} /{' '}
                    {activeProduct.unitLabel}
                  </p>
                </div>
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-white/70">Medida neta</dt>
                  <dd className="font-medium tabular-nums">
                    {formatNumberEs(calculation.rawMeasure, 2)} {calculation.measureUnit}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-white/70">Con {wastePct}% de margen</dt>
                  <dd className="font-medium tabular-nums">
                    {formatNumberEs(calculation.withWaste, 2)} {calculation.measureUnit}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-white/15 pt-4">
                  <dt className="text-white/80">Cantidad sugerida</dt>
                  <dd className="text-2xl font-semibold tabular-nums text-white">
                    {calculation.orderQuantity} {calculation.orderUnitLabel}
                  </dd>
                </div>
                {calculation.secondaryNote && (
                  <p className="text-right text-xs text-white/65">{calculation.secondaryNote}</p>
                )}
              </dl>

              {calculation.suggestedClips > 0 && clipProduct && (
                <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-white/10 p-3 text-xs">
                  <div>
                    <p className="font-medium text-white">
                      Clips opcionales sugeridos: {calculation.suggestedClips} pzas
                    </p>
                    <p className="mt-0.5 tabular-nums text-white/70">
                      2 clips/tira ·{' '}
                      {formatGs(
                        calculation.suggestedClips *
                          (priceTier === 'distribuidor'
                            ? clipProduct.distributorPrice
                            : clipProduct.publicPrice)
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToQuote(clipProduct, calculation.suggestedClips)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded bg-white/15 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-bronze"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Sumar</span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-8 border-t border-white/15 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-white/70">Total estimado</span>
                <span className="text-2xl font-semibold tabular-nums text-white">
                  {formatGs(calculation.estimatedTotal)}
                </span>
              </div>

              <button
                type="button"
                disabled={calculation.orderQuantity <= 0}
                onClick={handleAddCalculated}
                className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-bronze px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Agregado al presupuesto</span>
                  </>
                ) : (
                  <span>Agregar cálculo al presupuesto</span>
                )}
              </button>
              <p className="mt-2.5 text-center text-[11px] text-white/55">
                Cálculo orientativo. Confirmá cortes y stock exacto con nuestro equipo.
              </p>
            </div>
          </div>
        </div>

        <ScrollToTopButton />
      </div>
    </section>
  );
}
