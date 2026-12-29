import { BRAND_INFO, PriceTier } from '../data/catalog';

export interface QuoteItem {
  key: string; // productId + optional variantId
  productId: string;
  variantId?: string;
  variantLabel?: string;
  code: string;
  name: string;
  colorName: string;
  image: string;
  unitLabel: string;
  publicPrice: number;
  distributorPrice: number;
  quantity: number;
}

export function formatGs(amount: number): string {
  const rounded = Math.round(amount);
  return `Gs. ${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatNumberEs(num: number, decimals = 2): string {
  return num.toLocaleString('es-PY', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function getItemUnitPrice(item: QuoteItem, tier: PriceTier): number {
  return tier === 'distribuidor' ? item.distributorPrice : item.publicPrice;
}

export function formatIvaRate(ivaPercent: number): string {
  const safe = Number.isFinite(ivaPercent) && ivaPercent >= 0 ? ivaPercent : 0;
  return `${safe.toLocaleString('es-PY', { maximumFractionDigits: 2 })}%`;
}

export function getIvaBreakdown(
  totalWithIva: number,
  ivaPercent: number
): { baseSinIva: number; ivaAmount: number; rate: number } {
  const total = Number.isFinite(totalWithIva) && totalWithIva > 0 ? Math.round(totalWithIva) : 0;
  const rate = Number.isFinite(ivaPercent) && ivaPercent > 0 ? ivaPercent : 0;
  if (rate === 0 || total === 0) {
    return { baseSinIva: total, ivaAmount: 0, rate: 0 };
  }
  const baseSinIva = Math.round(total / (1 + rate / 100));
  return { baseSinIva, ivaAmount: total - baseSinIva, rate };
}

export function buildWhatsAppLink(message: string): string {
  return `https://wa.me/${BRAND_INFO.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('595')) return digits;
  if (digits.startsWith('09') && digits.length === 10) return `595${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 9) return `595${digits}`;
  return digits;
}

export function buildWhatsAppToClientLink(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildCatalogShareMessage(options: {
  catalogUrl: string;
  priceTier: PriceTier;
  scopeLabel: string;
  productCount: number;
  ivaPercent: number;
  customerName?: string;
}): string {
  const greeting = options.customerName?.trim()
    ? `Hola ${options.customerName.trim()}, `
    : 'Hola, ';
  const tierLabel =
    options.priceTier === 'distribuidor'
      ? 'Lista Distribuidor (compra mínima: 10 cajas)'
      : 'Lista Público';
  const ivaLabel =
    options.ivaPercent > 0
      ? `IVA ${formatIvaRate(options.ivaPercent)} incluido`
      : 'exento de IVA';

  const lines = [
    `${greeting}te compartimos el catálogo actualizado de *${BRAND_INFO.name}* (${options.scopeLabel}, ${options.productCount} ${options.productCount === 1 ? 'producto' : 'productos'}).`,
    `Precios: ${tierLabel} · ${ivaLabel}.`,
    '',
    `Ver catálogo online: ${options.catalogUrl}`,
    '',
    `Consultas y pedidos: ${BRAND_INFO.phoneDisplay} · ${BRAND_INFO.shipping}.`,
  ];
  return lines.join('\n');
}

export function buildCatalogEmailLink(options: {
  email?: string;
  subject: string;
  body: string;
}): string {
  const recipient = (options.email || '').trim();
  const params = `subject=${encodeURIComponent(options.subject)}&body=${encodeURIComponent(options.body)}`;
  return recipient ? `mailto:${encodeURIComponent(recipient)}?${params}` : `mailto:?${params}`;
}

export function buildGmailComposeLink(options: {
  email?: string;
  subject: string;
  body: string;
}): string {
  const params = new URLSearchParams();
  params.set('view', 'cm');
  params.set('fs', '1');
  if (options.email?.trim()) params.set('to', options.email.trim());
  params.set('su', options.subject);
  params.set('body', options.body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildQuoteMessage(
  items: QuoteItem[],
  tier: PriceTier,
  customer: {
    clientCode?: string;
    name: string;
    rucOrCi?: string;
    phone?: string;
    city: string;
    deliveryType: 'retiro' | 'envio';
    notes: string;
  },
  ivaPercent = 10
): string {
  const tierLabel =
    tier === 'distribuidor'
      ? 'Distribuidor (compra mínima: 10 cajas)'
      : 'Público';
  const ivaText = ivaPercent > 0 ? `IVA ${formatIvaRate(ivaPercent)} incluido` : 'exento de IVA';
  const lines: string[] = [
    `Hola AsturHome, quiero solicitar presupuesto (Lista ${tierLabel}, precios con ${ivaText}):`,
    '',
  ];

  let total = 0;
  items.forEach((item) => {
    const unitPrice = getItemUnitPrice(item, tier);
    const subtotal = unitPrice * item.quantity;
    total += subtotal;
    const variantSuffix = item.variantLabel ? ` (${item.variantLabel})` : '';
    lines.push(
      `- ${item.quantity} × ${item.name}${variantSuffix} [${item.code}] — ${formatGs(unitPrice)} / ${item.unitLabel} = ${formatGs(subtotal)}`
    );
  });

  lines.push('');
  lines.push(
    ivaPercent > 0
      ? `Total estimado (IVA ${formatIvaRate(ivaPercent)} incl.): ${formatGs(total)}`
      : `Total estimado (sin IVA): ${formatGs(total)}`
  );
  if (ivaPercent > 0) {
    const { ivaAmount } = getIvaBreakdown(total, ivaPercent);
    lines.push(`Liquidación IVA ${formatIvaRate(ivaPercent)} incluido: ${formatGs(ivaAmount)}`);
  }

  if (customer.clientCode?.trim()) lines.push(`Código de cliente: ${customer.clientCode.trim().toUpperCase()}`);
  if (customer.name.trim()) lines.push(`Nombre: ${customer.name.trim()}`);
  if (customer.rucOrCi?.trim()) lines.push(`RUC / CI: ${customer.rucOrCi.trim()}`);
  if (customer.phone?.trim()) lines.push(`Teléfono: ${customer.phone.trim()}`);
  if (customer.city.trim()) lines.push(`Ciudad / Barrio: ${customer.city.trim()}`);
  lines.push(
    `Entrega: ${customer.deliveryType === 'envio' ? 'Envío al interior / domicilio' : 'Retiro en Asunción'}`
  );
  if (customer.notes.trim()) lines.push(`Notas: ${customer.notes.trim()}`);

  return lines.join('\n');
}
