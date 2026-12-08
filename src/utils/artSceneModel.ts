import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney, txAmountUAH } from './currency';

export type ArtPlateKey =
  | 'real_nature_alpine'
  | 'real_nature_tuscany'
  | 'real_nature_nordic'
  | 'real_oil_pastoral'
  | 'real_oil_maritime'
  | 'real_oil_autumn'
  | 'real_city_bistro'
  | 'real_city_prague'
  | 'real_city_kyoto'
  | 'real_coast_amalfi'
  | 'real_coast_santorini'
  | 'real_coast_riviera'
  | 'pixar_village'
  | 'pixar_harbor'
  | 'pixar_mountain'
  | 'aztec_temple'
  | 'barbie_malibu'
  | 'starwars_citadel'
  | 'feudal_japan'
  | 'cyberpunk_neon'
  | 'gothic_castle';

export const ART_PLATE_URLS: Record<ArtPlateKey, string> = {
  real_nature_alpine: '/assets/art/real_nature_alpine.jpg',
  real_nature_tuscany: '/assets/art/real_nature_tuscany.jpg',
  real_nature_nordic: '/assets/art/real_nature_nordic.jpg',
  real_oil_pastoral: '/assets/art/real_oil_pastoral.jpg',
  real_oil_maritime: '/assets/art/real_oil_maritime.jpg',
  real_oil_autumn: '/assets/art/real_oil_autumn.jpg',
  real_city_bistro: '/assets/art/real_city_bistro.jpg',
  real_city_prague: '/assets/art/real_city_prague.jpg',
  real_city_kyoto: '/assets/art/real_city_kyoto.jpg',
  real_coast_amalfi: '/assets/art/real_coast_amalfi.jpg',
  real_coast_santorini: '/assets/art/real_coast_santorini.jpg',
  real_coast_riviera: '/assets/art/real_coast_riviera.jpg',
  pixar_village: '/assets/art/pixar_village.jpg',
  pixar_harbor: '/assets/art/pixar_harbor.jpg',
  pixar_mountain: '/assets/art/pixar_mountain.jpg',
  aztec_temple: '/assets/art/aztec_temple.jpg',
  barbie_malibu: '/assets/art/barbie_malibu.jpg',
  starwars_citadel: '/assets/art/starwars_citadel.jpg',
  feudal_japan: '/assets/art/feudal_japan.jpg',
  cyberpunk_neon: '/assets/art/cyberpunk_neon.jpg',
  gothic_castle: '/assets/art/gothic_castle.jpg',
};

export type BaseThematicStyleId =
  | 'aztec'
  | 'barbie'
  | 'starwars'
  | 'feudal_japan'
  | 'cyberpunk'
  | 'real_nature'
  | 'real_oil'
  | 'real_city'
  | 'real_coast'
  | 'pixar';

export type ExclusiveStyleId =
  | 'excl_gothic_castle'
  | 'excl_organic_druid'
  | 'excl_glass_aurora'
  | 'excl_neomorph_miniature'
  | 'excl_minimal_noir'
  | 'excl_base_artdeco';

export type ArtStyleId = 'random' | BaseThematicStyleId | ExclusiveStyleId;
export type ResolvedStyleId = BaseThematicStyleId | ExclusiveStyleId | string;

export type DateCorner = 'top-left' | 'top-right' | 'bottom-left';
export type SlotKey = 'housing' | 'cafe' | 'groceries' | 'transport' | 'extraCenter' | 'extraBottom';

export interface ArtMoodGrade {
  id: 'golden' | 'editorial' | 'velvet' | 'luminous' | 'twilight' | 'cinema';
  cssFilter: string;
  canvasFilter: string;
  tintOverlay: string;
}

export interface ArtFramingCrop {
  id: string;
  objectPosition: string;
  posX: number;
  posY: number;
  scale: number;
  flipX: boolean;
}

export interface ArtInkPalette {
  balanceInk: string; // Rich distinctive jewel/gold/turquoise color — NEVER pure white
  incomeInk: string; // ALWAYS concentrated vivid emerald green
  expenseInk: string; // ALWAYS concentrated vivid crimson red
  periodInk: string;
  slotInks: Record<SlotKey, string>; // Object-complementary concentrated high-contrast colors
}

export interface PlateAnchors {
  dateCorner: DateCorner;
  balance: [number, number];
  income: [number, number]; // Strictly left side on unflipped plate (mirrors cleanly to right when flipX=true)
  expense: [number, number]; // Strictly right side on unflipped plate (mirrors cleanly to left when flipX=true)
  housing: [number, number];
  cafe: [number, number];
  groceries: [number, number];
  transport: [number, number];
  extraCenter: [number, number];
  extraBottom: [number, number];
}

export interface StyleObjectHints {
  balance: Record<LangCode, string>;
  income: Record<LangCode, string>;
  expense: Record<LangCode, string>;
  housing: Record<LangCode, string>;
  cafe: Record<LangCode, string>;
  groceries: Record<LangCode, string>;
  transport: Record<LangCode, string>;
  extraCenter: Record<LangCode, string>;
  extraBottom: Record<LangCode, string>;
}

export interface ArtStyleDefinition {
  id: BaseThematicStyleId | ExclusiveStyleId;
  group: 'thematic' | 'exclusive';
  exclusiveFor?: UiStyle;
  icon: string;
  name: Record<LangCode, string>;
  fontFamily: string;
  canvasFontFamily: string;
  balanceWeight: number;
  letterSpacing: string;
  plates: ArtPlateKey[];
  moodBias?: ArtMoodGrade['id'][];
  palettes: ArtInkPalette[];
  objectHints: StyleObjectHints;
}

export interface ArtSceneHotspot {
  id: string;
  kind: 'balance' | 'income' | 'expense' | 'category';
  categoryId?: string;
  emoji: string;
  label: string;
  objectHint: string;
  amountUAH: number;
  formattedAmount: string;
  sharePct?: number;
  xPct: number;
  yPct: number;
  inkColor: string;
  transactions: Transaction[];
}

export interface ArtSceneModel {
  requestedStyleId: ArtStyleId;
  resolvedStyleId: ResolvedStyleId;
  resolvedStyleName: Record<LangCode, string>;
  resolvedStyleIcon: string;
  plateKey: ArtPlateKey;
  imageUrl: string;
  fontFamily: string;
  canvasFontFamily: string;
  balanceWeight: number;
  letterSpacing: string;
  mood: ArtMoodGrade;
  framing: ArtFramingCrop;
  layoutId: string;
  dateCorner: DateCorner;
  periodInk: string;
  seed: number;
  periodLabel: string;
  incomeUAH: number;
  expenseUAH: number;
  netUAH: number;
  hotspots: ArtSceneHotspot[];
  activeCategoryCount: number;
  txCount: number;
}

