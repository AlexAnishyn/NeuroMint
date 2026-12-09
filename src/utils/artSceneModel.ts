import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney, txAmountUAH } from './currency';

export type ArtPlateKey =
  | 'real_nature_apiary'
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
  | 'gothic_castle'
  | 'disco_80s'
  | 'chaplin_30s';

export const ART_PLATE_URLS: Record<ArtPlateKey, string> = {
  real_nature_apiary: '/assets/art/real_nature_apiary.jpg',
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
  disco_80s: '/assets/art/disco_80s.jpg',
  chaplin_30s: '/assets/art/chaplin_30s.jpg',
};

export type BaseThematicStyleId =
  | 'disco_80s'
  | 'chaplin_30s'
  | 'cyberpunk'
  | 'aztec'
  | 'barbie'
  | 'starwars'
  | 'feudal_japan'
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
export type SlotKey =
  | 'salary'
  | 'incomeExtra'
  | 'housing'
  | 'cafe'
  | 'groceries'
  | 'transport'
  | 'extraCenter'
  | 'extraBottom';

export interface ArtMoodGrade {
  id: 'golden' | 'editorial' | 'velvet' | 'luminous' | 'twilight' | 'cinema' | 'monochrome';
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
  balanceInk: string;
  incomeInk: string;
  incomeCategoryInk: string;
  expenseInk: string;
  periodInk: string;
  slotInks: Record<SlotKey, string>;
}

export interface PlateAnchors {
  dateCorner: DateCorner;
  balance: [number, number];
  income: [number, number]; // Left half on unflipped plate
  expense: [number, number]; // Right half on unflipped plate
  salary: [number, number]; // Primary income category (e.g., beehive with honey, cyber-vault, 1930s bank, disco VIP stage)
  incomeExtra: [number, number]; // Secondary income category if multiple income categories exist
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
  salary: Record<LangCode, string>;
  incomeExtra: Record<LangCode, string>;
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
  txType?: 'income' | 'expense';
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
  {
    id: 'monochrome',
    cssFilter: 'grayscale(1) contrast(1.12) brightness(1.01)',
    canvasFilter: 'grayscale(1) contrast(1.12) brightness(1.01)',
    tintOverlay:
      'radial-gradient(circle at 50% 35%, rgba(255, 255, 255, 0.03) 0%, rgba(0, 0, 0, 0.08) 70%, rgba(0, 0, 0, 0.22) 100%)',
  },
];

/**
 * Visually verified, character-safe, object-adjacent anchor coordinates for ALL 24 plates.
 * - Living characters' faces and bodies are NEVER overlapped by category labels;
 *   every label sits cleanly beside or above the object it represents (awnings, roofs, road edge, crates).
 * - Dedicated `salary` (and `incomeExtra`) anchors bind Income categories to thematic wealth/nature objects
 *   (wooden honey beehives, cyber-bank vault, golden disco ball VIP stage, 1930s bank & money sacks, etc.).
 * - Income (LEFT) and Expenses (RIGHT) stay strictly separated across opposite halves.
 */
