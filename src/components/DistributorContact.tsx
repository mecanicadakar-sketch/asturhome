import { useMemo, useState } from 'react';
import { BookOpen, Building2, Mail, MapPin, MessageCircle, Phone, Search, Truck } from 'lucide-react';
import { BRAND_INFO, PriceTier, Product, getAvailableCategories } from '../data/catalog';
import { buildWhatsAppLink, formatGs, formatIvaRate } from '../utils/format';
import { ScrollToTopButton } from './ScrollToTopButton';

interface DistributorContactProps {
  products: Product[];
  priceTier: PriceTier;
  ivaPercent?: number;
  onActivateDistributor: () => void;
  onOpenBook: () => void;
}

interface PriceListRow {
  key: string;
  code: string;
  name: string;
  meta: string;
  categoryId: Product['category'];
  categoryLabel: string;
  unit: string;
  publicPrice: number;
  distributorPrice: number;
}

export function DistributorContact({
  products,
  priceTier,
  ivaPercent = 10,
  onActivateDistributor,
  onOpenBook,
}: DistributorContactProps) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [interest, setInterest] = useState('Lista distribuidor / compra mayorista');
  const [message, setMessage] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [tableCategory, setTableCategory] = useState('todos');
  const availableCategories = useMemo(
    () => getAvailableCategories(products),
    [products]
  );

  const priceRows = useMemo<PriceListRow[]>(() => {
    const rows: PriceListRow[] = [];
    products.forEach((product) => {
      if (product.variants && product.variants.length > 0) {
        product.variants.forEach((variant) => {
          rows.push({
            key: `${product.id}__${variant.id}`,
            code: product.code,
            name: `${product.name} — ${variant.label}`,
            meta: product.measures,
            categoryId: product.category,
            categoryLabel: product.categoryLabel,
            unit: variant.unitLabel,
            publicPrice: variant.publicPrice,
            distributorPrice: variant.distributorPrice,
          });
        });
      } else {
        rows.push({
          key: product.id,
          code: product.code,
          name: product.name,
          meta: product.colorName ? `${product.colorName} · ${product.measures}` : product.measures,
          categoryId: product.category,
          categoryLabel: product.categoryLabel,
          unit: product.unitLabel,
          publicPrice: product.publicPrice,
          distributorPrice: product.distributorPrice,
        });
      }
    });
    return rows;
  }, [products]);

  const filteredPriceRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return priceRows.filter((row) => {
      if (tableCategory !== 'todos' && row.categoryId !== tableCategory) return false;
      if (!q) return true;
      return [row.code, row.name, row.meta, row.categoryLabel].join(' ').toLowerCase().includes(q);
    });
  }, [priceRows, tableSearch, tableCategory]);

  const compiledQuery = [
    `Hola AsturHome, les escribo desde la web.`,
    `Motivo: ${interest}`,
    name.trim() ? `Nombre / Empresa: ${name.trim()}` : '',
    city.trim() ? `Ciudad: ${city.trim()}` : '',
    message.trim() ? `Consulta: ${message.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <>
      {/* Distribuidores & Lista comparativa de precios */}
      <section
        id="distribuidores"
        className="border-b border-marble-line bg-alabaster py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-bronze">Profesionales y comercios</p>
              <h2 className="title-float mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
                Precios al público y a distribuidor
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-stone-ink">
                Trabajamos con clientes particulares, arquitectos, constructoras y revendedores en todo Paraguay. Todas las tarifas del catálogo están expresadas en guaraníes{' '}
                {ivaPercent > 0 ? `con IVA ${formatIvaRate(ivaPercent)} incluido.` : 'exentas de IVA.'}
              </p>
              <p className="mt-3 rounded-md border border-bronze/35 bg-bronze-soft px-3.5 py-2.5 text-xs font-semibold text-obsidian">
                Lista Distribuidor: compra mínima de 10 cajas.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onActivateDistributor}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-obsidian px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
                >
                  {priceTier === 'distribuidor'
                    ? 'Viendo lista distribuidor'
                    : 'Ver catálogo como distribuidor'}
                </button>
                <button
                  type="button"
                  onClick={onOpenBook}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-obsidian/20 bg-white px-5 py-2.5 text-sm font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Ver catálogo PDF</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-marble-line bg-white lg:col-span-7">
              <div className="flex flex-col gap-2.5 border-b border-marble-line bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-semibold text-obsidian whitespace-nowrap">
                  Lista completa{' '}
                  <span className="font-normal tabular-nums text-stone-muted">
                    ({filteredPriceRows.length} de {priceRows.length} ítems)
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                  <div className="relative flex-1 sm:w-48">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-muted" />
                    <input
                      type="search"
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Buscar ítem..."
                      aria-label="Buscar producto en lista de precios"
                      className="h-8 w-full rounded-md border border-marble-line bg-alabaster pl-8 pr-2.5 text-xs text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                    />
                  </div>
                  <select
                    value={tableCategory}
                    onChange={(e) => setTableCategory(e.target.value)}
                    aria-label="Filtrar lista de precios por categoría"
                    className="h-8 rounded-md border border-marble-line bg-alabaster px-2 text-xs text-obsidian focus:border-bronze focus:outline-none"
                  >
                    <option value="todos">Todas</option>
                    {availableCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="max-h-[480px] overflow-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-marble-line bg-bronze-soft text-xs font-semibold text-obsidian">
                      <th className="px-4 py-3">Código / Producto</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">
                        Público {ivaPercent > 0 ? `(IVA ${formatIvaRate(ivaPercent)})` : '(s/IVA)'}
                      </th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">
                        Distribuidor {ivaPercent > 0 ? `(IVA ${formatIvaRate(ivaPercent)})` : '(s/IVA)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-marble-line/70">
                    {filteredPriceRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-8 text-center text-xs text-stone-muted"
                        >
                          No se encontraron productos con ese filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredPriceRows.map((row) => (
                        <tr key={row.key} className="hover:bg-alabaster/70">
                          <td className="px-4 py-2.5">
                            <p className="text-xs font-medium text-obsidian">{row.name}</p>
                            <p className="text-[11px] text-stone-muted">
                              {row.code} · {row.meta}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-ink whitespace-nowrap">
                            {formatGs(row.publicPrice)} / {row.unit}
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums text-bronze-dark whitespace-nowrap">
                            {formatGs(row.distributorPrice)} / {row.unit}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <ScrollToTopButton />
        </div>
      </section>

      {/* Contacto */}
      <section id="contacto" className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-stone-muted">Atención directa</p>
              <h2 className="title-float mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
                Contactanos desde cualquier punto del país
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-ink">
                Consultanos stock disponible, envíos al interior, asesoramiento técnico o listas mayoristas directamente por WhatsApp o correo electrónico.
              </p>

              <dl className="mt-8 space-y-4 border-t border-marble-line pt-6 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
                  <div>
                    <dt className="text-xs text-stone-muted">Teléfono y WhatsApp</dt>
                    <dd className="font-semibold tabular-nums text-obsidian">
                      <a
                        href={`tel:${BRAND_INFO.phoneDisplay.replace(/\s+/g, '')}`}
                        className="hover:text-bronze"
                      >
                        {BRAND_INFO.phoneDisplay}
                      </a>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
                  <div>
                    <dt className="text-xs text-stone-muted">Correo electrónico</dt>
                    <dd className="font-semibold text-obsidian">
                      <a
                        href={`mailto:${BRAND_INFO.email}`}
                        className="hover:text-bronze"
                      >
                        {BRAND_INFO.email}
                      </a>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
                  <div>
                    <dt className="text-xs text-stone-muted">Ubicación</dt>
                    <dd className="font-semibold text-obsidian">Casa Central: {BRAND_INFO.location}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
                  <div>
                    <dt className="text-xs text-stone-muted">Sucursales</dt>
                    <dd className="font-semibold text-obsidian">{BRAND_INFO.branches}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-bronze" />
                  <div>
                    <dt className="text-xs text-stone-muted">Cobertura</dt>
                    <dd className="font-semibold text-obsidian">{BRAND_INFO.shipping}</dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-marble-line bg-alabaster p-6 sm:p-8 lg:col-span-7">
              <h3 className="text-lg font-semibold text-obsidian">Envianos tu consulta</h3>
              <p className="mt-1 text-xs text-stone-muted">
                Completá los datos y se abrirá un mensaje listo para enviar a nuestro WhatsApp oficial.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="text-xs font-medium text-obsidian">
                    Nombre o empresa
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. María Gómez"
                    className="mt-1 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-city" className="text-xs font-medium text-obsidian">
                    Ciudad
                  </label>
                  <input
                    id="contact-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ej. Asunción"
                    className="mt-1 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="contact-interest" className="text-xs font-medium text-obsidian">
                  Motivo de consulta
                </label>
                <select
                  id="contact-interest"
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                  className="mt-1 h-11 w-full rounded-md border border-marble-line bg-white px-3 text-sm text-obsidian focus:border-bronze focus:outline-none"
                >
                  <option>Lista distribuidor / compra mayorista</option>
                  <option>Presupuesto para vivienda o local</option>
                  <option>Placas PVC mármol / Wall sticker</option>
                  <option>Pisos SPC / Pisos autoadhesivos</option>
                  <option>Paneles WPC ripado y terminaciones</option>
                  <option>Envíos al interior del país</option>
                </select>
              </div>

              <div className="mt-4">
                <label htmlFor="contact-msg" className="text-xs font-medium text-obsidian">
                  Mensaje
                </label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Contanos qué ambiente querés renovar, medidas aproximadas o consulta de stock..."
                  className="mt-1 w-full rounded-md border border-marble-line bg-white px-3 py-2.5 text-sm text-obsidian placeholder:text-stone-muted focus:border-bronze focus:outline-none"
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={buildWhatsAppLink(compiledQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md bg-obsidian px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bronze whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Enviar por WhatsApp</span>
                </a>
                <a
                  href={`mailto:${BRAND_INFO.email}?subject=${encodeURIComponent(
                    `Consulta AsturHome — ${interest}`
                  )}&body=${encodeURIComponent(compiledQuery)}`}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md border border-obsidian/20 bg-white px-5 py-2.5 text-sm font-semibold text-obsidian transition-colors hover:border-bronze hover:text-bronze whitespace-nowrap shrink-0"
                >
                  <Mail className="h-4 w-4" />
                  <span>Enviar por correo</span>
                </a>
              </div>
            </div>
          </div>

          <ScrollToTopButton prominent className="mt-12" />
        </div>
      </section>
    </>
  );
}