export const ART_MOOD_GRADES: ArtMoodGrade[] = [
  {
    id: 'golden',
    cssFilter: 'brightness(1.01) contrast(1.05) saturate(1.08)',
    canvasFilter: 'brightness(1.01) contrast(1.05) saturate(1.08)',
    tintOverlay:
      'radial-gradient(circle at 50% 18%, rgba(255, 224, 150, 0.10) 0%, rgba(10, 14, 24, 0.04) 72%, rgba(6, 10, 18, 0.14) 100%)',
  },
  {
    id: 'editorial',
    cssFilter: 'brightness(0.99) contrast(1.08) saturate(1.02)',
    canvasFilter: 'brightness(0.99) contrast(1.08) saturate(1.02)',
    tintOverlay:
      'radial-gradient(circle at 50% 24%, rgba(255, 244, 224, 0.06) 0%, rgba(12, 18, 30, 0.06) 72%, rgba(6, 10, 20, 0.18) 100%)',
  },
  {
    id: 'velvet',
    cssFilter: 'brightness(0.97) contrast(1.10) saturate(1.12) sepia(0.05)',
    canvasFilter: 'brightness(0.97) contrast(1.10) saturate(1.12) sepia(0.05)',
    tintOverlay:
      'radial-gradient(circle at 50% 18%, rgba(251, 191, 36, 0.08) 0%, rgba(18, 12, 24, 0.07) 70%, rgba(8, 6, 16, 0.20) 100%)',
  },
  {
    id: 'luminous',
    cssFilter: 'brightness(1.03) contrast(1.04) saturate(1.14)',
    canvasFilter: 'brightness(1.03) contrast(1.04) saturate(1.14)',
    tintOverlay:
      'radial-gradient(circle at 50% 20%, rgba(255, 238, 190, 0.10) 0%, rgba(8, 16, 28, 0.04) 72%, rgba(6, 10, 20, 0.14) 100%)',
  },
  {
    id: 'twilight',
    cssFilter: 'brightness(0.95) contrast(1.12) saturate(1.10) hue-rotate(-4deg)',
    canvasFilter: 'brightness(0.95) contrast(1.12) saturate(1.10) hue-rotate(-4deg)',
    tintOverlay:
      'radial-gradient(circle at 50% 20%, rgba(129, 140, 248, 0.09) 0%, rgba(15, 23, 42, 0.09) 70%, rgba(4, 7, 18, 0.22) 100%)',
  },
  {
    id: 'cinema',
    cssFilter: 'brightness(0.99) contrast(1.10) saturate(1.07) hue-rotate(4deg)',
    canvasFilter: 'brightness(0.99) contrast(1.10) saturate(1.07) hue-rotate(4deg)',
    tintOverlay:
      'radial-gradient(circle at 42% 24%, rgba(45, 212, 191, 0.08) 0%, rgba(10, 14, 24, 0.07) 70%, rgba(6, 9, 18, 0.20) 100%)',
  },
];

/**
 * Pixel-verified, object-locked anchor coordinates for ALL 21 cohesive real-object plates.
 * Every single plate has 100% realistic human-scale proportions and real drawn objects
 * (house/villa/castle, café patio/terrace, market cart/basket, full-size vehicle/scooter).
 * Income (LEFT) and Expenses (RIGHT) are strictly separated across opposite halves;
 * when flipX=true mirrors a plate horizontally, every x-coordinate mirrors via (100 - x).
 */
export const PLATE_ANCHORS: Record<ArtPlateKey, PlateAnchors> = {
  // ---- 6 Thematic Worlds (Every world contains real House, Café, Groceries & Vehicle/Cart) ----
  aztec_temple: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [22, 26],
    expense: [78, 26],
    housing: [27, 40], // Stepped Aztec stone pyramid temple & palace
    cafe: [69, 54], // Thatched Aztec feast pavilion & stone café tables
    groceries: [21, 82], // Aztec market baskets with corn, avocados, chili peppers & fruit
    transport: [66, 81], // Carved wooden Aztec two-wheeled cart & canal canoe
    extraCenter: [50, 68],
    extraBottom: [86, 84],
  },
  barbie_malibu: {
    dateCorner: 'top-left',
    balance: [50, 14], // Pastel Malibu sunset sky
    income: [22, 26], // Left ocean sunset sky
    expense: [78, 26], // Right ocean horizon
    housing: [22, 41], // Iconic pink mid-century Malibu Dreamhouse villa
    cafe: [76, 61], // Pink-and-white striped umbrella poolside café terrace
    groceries: [24, 79], // Pink-and-white boutique produce cart with strawberries & baguettes
    transport: [69, 80], // Full-size gleaming pastel-pink 1959 Cadillac convertible
    extraCenter: [50, 52],
    extraBottom: [47, 90],
  },
  starwars_citadel: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [22, 25],
    expense: [78, 25],
    housing: [22, 37], // Monumental domed sandstone galactic citadel palace
    cafe: [81, 60], // Glowing outdoor galactic cantina café terrace under awning
    groceries: [19, 79], // Galactic fruit & spice market stall overflowing with produce
    transport: [72, 79], // Parked metallic galactic landspeeder hover-vehicle
    extraCenter: [47, 63],
    extraBottom: [47, 90],
  },
  feudal_japan: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [22, 24],
    expense: [78, 24],
    housing: [22, 43], // Samurai castle & wooden Edo townhouse with glowing windows
    cafe: [84, 58], // Warm lantern-lit Japanese O-Chaya tea house café & diners
    groceries: [21, 80], // Edo wooden market baskets of persimmons, oranges, rice & greens
    transport: [69, 72], // Authentic feudal Japanese wooden two-wheeled pulled rickshaw cart
    extraCenter: [48, 61],
    extraBottom: [48, 90],
  },
  cyberpunk_neon: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [22, 25],
    expense: [78, 25],
    housing: [24, 41], // Towering cyberpunk neon residential apartment towers
    cafe: [82, 57], // Glowing rain-awning cyber ramen café & counter diners
    groceries: [18, 81], // Brightly lit night-market fresh fruit & grocery crates
    transport: [71, 77], // Sleek futuristic matte-obsidian cyberpunk sports car
    extraCenter: [49, 63],
    extraBottom: [47, 90],
  },
  gothic_castle: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [22, 24],
    expense: [78, 24],
    housing: [24, 40], // Lit cliffside Gothic castle & medieval stone residences
    cafe: [69, 60], // Candlelit Gothic medieval stone tavern & cobblestone café patio
    groceries: [19, 82], // Rustic medieval wooden market cart with apples, bread & pumpkins
    transport: [78, 80], // Ornate black Victorian Gothic horse-drawn carriage coach
    extraCenter: [46, 67],
    extraBottom: [47, 90],
  },

  // ---- 12 Cohesive Photorealistic, Oil & Film Scenes (100% Natural Scale, Visually Calibrated) ----
  real_nature_alpine: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [20, 58], // Traditional wooden Swiss alpine chalet
    cafe: [81, 61], // Elevated timber café veranda with diners
    groceries: [23, 81], // Wooden farmer's apple & bread cart
    transport: [71, 83], // Full-size forest-green Land Rover Defender
    extraCenter: [50, 68],
    extraBottom: [47, 90],
  },
  real_nature_tuscany: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [20, 48], // Honey-stone Tuscan farmhouse villa
    cafe: [80, 57], // Shaded wisteria pergola café table
    groceries: [22, 82], // Wooden farm stand crate with tomatoes, lemons & bread
    transport: [69, 81], // Full-size cream vintage Alfa Romeo Spider
    extraCenter: [48, 63],
    extraBottom: [47, 90],
  },
  real_nature_nordic: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [20, 47], // Traditional Nordic waterside timber cabin
    cafe: [82, 59], // Waterfront wooden café boathouse & deck
    groceries: [25, 84], // Wooden crate with wild blueberries, apples & bread
    transport: [71, 81], // Full-size silver-blue Volvo station wagon
    extraCenter: [49, 64],
    extraBottom: [47, 90],
  },
  real_oil_pastoral: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [21, 50], // Thatched stone country cottage
    cafe: [81, 61], // Country inn garden café veranda
    groceries: [29, 81], // Wooden fruit & bread harvest cart
    transport: [72, 81], // Full-size British racing-green touring car
    extraCenter: [49, 66],
    extraBottom: [48, 90],
  },
  real_oil_maritime: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [19, 45], // Warm brick Venetian canal townhouses
    cafe: [81, 62], // Waterfront café terrace under terracotta awning
    groceries: [22, 82], // Wooden dockside fruit & bread cart
    transport: [70, 82], // Full-size burgundy 1930s touring roadster
    extraCenter: [48, 65],
    extraBottom: [46, 90],
  },
  real_oil_autumn: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [19, 48], // Golden autumn honey-stone manor house
    cafe: [82, 61], // Cozy stone bakery café patio
    groceries: [24, 81], // Wooden orchard harvest wagon
    transport: [70, 81], // Full-size cream vintage touring car
    extraCenter: [49, 65],
    extraBottom: [47, 90],
  },
  real_city_bistro: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [24, 48], // Limestone Parisian apartment facade
    cafe: [84, 67], // Sidewalk marble bistro table with coffee & croissants
    groceries: [21, 80], // Wooden produce cart with baguettes & tomatoes
    transport: [68, 82], // Mint Vespa scooter on cobblestones
    extraCenter: [50, 67],
    extraBottom: [46, 90],
  },
  real_city_prague: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [23, 49], // Historic baroque townhouse facade
    cafe: [79, 63], // Street-level European sidewalk café patio
    groceries: [21, 80], // Artisan wooden farmers market stand
    transport: [70, 82], // Full-size midnight-blue Alfa Romeo coupe
    extraCenter: [48, 66],
    extraBottom: [46, 90],
  },
  real_city_kyoto: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [22, 26],
    expense: [78, 26],
    housing: [22, 45], // Traditional dark-cedar Kyoto machiya townhouses
    cafe: [83, 59], // Traditional Kyoto street café porch with kimono guests
    groceries: [18, 79], // Wooden Japanese greengrocer stand with oranges & apples
    transport: [73, 76], // Full-size vintage cream classic Japanese compact car
    extraCenter: [48, 63],
    extraBottom: [47, 90],
  },
  real_coast_amalfi: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [19, 53], // Whitewashed cliffside Mediterranean villa
    cafe: [82, 62], // Striped-awning sidewalk café patio
    groceries: [23, 79], // Wooden lemon, fig & bread vendor cart
    transport: [74, 80], // Full-size glossy red Italian convertible
    extraCenter: [49, 66],
    extraBottom: [47, 90],
  },
  real_coast_santorini: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [20, 52], // Whitewashed Cycladic hillside villas
    cafe: [81, 61], // Raised caldera terrace café patio
    groceries: [24, 83], // Woven basket & fruit/bread market crate
    transport: [69, 82], // Full-size pearl-white Mercedes convertible
    extraCenter: [49, 66],
    extraBottom: [46, 90],
  },
  real_coast_riviera: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [19, 46], // Ochre French Riviera villas
    cafe: [76, 61], // Blue-striped awning sidewalk café terrace
    groceries: [20, 80], // Open-air market stand with peaches, figs & baguettes
    transport: [74, 82], // Full-size navy Mercedes cabriolet
    extraCenter: [48, 66],
    extraBottom: [46, 90],
  },

  // ---- 3 Pixar 3D Storybook Scenes ----
  pixar_village: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [26, 46], // Storybook hillside cottage
    cafe: [38, 67], // Pixar fox with coffee mug
    groceries: [18, 82], // Market basket of apples & bread
    transport: [75, 76], // Hedgehog driving vintage car
    extraCenter: [74, 54],
    extraBottom: [48, 90],
  },
  pixar_harbor: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [22, 46], // Pastel harbor homes
    cafe: [76, 54], // Cat sipping espresso
    groceries: [18, 82], // Pier fruit & baguette basket
    transport: [75, 79], // Puppy riding teal scooter
    extraCenter: [50, 67],
    extraBottom: [47, 90],
  },
  pixar_mountain: {
    dateCorner: 'top-left',
    balance: [50, 15],
    income: [22, 29],
    expense: [78, 29],
    housing: [25, 55], // Storybook pine cabin
    cafe: [65, 62], // Bear cub drinking cocoa on porch
    groceries: [22, 84], // Picnic harvest basket
    transport: [74, 80], // Squirrel in red camper van
    extraCenter: [50, 70],
    extraBottom: [47, 90],
  },
};

