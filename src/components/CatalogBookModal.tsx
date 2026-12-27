import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BRAND_INFO } from '../data/catalog';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface CatalogBookModalProps {
  open: boolean;
  onClose: () => void;
}

const PDF_BOOKMARKS = [
  { label: 'Placas PVC', page: 1 },
  { label: 'Autoadhesivos', page: 4 },
  { label: 'Paneles WPC', page: 6 },
  { label: 'Terminaciones', page: 8 },
  { label: 'Clip WPC', page: 10 },
  { label: 'Pisos SPC', page: 11 },
  { label: 'Zócalo SPC', page: 14 },
  { label: 'Wall sticker', page: 17 },
];

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  isDesktop: boolean;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  zoom,
  isDesktop,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function drawPage() {
      setRendering(true);
      setError(false);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Fit cleanly inside the visible book stage
        const baseViewport = page.getViewport({ scale: 1 });
        const maxStageW = isDesktop
          ? Math.min(window.innerWidth - 130, 1080) / 2
          : Math.min(window.innerWidth - 36, 520);
        const maxStageH = Math.max(360, window.innerHeight - 190);

        const fitScale = Math.min(
          maxStageW / baseViewport.width,
          maxStageH / baseViewport.height
        );
        const cssScale = Math.max(0.35, fitScale * zoom);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: cssScale * dpr });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(baseViewport.width * cssScale)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * cssScale)}px`;

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });

        await renderTask.promise;
        if (!cancelled) setRendering(false);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : '';
          if (!msg.includes('Rendering cancelled')) {
            setError(true);
            setRendering(false);
          }
        }
      }
    }

    void drawPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, zoom, isDesktop]);

  return (
    <div className="relative flex items-center justify-center bg-white">
      <canvas ref={canvasRef} className="block bg-white" />
      {rendering && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80">
          <Loader2 className="h-5 w-5 animate-spin text-bronze" />
        </div>
      )}
      {error && (
        <div className="flex h-72 w-56 items-center justify-center p-4 text-center text-xs text-stone-muted">
          No se pudo renderizar la página {pageNumber}.
        </div>
      )}
    </div>
  );
}

export function CatalogBookModal({ open, onClose }: CatalogBookModalProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 860 : true
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [turnDir, setTurnDir] = useState<'next' | 'prev'>('next');
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 860);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);

  useEffect(() => {
    return () => {
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open || pdfDoc || loadingTaskRef.current) return;
    let cancelled = false;
    setLoadingPdf(true);
    setLoadError(null);

    const task = pdfjsLib.getDocument({ url: BRAND_INFO.catalogPdfUrl });
    loadingTaskRef.current = task;

    task.promise
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setLoadingPdf(false);
      })
      .catch(() => {
        loadingTaskRef.current = null;
        if (!cancelled) {
          setLoadError('No se pudo cargar el archivo PDF del catálogo.');
          setLoadingPdf(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, pdfDoc]);

  useEffect(() => {
    if (!open) return;
    setCurrentPage(1);
    setZoom(1);
  }, [open]);

  const step = isDesktop ? 2 : 1;

  // Align spread starts to odd pages on desktop: [1|2], [3|4], ..., [19|20]
  const leftPage = isDesktop
    ? currentPage % 2 === 0
      ? Math.max(1, currentPage - 1)
      : currentPage
    : currentPage;
  const rightPage =
    isDesktop && leftPage + 1 <= totalPages ? leftPage + 1 : null;

  const canPrev = leftPage > 1;
  const canNext = isDesktop ? leftPage + 2 <= totalPages : leftPage < totalPages;

  const goPrev = () => {
    if (!canPrev) return;
    setTurnDir('prev');
    setCurrentPage(Math.max(1, leftPage - step));
  };

  const goNext = () => {
    if (!canNext) return;
    setTurnDir('next');
    setCurrentPage(Math.min(totalPages, leftPage + step));
  };

  const jumpToPage = (pageNum: number) => {
    if (totalPages === 0) return;
    const clamped = Math.max(1, Math.min(totalPages, pageNum));
    const aligned = isDesktop
      ? clamped % 2 === 0
        ? Math.max(1, clamped - 1)
        : clamped
      : clamped;
    setTurnDir(aligned >= leftPage ? 'next' : 'prev');
    setCurrentPage(aligned);
  };

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1F1D1A]/95 text-white backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Catálogo PDF AsturHome en vista tipo libro"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-obsidian px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="h-4 w-4 shrink-0 text-bronze" />
          <span className="font-display text-base font-semibold text-white whitespace-nowrap sm:text-lg">
            {BRAND_INFO.name}
          </span>
          <span className="hidden truncate text-xs text-white/60 sm:inline">
            · Catálogo PDF (vista libro)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="hidden items-center gap-1 rounded-md border border-white/20 bg-white/10 px-1 py-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Alejar"
              className="flex h-7 w-7 items-center justify-center rounded text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="min-w-[44px] px-1 text-[11px] font-semibold tabular-nums text-white/90"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              aria-label="Acercar"
              className="flex h-7 w-7 items-center justify-center rounded text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <a
            href={BRAND_INFO.catalogPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir PDF en pestaña nueva"
            className="hidden min-h-[34px] items-center gap-1.5 rounded-md border border-white/20 px-2.5 py-1 text-xs font-medium text-white/85 transition-colors hover:border-white hover:text-white md:inline-flex"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Abrir PDF</span>
          </a>

          <a
            href={BRAND_INFO.catalogPdfUrl}
            download
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-bronze bg-bronze/20 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-bronze"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Descargar PDF</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar catálogo PDF"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/20 text-white transition-colors hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick jump to real PDF section pages */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-obsidian/90 px-4 py-2 sm:justify-center">
        {PDF_BOOKMARKS.map((bm) => {
          const isActive =
            leftPage === bm.page || (rightPage !== null && rightPage === bm.page);
          return (
            <button
              key={bm.label}
              type="button"
              onClick={() => jumpToPage(bm.page)}
              className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-bronze text-white'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {bm.label}
            </button>
          );
        })}
      </div>

      {/* Book Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-auto px-3 py-4 sm:px-14"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (delta < -50) goNext();
          if (delta > 50) goPrev();
        }}
      >
        <button
          type="button"
          onClick={goPrev}
          disabled={!canPrev || !pdfDoc}
          aria-label="Página anterior"
          className="fixed left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-obsidian/85 text-white transition-colors hover:border-bronze hover:bg-bronze disabled:opacity-25 sm:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {loadingPdf && (
          <div className="flex flex-col items-center gap-3 text-sm text-white/80">
            <Loader2 className="h-7 w-7 animate-spin text-bronze" />
            <span>Cargando catálogo PDF...</span>
          </div>
        )}

        {loadError && (
          <div className="max-w-sm rounded-xl border border-white/15 bg-obsidian p-6 text-center">
            <p className="text-sm font-semibold text-white">{loadError}</p>
            <a
              href={BRAND_INFO.catalogPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-md bg-bronze px-4 py-2 text-xs font-semibold text-white hover:bg-bronze-dark"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Abrir archivo PDF</span>
            </a>
          </div>
        )}

        {pdfDoc && !loadingPdf && !loadError && (
          <div
            key={`${leftPage}-${isDesktop ? 'd' : 'm'}`}
            className={`my-auto flex overflow-hidden rounded-md border border-white/15 bg-white shadow-2xl ${
              turnDir === 'next' ? 'book-turn-next' : 'book-turn-prev'
            }`}
          >
            <PdfPageCanvas
              pdfDoc={pdfDoc}
              pageNumber={leftPage}
              zoom={zoom}
              isDesktop={isDesktop}
            />
            {isDesktop && rightPage !== null && (
              <div className="relative border-l border-marble-line">
                {/* Subtle center book spine crease shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-black/15 via-black/5 to-transparent"
                />
                <PdfPageCanvas
                  pdfDoc={pdfDoc}
                  pageNumber={rightPage}
                  zoom={zoom}
                  isDesktop={isDesktop}
                />
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={goNext}
          disabled={!canNext || !pdfDoc}
          aria-label="Página siguiente"
          className="fixed right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-obsidian/85 text-white transition-colors hover:border-bronze hover:bg-bronze disabled:opacity-25 sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 bg-obsidian px-4 py-2.5 text-xs sm:px-6">
        <span className="hidden text-[11px] text-white/55 md:inline">
          Flechas ← → para pasar página · Esc para cerrar
        </span>

        <div className="mx-auto flex items-center gap-3 md:mx-0">
          <button
            type="button"
            onClick={goPrev}
            disabled={!canPrev || !pdfDoc}
            className="inline-flex min-h-[34px] items-center gap-1 rounded border border-white/20 px-3 py-1 font-semibold text-white hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Anterior</span>
          </button>

          <span className="min-w-[120px] text-center tabular-nums text-white/85">
            {totalPages > 0
              ? isDesktop && rightPage !== null
                ? `Págs. ${leftPage}–${rightPage} de ${totalPages}`
                : `Pág. ${leftPage} de ${totalPages}`
              : '—'}
          </span>

          <button
            type="button"
            onClick={goNext}
            disabled={!canNext || !pdfDoc}
            className="inline-flex min-h-[34px] items-center gap-1 rounded border border-white/20 px-3 py-1 font-semibold text-white hover:bg-white/10 disabled:opacity-30"
          >
            <span>Siguiente</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="hidden text-[11px] text-white/55 md:inline">
          Asturhome-catalogo.pdf
        </span>
      </div>
    </div>
  );
}
