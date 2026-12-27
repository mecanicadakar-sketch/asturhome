import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileDown,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PriceTier } from '../data/catalog';
import {
  QuoteItem,
  buildQuoteMessage,
  buildWhatsAppLink,
  formatGs,
  formatIvaRate,
  getItemUnitPrice,
  getIvaBreakdown,
} from '../utils/format';
import { generateQuotePdf } from '../utils/generateQuotePdf';

interface QuoteDrawerProps {
  open: boolean;
  items: QuoteItem[];
  priceTier: PriceTier;
  ivaPercent?: number;
  onPriceTierChange: (tier: PriceTier) => void;
  onClose: () => void;
  onUpdateQty: (key: string, nextQty: number) => void;
  onRemoveItem: (key: string) => void;
  onClearAll: () => void;
}

export function QuoteDrawer({
  open,
  items,
  priceTier,
  ivaPercent = 10,
  onPriceTierChange,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearAll,
}: QuoteDrawerProps) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [deliveryType, setDeliveryType] = useState<'retiro' | 'envio'>('retiro');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'loading' | 'done'>('idle');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce(
    (acc, item) => acc + getItemUnitPrice(item, priceTier) * item.quantity,
    0
  );
  const { ivaAmount } = getIvaBreakdown(subtotal, ivaPercent);

  const quoteMessage = buildQuoteMessage(
    items,
    priceTier,
    {
      name,
      city,
      deliveryType,
      notes,
    },
    ivaPercent
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quoteMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (items.length === 0 || pdfStatus === 'loading') return;
    setPdfStatus('loading');
    try {
      await generateQuotePdf(
        items,
        priceTier,
        {
          name,
          city,
          deliveryType,
          notes,
        },
        ivaPercent
      );
      setPdfStatus('done');
      setTimeout(() => setPdfStatus('idle'), 2200);
    } catch {
      setPdfStatus('idle');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-obsidian/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Presupuesto AsturHome"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-marble-line px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-obsidian">Tu presupuesto</h2>
            <p className="text-xs text-stone-muted">
              {ivaPercent > 0
                ? `Precios en guaraníes con IVA ${formatIvaRate(ivaPercent)} incluido`
                : 'Precios en guaraníes exentos de IVA'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar presupuesto"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-marble-line text-obsidian transition-colors hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tier toggle */}
        <div className="border-b border-marble-line bg-alabaster px-6 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-marble-line bg-white p-1">
            <button
              type="button"
              onClick={() => onPriceTierChange('publico')}
              className={`min-h-[34px] rounded text-xs font-semibold transition-colors ${
                priceTier === 'publico'
                  ? 'bg-obsidian text-white'
                  : 'text-stone-ink hover:text-obsidian'
              }`}
            >
              Lista Público
            </button>
            <button
              type="button"
              onClick={() => onPriceTierChange('distribuidor')}
              className={`min-h-[34px] rounded text-xs font-semibold transition-colors ${
                priceTier === 'distribuidor'
                  ? 'bg-bronze text-white'
                  : 'text-stone-ink hover:text-obsidian'
              }`}
            >
              Lista Distribuidor
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-semibold text-obsidian">Tu lista está vacía</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-muted">
                Agregá productos desde el catálogo o usá la calculadora de materiales para armar tu presupuesto y enviarlo por WhatsApp.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 min-h-[40px] rounded-md bg-obsidian px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze"
              >
                Explorar catálogo
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="divide-y divide-marble-line">
                {items.map((item) => {
                  const unitPrice = getItemUnitPrice(item, priceTier);
                  return (
                    <li key={item.key} className="flex gap-3.5 py-4 first:pt-0">
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-md border border-marble-line object-cover bg-alabaster"
                      />
                      <div className="flex flex-1 flex-col min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-obsidian">
                              {item.name}
                            </p>
                            <p className="text-xs text-stone-muted">
                              {item.code}
                              {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label={`Quitar ${item.name}`}
                            className="text-stone-muted transition-colors hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded border border-marble-line bg-alabaster">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                              aria-label="Restar unidad"
                              className="flex h-7 w-7 items-center justify-center text-obsidian hover:bg-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                              aria-label="Sumar unidad"
                              className="flex h-7 w-7 items-center justify-center text-obsidian hover:bg-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="text-right">
                            <p className="text-xs font-semibold tabular-nums text-obsidian">
                              {formatGs(unitPrice * item.quantity)}
                            </p>
                            <p className="text-[11px] tabular-nums text-stone-muted">
                              {formatGs(unitPrice)} / {item.unitLabel}
                            </p>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Customer delivery info */}
              <div className="space-y-3 border-t border-marble-line pt-5">
                <p className="text-xs font-semibold text-obsidian">
                  Datos para tu cotización (opcional)
                </p>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre o empresa"
                  className="h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ciudad o barrio (ej. Asunción, Luque, CDE...)"
                  className="h-10 w-full rounded-md border border-marble-line px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('retiro')}
                    className={`min-h-[38px] rounded-md border text-xs font-medium transition-colors ${
                      deliveryType === 'retiro'
                        ? 'border-obsidian bg-obsidian text-white'
                        : 'border-marble-line text-stone-ink hover:border-obsidian/40'
                    }`}
                  >
                    Retiro en Asunción
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('envio')}
                    className={`min-h-[38px] rounded-md border text-xs font-medium transition-colors ${
                      deliveryType === 'envio'
                        ? 'border-obsidian bg-obsidian text-white'
                        : 'border-marble-line text-stone-ink hover:border-obsidian/40'
                    }`}
                  >
                    Envío a todo el país
                  </button>
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="¿Necesitás asesoría sobre instalación o stock?"
                  className="w-full rounded-md border border-marble-line px-3 py-2 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-marble-line bg-alabaster px-6 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-stone-ink">
                {ivaPercent > 0
                  ? `Total estimado (IVA ${formatIvaRate(ivaPercent)} incl.)`
                  : 'Total estimado (sin IVA)'}
              </span>
              <span className="text-xl font-semibold tabular-nums text-obsidian">
                {formatGs(subtotal)}
              </span>
            </div>
            {ivaPercent > 0 && (
              <p className="mt-0.5 text-right text-[11px] tabular-nums text-stone-muted">
                IVA {formatIvaRate(ivaPercent)} incl.: {formatGs(ivaAmount)}
              </p>
            )}

            <div className="mt-3 flex flex-col gap-2">
              <a
                href={buildWhatsAppLink(quoteMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-obsidian px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Enviar presupuesto por WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfStatus === 'loading'}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-bronze bg-bronze-soft px-4 py-2 text-xs font-semibold text-obsidian transition-colors hover:bg-bronze hover:text-white disabled:cursor-wait disabled:opacity-70"
              >
                {pdfStatus === 'loading' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generando PDF...</span>
                  </>
                ) : pdfStatus === 'done' ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>PDF descargado</span>
                  </>
                ) : (
                  <>
                    <FileDown className="h-4 w-4" />
                    <span>Descargar resumen en PDF</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-md border border-marble-line bg-white px-3 py-1.5 text-xs font-medium text-obsidian transition-colors hover:border-obsidian/40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-bronze-dark" />
                      <span>Resumen copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar resumen</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-md px-3 py-1.5 text-xs font-medium text-stone-muted transition-colors hover:text-red-700"
                >
                  Vaciar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
