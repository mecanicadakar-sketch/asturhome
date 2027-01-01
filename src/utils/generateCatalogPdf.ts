import { jsPDF } from 'jspdf';
import { BRAND_INFO, PriceTier, Product } from '../data/catalog';
import { formatGs, formatIvaRate } from './format';

interface LoadedImage {
  dataUrl: string;
  aspectRatio: number;
}

const COLORS = {
  obsidian: [24, 23, 21] as const,
  stoneInk: [87, 82, 74] as const,
  stoneMuted: [120, 114, 103] as const,
  alabaster: [248, 247, 244] as const,
  line: [230, 226, 218] as const,
  bronze: [150, 106, 36] as const,
  bronzeSoft: [246, 240, 228] as const,
  white: [255, 255, 255] as const,
};

function loadImageDataUrl(src: string, maxDim = 240): Promise<LoadedImage | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const natW = img.naturalWidth || maxDim;
        const natH = img.naturalHeight || maxDim;
        const scale = Math.min(1, maxDim / Math.max(natW, natH));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(natW * scale));
        canvas.height = Math.max(1, Math.round(natH * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.85),
          aspectRatio: canvas.width / canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export interface GenerateCatalogPdfOptions {
  products: Product[];
  priceTier: PriceTier;
  ivaPercent: number;
  scopeLabel?: string;
  customerName?: string;
}

export async function generateCatalogPdf(
  options: GenerateCatalogPdfOptions
): Promise<{ blob: Blob; filename: string }> {
  const {
    products,
    priceTier,
    ivaPercent,
    scopeLabel = 'Catálogo completo',
    customerName,
  } = options;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const footerLimitY = pageHeight - 18;

  const now = new Date();
  const dateDisplay = now.toLocaleDateString('es-PY', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const isDistributor = priceTier === 'distribuidor';
  const tierLabel = isDistributor ? 'Lista Distribuidor' : 'Lista Público';
  const ivaLabel =
    ivaPercent > 0
      ? `IVA ${formatIvaRate(ivaPercent)} incluido`
      : 'Exento de IVA';

  // Load banner + product thumbnails in parallel (capped to keep PDF responsive)
  const [banner, ...thumbs] = await Promise.all([
    loadImageDataUrl(BRAND_INFO.bannerImage, 1200),
    ...products.map((p) => loadImageDataUrl(p.images[0]?.src || '', 200)),
  ]);

  let cursorY = 12;

  if (banner) {
    const maxBannerHeight = 34;
    const computedHeight = pageWidth / banner.aspectRatio;
    const drawHeight = Math.min(computedHeight, maxBannerHeight);
    const drawWidth = drawHeight * banner.aspectRatio;
    let finalBannerHeight = drawHeight;
    if (drawWidth >= pageWidth) {
      const offsetX = (pageWidth - drawWidth) / 2;
      doc.addImage(banner.dataUrl, 'JPEG', offsetX, 0, drawWidth, drawHeight);
    } else {
      finalBannerHeight = computedHeight;
      doc.addImage(banner.dataUrl, 'JPEG', 0, 0, pageWidth, computedHeight);
    }
    cursorY = finalBannerHeight + 8;
    doc.setDrawColor(...COLORS.bronze);
    doc.setLineWidth(0.7);
    doc.line(0, finalBannerHeight, pageWidth, finalBannerHeight);
  } else {
    doc.setFillColor(...COLORS.obsidian);
    doc.rect(0, 0, pageWidth, 24, 'F');
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(BRAND_INFO.name, marginX, 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(230, 226, 218);
    doc.text(`${BRAND_INFO.location} · ${BRAND_INFO.shipping}`, pageWidth - marginX, 15, {
      align: 'right',
    });
    cursorY = 32;
  }

  // Title & Metadata
  doc.setTextColor(...COLORS.obsidian);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Catálogo de Productos', marginX, cursorY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.stoneInk);
  const subParts = [scopeLabel, `${products.length} ${products.length === 1 ? 'producto' : 'productos'}`, dateDisplay];
  doc.text(subParts.join('  ·  '), marginX, cursorY + 10);

  if (customerName?.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.obsidian);
    doc.text(`Preparado para: ${customerName.trim()}`, marginX, cursorY + 15.5);
  }

  // Price Tier Callout
  const badgeW = 64;
  const badgeH = isDistributor ? 17.5 : 14;
  const badgeX = pageWidth - marginX - badgeW;
  doc.setFillColor(...COLORS.bronzeSoft);
  doc.setDrawColor(...COLORS.bronze);
  doc.setLineWidth(0.35);
  doc.roundedRect(badgeX, cursorY - 2, badgeW, badgeH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.obsidian);
  doc.text(tierLabel, badgeX + badgeW / 2, cursorY + 3.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...COLORS.stoneInk);
  doc.text(`Precios en Gs. · ${ivaLabel}`, badgeX + badgeW / 2, cursorY + 8.5, {
    align: 'center',
  });

  if (isDistributor) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.bronze);
    doc.text('Compra mínima: 10 cajas', badgeX + badgeW / 2, cursorY + 13, {
      align: 'center',
    });
  }

  cursorY += Math.max(isDistributor ? 21 : 18, customerName?.trim() ? 20 : 18);

  // Group products by category preserving order
  const groups = new Map<string, { label: string; items: Array<{ product: Product; thumb: LoadedImage | null }> }>();
  products.forEach((product, idx) => {
    const key = product.category || 'otros';
    const existing = groups.get(key) || {
      label: product.categoryLabel || key,
      items: [],
    };
    existing.items.push({ product, thumb: thumbs[idx] || null });
    groups.set(key, existing);
  });

  const rowHeight = 20;
  const thumbSize = 14;

  const drawContinuationHeader = () => {
    doc.addPage();
    cursorY = 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.obsidian);
    doc.text(`${BRAND_INFO.name} — Catálogo de Productos`, marginX, cursorY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.stoneMuted);
    doc.text(`${tierLabel} · ${ivaLabel}`, pageWidth - marginX, cursorY, { align: 'right' });
    doc.setDrawColor(...COLORS.bronze);
    doc.setLineWidth(0.4);
    doc.line(marginX, cursorY + 2.5, pageWidth - marginX, cursorY + 2.5);
    cursorY += 7;
  };

  const drawCategoryHeader = (label: string) => {
    if (cursorY + 10 + rowHeight > footerLimitY) {
      drawContinuationHeader();
    }
    doc.setFillColor(...COLORS.obsidian);
    doc.rect(marginX, cursorY, contentWidth, 7.5, 'F');
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(label.toUpperCase(), marginX + 3, cursorY + 5.1);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(230, 226, 218);
    doc.text(`Precio (${tierLabel})`, pageWidth - marginX - 3, cursorY + 5.1, {
      align: 'right',
    });
    cursorY += 7.5;
  };

  groups.forEach((group) => {
    drawCategoryHeader(group.label);

    group.items.forEach(({ product, thumb }, idx) => {
      if (cursorY + rowHeight > footerLimitY) {
        drawContinuationHeader();
        drawCategoryHeader(`${group.label} (cont.)`);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(...COLORS.alabaster);
        doc.rect(marginX, cursorY, contentWidth, rowHeight, 'F');
      }

      doc.setDrawColor(...COLORS.line);
      doc.setLineWidth(0.2);
      doc.line(marginX, cursorY + rowHeight, pageWidth - marginX, cursorY + rowHeight);

      // Thumbnail box
      const imgX = marginX + 2.5;
      const imgY = cursorY + (rowHeight - thumbSize) / 2;
      doc.setFillColor(...COLORS.white);
      doc.setDrawColor(...COLORS.line);
      doc.rect(imgX, imgY, thumbSize, thumbSize, 'FD');

      if (thumb) {
        let w = thumbSize;
        let h = thumbSize;
        if (thumb.aspectRatio > 1) {
          h = thumbSize / thumb.aspectRatio;
        } else {
          w = thumbSize * thumb.aspectRatio;
        }
        const ox = imgX + (thumbSize - w) / 2;
        const oy = imgY + (thumbSize - h) / 2;
        doc.addImage(thumb.dataUrl, 'JPEG', ox, oy, w, h);
      } else {
        doc.setFontSize(6);
        doc.setTextColor(...COLORS.stoneMuted);
        doc.text(product.code.slice(0, 6), imgX + thumbSize / 2, imgY + thumbSize / 2 + 1, {
          align: 'center',
        });
      }

      // Details column
      const textX = imgX + thumbSize + 4;
      const maxTextW = contentWidth - (textX - marginX) - 46;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...COLORS.obsidian);
      const titleLine = doc.splitTextToSize(product.name, maxTextW)[0] || product.name;
      doc.text(titleLine, textX, cursorY + 6.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...COLORS.stoneMuted);
      const meta1 = [`Código: ${product.code}`, product.colorName ? `Color: ${product.colorName}` : '']
        .filter(Boolean)
        .join('  ·  ');
      doc.text(doc.splitTextToSize(meta1, maxTextW)[0] || meta1, textX, cursorY + 11.2);

      const meta2 = [product.measures, product.thickness ? `Esp.: ${product.thickness}` : '']
        .filter(Boolean)
        .join('  ·  ');
      if (meta2) {
        doc.setTextColor(...COLORS.stoneInk);
        doc.text(doc.splitTextToSize(meta2, maxTextW)[0] || meta2, textX, cursorY + 15.6);
      }

      // Price column
      const price = isDistributor ? product.distributorPrice : product.publicPrice;
      const priceRightX = pageWidth - marginX - 3;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...COLORS.obsidian);
      doc.text(formatGs(price), priceRightX, cursorY + 9.2, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...COLORS.stoneMuted);
      doc.text(`por ${product.unitLabel}`, priceRightX, cursorY + 13.8, {
        align: 'right',
      });

      cursorY += rowHeight;
    });

    cursorY += 4.5;
  });

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.line);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.stoneMuted);
    doc.text(
      `${BRAND_INFO.email}  ·  ${BRAND_INFO.phoneDisplay}  ·  ${BRAND_INFO.location}  ·  ${BRAND_INFO.shipping}`,
      marginX,
      pageHeight - 7.8
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 7.8, {
      align: 'right',
    });
  }

  const tierSlug = isDistributor ? 'Distribuidor' : 'Publico';
  const filename = `Catalogo-AsturHome-${tierSlug}-${isoDate}.pdf`;
  const blob = doc.output('blob');
  doc.save(filename);
  return { blob, filename };
}
