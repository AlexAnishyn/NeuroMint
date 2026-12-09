import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney, txAmountUAH } from './currency';

export type ArtPlateKey =
  // 17 Shared Radically Distinct Worlds (every single one has visible living creatures!)
  | 'starwars_citadel'
  | 'pixel_rpg_16bit'
  | 'underwater_atlantis'
  | 'victorian_steampunk'
  | 'origami_papercraft'
  | 'prehistoric_dino_world'
  | 'comics_superheroes'
  | 'wonka_factory'
  | 'disco_80s'
  | 'chaplin_30s'
  | 'cyberpunk_neon'
  | 'amalfi_yacht'
  | 'pixar_village'
  | 'pixar_harbor'
  | 'aztec_temple'
  | 'feudal_japan'
  | 'real_oil_maritime'
  // 12 Strictly Theme-Exclusive Worlds (2 unique scenes per UiStyle — never shown in other UI themes!)
  | 'gothic_vampires_bloodmoon'
  | 'gothic_castle'
  | 'glass_crystal_aurora'
  | 'real_coast_santorini'
  | 'organic_forest_apiary'
  | 'real_nature_alpine'
  | 'neomorph_clay_diorama'
  | 'pixar_mountain'
  | 'real_city_prague'
  | 'real_city_kyoto'
  | 'real_city_bistro'
  | 'real_coast_riviera';

export const ART_PLATE_URLS: Record<ArtPlateKey, string> = {
  starwars_citadel: '/assets/art/starwars_citadel.jpg',
  pixel_rpg_16bit: '/assets/art/pixel_rpg_16bit.jpg',
  underwater_atlantis: '/assets/art/underwater_atlantis.jpg',
  victorian_steampunk: '/assets/art/victorian_steampunk.jpg',
  origami_papercraft: '/assets/art/origami_papercraft.jpg',
  prehistoric_dino_world: '/assets/art/prehistoric_dino_world.jpg',
  comics_superheroes: '/assets/art/comics_superheroes.jpg',
  wonka_factory: '/assets/art/wonka_factory.jpg',
  disco_80s: '/assets/art/disco_80s.jpg',
  chaplin_30s: '/assets/art/chaplin_30s.jpg',
  cyberpunk_neon: '/assets/art/cyberpunk_neon.jpg',
  amalfi_yacht: '/assets/art/amalfi_yacht.jpg',
  pixar_village: '/assets/art/pixar_village.jpg',
  pixar_harbor: '/assets/art/pixar_harbor.jpg',
  aztec_temple: '/assets/art/aztec_temple.jpg',
  feudal_japan: '/assets/art/feudal_japan.jpg',
  real_oil_maritime: '/assets/art/real_oil_maritime.jpg',
  gothic_vampires_bloodmoon: '/assets/art/gothic_vampires_bloodmoon.jpg',
  gothic_castle: '/assets/art/gothic_castle.jpg',
  glass_crystal_aurora: '/assets/art/glass_crystal_aurora.jpg',
  real_coast_santorini: '/assets/art/real_coast_santorini.jpg',
  organic_forest_apiary: '/assets/art/organic_forest_apiary.jpg',
  real_nature_alpine: '/assets/art/real_nature_alpine.jpg',
  neomorph_clay_diorama: '/assets/art/neomorph_clay_diorama.jpg',
  pixar_mountain: '/assets/art/pixar_mountain.jpg',
  real_city_prague: '/assets/art/real_city_prague.jpg',
  real_city_kyoto: '/assets/art/real_city_kyoto.jpg',
  real_city_bistro: '/assets/art/real_city_bistro.jpg',
  real_coast_riviera: '/assets/art/real_coast_riviera.jpg',
};

export type BaseThematicStyleId =
  | 'starwars'
  | 'pixel_rpg'
  | 'atlantis'
  | 'steampunk'
  | 'origami'
  | 'prehistoric'
  | 'comics'
  | 'wonka'
  | 'disco_80s'
  | 'chaplin_30s'
  | 'cyberpunk'
  | 'amalfi_marina'
  | 'pixar'
  | 'aztec'
  | 'feudal_japan'
  | 'real_oil'
  | 'excl_gothic'
  | 'excl_glass'
  | 'excl_organic'
  | 'excl_neomorph'
  | 'excl_minimal'
  | 'excl_base';

export type ArtStyleId = 'random' | BaseThematicStyleId;
export type ResolvedStyleId = BaseThematicStyleId | string;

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
  plateScale?: number;
  creatures: string[]; // Verified living creatures visible in the plate
  balance: [number, number];
  income: [number, number];
  expense: [number, number];
  salary: [number, number];
  incomeExtra: [number, number];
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
  id: BaseThematicStyleId;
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
    cssFilter: 'grayscale(1) contrast(1.14) brightness(1.01)',
    canvasFilter: 'grayscale(1) contrast(1.14) brightness(1.01)',
    tintOverlay:
      'radial-gradient(circle at 50% 35%, rgba(255, 255, 255, 0.03) 0%, rgba(0, 0, 0, 0.08) 70%, rgba(0, 0, 0, 0.22) 100%)',
  },
];

/**
 * Visually verified, character-safe, object-bound anchor coordinates for ALL 29 living-creature plates.
 * Every plate has >= 1 visible living creature (never overlapped on faces!) and distinct scene objects.
 */
