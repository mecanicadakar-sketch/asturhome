import { useState } from 'react';
import { BookOpen, Building2, Mail, MapPin, MessageCircle, Phone, Truck } from 'lucide-react';
import { BRAND_INFO, PriceTier } from '../data/catalog';
import { buildWhatsAppLink, formatGs } from '../utils/format';

interface DistributorContactProps {
  priceTier: PriceTier;
  onActivateDistributor: () => void;
  onOpenBook: () => void;
}

const PRICE_TABLE_ROWS = [
  {
    line: 'Placas PVC mármol (1,22 × 2,44 m)',
    unit: 'pieza',
    publicPrice: 179000,
    distributorPrice: 125000,
  },
  {
    line: 'Pisos autoadhesivos (1,5 mm)',
    unit: 'm²',
    publicPrice: 34000,
    distributorPrice: 29000,
  },
  {
    line: 'Paneles WPC ripado (2,9 m)',
    unit: 'tira',
    publicPrice: 51000,
    distributorPrice: 27000,
  },
  {
    line: 'Terminación WPC ancha (2,9 m)',
    unit: 'pieza',
    publicPrice: 30000,
    distributorPrice: 21000,
  },
  {
    line: 'Terminación WPC estrecha (2,9 m)',
    unit: 'pieza',
    publicPrice: 27000,
    distributorPrice: 19000,
  },
  {
    line: 'Clip de fijación WPC',
    unit: 'pieza',
    publicPrice: 1239,
    distributorPrice: 282,
  },
  {
    line: 'Pisos SPC Click (5 mm / capa 0,3 mm)',
    unit: 'm²',
    publicPrice: 91000,
    distributorPrice: 78000,
  },
  {
    line: 'Zócalo SPC (2,4 m)',
    unit: 'pieza',
    publicPrice: 54000,
    distributorPrice: 41000,
  },
  {
    line: 'Wall sticker mármol (1,20 × 3 m)',
    unit: 'pieza',
    publicPrice: 62000,
    distributorPrice: 51000,
  },
];

export function DistributorContact({
  priceTier,
  onActivateDistributor,
  onOpenBook,
}: DistributorContactProps) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [interest, setInterest] = useState('Lista distribuidor / compra mayorista');
  const [message, setMessage] = useState('');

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
              <h2 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
                Precios al público y a distribuidor
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-stone-ink">
                Trabajamos con clientes particulares, arquitectos, constructoras y revendedores en todo Paraguay. Todas las tarifas del catálogo están expresadas en guaraníes con IVA incluido.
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
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-marble-line bg-bronze-soft text-xs font-semibold text-obsidian">
                      <th className="px-4 py-3.5">Línea de producto</th>
                      <th className="px-4 py-3.5 text-right">Público c/IVA</th>
                      <th className="px-4 py-3.5 text-right">Distribuidor c/IVA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-marble-line/70">
                    {PRICE_TABLE_ROWS.map((row) => (
                      <tr key={row.line} className="hover:bg-alabaster/70">
                        <td className="px-4 py-3 text-xs font-medium text-obsidian">
                          {row.line}
                        </td>
                        <td className="px-4 py-3 text-right text-xs tabular-nums text-stone-ink">
                          {formatGs(row.publicPrice)} / {row.unit}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-bronze-dark">
                          {formatGs(row.distributorPrice)} / {row.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contacto */}
      <section id="contacto" className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-stone-muted">Atención directa</p>
              <h2 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-obsidian sm:text-4xl">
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
        </div>
      </section>
    </>
  );
}
