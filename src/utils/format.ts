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

export function buildWhatsAppLink(message: string): string {
  return `https://wa.me/${BRAND_INFO.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildQuoteMessage(
  items: QuoteItem[],
  tier: PriceTier,
  customer: {
    name: string;
    city: string;
    deliveryType: 'retiro' | 'envio';
    notes: string;
  }
): string {
  const tierLabel = tier === 'distribuidor' ? 'Distribuidor' : 'Público';
  const lines: string[] = [
    `Hola AsturHome, quiero solicitar presupuesto (Lista ${tierLabel}, precios con IVA):`,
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
  lines.push(`Total estimado con IVA: ${formatGs(total)}`);

  if (customer.name.trim()) lines.push(`Nombre: ${customer.name.trim()}`);
  if (customer.city.trim()) lines.push(`Ciudad / Barrio: ${customer.city.trim()}`);
  lines.push(
    `Entrega: ${customer.deliveryType === 'envio' ? 'Envío al interior / domicilio' : 'Retiro en Asunción'}`
  );
  if (customer.notes.trim()) lines.push(`Notas: ${customer.notes.trim()}`);

  return lines.join('\n');
}
