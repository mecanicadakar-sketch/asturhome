export type PriceTier = 'publico' | 'distribuidor';

export type BuiltInCategoryId =
  | 'placas-pvc'
  | 'pisos-autoadhesivos'
  | 'paneles-wpc'
  | 'terminaciones-wpc'
  | 'accesorios-wpc'
  | 'pisos-spc'
  | 'zocalo-spc'
  | 'wall-sticker';

export type CategoryId = 'todos' | BuiltInCategoryId | (string & {});

export interface ProductVariant {
  id: string;
  label: string;
  publicPrice: number;
  distributorPrice: number;
  unitLabel: string;
}

export interface ProductImage {
  src: string;
  label: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: Exclude<CategoryId, 'todos'>;
  categoryLabel: string;
  colorName: string;
  swatchHex: string;
  swatchGradient?: string;
  shortDescription: string;
  publicPrice: number;
  distributorPrice: number;
  unitLabel: string;
  measures: string;
  thickness?: string;
  coverageLabel?: string;
  coverageM2?: number; // m² per unit (piece, strip, roll) for area-based calculation
  lengthM?: number; // linear meters per piece (for zocalo / terminaciones)
  boxInfo?: string;
  installation: string;
  applications: string;
  images: ProductImage[];
  variants?: ProductVariant[];
  relatedAccessoryId?: string;
  featured?: boolean;
  stock?: number;
}

export interface CategoryInfo {
  id: Exclude<CategoryId, 'todos'>;
  title: string;
  shortTitle: string;
  description: string;
  startingPublicPrice: number;
  startingDistributorPrice: number;
  unitLabel: string;
  specsSummary: string;
  colorCountText: string;
  heroImage: string;
  roomImage?: string;
}

export const BRAND_INFO = {
  name: 'AsturHome',
  tagline: 'Pisos SPC, pisos autoadhesivos, paneles WPC ripado y placas PVC mármol.',
  location: 'Asunción, Paraguay',
  branches: 'Encarnación, Itapuá (Próximamente)',
  shipping: 'Envíos a todo el país',
  email: 'Asturhomepy@gmail.com',
  phoneDisplay: '+595 974 527280',
  whatsappNumber: '595974527280',
  bannerImage: '/assets/aistudio/BannerAsturHome_5075e57d.png',
  heroBannerImage: '/assets/banner-asturhome-wide.jpg',
  catalogPdfUrl: '/assets/aistudio/Asturhome-catalogo_f6ed63b0.pdf',
};

