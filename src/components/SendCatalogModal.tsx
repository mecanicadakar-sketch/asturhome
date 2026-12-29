import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileDown,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { PriceTier, Product } from '../data/catalog';
import {
  buildCatalogEmailLink,
  buildCatalogShareMessage,
  buildGmailComposeLink,
  buildWhatsAppToClientLink,
} from '../utils/format';
import { generateCatalogPdf } from '../utils/generateCatalogPdf';

export interface SimpleClientOption {
  id: string;
  code: string;
  name: string;
  phone?: string;
  email?: string;
}

interface SendCatalogModalProps {
  open: boolean;
  allProducts: Product[];
  filteredProducts?: Product[];
  filteredScopeLabel?: string;
  initialPriceTier: PriceTier;
  ivaPercent: number;
  adminClients?: SimpleClientOption[];
  onOpenBook?: () => void;
  onClose: () => void;
}

export function SendCatalogModal({
  open,
  allProducts,
  filteredProducts,
  filteredScopeLabel,
  initialPriceTier,
  ivaPercent,
  adminClients,
  onOpenBook,
  onClose,
}: SendCatalogModalProps) {
  const hasDistinctFilter = Boolean(
    filteredProducts &&
      filteredScopeLabel &&
      filteredProducts.length > 0 &&
      filteredProducts.length < allProducts.length
  );

  const [priceTier, setPriceTier] = useState<PriceTier>(initialPriceTier);
  const [scope, setScope] = useState<'all' | 'filtered'>(
    hasDistinctFilter ? 'filtered' : 'all'
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [copied, setCopied] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPriceTier(initialPriceTier);
    setScope(hasDistinctFilter ? 'filtered' : 'all');
    setCopied(false);
    setPdfNotice(null);
    setPdfError(null);
  }, [open, initialPriceTier, hasDistinctFilter]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const targetProducts = useMemo(() => {
    if (scope === 'filtered' && filteredProducts && filteredProducts.length > 0) {
      return filteredProducts;
    }
    return allProducts;
  }, [scope, filteredProducts, allProducts]);

  const scopeLabel =
    scope === 'filtered' && filteredScopeLabel
      ? filteredScopeLabel
      : 'Catálogo completo';

  const catalogUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}#catalogo`;
  }, []);

  const shareMessage = useMemo(
    () =>
      buildCatalogShareMessage({
        catalogUrl,
        priceTier,
        scopeLabel,
        productCount: targetProducts.length,
        ivaPercent,
        customerName,
      }),
    [catalogUrl, priceTier, scopeLabel, targetProducts.length, ivaPercent, customerName]
  );

  const whatsappHref = useMemo(
    () => buildWhatsAppToClientLink(customerPhone, shareMessage),
    [customerPhone, shareMessage]
  );

  const emailSubject = useMemo(() => {
    const tierShort = priceTier === 'distribuidor' ? 'Distribuidor' : 'Público';
    return `Catálogo AsturHome — ${scopeLabel} (Lista ${tierShort})`;
  }, [priceTier, scopeLabel]);

  const emailBody = useMemo(
    () => shareMessage.replace(/\*/g, ''),
    [shareMessage]
  );

  const emailHref = useMemo(
    () =>
      buildCatalogEmailLink({
        email: customerEmail,
        subject: emailSubject,
        body: emailBody,
      }),
    [customerEmail, emailSubject, emailBody]
  );

  const gmailHref = useMemo(
    () =>
      buildGmailComposeLink({
        email: customerEmail,
        subject: emailSubject,
        body: emailBody,
      }),
    [customerEmail, emailSubject, emailBody]
  );

  const handleSelectAdminClient = (clientId: string) => {
    setSelectedClientId(clientId);
    if (!clientId || !adminClients) return;
    const match = adminClients.find((c) => c.id === clientId);
    if (match) {
      setCustomerName(match.name);
      setCustomerPhone(match.phone || '');
      setCustomerEmail(match.email || '');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setPdfError('No se pudo copiar el enlace automáticamente.');
    }
  };

  const handleDownloadPdf = async () => {
    if (targetProducts.length === 0) return;
    setGeneratingPdf(true);
    setPdfError(null);
    setPdfNotice(null);
    try {
      const { blob, filename } = await generateCatalogPdf({
        products: targetProducts,
        priceTier,
        ivaPercent,
        scopeLabel,
        customerName,
      });

      // Offer native share sheet when supported (ideal for mobile WhatsApp PDF attachment)
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: 'Catálogo AsturHome',
            text: `Catálogo AsturHome (${scopeLabel})`,
          });
          setPdfNotice('Catálogo PDF compartido y descargado.');
          return;
        } catch {
          // User canceled share sheet; file was already downloaded
        }
      }

      setPdfNotice('Catálogo PDF descargado. Podés adjuntarlo en WhatsApp o correo.');
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el catálogo en PDF.'
      );
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-catalog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-marble-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-bronze/30 bg-bronze-soft text-bronze-dark">
              <Send className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="send-catalog-title"
                className="text-sm font-semibold text-obsidian"
              >
                Enviar catálogo al cliente
              </h2>
              <p className="text-xs text-stone-muted">
                Compartí el catálogo actualizado por WhatsApp, PDF o enlace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-marble-line text-obsidian hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-5 space-y-4">
          {/* Price Tier */}
          <div>
            <span className="block text-xs font-medium text-stone-muted">
              Lista de precios a enviar
            </span>
            <div className="mt-1.5 flex rounded-lg border border-marble-line bg-alabaster p-1">
              <button
                type="button"
                onClick={() => setPriceTier('publico')}
                className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  priceTier === 'publico'
                    ? 'bg-obsidian text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                Lista Público
              </button>
              <button
                type="button"
                onClick={() => setPriceTier('distribuidor')}
                className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  priceTier === 'distribuidor'
                    ? 'bg-bronze text-white'
                    : 'text-stone-ink hover:text-obsidian'
                }`}
              >
                Lista Distribuidor
              </button>
            </div>
            {priceTier === 'distribuidor' && (
              <p className="mt-1.5 text-[11px] font-medium text-bronze-dark">
                Se incluirá el aviso de compra mínima: 10 cajas.
              </p>
            )}
          </div>

          {/* Scope toggle when filtered */}
          {hasDistinctFilter && filteredProducts && (
            <div>
              <span className="block text-xs font-medium text-stone-muted">
                Productos incluidos
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setScope('filtered')}
                  className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                    scope === 'filtered'
                      ? 'border-obsidian bg-obsidian text-white'
                      : 'border-marble-line bg-white text-obsidian hover:border-bronze'
                  }`}
                >
                  <span className="block font-semibold truncate">
                    {filteredScopeLabel}
                  </span>
                  <span
                    className={`mt-0.5 block tabular-nums text-[11px] ${
                      scope === 'filtered' ? 'text-white/75' : 'text-stone-muted'
                    }`}
                  >
                    {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'producto' : 'productos'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                    scope === 'all'
                      ? 'border-obsidian bg-obsidian text-white'
                      : 'border-marble-line bg-white text-obsidian hover:border-bronze'
                  }`}
                >
                  <span className="block font-semibold">Catálogo completo</span>
                  <span
                    className={`mt-0.5 block tabular-nums text-[11px] ${
                      scope === 'all' ? 'text-white/75' : 'text-stone-muted'
                    }`}
                  >
                    {allProducts.length}{' '}
                    {allProducts.length === 1 ? 'producto' : 'productos'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Optional client picker (Admin only) */}
          {adminClients && adminClients.length > 0 && (
            <div>
              <label
                htmlFor="send-catalog-client-select"
                className="block text-xs font-medium text-stone-muted"
              >
                Elegir cliente registrado (opcional)
              </label>
              <select
                id="send-catalog-client-select"
                value={selectedClientId}
                onChange={(e) => handleSelectAdminClient(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-marble-line bg-alabaster px-3 text-xs font-medium text-obsidian focus:border-bronze focus:outline-none"
              >
                <option value="">Escribir datos manualmente...</option>
                {adminClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                    {c.phone ? ` (${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Optional recipient details */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="send-catalog-name"
                className="block text-xs font-medium text-stone-muted"
              >
                Nombre del cliente (opcional)
              </label>
              <input
                id="send-catalog-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej. Carlos Gómez"
                className="mt-1.5 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="send-catalog-phone"
                className="block text-xs font-medium text-stone-muted"
              >
                WhatsApp del cliente (opcional)
              </label>
              <input
                id="send-catalog-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Ej. 0981 123 456"
                className="mt-1.5 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="send-catalog-email"
                className="block text-xs font-medium text-stone-muted"
              >
                Email del cliente (opcional)
              </label>
              <input
                id="send-catalog-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Ej. cliente@correo.com"
                className="mt-1.5 h-10 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-stone-muted">
            Si dejás el teléfono o email vacíos, se abrirá tu app para elegir el destinatario. Para adjuntar el PDF al correo, descargalo primero y adjuntalo al mensaje.
          </p>

          {pdfNotice && (
            <div className="flex items-center gap-2 rounded-md border border-bronze/40 bg-bronze-soft px-3.5 py-2.5 text-xs font-medium text-obsidian">
              <Check className="h-4 w-4 shrink-0 text-bronze-dark" />
              <span>{pdfNotice}</span>
            </div>
          )}

          {pdfError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {pdfError}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2.5 pt-1">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#1E6B45] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#175536]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>Enviar por WhatsApp</span>
              </a>

              <a
                href={gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-bronze px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-bronze-dark"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>Enviar por Gmail</span>
              </a>
            </div>

            <div className="flex items-center justify-end px-0.5">
              <a
                href={emailHref}
                className="text-[11px] font-medium text-stone-muted underline decoration-marble-line underline-offset-2 transition-colors hover:text-obsidian"
              >
                ¿Usás Outlook u otra app de correo? Abrir aquí
              </a>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={generatingPdf || targetProducts.length === 0}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md bg-obsidian px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-bronze disabled:opacity-60"
              >
                {generatingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <FileDown className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {generatingPdf ? 'Generando PDF...' : 'Descargar catálogo PDF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md border border-marble-line bg-alabaster px-4 py-2 text-xs font-semibold text-obsidian transition-colors hover:border-bronze"
              >
                {copied ? (
                  <Check className="h-4 w-4 shrink-0 text-bronze-dark" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
              </button>
            </div>

            {onOpenBook && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBook();
                }}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-md border border-marble-line bg-white px-3 py-1.5 text-xs font-medium text-stone-ink transition-colors hover:border-obsidian/30 hover:text-obsidian"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Ver catálogo ilustrado original</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