export const PLATE_ANCHORS: Record<ArtPlateKey, PlateAnchors> = {
  // ---- New Flagship Worlds: 80s Disco, 1930s Charlie Chaplin B&W, Upgraded Cyberpunk 2099, Nature Apiary ----
  disco_80s: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 52], // Between giant golden disco ball and golden VIP boombox/jukebox booth
    incomeExtra: [50, 35], // Upper golden disco spotlight beam
    housing: [22, 41], // Pastel pink & cyan neon 1980s Art Deco Miami hotel
    cafe: [79, 49], // Dark striped neon diner awning cleanly ABOVE seated patrons & skaters
    groceries: [20, 84], // Retro 80s striped tropical fruit & vinyl boardwalk kiosk
    transport: [67, 83], // Iconic 1980s white Countach supercar cleanly below skaters
    extraCenter: [47, 68],
    extraBottom: [47, 92],
  },
  chaplin_30s: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [55, 40], // Neoclassical 1930s stone city bank archway above doors & money sacks (clear of Chaplin!)
    incomeExtra: [38, 54], // Stacked vintage canvas bank money sacks on hand-truck
    housing: [22, 39], // Grand 1930s brick apartment townhouses with fire-escapes
    cafe: [80, 44], // Dark striped 1930s sidewalk café awning cleanly ABOVE seated guests
    groceries: [20, 85], // 1930s wooden pushcart with apples & crusty bread loaves
    transport: [77, 77], // 1930s black Ford Model-A sedan roof/body (clear of Chaplin & corner buttons!)
    extraCenter: [25, 62],
    extraBottom: [28, 92],
  },
  cyberpunk_neon: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 49], // Directly above glowing golden holographic Cyber-Bank Data-Mint Vault & floating prisms
    incomeExtra: [50, 72], // Neon plaza holographic floor projection
    housing: [24, 40], // Towering cyberpunk megastructure arcology residential towers
    cafe: [79, 44], // Sleek dark metallic glowing neon cyber-canopy ABOVE android chef & synth-ramen diners
    groceries: [21, 87], // Dark sci-fi crates right beneath glowing hydroponic bio-produce glass domes
    transport: [66, 85], // Sleek matte-obsidian hovering cyberpunk spinner aero-vehicle
    extraCenter: [48, 63],
    extraBottom: [47, 92],
  },
  real_nature_apiary: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 26],
    expense: [77, 26],
    salary: [49, 57], // Directly beside/above the painted wooden honey beehives & golden honey jars in the meadow!
    incomeExtra: [50, 40], // Sunlit alpine peaks & meadow stream
    housing: [23, 41], // Traditional honey-wood Swiss alpine chalet
    cafe: [80, 46], // Dark timber café veranda overhang cleanly ABOVE coffee & croissants table
    groceries: [22, 85], // Rustic wooden farmer's cart with apples, pears & sourdough bread
    transport: [71, 82], // Classic forest-green countryside off-road touring vehicle
    extraCenter: [49, 73],
    extraBottom: [47, 92],
  },

  // ---- Existing Thematic Worlds (Re-calibrated to keep ALL living characters & faces 100% uncovered) ----
  aztec_temple: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [51, 49], // Sunlit Aztec temple courtyard & golden treasury terrace
    incomeExtra: [50, 35], // Sacred volcano ridge & temple crest
    housing: [25, 39], // Stepped Aztec stone pyramid palace
    cafe: [72, 46], // Thatched Aztec pavilion roof cleanly ABOVE all seated diners
    groceries: [20, 84], // Aztec woven market baskets with corn, avocados & chilies
    transport: [65, 83], // Carved wooden Aztec two-wheeled cart & canal canoe
    extraCenter: [48, 65],
    extraBottom: [47, 92],
  },
  barbie_malibu: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [54, 44], // Oceanfront Malibu golden terrace pavilion overlooking the Pacific
    incomeExtra: [48, 34], // Golden ocean horizon
    housing: [22, 40], // Iconic pink mid-century Malibu Dreamhouse villa
    cafe: [77, 53], // Pink-and-white striped café umbrellas cleanly ABOVE seated guests
    groceries: [22, 83], // Pink-and-white boutique produce cart with strawberries & baguettes
    transport: [67, 81], // Gleaming pastel-pink 1959 Cadillac convertible
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  starwars_citadel: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 48], // Grand canyon overlook & galactic citadel credit vault arch
    incomeExtra: [50, 36], // Twin-suns canyon ridge
    housing: [23, 38], // Monumental sandstone galactic citadel palace
    cafe: [79, 49], // Dark cantina canopy awning cleanly ABOVE seated alien & human guests
    groceries: [19, 83], // Galactic exotic fruit & spice market stall (clear of shoppers)
    transport: [71, 80], // Parked metallic galactic landspeeder hover-vehicle
    extraCenter: [49, 64],
    extraBottom: [47, 92],
  },
  feudal_japan: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 49], // Edo merchant exchange lane below Mt. Fuji (clear of walking townsfolk)
    incomeExtra: [50, 36], // Sacred Mt. Fuji sunrise slope
    housing: [23, 41], // Samurai castle & wooden Edo townhouse
    cafe: [80, 47], // Warm lantern-lit O-CHAYA dark awning cleanly ABOVE seated guests
    groceries: [20, 83], // Edo wooden market baskets of persimmons, oranges & rice
    transport: [66, 73], // Traditional Japanese wooden rickshaw canopy/frame (clear of café patrons)
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  gothic_castle: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [49, 51], // Cliffside castle treasury gate above tavern square (clear of townsfolk)
    incomeExtra: [50, 37], // Moonlit castle battlements
    housing: [24, 39], // Lit cliffside Gothic castle & medieval stone residences
    cafe: [76, 53], // Medieval Black Griffin tavern gable cleanly ABOVE candlelit diners
    groceries: [19, 85], // Rustic medieval wooden produce cart (left of vendor's body)
    transport: [74, 79], // Ornate black Victorian Gothic carriage (clear of coachman & horses)
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },

  // ---- Photorealistic, Oil & Film Scenes (Character-Safe, Awning/Object-Adjacent) ----
  real_nature_alpine: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [50, 52], // Sunlit alpine valley village & church steeple
    incomeExtra: [50, 38], // Snow-dusted golden alpine ridge
    housing: [22, 55], // Traditional wooden Swiss alpine chalet
    cafe: [80, 52], // Timber café veranda roof cleanly ABOVE seated diners
    groceries: [22, 84], // Wooden farmer's apple & bread cart
    transport: [72, 81], // Forest-green Land Rover Defender
    extraCenter: [49, 68],
    extraBottom: [47, 92],
  },
  real_nature_tuscany: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [49, 48], // Sunlit Tuscan vineyard hills & cypress estate
    incomeExtra: [50, 36], // Golden Tuscan horizon
    housing: [21, 46], // Honey-stone Tuscan farmhouse villa
    cafe: [79, 48], // Shaded wisteria pergola timber beam cleanly ABOVE coffee table & guest
    groceries: [21, 84], // Wooden farm stand crate with tomatoes, lemons & bread
    transport: [68, 81], // Vintage cream Alfa Romeo Spider
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  real_nature_nordic: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [49, 52], // Lakeside Nordic timber boathouse & boats
    incomeExtra: [50, 38], // Fjord sunrise mountain mirror
    housing: [20, 46], // Traditional Nordic waterside timber cabin
    cafe: [80, 50], // Kaffestova wooden roof gable cleanly ABOVE coffee deck
    groceries: [24, 85], // Wooden crate with wild blueberries, apples & bread
    transport: [69, 81], // Silver-blue Volvo station wagon
    extraCenter: [48, 67],
    extraBottom: [47, 92],
  },
  real_oil_pastoral: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [50, 48], // Golden village steeple & sunlit harvest valley
    incomeExtra: [50, 36], // Sunburst sky over pastures
    housing: [22, 48], // Thatched stone country cottage
    cafe: [81, 51], // Country inn roof & porch sign cleanly ABOVE seated guests
    groceries: [27, 84], // Wooden fruit & bread harvest cart
    transport: [70, 81], // British racing-green touring car (clear of driver)
    extraCenter: [48, 67],
    extraBottom: [47, 92],
  },
  real_oil_maritime: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [52, 50], // Golden Venetian canal bridge & gondolas
    incomeExtra: [50, 37], // Sunset skyline over canal
    housing: [21, 44], // Warm brick Venetian canal townhouses
    cafe: [81, 49], // Terracotta tiled café awning cleanly ABOVE waiters & diners
    groceries: [21, 84], // Wooden dockside fruit & bread cart
    transport: [69, 82], // Burgundy 1930s touring roadster
    extraCenter: [47, 68],
    extraBottom: [46, 92],
  },
  real_oil_autumn: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [52, 50], // Golden autumn river & stone arch bridge
    incomeExtra: [50, 37], // Glowing autumn valley hills
    housing: [21, 47], // Golden autumn honey-stone manor house
    cafe: [81, 49], // Shingled bakery café roof cleanly ABOVE seated guests
    groceries: [24, 83], // Wooden orchard harvest wagon
    transport: [69, 81], // Cream vintage touring car
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  real_city_bistro: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [51, 47], // Golden Parisian boulevard & classic stone buildings above walkers
    incomeExtra: [50, 35], // Sunset Parisian rooftops
    housing: [22, 46], // Limestone Parisian apartment facade
    cafe: [80, 48], // Deep burgundy bistro awning cleanly ABOVE seated diners & coffee table
    groceries: [21, 84], // Wooden produce cart with baguettes & tomatoes
    transport: [67, 82], // Mint Vespa scooter on cobblestones
    extraCenter: [48, 67],
    extraBottom: [46, 92],
  },
  real_city_prague: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [52, 47], // Historic Prague Old Town square & spires above pedestrians
    incomeExtra: [50, 34], // Gothic Tyn twin spires
    housing: [23, 47], // Historic baroque townhouse facade
    cafe: [79, 51], // Dark brown café awning cleanly ABOVE all seated guests
    groceries: [19, 86], // Artisan wooden market stand base (clear of standing shopper & vendor)
    transport: [70, 82], // Midnight-blue Alfa Romeo coupe
    extraCenter: [48, 65],
    extraBottom: [46, 92],
  },
  real_city_kyoto: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 26],
    expense: [77, 26],
    salary: [50, 49], // Traditional Kyoto stone lantern lane above pedestrians
    incomeExtra: [50, 36], // Twilight sky above cedar roofs
    housing: [23, 43], // Traditional dark-cedar Kyoto machiya townhouses
    cafe: [79, 46], // Dark cedar eaves & glowing lantern cleanly ABOVE seated kimono guests!
    groceries: [19, 82], // Wooden Japanese greengrocer stand with oranges & apples
    transport: [71, 78], // Vintage cream classic Japanese compact car
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  real_coast_amalfi: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [47, 48], // Turquoise Amalfi bay with sunlit boats
    incomeExtra: [50, 36], // Cliffside Amalfi sunset
    housing: [20, 50], // Whitewashed cliffside Mediterranean villa
    cafe: [80, 52], // Striped café awning cleanly ABOVE seated coastal diners
    groceries: [22, 83], // Wooden lemon, fig & bread vendor cart
    transport: [73, 80], // Glossy red Italian convertible
    extraCenter: [48, 68],
    extraBottom: [47, 92],
  },
  real_coast_santorini: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [46, 46], // Iconic blue-domed Santorini church & Aegean sea
    incomeExtra: [50, 34], // Caldera golden horizon
    housing: [20, 51], // Whitewashed Cycladic hillside villas
    cafe: [78, 49], // Bougainvillea stone arch & café terrace ABOVE seated guests
    groceries: [23, 85], // Woven basket & fruit/bread market crate
    transport: [68, 82], // Pearl-white Mercedes convertible
    extraCenter: [48, 67],
    extraBottom: [46, 92],
  },
  real_coast_riviera: {
    dateCorner: 'top-left',
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [50, 48], // Turquoise French Riviera bay with yachts
    incomeExtra: [50, 36], // Golden Riviera mountains
    housing: [20, 46], // Ochre French Riviera villas
    cafe: [76, 54], // Blue-striped Café du Port awning cleanly ABOVE waiters & diners
    groceries: [20, 84], // Open-air market stand with peaches, figs & baguettes
    transport: [72, 82], // Navy Mercedes cabriolet
    extraCenter: [47, 67],
    extraBottom: [46, 92],
  },

  // ---- 3 Pixar 3D Storybook Scenes (ZERO labels overlapping animal characters' bodies/faces!) ----
  pixar_village: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [55, 48], // Sunlit storybook hillside village & harvest market stall (clear of fox & hedgehog!)
    incomeExtra: [50, 36], // Golden sunbeams over meadow hills
    housing: [25, 42], // Storybook hillside cottage roof (cleanly above fox's ears)
    cafe: [47, 79], // Right beside the coffee table on cobblestones — NEVER overlaps the fox!
    groceries: [21, 86], // Wooden barrel & market basket of apples & bread
    transport: [67, 88], // Right below the vintage car on cobblestones — NEVER overlaps the hedgehog!
    extraCenter: [76, 48],
    extraBottom: [47, 93],
  },
  pixar_harbor: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [46, 54], // Sunlit harbor boats & shimmering emerald bay (completely clear of cat!)
    incomeExtra: [48, 36], // Golden sunset harbor horizon
    housing: [22, 43], // Pastel Italian harbor homes
    cafe: [81, 38], // Above the striped café awning & warm lanterns — NEVER overlaps the cat!
    groceries: [22, 85], // Pier fruit, lemon & baguette basket
    transport: [51, 86], // Cobblestones beside the teal scooter's front wheel — NEVER overlaps the puppy!
    extraCenter: [47, 69],
    extraBottom: [47, 93],
  },
  pixar_mountain: {
    dateCorner: 'top-left',
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [54, 41], // Golden sunlit mountain pine forest & honey glade (cleanly above bear cub!)
    incomeExtra: [50, 31], // Sunlit alpine peaks
    housing: [24, 49], // Storybook pine log cabin
    cafe: [47, 73], // Just below the porch steps beside the cocoa table — NEVER overlaps the bear cub!
    groceries: [22, 86], // Foreground picnic basket with bread & apples
    transport: [54, 88], // Sunlit dirt lane just left of the red camper — NEVER overlaps the squirrel!
    extraCenter: [79, 55],
    extraBottom: [47, 93],
  },
};

