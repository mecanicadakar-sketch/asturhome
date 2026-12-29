import { ChangeEvent, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, ImagePlus, Loader2, ScanBarcode, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  onDetected: (code: string) => void;
}

const SUPPORTED_FORMATS: Html5QrcodeSupportedFormats[] = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
];

export function BarcodeScannerModal({
  open,
  title = 'Escanear código de barras o QR',
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const containerId = `ah-barcode-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [readingFile, setReadingFile] = useState(false);

  useEffect(() => {
    if (!open) return;
    handledRef.current = false;
    setCameraError(null);
    setStarting(true);

    let cancelled = false;
    const scanner = new Html5Qrcode(containerId, {
      formatsToSupport: SUPPORTED_FORMATS,
      verbose: false,
    });
    scannerRef.current = scanner;

    const stopSafely = async () => {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
      } catch {
        // Ignore stop errors during teardown
      }
      try {
        scanner.clear();
      } catch {
        // Ignore clear errors during teardown
      }
    };

    const startCamera = async () => {
      try {
        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (viewW, viewH) => {
              const width = Math.min(Math.floor(viewW * 0.8), 280);
              const height = Math.min(Math.floor(viewH * 0.5), 160);
              return { width: Math.max(width, 180), height: Math.max(height, 100) };
            },
          },
          (decodedText) => {
            if (handledRef.current || cancelled) return;
            const cleaned = decodedText.trim().slice(0, 40);
            if (!cleaned) return;
            handledRef.current = true;
            void stopSafely().then(() => {
              onDetected(cleaned);
            });
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
        if (!cancelled) setStarting(false);
      } catch (err) {
        if (cancelled) return;
        setStarting(false);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')) {
          setCameraError('No se otorgó permiso para usar la cámara. Permití el acceso en tu navegador o subí una foto del código.');
        } else if (msg.toLowerCase().includes('notfound') || msg.toLowerCase().includes('no camera')) {
          setCameraError('No se detectó una cámara disponible. Podés usar un lector USB/Bluetooth o subir una foto del código.');
        } else {
          setCameraError('No se pudo iniciar la cámara. Podés subir una foto del código o escribirlo manualmente.');
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      scannerRef.current = null;
      void stopSafely();
    };
  }, [open, containerId, onDetected]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !scannerRef.current) return;
    setReadingFile(true);
    setCameraError(null);
    try {
      const result = await scannerRef.current.scanFile(file, false);
      const cleaned = result.trim().slice(0, 40);
      if (cleaned) {
        handledRef.current = true;
        onDetected(cleaned);
      } else {
        setCameraError('No se detectó ningún código legible en la imagen.');
      }
    } catch {
      setCameraError('No se encontró un código de barras o QR legible en esa foto.');
    } finally {
      setReadingFile(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-obsidian/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-marble-line px-5 py-4">
          <div className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5 text-bronze" />
            <h3 className="text-sm font-semibold text-obsidian">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar escáner"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-marble-line text-obsidian hover:bg-alabaster"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="relative overflow-hidden rounded-lg border border-marble-line bg-obsidian">
            <div id={containerId} className="min-h-[240px] w-full" />

            {starting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-obsidian/90 text-white">
                <Loader2 className="h-6 w-6 animate-spin text-bronze" />
                <p className="text-xs font-medium">Activando cámara...</p>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-obsidian/95 p-5 text-center text-white">
                <Camera className="h-7 w-7 text-bronze" />
                <p className="text-xs leading-relaxed text-white/85">{cameraError}</p>
              </div>
            )}
          </div>

          <p className="mt-3 text-center text-xs text-stone-muted">
            Apuntá la cámara al código de barras (EAN, UPC, Code 128) o QR. También podés usar un lector USB/Bluetooth directo en el campo de código.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={readingFile}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-marble-line bg-alabaster px-3.5 py-1.5 text-xs font-semibold text-obsidian transition-colors hover:border-bronze disabled:opacity-60"
            >
              {readingFile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              <span>Subir o tomar foto</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-md bg-obsidian px-4 py-1.5 text-xs font-semibold text-white hover:bg-bronze"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