// High-contrast, clean cinema typography palettes:
// - Balance & ALL category labels/amounts are crisp pure WHITE (#ffffff) with dark contour so they NEVER blend into artwork colors
// - Income is ALWAYS vivid Emerald Green; Expenses is ALWAYS vivid Crimson Red
const WHITE_SLOTS: Record<SlotKey, string> = {
  housing: '#ffffff',
  cafe: '#ffffff',
  groceries: '#ffffff',
  transport: '#ffffff',
  extraCenter: '#ffffff',
  extraBottom: '#ffffff',
};

const PALETTES_GOLDEN_SKY: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#00f57a',
    expenseInk: '#ff2442',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff66',
    expenseInk: '#ff3355',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
];

const PALETTES_BARBIE: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#00ff7b',
    expenseInk: '#ff1e4d',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    expenseInk: '#e60039',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
];

const PALETTES_NOCTURNE: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff77',
    expenseInk: '#ff3355',
    periodInk: '#ffffff',
    slotInks: WHITE_SLOTS,
  },
];

const DEFAULT_HINTS = (
  bal: [string, string, string],
  inc: [string, string, string],
  exp: [string, string, string],
  hou: [string, string, string],
  caf: [string, string, string],
  gro: [string, string, string],
  tra: [string, string, string],
  ec: [string, string, string],
  eb: [string, string, string]
): StyleObjectHints => ({
  balance: { ru: bal[0], uk: bal[1], en: bal[2] },
  income: { ru: inc[0], uk: inc[1], en: inc[2] },
  expense: { ru: exp[0], uk: exp[1], en: exp[2] },
  housing: { ru: hou[0], uk: hou[1], en: hou[2] },
  cafe: { ru: caf[0], uk: caf[1], en: caf[2] },
  groceries: { ru: gro[0], uk: gro[1], en: gro[2] },
  transport: { ru: tra[0], uk: tra[1], en: tra[2] },
  extraCenter: { ru: ec[0], uk: ec[1], en: ec[2] },
  extraBottom: { ru: eb[0], uk: eb[1], en: eb[2] },
});