// High-contrast, clean cinema typography palettes:
// - Balance & expense categories: crisp pure WHITE (#ffffff) with thick dark contour
// - Income total: vivid Emerald Green (#1cff6b)
// - Income categories (Salary, Freelance, etc.): luminous Mint-Emerald (#6effa8) so they instantly read as Income!
// - Expenses total: vivid Crimson Red (#ff2e4c)
const DEFAULT_SLOTS: Record<SlotKey, string> = {
  salary: '#6effa8',
  incomeExtra: '#6effa8',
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
    incomeCategoryInk: '#6effa8',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#00f57a',
    incomeCategoryInk: '#6effa8',
    expenseInk: '#ff2442',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff66',
    incomeCategoryInk: '#78ffb0',
    expenseInk: '#ff3355',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
];

const PALETTES_BARBIE: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#00ff7b',
    incomeCategoryInk: '#72ffad',
    expenseInk: '#ff1e4d',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    incomeCategoryInk: '#72ffad',
    expenseInk: '#ff244e',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
];

const PALETTES_NOCTURNE: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    incomeCategoryInk: '#6effa8',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff77',
    incomeCategoryInk: '#78ffb0',
    expenseInk: '#ff3355',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
];

const DEFAULT_HINTS = (
  bal: [string, string, string],
  inc: [string, string, string],
  exp: [string, string, string],
  sal: [string, string, string],
  incEx: [string, string, string],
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
  salary: { ru: sal[0], uk: sal[1], en: sal[2] },
  incomeExtra: { ru: incEx[0], uk: incEx[1], en: incEx[2] },
  housing: { ru: hou[0], uk: hou[1], en: hou[2] },
  cafe: { ru: caf[0], uk: caf[1], en: caf[2] },
  groceries: { ru: gro[0], uk: gro[1], en: gro[2] },
  transport: { ru: tra[0], uk: tra[1], en: tra[2] },
  extraCenter: { ru: ec[0], uk: ec[1], en: ec[2] },
  extraBottom: { ru: eb[0], uk: eb[1], en: eb[2] },
});