export function slugifyCategoryId(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export function getAvailableCategories(products: Product[]): CategoryInfo[] {
  const byId = new Map<string, CategoryInfo>();
  CATEGORIES.forEach((cat) => byId.set(cat.id, cat));

  const customBuckets = new Map<string, Product[]>();
  products.forEach((prod) => {
    if (!prod.category || byId.has(prod.category)) return;
    const list = customBuckets.get(prod.category) || [];
    list.push(prod);
    customBuckets.set(prod.category, list);
  });

  customBuckets.forEach((list, catId) => {
    const first = list[0];
    const title = first.categoryLabel?.trim() || catId;
    const shortTitle = title.length > 18 ? `${title.slice(0, 16).trim()}…` : title;
    const minPub = Math.min(...list.map((p) => p.publicPrice || 0));
    const minDist = Math.min(...list.map((p) => p.distributorPrice || 0));
    byId.set(catId, {
      id: catId,
      title,
      shortTitle,
      description: `Línea ${title} disponible en el catálogo de AsturHome.`,
      startingPublicPrice: Number.isFinite(minPub) ? minPub : 0,
      startingDistributorPrice: Number.isFinite(minDist) ? minDist : 0,
      unitLabel: first.unitLabel || 'pieza',
      specsSummary: first.measures || 'Consultá medidas y stock',
      colorCountText: `${list.length} ${list.length === 1 ? 'producto' : 'productos'}`,
      heroImage: first.images[0]?.src || '',
    });
  });

  return Array.from(byId.values());
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'placas-pvc',
    title: 'Placas PVC mármol',
    shortTitle: 'Placas PVC',
    description: 'Renová tus espacios sin obras y con acabado premium. Para baños y cocinas.',
    startingPublicPrice: 179000,
    startingDistributorPrice: 125000,
    unitLabel: 'pieza',
    specsSummary: '1,22 × 2,44 m · 2,5 mm · 2,928 m²/pieza',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_02_1000x1000.jpg',
    roomImage: '/assets/catalog/img_06_1000x1000.jpg',
  },
  {
    id: 'pisos-spc',
    title: 'Pisos SPC',
    shortTitle: 'Pisos SPC',
    description: 'Sistema Click residencial con capa de uso de 0,3 mm para tráfico ligero-medio.',
    startingPublicPrice: 91000,
    startingDistributorPrice: 78000,
    unitLabel: 'm²',
    specsSummary: '1.220 × 183 × 5 mm · 2,679 m²/caja',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_35_1000x1000.jpg',
    roomImage: '/assets/catalog/img_29_1000x1000.jpg',
  },
  {
    id: 'paneles-wpc',
    title: 'Paneles WPC ripado',
    shortTitle: 'Paneles WPC',
    description: 'Panel ripado de WPC para paredes con acabado natural de madera.',
    startingPublicPrice: 51000,
    startingDistributorPrice: 27000,
    unitLabel: 'tira',
    specsSummary: '168 × 22 × 2.900 mm · 10 tiras/caja',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_16_1000x1000.jpg',
    roomImage: '/assets/catalog/img_18_1000x1000.jpg',
  },
  {
    id: 'pisos-autoadhesivos',
    title: 'Pisos autoadhesivos',
    shortTitle: 'Autoadhesivos',
    description: 'Piso flexible autoadhesivo, fácil de instalar sobre el piso viejo, sin obras.',
    startingPublicPrice: 34000,
    startingDistributorPrice: 29000,
    unitLabel: 'm²',
    specsSummary: '914,4 × 152,4 mm · 1,5 mm · 36 piezas/caja',
    colorCountText: '3 colores',
    heroImage: '/assets/catalog/img_10_1000x1000.jpg',
    roomImage: '/assets/catalog/img_12_1000x1000.jpg',
  },
  {
    id: 'wall-sticker',
    title: 'Wall sticker mármol',
    shortTitle: 'Wall sticker',
    description: 'Rollo autoadhesivo imitación mármol para renovar baños, cocinas y livings.',
    startingPublicPrice: 62000,
    startingDistributorPrice: 51000,
    unitLabel: 'pieza',
    specsSummary: '1,20 × 3 m · 3,6 m²/pieza',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_48_1000x1000.jpg',
    roomImage: '/assets/catalog/img_51_1000x1000.jpg',
  },
  {
    id: 'zocalo-spc',
    title: 'Zócalo SPC',
    shortTitle: 'Zócalos SPC',
    description: 'A juego con cada color del piso SPC, para rematar la base de la pared.',
    startingPublicPrice: 54000,
    startingDistributorPrice: 41000,
    unitLabel: 'pieza',
    specsSummary: '2.400 × 80 × 12 mm · Largo 2,4 m',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_37_1000x1000.jpg',
    roomImage: '/assets/catalog/img_39_1000x1000.jpg',
  },
  {
    id: 'terminaciones-wpc',
    title: 'Terminaciones WPC',
    shortTitle: 'Terminaciones WPC',
    description: 'Perfiles ancha y estrecha para rematar los bordes del panel WPC ripado.',
    startingPublicPrice: 27000,
    startingDistributorPrice: 19000,
    unitLabel: 'pieza',
    specsSummary: 'Ancha y estrecha · Pieza de 2,9 m',
    colorCountText: '4 colores',
    heroImage: '/assets/catalog/img_23_1000x1000.jpg',
  },
  {
    id: 'accesorios-wpc',
    title: 'Clip de fijación WPC',
    shortTitle: 'Clips WPC',
    description: 'Clip metálico opcional para fijar el panel WPC ripado (2 por tira).',
    startingPublicPrice: 1239,
    startingDistributorPrice: 282,
    unitLabel: 'pieza',
    specsSummary: 'Metálico · 2 por tira (o instalación con adhesivo)',
    colorCountText: '1 modelo',
    heroImage: '/assets/catalog/img_27_1000x1000.jpg',
  },
];

