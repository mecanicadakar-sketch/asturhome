import { jsPDF } from 'jspdf';
import { BRAND_INFO, PriceTier } from '../data/catalog';
import {
  QuoteItem,
  formatGs,
  formatIvaRate,
  getItemUnitPrice,
  getIvaBreakdown,
} from './format';

export interface QuoteCustomerInfo {
  clientCode?: string;
  name: string;
  rucOrCi?: string;
  phone?: string;
  city: string;
  deliveryType: 'retiro' | 'envio';
  notes: string;
}

interface LoadedBanner {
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

function loadBannerDataUrl(src: string): Promise<LoadedBanner | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 1200;
        canvas.height = img.naturalHeight || 400;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
          aspectRatio: canvas.width / canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateQuotePdf(
  items: QuoteItem[],
  priceTier: PriceTier,
  customer: QuoteCustomerInfo,
  ivaPercent = 10
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const footerLimitY = pageHeight - 20;

  const now = new Date();
  const dateDisplay = now.toLocaleDateString('es-PY', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const refCode = `AH-${now.getFullYear().toString().slice(-2)}${String(
    now.getMonth() + 1
  ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(
    now.getHours()
  ).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

  const tierLabel = priceTier === 'distribuidor' ? 'Lista Distribuidor' : 'Lista Público';

  // Full-width top AsturHome banner (logo + wood slats & marble)
  const banner = await loadBannerDataUrl(BRAND_INFO.bannerImage);
  let cursorY = 12;

  if (banner) {
    // Keep crisp height proportional while spanning full width of page header
    const maxBannerHeight = 36;
    const targetWidth = pageWidth;
    const computedHeight = targetWidth / banner.aspectRatio;
    const drawHeight = Math.min(computedHeight, maxBannerHeight);
    const drawWidth = drawHeight * banner.aspectRatio;
    // Center crop cleanly to full width if wider than A4 ratio, else fit full width
    if (drawWidth >= pageWidth) {
      const offsetX = (pageWidth - drawWidth) / 2;
      doc.addImage(banner.dataUrl, 'JPEG', offsetX, 0, drawWidth, drawHeight);
      cursorY = drawHeight + 8;
    } else {
      doc.addImage(banner.dataUrl, 'JPEG', 0, 0, targetWidth, computedHeight);
      cursorY = computedHeight + 8;
    }
    doc.setDrawColor(...COLORS.bronze);
    doc.setLineWidth(0.7);
    doc.line(0, cursorY - 8, pageWidth, cursorY - 8);
  } else {
    // Fallback typographic brand header
    doc.setFillColor(...COLORS.obsidian);
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(BRAND_INFO.name, marginX, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(230, 226, 218);
    doc.text(`${BRAND_INFO.location} · ${BRAND_INFO.shipping}`, pageWidth - marginX, 16, {
      align: 'right',
    });
    cursorY = 34;
  }

  // Document Title & Reference Meta
  doc.setTextColor(...COLORS.obsidian);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Presupuesto de Materiales', marginX, cursorY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.stoneInk);
  doc.text(
    `Referencia: ${refCode}   ·   Fecha: ${dateDisplay}`,
    marginX,
    cursorY + 10
  );

  // Price Tier Callout Box (right)
  const badgeW = 62;
  const isDistributorTier = priceTier === 'distribuidor';
  const badgeH = isDistributorTier ? 17.5 : 14;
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
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.stoneInk);
  doc.text(
    ivaPercent > 0
      ? `Precios en Gs. con IVA ${formatIvaRate(ivaPercent)} incluido`
      : 'Precios en Gs. exentos de IVA',
    badgeX + badgeW / 2,
    cursorY + 8.5,
    {
      align: 'center',
    }
  );
  if (isDistributorTier) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.bronze);
    doc.text('Compra mínima: 10 cajas', badgeX + badgeW / 2, cursorY + 13, {
      align: 'center',
    });
  }

  cursorY += isDistributorTier ? 20.5 : 18;

  // Customer info block
  const hasCustomerDetails =
    Boolean(customer.clientCode?.trim()) ||
    Boolean(customer.name.trim()) ||
    Boolean(customer.rucOrCi?.trim()) ||
    Boolean(customer.phone?.trim()) ||
    Boolean(customer.city.trim()) ||
    Boolean(customer.notes.trim());

  const hasExtraIdentityLine =
    Boolean(customer.clientCode?.trim()) ||
    Boolean(customer.rucOrCi?.trim()) ||
    Boolean(customer.phone?.trim());

  const deliveryLabel =
    customer.deliveryType === 'envio'
      ? 'Envío al interior / domicilio'
      : 'Retiro en Asunción';

  const noteLines = customer.notes.trim()
    ? doc.splitTextToSize(`Notas: ${customer.notes.trim()}`, contentWidth - 10)
    : [];
  const boxHeight =
    (hasCustomerDetails ? 18 + (hasExtraIdentityLine ? 4.5 : 0) : 11) +
    noteLines.length * 4;

  doc.setFillColor(...COLORS.alabaster);
  doc.setDrawColor(...COLORS.line);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.obsidian);
  doc.text('Datos del presupuesto', marginX + 5, cursorY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.stoneInk);

  if (hasCustomerDetails) {
    let rowY = cursorY + 11;
    if (hasExtraIdentityLine) {
      const metaParts: string[] = [];
      if (customer.clientCode?.trim()) {
        metaParts.push(`Código cliente: ${customer.clientCode.trim().toUpperCase()}`);
      }
      if (customer.rucOrCi?.trim()) {
        metaParts.push(`RUC / CI: ${customer.rucOrCi.trim()}`);
      }
      if (customer.phone?.trim()) {
        metaParts.push(`Tel.: ${customer.phone.trim()}`);
      }
      doc.setFont('helvetica', 'bold');
      doc.text(metaParts.join('   ·   '), marginX + 5, rowY);
      doc.setFont('helvetica', 'normal');
      rowY += 4.5;
    }

    const leftText = customer.name.trim()
      ? `Cliente / Empresa: ${customer.name.trim()}`
      : 'Cliente / Empresa: No especificado';
    const rightText = customer.city.trim()
      ? `Ciudad / Barrio: ${customer.city.trim()}`
      : 'Ciudad / Barrio: No especificado';
    doc.text(leftText, marginX + 5, rowY);
    doc.text(rightText, pageWidth / 2, rowY);
    rowY += 4.5;
    doc.text(`Modalidad de entrega: ${deliveryLabel}`, marginX + 5, rowY);
    if (noteLines.length > 0) {
      doc.text(noteLines, marginX + 5, rowY + 4.5);
    }
  } else {
    doc.text(`Modalidad de entrega: ${deliveryLabel}`, pageWidth - marginX - 5, cursorY + 5.5, {
      align: 'right',
    });
  }

  cursorY += boxHeight + 8;

  // Table Columns Geometry
  const colCodeX = marginX + 2.5;
  const colNameX = marginX + 24;
  const colNameMaxW = 76;
  const colQtyX = marginX + 112;
  const colUnitPriceX = marginX + 148;
  const colSubtotalX = pageWidth - marginX - 2.5;

  const drawTableHeader = (y: number): number => {
    doc.setFillColor(...COLORS.obsidian);
    doc.rect(marginX, y, contentWidth, 8.5, 'F');
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Código', colCodeX, y + 5.7);
    doc.text('Producto / acabado', colNameX, y + 5.7);
    doc.text('Cant.', colQtyX, y + 5.7, { align: 'right' });
    doc.text('Precio unit.', colUnitPriceX, y + 5.7, { align: 'right' });
    doc.text('Subtotal', colSubtotalX, y + 5.7, { align: 'right' });
    return y + 8.5;
  };

  cursorY = drawTableHeader(cursorY);

  let grandTotal = 0;

  items.forEach((item, index) => {
    const unitPrice = getItemUnitPrice(item, priceTier);
    const subtotal = unitPrice * item.quantity;
    grandTotal += subtotal;

    const variantSuffix = item.variantLabel ? ` (${item.variantLabel})` : '';
    const displayName = `${item.name}${variantSuffix}`;
    const wrappedName = doc.splitTextToSize(displayName, colNameMaxW) as string[];
    const rowHeight = Math.max(10, wrappedName.length * 4 + 4.5);

    if (cursorY + rowHeight > footerLimitY - 22) {
      doc.addPage();
      cursorY = 16;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.obsidian);
      doc.text(`${BRAND_INFO.name} — Presupuesto ${refCode} (cont.)`, marginX, cursorY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.stoneMuted);
      doc.text(tierLabel, pageWidth - marginX, cursorY, { align: 'right' });
      cursorY += 5;
      cursorY = drawTableHeader(cursorY);
    }

    if (index % 2 === 1) {
      doc.setFillColor(...COLORS.alabaster);
      doc.rect(marginX, cursorY, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(...COLORS.line);
    doc.setLineWidth(0.2);
    doc.line(marginX, cursorY + rowHeight, pageWidth - marginX, cursorY + rowHeight);

    const textY = cursorY + 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.stoneMuted);
    doc.text(item.code, colCodeX, textY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.obsidian);
    doc.text(wrappedName, colNameX, textY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.stoneInk);
    doc.text(`${item.quantity} ${item.unitLabel}`, colQtyX, textY, { align: 'right' });
    doc.text(formatGs(unitPrice), colUnitPriceX, textY, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.obsidian);
    doc.text(formatGs(subtotal), colSubtotalX, textY, { align: 'right' });

    cursorY += rowHeight;
  });

  // Total summary block
  if (cursorY + 34 > footerLimitY) {
    doc.addPage();
    cursorY = 20;
  }

  cursorY += 6;
  const totalBoxW = 92;
  const totalBoxX = pageWidth - marginX - totalBoxW;

  const { ivaAmount } = getIvaBreakdown(grandTotal, ivaPercent);
  const totalBoxHeight = ivaPercent > 0 ? 22 : 18;

  doc.setFillColor(...COLORS.bronzeSoft);
  doc.setDrawColor(...COLORS.bronze);
  doc.setLineWidth(0.45);
  doc.roundedRect(totalBoxX, cursorY, totalBoxW, totalBoxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.stoneInk);
  doc.text(
    ivaPercent > 0
      ? `TOTAL ESTIMADO (IVA ${formatIvaRate(ivaPercent)} incl.)`
      : 'TOTAL ESTIMADO (sin IVA)',
    totalBoxX + 5,
    cursorY + 6.2
  );

  doc.setFontSize(14);
  doc.setTextColor(...COLORS.obsidian);
  doc.text(formatGs(grandTotal), totalBoxX + totalBoxW - 5, cursorY + 13.5, {
    align: 'right',
  });

  if (ivaPercent > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.stoneMuted);
    doc.text(
      `Liquidación IVA ${formatIvaRate(ivaPercent)} incluido: ${formatGs(ivaAmount)}`,
      totalBoxX + totalBoxW - 5,
      cursorY + 18.8,
      { align: 'right' }
    );
  }

  // Item count & validity note on the left of total box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.stoneMuted);
  doc.text(
    `Ítems en lista: ${items.length} ${items.length === 1 ? 'producto' : 'productos'}`,
    marginX,
    cursorY + 5.5
  );
  doc.text(
    'Presupuesto orientativo sujeto a confirmación de stock y costo de envío.',
    marginX,
    cursorY + 10.5,
    { maxWidth: contentWidth - totalBoxW - 8 }
  );

  cursorY += 26;

  // Footer note box
  doc.setDrawColor(...COLORS.line);
  doc.setLineWidth(0.25);
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.stoneInk);
  doc.text(
    `Para confirmar este presupuesto o consultar sobre instalación y envíos al interior, escribinos por WhatsApp al ${BRAND_INFO.phoneDisplay} o por correo a ${BRAND_INFO.email}.`,
    marginX,
    cursorY + 5.5,
    { maxWidth: contentWidth }
  );

  // Page footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.line);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.stoneMuted);
    doc.text(
      `${BRAND_INFO.email}  ·  ${BRAND_INFO.phoneDisplay}  ·  ${BRAND_INFO.location}  ·  ${BRAND_INFO.shipping}`,
      marginX,
      pageHeight - 8.5
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  doc.save(`Presupuesto-AsturHome-${isoDate}.pdf`);
}