export const ART_STYLE_DEFINITIONS: ArtStyleDefinition[] = [
  // ============== 12 BASE THEMATIC STYLES (ALL BOLD, HIGH-X-HEIGHT CYRILLIC-SAFE FONTS) ==============
  {
    id: 'disco_80s',
    group: 'thematic',
    icon: '🪩',
    name: { ru: '80-е Диско', uk: '80-ті Диско', en: '80s Disco' },
    fontFamily: "'Russo One', 'Rubik', sans-serif",
    canvasFontFamily: '"Russo One", "Rubik", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.03em',
    plates: ['disco_80s'],
    moodBias: ['luminous', 'cinema', 'golden', 'velvet'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Неоновый закат Майами 80-х', 'Неоновий захід Маямі 80-х', '1980s Miami sunset sky'],
      ['Силуэты пальм слева', 'Силуети пальм зліва', 'Left neon palm silhouettes'],
      ['Розовый закат справа', 'Рожевий захід справа', 'Right synthwave sunset'],
      ['Золотой диско-шар и VIP-бумбокс', 'Золота диско-куля і VIP-бумбокс', 'Golden disco ball & VIP boombox stage'],
      ['Лучи диско-прожекторов', 'Промені диско-прожекторів', 'Golden disco spotlights'],
      ['Неоновый отель Ар-Деко 80-х', 'Неоновий готель Ар-Деко 80-х', '1980s pastel Art Deco hotel'],
      ['Неоновый дайнер с коктейлями', 'Неоновий дайнер із коктейлями', '1980s neon milkshake diner'],
      ['Лавка фруктов, смузи и винила', 'Крамниця фруктів, смузі та вінілу', '80s tropical smoothie & vinyl kiosk'],
      ['Ретро-суперкар 80-х', 'Ретро-суперкар 80-х', 'Classic 1980s wedge supercar'],
      ['Неоновый променад роллеров', 'Неоновий променад ролерів', 'Neon roller-disco promenade'],
      ['Бульвар 80-х в огнях', 'Бульвар 80-х у вогнях', 'Twilight disco boulevard']
    ),
  },
  {
    id: 'chaplin_30s',
    group: 'thematic',
    icon: '🎩',
    name: { ru: '30-е · Чарли Чаплин (Ч/Б)', uk: '30-ті · Чарлі Чаплін (Ч/Б)', en: '1930s Charlie Chaplin B&W' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['chaplin_30s'],
    moodBias: ['monochrome'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Чёрно-белое небо немого кино', 'Чорно-біле небо німого кіно', '1930s silent-film monochrome sky'],
      ['Фонарь старого бульвара слева', 'Ліхтар старого бульвару зліва', 'Left vintage streetlamp'],
      ['Ар-Деко силуэт справа', 'Ар-Деко силует справа', 'Right 1930s skyline'],
      ['Городской банк 30-х и мешки с казной', 'Міський банк 30-х і мішки зі скарбницею', '1930s city bank & canvas money sacks'],
      ['Тележка с банковскими мешками', 'Візок із банківськими мішками', 'Hand-truck with vintage money sacks'],
      ['Доходный дом 1930-х годов', 'Прибутковий будинок 1930-х років', '1930s brick apartment townhouses'],
      ['Уличное бистро 30-х под навесом', 'Вуличне бістро 30-х під навісом', '1930s sidewalk bistro awning'],
      ['Деревянная тележка зеленщика', 'Дерев’яний візок зеленника', '1930s street pushcart with apples & bread'],
      ['Чёрный ретро-седан 1930-х', 'Чорний ретро-седан 1930-х', '1930s vintage black Ford Model-A'],
      ['Мощёная улица немого кино', 'Брукована вулиця німого кіно', 'Wet 1930s cobblestone lane'],
      ['Площадь старого города', 'Площа старого міста', 'Classic silent-cinema square']
    ),
  },
  {
    id: 'cyberpunk',
    group: 'thematic',
    icon: '🌆',
    name: { ru: 'Киберпанк 2099', uk: 'Кіберпанк 2099', en: 'Cyberpunk 2099' },
    fontFamily: "'JetBrains Mono', 'Rubik', monospace",
    canvasFontFamily: '"JetBrains Mono", monospace',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['cyberpunk_neon'],
    moodBias: ['cinema', 'twilight', 'luminous', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Ночное неоновое небо 2099', 'Нічне неонове небо 2099', 'Cyberpunk 2099 metropolis sky'],
      ['Мегабашни корпораций слева', 'Мегавежі корпорацій зліва', 'Left arcology mega-towers'],
      ['Неоновый горизонт справа', 'Неоновий горизонт справа', 'Right neon skyline'],
      ['Голографический кибер-банк и крипто-сейф', 'Голографічний кібер-банк і крипто-сейф', 'Holographic cyber-bank & credit mint vault'],
      ['Светящаяся призма данных', 'Світна призма даних', 'Floating holographic data prisms'],
      ['Жилая мега-аркология с голограммами', 'Житлова мега-аркологія з голограмами', 'Cyberpunk holographic residential arcology'],
      ['Неоновый синт-рамен бар с роботом-шефом', 'Неоновий синт-рамен бар із роботом-шефом', 'Neon synth-ramen bar & android chef'],
      ['Гидропонный кибер-рынок в стеклянных капсулах', 'Гідропонний кібер-ринок у скляних капсулах', 'Hydroponic bio-produce neon glass pods'],
      ['Парящий кибер-спиннер на антигравитации', 'Летючий кібер-спіннер на антигравітації', 'Hovering matte-obsidian cyberpunk spinner'],
      ['Дождливый неоновый проспект', 'Дощовий неоновий проспект', 'Rain-slick holographic avenue'],
      ['Светящийся мокрый асфальт', 'Блискучий мокрий асфальт', 'Wet neon-lit street']
    ),
  },
  {
    id: 'real_nature',
    group: 'thematic',
    icon: '🏔️',
    name: { ru: 'Природа · Фото', uk: 'Природа · Фото', en: 'Nature Photo' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_nature_apiary', 'real_nature_alpine', 'real_nature_tuscany', 'real_nature_nordic'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Солнечное небо над долиной', 'Сонячне небо над долиною', 'Sunlit alpine sky'],
      ['Солнечная крона слева', 'Сонячна крона зліва', 'Sunlit left canopy'],
      ['Золотой склон справа', 'Золотий схил справа', 'Golden right ridge'],
      ['Пасека и улей с золотым мёдом', 'Пасіка і вулик із золотим медом', 'Meadow honey beehives & golden honey jars'],
      ['Солнечная горная долина', 'Сонячна гірська долина', 'Sunlit mountain valley'],
      ['Домик / вилла на склоне', 'Будиночок / вілла на схилі', 'Chalet / stone villa'],
      ['Терраса кафе под деревянным навесом', 'Тераса кафе під дерев’яним навісом', 'Timber café veranda overhang'],
      ['Фермерская тележка и корзина', 'Фермерський візок і кошик', 'Farmers produce cart'],
      ['Автомобиль на горной дороге', 'Автомобіль на гірській дорозі', 'Touring vehicle on lane'],
      ['Цветущий луг и тропа', 'Квітучий луг і стежка', 'Wildflower meadow trail'],
      ['Загородная дорога', 'Заміська дорога', 'Country village road']
    ),
  },
  {
    id: 'pixar',
    group: 'thematic',
    icon: '🎬',
    name: { ru: 'Pixar 3D', uk: 'Pixar 3D', en: 'Pixar 3D' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['pixar_village', 'pixar_harbor', 'pixar_mountain'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Киношные лучи солнца', 'Кіношні промені сонця', 'Golden film sunbeams'],
      ['Зелёная ветвь слева', 'Зелена гілка зліва', 'Left sunlit branch'],
      ['Тёплые фонарики справа', 'Теплі ліхтарики справа', 'Right glowing lanterns'],
      ['Сказочная лавка-кладовая с мёдом', 'Казкова комора з медом', 'Storybook honey & harvest nook'],
      ['Солнечная долина приключений', 'Сонячна долина пригод', 'Sunlit storybook valley'],
      ['Сказочный домик', 'Казковий будиночок', 'Storybook cottage'],
      ['Столик кафе рядом с героем', 'Столик кафе поруч із героєм', 'Cozy cafe table beside hero'],
      ['Корзина яблок и хлеба', 'Кошик яблук і хліба', 'Storybook harvest basket'],
      ['Ретро-машинка / скутер рядом с дорогой', 'Ретро-машинка / скутер біля дороги', 'Vintage car / scooter on lane'],
      ['Уютная улочка', 'Затишна вуличка', 'Storybook lane'],
      ['Каменная тропа', 'Кам’яна стежка', 'Sunlit stone path']
    ),
  },
  {
    id: 'real_city',
    group: 'thematic',
    icon: '📷',
    name: { ru: 'Город · Плёнка 35mm', uk: 'Місто · Плівка 35mm', en: '35mm Film City' },
    fontFamily: "'Rubik', 'Inter', sans-serif",
    canvasFontFamily: '"Rubik", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['real_city_bistro', 'real_city_prague', 'real_city_kyoto'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Закат над бульваром', 'Захід над бульваром', 'Boulevard golden hour'],
      ['Цветущий балкон слева', 'Квітучий балкон зліва', 'Left flowering balcony'],
      ['Старинный фонарь справа', 'Старовинний ліхтар справа', 'Right vintage streetlamp'],
      ['Деловой квартал старого города', 'Діловий квартал старого міста', 'Historic boulevard business quarter'],
      ['Архитектура городской площади', 'Архітектура міської площі', 'Old town square architecture'],
      ['Исторический фасад дома', 'Історичний фасад будинку', 'Historic townhouse'],
      ['Навес уличного кафе', 'Навіс вуличного кафе', 'Sidewalk cafe awning'],
      ['Рыночная лавка и корзина', 'Ринкова крамниця і кошик', 'Artisan market stand'],
      ['Авто / скутер на мостовой', 'Авто / скутер на бруківці', 'Coupe / scooter on street'],
      ['Перспектива старой площади', 'Перспектива старої площі', 'Old town square'],
      ['Тёплая брусчатка', 'Тепла бруківка', 'Warm cobblestones']
    ),
  },
  {
    id: 'aztec',
    group: 'thematic',
    icon: '🗿',
    name: { ru: 'Империя Ацтеков', uk: 'Імперія Ацтеків', en: 'Aztec Empire' },
    fontFamily: "'Russo One', 'Rubik', sans-serif",
    canvasFontFamily: '"Russo One", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.03em',
    plates: ['aztec_temple'],
    moodBias: ['golden', 'velvet', 'luminous', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Небо над пирамидой', 'Небо над пірамідою', 'Sky above the pyramid'],
      ['Горный хребет джунглей', 'Гірський хребет джунглів', 'Emerald jungle mountains'],
      ['Закатные лучи солнца', 'Західні промені сонця', 'Blazing sunset rays'],
      ['Золотая сокровищница храма Солнца', 'Золота скарбниця храму Сонця', 'Aztec golden sun treasury'],
      ['Священный склон вулкана', 'Священний схил вулкана', 'Sacred volcanic ridge'],
      ['Ступенчатая пирамида-дворец', 'Ступінчаста піраміда-палац', 'Stepped Aztec temple palace'],
      ['Крыша каменной трапезной с какао', 'Дах кам’яної трапезної з какао', 'Aztec cacao pavilion roof'],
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
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", "Rubik", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['barbie_malibu'],
    moodBias: ['luminous', 'golden', 'cinema', 'editorial'],
    palettes: PALETTES_BARBIE,
    objectHints: DEFAULT_HINTS(
      ['Закат над Малибу', 'Захід над Малібу', 'Malibu sunset sky'],
      ['Закатное небо слева', 'Західне небо зліва', 'Left Malibu sunset'],
      ['Океанский горизонт справа', 'Океанський горизонт справа', 'Right Pacific horizon'],
      ['Пляжный бутик-павильон у океана', 'Пляжний бутик-павільйон біля океану', 'Oceanfront Malibu boutique terrace'],
      ['Золотой горизонт Тихого океана', 'Золотий горизонт Тихого океану', 'Golden Pacific horizon'],
      ['Розовая вилла мечты', 'Рожева вілла мрії', 'Pink Malibu Dreamhouse'],
      ['Полосатые зонты кафе-террасы', 'Смугасті парасольки кафе-тераси', 'Striped café terrace umbrellas'],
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
    fontFamily: "'Russo One', 'Rubik', sans-serif",
    canvasFontFamily: '"Russo One", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.03em',
    plates: ['starwars_citadel'],
    moodBias: ['cinema', 'twilight', 'golden', 'velvet'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Звёздное небо галактики', 'Зоряне небо галактики', 'Starlit galactic sky'],
      ['Звёздная туманность слева', 'Зоряна туманність зліва', 'Left nebula sky'],
      ['Двойные солнца справа', 'Подвійні сонця справа', 'Twin suns horizon'],
      ['Галактическое хранилище кредитов', 'Галактичне сховище кредитів', 'Galactic credit vault overlook'],
      ['Каньон двойных солнц', 'Каньйон подвійних сонць', 'Twin-suns canyon ridge'],
      ['Дворец-цитадель на утёсе', 'Палац-цитадель на скелі', 'Cliffside galactic citadel'],
      ['Навес галактической кантины', 'Навіс галактичної кантини', 'Galactic cantina awning'],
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
    fontFamily: "'Philosopher', 'Playfair Display', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['feudal_japan'],
    moodBias: ['velvet', 'golden', 'twilight', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Закат над Фудзиямой', 'Захід над Фудзіямою', 'Mt. Fuji twilight sky'],
      ['Облака над замком слева', 'Хмари над замком зліва', 'Sunset sky over castle'],
      ['Склон Фудзи справа', 'Схил Фудзі справа', 'Mt. Fuji horizon'],
      ['Лавка менялы с золотыми кобанами', 'Крамниця міняйла із золотими кобанами', 'Edo gold koban merchant exchange'],
      ['Священная вершина Фудзи', 'Священна вершина Фудзі', 'Sacred Mt. Fuji slope'],
      ['Замок сёгуна и дом Эдо', 'Замок сьоґуна і будинок Едо', 'Samurai castle & Edo house'],
      ['Фонари чайного домика O-Chaya', 'Ліхтарі чайного будиночка O-Chaya', 'Lantern-lit O-Chaya awning'],
      ['Лавка с хурмой, рисом и овощами', 'Крамниця з хурмою, рисом і овочами', 'Edo produce & rice market'],
      ['Японская тележка-рикша', 'Японський візок-рикша', 'Traditional Japanese rickshaw cart'],
      ['Мощёная улица Эдо', 'Брукована вулиця Едо', 'Edo cobblestone street'],
      ['Каменная дорога у лавок', 'Кам’яна дорога біля крамниць', 'Lantern stone lane']
    ),
  },
  {
    id: 'real_oil',
    group: 'thematic',
    icon: '🎨',
    name: { ru: 'Живопись маслом', uk: 'Живопис олією', en: 'Oil Painting' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.01em',
    plates: ['real_oil_pastoral', 'real_oil_maritime', 'real_oil_autumn'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотое небо маслом', 'Золоте небо олією', 'Golden oil sky'],
      ['Солнечная ветвь слева', 'Сонячна гілка зліва', 'Sunlit left bough'],
      ['Осенний свет справа', 'Осіннє світло справа', 'Autumn right light'],
      ['Золотой мост и купеческая площадь', 'Золотий міст і купецька площа', 'Golden merchant bridge & valley'],
      ['Солнечный горизонт холста', 'Сонячний горизонт полотна', 'Golden oil horizon'],
      ['Каменный дом у площади', 'Кам’яний дім біля площі', 'Stone village manor'],
      ['Черепичный навес веранды кафе', 'Черепичний навіс веранди кафе', 'Tiled cafe veranda roof'],
      ['Тележка с урожаем и хлебом', 'Візок із врожаєм та хлібом', 'Wooden harvest cart'],
      ['Винтажный автомобиль у дороги', 'Вінтажний автомобіль біля дороги', 'Classic touring car'],
      ['Золотые лучи на брусчатке', 'Золоті промені на бруківці', 'Golden lane shimmer'],
      ['Каменная набережная', 'Кам’яна набережна', 'Stone embankment']
    ),
  },
  {
    id: 'real_coast',
    group: 'thematic',
    icon: '🌊',
    name: { ru: 'Море и закат', uk: 'Море і захід', en: 'Coastal Sunset' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_coast_amalfi', 'real_coast_santorini', 'real_coast_riviera'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Горизонт бирюзового моря', 'Горизонт бірюзового моря', 'Turquoise sea horizon'],
      ['Цитрусовая ветвь слева', 'Цитрусова гілка зліва', 'Left citrus branch'],
      ['Цветущая арка справа', 'Квітуча арка справа', 'Right flowered pergola'],
      ['Яхты и сокровища солнечной бухты', 'Яхти і скарби сонячної бухти', 'Sunlit harbor yachts & bay bounty'],
      ['Закат над морским мысом', 'Захід над морським мисом', 'Golden sea headland'],
      ['Прибрежная вилла над бухтой', 'Прибережна вілла над бухтою', 'Coastal hillside villa'],
      ['Полосатый навес кафе у моря', 'Смугастий навіс кафе біля моря', 'Seaside cafe awning'],
      ['Уличная тележка с фруктами', 'Вуличний візок із фруктами', 'Coastal produce stand'],
      ['Кабриолет на набережной', 'Кабріолет на набережній', 'Coastal convertible'],
      ['Солнечная дорожка на воде', 'Сонячна доріжка на воді', 'Sunlit sea shimmer'],
      ['Каменный променад', 'Кам’яний променад', 'Riviera promenade']
    ),
  },

  // ============== 6 THEME-MATCHED CURATED WORLDS (SEAMLESSLY INCLUDED WITHOUT "EXCLUSIVE" HEADER) ==============
  {
    id: 'excl_gothic_castle',
    group: 'exclusive',
    exclusiveFor: 'gothic',
    icon: '🩸',
    name: { ru: 'Замок и Кровавая луна', uk: 'Замок і Кривавий місяць', en: 'Blood Moon Castle' },
    fontFamily: "'Playfair Display', 'Yeseva One', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.03em',
    plates: ['gothic_castle'],
    moodBias: ['twilight', 'velvet', 'editorial', 'cinema'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Ночное небо и полная луна', 'Нічне небо і повний місяць', 'Moonlit Gothic sky'],
      ['Шпили замка слева', 'Шпилі замку зліва', 'Castle spires on left'],
      ['Полная луна справа', 'Повний місяць справа', 'Glowing full moon on right'],
      ['Казна и сокровищница замка', 'Скарбниця і казна замку', 'Castle gold treasury vault'],
      ['Лунные башни крепости', 'Місячні вежі фортеці', 'Moonlit castle battlements'],
      ['Готический замок на скале', 'Готичний замок на скелі', 'Cliffside Gothic castle'],
      ['Средневековая таверна со свечами', 'Середньовічна таверна зі свічками', 'Candlelit Gothic tavern gable'],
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
      ['Пристань и рыбацкая лодочная', 'Пристань і рибальська човнова', 'Lakeside boathouse & harvest pier'],
      ['Зеркало чистой воды', 'Дзеркало чистої води', 'Crystal lake mirror'],
      ['Домик у пристани', 'Будиночок біля пристані', 'Lakeside timber cabin'],
      ['Крыша кафе Kaffestova', 'Дах кафе Kaffestova', 'Kaffestova cafe gable'],
      ['Ящик лесных ягод и хлеба', 'Ящик лісових ягід та хліба', 'Woodland berry crate'],
      ['Универсал у дороги', 'Універсал біля дороги', 'Touring wagon'],
      ['Тихая гладь фьорда', 'Тиха гладь фіорду', 'Calm fjord water'],
      ['Каменная кромка озера', 'Кам’яна кромка озера', 'Pebbled lakeshore']
    ),
  },
  {
    id: 'excl_glass_aurora',
    group: 'exclusive',
    exclusiveFor: 'glass',
    icon: '🏝️',
    name: { ru: 'Закат Санторини', uk: 'Захід Санторіні', en: 'Santorini Sunset' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", "Rubik", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_coast_santorini'],
    moodBias: ['luminous', 'cinema', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Горизонт Эгейского моря', 'Горизонт Егейського моря', 'Aegean horizon'],
      ['Ветвь инжира слева', 'Гілка інжиру зліва', 'Left fig branch'],
      ['Каменная арка справа', 'Кам’яна арка справа', 'Right stone arch'],
      ['Голубой купол и бухта Санторини', 'Блакитний купол і бухта Санторіні', 'Blue-domed Santorini bay'],
      ['Закат над кальдерой', 'Захід над кальдерою', 'Caldera sunset horizon'],
      ['Белоснежная вилла', 'Білосніжна вілла', 'White Cycladic villa'],
      ['Цветущая арка кафе над бухтой', 'Квітуча арка кафе над бухтою', 'Caldera cafe arch'],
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
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['pixar_mountain'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Лучи над горами', 'Промені над горами', 'Mountain sunbeams'],
      ['Сосновая ветвь слева', 'Соснова гілка зліва', 'Left pine bough'],
      ['Осенние фонарики справа', 'Осінні ліхтарики справа', 'Right autumn lanterns'],
      ['Медовая поляна у соснового леса', 'Медова галявина біля соснового лісу', 'Sunlit woodland honey glade'],
      ['Горные вершины рассвета', 'Гірські вершини світанку', 'Dawn alpine peaks'],
      ['Бревенчатый домик', 'Зрубний будиночок', 'Storybook pine cabin'],
      ['Крыльцо с какао рядом с медвежонком', 'Ґанок із какао поруч із ведмежам', 'Porch cocoa beside bear cub'],
      ['Корзина для пикника', 'Кошик для пікніка', 'Picnic harvest basket'],
      ['Красный мини-кемпер на тропе', 'Червоний міні-кемпер на стежці', 'Red camper van on trail'],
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
    fontFamily: "'Rubik', 'Inter', sans-serif",
    canvasFontFamily: '"Rubik", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['real_city_prague'],
    moodBias: ['editorial', 'twilight', 'cinema'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Небо старого города', 'Небо старого міста', 'Old-town sky'],
      ['Цветущий балкон слева', 'Квітучий балкон зліва', 'Left balcony'],
      ['Старинный фонарь справа', 'Старовинний ліхтар справа', 'Right streetlamp'],
      ['Исторический торговый квартал', 'Історичний торговий квартал', 'Historic Old Town trade quarter'],
      ['Шпили Тынского храма', 'Шпилі Тинського храму', 'Gothic twin spires'],
      ['Исторический фасад', 'Історичний фасад', 'Historic townhouse'],
      ['Навес уличного кафе', 'Навіс вуличного кафе', 'Sidewalk cafe awning'],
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
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_city_bistro'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Закат над Парижем', 'Захід над Парижем', 'Parisian sunset'],
      ['Балкон в цветах слева', 'Балкон у квітах зліва', 'Left flower balcony'],
      ['Кованый фонарь справа', 'Кований ліхтар справа', 'Right iron streetlamp'],
      ['Деловой бульвар Парижа', 'Діловий бульвар Парижа', 'Parisian business boulevard'],
      ['Крыши старого Парижа', 'Дахи старого Парижа', 'Parisian sunset rooftops'],
      ['Парижский фасад', 'Паризький фасад', 'Limestone apartment'],
      ['Бордовый навес бистро', 'Бордовий навіс бістро', 'Burgundy bistro awning'],
      ['Тележка с багетами', 'Візок із багетами', 'Market produce cart'],
      ['Мятный скутер Vespa', 'М’ятний скутер Vespa', 'Mint Vespa scooter'],
      ['Бульвар на закате', 'Бульвар на заході', 'Cobblestone avenue'],
      ['Мостовая в лучах', 'Бруківка в променях', 'Sunlit stones']
    ),
  },
];

export const BASE_THEMATIC_STYLES = ART_STYLE_DEFINITIONS.filter((s) => s.group === 'thematic');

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
  lockMood?: boolean;
}

export const RANDOM_WORLD_DECK: RandomWorldEntry[] = [
  { id: 'rnd_disco_80s', plateKey: 'disco_80s', baseStyleId: 'disco_80s', icon: '🪩', name: { ru: '80-е Диско', uk: '80-ті Диско', en: '80s Disco' }, fontFamily: "'Russo One', 'Rubik', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_chaplin_30s', plateKey: 'chaplin_30s', baseStyleId: 'chaplin_30s', icon: '🎩', name: { ru: '30-е · Чарли Чаплин', uk: '30-ті · Чарлі Чаплін', en: '1930s Charlie Chaplin B&W' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'monochrome', lockMood: true },
  { id: 'rnd_cyberpunk', plateKey: 'cyberpunk_neon', baseStyleId: 'cyberpunk', icon: '🌆', name: { ru: 'Киберпанк 2099', uk: 'Кіберпанк 2099', en: 'Cyberpunk 2099' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'cinema' },
  { id: 'rnd_apiary', plateKey: 'real_nature_apiary', baseStyleId: 'real_nature', icon: '🍯', name: { ru: 'Альпийская пасека', uk: 'Альпійська пасіка', en: 'Alpine Honey Meadow' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_aztec', plateKey: 'aztec_temple', baseStyleId: 'aztec', icon: '🗿', name: { ru: 'Империя Ацтеков', uk: 'Імперія Ацтеків', en: 'Aztec Empire' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'golden' },
  { id: 'rnd_barbie', plateKey: 'barbie_malibu', baseStyleId: 'barbie', icon: '💖', name: { ru: 'Стиль Барби', uk: 'Стиль Барбі', en: 'Barbie Malibu' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_alpine', plateKey: 'real_nature_alpine', baseStyleId: 'real_nature', icon: '🏔️', name: { ru: 'Золотые Альпы', uk: 'Золоті Альпи', en: 'Golden Alps' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_japan', plateKey: 'feudal_japan', baseStyleId: 'feudal_japan', icon: '⛩️', name: { ru: 'Феодальная Япония', uk: 'Феодальна Японія', en: 'Feudal Japan' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_starwars', plateKey: 'starwars_citadel', baseStyleId: 'starwars', icon: '🚀', name: { ru: 'Звёздные Войны', uk: 'Зоряні Війни', en: 'Star Wars Saga' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'cinema' },
  { id: 'rnd_amalfi', plateKey: 'real_coast_amalfi', baseStyleId: 'real_coast', icon: '🍋', name: { ru: 'Побережье Амальфи', uk: 'Узбережжя Амальфі', en: 'Amalfi Coast' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_pixar_village', plateKey: 'pixar_village', baseStyleId: 'pixar', icon: '🦊', name: { ru: 'Pixar · Сказочная деревня', uk: 'Pixar · Казкове село', en: 'Pixar Village' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_venice', plateKey: 'real_oil_maritime', baseStyleId: 'real_oil', icon: '🛶', name: { ru: 'Венецианский закат', uk: 'Венеціанський захід', en: 'Venetian Canal' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.01em', moodId: 'velvet' },
  { id: 'rnd_paris', plateKey: 'real_city_bistro', baseStyleId: 'real_city', icon: '🥐', name: { ru: 'Парижское бистро', uk: 'Паризьке бістро', en: 'Paris Bistro 35mm' }, fontFamily: "'Rubik', sans-serif", canvasFontFamily: '"Rubik", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'editorial' },
  { id: 'rnd_gothic_castle', plateKey: 'gothic_castle', baseStyleId: 'excl_gothic_castle', icon: '🩸', name: { ru: 'Замок и Кровавая луна', uk: 'Замок і Кривавий місяць', en: 'Blood Moon Castle' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.03em', moodId: 'twilight' },
  { id: 'rnd_santorini', plateKey: 'real_coast_santorini', baseStyleId: 'real_coast', icon: '🏝️', name: { ru: 'Закат Санторини', uk: 'Захід Санторіні', en: 'Santorini Sunset' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_tuscany', plateKey: 'real_nature_tuscany', baseStyleId: 'real_nature', icon: '🍷', name: { ru: 'Тосканские холмы', uk: 'Тосканські пагорби', en: 'Tuscan Hills' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_pixar_harbor', plateKey: 'pixar_harbor', baseStyleId: 'pixar', icon: '⛵', name: { ru: 'Pixar · Ривьера', uk: 'Pixar · Рив’єра', en: 'Pixar Harbor' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_prague', plateKey: 'real_city_prague', baseStyleId: 'real_city', icon: '🎞️', name: { ru: 'Вечерняя Прага', uk: 'Вечірня Прага', en: 'Prague Film Noir' }, fontFamily: "'Rubik', sans-serif", canvasFontFamily: '"Rubik", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'editorial' },
  { id: 'rnd_oil_pastoral', plateKey: 'real_oil_pastoral', baseStyleId: 'real_oil', icon: '🎨', name: { ru: 'Пастораль маслом', uk: 'Пастораль олією', en: 'Pastoral Oil' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.01em', moodId: 'golden' },
  { id: 'rnd_nordic', plateKey: 'real_nature_nordic', baseStyleId: 'real_nature', icon: '🌫️', name: { ru: 'Скандинавский фьорд', uk: 'Скандинавський фіорд', en: 'Nordic Fjord' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'twilight' },
  { id: 'rnd_riviera', plateKey: 'real_coast_riviera', baseStyleId: 'real_coast', icon: '🌴', name: { ru: 'Лазурный берег', uk: 'Лазуровий берег', en: 'French Riviera' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_kyoto_lane', plateKey: 'real_city_kyoto', baseStyleId: 'real_city', icon: '🏮', name: { ru: 'Переулок фонарей', uk: 'Провулок ліхтарів', en: 'Lantern Lane' }, fontFamily: "'Rubik', sans-serif", canvasFontFamily: '"Rubik", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'velvet' },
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
        label: pickLang(lang, 'Random Style', 'Случайный стиль', 'Випадковий стиль'),
      },
    ],
    exclusive: exclusive.map((s) => ({
      id: s.id as ArtStyleId,
      icon: s.icon,
      label: s.name[lang] || s.name.ru,
    })),
    thematicGroupLabel: pickLang(
      lang,
      'Thematic Styles',
      'Тематические стили',
      'Тематичні стилі'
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
const SALARY_REGEX = /(зарплат|salary|аванс|оклад|payroll)/i;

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

const PRIMARY_EXPENSE_SLOTS: Array<{ slotKey: SlotKey; preferredCatId: string }> = [
  { slotKey: 'housing', preferredCatId: '🏠 Жильё' },
  { slotKey: 'cafe', preferredCatId: '☕ Кафе' },
  { slotKey: 'groceries', preferredCatId: '🛒 Продукты' },
  { slotKey: 'transport', preferredCatId: '🚗 Транспорт' },
];

const EXTRA_EXPENSE_SLOTS: Array<{ slotKey: SlotKey }> = [
  { slotKey: 'extraCenter' },
  { slotKey: 'extraBottom' },
];

/**
 * Mirrors an object coordinate horizontally when flipX=true so EVERY label stays
 * 100% locked to its exact object while cleanly clamping edge clearance for large readable fonts.
 */
function resolveAnchorCoord(
  coord: [number, number],
  flipX: boolean
): [number, number] {
  let x = flipX ? Math.round((100 - coord[0]) * 10) / 10 : coord[0];
  let y = coord[1];
  // Ensure large legible category labels never clip off left/right edges
  x = Math.max(19, Math.min(81, x));
  // Protect bottom-right corner Expand/Download buttons (x > 72 && y > 82)
  if (x > 72 && y > 82) {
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

  const nonMonoMoods = ART_MOOD_GRADES.filter((m) => m.id !== 'monochrome');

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
    if (entry.lockMood) {
      mood = ART_MOOD_GRADES.find((m) => m.id === entry.moodId) || ART_MOOD_GRADES[0];
    } else {
      const baseIdx = Math.max(0, nonMonoMoods.findIndex((m) => m.id === entry.moodId));
      mood = nonMonoMoods[(baseIdx + cycle) % nonMonoMoods.length];
    }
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
        : nonMonoMoods;
    mood = moodPool[safeSeed % moodPool.length];
  }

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

  const expenseCatTotals = new Map<string, { amountUAH: number; txs: Transaction[] }>();
  const incomeCatTotals = new Map<string, { amountUAH: number; txs: Transaction[] }>();

  periodTransactions.forEach((tx) => {
    const u = txAmountUAH(tx, rates);
    if (tx.type === 'income') {
      incomeUAH += u;
      incomes.push(tx);
      const bucket = incomeCatTotals.get(tx.category) || { amountUAH: 0, txs: [] };
      bucket.amountUAH += u;
      bucket.txs.push(tx);
      incomeCatTotals.set(tx.category, bucket);
    } else {
      expenseUAH += u;
      expenses.push(tx);
      const bucket = expenseCatTotals.get(tx.category) || { amountUAH: 0, txs: [] };
      bucket.amountUAH += u;
      bucket.txs.push(tx);
      expenseCatTotals.set(tx.category, bucket);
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
      txType: 'income',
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
      txType: 'expense',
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

  // ---- Income Categories (e.g., Salary -> Beehive / Cyber-Vault / 1930s Bank / Disco VIP Stage) ----
  const sortedIncomeCats = Array.from(incomeCatTotals.entries()).sort((a, b) => {
    const aSal = SALARY_REGEX.test(a[0]) ? 1 : 0;
    const bSal = SALARY_REGEX.test(b[0]) ? 1 : 0;
    if (aSal !== bSal) return bSal - aSal;
    return b[1].amountUAH - a[1].amountUAH;
  });

  const incomeSlots: SlotKey[] = ['salary', 'incomeExtra'];
  sortedIncomeCats.slice(0, incomeSlots.length).forEach(([catId, data], idx) => {
    const slotKey = incomeSlots[idx];
    const { emoji, label } = resolveSmartCategoryLabel(catId, data.txs, lang, rates);
    const sharePct = incomeUAH > 0 ? Math.round((data.amountUAH / incomeUAH) * 100) : 0;
    const [xPct, yPct] = resolveAnchorCoord(plateAnchors[slotKey], flipX);
    const inkColor = palette.incomeCategoryInk || palette.slotInks[slotKey];

    hotspots.push({
      id: `cat-${slotKey}`,
      kind: 'category',
      txType: 'income',
      categoryId: catId,
      emoji,
      label,
      objectHint: def.objectHints[slotKey][lang] || def.objectHints[slotKey].ru,
      amountUAH: data.amountUAH,
      formattedAmount: `+${fmt(data.amountUAH, false)}`,
      sharePct,
      xPct,
      yPct,
      inkColor,
      transactions: data.txs,
    });
  });

  // ---- Expense Categories (Object-bound to Housing, Café, Groceries, Transport + Extra) ----
  const assignedExpenseCats = new Set<string>();
  const expenseSlotAssignments = new Map<
    SlotKey,
    { catId: string; amountUAH: number; txs: Transaction[] }
  >();

  PRIMARY_EXPENSE_SLOTS.forEach((slot) => {
    if (expenseCatTotals.has(slot.preferredCatId)) {
      const entry = expenseCatTotals.get(slot.preferredCatId)!;
      expenseSlotAssignments.set(slot.slotKey, { catId: slot.preferredCatId, ...entry });
      assignedExpenseCats.add(slot.preferredCatId);
    }
  });

  const remainingExpenseCats = Array.from(expenseCatTotals.entries())
    .filter(([catId]) => !assignedExpenseCats.has(catId))
    .sort((a, b) => b[1].amountUAH - a[1].amountUAH);

  const openPrimary = PRIMARY_EXPENSE_SLOTS.filter(
    (s) => !expenseSlotAssignments.has(s.slotKey)
  ).map((s) => s.slotKey);
  const candidateKeys: SlotKey[] = [...openPrimary, ...EXTRA_EXPENSE_SLOTS.map((s) => s.slotKey)];

  remainingExpenseCats.forEach(([catId, data], idx) => {
    const key = candidateKeys[idx];
    if (!key) return;
    expenseSlotAssignments.set(key, { catId, ...data });
    assignedExpenseCats.add(catId);
  });

  const orderedExpenseSlots: SlotKey[] = [
    ...PRIMARY_EXPENSE_SLOTS.map((s) => s.slotKey),
    ...EXTRA_EXPENSE_SLOTS.map((s) => s.slotKey),
  ];

  orderedExpenseSlots.forEach((slotKey) => {
    const assigned = expenseSlotAssignments.get(slotKey);
    if (!assigned) return;
    const { emoji, label } = resolveSmartCategoryLabel(assigned.catId, assigned.txs, lang, rates);
    const sharePct = expenseUAH > 0 ? Math.round((assigned.amountUAH / expenseUAH) * 100) : 0;
    const [xPct, yPct] = resolveAnchorCoord(plateAnchors[slotKey], flipX);
    const inkColor = palette.slotInks[slotKey];

    hotspots.push({
      id: `cat-${slotKey}`,
      kind: 'category',
      txType: 'expense',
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
    activeCategoryCount: expenseCatTotals.size + incomeCatTotals.size,
    txCount: periodTransactions.length,
  };
}