export const ART_STYLE_DEFINITIONS: ArtStyleDefinition[] = [
  // ============== 10 BASE THEMATIC STYLES ==============
  {
    id: 'aztec',
    group: 'thematic',
    icon: '🗿',
    name: { ru: 'Империя Ацтеков', uk: 'Імперія Ацтеків', en: 'Aztec Empire' },
    fontFamily: "'Kelly Slab', 'Cinzel', Georgia, serif",
    canvasFontFamily: '"Kelly Slab", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.04em',
    plates: ['aztec_temple'],
    moodBias: ['golden', 'velvet', 'luminous', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Небо над пирамидой', 'Небо над пірамідою', 'Sky above the pyramid'],
      ['Горный хребет джунглей', 'Гірський хребет джунглів', 'Emerald jungle mountains'],
      ['Закатные лучи солнца', 'Західні промені сонця', 'Blazing sunset rays'],
      ['Ступенчатая пирамида-дворец', 'Ступінчаста піраміда-палац', 'Stepped Aztec temple palace'],
      ['Каменная трапезная с какао', 'Кам’яна трапезна з какао', 'Aztec cacao courtyard pavilion'],
      ['Рынок с кукурузой и фруктами', 'Ринок із кукурудзою та фруктами', 'Aztec corn & fruit market'],
      ['Резная повозка и лодка у канала', 'Різьблений візок і човен біля каналу', 'Carved Aztec wooden cart & canoe'],
      ['Каменная мостовая у террасы', 'Кам’яна бруківка біля тераси', 'Sunlit stone causeway'],
      ['Канал с деревянными лодками', 'Канал із дерев’яними човнами', 'Canal with wooden canoes']
    ),
  },
  {
    id: 'barbie',
    group: 'thematic',
    icon: '💖',
    name: { ru: 'Стиль Барби', uk: 'Стиль Барбі', en: 'Barbie Malibu' },
    fontFamily: "'Pacifico', 'Marck Script', cursive",
    canvasFontFamily: '"Pacifico", cursive',
    balanceWeight: 400,
    letterSpacing: '0.02em',
    plates: ['barbie_malibu'],
    moodBias: ['luminous', 'golden', 'cinema', 'editorial'],
    palettes: PALETTES_BARBIE,
    objectHints: DEFAULT_HINTS(
      ['Закат над Малибу', 'Захід над Малібу', 'Malibu sunset sky'],
      ['Закатное небо слева', 'Західне небо зліва', 'Left Malibu sunset'],
      ['Океанский горизонт справа', 'Океанський горизонт справа', 'Right Pacific horizon'],
      ['Розовая вилла мечты', 'Рожева вілла мрії', 'Pink Malibu Dreamhouse'],
      ['Кафе-терраса под полосатыми зонтами', 'Кафе-тераса під смугастими парасольками', 'Striped umbrella café patio'],
      ['Бутиковая тележка фруктов и выпечки', 'Бутиковий візок фруктів і випічки', 'Boutique fruit & bakery cart'],
      ['Розовый кабриолет Cadillac', 'Рожевий кабріолет Cadillac', 'Pink 1959 Cadillac convertible'],
      ['Тропический сад виллы', 'Тропічний сад вілли', 'Tropical villa garden'],
      ['Розовая подъездная дорожка', 'Рожева під’їзна доріжка', 'Blush stone driveway']
    ),
  },
  {
    id: 'starwars',
    group: 'thematic',
    icon: '🚀',
    name: { ru: 'Звёздные Войны', uk: 'Зоряні Війни', en: 'Star Wars Saga' },
    fontFamily: "'Russo One', 'Oswald', sans-serif",
    canvasFontFamily: '"Russo One", sans-serif',
    balanceWeight: 400,
    letterSpacing: '0.05em',
    plates: ['starwars_citadel'],
    moodBias: ['cinema', 'twilight', 'golden', 'velvet'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Звёздное небо галактики', 'Зоряне небо галактики', 'Starlit galactic sky'],
      ['Звёздная туманность слева', 'Зоряна туманність зліва', 'Left nebula sky'],
      ['Двойные солнца справа', 'Подвійні сонця справа', 'Twin suns horizon'],
      ['Дворец-цитадель на утёсе', 'Палац-цитадель на скелі', 'Cliffside galactic citadel'],
      ['Открытая галактическая кантина', 'Відкрита галактична кантина', 'Outdoor galactic cantina café'],
      ['Рынок экзотических фруктов и специй', 'Ринок екзотичних фруктів і спецій', 'Galactic fruit & spice stall'],
      ['Припаркованный лэндспидер', 'Припаркований лендспідер', 'Parked galactic landspeeder'],
      ['Променад над каньоном', 'Променад над каньйоном', 'Canyon stone promenade'],
      ['Каменная посадочная площадка', 'Кам’яна посадкова площадка', 'Stone landing terrace']
    ),
  },
  {
    id: 'feudal_japan',
    group: 'thematic',
    icon: '⛩️',
    name: { ru: 'Феодальная Япония', uk: 'Феодальна Японія', en: 'Feudal Japan' },
    fontFamily: "'Oranienbaum', 'Cormorant Garamond', Georgia, serif",
    canvasFontFamily: '"Oranienbaum", Georgia, serif',
    balanceWeight: 400,
    letterSpacing: '0.04em',
    plates: ['feudal_japan'],
    moodBias: ['velvet', 'golden', 'twilight', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Закат над Фудзиямой', 'Захід над Фудзіямою', 'Mt. Fuji twilight sky'],
      ['Облака над замком слева', 'Хмари над замком зліва', 'Sunset sky over castle'],
      ['Склон Фудзи справа', 'Схил Фудзі справа', 'Mt. Fuji horizon'],
      ['Замок сёгуна и дом Эдо', 'Замок сьоґуна і будинок Едо', 'Samurai castle & Edo house'],
      ['Чайный домик с фонарями', 'Чайний будиночок із ліхтарями', 'Lantern-lit tea house café'],
      ['Лавка с хурмой, рисом и овощами', 'Крамниця з хурмою, рисом і овочами', 'Edo produce & rice market'],
      ['Японская тележка-рикша', 'Японський візок-рикша', 'Traditional Japanese rickshaw cart'],
      ['Мощёная улица Эдо', 'Брукована вулиця Едо', 'Edo cobblestone street'],
      ['Каменная дорога у лавок', 'Кам’яна дорога біля крамниць', 'Lantern stone lane']
    ),
  },
  {
    id: 'cyberpunk',
    group: 'thematic',
    icon: '🌆',
    name: { ru: 'Киберпанк 2099', uk: 'Кіберпанк 2099', en: 'Cyberpunk 2099' },
    fontFamily: "'JetBrains Mono', 'Oswald', monospace",
    canvasFontFamily: '"JetBrains Mono", monospace',
    balanceWeight: 800,
    letterSpacing: '0.03em',
    plates: ['cyberpunk_neon'],
    moodBias: ['cinema', 'twilight', 'luminous', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Ночное небо мегаполиса', 'Нічне небо мегаполісу', 'Metropolis night sky'],
      ['Башни мегаполиса слева', 'Вежі мегаполісу зліва', 'Left mega-towers'],
      ['Неоновый горизонт справа', 'Неоновий горизонт справа', 'Right neon skyline'],
      ['Высотный жилой мегадом', 'Висотний житловий мегадім', 'High-rise cyber apartments'],
      ['Ночная раменная под навесом', 'Нічна раменна під навісом', 'Neon street ramen bar'],
      ['Ночной рынок свежих продуктов', 'Нічний ринок свіжих продуктів', 'Night-market produce crates'],
      ['Футуристичный кибер-спорткар', 'Футуристичний кібер-спорткар', 'Futuristic cyberpunk sports car'],
      ['Мокрый неоновый проспект', 'Мокрий неоновий проспект', 'Rain-slick neon avenue'],
      ['Сверкающий мокрый асфальт', 'Блискучий мокрий асфальт', 'Wet neon asphalt']
    ),
  },
  {
    id: 'real_nature',
    group: 'thematic',
    icon: '🏔️',
    name: { ru: 'Природа · Фото', uk: 'Природа · Фото', en: 'Nature Photo' },
    fontFamily: "'Philosopher', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_nature_alpine', 'real_nature_tuscany', 'real_nature_nordic'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Солнечное небо над долиной', 'Сонячне небо над долиною', 'Sunlit alpine sky'],
      ['Солнечная крона слева', 'Сонячна крона зліва', 'Sunlit left canopy'],
      ['Золотой склон справа', 'Золотий схил справа', 'Golden right ridge'],
      ['Домик / вилла на склоне', 'Будиночок / вілла на схилі', 'Chalet / stone villa'],
      ['Терраса кафе на свежем воздухе', 'Тераса кафе на свіжому повітрі', 'Outdoor cafe veranda'],
      ['Фермерская тележка и корзина', 'Фермерський візок і кошик', 'Farmers produce cart'],
      ['Автомобиль на горной дороге', 'Автомобіль на гірській дорозі', 'Touring car on road'],
      ['Долина и озеро', 'Долина й озеро', 'Mountain valley'],
      ['Загородная дорога', 'Заміська дорога', 'Country village road']
    ),
  },
  {
    id: 'real_oil',
    group: 'thematic',
    icon: '🎨',
    name: { ru: 'Живопись маслом', uk: 'Живопис олією', en: 'Oil Painting' },
    fontFamily: "'Playfair Display', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.01em',
    plates: ['real_oil_pastoral', 'real_oil_maritime', 'real_oil_autumn'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотое небо маслом', 'Золоте небо олією', 'Golden oil sky'],
      ['Солнечная ветвь слева', 'Сонячна гілка зліва', 'Sunlit left bough'],
      ['Осенний свет справа', 'Осіннє світло справа', 'Autumn right light'],
      ['Каменный дом у площади', 'Кам’яний дім біля площі', 'Stone village manor'],
      ['Уютная веранда кафе', 'Затишна веранда кафе', 'Cozy cafe veranda'],
      ['Тележка с урожаем и хлебом', 'Візок із врожаєм та хлібом', 'Wooden harvest cart'],
      ['Винтажный автомобиль у дороги', 'Вінтажний автомобіль біля дороги', 'Classic touring car'],
      ['Золотые лучи на брусчатке', 'Золоті промені на бруківці', 'Golden lane shimmer'],
      ['Каменная набережная', 'Кам’яна набережна', 'Stone embankment']
    ),
  },
  {
    id: 'real_city',
    group: 'thematic',
    icon: '📷',
    name: { ru: 'Город · Плёнка 35mm', uk: 'Місто · Плівка 35mm', en: '35mm Film City' },
    fontFamily: "'Oswald', 'Rubik', sans-serif",
    canvasFontFamily: '"Oswald", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.04em',
    plates: ['real_city_bistro', 'real_city_prague', 'real_city_kyoto'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Закат над бульваром', 'Захід над бульваром', 'Boulevard golden hour'],
      ['Цветущий балкон слева', 'Квітучий балкон зліва', 'Left flowering balcony'],
      ['Старинный фонарь справа', 'Старовинний ліхтар справа', 'Right vintage streetlamp'],
      ['Исторический фасад дома', 'Історичний фасад будинку', 'Historic townhouse'],
      ['Уличное кафе под навесом', 'Вуличне кафе під навісом', 'Sidewalk cafe patio'],
      ['Рыночная лавка и корзина', 'Ринкова крамниця і кошик', 'Artisan market stand'],
      ['Авто / скутер на мостовой', 'Авто / скутер на бруківці', 'Coupe / scooter on street'],
      ['Перспектива старой площади', 'Перспектива старої площі', 'Old town square'],
      ['Тёплая брусчатка', 'Тепла бруківка', 'Warm cobblestones']
    ),
  },
  {
    id: 'real_coast',
    group: 'thematic',
    icon: '🌊',
    name: { ru: 'Море и закат', uk: 'Море і захід', en: 'Coastal Sunset' },
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    canvasFontFamily: '"Cormorant Garamond", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.03em',
    plates: ['real_coast_amalfi', 'real_coast_santorini', 'real_coast_riviera'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Горизонт бирюзового моря', 'Горизонт бірюзового моря', 'Turquoise sea horizon'],
      ['Цитрусовая ветвь слева', 'Цитрусова гілка зліва', 'Left citrus branch'],
      ['Цветущая арка справа', 'Квітуча арка справа', 'Right flowered pergola'],
      ['Прибрежная вилла над бухтой', 'Прибережна вілла над бухтою', 'Coastal hillside villa'],
      ['Терраса кафе у моря', 'Тераса кафе біля моря', 'Seaside cafe terrace'],
      ['Уличная тележка с фруктами', 'Вуличний візок із фруктами', 'Coastal produce stand'],
      ['Кабриолет на набережной', 'Кабріолет на набережній', 'Coastal convertible'],
      ['Солнечная дорожка на воде', 'Сонячна доріжка на воді', 'Sunlit sea shimmer'],
      ['Каменный променад', 'Кам’яний променад', 'Riviera promenade']
    ),
  },
  {
    id: 'pixar',
    group: 'thematic',
    icon: '🎬',
    name: { ru: 'Pixar 3D', uk: 'Pixar 3D', en: 'Pixar 3D' },
    fontFamily: "'Balsamiq Sans', 'Comfortaa', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['pixar_village', 'pixar_harbor', 'pixar_mountain'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Киношные лучи солнца', 'Кіношні промені сонця', 'Golden film sunbeams'],
      ['Зелёная ветвь слева', 'Зелена гілка зліва', 'Left sunlit branch'],
      ['Тёплые фонарики справа', 'Теплі ліхтарики справа', 'Right glowing lanterns'],
      ['Сказочный домик', 'Казковий будиночок', 'Storybook cottage'],
      ['Герой с кружкой кофе', 'Герой із кухлем кави', 'Character with coffee'],
      ['Корзина яблок и хлеба', 'Кошик яблук і хліба', 'Storybook harvest basket'],
      ['Ретро-машинка / скутер', 'Ретро-машинка / скутер', 'Vintage car / scooter'],
      ['Уютная улочка', 'Затишна вуличка', 'Storybook lane'],
      ['Каменная тропа', 'Кам’яна стежка', 'Sunlit stone path']
    ),
  },

  // ============== 6 THEME-EXCLUSIVE OBJECT-RICH WORLDS (1 PER UI THEME — ZERO ABSTRACT PLATES!) ==============
  {
    id: 'excl_gothic_castle',
    group: 'exclusive',
    exclusiveFor: 'gothic',
    icon: '🩸',
    name: { ru: 'Замок и Кровавая луна', uk: 'Замок і Кривавий місяць', en: 'Blood Moon Castle' },
    fontFamily: "'Cinzel', 'Cormorant Garamond', Georgia, serif",
    canvasFontFamily: '"Cinzel", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.06em',
    plates: ['gothic_castle'],
    moodBias: ['twilight', 'velvet', 'editorial', 'cinema'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Ночное небо и полная луна', 'Нічне небо і повний місяць', 'Moonlit Gothic sky'],
      ['Шпили замка слева', 'Шпилі замку зліва', 'Castle spires on left'],
      ['Полная луна справа', 'Повний місяць справа', 'Glowing full moon on right'],
      ['Готический замок на скале', 'Готичний замок на скелі', 'Cliffside Gothic castle'],
      ['Средневековая таверна со свечами', 'Середньовічна таверна зі свічками', 'Candlelit Gothic tavern patio'],
      ['Ночная тележка с яблоками и хлебом', 'Нічний візок із яблуками й хлібом', 'Medieval produce & bread cart'],
      ['Чёрная готическая карета', 'Чорна готична карета', 'Ornate black Gothic carriage'],
      ['Туманная площадь старого города', 'Туманна площа старого міста', 'Misty cobbled square'],
      ['Мощёная дорога у кареты', 'Брукована дорога біля карети', 'Moonlit cobblestones']
    ),
  },
  {
    id: 'excl_organic_druid',
    group: 'exclusive',
    exclusiveFor: 'organic',
    icon: '🍃',
    name: { ru: 'Скандинавский фьорд', uk: 'Скандинавський фіорд', en: 'Nordic Fjord' },
    fontFamily: "'Philosopher', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_nature_nordic'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Рассвет над фьордом', 'Світанок над фіордом', 'Fjord sunrise'],
      ['Берёзовая ветвь слева', 'Березова гілка зліва', 'Left sunlit birch'],
      ['Золотой склон справа', 'Золотий схил справа', 'Right golden slope'],
      ['Домик у пристани', 'Будиночок біля пристані', 'Lakeside timber cabin'],
      ['Кафе на деревянном пирсе', 'Кафе на дерев’яному пірсі', 'Waterfront cafe deck'],
      ['Ящик лесных ягод и хлеба', 'Ящик лісових ягід та хліба', 'Woodland berry crate'],
      ['Универсал у дороги', 'Універсал біля дороги', 'Touring wagon'],
      ['Зеркало чистой воды', 'Дзеркало чистої води', 'Crystal lake mirror'],
      ['Каменная кромка озера', 'Кам’яна кромка озера', 'Pebbled lakeshore']
    ),
  },
  {
    id: 'excl_glass_aurora',
    group: 'exclusive',
    exclusiveFor: 'glass',
    icon: '🏝️',
    name: { ru: 'Закат Санторини', uk: 'Захід Санторіні', en: 'Santorini Sunset' },
    fontFamily: "'Oswald', sans-serif",
    canvasFontFamily: '"Oswald", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.05em',
    plates: ['real_coast_santorini'],
    moodBias: ['luminous', 'cinema', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Горизонт Эгейского моря', 'Горизонт Егейського моря', 'Aegean horizon'],
      ['Ветвь инжира слева', 'Гілка інжиру зліва', 'Left fig branch'],
      ['Каменная арка справа', 'Кам’яна арка справа', 'Right stone arch'],
      ['Белоснежная вилла', 'Білосніжна вілла', 'White Cycladic villa'],
      ['Терраса кафе над бухтой', 'Тераса кафе над бухтою', 'Caldera cafe patio'],
      ['Корзина фруктов и хлеба', 'Кошик фруктів і хліба', 'Market fruit crate'],
      ['Белый кабриолет', 'Білий кабріолет', 'Pearl-white convertible'],
      ['Бирюзовая бухта', 'Бірюзова бухта', 'Turquoise bay'],
      ['Морской променад', 'Морський променад', 'Sea promenade']
    ),
  },
  {
    id: 'excl_neomorph_miniature',
    group: 'exclusive',
    exclusiveFor: 'neomorph',
    icon: '🧸',
    name: { ru: 'Лесной привал 3D', uk: 'Лісовий привал 3D', en: 'Woodland Cabin 3D' },
    fontFamily: "'Balsamiq Sans', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['pixar_mountain'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Лучи над горами', 'Промені над горами', 'Mountain sunbeams'],
      ['Сосновая ветвь слева', 'Соснова гілка зліва', 'Left pine bough'],
      ['Осенние фонарики справа', 'Осінні ліхтарики справа', 'Right autumn lanterns'],
      ['Бревенчатый домик', 'Зрубний будиночок', 'Storybook pine cabin'],
      ['Медвежонок с какао', 'Ведмежа з какао', 'Bear cub with cocoa'],
      ['Корзина для пикника', 'Кошик для пікніка', 'Picnic harvest basket'],
      ['Красный мини-кемпер', 'Червоний міні-кемпер', 'Red toy camper'],
      ['Лесная полянка', 'Лісова галявина', 'Autumn glade'],
      ['Тропинка среди листьев', 'Стежка серед листя', 'Forest trail']
    ),
  },
  {
    id: 'excl_minimal_noir',
    group: 'exclusive',
    exclusiveFor: 'minimal',
    icon: '🎞️',
    name: { ru: 'Вечерняя Прага', uk: 'Вечірня Прага', en: 'Prague Film Noir' },
    fontFamily: "'Marcellus', Georgia, serif",
    canvasFontFamily: '"Marcellus", Georgia, serif',
    balanceWeight: 400,
    letterSpacing: '0.05em',
    plates: ['real_city_prague'],
    moodBias: ['editorial', 'twilight', 'cinema'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Небо старого города', 'Небо старого міста', 'Old-town sky'],
      ['Цветущий балкон слева', 'Квітучий балкон зліва', 'Left balcony'],
      ['Старинный фонарь справа', 'Старовинний ліхтар справа', 'Right streetlamp'],
      ['Исторический фасад', 'Історичний фасад', 'Historic townhouse'],
      ['Уличная терраса кафе', 'Вулична тераса кафе', 'Sidewalk cafe patio'],
      ['Фермерская лавка', 'Фермерська крамниця', 'Farmers market stand'],
      ['Тёмно-синее купе', 'Темно-синє купе', 'Midnight-blue coupe'],
      ['Старинная площадь', 'Старовинна площа', 'Historic square'],
      ['Вечерняя брусчатка', 'Вечірня бруківка', 'Evening cobblestones']
    ),
  },
  {
    id: 'excl_base_artdeco',
    group: 'exclusive',
    exclusiveFor: 'base',
    icon: '🥐',
    name: { ru: 'Парижское бистро', uk: 'Паризьке бістро', en: 'Paris Bistro' },
    fontFamily: "'Yeseva One', 'Playfair Display', Georgia, serif",
    canvasFontFamily: '"Yeseva One", Georgia, serif',
    balanceWeight: 400,
    letterSpacing: '0.03em',
    plates: ['real_city_bistro'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Закат над Парижем', 'Захід над Парижем', 'Parisian sunset'],
      ['Балкон в цветах слева', 'Балкон у квітах зліва', 'Left flower balcony'],
      ['Кованый фонарь справа', 'Кований ліхтар справа', 'Right iron streetlamp'],
      ['Парижский фасад', 'Паризький фасад', 'Limestone apartment'],
      ['Мраморный столик бистро', 'Мармуровий столик бістро', 'Sidewalk bistro table'],
      ['Тележка с багетами', 'Візок із багетами', 'Market produce cart'],
      ['Мятный скутер Vespa', 'М’ятний скутер Vespa', 'Mint Vespa scooter'],
      ['Бульвар на закате', 'Бульвар на заході', 'Cobblestone avenue'],
      ['Мостовая в лучах', 'Бруківка в променях', 'Sunlit stones']
    ),
  },
];