export const PRODUCTS: Product[] = [
  // ——— PLACAS PVC MÁRMOL (4) ———
  {
    id: 'pvc-negro-veta-blanca',
    code: 'PVC-01',
    name: 'Placa PVC mármol Negro, veta blanca',
    category: 'placas-pvc',
    categoryLabel: 'Placas PVC mármol',
    colorName: 'Negro, veta blanca',
    swatchHex: '#181818',
    swatchGradient: 'linear-gradient(135deg, #101010 0%, #1c1c1c 48%, #d4d4d4 50%, #151515 53%, #101010 100%)',
    shortDescription: 'Placa UV imitación mármol negro con vetas blancas. Instalación limpia sin albañilería.',
    publicPrice: 179000,
    distributorPrice: 125000,
    unitLabel: 'pieza',
    measures: '1,22 × 2,44 m',
    thickness: '2,5 mm',
    coverageLabel: '2,928 m² por pieza',
    coverageM2: 2.928,
    installation: 'Pegado directo sin obra de albañilería',
    applications: 'Baños, duchas, cocinas y paredes destacadas',
    featured: true,
    images: [
      { src: '/assets/catalog/img_02_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_01_1000x1000.jpg', label: 'Placa completa' },
    ],
  },
  {
    id: 'pvc-blanco-veta-gris',
    code: 'PVC-02',
    name: 'Placa PVC mármol Blanco, veta gris',
    category: 'placas-pvc',
    categoryLabel: 'Placas PVC mármol',
    colorName: 'Blanco, veta gris',
    swatchHex: '#ECECEB',
    swatchGradient: 'linear-gradient(135deg, #f3f3f1 0%, #ecece8 46%, #8f8d88 50%, #f1f1ef 54%, #e9e9e6 100%)',
    shortDescription: 'Estética clásica de mármol blanco con vetas grises sutiles y acabado UV de alto brillo.',
    publicPrice: 179000,
    distributorPrice: 125000,
    unitLabel: 'pieza',
    measures: '1,22 × 2,44 m',
    thickness: '2,5 mm',
    coverageLabel: '2,928 m² por pieza',
    coverageM2: 2.928,
    installation: 'Pegado directo sin obra de albañilería',
    applications: 'Baños, cocinas y livings luminosos',
    images: [
      { src: '/assets/catalog/img_04_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_03_1000x1000.jpg', label: 'Placa completa' },
    ],
  },
  {
    id: 'pvc-blanco-veta-dorada-intensa',
    code: 'PVC-03',
    name: 'Placa PVC mármol Blanco, veta dorada intensa',
    category: 'placas-pvc',
    categoryLabel: 'Placas PVC mármol',
    colorName: 'Blanco, veta dorada intensa',
    swatchHex: '#F2EFE9',
    swatchGradient: 'linear-gradient(135deg, #f5f3ef 0%, #eee9e0 44%, #9c722c 49%, #5c5145 52%, #f4f1ec 57%)',
    shortDescription: 'Vetas marcadas en dorado y tonos tierra sobre base blanca para un acabado de carácter.',
    publicPrice: 179000,
    distributorPrice: 125000,
    unitLabel: 'pieza',
    measures: '1,22 × 2,44 m',
    thickness: '2,5 mm',
    coverageLabel: '2,928 m² por pieza',
    coverageM2: 2.928,
    installation: 'Pegado directo sin obra de albañilería',
    applications: 'Baños, recepciones, cocinas y paredes de TV',
    featured: true,
    images: [
      { src: '/assets/catalog/img_06_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_05_1000x1000.jpg', label: 'Placa completa' },
    ],
  },
  {
    id: 'pvc-blanco-veta-dorada-suave',
    code: 'PVC-04',
    name: 'Placa PVC mármol Blanco, veta dorada suave',
    category: 'placas-pvc',
    categoryLabel: 'Placas PVC mármol',
    colorName: 'Blanco, veta dorada suave',
    swatchHex: '#F0EFEA',
    swatchGradient: 'linear-gradient(135deg, #f7f6f3 0%, #eeedea 46%, #c2a05e 50%, #f5f4f1 53%)',
    shortDescription: 'Mármol blanco luminoso recorrido por delicadas vetas doradas y grises.',
    publicPrice: 179000,
    distributorPrice: 125000,
    unitLabel: 'pieza',
    measures: '1,22 × 2,44 m',
    thickness: '2,5 mm',
    coverageLabel: '2,928 m² por pieza',
    coverageM2: 2.928,
    installation: 'Pegado directo sin obra de albañilería',
    applications: 'Baños, cocinas y dormitorios',
    images: [
      { src: '/assets/catalog/img_08_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_07_1000x1000.jpg', label: 'Placa completa' },
    ],
  },

  // ——— PISOS AUTOADHESIVOS (3) ———
  {
    id: 'auto-os-8007',
    code: 'OS-8007',
    name: 'Piso autoadhesivo Claro',
    category: 'pisos-autoadhesivos',
    categoryLabel: 'Pisos autoadhesivos',
    colorName: 'Claro',
    swatchHex: '#D8C9B2',
    shortDescription: 'Listón flexible autoadhesivo tono madera clara. Se coloca sobre el piso existente sin obras.',
    publicPrice: 34000,
    distributorPrice: 29000,
    unitLabel: 'm²',
    measures: '914,4 × 152,4 mm',
    thickness: '1,5 mm',
    boxInfo: '36 piezas por caja',
    coverageLabel: '36 piezas/caja (≈ 5,02 m²)',
    installation: 'Autoadhesivo sobre piso limpio y nivelado',
    applications: 'Dormitorios, oficinas y renovaciones rápidas',
    images: [
      { src: '/assets/catalog/img_10_1000x1000.jpg', label: 'Dormitorio instalado' },
      { src: '/assets/catalog/img_09_1000x1000.jpg', label: 'Aplicación sobre piso' },
    ],
  },
  {
    id: 'auto-os-8010',
    code: 'OS-8010',
    name: 'Piso autoadhesivo Madera media',
    category: 'pisos-autoadhesivos',
    categoryLabel: 'Pisos autoadhesivos',
    colorName: 'Madera media',
    swatchHex: '#9C6C42',
    shortDescription: 'Tono cálido de madera media con adhesivo integrado para una renovación rápida y limpia.',
    publicPrice: 34000,
    distributorPrice: 29000,
    unitLabel: 'm²',
    measures: '914,4 × 152,4 mm',
    thickness: '1,5 mm',
    boxInfo: '36 piezas por caja',
    coverageLabel: '36 piezas/caja (≈ 5,02 m²)',
    installation: 'Autoadhesivo sobre piso limpio y nivelado',
    applications: 'Dormitorios, salas y locales comerciales livianos',
    featured: true,
    images: [
      { src: '/assets/catalog/img_12_1000x1000.jpg', label: 'Dormitorio instalado' },
      { src: '/assets/catalog/img_11_1000x1000.jpg', label: 'Aplicación sobre piso' },
    ],
  },
  {
    id: 'auto-os-8012',
    code: 'OS-8012',
    name: 'Piso autoadhesivo Gris',
    category: 'pisos-autoadhesivos',
    categoryLabel: 'Pisos autoadhesivos',
    colorName: 'Gris',
    swatchHex: '#8E9194',
    shortDescription: 'Acabado contemporáneo en madera gris que combina con ambientes modernos y minimalistas.',
    publicPrice: 34000,
    distributorPrice: 29000,
    unitLabel: 'm²',
    measures: '914,4 × 152,4 mm',
    thickness: '1,5 mm',
    boxInfo: '36 piezas por caja',
    coverageLabel: '36 piezas/caja (≈ 5,02 m²)',
    installation: 'Autoadhesivo sobre piso limpio y nivelado',
    applications: 'Dormitorios, estudios y departamentos',
    images: [
      { src: '/assets/catalog/img_14_1000x1000.jpg', label: 'Dormitorio instalado' },
      { src: '/assets/catalog/img_13_1000x1000.jpg', label: 'Aplicación sobre piso' },
    ],
  },

  // ——— PANELES WPC RIPADO (4) ———
  {
    id: 'wpc-os-a1',
    code: 'OS-A1',
    name: 'Panel WPC ripado Marrón claro',
    category: 'paneles-wpc',
    categoryLabel: 'Paneles WPC ripado',
    colorName: 'Marrón claro',
    swatchHex: '#B3885A',
    shortDescription: 'Panel ripado de WPC en roble natural cálido. Ideal para respaldos de TV y muros acento.',
    publicPrice: 51000,
    distributorPrice: 27000,
    unitLabel: 'tira',
    measures: '168 × 22 × 2.900 mm',
    boxInfo: '10 tiras por caja',
    coverageLabel: '0,487 m² por tira de 2,9 m',
    coverageM2: 0.4872,
    lengthM: 2.9,
    installation: 'Adhesivo o 2 clips metálicos por tira',
    applications: 'Livings, paredes de TV, recepciones y cabeceras',
    relatedAccessoryId: 'term-os-a1',
    featured: true,
    images: [
      { src: '/assets/catalog/img_16_1000x1000.jpg', label: 'Living con TV' },
      { src: '/assets/catalog/img_15_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'wpc-os-a17',
    code: 'OS-A17',
    name: 'Panel WPC ripado Gris oscuro',
    category: 'paneles-wpc',
    categoryLabel: 'Paneles WPC ripado',
    colorName: 'Gris oscuro',
    swatchHex: '#4B4E53',
    shortDescription: 'Listones acanalados en tono grafito veteado para espacios sobrios de alto contraste.',
    publicPrice: 51000,
    distributorPrice: 27000,
    unitLabel: 'tira',
    measures: '168 × 22 × 2.900 mm',
    boxInfo: '10 tiras por caja',
    coverageLabel: '0,487 m² por tira de 2,9 m',
    coverageM2: 0.4872,
    lengthM: 2.9,
    installation: 'Adhesivo o 2 clips metálicos por tira',
    applications: 'Livings, oficinas, estudios y paredes de TV',
    relatedAccessoryId: 'term-os-a17',
    images: [
      { src: '/assets/catalog/img_18_1000x1000.jpg', label: 'Living con TV' },
      { src: '/assets/catalog/img_17_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'wpc-os-a4',
    code: 'OS-A4',
    name: 'Panel WPC ripado Beige claro',
    category: 'paneles-wpc',
    categoryLabel: 'Paneles WPC ripado',
    colorName: 'Beige claro',
    swatchHex: '#D8C5A6',
    shortDescription: 'Acabado arena suave de estética escandinava que aporta amplitud y calidez visual.',
    publicPrice: 51000,
    distributorPrice: 27000,
    unitLabel: 'tira',
    measures: '168 × 22 × 2.900 mm',
    boxInfo: '10 tiras por caja',
    coverageLabel: '0,487 m² por tira de 2,9 m',
    coverageM2: 0.4872,
    lengthM: 2.9,
    installation: 'Adhesivo o 2 clips metálicos por tira',
    applications: 'Livings, dormitorios, locales y estudios',
    relatedAccessoryId: 'term-os-a4',
    images: [
      { src: '/assets/catalog/img_20_1000x1000.jpg', label: 'Living con TV' },
      { src: '/assets/catalog/img_19_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'wpc-os-d10',
    code: 'OS-D10',
    name: 'Panel WPC ripado Marrón con base negra',
    category: 'paneles-wpc',
    categoryLabel: 'Paneles WPC ripado',
    colorName: 'Marrón con base negra',
    swatchHex: '#5A3D28',
    swatchGradient: 'repeating-linear-gradient(90deg, #734e31 0px, #734e31 6px, #191919 6px, #191919 9px)',
    shortDescription: 'Listones color nogal con fondo negro que realzan la profundidad arquitectónica de la pared.',
    publicPrice: 51000,
    distributorPrice: 27000,
    unitLabel: 'tira',
    measures: '168 × 22 × 2.900 mm',
    boxInfo: '10 tiras por caja',
    coverageLabel: '0,487 m² por tira de 2,9 m',
    coverageM2: 0.4872,
    lengthM: 2.9,
    installation: 'Adhesivo o 2 clips metálicos por tira',
    applications: 'Livings, restaurantes, salas de reuniones y TV walls',
    relatedAccessoryId: 'term-os-d10',
    images: [
      { src: '/assets/catalog/img_22_1000x1000.jpg', label: 'Living con TV' },
      { src: '/assets/catalog/img_21_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },

  // ——— TERMINACIONES WPC (4) ———
  {
    id: 'term-os-a1',
    code: 'OS-A1-T',
    name: 'Terminación WPC Marrón claro',
    category: 'terminaciones-wpc',
    categoryLabel: 'Terminaciones WPC',
    colorName: 'Marrón claro',
    swatchHex: '#B3885A',
    shortDescription: 'Remate para bordes del panel WPC ripado OS-A1. Disponible en versión ancha y estrecha.',
    publicPrice: 30000,
    distributorPrice: 21000,
    unitLabel: 'pieza',
    measures: 'Largo 2,9 m',
    lengthM: 2.9,
    installation: 'Encastre / pegado al borde del panel WPC',
    applications: 'Remate lateral y esquinas de paneles OS-A1',
    variants: [
      { id: 'ancha', label: 'Ancha', publicPrice: 30000, distributorPrice: 21000, unitLabel: 'pieza' },
      { id: 'estrecha', label: 'Estrecha', publicPrice: 27000, distributorPrice: 19000, unitLabel: 'pieza' },
    ],
    images: [{ src: '/assets/catalog/img_23_1000x1000.jpg', label: 'Perfil ancho y estrecho' }],
  },
  {
    id: 'term-os-a17',
    code: 'OS-A17-T',
    name: 'Terminación WPC Gris oscuro',
    category: 'terminaciones-wpc',
    categoryLabel: 'Terminaciones WPC',
    colorName: 'Gris oscuro',
    swatchHex: '#4B4E53',
    shortDescription: 'Remate para bordes del panel WPC ripado OS-A17. Disponible en versión ancha y estrecha.',
    publicPrice: 30000,
    distributorPrice: 21000,
    unitLabel: 'pieza',
    measures: 'Largo 2,9 m',
    lengthM: 2.9,
    installation: 'Encastre / pegado al borde del panel WPC',
    applications: 'Remate lateral y esquinas de paneles OS-A17',
    variants: [
      { id: 'ancha', label: 'Ancha', publicPrice: 30000, distributorPrice: 21000, unitLabel: 'pieza' },
      { id: 'estrecha', label: 'Estrecha', publicPrice: 27000, distributorPrice: 19000, unitLabel: 'pieza' },
    ],
    images: [{ src: '/assets/catalog/img_24_1000x1000.jpg', label: 'Perfil ancho y estrecho' }],
  },
  {
    id: 'term-os-a4',
    code: 'OS-A4-T',
    name: 'Terminación WPC Beige claro',
    category: 'terminaciones-wpc',
    categoryLabel: 'Terminaciones WPC',
    colorName: 'Beige claro',
    swatchHex: '#D8C5A6',
    shortDescription: 'Remate para bordes del panel WPC ripado OS-A4. Disponible en versión ancha y estrecha.',
    publicPrice: 30000,
    distributorPrice: 21000,
    unitLabel: 'pieza',
    measures: 'Largo 2,9 m',
    lengthM: 2.9,
    installation: 'Encastre / pegado al borde del panel WPC',
    applications: 'Remate lateral y esquinas de paneles OS-A4',
    variants: [
      { id: 'ancha', label: 'Ancha', publicPrice: 30000, distributorPrice: 21000, unitLabel: 'pieza' },
      { id: 'estrecha', label: 'Estrecha', publicPrice: 27000, distributorPrice: 19000, unitLabel: 'pieza' },
    ],
    images: [{ src: '/assets/catalog/img_25_1000x1000.jpg', label: 'Perfil ancho y estrecho' }],
  },
  {
    id: 'term-os-d10',
    code: 'OS-D10-T',
    name: 'Terminación WPC Marrón',
    category: 'terminaciones-wpc',
    categoryLabel: 'Terminaciones WPC',
    colorName: 'Marrón',
    swatchHex: '#5A3D28',
    shortDescription: 'Remate para bordes del panel WPC ripado OS-D10. Disponible en versión ancha y estrecha.',
    publicPrice: 30000,
    distributorPrice: 21000,
    unitLabel: 'pieza',
    measures: 'Largo 2,9 m',
    lengthM: 2.9,
    installation: 'Encastre / pegado al borde del panel WPC',
    applications: 'Remate lateral y esquinas de paneles OS-D10',
    variants: [
      { id: 'ancha', label: 'Ancha', publicPrice: 30000, distributorPrice: 21000, unitLabel: 'pieza' },
      { id: 'estrecha', label: 'Estrecha', publicPrice: 27000, distributorPrice: 19000, unitLabel: 'pieza' },
    ],
    images: [{ src: '/assets/catalog/img_26_1000x1000.jpg', label: 'Perfil ancho y estrecho' }],
  },

  // ——— CLIP DE FIJACIÓN WPC (1) ———
  {
    id: 'clip-wpc',
    code: 'CLIP-WPC',
    name: 'Clip de fijación del panel WPC',
    category: 'accesorios-wpc',
    categoryLabel: 'Clip de fijación WPC',
    colorName: 'Metálico',
    swatchHex: '#5C5F63',
    shortDescription: 'Clip metálico para fijar el panel WPC ripado. Se colocan 2 por tira o ninguno si se instala con adhesivo.',
    publicPrice: 1239,
    distributorPrice: 282,
    unitLabel: 'pieza',
    measures: 'Clip metálico estándar',
    installation: '2 clips por tira de panel WPC (opcional)',
    applications: 'Fijación mecánica oculta para paneles WPC ripado',
    images: [{ src: '/assets/catalog/img_27_1000x1000.jpg', label: 'Clip metálico WPC' }],
  },

  // ——— PISOS SPC (4) ———
  {
    id: 'spc-8001s-2',
    code: '8001S-2',
    name: 'Piso SPC Madera clara',
    category: 'pisos-spc',
    categoryLabel: 'Pisos SPC',
    colorName: 'Madera clara',
    swatchHex: '#CBBBA6',
    shortDescription: 'Piso SPC sistema Click residencial con capa de uso de 0,3 mm en roble claro de veta suave.',
    publicPrice: 91000,
    distributorPrice: 78000,
    unitLabel: 'm²',
    measures: '1.220 × 183 × 5 mm',
    thickness: '5 mm (capa de uso 0,3 mm)',
    boxInfo: '12 piezas por caja · 2,679 m² por caja',
    coverageLabel: '2,679 m² por caja',
    coverageM2: 2.679,
    installation: 'Sistema Click flotante',
    applications: 'Viviendas, dormitorios y livings (tráfico ligero-medio)',
    relatedAccessoryId: 'zoc-8001s-2',
    images: [
      { src: '/assets/catalog/img_29_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_28_1000x1000.jpg', label: 'Muestra de tabla' },
    ],
  },
  {
    id: 'spc-8001s-6',
    code: '8001S-6',
    name: 'Piso SPC Gris',
    category: 'pisos-spc',
    categoryLabel: 'Pisos SPC',
    colorName: 'Gris',
    swatchHex: '#929699',
    shortDescription: 'Piso SPC sistema Click tono gris piedra, sobrio y fácil de combinar con carpintería moderna.',
    publicPrice: 91000,
    distributorPrice: 78000,
    unitLabel: 'm²',
    measures: '1.220 × 183 × 5 mm',
    thickness: '5 mm (capa de uso 0,3 mm)',
    boxInfo: '12 piezas por caja · 2,679 m² por caja',
    coverageLabel: '2,679 m² por caja',
    coverageM2: 2.679,
    installation: 'Sistema Click flotante',
    applications: 'Viviendas, dormitorios y livings (tráfico ligero-medio)',
    relatedAccessoryId: 'zoc-8001s-6',
    images: [
      { src: '/assets/catalog/img_31_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_30_1000x1000.jpg', label: 'Muestra de tabla' },
    ],
  },
  {
    id: 'spc-8001-16',
    code: '8001-16',
    name: 'Piso SPC Marrón medio',
    category: 'pisos-spc',
    categoryLabel: 'Pisos SPC',
    colorName: 'Marrón medio',
    swatchHex: '#926742',
    shortDescription: 'Tono clásico equilibrado con vetas naturales de madera. Capa de uso residencial de 0,3 mm.',
    publicPrice: 91000,
    distributorPrice: 78000,
    unitLabel: 'm²',
    measures: '1.220 × 183 × 5 mm',
    thickness: '5 mm (capa de uso 0,3 mm)',
    boxInfo: '12 piezas por caja · 2,679 m² por caja',
    coverageLabel: '2,679 m² por caja',
    coverageM2: 2.679,
    installation: 'Sistema Click flotante',
    applications: 'Viviendas, vestidores, dormitorios y livings',
    relatedAccessoryId: 'zoc-8001-16',
    images: [
      { src: '/assets/catalog/img_33_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_32_1000x1000.jpg', label: 'Muestra de tabla' },
    ],
  },
  {
    id: 'spc-8003-1',
    code: '8003-1',
    name: 'Piso SPC Marrón cálido',
    category: 'pisos-spc',
    categoryLabel: 'Pisos SPC',
    colorName: 'Marrón cálido',
    swatchHex: '#AD723C',
    shortDescription: 'Piso SPC en tono miel/roble cálido que realza la iluminación natural en dormitorios y salas.',
    publicPrice: 91000,
    distributorPrice: 78000,
    unitLabel: 'm²',
    measures: '1.220 × 183 × 5 mm',
    thickness: '5 mm (capa de uso 0,3 mm)',
    boxInfo: '12 piezas por caja · 2,679 m² por caja',
    coverageLabel: '2,679 m² por caja',
    coverageM2: 2.679,
    installation: 'Sistema Click flotante',
    applications: 'Viviendas, dormitorios y livings (tráfico ligero-medio)',
    relatedAccessoryId: 'zoc-8003-1',
    featured: true,
    images: [
      { src: '/assets/catalog/img_35_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_34_1000x1000.jpg', label: 'Muestra de tabla' },
    ],
  },

  // ——— ZÓCALO SPC (4) ———
  {
    id: 'zoc-8001s-2',
    code: 'Z-8001S-2',
    name: 'Zócalo SPC Madera clara',
    category: 'zocalo-spc',
    categoryLabel: 'Zócalo SPC',
    colorName: 'Madera clara',
    swatchHex: '#CBBBA6',
    shortDescription: 'Zócalo SPC a juego con el piso SPC 8001S-2 para un remate continuo en la base de la pared.',
    publicPrice: 54000,
    distributorPrice: 41000,
    unitLabel: 'pieza',
    measures: '2.400 × 80 × 12 mm',
    lengthM: 2.4,
    installation: 'Fijación en base de pared',
    applications: 'Combinable con piso SPC 8001S-2',
    images: [
      { src: '/assets/catalog/img_37_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_36_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'zoc-8001s-6',
    code: 'Z-8001S-6',
    name: 'Zócalo SPC Gris',
    category: 'zocalo-spc',
    categoryLabel: 'Zócalo SPC',
    colorName: 'Gris',
    swatchHex: '#929699',
    shortDescription: 'Zócalo SPC a juego con el piso SPC 8001S-6 para rematar la base de la pared.',
    publicPrice: 54000,
    distributorPrice: 41000,
    unitLabel: 'pieza',
    measures: '2.400 × 80 × 12 mm',
    lengthM: 2.4,
    installation: 'Fijación en base de pared',
    applications: 'Combinable con piso SPC 8001S-6',
    images: [
      { src: '/assets/catalog/img_39_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_38_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'zoc-8001-16',
    code: 'Z-8001-16',
    name: 'Zócalo SPC Marrón medio',
    category: 'zocalo-spc',
    categoryLabel: 'Zócalo SPC',
    colorName: 'Marrón medio',
    swatchHex: '#926742',
    shortDescription: 'Zócalo SPC a juego con el piso SPC 8001-16 para rematar la base de la pared.',
    publicPrice: 54000,
    distributorPrice: 41000,
    unitLabel: 'pieza',
    measures: '2.400 × 80 × 12 mm',
    lengthM: 2.4,
    installation: 'Fijación en base de pared',
    applications: 'Combinable con piso SPC 8001-16',
    images: [
      { src: '/assets/catalog/img_41_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_40_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },
  {
    id: 'zoc-8003-1',
    code: 'Z-8003-1',
    name: 'Zócalo SPC Marrón cálido',
    category: 'zocalo-spc',
    categoryLabel: 'Zócalo SPC',
    colorName: 'Marrón cálido',
    swatchHex: '#AD723C',
    shortDescription: 'Zócalo SPC a juego con el piso SPC 8003-1 para rematar la base de la pared.',
    publicPrice: 54000,
    distributorPrice: 41000,
    unitLabel: 'pieza',
    measures: '2.400 × 80 × 12 mm',
    lengthM: 2.4,
    installation: 'Fijación en base de pared',
    applications: 'Combinable con piso SPC 8003-1',
    images: [
      { src: '/assets/catalog/img_43_1000x1000.jpg', label: 'Ambiente instalado' },
      { src: '/assets/catalog/img_42_1000x1000.jpg', label: 'Detalle del perfil' },
    ],
  },

  // ——— WALL STICKER MÁRMOL AUTOADHESIVO (4) ———
  {
    id: 'ws-6236',
    code: '6236',
    name: 'Wall sticker mármol Blanco, veta negra',
    category: 'wall-sticker',
    categoryLabel: 'Wall sticker mármol',
    colorName: 'Blanco, veta negra',
    swatchHex: '#F0F0EE',
    swatchGradient: 'linear-gradient(135deg, #f4f4f2 0%, #eaeae8 45%, #2b2b2b 49%, #f3f3f1 53%)',
    shortDescription: 'Rollo autoadhesivo imitación mármol de alto contraste para renovar paredes sin obra.',
    publicPrice: 62000,
    distributorPrice: 51000,
    unitLabel: 'pieza',
    measures: '1,20 × 3 m',
    coverageLabel: '3,6 m² por pieza',
    coverageM2: 3.6,
    installation: 'Autoadhesivo directo sobre pared lisa',
    applications: 'Baños, cocinas y livings',
    images: [
      { src: '/assets/catalog/img_45_1000x1000.jpg', label: 'Living instalado' },
      { src: '/assets/catalog/img_46_1000x1000.jpg', label: 'Baño instalado' },
      { src: '/assets/catalog/img_44_1000x1000.jpg', label: 'Rollo del producto' },
    ],
  },
  {
    id: 'ws-t9056801',
    code: 'T9056801',
    name: 'Wall sticker mármol Blanco, veta dorada',
    category: 'wall-sticker',
    categoryLabel: 'Wall sticker mármol',
    colorName: 'Blanco, veta dorada',
    swatchHex: '#F2EFE8',
    swatchGradient: 'linear-gradient(135deg, #f6f3ed 0%, #efe9df 45%, #a87b33 50%, #f5f2ec 54%)',
    shortDescription: 'Rollo autoadhesivo blanco cálido con vetas doradas para un acabado elegante y rápido.',
    publicPrice: 62000,
    distributorPrice: 51000,
    unitLabel: 'pieza',
    measures: '1,20 × 3 m',
    coverageLabel: '3,6 m² por pieza',
    coverageM2: 3.6,
    installation: 'Autoadhesivo directo sobre pared lisa',
    applications: 'Baños, cocinas y livings',
    featured: true,
    images: [
      { src: '/assets/catalog/img_48_1000x1000.jpg', label: 'Living instalado' },
      { src: '/assets/catalog/img_49_1000x1000.jpg', label: 'Baño instalado' },
      { src: '/assets/catalog/img_47_1000x1000.jpg', label: 'Rollo del producto' },
    ],
  },
  {
    id: 'ws-6210',
    code: '6210',
    name: 'Wall sticker mármol Gris oscuro, veta blanca',
    category: 'wall-sticker',
    categoryLabel: 'Wall sticker mármol',
    colorName: 'Gris oscuro, veta blanca',
    swatchHex: '#535456',
    swatchGradient: 'linear-gradient(135deg, #4b4c4e 0%, #5c5d5f 47%, #c7c7c7 50%, #48494b 53%)',
    shortDescription: 'Rollo autoadhesivo tono piedra grafito con vetas claras de estilo arquitectónico.',
    publicPrice: 62000,
    distributorPrice: 51000,
    unitLabel: 'pieza',
    measures: '1,20 × 3 m',
    coverageLabel: '3,6 m² por pieza',
    coverageM2: 3.6,
    installation: 'Autoadhesivo directo sobre pared lisa',
    applications: 'Baños, cocinas y livings',
    images: [
      { src: '/assets/catalog/img_51_1000x1000.jpg', label: 'Living instalado' },
      { src: '/assets/catalog/img_52_1000x1000.jpg', label: 'Baño instalado' },
      { src: '/assets/catalog/img_50_1000x1000.jpg', label: 'Rollo del producto' },
    ],
  },
  {
    id: 'ws-9081',
    code: '9081',
    name: 'Wall sticker mármol Blanco, veta gris suave',
    category: 'wall-sticker',
    categoryLabel: 'Wall sticker mármol',
    colorName: 'Blanco, veta gris suave',
    swatchHex: '#EDECEA',
    swatchGradient: 'linear-gradient(135deg, #f4f4f2 0%, #e9e8e5 45%, #a7a5a0 50%, #f1f0ee 54%)',
    shortDescription: 'Mármol blanco atemporal con vetas grises sutiles en rollo autoadhesivo de fácil aplicación.',
    publicPrice: 62000,
    distributorPrice: 51000,
    unitLabel: 'pieza',
    measures: '1,20 × 3 m',
    coverageLabel: '3,6 m² por pieza',
    coverageM2: 3.6,
    installation: 'Autoadhesivo directo sobre pared lisa',
    applications: 'Baños, cocinas y livings',
    images: [
      { src: '/assets/catalog/img_54_1000x1000.jpg', label: 'Living instalado' },
      { src: '/assets/catalog/img_55_1000x1000.jpg', label: 'Baño instalado' },
      { src: '/assets/catalog/img_53_1000x1000.jpg', label: 'Rollo del producto' },
    ],
  },
];

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function getSiblings(product: Product): Product[] {
  return PRODUCTS.filter((p) => p.category === product.category);
}