export const PLATE_ANCHORS: Record<ArtPlateKey, PlateAnchors> = {
  // ---- Shared Radically Distinct Worlds (17) ----
  pixel_rpg_16bit: {
    dateCorner: 'top-left',
    creatures: ['chibi silver pixel knight', 'two smiling blue slimes', 'pixel wizard cat', 'baby red pixel dragon'],
    balance: [56, 9],
    income: [24, 15],
    expense: [79, 20],
    salary: [78, 41], // Open pixel Royal Guild Treasure Chest overflowing with gold coins, gems & gold bars
    incomeExtra: [50, 32],
    housing: [26, 31], // Pixel medieval RPG timber-and-stone castle inn
    cafe: [23, 48], // Pixel Alchemist Potion & Tavern Brew stand
    groceries: [79, 77], // Pixel RPG general store stall with apples, bread, cheese & berries
    transport: [25, 75], // Striped-balloon wooden pixel sky-airship at pier
    extraCenter: [49, 70],
    extraBottom: [49, 92],
  },
  underwater_atlantis: {
    dateCorner: 'top-left',
    creatures: ['red-haired mermaid queen', 'two leaping dolphins', 'emerald sea turtle', 'monocled purple octopus', 'golden fish', 'jellyfish cafe guests'],
    balance: [52, 9],
    income: [22, 16],
    expense: [78, 22],
    salary: [78, 53], // Sunken pirate chest & giant mother-of-pearl clam overflowing with crowns & gold bars
    incomeExtra: [51, 31],
    housing: [24, 31], // Pearlescent domed Atlantis coral-and-marble palace spires
    cafe: [19, 49], // Glowing translucent jellyfish-dome bubble-tea & pearl-espresso lounge
    groceries: [66, 86], // Coral-shell sea-market counter with pearls, glowing sea-fruit & seaweed rolls (clear of Octopus!)
    transport: [25, 81], // Ornate brass-and-glass miniature explorer submarine
    extraCenter: [46, 73],
    extraBottom: [48, 93],
  },
  victorian_steampunk: {
    dateCorner: 'top-left',
    creatures: ['goggled Victorian lady inventor', 'clockwork automaton butler', 'mechanical brass owl', 'steampunk pug dog'],
    balance: [53, 9],
    income: [25, 16],
    expense: [78, 20],
    salary: [80, 52], // Open circular spoked Brass Clockwork Bank Vault filled with gleaming gold bars & coin canisters
    incomeExtra: [50, 28],
    housing: [27, 32], // Copper-domed Victorian clocktower townhouse with bronze gears
    cafe: [21, 51], // Copper steam-pressure espresso & tea parlor with steaming cups
    groceries: [76, 80], // Mahogany Victorian market cart with red apples, bread, honey jars & coffee sacks
    transport: [25, 81], // Gleaming crimson-and-brass miniature hot-air dirigible railcar
    extraCenter: [51, 74],
    extraBottom: [49, 92],
  },
  origami_papercraft: {
    dateCorner: 'top-left',
    creatures: ['folded white-and-gold origami crane', 'folded orange origami fox', 'folded blue origami elephant', 'folded black-and-white origami cat', 'miniature paper bridge villagers'],
    balance: [47, 9],
    income: [22, 16],
    expense: [81, 24],
    salary: [81, 50], // Metallic gold-foil Origami Treasury Vault Pavilion spilling gold-foil coins & ingots
    incomeExtra: [52, 34],
    housing: [28, 32], // Layered ivory-and-teal folded-paper fairytale chateau with lit windows
    cafe: [19, 53], // Kraft-paper corner coffee booth with curled white paper-ribbon steam
    groceries: [77, 79], // Layered cardboard stand with folded origami strawberries, oranges & kraft loaves
    transport: [25, 81], // Folded scarlet-and-cream origami tram on crinkled turquoise paper river
    extraCenter: [47, 74],
    extraBottom: [49, 93],
  },
  prehistoric_dino_world: {
    dateCorner: 'top-left',
    creatures: ['soaring pterodactyls', 'smiling turquoise brontosaurus', 'cheerful orange triceratops', 'tiny green baby T-Rex', 'prehistoric caveman and cavewoman'],
    balance: [50, 7],
    income: [22, 16],
    expense: [79, 18],
    salary: [81, 55], // Open volcanic golden amber-and-crystal Treasure Cavern Vault
    incomeExtra: [49, 39],
    housing: [20, 30], // Cozy stone-and-palm-frond prehistoric cliffside treehouse dwelling
    cafe: [20, 56], // Festive bamboo-and-coconut tiki jungle juice bar
    groceries: [78, 80], // Carved stone jungle table with prehistoric pineapples, speckled eggs, berries & bananas
    transport: [24, 83], // Flintstones-style boulder-wheeled wooden log car
    extraCenter: [51, 79],
    extraBottom: [49, 93],
  },
  comics_superheroes: {
    dateCorner: 'top-left',
    creatures: ['flying superhero', 'masked superheroine', 'city pedestrians'],
    balance: [56, 9],
    income: [22, 26],
    expense: [78, 20],
    salary: [20, 78], // Open armored bank vault truck overflowing with cash & gold bars (clear of superheroine!)
    incomeExtra: [50, 35],
    housing: [74, 34], // Red-brick Manhattan skyscraper with rooftop water tower
    cafe: [70, 54], // Corner comic coffee shop & giant steaming cup
    groceries: [78, 78], // Corner bodega crates of apples, greens & paper milk bags
    transport: [21, 42], // Bright yellow retro NYC cab on elevated overpass
    extraCenter: [47, 56],
    extraBottom: [47, 93],
  },
  wonka_factory: {
    dateCorner: 'top-left',
    creatures: ['top-hatted chocolatier', 'candy factory helpers', 'hot-cocoa guest'],
    balance: [50, 11],
    income: [23, 20],
    expense: [77, 21],
    salary: [75, 43], // Golden Ticket Vault Pavilion, giant gold bars & chocolate-gold coin fountain (clear of Wonka!)
    incomeExtra: [50, 33],
    housing: [25, 36], // Pastel gingerbread-and-peppermint manor house
    cafe: [20, 56], // Swirling whipped-cream & marshmallow hot-cocoa terrace
    groceries: [78, 77], // Brass-and-candy market stall with lollipops, fruit tarts, golden eggs & chocolate
    transport: [29, 80], // Red-and-gold candy-cane river paddleboat on chocolate river
    extraCenter: [50, 72],
    extraBottom: [49, 92],
  },
  disco_80s: {
    dateCorner: 'top-left',
    creatures: ['roller skaters', 'diner guests', 'diner staff'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 52], // Giant golden disco ball & golden VIP jukebox/boombox stage
    incomeExtra: [50, 35],
    housing: [22, 41], // Pastel neon 1980s Art Deco Miami hotel
    cafe: [79, 49], // Striped neon milkshake diner awning
    groceries: [20, 84], // Retro pastel tropical fruit, smoothie & vinyl kiosk
    transport: [67, 83], // Classic 1980s white wedge supercar
    extraCenter: [47, 68],
    extraBottom: [47, 92],
  },
  chaplin_30s: {
    dateCorner: 'top-left',
    creatures: ['Charlie Chaplin', 'sidewalk bistro patrons'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [55, 42], // Neoclassical 1930s city bank archway & canvas money sacks (keeps Chaplin uncovered!)
    incomeExtra: [38, 54],
    housing: [22, 39], // 1930s brick apartment townhouses
    cafe: [80, 44], // Striped 1930s sidewalk bistro awning
    groceries: [20, 85], // 1930s wooden pushcart with apples & crusty loaves
    transport: [77, 77], // 1930s black Ford Model-A sedan
    extraCenter: [25, 62],
    extraBottom: [28, 92],
  },
  cyberpunk_neon: {
    dateCorner: 'top-left',
    creatures: ['cyberpunk citizens', 'android ramen chef', 'bar patrons'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 56], // Glowing golden holographic Cyber-Bank Data-Mint Vault & floating prisms
    incomeExtra: [50, 37],
    housing: [24, 40], // Holographic cyberpunk arcology megatower
    cafe: [79, 44], // Neon synth-ramen canopy above android chef
    groceries: [21, 84], // Glowing hydroponic bio-produce neon glass pods
    transport: [66, 83], // Hovering matte-obsidian cyberpunk spinner
    extraCenter: [48, 71],
    extraBottom: [47, 92],
  },
  amalfi_yacht: {
    dateCorner: 'top-left',
    creatures: ['cliffside espresso diners', 'marina pier strollers'],
    balance: [50, 11],
    income: [23, 21],
    expense: [77, 21],
    salary: [64, 53], // Classic mahogany Riva yacht & sunlit golden marble marina treasury pavilion
    incomeExtra: [49, 36],
    housing: [76, 35], // Tiered pastel-ochre cliffside Mediterranean villas
    cafe: [20, 44], // Bougainvillea-draped cliffside espresso terrace
    groceries: [24, 79], // White marble coastal delicatessen counter with Amalfi lemons & focaccia
    transport: [75, 77], // Glossy sun-yellow vintage Italian spider convertible
    extraCenter: [49, 68],
    extraBottom: [48, 92],
  },
  pixar_village: {
    dateCorner: 'top-left',
    creatures: ['3D red fox', '3D hedgehog'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [55, 48], // Sunlit storybook village harvest market stall (clear of fox & hedgehog!)
    incomeExtra: [50, 35],
    housing: [25, 42], // Storybook hillside cottage roof
    cafe: [47, 79], // Cozy coffee table beside fox
    groceries: [21, 86], // Wooden market basket of apples & bread
    transport: [67, 88], // Vintage car on cobblestones below hedgehog
    extraCenter: [76, 48],
    extraBottom: [47, 93],
  },
  pixar_harbor: {
    dateCorner: 'top-left',
    creatures: ['3D calico cat', '3D puppy', 'harbor fisherman'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [46, 54], // Sunlit harbor fishing boats & bay (clear of cat!)
    incomeExtra: [48, 36],
    housing: [22, 43], // Pastel Italian harbor homes
    cafe: [81, 38], // Striped café awning & warm lanterns above cat
    groceries: [22, 85], // Pier basket of lemons, peaches & baguettes
    transport: [51, 86], // Teal scooter beside cobblestones (clear of puppy!)
    extraCenter: [47, 69],
    extraBottom: [47, 93],
  },
  starwars_citadel: {
    dateCorner: 'top-left',
    creatures: ['hooded space-knight with glowing blue blade', 'furry Wookiee-style giant', 'blue Twi\'lek alien', 'green alien spice merchant', 'horned crimson cantina alien', 'golden protocol droid', 'blue-and-white astromech droids'],
    balance: [50, 9],
    income: [22, 18],
    expense: [78, 25],
    salary: [68, 60], // Open glowing Galactic Credit Treasury Chest overflowing with gold bars & cyan holographic credits
    incomeExtra: [50, 38],
    housing: [23, 35], // Monumental sandstone galactic citadel palace with docked saucer starship
    cafe: [80, 47], // Dark alien cantina canopy cleanly above seated aliens & crimson horned patron
    groceries: [20, 80], // Galactic exotic fruit & spice bazaar stall beside green alien merchant
    transport: [71, 82], // Floating twin-turbine desert hover-speeder (cleanly below blue Twi'lek!)
    extraCenter: [47, 71],
    extraBottom: [47, 92],
  },
  aztec_temple: {
    dateCorner: 'top-left',
    creatures: ['Aztec diners', 'canal canoe paddlers', 'stone-causeway walkers'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [51, 49], // Sunlit Aztec temple treasury terrace
    incomeExtra: [50, 35],
    housing: [25, 39], // Stepped Aztec stone pyramid palace
    cafe: [72, 46], // Thatched cacao pavilion roof above seated diners
    groceries: [20, 84], // Woven market baskets with corn, avocados & chilies
    transport: [65, 83], // Carved wooden Aztec two-wheeled cart & canal canoe
    extraCenter: [48, 65],
    extraBottom: [47, 92],
  },
  feudal_japan: {
    dateCorner: 'top-left',
    creatures: ['kimono townspeople', 'teahouse guests'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [50, 49], // Edo merchant exchange lane below Mt. Fuji
    incomeExtra: [50, 36],
    housing: [23, 41], // Samurai castle & wooden Edo townhouse
    cafe: [80, 47], // Lantern-lit O-CHAYA awning above seated guests
    groceries: [20, 83], // Edo wooden market baskets of persimmons & rice
    transport: [66, 73], // Traditional Japanese wooden rickshaw
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },
  real_oil_maritime: {
    dateCorner: 'top-left',
    creatures: ['Venetian gondoliers', 'waiter', 'waterfront diners', 'strolling couples'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [52, 50], // Golden Venetian canal merchant bridge & gondolas
    incomeExtra: [50, 37],
    housing: [21, 44], // Warm brick Venetian canal townhouses
    cafe: [81, 49], // Terracotta tiled café awning above diners
    groceries: [21, 84], // Wooden dockside fruit & bread cart
    transport: [69, 82], // Burgundy 1930s touring roadster
    extraCenter: [47, 68],
    extraBottom: [46, 92],
  },

  // ---- Strictly Theme-Exclusive Worlds (2 per UiStyle = 12) ----
  // 1. GOTHIC ONLY
  gothic_vampires_bloodmoon: {
    dateCorner: 'top-left',
    creatures: ['aristocratic vampire count', 'lantern-holding skeleton guard', 'bats', 'stone gargoyles', 'spectral horses'],
    balance: [50, 11],
    income: [22, 23],
    expense: [78, 21],
    salary: [74, 57], // Glowing open ironbound stone royal treasury vault with gold & rubies (clear of Vampire Count & Skeleton!)
    incomeExtra: [48, 36],
    housing: [74, 36], // Cliffside Gothic Dracula castle under crimson Blood Moon
    cafe: [21, 52], // Candlelit spooky tavern inn with glowing green cauldron
    groceries: [74, 79], // Midnight oak table with pumpkins, crimson apples, cheese & dark wine
    transport: [23, 81], // Haunted black-and-crimson Gothic hearse carriage
    extraCenter: [50, 85],
    extraBottom: [48, 93],
  },
  gothic_castle: {
    dateCorner: 'top-left',
    creatures: ['medieval tavern diners', 'market vendor', 'coachman', 'two black horses'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [49, 51], // Cliffside castle treasury gate above tavern square
    incomeExtra: [50, 37],
    housing: [24, 39], // Lit cliffside Gothic castle & stone residences
    cafe: [76, 53], // Medieval Black Griffin tavern gable above diners
    groceries: [19, 85], // Rustic medieval wooden produce cart
    transport: [74, 79], // Ornate black Victorian Gothic carriage
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },

  // 2. GLASS ONLY
  glass_crystal_aurora: {
    dateCorner: 'top-left',
    creatures: ['luminous crystal spirit deer', 'two iridescent-coat visitors', 'glass-dome cafe guests', 'market barista'],
    balance: [50, 11],
    income: [22, 20],
    expense: [78, 21],
    salary: [72, 42], // Prismatic Crystal Diamond-Vault Pavilion filled with floating gold bullion prisms (clear of spirit deer!)
    incomeExtra: [50, 31],
    housing: [26, 35], // Curved iridescent liquid-glass cliff villa
    cafe: [20, 54], // Glowing translucent glass-dome espresso lounge
    groceries: [75, 79], // Illuminated glass-terrarium market counter with citrus, berries & sourdough
    transport: [26, 78], // Hovering refractive crystal-pod aero cruiser
    extraCenter: [50, 74],
    extraBottom: [50, 92],
  },
  real_coast_santorini: {
    dateCorner: 'top-left',
    creatures: ['caldera terrace diners', 'promenade walkers'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [46, 46], // Iconic blue-domed Santorini church & glass-blue Aegean bay
    incomeExtra: [50, 34],
    housing: [20, 51], // Whitewashed Cycladic hillside villas
    cafe: [78, 49], // Bougainvillea stone arch & caldera café terrace
    groceries: [23, 85], // Woven basket & fruit/bread market crate
    transport: [68, 82], // Pearl-white Mercedes convertible
    extraCenter: [48, 67],
    extraBottom: [46, 92],
  },

  // 3. ORGANIC ONLY
  organic_forest_apiary: {
    dateCorner: 'top-left',
    creatures: ['smiling beekeeper', 'golden forest deer', 'red fox'],
    balance: [50, 12],
    income: [22, 23],
    expense: [78, 23],
    salary: [67, 67], // Painted wooden honey beehives & golden honeycombs (cleanly below smiling beekeeper's face!)
    incomeExtra: [50, 37],
    housing: [80, 38], // Moss-roofed organic timber treehouse cottage
    cafe: [23, 47], // Vine-draped willow-arch herbal tea & coffee veranda (above deer & fox!)
    groceries: [74, 79], // Carved cedar harvest counter with wild mushrooms, berries & sourdough
    transport: [26, 80], // Vintage mint-green cargo bicycle with wicker baskets
    extraCenter: [49, 79],
    extraBottom: [49, 92],
  },
  real_nature_alpine: {
    dateCorner: 'top-left',
    creatures: ['alpine hikers', 'timber terrace diners'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [50, 52], // Sunlit alpine valley village & church steeple
    incomeExtra: [50, 38],
    housing: [22, 55], // Traditional wooden Swiss alpine chalet
    cafe: [80, 52], // Timber café veranda roof above diners
    groceries: [22, 84], // Wooden farmer's apple & bread cart
    transport: [72, 81], // Forest-green Land Rover Defender
    extraCenter: [49, 68],
    extraBottom: [47, 92],
  },

  // 4. NEOMORPH ONLY
  neomorph_clay_diorama: {
    dateCorner: 'top-left',
    creatures: ['sculpted clay banker', 'tiny sculpted clay corgi dog'],
    balance: [50, 9],
    income: [22, 17],
    expense: [77, 17],
    salary: [63, 53], // Giant pastel-gold Clay Piggy-Bank Vault spilling chunky glossy gold coins (clear of banker & corgi!)
    incomeExtra: [50, 31],
    housing: [80, 32], // Rounded soft-clay miniature townhouse
    cafe: [22, 36], // Pastel-mint clay espresso kiosk with steaming clay coffee cup
    groceries: [77, 78], // Matte-clay mini grocery counter with apples, croissants & milk bottles
    transport: [27, 81], // Chunky rounded pastel-coral clay miniature retro bus
    extraCenter: [49, 72],
    extraBottom: [50, 92],
  },
  pixar_mountain: {
    dateCorner: 'top-left',
    creatures: ['3D bear cub', '3D squirrel'],
    balance: [50, 13],
    income: [23, 25],
    expense: [77, 25],
    salary: [54, 41], // Golden sunlit woodland honey glade above bear cub
    incomeExtra: [50, 31],
    housing: [24, 49], // Storybook pine log cabin
    cafe: [47, 73], // Porch cocoa table beside bear cub
    groceries: [22, 86], // Foreground picnic basket with bread & apples
    transport: [54, 88], // Red mini-camper on sunlit trail (clear of squirrel!)
    extraCenter: [79, 55],
    extraBottom: [47, 93],
  },

  // 5. MINIMAL ONLY
  real_city_prague: {
    dateCorner: 'top-left',
    creatures: ['Prague sidewalk diners', 'market vendor', 'strolling pedestrians'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [52, 47], // Historic Prague Old Town financial square & twin spires
    incomeExtra: [50, 34],
    housing: [23, 47], // Historic baroque townhouse facade
    cafe: [79, 51], // Dark café awning cleanly above seated guests
    groceries: [19, 86], // Artisan wooden market stand
    transport: [70, 82], // Midnight-blue classic coupe
    extraCenter: [48, 65],
    extraBottom: [46, 92],
  },
  real_city_kyoto: {
    dateCorner: 'top-left',
    creatures: ['kimono teahouse guests', 'evening alley walkers'],
    balance: [50, 14],
    income: [23, 26],
    expense: [77, 26],
    salary: [50, 49], // Minimalist Kyoto stone lantern lane above pedestrians
    incomeExtra: [50, 36],
    housing: [23, 43], // Dark-cedar Kyoto machiya townhouses
    cafe: [79, 46], // Glowing lantern eaves cleanly above kimono guests
    groceries: [19, 82], // Japanese greengrocer stand with oranges & apples
    transport: [71, 78], // Vintage cream Japanese compact car
    extraCenter: [48, 66],
    extraBottom: [47, 92],
  },

  // 6. BASE (STANDARD) ONLY
  real_city_bistro: {
    dateCorner: 'top-left',
    creatures: ['Parisian bistro diners', 'boulevard strollers'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [51, 47], // Golden Parisian business boulevard & stone facades
    incomeExtra: [50, 35],
    housing: [22, 46], // Limestone Parisian apartment facade
    cafe: [80, 48], // Deep burgundy bistro awning above seated diners
    groceries: [21, 84], // Wooden produce cart with baguettes & tomatoes
    transport: [67, 82], // Mint Vespa scooter on cobblestones
    extraCenter: [48, 67],
    extraBottom: [46, 92],
  },
  real_coast_riviera: {
    dateCorner: 'top-left',
    creatures: ['Riviera waiters', 'seaside diners', 'promenade walkers', 'market vendor'],
    balance: [50, 14],
    income: [23, 27],
    expense: [77, 27],
    salary: [50, 48], // Turquoise French Riviera bay with yachts
    incomeExtra: [50, 36],
    housing: [20, 46], // Ochre French Riviera villas
    cafe: [76, 54], // Blue-striped Café du Port awning above diners
    groceries: [20, 84], // Open-air market stand with peaches, figs & baguettes
    transport: [72, 82], // Navy Mercedes cabriolet
    extraCenter: [47, 67],
    extraBottom: [46, 92],
  },
};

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
  {
    id: 'comics',
    icon: '🦸',
    name: { ru: 'Комиксы · Супергерои', uk: 'Комікси · Супергерої', en: 'Superhero Comics' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", "Rubik", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.03em',
    plates: ['comics_superheroes'],
    moodBias: ['luminous', 'golden', 'cinema', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Комиксное небо с летящим супергероем', 'Коміксне небо з летючим супергероєм', 'Comic sky with flying superhero'],
      ['Облака под плащом супергероя', 'Хмари під плащем супергероя', 'Halftone clouds below superhero'],
      ['Крыши небоскрёбов мегаполиса', 'Дахи хмарочосів мегаполіса', 'Metropolis comic skyline'],
      ['Бронированный инкассаторский фургон с пачками купюр и золотом', 'Броньований інкасаторський фургон із пачками купюр і золотом', 'Open armored bank vault truck with cash & gold bars'],
      ['Горизонт комикс-сити', 'Горизонт комікс-сіті', 'Comic-city horizon'],
      ['Кирпичный небоскрёб с водонапорной башней', 'Цегляний хмарочос із водонапірною вежею', 'Manhattan brick skyscraper with water tower'],
      ['Угловая кофейня с гигантской чашкой на крыше', 'Кутова кав’ярня з гігантською чашкою на даху', 'Corner comic coffee shop with giant steaming mug'],
      ['Яркая лавка с яблоками, зеленью и молоком', 'Яскрава крамниця з яблуками, зеленню та молоком', 'Corner bodega crates of apples, greens & milk'],
      ['Жёлтое ретро-такси на эстакаде', 'Жовте ретро-таксі на естакаді', 'Bright yellow retro NYC taxi on elevated bridge'],
      ['Перекрёсток с супергероиней', 'Перехрестя із супергероїнею', 'Heroic street intersection'],
      ['Городской тротуар', 'Міський тротуар', 'Downtown comic crosswalk']
    ),
  },
  {
    id: 'wonka',
    icon: '🍫',
    name: { ru: 'Фабрика Вилли Вонки', uk: 'Фабрика Віллі Вонки', en: 'Willy Wonka Factory' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", "Rubik", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['wonka_factory'],
    moodBias: ['luminous', 'golden', 'velvet'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Карамельное небо со сладкими облаками', 'Карамельне небо із солодкими хмарами', 'Caramel sky with candy clouds'],
      ['Леденцовые облака слева', 'Льодяникові хмари зліва', 'Left candy clouds'],
      ['Золотой закат фабрики справа', 'Золотий захід фабрики справа', 'Right factory sunset'],
      ['Золотой павильон, слитки и шоколадный фонтан монет', 'Золотий павільйон, злитки та шоколадний фонтан монет', 'Golden Ticket Vault Pavilion, gold bars & chocolate coin fountain'],
      ['Мостик мастера-шоколатье', 'Місток майстра-шоколатьє', 'Chocolatier candy bridge'],
      ['Пряничный замок с мятными окнами', 'Пряниковий замок із м’ятними вікнами', 'Gingerbread & peppermint manor house'],
      ['Терраса горячего какао с зефиром', 'Тераса гарячого какао із зефіром', 'Swirling hot-cocoa & marshmallow café terrace'],
      ['Лавка леденцов, золотых яиц и шоколада', 'Крамниця льодяників, золотих яєць і шоколаду', 'Candy market stall with lollipops, golden eggs & chocolate'],
      ['Карамельный пароход на шоколадной реке', 'Карамельний пароплав на шоколадній річці', 'Candy-cane paddleboat on chocolate river'],
      ['Сладкая площадь фабрики', 'Солодка площа фабрики', 'Magical factory square'],
      ['Берег шоколадной реки', 'Берег шоколадної річки', 'Chocolate river promenade']
    ),
  },
  {
    id: 'disco_80s',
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
      ['Золотой диско-шар, музыкальный автомат и VIP-бумбокс', 'Золота диско-куля, музичний автомат і VIP-бумбокс', 'Golden disco ball & golden VIP jukebox stage'],
      ['Лучи диско-прожекторов', 'Промені диско-прожекторів', 'Golden disco spotlights'],
      ['Неоновый отель Ар-Деко 80-х', 'Неоновий готель Ар-Деко 80-х', '1980s pastel Art Deco hotel'],
      ['Неоновый дайнер с коктейлями', 'Неоновий дайнер із коктейлями', '1980s neon milkshake diner'],
      ['Лавка смузи, фруктов и винила', 'Крамниця смузі, фруктів і вінілу', '80s smoothie & vinyl boardwalk kiosk'],
      ['Белый ретро-суперкар 80-х', 'Білий ретро-суперкар 80-х', 'Classic 1980s white wedge supercar'],
      ['Неоновый променад роллеров', 'Неоновий променад ролерів', 'Neon roller-disco promenade'],
      ['Бульвар 80-х в огнях', 'Бульвар 80-х у вогнях', 'Twilight disco boulevard']
    ),
  },
  {
    id: 'chaplin_30s',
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
      ['Городской банк 30-х и тележка с мешками казны', 'Міський банк 30-х і візок із мішками скарбниці', '1930s city bank archway & canvas money sacks'],
      ['Тележка с банковскими мешками', 'Візок із банківськими мішками', 'Hand-truck with vintage money sacks'],
      ['Доходный кирпичный дом 1930-х', 'Прибутковий цегляний будинок 1930-х', '1930s brick apartment townhouses'],
      ['Уличное бистро 30-х под навесом', 'Вуличне бістро 30-х під навісом', '1930s sidewalk bistro awning'],
      ['Деревянная тележка зеленщика', 'Дерев’яний візок зеленника', '1930s pushcart with apples & loaves'],
      ['Чёрный ретро-седан 1930-х', 'Чорний ретро-седан 1930-х', '1930s vintage black Ford Model-A'],
      ['Мощёная улица немого кино', 'Брукована вулиця німого кіно', 'Wet 1930s cobblestone lane'],
      ['Площадь старого города', 'Площа старого міста', 'Classic silent-cinema square']
    ),
  },
  {
    id: 'cyberpunk',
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
      ['Голографический кибер-банк и золотой крипто-сейф', 'Голографічний кібер-банк і золотий крипто-сейф', 'Glowing golden holographic cyber-bank vault'],
      ['Неоновый мост над проспектом', 'Неоновий міст над проспектом', 'Neon skybridge & towers'],
      ['Жилая мега-аркология с голограммами', 'Житлова мега-аркологія з голограмами', 'Cyberpunk holographic residential arcology'],
      ['Неоновый синт-рамен бар с роботом-шефом', 'Неоновий синт-рамен бар із роботом-шефом', 'Neon synth-ramen bar & android chef'],
      ['Гидропонный кибер-рынок в стеклянных капсулах', 'Гідропонний кібер-ринок у скляних капсулах', 'Hydroponic bio-produce neon glass pods'],
      ['Парящий кибер-спиннер на антигравитации', 'Летючий кібер-спіннер на антигравітації', 'Hovering matte-obsidian cyberpunk spinner'],
      ['Дождливый неоновый проспект', 'Дощовий неоновий проспект', 'Rain-slick holographic avenue'],
      ['Светящийся мокрый асфальт', 'Блискучий мокрий асфальт', 'Wet neon-lit street']
    ),
  },
  {
    id: 'amalfi_marina',
    icon: '⛵',
    name: { ru: 'Бухта Амальфи · Яхта', uk: 'Бухта Амальфі · Яхта', en: 'Amalfi Marina Yacht' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['amalfi_yacht'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Персиковый закат над бухтой', 'Персиковий захід над бухтою', 'Peach sunset sky over Amalfi bay'],
      ['Бирюзовое небо слева', 'Бірюзове небо зліва', 'Left turquoise sky'],
      ['Солнечные скалы справа', 'Сонячні скелі справа', 'Right sunlit cliffs'],
      ['Люксовая яхта Riva и золотой павильон пристани', 'Люксова яхта Riva і золотий павільйон пристані', 'Classic mahogany Riva yacht & golden marina pavilion'],
      ['Бирюзовая гладь гавани', 'Бірюзова гладь гавані', 'Turquoise harbor water'],
      ['Пастельные средиземноморские виллы на скале', 'Пастельні середземноморські вілли на скелі', 'Tiered pastel Mediterranean cliffside villas'],
      ['Терраса кофейни под цветущей бугенвиллией', 'Тераса кав’ярні під квітучою бугенвілією', 'Bougainvillea-draped cliffside espresso terrace'],
      ['Мраморный прилавок деликатесов с лимонами', 'Мармуровий прилавок делікатесів із лимонами', 'White marble coastal deli counter with lemons'],
      ['Жёлтый винтажный итальянский кабриолет', 'Жовтий вінтажний італійський кабріолет', 'Sun-yellow vintage Italian spider convertible'],
      ['Бирюзовая бухта у причала', 'Бірюзова бухта біля причалу', 'Turquoise harbor pier'],
      ['Каменная набережная', 'Кам’яна набережна', 'Stone harbor promenade']
    ),
  },
  {
    id: 'pixar',
    icon: '🦊',
    name: { ru: 'Pixar 3D', uk: 'Pixar 3D', en: 'Pixar 3D' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['pixar_village', 'pixar_harbor'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Киношные лучи солнца', 'Кіношні промені сонця', 'Golden film sunbeams'],
      ['Зелёная ветвь слева', 'Зелена гілка зліва', 'Left sunlit branch'],
      ['Тёплые фонарики справа', 'Теплі ліхтарики справа', 'Right glowing lanterns'],
      ['Сказочная торговая пристань и лавка', 'Казкова торгова пристань і крамниця', 'Storybook trade market & harbor boats'],
      ['Солнечная долина приключений', 'Сонячна долина пригод', 'Sunlit storybook valley'],
      ['Сказочный домик', 'Казковий будиночок', 'Storybook cottage'],
      ['Уютное кафе рядом с героем', 'Затишне кафе поруч із героєм', 'Cozy cafe beside animal hero'],
      ['Корзина фруктов и хлеба', 'Кошик фруктів і хліба', 'Storybook harvest basket'],
      ['Ретро-машинка / скутер героя', 'Ретро-машинка / скутер героя', 'Vintage car / scooter beside hero'],
      ['Уютная улочка', 'Затишна вуличка', 'Storybook lane'],
      ['Каменная тропа', 'Кам’яна стежка', 'Sunlit stone path']
    ),
  },
  {
    id: 'starwars',
    icon: '🚀',
    name: { ru: 'Звёздные Войны · Космопорт', uk: 'Зоряні Війни · Космопорт', en: 'Star Wars Spaceport' },
    fontFamily: "'Russo One', 'Rubik', sans-serif",
    canvasFontFamily: '"Russo One", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.03em',
    plates: ['starwars_citadel'],
    moodBias: ['cinema', 'twilight', 'golden', 'velvet'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Звёздное небо с истребителями и орбитальной станцией', 'Зоряне небо з винищувачами та орбітальною станцією', 'Starlit galactic sky with starfighters & orbital station'],
      ['Звёздное небо над цитаделью и фрегатом', 'Зоряне небо над цитаделлю і фрегатом', 'Starry sky above galactic citadel & freighter'],
      ['Двойные солнца и орбитальная станция', 'Подвійні сонця та орбітальна станція', 'Twin suns & orbital battle-moon'],
      ['Галактический сундук казны со слитками и голограммами кредитов', 'Галактична скриня скарбниці зі злитками й голограмами кредитів', 'Open Galactic Credit Vault chest with gold ingots & holographic credits'],
      ['Площадь с рыцарем, вуки и дроидами', 'Площа з лицарем, вукі та дроїдами', 'Spaceport plaza with knight, furry giant & droids'],
      ['Песчаниковая цитадель-дворец с причалившим звездолётом', 'Пісковикова цитадель-палац із пришвартованим зорельотом', 'Sandstone galactic citadel palace with docked star-freighter'],
      ['Кантина с инопланетными расами и светящимися напитками', 'Кантина з інопланетними расами та сяючими напоями', 'Alien cantina canopy with diverse alien species'],
      ['Рынок галактических специй и экзотических плодов', 'Ринок галактичних спецій та екзотичних плодів', 'Galactic exotic spice & fruit market stall'],
      ['Парящий двухтурбинный лэндспидер', 'Летючий двотурбінний лендспідер', 'Floating twin-turbine desert landspeeder'],
      ['Променад с дроидами и путешественниками', 'Променад із дроїдами та мандрівниками', 'Spaceport promenade with droids'],
      ['Посадочная каменная терраса', 'Посадкова кам’яна тераса', 'Stone spaceport landing deck']
    ),
  },
  {
    id: 'pixel_rpg',
    icon: '🕹️',
    name: { ru: '16-Бит Пиксельная RPG', uk: '16-Біт Піксельна RPG', en: '16-Bit Pixel Art RPG' },
    fontFamily: "'JetBrains Mono', 'Rubik', monospace",
    canvasFontFamily: '"JetBrains Mono", monospace',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['pixel_rpg_16bit'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Пиксельное лазурное небо с парящими островами', 'Піксельне лазурове небо з летючими островами', '16-bit azure pixel sky with floating islands'],
      ['Облака над башней пиксельного замка', 'Хмари над вежею піксельного замку', 'Pixel clouds above RPG castle spire'],
      ['Парящие островки в небе справа', 'Летючі острівці в небі справа', 'Floating pixel sky-islands'],
      ['Открытый сундук Гильдии с золотом, рубинами и слитками', 'Відкрита скриня Гільдії із золотом, рубінами та злитками', 'Open Royal Guild Pixel Treasure Chest with gold & gems'],
      ['Дворик с рыцарем, слаймами, котом-магом и дракончиком', 'Дворик із лицарем, слаймами, котом-магом і дракончиком', 'Courtyard with knight, slimes, wizard cat & baby dragon'],
      ['Пиксельный средневековый замок-таверна', 'Піксельний середньовічний замок-таверна', 'Pixel medieval RPG timber castle inn'],
      ['Лавка алхимика с зельями и пенными кружками', 'Крамниця алхіміка із зіллям та пінними кухлями', 'Pixel Alchemist potion & tavern brew stand'],
      ['Прилавок с пиксельными яблоками, хлебом и сыром', 'Прилавок із піксельними яблуками, хлібом і сиром', 'Pixel RPG general store with apples, bread & cheese'],
      ['Полосатый деревянный дирижабль у небесного причала', 'Смугастий дерев’яний дирижабль біля небесного причалу', 'Striped wooden pixel sky-airship at dock'],
      ['Каменная тропа небесного острова', 'Кам’яна стежка небесного острова', 'Floating sky-island stone path'],
      ['Край пиксельного острова над облаками', 'Край піксельного острова над хмарами', 'Cloud-edge pixel island pier']
    ),
  },
  {
    id: 'atlantis',
    icon: '🧜',
    name: { ru: 'Подводная Атлантида', uk: 'Підводна Атлантида', en: 'Underwater Atlantis' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['underwater_atlantis'],
    moodBias: ['luminous', 'cinema', 'twilight'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Солнечные лучи сквозь толщу бирюзового океана', 'Сонячні промені крізь товщу бірюзового океану', 'Sunbeams piercing turquoise ocean depths'],
      ['Мерцающие пузырьки над дворцом', 'Мерехтливі бульбашки над палацом', 'Rising bubbles above Atlantis spires'],
      ['Стайка золотых рыбок в глубине', 'Зграйка золотих рибок у глибині', 'School of golden reef fish'],
      ['Затонувший сундук и гигантская жемчужница с коронами и слитками', 'Затонула скриня та гігантська перлівниця з коронами і злитками', 'Sunken galleon chest & giant pearl clam with crowns & gold bars'],
      ['Подводная площадь с русалкой, дельфинами и черепахой', 'Підводна площа з русалкою, дельфінами та черепахою', 'Reef plaza with mermaid queen, dolphins & sea turtle'],
      ['Перламутровый коралловый дворец Атлантиды', 'Перламутровий кораловий палац Атлантиди', 'Pearlescent domed Atlantis coral palace'],
      ['Светящийся купол-медуза подводного кафе', 'Сяючий купол-медуза підводного кафе', 'Bioluminescent jellyfish-dome underwater lounge'],
      ['Коралловый прилавок осьминога с жемчугом и морскими плодами', 'Кораловий прилавок восьминога з перлами і морськими плодами', 'Coral sea-market tended by monocled purple octopus'],
      ['Латунная подводная лодка с тёплыми иллюминаторами', 'Латунний підводний човен із теплими ілюмінаторами', 'Ornate brass-and-glass miniature explorer submarine'],
      ['Рифовая дорожка с золотыми рыбками', 'Рифова доріжка із золотими рибками', 'Coral reef seabed lane'],
      ['Песчаное дно океана', 'Піщане дно океану', 'Sunlit ocean floor sand']
    ),
  },
  {
    id: 'steampunk',
    icon: '⚙️',
    name: { ru: 'Викторианский Стимпанк', uk: 'Вікторіанський Стімпанк', en: 'Victorian Steampunk' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['victorian_steampunk'],
    moodBias: ['velvet', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Янтарный закат с парящими дирижаблями', 'Бурштиновий захід із летючими дирижаблями', 'Golden sunset clouds with brass dirigibles'],
      ['Медный купол часовой башни слева', 'Мідний купол годинникової вежі зліва', 'Copper clocktower dome'],
      ['Дирижабль в золотых облаках справа', 'Дирижабль у золотих хмарах справа', 'Brass zeppelin in amber sunset'],
      ['Огромный круглый латунный банковский сейф с золотыми слитками', 'Величезний круглий латунний банківський сейф із золотими злитками', 'Open circular spoked Brass Clockwork Bank Vault with gold bullion'],
      ['Небесный мост с изобретательницей, автоматоном, совой и мопсом', 'Небесний міст із винахідницею, автоматоном, совою та мопсом', 'Sky-bridge with inventor, automaton butler, brass owl & pug'],
      ['Викторианский особняк с шестерёнками и витражами', 'Вікторіанський маєток із шестернями та вітражами', 'Victorian gear-adorned clocktower townhouse'],
      ['Медная паровая кофейня с манометрами и чашками', 'Мідна парова кав’ярня з манометрами та чашками', 'Copper steam-pressure espresso parlor'],
      ['Деревянная тележка с яблоками, хлебом, мёдом и кофе', 'Дерев’яний візок із яблуками, хлібом, медом і кавою', 'Victorian market cart with apples, loaves, honey & coffee'],
      ['Бордовый латунный мини-дирижабль на рельсах', 'Бордовий латунний міні-дирижабль на рейках', 'Crimson-and-brass miniature dirigible railcar'],
      ['Брусчатка воздушного моста', 'Бруківка повітряного мосту', 'Cobblestone brass sky-bridge'],
      ['Медные рельсы и балконы', 'Мідні рейки та балкони', 'Brass sky-tracks']
    ),
  },
  {
    id: 'origami',
    icon: '🦢',
    name: { ru: 'Бумажный Мир Оригами', uk: 'Паперовий Світ Орігамі', en: 'Origami Papercraft World' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['origami_papercraft'],
    moodBias: ['luminous', 'editorial', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Многослойное бумажное небо и золотой журавлик оригами', 'Багатошарове паперове небо й золотий журавлик орігамі', 'Layered paper sky & folded gold origami crane'],
      ['Бумажные облака над замком', 'Паперові хмари над замком', 'Cut-paper clouds above folded chateau'],
      ['Крылья журавлика оригами справа', 'Крила журавлика орігамі справа', 'Folded origami crane & paper cloud'],
      ['Павильон-сейф из золотой фольги с золотыми монетами и слитками', 'Павільйон-сейф із золотої фольги із золотими монетами й злитками', 'Metallic gold-foil Origami Treasury Vault with gold coins & ingots'],
      ['Бумажная поляна с лисой, слоником и котиком оригами', 'Паперова галявина з лисицею, слоником і котиком орігамі', 'Paper plaza with origami fox, elephant & cat'],
      ['Складной бумажный замок со светящимися окошками', 'Складаний паперовий замок зі світлими віконцями', 'Folded-paper fairytale chateau with lit windows'],
      ['Крафтовая кофейня с бумажной чашкой и лентой пара', 'Крафтова кав’ярня з паперовою чашкою та стрічкою пари', 'Kraft-paper corner coffee booth with paper steam'],
      ['Картонный прилавок с клубникой, апельсинами и багетами оригами', 'Картонний прилавок із полуницею, апельсинами й багетами орігамі', 'Cardboard market stand with folded paper strawberries & bread'],
      ['Бумажный ретро-трамвайчик на бирюзовой реке', 'Паперовий ретро-трамвайчик на бірюзовій річці', 'Folded scarlet-and-cream origami tram on paper river'],
      ['Резной бумажный мостик с жителями', 'Різьблений паперовий місток із мешканцями', 'Paper footbridge with miniature folded townsfolk'],
      ['Мятая бирюзовая бумажная река', 'Зім’ята бірюзова паперова річка', 'Crinkled turquoise paper river']
    ),
  },
  {
    id: 'prehistoric',
    icon: '🦕',
    name: { ru: 'Доисторический Мир Динозавров', uk: 'Доісторичний Світ Динозаврів', en: 'Prehistoric Dinosaur World' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['prehistoric_dino_world'],
    moodBias: ['golden', 'luminous', 'velvet'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Тёплое доисторическое небо с парящими птеродактилями', 'Тепле доісторичне небо з летючими птеродактилями', 'Warm prehistoric sky with soaring pterodactyls'],
      ['Пальмы над каменным жилищем', 'Пальми над кам’яним житлом', 'Palms above prehistoric canyon hut'],
      ['Дым вулкана в солнечном небе', 'Дим вулкана в сонячному небі', 'Volcano smoke plume in sunlit sky'],
      ['Светящаяся пещера-сокровищница с золотым янтарём и самородками', 'Сяюча печера-скарбниця із золотим бурштином і самородками', 'Glowing volcanic amber-and-gold Crystal Treasure Cavern'],
      ['Долина с бронтозавром, трицератопсом и семьёй у костра', 'Долина з бронтозавром, трицератопсом і сім’єю біля вогнища', 'Canyon with brontosaurus, triceratops & caveman family'],
      ['Уютный каменный дом с крышей из пальмовых листьев', 'Затишний кам’яний дім із дахом із пальмового листя', 'Stone-and-palm-frond cliffside prehistoric dwelling'],
      ['Бамбуковый джунгли-бар с кокосами и каменными кружками', 'Бамбуковий джунглі-бар із кокосами та кам’яними кухлями', 'Bamboo-and-coconut prehistoric jungle juice bar'],
      ['Каменный стол с гигантскими ананасами, яйцами и ягодами', 'Кам’яний стіл із гігантськими ананасами, яйцями та ягодами', 'Carved stone table with giant pineapples, eggs & berries'],
      ['Каменно-деревянный автомобиль на колёсах-валунах', 'Кам’яно-дерев’яний автомобіль на колесах-валунах', 'Prehistoric boulder-wheeled wooden log car'],
      ['Солнечная поляна у костра с динозавриком', 'Сонячна галявина біля вогнища з динозавриком', 'Sunlit campfire meadow with baby T-Rex'],
      ['Песчаная тропа каньона', 'Піщана стежка каньйону', 'Warm canyon dirt trail']
    ),
  },
  {
    id: 'aztec',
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
      ['Небо над пирамидой Солнца', 'Небо над пірамідою Сонця', 'Sky above Sun Pyramid'],
      ['Горный хребет джунглей', 'Гірський хребет джунглів', 'Jungle mountain ridge'],
      ['Закатные лучи солнца', 'Західні промені сонця', 'Blazing sunset rays'],
      ['Золотая сокровищница храма Солнца', 'Золота скарбниця храму Сонця', 'Aztec golden sun treasury terrace'],
      ['Священный склон вулкана', 'Священний схил вулкана', 'Sacred volcanic ridge'],
      ['Ступенчатая пирамида-дворец', 'Ступінчаста піраміда-палац', 'Stepped Aztec temple palace'],
      ['Крыша трапезной с горячим какао', 'Дах трапезної з гарячим какао', 'Aztec cacao pavilion roof'],
      ['Рынок с кукурузой, какао и фруктами', 'Ринок із кукурудзою, какао та фруктами', 'Aztec corn & cacao market'],
      ['Резная повозка и лодки у канала', 'Різьблений візок і човни біля каналу', 'Carved Aztec cart & canal canoes'],
      ['Каменная мостовая у террасы', 'Кам’яна бруківка біля тераси', 'Sunlit stone causeway'],
      ['Канал с деревянными лодками', 'Канал із дерев’яними човнами', 'Canal with wooden canoes']
    ),
  },
  {
    id: 'feudal_japan',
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
      ['Закат над горой Фудзияма', 'Захід над горою Фудзіяма', 'Mt. Fuji twilight sky'],
      ['Облака над замком слева', 'Хмари над замком зліва', 'Sunset sky over castle'],
      ['Склон Фудзи справа', 'Схил Фудзі справа', 'Mt. Fuji horizon'],
      ['Торговый квартал менял с золотыми кобанами', 'Торговий квартал міняйлів із кобанами', 'Edo merchant exchange lane'],
      ['Священная вершина Фудзи', 'Священна вершина Фудзі', 'Sacred Mt. Fuji slope'],
      ['Замок сёгуна и дом Эдо', 'Замок сьоґуна і будинок Едо', 'Samurai castle & Edo house'],
      ['Фонари чайного домика O-Chaya', 'Ліхтарі чайного будиночка O-Chaya', 'Lantern-lit O-Chaya teahouse'],
      ['Лавка с хурмой, рисом и овощами', 'Крамниця з хурмою, рисом і овочами', 'Edo produce & rice market'],
      ['Японская тележка-рикша', 'Японський візок-рикша', 'Traditional Japanese rickshaw'],
      ['Мощёная улица Эдо', 'Брукована вулиця Едо', 'Edo cobblestone street'],
      ['Каменная дорога у лавок', 'Кам’яна дорога біля крамниць', 'Lantern stone lane']
    ),
  },
  {
    id: 'real_oil',
    icon: '🎨',
    name: { ru: 'Живопись маслом · Венеция', uk: 'Живопис олією · Венеція', en: 'Venetian Canal Oil' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.01em',
    plates: ['real_oil_maritime'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотое небо Венеции маслом', 'Золоте небо Венеції олією', 'Golden Venetian oil sky'],
      ['Солнечная ветвь слева', 'Сонячна гілка зліва', 'Sunlit left bough'],
      ['Кованый фонарь справа', 'Кований ліхтар справа', 'Right lantern light'],
      ['Золотой купеческий мост и гондолы', 'Золотий купецький міст і гондоли', 'Golden merchant canal bridge & gondolas'],
      ['Солнечный горизонт холста', 'Сонячний горизонт полотна', 'Golden canal horizon'],
      ['Кирпичные венецианские дома', 'Цегляні венеційські будинки', 'Brick Venetian canal townhouses'],
      ['Черепичный навес кафе на набережной', 'Черепичний навіс кафе на набережній', 'Tiled cafe veranda roof'],
      ['Причальная тележка с фруктами и хлебом', 'Причальний візок із фруктами та хлібом', 'Dockside wooden harvest cart'],
      ['Бордовый винтажный родстер', 'Бордовий вінтажний родстер', 'Burgundy 1930s touring roadster'],
      ['Золотые блики на брусчатке', 'Золоті відблиски на бруківці', 'Golden cobblestone shimmer'],
      ['Каменная набережная', 'Кам’яна набережна', 'Stone embankment']
    ),
  },

  // ============== 6 STRICTLY THEME-EXCLUSIVE DEFINITIONS (NEVER APPEAR IN OTHER UI STYLES!) ==============
  {
    id: 'excl_gothic',
    exclusiveFor: 'gothic',
    icon: '🩸',
    name: { ru: 'Кровавая Луна и Вампиры', uk: 'Кривавий Місяць і Вампіри', en: 'Blood Moon Vampires' },
    fontFamily: "'Playfair Display', 'Yeseva One', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.03em',
    plates: ['gothic_vampires_bloodmoon', 'gothic_castle'],
    moodBias: ['twilight', 'velvet', 'editorial', 'cinema'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Кровавая луна, летучие мыши и ночные тучи', 'Кривавий місяць, кажани й нічні хмари', 'Crimson Blood Moon & circling bats'],
      ['Грозовое небо с горгульями', 'Грозове небо з горгульями', 'Stormy sky with stone gargoyles'],
      ['Шпили готического замка', 'Шпилі готичного замку', 'Gothic castle spires'],
      ['Королевская сокровищница с золотом под охраной графа-вампира и скелета', 'Королівська скарбниця із золотом під охороною вампіра та скелета', 'Open royal gold & ruby treasury guarded by vampire count & skeleton'],
      ['Лунные башни крепости', 'Місячні вежі фортеці', 'Moonlit fortress battlements'],
      ['Готический замок Дракулы на утёсе', 'Готичний замок Дракули на скелі', 'Cliffside Gothic vampire castle'],
      ['Мрачная таверна со свечами и кипящим котлом', 'Похмура таверна зі свічками та киплячим казаном', 'Candlelit haunted tavern with bubbling cauldron'],
      ['Полуночный стол с тыквами, сыром, вином и хлебом', 'Опівнічний стіл із гарбузами, сиром, вином і хлібом', 'Midnight table with pumpkins, cheese, dark wine & loaves'],
      ['Чёрно-алая готическая карета с вороными конями', 'Чорно-багряна готична карета з вороними кіньми', 'Haunted black-and-crimson Gothic carriage'],
      ['Туманная площадь старого города', 'Туманна площа старого міста', 'Misty cobbled square'],
      ['Мощёная дорога у склепа', 'Брукована дорога біля склепу', 'Moonlit cobblestones']
    ),
  },
  {
    id: 'excl_glass',
    exclusiveFor: 'glass',
    icon: '💎',
    name: { ru: 'Кристальное Сияние', uk: 'Кришталеве Сяйво', en: 'Crystal Aurora Sanctuary' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", "Rubik", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['glass_crystal_aurora', 'real_coast_santorini'],
    moodBias: ['luminous', 'cinema', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Северное сияние и кристальное небо', 'Північне сяйво та кришталеве небо', 'Northern lights aurora sky'],
      ['Бирюзовые лучи сияния слева', 'Бірюзові промені сяйва зліва', 'Left turquoise aurora rays'],
      ['Фиолетовый горизонт справа', 'Фіолетовий горизонт справа', 'Right violet aurora horizon'],
      ['Призматический алмазный сейф-павильон со слитками и хрустальный олень', 'Призматичний алмазний сейф-павільйон зі злитками та кришталевий олень', 'Prismatic Crystal Diamond-Vault Pavilion & crystal spirit deer'],
      ['Стеклянная арка сияния', 'Скляна арка сяйва', 'Glass aurora arch'],
      ['Вилла из жидкого стекла на скале', 'Вілла з рідкого скла на скелі', 'Curved iridescent liquid-glass cliff villa'],
      ['Прозрачный купол эспрессо-лаунжа', 'Прозорий купол еспресо-лаунжу', 'Glowing glass-dome espresso lounge'],
      ['Стеклянный террариум-прилавок с фруктами и хлебом', 'Скляний тераріум-прилавок із фруктами та хлібом', 'Illuminated glass-terrarium market counter'],
      ['Парящий хрустальный аэро-круизёр', 'Летючий кришталевий аеро-круїзер', 'Hovering refractive crystal-pod aero cruiser'],
      ['Зеркальная площадь сияния', 'Дзеркальна площа сяйва', 'Refractive aurora plaza'],
      ['Стеклянный променад', 'Скляний променад', 'Crystal promenade']
    ),
  },
  {
    id: 'excl_organic',
    exclusiveFor: 'organic',
    icon: '🌿',
    name: { ru: 'Живой Лес и Пасека', uk: 'Живий Ліс і Пасіка', en: 'Living Forest Apiary' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['organic_forest_apiary', 'real_nature_alpine'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Солнечные лучи сквозь зелёную крону', 'Сонячні промені крізь зелену крону', 'Sunbeams through emerald forest canopy'],
      ['Лесная листва слева', 'Лісове листя зліва', 'Left sunlit canopy'],
      ['Золотые ветви справа', 'Золоті гілки справа', 'Right golden boughs'],
      ['Лесная пасека с ульями, сотами, пасечником, оленем и лисой', 'Лісова пасіка з вуликами, стільниками, пасічником, оленем і лисицею', 'Wooden honey beehives, honeycombs, beekeeper, deer & red fox'],
      ['Солнечная лесная поляна', 'Сонячна лісова галявина', 'Sunlit woodland glade'],
      ['Эко-домик на дереве с крышей из мха', 'Еко-будиночок на дереві з дахом із моху', 'Moss-roofed organic timber treehouse cottage'],
      ['Увитая плющом веранда травяного чая', 'Увита плющем веранда трав’яного чаю', 'Vine-draped willow herbal tea & coffee veranda'],
      ['Кедровый прилавок с грибами, ягодами и хлебом', 'Кедровий прилавок із грибами, ягодами та хлібом', 'Cedar harvest counter with mushrooms, berries & sourdough'],
      ['Мятный грузовой велосипед с плетёными корзинами', 'М’ятний вантажний велосипед із плетеними кошиками', 'Vintage mint cargo bicycle with wicker baskets'],
      ['Ручей у мшистых камней', 'Струмок біля мохових каменів', 'Mossy woodland stream'],
      ['Лесная тропа', 'Лісова стежка', 'Mossy forest trail']
    ),
  },
  {
    id: 'excl_neomorph',
    exclusiveFor: 'neomorph',
    icon: '🧸',
    name: { ru: 'Глиняный Мини-Мир 3D', uk: 'Глиняний Міні-Світ 3D', en: 'Soft Clay 3D Diorama' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['neomorph_clay_diorama', 'pixar_mountain'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Мягкий пастельный студийный фон', 'М’який пастельний студійний фон', 'Soft pastel studio backdrop'],
      ['Нежно-голубое небо слева', 'Ніжно-блакитне небо зліва', 'Left pastel sky'],
      ['Тёплый свет справа', 'Тепле світло справа', 'Right soft studio glow'],
      ['Глиняный золотой сейф-копилка с монетами, банкиром и корги', 'Глиняний золотий сейф-скарбничка з монетами, банкіром і коргі', 'Pastel-gold Clay Piggy-Bank Vault with coins, clay banker & corgi'],
      ['Мягкий пастельный горизонт', 'М’який пастельний горизонт', 'Soft matte horizon'],
      ['Уютный глиняный домик с черепицей', 'Затишний глиняний будиночок із черепицею', 'Rounded soft-clay miniature townhouse'],
      ['Мятный кофейный киоск с глиняной чашкой', 'М’ятний кавовий кіоск із глиняною чашкою', 'Pastel-mint clay espresso kiosk with giant cup'],
      ['Прилавок с глиняными яблоками, круассанами и молоком', 'Прилавок із глиняними яблуками, круасанами та молоком', 'Matte-clay grocery counter with apples, croissants & milk'],
      ['Коралловый глиняный мини-автобус', 'Кораловий глиняний міні-автобус', 'Rounded pastel-coral clay miniature bus'],
      ['Плюшевая диорама', 'Плюшева діорама', 'Soft-matte diorama square'],
      ['Глиняная мостовая', 'Глиняна бруківка', 'Sculpted clay cobblestones']
    ),
  },
  {
    id: 'excl_minimal',
    exclusiveFor: 'minimal',
    icon: '🎞️',
    name: { ru: 'Архитектурный Нуар', uk: 'Архітектурний Нуар', en: 'Architectural Minimal Noir' },
    fontFamily: "'JetBrains Mono', 'Rubik', monospace",
    canvasFontFamily: '"JetBrains Mono", monospace',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['real_city_prague', 'real_city_kyoto'],
    moodBias: ['monochrome', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Строгий архитектурный горизонт', 'Строгий архітектурний горизонт', 'Crisp architectural skyline'],
      ['Балкон старого квартала слева', 'Балкон старого кварталу зліва', 'Left historic balcony'],
      ['Фонарь на углу справа', 'Ліхтар на розі справа', 'Right streetlamp'],
      ['Исторический деловой квартал старого города', 'Історичний діловий квартал старого міста', 'Historic Old Town financial square'],
      ['Графика крыш и шпилей', 'Графіка дахів і шпилів', 'Minimalist rooftops & spires'],
      ['Строгий исторический фасад', 'Строгий історичний фасад', 'Minimalist historic townhouse facade'],
      ['Навес городского кафе с гостями', 'Навіс міського кафе з гостями', 'Sidewalk cafe awning with patrons'],
      ['Лавка свежих фруктов и хлеба', 'Крамниця свіжих фруктів і хліба', 'Artisan street produce stand'],
      ['Классическое купе на брусчатке', 'Класичне купе на бруківці', 'Classic coupe on cobblestones'],
      ['Площадь старого города', 'Площа старого міста', 'Historic city square'],
      ['Геометрия мостовой', 'Геометрія бруківки', 'Cobblestone geometry']
    ),
  },
  {
    id: 'excl_base',
    exclusiveFor: 'base',
    icon: '🥐',
    name: { ru: 'Классическая Европа 35mm', uk: 'Класична Європа 35mm', en: 'Classic Europe 35mm' },
    fontFamily: "'Yeseva One', 'Playfair Display', Georgia, serif",
    canvasFontFamily: '"Yeseva One", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['real_city_bistro', 'real_coast_riviera'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотой закат Европы', 'Золотий захід Європи', 'Golden European sunset'],
      ['Цветущая ветвь слева', 'Квітуча гілка зліва', 'Left flowered balcony'],
      ['Старинный фонарь справа', 'Старовинний ліхтар справа', 'Right vintage streetlamp'],
      ['Деловой бульвар и бухта яхт', 'Діловий бульвар і бухта яхт', 'Parisian business boulevard & Riviera yachts'],
      ['Крыши старого города', 'Дахи старого міста', 'Golden sunset rooftops'],
      ['Классический европейский фасад', 'Класичний європейський фасад', 'Classic European villa & apartment'],
      ['Навес уютного уличного бистро', 'Навіс затишного вуличного бістро', 'Cozy sidewalk bistro awning'],
      ['Тележка с багетами и фруктами', 'Візок із багетами та фруктами', 'Market stand with baguettes & fruit'],
      ['Мятный скутер Vespa / кабриолет', 'М’ятний скутер Vespa / кабріолет', 'Mint Vespa scooter / cabriolet'],
      ['Променад на закате', 'Променад на заході', 'Golden hour promenade'],
      ['Тёплая брусчатка', 'Тепла бруківка', 'Sunlit cobblestones']
    ),
  },
];

export const BASE_THEMATIC_STYLES = ART_STYLE_DEFINITIONS;

export interface DeckWorldEntry {
  id: string;
  plateKey: ArtPlateKey;
  baseStyleId: BaseThematicStyleId;
  exclusiveFor?: UiStyle;
  icon: string;
  name: Record<LangCode, string>;
  fontFamily: string;
  canvasFontFamily: string;
  balanceWeight: number;
  letterSpacing: string;
  moodId: ArtMoodGrade['id'];
  lockMood?: boolean;
}

const SHARED_WORLD_ENTRIES: DeckWorldEntry[] = [
  { id: 'rnd_starwars', plateKey: 'starwars_citadel', baseStyleId: 'starwars', icon: '🚀', name: { ru: 'Звёздные Войны · Космопорт', uk: 'Зоряні Війни · Космопорт', en: 'Star Wars Spaceport' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'cinema' },
  { id: 'rnd_pixel_rpg', plateKey: 'pixel_rpg_16bit', baseStyleId: 'pixel_rpg', icon: '🕹️', name: { ru: '16-Бит Пиксельная RPG', uk: '16-Біт Піксельна RPG', en: '16-Bit Pixel Art RPG' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_atlantis', plateKey: 'underwater_atlantis', baseStyleId: 'atlantis', icon: '🧜', name: { ru: 'Подводная Атлантида', uk: 'Підводна Атлантида', en: 'Underwater Atlantis' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_steampunk', plateKey: 'victorian_steampunk', baseStyleId: 'steampunk', icon: '⚙️', name: { ru: 'Викторианский Стимпанк', uk: 'Вікторіанський Стімпанк', en: 'Victorian Steampunk' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_origami', plateKey: 'origami_papercraft', baseStyleId: 'origami', icon: '🦢', name: { ru: 'Бумажный Мир Оригами', uk: 'Паперовий Світ Орігамі', en: 'Origami Papercraft World' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_prehistoric', plateKey: 'prehistoric_dino_world', baseStyleId: 'prehistoric', icon: '🦕', name: { ru: 'Мир Динозавров', uk: 'Світ Динозаврів', en: 'Prehistoric Dinosaur World' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_comics', plateKey: 'comics_superheroes', baseStyleId: 'comics', icon: '🦸', name: { ru: 'Комиксы · Супергерои', uk: 'Комікси · Супергерої', en: 'Superhero Comics' }, fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_wonka', plateKey: 'wonka_factory', baseStyleId: 'wonka', icon: '🍫', name: { ru: 'Фабрика Вилли Вонки', uk: 'Фабрика Віллі Вонки', en: 'Willy Wonka Factory' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_disco_80s', plateKey: 'disco_80s', baseStyleId: 'disco_80s', icon: '🪩', name: { ru: '80-е Диско', uk: '80-ті Диско', en: '80s Disco' }, fontFamily: "'Russo One', 'Rubik', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_cyberpunk', plateKey: 'cyberpunk_neon', baseStyleId: 'cyberpunk', icon: '🌆', name: { ru: 'Киберпанк 2099', uk: 'Кіберпанк 2099', en: 'Cyberpunk 2099' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'cinema' },
  { id: 'rnd_amalfi_yacht', plateKey: 'amalfi_yacht', baseStyleId: 'amalfi_marina', icon: '⛵', name: { ru: 'Бухта Амальфи · Яхта', uk: 'Бухта Амальфі · Яхта', en: 'Amalfi Marina Yacht' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_chaplin_30s', plateKey: 'chaplin_30s', baseStyleId: 'chaplin_30s', icon: '🎩', name: { ru: '30-е · Чарли Чаплин', uk: '30-ті · Чарлі Чаплін', en: '1930s Charlie Chaplin B&W' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'monochrome', lockMood: true },
  { id: 'rnd_pixar_village', plateKey: 'pixar_village', baseStyleId: 'pixar', icon: '🦊', name: { ru: 'Pixar · Деревня', uk: 'Pixar · Село', en: 'Pixar Village' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_feudal_japan', plateKey: 'feudal_japan', baseStyleId: 'feudal_japan', icon: '⛩️', name: { ru: 'Феодальная Япония', uk: 'Феодальна Японія', en: 'Feudal Japan' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_aztec', plateKey: 'aztec_temple', baseStyleId: 'aztec', icon: '🗿', name: { ru: 'Империя Ацтеков', uk: 'Імперія Ацтеків', en: 'Aztec Empire' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'golden' },
  { id: 'rnd_oil_venice', plateKey: 'real_oil_maritime', baseStyleId: 'real_oil', icon: '🎨', name: { ru: 'Венеция · Масло', uk: 'Венеція · Олія', en: 'Venetian Canal Oil' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.01em', moodId: 'velvet' },
  { id: 'rnd_pixar_harbor', plateKey: 'pixar_harbor', baseStyleId: 'pixar', icon: '🐱', name: { ru: 'Pixar · Гавань', uk: 'Pixar · Гавань', en: 'Pixar Harbor' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
];

export const THEME_EXCLUSIVE_ENTRIES: Record<UiStyle, DeckWorldEntry[]> = {
  gothic: [
    { id: 'excl_gothic_bloodmoon', plateKey: 'gothic_vampires_bloodmoon', baseStyleId: 'excl_gothic', exclusiveFor: 'gothic', icon: '🩸', name: { ru: 'Кровавая Луна и Вампиры', uk: 'Кривавий Місяць і Вампіри', en: 'Blood Moon Vampires' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.03em', moodId: 'twilight' },
    { id: 'excl_gothic_castle', plateKey: 'gothic_castle', baseStyleId: 'excl_gothic', exclusiveFor: 'gothic', icon: '🏰', name: { ru: 'Ночной Готический Замок', uk: 'Нічний Готичний Замок', en: 'Moonlit Gothic Castle' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.03em', moodId: 'velvet' },
  ],
  glass: [
    { id: 'excl_glass_aurora', plateKey: 'glass_crystal_aurora', baseStyleId: 'excl_glass', exclusiveFor: 'glass', icon: '💎', name: { ru: 'Кристальное Сияние', uk: 'Кришталеве Сяйво', en: 'Crystal Aurora Sanctuary' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
    { id: 'excl_glass_santorini', plateKey: 'real_coast_santorini', baseStyleId: 'excl_glass', exclusiveFor: 'glass', icon: '🏝️', name: { ru: 'Лазурный Санторини', uk: 'Лазурний Санторіні', en: 'Azure Santorini Glass' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'cinema' },
  ],
  organic: [
    { id: 'excl_organic_apiary', plateKey: 'organic_forest_apiary', baseStyleId: 'excl_organic', exclusiveFor: 'organic', icon: '🌿', name: { ru: 'Живой Лес и Пасека', uk: 'Живий Ліс і Пасіка', en: 'Living Forest Apiary' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
    { id: 'excl_organic_alpine', plateKey: 'real_nature_alpine', baseStyleId: 'excl_organic', exclusiveFor: 'organic', icon: '🏔️', name: { ru: 'Альпийская Долина', uk: 'Альпійська Долина', en: 'Alpine Valley' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  ],
  neomorph: [
    { id: 'excl_neomorph_clay', plateKey: 'neomorph_clay_diorama', baseStyleId: 'excl_neomorph', exclusiveFor: 'neomorph', icon: '🧸', name: { ru: 'Глиняный Мини-Мир', uk: 'Глиняний Міні-Світ', en: 'Soft Clay 3D Diorama' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
    { id: 'excl_neomorph_cabin', plateKey: 'pixar_mountain', baseStyleId: 'excl_neomorph', exclusiveFor: 'neomorph', icon: '🐻', name: { ru: 'Лесной Привал 3D', uk: 'Лісовий Привал 3D', en: 'Woodland Cabin 3D' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  ],
  minimal: [
    { id: 'excl_minimal_prague', plateKey: 'real_city_prague', baseStyleId: 'excl_minimal', exclusiveFor: 'minimal', icon: '🎞️', name: { ru: 'Прага · Монохром', uk: 'Прага · Монохром', en: 'Prague Minimal Noir' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'monochrome', lockMood: true },
    { id: 'excl_minimal_kyoto', plateKey: 'real_city_kyoto', baseStyleId: 'excl_minimal', exclusiveFor: 'minimal', icon: '🏮', name: { ru: 'Киото · Минимализм', uk: 'Кіото · Мінімалізм', en: 'Kyoto Zen Minimal' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'editorial' },
  ],
  base: [
    { id: 'excl_base_paris', plateKey: 'real_city_bistro', baseStyleId: 'excl_base', exclusiveFor: 'base', icon: '🥐', name: { ru: 'Парижское Бистро', uk: 'Паризьке Бістро', en: 'Paris Bistro 35mm' }, fontFamily: "'Yeseva One', Georgia, serif", canvasFontFamily: '"Yeseva One", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
    { id: 'excl_base_riviera', plateKey: 'real_coast_riviera', baseStyleId: 'excl_base', exclusiveFor: 'base', icon: '🌴', name: { ru: 'Лазурный Берег', uk: 'Лазуровий Берег', en: 'French Riviera 35mm' }, fontFamily: "'Yeseva One', Georgia, serif", canvasFontFamily: '"Yeseva One", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  ],
};

/**
 * Returns the hidden rotation deck for a given UI style:
 * - Includes ONLY that UI style's exclusive worlds (NEVER exclusive worlds from other themes!)
 * - Mixes them cleanly with all 17 shared radically distinct living-creature worlds.
 */
export function getDeckForUiStyle(uiStyle: UiStyle): DeckWorldEntry[] {
  const exclusives = THEME_EXCLUSIVE_ENTRIES[uiStyle] || THEME_EXCLUSIVE_ENTRIES.base;
  const [excl1, excl2] = exclusives;
  const [starwars, pixel, atlantis, steampunk, origami, prehistoric, ...restShared] = SHARED_WORLD_ENTRIES;

  if (uiStyle === 'base') {
    // In default Base theme, open with upgraded Star Wars & the 5 brand-new radically distinct worlds,
    // interleaved cleanly with Base-exclusive Europe 35mm & all remaining worlds.
    return [starwars, pixel, atlantis, steampunk, origami, prehistoric, excl1, ...restShared.slice(0, 2), excl2, ...restShared.slice(2)];
  }

  // In themed UI styles (Gothic, Glass, Organic, Neomorph, Minimal), open IMMEDIATELY with the signature
  // theme-exclusive artwork, then rotate through upgraded Star Wars, the 5 brand-new worlds, the 2nd exclusive, and remaining worlds.
  return [excl1, starwars, pixel, atlantis, steampunk, origami, prehistoric, excl2, ...restShared];
}

export const RANDOM_WORLD_DECK: DeckWorldEntry[] = getDeckForUiStyle('base');

export function getStyleDefinitionById(id: BaseThematicStyleId): ArtStyleDefinition {
  return ART_STYLE_DEFINITIONS.find((s) => s.id === id) || ART_STYLE_DEFINITIONS[0];
}

export function isValidArtStyleId(value: string): value is ArtStyleId {
  if (value === 'random') return true;
  return ART_STYLE_DEFINITIONS.some((s) => s.id === value);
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

function resolveAnchorCoord(
  coord: [number, number],
  flipX: boolean
): [number, number] {
  let x = flipX ? Math.round((100 - coord[0]) * 10) / 10 : coord[0];
  let y = coord[1];
  x = Math.max(19, Math.min(81, x));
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
  uiStyle: UiStyle = 'base'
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
    const deck = getDeckForUiStyle(uiStyle);
    const deckLen = deck.length;
    const entry = deck[safeSeed % deckLen];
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

  const plateAnchors = PLATE_ANCHORS[plateKey];
  const framing: ArtFramingCrop = {
    id: flipX ? 'mirrored_exact' : 'original_exact',
    objectPosition: '50% 50%',
    posX: 0.5,
    posY: 0.5,
    scale: plateAnchors.plateScale ?? 1.0,
    flipX,
  };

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
      emoji: '💎',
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

  // ---- Income Categories ----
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

  // ---- Expense Categories ----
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