export const BASE_THEMATIC_STYLES = ART_STYLE_DEFINITIONS.filter((s) => s.group === 'thematic');

/**
 * 21-world Object-Verified Random Deck! Every single artwork has real personalized objects
 * (home, café, groceries, vehicle) at natural human scale — ZERO abstract/empty scenes
 * (42 distinct compositions across normal + mirrored cycles!).
 */
interface RandomWorldEntry {
  id: string;
  plateKey: ArtPlateKey;
  baseStyleId: BaseThematicStyleId | ExclusiveStyleId;
  icon: string;
  name: Record<LangCode, string>;
  fontFamily: string;
  canvasFontFamily: string;
  balanceWeight: number;
  letterSpacing: string;
  moodId: ArtMoodGrade['id'];
}

export const RANDOM_WORLD_DECK: RandomWorldEntry[] = [
  { id: 'rnd_aztec', plateKey: 'aztec_temple', baseStyleId: 'aztec', icon: '🗿', name: { ru: 'Империя Ацтеков', uk: 'Імперія Ацтеків', en: 'Aztec Empire' }, fontFamily: "'Kelly Slab', Georgia, serif", canvasFontFamily: '"Kelly Slab", Georgia, serif', balanceWeight: 700, letterSpacing: '0.04em', moodId: 'golden' },
  { id: 'rnd_cyberpunk', plateKey: 'cyberpunk_neon', baseStyleId: 'cyberpunk', icon: '🌆', name: { ru: 'Киберпанк 2099', uk: 'Кіберпанк 2099', en: 'Cyberpunk 2099' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'cinema' },
  { id: 'rnd_barbie', plateKey: 'barbie_malibu', baseStyleId: 'barbie', icon: '💖', name: { ru: 'Стиль Барби', uk: 'Стиль Барбі', en: 'Barbie Malibu' }, fontFamily: "'Pacifico', cursive", canvasFontFamily: '"Pacifico", cursive', balanceWeight: 400, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_alpine', plateKey: 'real_nature_alpine', baseStyleId: 'real_nature', icon: '🏔️', name: { ru: 'Золотые Альпы', uk: 'Золоті Альпи', en: 'Golden Alps' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_japan', plateKey: 'feudal_japan', baseStyleId: 'feudal_japan', icon: '⛩️', name: { ru: 'Феодальная Япония', uk: 'Феодальна Японія', en: 'Feudal Japan' }, fontFamily: "'Oranienbaum', Georgia, serif", canvasFontFamily: '"Oranienbaum", Georgia, serif', balanceWeight: 400, letterSpacing: '0.04em', moodId: 'velvet' },
  { id: 'rnd_starwars', plateKey: 'starwars_citadel', baseStyleId: 'starwars', icon: '🚀', name: { ru: 'Звёздные Войны', uk: 'Зоряні Війни', en: 'Star Wars Saga' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 400, letterSpacing: '0.05em', moodId: 'cinema' },
  { id: 'rnd_amalfi', plateKey: 'real_coast_amalfi', baseStyleId: 'real_coast', icon: '🍋', name: { ru: 'Побережье Амальфи', uk: 'Узбережжя Амальфі', en: 'Amalfi Coast' }, fontFamily: "'Cormorant Garamond', Georgia, serif", canvasFontFamily: '"Cormorant Garamond", Georgia, serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_pixar_village', plateKey: 'pixar_village', baseStyleId: 'pixar', icon: '🦊', name: { ru: 'Pixar · Сказочная деревня', uk: 'Pixar · Казкове село', en: 'Pixar Village' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_venice', plateKey: 'real_oil_maritime', baseStyleId: 'real_oil', icon: '🛶', name: { ru: 'Венецианский закат', uk: 'Венеціанський захід', en: 'Venetian Canal' }, fontFamily: "'Marck Script', cursive", canvasFontFamily: '"Marck Script", cursive', balanceWeight: 400, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_paris', plateKey: 'real_city_bistro', baseStyleId: 'real_city', icon: '🥐', name: { ru: 'Парижское бистро', uk: 'Паризьке бістро', en: 'Paris Bistro 35mm' }, fontFamily: "'Yeseva One', Georgia, serif", canvasFontFamily: '"Yeseva One", Georgia, serif', balanceWeight: 400, letterSpacing: '0.03em', moodId: 'editorial' },
  { id: 'rnd_gothic_castle', plateKey: 'gothic_castle', baseStyleId: 'excl_gothic_castle', icon: '🩸', name: { ru: 'Замок и Кровавая луна', uk: 'Замок і Кривавий місяць', en: 'Blood Moon Castle' }, fontFamily: "'Cinzel', Georgia, serif", canvasFontFamily: '"Cinzel", Georgia, serif', balanceWeight: 900, letterSpacing: '0.06em', moodId: 'twilight' },
  { id: 'rnd_santorini', plateKey: 'real_coast_santorini', baseStyleId: 'real_coast', icon: '🏝️', name: { ru: 'Закат Санторини', uk: 'Захід Санторіні', en: 'Santorini Sunset' }, fontFamily: "'Cormorant Garamond', Georgia, serif", canvasFontFamily: '"Cormorant Garamond", Georgia, serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_tuscany', plateKey: 'real_nature_tuscany', baseStyleId: 'real_nature', icon: '🍷', name: { ru: 'Тосканские холмы', uk: 'Тосканські пагорби', en: 'Tuscan Hills' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_pixar_harbor', plateKey: 'pixar_harbor', baseStyleId: 'pixar', icon: '⛵', name: { ru: 'Pixar · Ривьера', uk: 'Pixar · Рив’єра', en: 'Pixar Harbor' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_prague', plateKey: 'real_city_prague', baseStyleId: 'real_city', icon: '🎞️', name: { ru: 'Вечерняя Прага', uk: 'Вечірня Прага', en: 'Prague Film Noir' }, fontFamily: "'Oswald', sans-serif", canvasFontFamily: '"Oswald", sans-serif', balanceWeight: 700, letterSpacing: '0.04em', moodId: 'editorial' },
  { id: 'rnd_oil_pastoral', plateKey: 'real_oil_pastoral', baseStyleId: 'real_oil', icon: '🎨', name: { ru: 'Пастораль маслом', uk: 'Пастораль олією', en: 'Pastoral Oil' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.01em', moodId: 'golden' },
  { id: 'rnd_nordic', plateKey: 'real_nature_nordic', baseStyleId: 'real_nature', icon: '🌫️', name: { ru: 'Скандинавский фьорд', uk: 'Скандинавський фіорд', en: 'Nordic Fjord' }, fontFamily: "'Marcellus', Georgia, serif", canvasFontFamily: '"Marcellus", Georgia, serif', balanceWeight: 400, letterSpacing: '0.04em', moodId: 'twilight' },
  { id: 'rnd_riviera', plateKey: 'real_coast_riviera', baseStyleId: 'real_coast', icon: '🌴', name: { ru: 'Лазурный берег', uk: 'Лазуровий берег', en: 'French Riviera' }, fontFamily: "'Pacifico', cursive", canvasFontFamily: '"Pacifico", cursive', balanceWeight: 400, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_kyoto_lane', plateKey: 'real_city_kyoto', baseStyleId: 'real_city', icon: '🏮', name: { ru: 'Переулок фонарей', uk: 'Провулок ліхтарів', en: 'Lantern Lane' }, fontFamily: "'Oranienbaum', Georgia, serif", canvasFontFamily: '"Oranienbaum", Georgia, serif', balanceWeight: 400, letterSpacing: '0.04em', moodId: 'velvet' },
  { id: 'rnd_pixar_mountain', plateKey: 'pixar_mountain', baseStyleId: 'pixar', icon: '🧸', name: { ru: 'Pixar · Лесной привал', uk: 'Pixar · Лісовий привал', en: 'Pixar Mountain' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_oil_autumn', plateKey: 'real_oil_autumn', baseStyleId: 'real_oil', icon: '🍁', name: { ru: 'Золотая осень маслом', uk: 'Золота осінь олією', en: 'Autumn Oil Manor' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'velvet' },
];

export function getExclusiveStylesForUiTheme(uiStyle: UiStyle): ArtStyleDefinition[] {
  return ART_STYLE_DEFINITIONS.filter((s) => s.group === 'exclusive' && s.exclusiveFor === uiStyle);
}

export function getStyleDefinitionById(
  id: BaseThematicStyleId | ExclusiveStyleId
): ArtStyleDefinition {
  return ART_STYLE_DEFINITIONS.find((s) => s.id === id) || BASE_THEMATIC_STYLES[0];
}

export function isValidArtStyleId(value: string, uiStyle: UiStyle): value is ArtStyleId {
  if (value === 'random') return true;
  if (BASE_THEMATIC_STYLES.some((s) => s.id === value)) return true;
  return getExclusiveStylesForUiTheme(uiStyle).some((s) => s.id === value);
}

export function getDropdownStyleGroups(uiStyle: UiStyle, lang: LangCode) {
  const exclusive = getExclusiveStylesForUiTheme(uiStyle);
  return {
    special: [
      {
        id: 'random' as ArtStyleId,
        icon: '🎲',
        label: pickLang(
          lang,
          'Random Style (21 Worlds)',
          'Случайный стиль (21 мир)',
          'Випадковий стиль (21 світ)'
        ),
      },
    ],
    exclusiveGroupLabel: pickLang(
      lang,
      'Exclusive for Current Theme',
      'Эксклюзив выбранной темы',
      'Ексклюзив обраної теми'
    ),
    exclusive: exclusive.map((s) => ({
      id: s.id as ArtStyleId,
      icon: s.icon,
      label: s.name[lang] || s.name.ru,
    })),
    thematicGroupLabel: pickLang(
      lang,
      '10 Thematic Worlds',
      '10 тематических стилей',
      '10 тематичних стилів'
    ),
    thematic: BASE_THEMATIC_STYLES.map((s) => ({
      id: s.id as ArtStyleId,
      icon: s.icon,
      label: s.name[lang] || s.name.ru,
    })),
  };
}

export function nextArtSeed(currentSeed: number): number {
  return Math.max(0, Math.floor(currentSeed)) + 1;
}

const FUEL_REGEX = /(бензин|топлив|азс|заправ|дизел|газ|пальн|окко|okko|wog|fuel|petrol|gas\s*station)/i;

function resolveSmartCategoryLabel(
  catId: string,
  txs: Transaction[],
  lang: LangCode,
  rates: ExchangeRates
): { emoji: string; label: string } {
  const base = extractCategoryEmojiAndText(catId, lang);
  const total = txs.reduce((s, t) => s + txAmountUAH(t, rates), 0);
  if (total <= 0) return base;

  if (catId === '🚗 Транспорт') {
    const fuelSum = txs
      .filter((t) => FUEL_REGEX.test(t.title || ''))
      .reduce((s, t) => s + txAmountUAH(t, rates), 0);
    if (fuelSum >= total * 0.5) {
      return {
        emoji: '⛽',
        label: pickLang(lang, 'Fuel', 'Бензин', 'Пальне'),
      };
    }
  }

  return base;
}

const PRIMARY_SLOTS: Array<{ slotKey: SlotKey; preferredCatId: string }> = [
  { slotKey: 'housing', preferredCatId: '🏠 Жильё' },
  { slotKey: 'cafe', preferredCatId: '☕ Кафе' },
  { slotKey: 'groceries', preferredCatId: '🛒 Продукты' },
  { slotKey: 'transport', preferredCatId: '🚗 Транспорт' },
];

const EXTRA_SLOTS: Array<{ slotKey: SlotKey }> = [
  { slotKey: 'extraCenter' },
  { slotKey: 'extraBottom' },
];

/**
 * Mirrors an object coordinate horizontally when flipX=true so EVERY label remains
 * 100% locked to its exact drawn object (car, villa, café, produce cart) while
 * cleanly swapping Left/Right halves between regenerations!
 */
function resolveAnchorCoord(
  coord: [number, number],
  flipX: boolean
): [number, number] {
  const x = flipX ? Math.round((100 - coord[0]) * 10) / 10 : coord[0];
  let y = coord[1];
  // Protect bottom-right corner Expand/Download buttons (x > 74 && y > 82)
  if (x > 74 && y > 82) {
    y = 80;
  }
  return [x, y];
}

export function buildArtSceneModel(
  requestedStyleId: ArtStyleId,
  periodTransactions: Transaction[],
  periodLabel: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  seed = 0,
  _uiStyle: UiStyle = 'base'
): ArtSceneModel {
  const safeSeed = Math.abs(Math.floor(seed));

  let def: ArtStyleDefinition;
  let plateKey: ArtPlateKey;
  let resolvedStyleId: ResolvedStyleId;
  let resolvedStyleName: Record<LangCode, string>;
  let resolvedStyleIcon: string;
  let fontFamily: string;
  let canvasFontFamily: string;
  let balanceWeight: number;
  let letterSpacing: string;
  let mood: ArtMoodGrade;
  let flipX: boolean;

  if (requestedStyleId === 'random') {
    const deckLen = RANDOM_WORLD_DECK.length;
    const entry = RANDOM_WORLD_DECK[safeSeed % deckLen];
    const cycle = Math.floor(safeSeed / deckLen);
    def = getStyleDefinitionById(entry.baseStyleId);
    plateKey = entry.plateKey;
    resolvedStyleId = entry.id;
    resolvedStyleName = entry.name;
    resolvedStyleIcon = entry.icon;
    fontFamily = entry.fontFamily;
    canvasFontFamily = entry.canvasFontFamily;
    balanceWeight = entry.balanceWeight;
    letterSpacing = entry.letterSpacing;
    flipX = cycle % 2 === 1;
    const moodIdx =
      (ART_MOOD_GRADES.findIndex((m) => m.id === entry.moodId) + cycle) % ART_MOOD_GRADES.length;
    mood = ART_MOOD_GRADES[Math.max(0, moodIdx)];
  } else {
    def = getStyleDefinitionById(requestedStyleId);
    plateKey = def.plates[safeSeed % def.plates.length];
    resolvedStyleId = def.id;
    resolvedStyleName = def.name;
    resolvedStyleIcon = def.icon;
    fontFamily = def.fontFamily;
    canvasFontFamily = def.canvasFontFamily;
    balanceWeight = def.balanceWeight;
    letterSpacing = def.letterSpacing;
    flipX = Math.floor(safeSeed / Math.max(1, def.plates.length)) % 2 === 1;
    const moodPool =
      def.moodBias && def.moodBias.length > 0
        ? def.moodBias
            .map((id) => ART_MOOD_GRADES.find((m) => m.id === id))
            .filter((m): m is ArtMoodGrade => Boolean(m))
        : ART_MOOD_GRADES;
    mood = moodPool[safeSeed % moodPool.length];
  }

  // Strictly 1:1 full-frame scale (1.0) so object-locked coordinates NEVER drift off their objects!
  const framing: ArtFramingCrop = {
    id: flipX ? 'mirrored_exact' : 'original_exact',
    objectPosition: '50% 50%',
    posX: 0.5,
    posY: 0.5,
    scale: 1.0,
    flipX,
  };

  const plateAnchors = PLATE_ANCHORS[plateKey];
  const palette = def.palettes[safeSeed % def.palettes.length];
  const dateCorner: DateCorner = flipX ? 'top-right' : plateAnchors.dateCorner;

  const fmt = (u: number, plus = false) => formatMoney(u, lang, displayCurrency, rates, plus);

  const incomes: Transaction[] = [];
  const expenses: Transaction[] = [];
  let incomeUAH = 0;
  let expenseUAH = 0;

  const catTotals = new Map<string, { amountUAH: number; txs: Transaction[] }>();

  periodTransactions.forEach((tx) => {
    const u = txAmountUAH(tx, rates);
    if (tx.type === 'income') {
      incomeUAH += u;
      incomes.push(tx);
    } else {
      expenseUAH += u;
      expenses.push(tx);
      const bucket = catTotals.get(tx.category) || { amountUAH: 0, txs: [] };
      bucket.amountUAH += u;
      bucket.txs.push(tx);
      catTotals.set(tx.category, bucket);
    }
  });

  const netUAH = incomeUAH - expenseUAH;

  const [balX, balY] = resolveAnchorCoord(plateAnchors.balance, flipX);
  const [incX, incY] = resolveAnchorCoord(plateAnchors.income, flipX);
  const [expX, expY] = resolveAnchorCoord(plateAnchors.expense, flipX);

  const hotspots: ArtSceneHotspot[] = [
    {
      id: 'balance',
      kind: 'balance',
      emoji: resolvedStyleIcon,
      label: pickLang(lang, 'Balance', 'Баланс', 'Баланс'),
      objectHint: def.objectHints.balance[lang] || def.objectHints.balance.ru,
      amountUAH: netUAH,
      formattedAmount: fmt(netUAH, true),
      xPct: balX,
      yPct: balY,
      inkColor: palette.balanceInk,
      transactions: periodTransactions,
    },
    {
      id: 'income',
      kind: 'income',
      emoji: '↑',
      label: pickLang(lang, 'Income', 'Доходы', 'Доходи'),
      objectHint: def.objectHints.income[lang] || def.objectHints.income.ru,
      amountUAH: incomeUAH,
      formattedAmount: `+${fmt(incomeUAH, false)}`,
      xPct: incX,
      yPct: incY,
      inkColor: palette.incomeInk,
      transactions: incomes,
    },
    {
      id: 'expense',
      kind: 'expense',
      emoji: '↓',
      label: pickLang(lang, 'Expenses', 'Расходы', 'Витрати'),
      objectHint: def.objectHints.expense[lang] || def.objectHints.expense.ru,
      amountUAH: expenseUAH,
      formattedAmount: `−${fmt(expenseUAH, false)}`,
      xPct: expX,
      yPct: expY,
      inkColor: palette.expenseInk,
      transactions: expenses,
    },
  ];

  const assignedCats = new Set<string>();
  const slotAssignments = new Map<SlotKey, { catId: string; amountUAH: number; txs: Transaction[] }>();

  PRIMARY_SLOTS.forEach((slot) => {
    if (catTotals.has(slot.preferredCatId)) {
      const entry = catTotals.get(slot.preferredCatId)!;
      slotAssignments.set(slot.slotKey, { catId: slot.preferredCatId, ...entry });
      assignedCats.add(slot.preferredCatId);
    }
  });

  const remainingCats = Array.from(catTotals.entries())
    .filter(([catId]) => !assignedCats.has(catId))
    .sort((a, b) => b[1].amountUAH - a[1].amountUAH);

  const openPrimary = PRIMARY_SLOTS.filter((s) => !slotAssignments.has(s.slotKey)).map((s) => s.slotKey);
  const candidateKeys: SlotKey[] = [...openPrimary, ...EXTRA_SLOTS.map((s) => s.slotKey)];

  remainingCats.forEach(([catId, data], idx) => {
    const key = candidateKeys[idx];
    if (!key) return;
    slotAssignments.set(key, { catId, ...data });
    assignedCats.add(catId);
  });

  const orderedSlots: SlotKey[] = [
    ...PRIMARY_SLOTS.map((s) => s.slotKey),
    ...EXTRA_SLOTS.map((s) => s.slotKey),
  ];

  orderedSlots.forEach((slotKey) => {
    const assigned = slotAssignments.get(slotKey);
    if (!assigned) return;
    const { emoji, label } = resolveSmartCategoryLabel(assigned.catId, assigned.txs, lang, rates);
    const sharePct = expenseUAH > 0 ? Math.round((assigned.amountUAH / expenseUAH) * 100) : 0;
    const [xPct, yPct] = resolveAnchorCoord(plateAnchors[slotKey], flipX);
    const inkColor = palette.slotInks[slotKey];

    hotspots.push({
      id: `cat-${slotKey}`,
      kind: 'category',
      categoryId: assigned.catId,
      emoji,
      label,
      objectHint: def.objectHints[slotKey][lang] || def.objectHints[slotKey].ru,
      amountUAH: assigned.amountUAH,
      formattedAmount: fmt(assigned.amountUAH, false),
      sharePct,
      xPct,
      yPct,
      inkColor,
      transactions: assigned.txs,
    });
  });

  return {
    requestedStyleId,
    resolvedStyleId,
    resolvedStyleName,
    resolvedStyleIcon,
    plateKey,
    imageUrl: ART_PLATE_URLS[plateKey],
    fontFamily,
    canvasFontFamily,
    balanceWeight,
    letterSpacing,
    mood,
    framing,
    layoutId: `${plateKey}_${flipX ? 'R' : 'L'}`,
    dateCorner,
    periodInk: palette.periodInk,
    seed: safeSeed,
    periodLabel,
    incomeUAH,
    expenseUAH,
    netUAH,
    hotspots,
    activeCategoryCount: catTotals.size,
    txCount: periodTransactions.length,
  };
}
