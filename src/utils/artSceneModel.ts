import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import { formatMoney, txAmountUAH } from './currency';

export type ArtPlateKey =
  // 33 Shared Radically Distinct Worlds (every single one has visible living creatures!)
  | 'vintage_circus_carnival'
  | 'moroccan_spice_bazaar'
  | 'swiss_cuckoo_clockwork'
  | 'dia_de_muertos_fiesta'
  | 'greek_olympus_myth'
  | 'venetian_masquerade_ball'
  | 'lego_brick_city'
  | 'ancient_egypt_nile'
  | 'russian_palekh_fairytale'
  | 'floating_sky_bathhouse'
  | 'art_nouveau_botanical'
  | 'miniature_bug_kingdom'
  | 'arctic_polar_harbor'
  | 'wild_west_frontier'
  | 'retro_mars_1960s'
  | 'stained_glass_kingdom'
  | 'knitted_wool_village'
  | 'caribbean_pirate_cove'
  | 'starwars_citadel'
  | 'pixel_rpg_16bit'
  | 'underwater_atlantis'
  | 'victorian_steampunk'
  | 'origami_papercraft'
  | 'prehistoric_dino_world'
  | 'comics_superheroes'
  | 'wonka_factory'
  | 'disco_80s'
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
  vintage_circus_carnival: '/assets/art/vintage_circus_carnival.jpg',
  moroccan_spice_bazaar: '/assets/art/moroccan_spice_bazaar.jpg',
  swiss_cuckoo_clockwork: '/assets/art/swiss_cuckoo_clockwork.jpg',
  dia_de_muertos_fiesta: '/assets/art/dia_de_muertos_fiesta.jpg',
  greek_olympus_myth: '/assets/art/greek_olympus_myth.jpg',
  venetian_masquerade_ball: '/assets/art/venetian_masquerade_ball.jpg',
  lego_brick_city: '/assets/art/lego_brick_city.jpg',
  ancient_egypt_nile: '/assets/art/ancient_egypt_nile.jpg',
  russian_palekh_fairytale: '/assets/art/russian_palekh_fairytale.jpg',
  floating_sky_bathhouse: '/assets/art/floating_sky_bathhouse.jpg',
  art_nouveau_botanical: '/assets/art/art_nouveau_botanical.jpg',
  miniature_bug_kingdom: '/assets/art/miniature_bug_kingdom.jpg',
  arctic_polar_harbor: '/assets/art/arctic_polar_harbor.jpg',
  wild_west_frontier: '/assets/art/wild_west_frontier.jpg',
  retro_mars_1960s: '/assets/art/retro_mars_1960s.jpg',
  stained_glass_kingdom: '/assets/art/stained_glass_kingdom.jpg',
  knitted_wool_village: '/assets/art/knitted_wool_village.jpg',
  caribbean_pirate_cove: '/assets/art/caribbean_pirate_cove.jpg',
  starwars_citadel: '/assets/art/starwars_citadel.jpg',
  pixel_rpg_16bit: '/assets/art/pixel_rpg_16bit.jpg',
  underwater_atlantis: '/assets/art/underwater_atlantis.jpg',
  victorian_steampunk: '/assets/art/victorian_steampunk.jpg',
  origami_papercraft: '/assets/art/origami_papercraft.jpg',
  prehistoric_dino_world: '/assets/art/prehistoric_dino_world.jpg',
  comics_superheroes: '/assets/art/comics_superheroes.jpg',
  wonka_factory: '/assets/art/wonka_factory.jpg',
  disco_80s: '/assets/art/disco_80s.jpg',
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
  | 'vintage_circus'
  | 'moroccan_bazaar'
  | 'swiss_clockwork'
  | 'dia_de_muertos'
  | 'greek_olympus'
  | 'venetian_masquerade'
  | 'lego_bricks'
  | 'ancient_egypt'
  | 'russian_palekh'
  | 'sky_bathhouse'
  | 'art_nouveau'
  | 'bug_kingdom'
  | 'arctic_polar'
  | 'wild_west'
  | 'retro_mars'
  | 'stained_glass'
  | 'knitted_wool'
  | 'pirate_cove'
  | 'starwars'
  | 'pixel_rpg'
  | 'atlantis'
  | 'steampunk'
  | 'origami'
  | 'prehistoric'
  | 'comics'
  | 'wonka'
  | 'disco_80s'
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
 * Visually verified, character-safe, object-bound anchor coordinates for ALL 41 living-creature plates.
 * Every plate has >= 1 visible living creature (never overlapped on faces!) and distinct scene objects.
 */
export const PLATE_ANCHORS: Record<ArtPlateKey, PlateAnchors> = {
  // ---- Shared Radically Distinct Worlds (29) ----
  lego_brick_city: {
    dateCorner: 'top-left',
    creatures: ['smiling yellow brick banker in top hat', 'brick barista', 'waving citizen minifigure', 'red-vest minifigure', 'blocky Dalmatian dog', 'red-and-green brick parrot'],
    balance: [58, 8],
    income: [40, 18],
    expense: [80, 17],
    salary: [81, 52], // Open silver-and-gold toy-brick Bank Vault overflowing with gold brick ingots & coin studs
    incomeExtra: [53, 33],
    housing: [22, 36], // Red-and-white modular plastic-brick townhouse facade
    cafe: [28, 52], // Teal-and-yellow striped toy-brick Espresso kiosk
    groceries: [79, 80], // Rainbow-awning brick market stall with apples, carrots, croissants & banana
    transport: [26, 80], // Sleek blue-and-yellow toy-brick convertible car
    extraCenter: [52, 74],
    extraBottom: [50, 93],
  },
  ancient_egypt_nile: {
    dateCorner: 'top-left',
    creatures: ['soaring golden Horus falcon', 'smiling ancient Egyptian Queen', 'jackal-headed Anubis', 'sacred black Bastet cat', 'decorated desert camel', 'Nile merchant'],
    balance: [54, 14],
    income: [22, 16],
    expense: [80, 17],
    salary: [81, 47], // Open glowing Pharaoh Golden Treasury Chamber with gold ingots, turquoise scarabs & amphorae
    incomeExtra: [54, 34],
    housing: [32, 31], // Sandstone-and-lapis lotus-column Egyptian temple palace
    cafe: [19, 46], // Crimson-and-gold linen Nile oasis lounge veranda with brass coffee pots & hibiscus cups
    groceries: [76, 80], // Woven baskets of pomegranates, figs, dates, flatbreads & honey jars
    transport: [26, 80], // Ornate gilded Pharaoh chariot & white-sailed Nile felucca
    extraCenter: [54, 79],
    extraBottom: [47, 94],
  },
  russian_palekh_fairytale: {
    dateCorner: 'top-left',
    creatures: ['glowing Firebird (Жар-птица)', 'smiling maiden in red sarafan & kokoshnik', 'folk Bear in brocade waistcoat', 'clever red Fox', 'talking silver Wolf'],
    balance: [52, 9],
    income: [24, 21],
    expense: [78, 21],
    salary: [79, 55], // Open Boyar gold-filigree Treasure Chest overflowing with gold coins, pearls & ingots
    incomeExtra: [52, 36],
    housing: [23, 35], // Ornate carved golden-wood Russian Terem palace with onion domes
    cafe: [20, 54], // Painted folk tea porch with golden Samovar, steaming teacups & bubliki
    groceries: [78, 80], // Painted folk feast table with red apples, honey pot, braided pie & rowan berries
    transport: [25, 80], // Magical painted vermilion-and-gold Troika sleigh
    extraCenter: [50, 74],
    extraBottom: [49, 92],
  },
  floating_sky_bathhouse: {
    dateCorner: 'top-left',
    creatures: ['giant smiling Cloud Cat Spirit in lotus-leaf hat', 'three glowing white pebble-sprites', 'anime aviator girl in red scarf', 'straw-hat duck spirit', 'teahouse guests'],
    balance: [54, 9],
    income: [24, 21],
    expense: [78, 21],
    salary: [80, 54], // Open vermilion-and-gold Spirit Shrine Treasure Chest with gold koban coins, bars & star crystal
    incomeExtra: [54, 38],
    housing: [25, 34], // Multi-story red-tiled wooden Sky-Bathhouse on floating emerald cloud island
    cafe: [20, 51], // Wooden sky-balcony veranda roof & glowing paper lanterns cleanly above seated guests
    groceries: [79, 80], // Wooden sky-market cart with steaming buns, peaches, strawberries & bento boxes
    transport: [25, 80], // Bright-red vintage sky-biplane on wooden cloud-dock
    extraCenter: [51, 74],
    extraBottom: [50, 92],
  },
  art_nouveau_botanical: {
    dateCorner: 'top-left',
    creatures: ['smiling Art Nouveau Muse', 'iridescent fanning Peacock', 'sleek white Russian Borzoi hound', 'golden swallows'],
    balance: [50, 9],
    income: [24, 21],
    expense: [78, 21],
    salary: [80, 48], // Lavish Gustav-Klimt gilded Gold-Leaf Mosaic Treasury Archway
    incomeExtra: [49, 36],
    housing: [24, 34], // Sinuous Belle Époque cream limestone & wrought-iron conservatory villa
    cafe: [20, 53], // Curved peacock-green wrought-iron espresso gazebo with stained-glass lamps
    groceries: [78, 80], // Ornate gilded wrought-iron table with figs, pears, grapes & croissants
    transport: [26, 80], // Emerald-and-brass 1900s Belle Époque touring motorcar
    extraCenter: [50, 76],
    extraBottom: [50, 92],
  },
  miniature_bug_kingdom: {
    dateCorner: 'top-left',
    creatures: ['shimmering turquoise Dragonfly', 'fuzzy golden Bumblebee with pollen baskets', 'emerald Beetle in acorn cap', 'red-spotted Ladybug with leaf satchel', 'crowned green Tree Frog'],
    balance: [52, 9],
    income: [24, 21],
    expense: [78, 21],
    salary: [80, 51], // Open Golden-Honeycomb & Amber-Crystal Tree-Root Treasury Vault
    incomeExtra: [49, 38],
    housing: [24, 34], // Giant red-spotted Toadstool Mushroom Cottage with acorn windows
    cafe: [20, 52], // Carved walnut-shell Dewdrop Nectar Cafe with buttercup teacups
    groceries: [78, 80], // Mossy acorn-cap table with giant raspberries, blackberries, sunflower seeds & honey
    transport: [23, 80], // Green-leaf Sailboat with white petal sail & hazelnut carriage
    extraCenter: [50, 75],
    extraBottom: [49, 92],
  },
  arctic_polar_harbor: {
    dateCorner: 'top-left',
    creatures: ['smiling white polar bear in striped scarf', 'three emperor penguins', 'two fluffy husky sled dogs'],
    balance: [54, 7],
    income: [46, 20],
    expense: [81, 18],
    salary: [81, 41], // Open brass-bound Polar Expedition Treasure Chest with gold bars & ice sapphires
    incomeExtra: [52, 30],
    housing: [22, 35], // Bright vermilion-red wooden Scandinavian polar expedition lodges
    cafe: [21, 50], // Glowing snow-block igloo hot-chocolate & cinnamon-bun cafe
    groceries: [78, 80], // Snowy harbor stall with fresh salmon, arctic berries, sourdough & cheese
    transport: [25, 79], // Bright-orange steel Arctic Icebreaker Research Ship
    extraCenter: [50, 73],
    extraBottom: [50, 93],
  },
  wild_west_frontier: {
    dateCorner: 'top-left',
    creatures: ['smiling cowboy sheriff', 'cheerful cowgirl', 'chestnut mustang horse', 'mischievous raccoon', 'roadrunner bird', 'saloon patrons'],
    balance: [53, 8],
    income: [22, 14],
    expense: [79, 22],
    salary: [81, 56], // Open iron Gold-Rush Frontier Bank Vault overflowing with stacked gold bars & gold sacks
    incomeExtra: [54, 33],
    housing: [35, 35], // Two-story weathered timber Western frontier hotel & sheriff building
    cafe: [19, 49], // Wooden Wild West saloon veranda & lanterns cleanly above seated patrons
    groceries: [78, 80], // Frontier wooden general-store counter with apples, loaves, honey jars & bean sacks
    transport: [24, 83], // Gleaming black-and-crimson 1880s American Steam Locomotive
    extraCenter: [49, 73],
    extraBottom: [49, 93],
  },
  retro_mars_1960s: {
    dateCorner: 'top-left',
    creatures: ['1960s bubble-helmet astronaut', 'two friendly green Martians with antennae', 'chrome retro robot dog'],
    balance: [50, 7],
    income: [22, 16],
    expense: [79, 20],
    salary: [81, 51], // Golden Atomic Gold-Mint Dome Vault with open circular airlock & floating atomic coins
    incomeExtra: [54, 38],
    housing: [35, 29], // Mid-century curved boomerang-roofed glass Martian villa
    cafe: [20, 51], // Pastel-turquoise 1960s atomic space-diner counter with milkshakes
    groceries: [79, 80], // Glass hydroponic Martian produce stand with star-fruits, space-berries & oranges
    transport: [25, 83], // Turquoise-and-chrome 1960s flying-saucer bubble hover-car
    extraCenter: [49, 84],
    extraBottom: [49, 93],
  },
  stained_glass_kingdom: {
    dateCorner: 'top-left',
    creatures: ['pearlescent stained-glass unicorn', 'ruby-winged fairy princess', 'emerald griffin', 'golden-lute troubadour'],
    balance: [49, 10],
    income: [22, 19],
    expense: [79, 23],
    salary: [81, 54], // Open golden-amber stained-glass Royal Treasury Chest with crowns & gold bars
    incomeExtra: [54, 38],
    housing: [31, 35], // Jewel-toned stained-glass cathedral fairytale castle
    cafe: [20, 62], // Warm amber-and-ruby stained-glass tavern archway with golden goblets
    groceries: [79, 80], // Vibrant stained-glass orchard fruit & bread stall
    transport: [25, 84], // Ornate sapphire-and-gold stained-glass royal coach carriage
    extraCenter: [52, 87],
    extraBottom: [50, 94],
  },
  knitted_wool_village: {
    dateCorner: 'top-left',
    creatures: ['fluffy crocheted woolly sheep', 'ginger knitted tabby kitten', 'needle-felted hedgehog in red scarf', 'two button-eyed yarn villagers'],
    balance: [50, 8],
    income: [22, 15],
    expense: [79, 19],
    salary: [81, 57], // Open chunky golden-yarn Treasure Basket Vault with gleaming gold button coins & gold thread bars
    incomeExtra: [52, 32],
    housing: [27, 30], // Chunky cable-knit cream-and-terracotta wool cottage
    cafe: [19, 50], // Crocheted mint-green yarn coffee kiosk with knitted mug & wool steam
    groceries: [78, 80], // Woven yarn market basket with crocheted strawberries, oranges & golden croissants
    transport: [26, 73], // Chunky knitted red-and-cream double-decker bus on turquoise yarn bridge
    extraCenter: [49, 80],
    extraBottom: [49, 93],
  },
  caribbean_pirate_cove: {
    dateCorner: 'top-left',
    creatures: ['smiling pirate captain', 'scarlet macaw parrot', 'banana-holding capuchin monkey', 'scruffy ship terrier dog', 'soaring seagulls'],
    balance: [52, 7],
    income: [54, 22],
    expense: [80, 19],
    salary: [81, 53], // Massive lantern-lit Pirate Treasure Cave overflowing with gold doubloons, bars & emeralds
    incomeExtra: [51, 35],
    housing: [28, 35], // Cliffside weathered wooden pirate lookout fortress
    cafe: [19, 51], // Palm-thatch beachside pirate tavern pier with steaming mugs
    groceries: [79, 80], // Dockside tropical cart with golden pineapples, green coconuts, mangoes & loaves
    transport: [25, 78], // Grand classic wooden Pirate Galleon sailing ship in emerald cove
    extraCenter: [49, 84],
    extraBottom: [49, 93],
  },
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
  vintage_circus_carnival: {
    dateCorner: 'top-left',
    creatures: ['smiling circus ringmaster', 'juggling clown', 'friendly lion cub', 'performing white poodle', 'carnival guests'],
    balance: [50, 12],
    income: [23, 25],
    expense: [77, 25],
    salary: [72, 82], // Ornate open crimson-and-gold circus treasury chest with gold coins & tickets
    incomeExtra: [50, 42],
    housing: [25, 41], // Red-and-cream striped circus Big-Top pavilion tent
    cafe: [79, 41], // Vintage popcorn, cotton-candy & hot cocoa kiosk
    groceries: [21, 83], // Caramel apples, pretzels & berries carnival wagon
    transport: [85, 62], // Ornate gilded circus parade carriage
    extraCenter: [47, 66],
    extraBottom: [48, 92],
  },
  moroccan_spice_bazaar: {
    dateCorner: 'top-left',
    creatures: ['smiling Moroccan tea merchant', 'two green bazaar parrots', 'napping ginger cat', 'teahouse guests'],
    balance: [50, 12],
    income: [23, 25],
    expense: [77, 25],
    salary: [64, 67], // Open carved cedarwood Moorish treasury chest with gold dinars & emeralds
    incomeExtra: [48, 43],
    housing: [24, 42], // Terraced Moroccan horseshoe-arch riad palace
    cafe: [80, 52], // Zellige-tiled Moroccan mint-tea terrace
    groceries: [20, 82], // Pyramids of saffron, pomegranates, figs, dates & flatbreads
    transport: [78, 84], // Vintage turquoise Vespa scooter with leather saddlebags
    extraCenter: [48, 69],
    extraBottom: [48, 92],
  },
  swiss_cuckoo_clockwork: {
    dateCorner: 'top-left',
    creatures: ['watchmaker gnome', 'two carved wooden mechanical owls', 'two red alpine squirrels'],
    balance: [50, 11],
    income: [23, 24],
    expense: [77, 24],
    salary: [73, 66], // Open brass-and-oak clockwork pendulum vault with golden cuckoo coins & gears
    incomeExtra: [49, 43],
    housing: [25, 43], // Multi-story carved Black Forest wooden chalet
    cafe: [78, 43], // Carved wooden alpine coffee & strudel bakery window
    groceries: [20, 86], // Miniature carved wooden harvest cart with apples, Swiss cheese & bread
    transport: [81, 85], // Crimson-and-brass miniature alpine cable-car gondola
    extraCenter: [47, 72],
    extraBottom: [49, 93],
  },
  dia_de_muertos_fiesta: {
    dateCorner: 'top-left',
    creatures: ['two sugar-skull mariachi musicians', 'colorful alebrije spirit fox', 'marigold xolo dog', 'cantina celebrants'],
    balance: [50, 12],
    income: [23, 25],
    expense: [77, 25],
    salary: [72, 64], // Ornate candlelit silver-and-gold marigold treasure chest
    incomeExtra: [49, 44],
    housing: [23, 44], // Marigold-draped Mexican adobe colonial townhouses
    cafe: [80, 44], // Candlelit hot-chocolate & churros street cantina
    groceries: [20, 84], // Fiesta market stand with mangoes, avocados, pan dulce & chilies
    transport: [77, 84], // Vintage turquoise 1950s pickup truck decorated with marigolds
    extraCenter: [48, 68],
    extraBottom: [48, 92],
  },
  greek_olympus_myth: {
    dateCorner: 'top-left',
    creatures: ['winged white Pegasus', 'smiling Greek artisan', 'golden owl of Athena', 'Olympus terrace diners'],
    balance: [50, 12],
    income: [23, 25],
    expense: [77, 25],
    salary: [73, 61], // Radiant open marble-and-gold Treasury Vault of Athena with drachmas & laurels
    incomeExtra: [50, 42],
    housing: [23, 42], // Sunlit Doric marble temple villa with grapevines
    cafe: [80, 42], // Cloudside marble colonnade espresso & nectar pergola
    groceries: [20, 83], // Marble amphora market stall with olives, grapes, figs & pita
    transport: [78, 84], // Gilded bronze-and-ivory winged Greek chariot
    extraCenter: [48, 69],
    extraBottom: [48, 92],
  },
  venetian_masquerade_ball: {
    dateCorner: 'top-left',
    creatures: ['two Venetian masquerade revelers', 'masked tuxedo cat', 'white dove', 'piazza café guests'],
    balance: [50, 12],
    income: [23, 25],
    expense: [77, 25],
    salary: [69, 64], // Open crimson-velvet Venetian Doge Treasury Coffer with golden ducats & pearls
    incomeExtra: [49, 43],
    housing: [22, 46], // Pastel Venetian Gothic palazzos along the Grand Canal
    cafe: [82, 54], // Velvet-and-gold Venetian Caffè & Gelateria terrace
    groceries: [20, 83], // Wooden canal produce barge with Amalfi lemons, figs & pastries
    transport: [80, 84], // Glossy black-and-gold Venetian gondola with crimson velvet seats
    extraCenter: [48, 70],
    extraBottom: [48, 92],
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
  salary: '#ffe066',
  incomeExtra: '#ffd94a',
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
    incomeCategoryInk: '#ffe066',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#00f57a',
    incomeCategoryInk: '#ffd94a',
    expenseInk: '#ff2442',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff66',
    incomeCategoryInk: '#ffe473',
    expenseInk: '#ff3355',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
];

const PALETTES_NOCTURNE: ArtInkPalette[] = [
  {
    balanceInk: '#ffffff',
    incomeInk: '#1cff6b',
    incomeCategoryInk: '#ffe066',
    expenseInk: '#ff2e4c',
    periodInk: '#ffffff',
    slotInks: DEFAULT_SLOTS,
  },
  {
    balanceInk: '#ffffff',
    incomeInk: '#22ff77',
    incomeCategoryInk: '#ffd94a',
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
    id: 'lego_bricks',
    icon: '🧱',
    name: { ru: 'Город из Конструктора', uk: 'Місто з Конструктора', en: 'Toy-Brick Miniature City' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['lego_brick_city'],
    moodBias: ['luminous', 'editorial', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Ярко-голубое небо с кубическими облаками', 'Яскраво-блакитне небо з кубічними хмарами', 'Bright sky with white toy-brick clouds'],
      ['Белые облака из деталей слева', 'Білі хмари з деталей зліва', 'White plastic brick clouds'],
      ['Облако над зелёными кубик-деревьями', 'Хмара над зеленими кубік-деревами', 'Brick cloud above blocky trees'],
      ['Открытый сейф банка из кубиков с золотыми слитками и монетами', 'Відкритий сейф банку з кубиків із золотими злитками та монетами', 'Open toy-brick Bank Vault overflowing with gold ingots & coin studs'],
      ['Площадь с попугаем, банкиром и далматинцем', 'Площа з папугою, банкіром і далматинцем', 'Brick plaza with parrot, top-hat banker & Dalmatian'],
      ['Красно-белый двухэтажный дом из кубиков', 'Червоно-білий двоповерховий будинок із кубиків', 'Red-and-white modular toy-brick townhouse'],
      ['Бирюзово-жёлтый кофейный киоск с бариста', 'Бірюзово-жовтий кавовий кіоск із бариста', 'Teal-and-yellow striped brick coffee kiosk'],
      ['Радужный прилавок с яблоками, морковкой, круассаном и бананом', 'Веселковий прилавок із яблуками, морквою, круасаном і бананом', 'Rainbow-awning brick market stall with produce & pastries'],
      ['Сине-жёлтый кабриолет из конструктора', 'Синьо-жовтий кабріолет із конструктора', 'Blue-and-yellow toy-brick convertible car'],
      ['Серая пластина площади рядом с далматинцем', 'Сіра пластина площі поруч із далматинцем', 'Studded gray brick town square'],
      ['Улица из пластиковых пластин', 'Вулиця з пластикових пластин', 'Toy-brick city avenue']
    ),
  },
  {
    id: 'ancient_egypt',
    icon: '🏺',
    name: { ru: 'Древний Египет · Храм Нила', uk: 'Стародавній Єгипет · Храм Нілу', en: 'Ancient Egypt Nile Temple' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['ancient_egypt_nile'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотое закатное небо под парящим соколом Гора', 'Золоте вечірнє небо під соколом Гора', 'Golden Nile sunset sky beneath soaring Horus falcon'],
      ['Пилоны песчаникового храма слева', 'Пілони пісковикового храму зліва', 'Sandstone temple pylons on left'],
      ['Великие пирамиды и Сфинкс на горизонте', 'Великі піраміди та Сфінкс на горизонті', 'Great Pyramids & Sphinx on desert ridge'],
      ['Открытая Золотая Сокровищница Фараона со слитками и скарабеями', 'Відкрита Золота Скарбниця Фараона зі злитками й скарабеями', 'Open Pharaoh Golden Treasury Chamber with gold ingots & turquoise scarabs'],
      ['Двор храма с царицей, Анубисом, кошкой Бастет и верблюдом', 'Двір храму з царицею, Анубісом, кішкою Бастет і верблюдом', 'Temple courtyard with Queen, Anubis, Bastet cat & camel'],
      ['Величественный храм с лотосовыми колоннами', 'Величний храм із лотосовими колонами', 'Sandstone-and-lapis lotus-column Egyptian temple'],
      ['Шатёр-оазис с медными кофейниками и напитками из гибискуса', 'Намет-оаза з мідними кавниками та напоями з гібіскусу', 'Crimson-and-gold Nile oasis lounge canopy'],
      ['Корзины с гранатами, инжиром, финиками, лепёшками и мёдом', 'Кошики з гранатами, інжиром, фініками, коржами та медом', 'Woven baskets of pomegranates, figs, dates, flatbread & honey'],
      ['Позолоченная колесница фараона и лодка-фелука на Ниле', 'Позолочена колісниця фараона та човен-фелука на Нілі', 'Gilded Pharaoh chariot & white-sailed Nile felucca'],
      ['Солнечные плиты набережной Нила', 'Сонячні плити набережної Нілу', 'Sunlit limestone Nile promenade'],
      ['Песчаниковая пристань у реки', 'Пісковикова пристань біля річки', 'Sandstone riverfront flagstones']
    ),
  },
  {
    id: 'russian_palekh',
    icon: '🔥',
    name: { ru: 'Русская Сказка · Палех', uk: 'Казковий Палех · Жар-птиця', en: 'Russian Palekh Lacquer Fairytale' },
    fontFamily: "'Philosopher', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['russian_palekh_fairytale'],
    moodBias: ['velvet', 'golden', 'twilight'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Звёздное лаковое небо рядом с Жар-птицей', 'Зоряне лакове небо поруч із Жар-птицею', 'Starry black-lacquer sky beside glowing Firebird'],
      ['Золотые купола и звёздная роспись', 'Золоті куполи та зоряний розпис', 'Golden onion domes & starry filigree'],
      ['Огненный хвост Жар-птицы справа', 'Вогняний хвіст Жар-птиці справа', 'Radiant tail feathers of the Firebird'],
      ['Открытый боярский сундук со слитками, золотыми монетами и жемчугом', 'Відкрита боярська скриня зі злитками, золотими монетами та перлами', 'Open Boyar gold-filigree Treasure Chest with coins, pearls & ingots'],
      ['Сказочная поляна с красавицей, медведем, лисой и волком', 'Казкова галявина з красунею, ведмедем, лисицею та вовком', 'Fairytale glade with maiden, folk Bear, Fox & Wolf'],
      ['Резной расписной деревянный терем с золотыми куполами', 'Різьблений розписний дерев’яний терем із золотими куполами', 'Carved wooden Russian Terem palace with onion domes'],
      ['Расписное крылечко с золотым самоваром и баранками', 'Розписний ґаночок із золотим самоваром і бубликами', 'Painted folk tea porch with golden Samovar & bubliki'],
      ['Праздничный стол с яблоками, мёдом, пирогом и рябиной', 'Святковий стіл із яблуками, медом, пирогом і горобиною', 'Folk feast table with red apples, honey, braided pie & rowan berries'],
      ['Расписные ало-золотые сказочные сани', 'Розписні багряно-золоті казкові сани', 'Vermilion-and-gold painted fairytale Troika sleigh'],
      ['Цветочная поляна между лисой и волком', 'Квіткова галявина між лисицею та вовком', 'Wildflower meadow between Fox & Wolf'],
      ['Узорчатый звёздный санный след', 'Візерунчастий зоряний санний слід', 'Starlit golden sleigh ribbon']
    ),
  },
  {
    id: 'sky_bathhouse',
    icon: '☁️',
    name: { ru: 'Небесная Купальня · Аниме', uk: 'Небесна Купальня · Аніме', en: 'Floating Sky-Bathhouse Anime' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['floating_sky_bathhouse'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Лазурное аниме-небо над парящим островом', 'Лазурове аніме-небо над летючим островом', 'Cerulean anime sky above floating cloud island'],
      ['Птицы и облачный горизонт', 'Птахи та хмарний горизонт', 'Soaring sky birds & cumulus horizon'],
      ['Пышные акварельные облака справа', 'Пишні акварельні хмари справа', 'Billowing watercolor cumulus clouds'],
      ['Открытый ало-золотой сундук духов с кобанами, слитками и звёздным кристаллом', 'Відкрита багряно-золота скриня духів із кобанами, злитками та зоряним кристалом', 'Open Spirit Shrine Chest with gold koban coins, bars & star crystal'],
      ['Облачная долина с Котом-духом, лесными духами, лётчицей и уткой', 'Хмарна долина з Котом-духом, лісовими духами, льотчицею та качкою', 'Cloud meadow with Cloud Cat Spirit, pebble-sprites, aviator girl & duck'],
      ['Многоярусная деревянная Небесная Купальня на парящей скале', 'Багатоярусна дерев’яна Небесна Купальня на летючій скелі', 'Multi-story red-tiled Sky-Bathhouse on floating island'],
      ['Деревянная веранда с бумажными фонариками, матчей и панкейками', 'Дерев’яна веранда з паперовими ліхтариками, матчею та панкейками', 'Lantern-lit wooden sky-balcony matcha & pancake veranda'],
      ['Тележка с паровыми булочками, персиками, клубникой и бенто', 'Візок із паровими булочками, персиками, полуницею та бенто', 'Sky-market cart with steamed buns, peaches, strawberries & bento'],
      ['Ярко-красный небесный биплан на деревянном причале', 'Яскраво-червоний небесний біплан на дерев’яному причалі', 'Bright-red vintage sky-biplane on wooden cloud-dock'],
      ['Каменная тропинка на облачном лугу', 'Кам’яна стежка на хмарному лузі', 'Mossy cobblestone garden path'],
      ['Воздушный причал в облаках', 'Повітряний причал у хмарах', 'Floating cloud-dock planks']
    ),
  },
  {
    id: 'art_nouveau',
    icon: '🦚',
    name: { ru: 'Модерн · Ар-Нуво и Золото', uk: 'Модерн · Ар-Нуво та Золото', en: 'Art Nouveau Gilded Botanical' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['art_nouveau_botanical'],
    moodBias: ['golden', 'editorial', 'velvet'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотая орнаментальная арка-нимб в стиле Мухи', 'Золота орнаментальна арка-німб у стилі Мухи', 'Gilded Art Nouveau ornamental sun-halo arch'],
      ['Кремовый небосвод внутри золотой арки', 'Кремове небо всередині золотої арки', 'Ivory botanical arch sky'],
      ['Золотые ласточки в орнаменте справа', 'Золоті ластівки в орнаменті справа', 'Golden swallows in Art Nouveau arch'],
      ['Золотая мозаичная арка-сокровищница в стиле Климта', 'Золота мозаїчна арка-скарбниця у стилі Клімта', 'Gustav-Klimt gilded Gold-Leaf Mosaic Treasury Archway'],
      ['Сад модерна с Музой, павлином и русской борзой', 'Сад модерну з Музою, павичем і російським хортами', 'Art Nouveau garden with Muse, fanning Peacock & white Borzoi'],
      ['Оранжерея и вилла Прекрасной эпохи с лилиями', 'Оранжерея та вілла Прекрасної епохи з ліліями', 'Belle Époque glass-and-limestone conservatory villa'],
      ['Кованая бирюзовая беседка-кофейня с витражными лампами', 'Кована бірюзова альтанка-кав’ярня з вітражними лампами', 'Curved peacock-green wrought-iron espresso gazebo'],
      ['Кованый столик с инжиром, грушами, виноградом и круассанами', 'Кований столик з інжиром, грушами, виноградом і круасанами', 'Gilded market table with figs, pears, grapes & croissants'],
      ['Изумрудно-латунный ретро-автомобиль 1900-х годов', 'Смарагдово-латунний ретро-автомобіль 1900-х років', 'Emerald-and-brass 1900s Belle Époque touring motorcar'],
      ['Мозаичный подиум у ног павлина и борзой', 'Мозаїчний подіум біля павича та хорта', 'Ornamental mosaic courtyard floor'],
      ['Золотая рамка плаката Ар-Нуво', 'Золота рамка плаката Ар-Нуво', 'Gilded Art Nouveau poster border']
    ),
  },
  {
    id: 'bug_kingdom',
    icon: '🐞',
    name: { ru: 'Макро-Мир Жучков и Грибов', uk: 'Макро-Світ Жучків і Грибів', en: 'Miniature Macro Bug Kingdom' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['miniature_bug_kingdom'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Солнечное макро-боке с пушинками одуванчика', 'Сонячне макро-боке з пушинками кульбаби', 'Sunlit golden bokeh forest canopy'],
      ['Летящие семена одуванчика в лучах света', 'Летючі насінини кульбаби у променях світла', 'Floating dandelion seeds in sunbeams'],
      ['Гигантские светящиеся шляпки лесных грибов', 'Гігантські сяючі шапки лісових грибів', 'Towering sunlit mushroom caps'],
      ['Сияющий дупло-сейф с золотыми сотами и янтарными кристаллами', 'Сяючий дупло-сейф із золотими стільниками та бурштиновими кристалами', 'Glowing Golden-Honeycomb & Amber-Crystal Tree-Root Vault'],
      ['Лесная тропка со стрекозой, шмелём, жуком, божьей коровкой и лягушонком', 'Лісова стежка зі бабкою, джмелем, жуком, сонечком і жабеням', 'Mossy path with dragonfly, bumblebee, beetle, ladybug & crowned frog'],
      ['Уютный домик-мухомор с окошками из желудей', 'Затишний будиночок-мухомор із віконцями з жолудів', 'Red-spotted Toadstool Mushroom Cottage with acorn windows'],
      ['Кофейня в скорлупе грецкого ореха с чашками-лютиками', 'Кав’ярня у шкаралупі волоського горіха з чашками-жовтцями', 'Carved walnut-shell Dewdrop Nectar Cafe with buttercup cups'],
      ['Грибной столик с гигантской малиной, ежевикой, семечками и мёдом', 'Грибний столик із гігантською малиною, ожиною, насінням і медом', 'Mossy acorn-cap table with raspberries, blackberries, seeds & honey'],
      ['Лодочка из зелёного листа с белым парусом-лепестком и ореховая карета', 'Човник із зеленого листка з білим вітрилом-пелюсткою та горіхова карета', 'Green-leaf sailboat with petal sail & hazelnut carriage'],
      ['Мшистая дорожка из мелких камушков', 'Мохова доріжка з дрібних камінців', 'Mossy pebble woodland path'],
      ['Прозрачный лесной ручей с каплями росы', 'Прозорий лісовий струмок із краплями роси', 'Crystal dewdrop forest stream']
    ),
  },
  {
    id: 'arctic_polar',
    icon: '🐧',
    name: { ru: 'Полярная Экспедиция', uk: 'Полярна Експедиція', en: 'Arctic Polar Expedition' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['arctic_polar_harbor'],
    moodBias: ['luminous', 'editorial', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Ясное морозное небо над ледниками', 'Ясне морозне небо над льодовиками', 'Crisp sunlit cobalt Arctic sky'],
      ['Снежные пики за бухтой', 'Снігові піки за бухтою', 'Sunlit glacier ridge'],
      ['Заснеженные горы справа', 'Засніжені гори справа', 'Glacier peaks on right'],
      ['Открытый латунный сундук экспедиции со слитками и сапфирами', 'Відкрита латунна скриня експедиції зі злитками й сапфірами', 'Open brass Polar Expedition Chest with gold bars & sapphires'],
      ['Льдина с белым медведем, пингвинами и хаски', 'Крижина з білим ведмедем, пінгвінами та хаскі', 'Ice floe with polar bear, penguins & huskies'],
      ['Ярко-красные скандинавские домики полярников', 'Яскраво-червоні скандинавські будиночки полярників', 'Vermilion-red Scandinavian polar lodges'],
      ['Снежное иглу-кафе с горячим какао и булочками', 'Снігове іглу-кафе з гарячим какао та булочками', 'Glowing snow-block igloo hot-chocolate cafe'],
      ['Пристань со свежим лососем, ягодами, хлебом и сыром', 'Пристань зі свіжим лососем, ягодами, хлібом і сиром', 'Snowy harbor stall with salmon, berries, bread & cheese'],
      ['Оранжевый полярный ледокол у причала', 'Помаранчевий полярний криголам біля причалу', 'Bright-orange steel Arctic Icebreaker Ship'],
      ['Заснеженный причал с собаками хаски', 'Засніжений причал із собаками хаскі', 'Snowy pier with playful huskies'],
      ['Ледяная бухта Арктики', 'Крижана бухта Арктики', 'Icy Arctic harbor']
    ),
  },
  {
    id: 'wild_west',
    icon: '🤠',
    name: { ru: 'Дикий Запад · Золотая Лихорадка', uk: 'Дикий Захід · Золота Лихоманка', en: 'Wild West Gold Rush' },
    fontFamily: "'Russo One', 'Rubik', sans-serif",
    canvasFontFamily: '"Russo One", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.03em',
    plates: ['wild_west_frontier'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Золотое небо каньона Дикого Запада', 'Золоте небо каньйону Дикого Заходу', 'Golden-hour Wild West canyon sky'],
      ['Красные скалы над городком', 'Червоні скелі над містечком', 'Red-rock canyon cliffs'],
      ['Закат над пустынными кактусами', 'Захід над пустельними кактусами', 'Sunset over desert mesas & saguaro'],
      ['Открытый стальной сейф банка с золотыми слитками и мешками золота', 'Відкритий сталевий сейф банку із золотими злитками та мішками золота', 'Open Gold-Rush Frontier Bank Vault with gold bars & sacks'],
      ['Главная улица с шерифом, ковбойкой, мустангом и енотом', 'Головна вулиця з шерифом, ковбойкою, мустангом і єнотом', 'Frontier street with sheriff, cowgirl, mustang & raccoon'],
      ['Двухэтажный деревянный отель и дом шерифа', 'Двоповерховий дерев’яний готель і будинок шерифа', 'Two-story timber frontier hotel & sheriff house'],
      ['Веранда салуна с фонарями и кофейниками', 'Веранда салуна з ліхтарями та кавниками', 'Wild West saloon veranda with lanterns'],
      ['Лавка фронтира с яблоками, хлебом, мёдом и бобами', 'Крамниця фронтиру з яблуками, хлібом, медом і бобами', 'Frontier general-store counter with apples, bread & honey'],
      ['Дымящий красно-чёрный паровоз 1880-х', 'Димлячий червоно-чорний паровоз 1880-х', 'Classic 1880s American Steam Locomotive'],
      ['Пыльная тропа с кукушкой-подорожником', 'Пилова стежка з дорожнім бігуном', 'Dusty frontier trail with roadrunner'],
      ['Железная дорога каньона', 'Залізниця каньйону', 'Frontier iron railway tracks']
    ),
  },
  {
    id: 'retro_mars',
    icon: '🛸',
    name: { ru: 'Ретро-Марс 1960-х', uk: 'Ретро-Марс 1960-х', en: '1960s Retro-Futuristic Mars' },
    fontFamily: "'JetBrains Mono', 'Rubik', monospace",
    canvasFontFamily: '"JetBrains Mono", monospace',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['retro_mars_1960s'],
    moodBias: ['luminous', 'editorial', 'golden'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Мятное ретро-небо с Сатурном и серебряной ракетой', 'М’ятне ретро-небо із Сатурном і срібною ракетою', 'Pastel 1960s space sky with Saturn & finned rocket'],
      ['Кольца Сатурна слева', 'Кільця Сатурна зліва', 'Ringed Saturn in pastel sky'],
      ['Взлетающая ракета 60-х справа', 'Ракета 60-х, що злітає справа', 'Zooming 1960s silver rocket'],
      ['Золотой Атомный Купол-Сейф со слитками и звёздными монетами', 'Золотий Атомний Купол-Сейф зі злитками й зоряними монетами', 'Atomic Gold-Mint Dome Vault with gold bars & star-coins'],
      ['Площадь с космонавтом, зелёными марсианами и робо-псом', 'Площа з космонавтом, зеленими марсіанами та робо-псом', 'Martian plaza with astronaut, green Martians & robot dog'],
      ['Стеклянная вилла-купол в стиле 60-х на красных скалах', 'Скляна вілла-купол у стилі 60-х на червоних скелях', 'Mid-century boomerang-roofed Martian glass dome villa'],
      ['Бирюзовый космический дайнер с молочными коктейлями', 'Бірюзовий космічний дайнер із молочними коктейлями', '1960s turquoise atomic space-diner with milkshakes'],
      ['Гидропонная витрина со звёздными фруктами и космическими ягодами', 'Гідропонна вітрина із зоряними фруктами та космічними ягодами', 'Hydroponic Martian stand with cosmic star-fruits & berries'],
      ['Бирюзовая летающая тарелка-кабриолет на площадке', 'Бірюзова летюча тарілка-кабріолет на майданчику', '1960s turquoise bubble flying-saucer hover-car'],
      ['Терракотовая площадь колонии', 'Теракотова площа колонії', 'Coral-red Martian colony plaza'],
      ['Посадочная площадка Марса', 'Посадковий майданчик Марса', 'Martian landing pad']
    ),
  },
  {
    id: 'stained_glass',
    icon: '🦄',
    name: { ru: 'Витражное Королевство', uk: 'Вітражне Королівство', en: 'Cathedral Stained-Glass Kingdom' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['stained_glass_kingdom'],
    moodBias: ['luminous', 'velvet', 'cinema'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Сапфирово-золотые лучи витражного солнца', 'Сапфірово-золоті промені вітражного сонця', 'Sapphire-and-gold stained-glass sunbeams'],
      ['Мозаичные облака слева', 'Мозаїчні хмари зліва', 'Stained-glass clouds on left'],
      ['Золотые витражные лучи справа', 'Золоті вітражні промені справа', 'Glowing stained-glass clouds on right'],
      ['Сияющий витражный сундук казны с коронами, рубинами и слитками', 'Сяюча вітражна скриня скарбниці з коронами, рубінами й злитками', 'Luminous stained-glass Royal Treasury Chest with crowns & gold bars'],
      ['Дворик с единорогом, феей, грифоном и трубадуром', 'Дворик з єдинорогом, феєю, грифоном і трубадуром', 'Mosaic courtyard with unicorn, fairy princess, griffin & minstrel'],
      ['Сказочный витражный замок-собор с розой-окном', 'Казковий вітражний замок-собор із розетою', 'Jewel-toned stained-glass cathedral castle'],
      ['Янтарная арка таверны с золотыми кубками', 'Бурштинова арка таверни із золотими кубками', 'Amber stained-glass tavern archway with golden goblets'],
      ['Витражная лавка с рубиновыми яблоками, виноградом и хлебом', 'Вітражна крамниця з рубіновими яблуками, виноградом і хлібом', 'Stained-glass orchard stall with ruby apples & grapes'],
      ['Сапфирово-золотая королевская карета', 'Сапфірово-золота королівська карета', 'Sapphire-and-gold stained-glass royal coach'],
      ['Мозаичная мостовая со сказочным грифоном', 'Мозаїчна бруківка з казковим грифоном', 'Mosaic courtyard cobblestones'],
      ['Радужная витражная рама', 'Райдужна вітражна рама', 'Jewel-toned stained-glass border']
    ),
  },
  {
    id: 'knitted_wool',
    icon: '🧶',
    name: { ru: 'Вязаный Шерстяной Мир', uk: 'В’язаний Вовняний Світ', en: 'Knitted Wool Amigurumi World' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['knitted_wool_village'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Валяное голубое небо с пушистыми облаками и солнцем из пряжи', 'Валяне блакитне небо з пухнастими хмарами й сонцем із пряжі', 'Felted blue wool sky with yarn sun & wool clouds'],
      ['Тёплая вязаная крыша слева', 'Теплий в’язаний дах зліва', 'Terracotta knitted roof & cloud'],
      ['Вязаное жёлтое солнце справа', 'В’язане жовте сонце справа', 'Stitched yellow yarn sun'],
      ['Вязаная золотая корзина-сундук с золотыми пуговицами и катушками', 'В’язаний золотий кошик-скриня із золотими ґудзиками й котушками', 'Chunky golden-yarn Treasure Basket with metallic gold button coins'],
      ['Поляна с овечкой, рыжим котёнком, ёжиком в шарфе и жителями', 'Галявина з овечкою, рудим кошеням, їжачком у шарфі й мешканцями', 'Woolly sheep, ginger kitten, felted hedgehog & yarn villagers'],
      ['Уютный домик крупной вязки с дверцей-пуговицей', 'Затишний будиночок крупної в’язки з дверцятами-ґудзиком', 'Chunky cable-knit cream-and-terracotta wool cottage'],
      ['Мятный вязаный кофейный киоск с пушистым паром', 'М’ятний в’язаний кавовий кіоск із пухнастою парою', 'Crocheted mint-green yarn coffee kiosk'],
      ['Плетёная корзинка с вязаной клубникой, апельсинами и круассанами', 'Плетений кошик із в’язаною полуницею, апельсинами й круасанами', 'Woven yarn basket with crocheted strawberries, oranges & croissants'],
      ['Красный вязаный двухэтажный автобус на мостике из пряжи', 'Червоний в’язаний двоповерховий автобус на містку з пряжі', 'Knitted scarlet-and-cream double-decker bus on yarn bridge'],
      ['Каменная дорожка из пёстрой пряжи', 'Кам’яна доріжка зі строкатої пряжі', 'Braided yarn cobblestone path'],
      ['Бирюзовая речка из мягкой шерсти', 'Бірюзова річка з м’якої вовни', 'Braided turquoise yarn river']
    ),
  },
  {
    id: 'pirate_cove',
    icon: '🏴‍☠️',
    name: { ru: 'Пиратская Бухта Сокровищ', uk: 'Піратська Бухта Скарбів', en: 'Caribbean Pirate Treasure Cove' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['caribbean_pirate_cove'],
    moodBias: ['golden', 'luminous', 'velvet'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Тропическое небо с белыми чайками', 'Тропічне небо з білими чайками', 'Sunlit tropical sky with white seagulls'],
      ['Солнечный горизонт над бухтой', 'Сонячний горизонт над бухтою', 'Turquoise Caribbean horizon'],
      ['Тропические облака над пальмами', 'Тропічні хмари над пальмами', 'Golden cumulus clouds above palms'],
      ['Освещённая фонарями пиратская пещера с горами золота и изумрудов', 'Освітлена ліхтарями піратська печера з горами золота й смарагдів', 'Lantern-lit Pirate Treasure Cave overflowing with gold doubloons & emeralds'],
      ['Берег с капитаном, попугаем ара, обезьянкой и корабельным псом', 'Берег із капітаном, папугою ара, мавпочкою та корабельним псом', 'Sandy cove with Pirate Captain, scarlet macaw, monkey & terrier'],
      ['Деревянный пиратский форт на скале среди пальм', 'Дерев’яний піратський форт на скелі серед пальм', 'Cliffside wooden pirate lookout fortress'],
      ['Бамбуковая пиратская таверна под пальмовой крышей', 'Бамбукова піратська таверна під пальмовим дахом', 'Palm-thatch beachside pirate tavern pier'],
      ['Тележка с золотыми ананасами, кокосами, манго и багетами', 'Візок із золотими ананасами, кокосами, манго й багетами', 'Dockside tropical cart with pineapples, coconuts & mangoes'],
      ['Деревянный пиратский галеон под полосатыми парусами', 'Дерев’яний піратський галеон під смугастими вітрилами', 'Grand wooden Pirate Galleon ship in emerald cove'],
      ['Песчаный пляж тропической бухты', 'Піщаний пляж тропічної бухти', 'Golden cove beach'],
      ['Изумрудная вода у причала', 'Смарагдова вода біля причалу', 'Emerald turquoise cove water']
    ),
  },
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
    id: 'vintage_circus',
    icon: '🎪',
    name: { ru: 'Винтажный Цирк Шапито', uk: 'Вінтажний Цирк Шапіто', en: 'Vintage 1920s Circus Carnival' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['vintage_circus_carnival'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Вечернее небо над шатром с огнями гирлянд и полумесяцем', 'Вечірнє небо над шатром із гірляндами та півмісяцем', 'Twilight carnival sky with glowing string lights & crescent moon'],
      ['Вершины циркового шатра и тёплые огни слева', 'Верхівки циркового шатра та теплі вогні зліва', 'Striped big-top spires & warm lantern glow on left'],
      ['Звёздный горизонт и фонари ярмарки справа', 'Зоряний горизонт і ліхтарі ярмарку справа', 'Starry twilight horizon & carnival lamps on right'],
      ['Открытый резной цирковой сундук с золотыми монетами и билетами', 'Відкрита різьблена циркова скриня із золотими монетами й квитками', 'Open gilded crimson circus treasury trunk with gold coins & tickets'],
      ['Площадь с конферансье, клоуном, львёнком и пуделем на шаре', 'Площа з конферансьє, клоуном, левеням і пуделем на кулі', 'Circus square with ringmaster, clown, lion cub & poodle'],
      ['Полосатый красно-кремовый шатёр-шапито с золотыми шпилями', 'Смугастий червоно-кремовий шатер-шапіто із золотими шпилями', 'Grand red-and-cream striped Big-Top circus pavilion'],
      ['Яркий киоск с попкорном, сладкой ватой и горячим какао', 'Яскравий кіоск із попкорном, солодкою ватою та гарячим какао', 'Vintage popcorn, cotton-candy & hot cocoa kiosk'],
      ['Тележка с карамельными яблоками, кренделями и ягодами', 'Візок із карамельними яблуками, кренделями та ягодами', 'Carnival wagon with caramel apples, pretzels & berries'],
      ['Парадная золочёная цирковая карета', 'Парадна позолочена циркова карета', 'Ornate painted circus parade carriage with golden wheels'],
      ['Брусчатка ярмарочной площади у львёнка и пуделя', 'Бруківка ярмаркової площі біля левеняти та пуделя', 'Cobblestone carnival plaza beside lion cub & poodle'],
      ['Огни вечернего парада', 'Вогні вечірнього параду', 'Twilight circus parade promenade']
    ),
  },
  {
    id: 'moroccan_bazaar',
    icon: '🕌',
    name: { ru: 'Марокканский Базар · Марракеш', uk: 'Марокканський Базар · Марракеш', en: 'Moroccan Marrakesh Spice Bazaar' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['moroccan_spice_bazaar'],
    moodBias: ['golden', 'luminous', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Ясное небо Марракеша между резными арками и латунными звёздами', 'Ясне небо Марракеша між різьбленими арками та латунними зірками', 'Clear Marrakesh sky framed by carved arches & brass star lanterns'],
      ['Латунные фонари-звёзды и крыши риада слева', 'Латунні ліхтарі-зірки та дахи ріаду зліва', 'Brass star lanterns & sunlit riad arches on left'],
      ['Резной свод галереи с восточными лампами справа', 'Різьблене склепіння галереї зі східними лампами справа', 'Carved terracotta gallery archway & brass lamps on right'],
      ['Открытый резной кедровый сундук с золотыми динарами и изумрудами', 'Відкрита різьблена кедрова скриня із золотими динарами та смарагдами', 'Open hand-carved cedarwood chest with gold dinars & emeralds'],
      ['Дворик с торговцем мятного чая, попугаями и рыжим котом', 'Дворик із продавцем м’ятного чаю, папугами та рудим котом', 'Courtyard with tea merchant, parrots & napping ginger cat'],
      ['Террасный марокканский риад с арками и бугенвиллией', 'Терасний марокканський ріад з арками та бугенвілією', 'Terraced Moroccan riad palace with horseshoe arches'],
      ['Мозаичная чайная терраса с подушками и медными чайниками', 'Мозаїчна чайна тераса з подушками та мідними чайниками', 'Zellige-tiled Moroccan mint-tea lounge terrace'],
      ['Корзины с шафраном, гранатами, инжиром, финиками и лепёшками', 'Кошики із шафраном, гранатами, інжиром, фініками та коржами', 'Baskets of saffron spices, pomegranates, figs, dates & flatbreads'],
      ['Бирюзовый ретро-скутер с кожаными сумками', 'Бірюзовий ретро-скутер зі шкіряними сумками', 'Vintage turquoise scooter with woven leather saddlebags'],
      ['Ковёр с дремлющим рыжим котом в центре двора', 'Килим із рудим котом, що дрімає у центрі двору', 'Woven Moroccan rug with napping ginger cat'],
      ['Каменная мостовая восточного базара', 'Кам’яна бруківка східного базару', 'Patterned stone courtyard flagstones']
    ),
  },
  {
    id: 'swiss_clockwork',
    icon: '🕰️',
    name: { ru: 'Швейцарские Часы с Кукушкой', uk: 'Швейцарський Годинник із Зозулею', en: 'Black Forest Cuckoo-Clock Diorama' },
    fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif",
    canvasFontFamily: '"Balsamiq Sans", sans-serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['swiss_cuckoo_clockwork'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Альпийское небо над латунным солнцем и луной часов', 'Альпійське небо над латунним сонцем і місяцем годинника', 'Alpine blue backdrop above brass sun-and-moon clock finials'],
      ['Резные деревянные ели и крыша часов слева', 'Різьблені дерев’яні ялини та дах годинника зліва', 'Carved wooden pines & clock gable on left'],
      ['Резные ели над альпийской кондитерской справа', 'Різьблені ялини над альпійською кондитерською справа', 'Carved wooden pines above alpine bakery on right'],
      ['Открытый латунный сейф-маятник с золотыми монетами и шестернями', 'Відкритий латунний сейф-маятник із золотими монетами та шестернями', 'Open gleaming brass pendulum vault with golden coins & gears'],
      ['Мастерская с гномом-часовщиком, резными совами и белками', 'Майстерня з гномом-годинникарем, різьбленими совами та білками', 'Workshop with watchmaker gnome, carved owls & alpine squirrels'],
      ['Резное деревянное альпийское шале с тёплыми окошками', 'Різьблене дерев’яне альпійське шале з теплими віконцями', 'Multi-story carved Black Forest wooden chalet'],
      ['Уютное резное кафе с кружками кофе и штруделем', 'Затишне різьблене кафе з кухлями кави та штруделем', 'Carved wooden alpine coffee & strudel bakery'],
      ['Деревянная тележка с яблоками, швейцарским сыром, мёдом и хлебом', 'Дерев’яний візок із яблуками, швейцарським сиром, медом і хлібом', 'Miniature carved wooden cart with apples, Swiss cheese & honey'],
      ['Миниатюрная ало-латунная горная канатная гондола', 'Мініатюрна багряно-латунна гірська канатна гондола', 'Crimson-and-brass miniature alpine cable-car gondola'],
      ['Полка с резными совами и белками с жёлудем', 'Полиця з різьбленими совами та білками з жолудем', 'Carved wooden ledge with owls & red squirrels'],
      ['Деревянная сцена часовой диорамы', 'Дерев’яна сцена годинникової діорами', 'Carved oak diorama foreground']
    ),
  },
  {
    id: 'dia_de_muertos',
    icon: '🎸',
    name: { ru: 'Мексиканская Фиеста · Бархатцы', uk: 'Мексиканська Фієста · Чорнобривці', en: 'Mexican Marigold Fiesta' },
    fontFamily: "'Comfortaa', 'Rubik', sans-serif",
    canvasFontFamily: '"Comfortaa", sans-serif',
    balanceWeight: 800,
    letterSpacing: '0.02em',
    plates: ['dia_de_muertos_fiesta'],
    moodBias: ['twilight', 'velvet', 'golden'],
    palettes: PALETTES_NOCTURNE,
    objectHints: DEFAULT_HINTS(
      ['Звёздное кобальтовое небо и полумесяц над площадью', 'Зоряне кобальтове небо та півмісяць над площею', 'Starry cobalt twilight sky & crescent moon above fiesta square'],
      ['Цветные флажки папель-пикадо слева', 'Кольорові прапорці папель-пікадо зліва', 'Colorful papel-picado banners on left'],
      ['Праздничные гирлянды над черепичной крышей справа', 'Святкові гірлянди над черепичним дахом справа', 'Festive banners above cantina rooftop on right'],
      ['Освещённый свечами серебряно-золотой сундук с монетами', 'Освітлена свічками срібно-золота скриня з монетами', 'Candlelit silver-and-gold marigold treasure chest'],
      ['Площадь с мариачи-гитаристами, лисой алебрихе и собачкой шоло', 'Площа з маріачі-гітаристами, лисицею алебріхе та песиком шоло', 'Plaza with mariachis, colorful alebrije fox & xolo dog'],
      ['Колониальные дома, украшенные гирляндами бархатцев', 'Колоніальні будинки, прикрашені гірляндами чорнобривців', 'Marigold-draped colonial Mexican adobe townhouses'],
      ['Уличная кантина с горячим шоколадом и чуррос', 'Вулична кантина з гарячим шоколадом і чурос', 'Candlelit street cantina with hot chocolate & churros'],
      ['Лавка с манго, авокадо, сдобным хлебом и перцами чили', 'Ятка з манго, авокадо, здобним хлібом і перцями чилі', 'Market stand with mangoes, avocados, pan dulce & chilies'],
      ['Винтажный бирюзовый пикап 1950-х в гирляндах бархатцев', 'Вінтажний бірюзовий пікап 1950-х у гірляндах чорнобривців', 'Restored turquoise 1950s pickup truck with marigold garlands'],
      ['Мостовая в лепестках между алебрихе и мариачи', 'Бруківка в пелюстках між алебріхе та маріачі', 'Marigold-strewn cobblestone square'],
      ['Свечи праздничной мексиканской площади', 'Свічки святкової мексиканської площі', 'Candlelit fiesta flagstones']
    ),
  },
  {
    id: 'greek_olympus',
    icon: '🏛️',
    name: { ru: 'Древняя Греция · Гора Олимп', uk: 'Стародавня Греція · Гора Олімп', en: 'Ancient Greece Mount Olympus' },
    fontFamily: "'Playfair Display', 'Lora', Georgia, serif",
    canvasFontFamily: '"Playfair Display", Georgia, serif',
    balanceWeight: 900,
    letterSpacing: '0.02em',
    plates: ['greek_olympus_myth'],
    moodBias: ['luminous', 'golden', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Лазурное небо Олимпа над мраморным акрополем в облаках', 'Лазурове небо Олімпу над мармуровим акрополем у хмарах', 'Mediterranean azure sky above Mount Olympus marble citadel'],
      ['Золотистые облака над дорическим храмом слева', 'Золотисті хмари над доричним храмом зліва', 'Golden sunlit clouds above left Doric temple'],
      ['Облачные вершины над мраморной перголой справа', 'Хмарні вершини над мармуровою перголою справа', 'Golden clouds above right marble colonnade'],
      ['Сияющая мраморная Сокровищница Афины с драхмами и лавровыми венками', 'Сяюча мармурова Скарбниця Афіни з драхмами та лавровими вінками', 'Radiant marble-and-gold Treasury Vault of Athena with drachmas & laurels'],
      ['Площадь с крылатым Пегасом, греческим мастером и совой Афины', 'Площа з крилатим Пегасом, грецьким майстром і совою Афіни', 'Marble agora with winged Pegasus, artisan & Athena’s golden owl'],
      ['Белоснежный дорический храм-вилла с виноградными лозами', 'Білосніжний доричний храм-вілла з виноградними лозами', 'Sunlit white-and-gold Doric marble temple villa'],
      ['Воздушная мраморная терраса-кофейня над облаками', 'Повітряна мармурова тераса-кав’ярня над хмарами', 'Cloudside marble colonnade espresso & nectar pergola'],
      ['Мраморная лавка с оливками, виноградом, инжиром, мёдом и питой', 'Мармурова ятка з оливками, виноградом, інжиром, медом і пітою', 'Marble amphora stall with olives, grapes, figs, honey & pita'],
      ['Золочёная древнегреческая колесница с крылатыми колёсами', 'Позолочена давньогрецька колісниця з крилатими колесами', 'Gilded Ancient Greek chariot with winged wheels'],
      ['Светлый мраморный пол агоры рядом с Пегасом', 'Світла мармурова підлога агори поруч із Пегасом', 'Sunlit marble agora pavement beside Pegasus'],
      ['Край облачной террасы Олимпа', 'Край хмарної тераси Олімпу', 'Cloud-rimmed Mount Olympus terrace']
    ),
  },
  {
    id: 'venetian_masquerade',
    icon: '🎭',
    name: { ru: 'Венецианский Маскарад', uk: 'Венеційський Маскарад', en: 'Venetian Carnival Masquerade' },
    fontFamily: "'Philosopher', 'Lora', Georgia, serif",
    canvasFontFamily: '"Philosopher", Georgia, serif',
    balanceWeight: 700,
    letterSpacing: '0.02em',
    plates: ['venetian_masquerade_ball'],
    moodBias: ['golden', 'velvet', 'editorial'],
    palettes: PALETTES_GOLDEN_SKY,
    objectHints: DEFAULT_HINTS(
      ['Розово-золотое закатное небо над Гранд-каналом', 'Рожево-золоте вечірнє небо над Гранд-каналом', 'Rose-gold Venetian sunset sky over the Grand Canal'],
      ['Тёплые облака над венецианскими палаццо слева', 'Теплі хмари над венеційськими палаццо зліва', 'Sunset clouds above pastel palazzos on left'],
      ['Золотые купола собора Святого Марка справа', 'Золоті куполи собору Святого Марка справа', 'Venetian basilica domes glowing at sunset on right'],
      ['Открытый бархатный ларец Дожа с золотыми дукатами и жемчугом', 'Відкрита оксамитова скринька Дожа із золотими дукатами та перлами', 'Open crimson-velvet Venetian Doge Treasury Coffer with ducats & pearls'],
      ['Набережная с парой в карнавальных масках, котом в маске и голубем', 'Набережна з парою в карнавальних масках, котом у масці та голубом', 'Quay with masked revelers, masked tuxedo cat & white dove'],
      ['Пастельные готические венецианские палаццо у канала', 'Пастельні готичні венеційські палаццо біля каналу', 'Pastel Venetian Gothic palazzos along the canal'],
      ['Бархатная терраса Caffè & Gelateria с латунными фонарями', 'Оксамитова тераса Caffè & Gelateria з латунними ліхтарями', 'Ornate Venetian Piazza espresso & gelato terrace'],
      ['Лодка-прилавок с лимонами Амальфи, инжиром, сыром и выпечкой', 'Човен-прилавок із лимонами Амальфі, інжиром, сиром і випічкою', 'Wooden canal produce barge with lemons, figs, pastries & cheese'],
      ['Чёрно-золотая венецианская гондола с алыми бархатными креслами', 'Чорно-золота венеційська гондола з багряними оксамитовими кріслами', 'Ornate black-and-gold Venetian gondola on emerald water'],
      ['Каменная набережная с котом в золотой маске', 'Кам’яна набережна з котом у золотій масці', 'Stone canal promenade with masked tuxedo cat'],
      ['Край мраморной пристани Гранд-канала', 'Край мармурової пристані Гранд-каналу', 'Grand Canal marble quay edge']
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
  { id: 'rnd_vintage_circus', plateKey: 'vintage_circus_carnival', baseStyleId: 'vintage_circus', icon: '🎪', name: { ru: 'Винтажный Цирк Шапито', uk: 'Вінтажний Цирк Шапіто', en: 'Vintage 1920s Circus' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_moroccan_bazaar', plateKey: 'moroccan_spice_bazaar', baseStyleId: 'moroccan_bazaar', icon: '🕌', name: { ru: 'Марокканский Базар', uk: 'Марокканський Базар', en: 'Moroccan Spice Bazaar' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_swiss_clockwork', plateKey: 'swiss_cuckoo_clockwork', baseStyleId: 'swiss_clockwork', icon: '🕰️', name: { ru: 'Швейцарские Часы', uk: 'Швейцарський Годинник', en: 'Cuckoo-Clock Diorama' }, fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_dia_de_muertos', plateKey: 'dia_de_muertos_fiesta', baseStyleId: 'dia_de_muertos', icon: '🎸', name: { ru: 'Мексиканская Фиеста', uk: 'Мексиканська Фієста', en: 'Mexican Marigold Fiesta' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'twilight' },
  { id: 'rnd_greek_olympus', plateKey: 'greek_olympus_myth', baseStyleId: 'greek_olympus', icon: '🏛️', name: { ru: 'Древняя Греция · Олимп', uk: 'Стародавня Греція · Олімп', en: 'Ancient Greece Olympus' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_venetian_masquerade', plateKey: 'venetian_masquerade_ball', baseStyleId: 'venetian_masquerade', icon: '🎭', name: { ru: 'Венецианский Маскарад', uk: 'Венеційський Маскарад', en: 'Venetian Masquerade' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_lego_bricks', plateKey: 'lego_brick_city', baseStyleId: 'lego_bricks', icon: '🧱', name: { ru: 'Город из Конструктора', uk: 'Місто з Конструктора', en: 'Toy-Brick City' }, fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_ancient_egypt', plateKey: 'ancient_egypt_nile', baseStyleId: 'ancient_egypt', icon: '🏺', name: { ru: 'Древний Египет', uk: 'Стародавній Єгипет', en: 'Ancient Egypt Nile' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_russian_palekh', plateKey: 'russian_palekh_fairytale', baseStyleId: 'russian_palekh', icon: '🔥', name: { ru: 'Русская Сказка · Палех', uk: 'Казковий Палех', en: 'Palekh Lacquer Fairytale' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_sky_bathhouse', plateKey: 'floating_sky_bathhouse', baseStyleId: 'sky_bathhouse', icon: '☁️', name: { ru: 'Небесная Купальня', uk: 'Небесна Купальня', en: 'Floating Sky-Bathhouse' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_art_nouveau', plateKey: 'art_nouveau_botanical', baseStyleId: 'art_nouveau', icon: '🦚', name: { ru: 'Модерн · Ар-Нуво', uk: 'Модерн · Ар-Нуво', en: 'Art Nouveau Botanical' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_bug_kingdom', plateKey: 'miniature_bug_kingdom', baseStyleId: 'bug_kingdom', icon: '🐞', name: { ru: 'Макро-Мир Жучков', uk: 'Макро-Світ Жучків', en: 'Miniature Bug Kingdom' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_arctic_polar', plateKey: 'arctic_polar_harbor', baseStyleId: 'arctic_polar', icon: '🐧', name: { ru: 'Полярная Экспедиция', uk: 'Полярна Експедиція', en: 'Arctic Polar Expedition' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_wild_west', plateKey: 'wild_west_frontier', baseStyleId: 'wild_west', icon: '🤠', name: { ru: 'Дикий Запад', uk: 'Дикий Захід', en: 'Wild West Gold Rush' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'golden' },
  { id: 'rnd_retro_mars', plateKey: 'retro_mars_1960s', baseStyleId: 'retro_mars', icon: '🛸', name: { ru: 'Ретро-Марс 1960-х', uk: 'Ретро-Марс 1960-х', en: '1960s Retro Mars' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_stained_glass', plateKey: 'stained_glass_kingdom', baseStyleId: 'stained_glass', icon: '🦄', name: { ru: 'Витражное Королевство', uk: 'Вітражне Королівство', en: 'Stained-Glass Kingdom' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_knitted_wool', plateKey: 'knitted_wool_village', baseStyleId: 'knitted_wool', icon: '🧶', name: { ru: 'Вязаный Шерстяной Мир', uk: 'В’язаний Вовняний Світ', en: 'Knitted Wool World' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_pirate_cove', plateKey: 'caribbean_pirate_cove', baseStyleId: 'pirate_cove', icon: '🏴‍☠️', name: { ru: 'Пиратская Бухта', uk: 'Піратська Бухта', en: 'Caribbean Pirate Cove' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_starwars', plateKey: 'starwars_citadel', baseStyleId: 'starwars', icon: '🚀', name: { ru: 'Звёздные Войны · Космопорт', uk: 'Зоряні Війни · Космопорт', en: 'Star Wars Spaceport' }, fontFamily: "'Russo One', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 700, letterSpacing: '0.03em', moodId: 'cinema' },
  { id: 'rnd_pixel_rpg', plateKey: 'pixel_rpg_16bit', baseStyleId: 'pixel_rpg', icon: '🕹️', name: { ru: '16-Бит Пиксельная RPG', uk: '16-Біт Піксельна RPG', en: '16-Bit Pixel Art RPG' }, fontFamily: "'JetBrains Mono', monospace", canvasFontFamily: '"JetBrains Mono", monospace', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_atlantis', plateKey: 'underwater_atlantis', baseStyleId: 'atlantis', icon: '🧜', name: { ru: 'Подводная Атлантида', uk: 'Підводна Атлантида', en: 'Underwater Atlantis' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_steampunk', plateKey: 'victorian_steampunk', baseStyleId: 'steampunk', icon: '⚙️', name: { ru: 'Викторианский Стимпанк', uk: 'Вікторіанський Стімпанк', en: 'Victorian Steampunk' }, fontFamily: "'Playfair Display', Georgia, serif", canvasFontFamily: '"Playfair Display", Georgia, serif', balanceWeight: 900, letterSpacing: '0.02em', moodId: 'velvet' },
  { id: 'rnd_origami', plateKey: 'origami_papercraft', baseStyleId: 'origami', icon: '🦢', name: { ru: 'Бумажный Мир Оригами', uk: 'Паперовий Світ Орігамі', en: 'Origami Papercraft World' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_prehistoric', plateKey: 'prehistoric_dino_world', baseStyleId: 'prehistoric', icon: '🦕', name: { ru: 'Мир Динозавров', uk: 'Світ Динозаврів', en: 'Prehistoric Dinosaur World' }, fontFamily: "'Balsamiq Sans', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'golden' },
  { id: 'rnd_comics', plateKey: 'comics_superheroes', baseStyleId: 'comics', icon: '🦸', name: { ru: 'Комиксы · Супергерои', uk: 'Комікси · Супергерої', en: 'Superhero Comics' }, fontFamily: "'Balsamiq Sans', 'Rubik', sans-serif", canvasFontFamily: '"Balsamiq Sans", sans-serif', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_wonka', plateKey: 'wonka_factory', baseStyleId: 'wonka', icon: '🍫', name: { ru: 'Фабрика Вилли Вонки', uk: 'Фабрика Віллі Вонки', en: 'Willy Wonka Factory' }, fontFamily: "'Comfortaa', 'Rubik', sans-serif", canvasFontFamily: '"Comfortaa", sans-serif', balanceWeight: 800, letterSpacing: '0.02em', moodId: 'luminous' },
  { id: 'rnd_disco_80s', plateKey: 'disco_80s', baseStyleId: 'disco_80s', icon: '🪩', name: { ru: '80-е Диско', uk: '80-ті Диско', en: '80s Disco' }, fontFamily: "'Russo One', 'Rubik', sans-serif", canvasFontFamily: '"Russo One", sans-serif', balanceWeight: 800, letterSpacing: '0.03em', moodId: 'luminous' },
  { id: 'rnd_amalfi_yacht', plateKey: 'amalfi_yacht', baseStyleId: 'amalfi_marina', icon: '⛵', name: { ru: 'Бухта Амальфи · Яхта', uk: 'Бухта Амальфі · Яхта', en: 'Amalfi Marina Yacht' }, fontFamily: "'Philosopher', Georgia, serif", canvasFontFamily: '"Philosopher", Georgia, serif', balanceWeight: 700, letterSpacing: '0.02em', moodId: 'luminous' },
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
 * - Mixes them cleanly with all 29 shared radically distinct living-creature worlds (= 31 unique worlds per UI style).
 */
export function getDeckForUiStyle(uiStyle: UiStyle): DeckWorldEntry[] {
  const exclusives = THEME_EXCLUSIVE_ENTRIES[uiStyle] || THEME_EXCLUSIVE_ENTRIES.base;
  const [excl1, excl2] = exclusives;
  const [firstSix0, firstSix1, firstSix2, firstSix3, firstSix4, firstSix5, ...restShared] = SHARED_WORLD_ENTRIES;

  if (uiStyle === 'base') {
    return [firstSix0, firstSix1, firstSix2, firstSix3, firstSix4, firstSix5, excl1, ...restShared.slice(0, 2), excl2, ...restShared.slice(2)];
  }

  return [excl1, firstSix0, firstSix1, firstSix2, firstSix3, firstSix4, firstSix5, excl2, ...restShared];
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

const HOUSING_REGEX = /(жиль|житл|аренд|оренд|дом|дім|квартир|коммунал|комунал|hous|rent|home)/i;
const CAFE_REGEX = /(кафе|кофе|кав|ресторан|бар|пицц|піц|суши|суші|cafe|coffee|dining)/i;
const GROCERIES_REGEX = /(продукт|еда|їжа|супермаркет|маркет|магаз|grocer|food|market)/i;
const TRANSPORT_REGEX = /(транспорт|авто|такси|таксі|бензин|топлив|пальн|метро|поезд|поїзд|transport|car|fuel)/i;

const PRIMARY_EXPENSE_SLOTS: Array<{ slot: SlotKey; regex: RegExp }> = [
  { slot: 'housing', regex: HOUSING_REGEX },
  { slot: 'cafe', regex: CAFE_REGEX },
  { slot: 'groceries', regex: GROCERIES_REGEX },
  { slot: 'transport', regex: TRANSPORT_REGEX },
];

const EXTRA_EXPENSE_SLOTS: SlotKey[] = [
  'extraCenter',
  'extraBottom',
  'cafe',
  'housing',
  'groceries',
  'transport',
];

function resolveAnchorCoord(
  coord: [number, number],
  flipX: boolean
): [number, number] {
  let x = flipX ? Math.round((100 - coord[0]) * 10) / 10 : coord[0];
  let y = coord[1];
  x = Math.max(16, Math.min(84, x));
  if (x > 72 && y > 82) {
    y = 81;
  }
  return [x, y];
}

export interface ArtSceneSessionOverride {
  plateKey: ArtPlateKey;
  cycle?: number;
  stepCount?: number;
}

function resolveCategoryArtInk(
  catId: string,
  txType: 'income' | 'expense',
  fallbackInk: string,
  customCategories: Array<{ id: string; color: string }> = []
): string {
  if (catId === '💛 Донат') return '#fde047';
  if (catId === '🤝 Одолжил') return '#fdba74';
  if (catId === '💳 Взял в долг') return '#7dd3fc';
  const custom = customCategories.find((c) => c.id === catId);
  if (custom && /^#[0-9a-fA-F]{6}$/.test(custom.color)) {
    // Lift custom hex slightly toward bright luminous ink for crisp dark-stroke readability on artwork
    const n = parseInt(custom.color.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * 0.65 + 255 * 0.35));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * 0.65 + 255 * 0.35));
    const b = Math.min(255, Math.round((n & 255) * 0.65 + 255 * 0.35));
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }
  return txType === 'income' ? fallbackInk : fallbackInk;
}

export function buildArtSceneModel(
  requestedStyleId: ArtStyleId,
  periodTransactions: Transaction[],
  periodLabel: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  seed = 0,
  uiStyle: UiStyle = 'base',
  sessionOverride?: ArtSceneSessionOverride,
  customCategories: Array<{ id: string; color: string }> = []
): ArtSceneModel {
  const safeSeed = Math.abs(Math.floor(sessionOverride?.stepCount ?? seed));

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
  let flipX = false;

  const nonMonoMoods = ART_MOOD_GRADES.filter((m) => m.id !== 'monochrome');

  if (requestedStyleId === 'random') {
    const deck = getDeckForUiStyle(uiStyle);
    const deckLen = deck.length;
    const matchedEntry = sessionOverride
      ? deck.find((e) => e.plateKey === sessionOverride.plateKey)
      : undefined;
    const entry = matchedEntry || deck[safeSeed % deckLen];
    const cycle = sessionOverride?.cycle ?? Math.floor(safeSeed / deckLen);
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

  // Top triad: Balance centered-high, with Income (left) and Expenses (right) locked directly underneath on one horizontal row.
  const balX = 50;
  const balY = 12.2;
  const triadRowY = 25.2;
  const incX = 21.5;
  const incY = triadRowY;
  const expX = 78.5;
  const expY = triadRowY;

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

  // ---- Income Categories anchored directly to the scene's treasury / vault objects ----
  const sortedIncomeCats = Array.from(incomeCatTotals.entries())
    .sort((a, b) => {
      const aSal = SALARY_REGEX.test(a[0]) ? 1 : 0;
      const bSal = SALARY_REGEX.test(b[0]) ? 1 : 0;
      if (aSal !== bSal) return bSal - aSal;
      return b[1].amountUAH - a[1].amountUAH;
    })
    .slice(0, 3);

  const incomeSlotKeys: SlotKey[] = ['salary', 'incomeExtra'];
  sortedIncomeCats.forEach(([catId, data], idx) => {
    const slotKey = incomeSlotKeys[idx];
    const baseCoord: [number, number] = slotKey ? plateAnchors[slotKey] : [22, 54];
    const [xPct, yPct] = resolveAnchorCoord(baseCoord, flipX);
    const { emoji, label } = resolveSmartCategoryLabel(catId, data.txs, lang, rates);
    const sharePct = incomeUAH > 0 ? Math.round((data.amountUAH / incomeUAH) * 100) : 0;
    const baseInk = palette.incomeCategoryInk || palette.slotInks[slotKey || 'incomeExtra'];
    hotspots.push({
      id: slotKey ? `cat-${slotKey}` : `cat-income-extra-${idx}`,
      kind: 'category',
      txType: 'income',
      categoryId: catId,
      emoji,
      label,
      objectHint: (slotKey ? def.objectHints[slotKey] : def.objectHints.incomeExtra)[lang] || def.objectHints.incomeExtra.ru,
      amountUAH: data.amountUAH,
      formattedAmount: `+${fmt(data.amountUAH, false)}`,
      sharePct,
      xPct,
      yPct,
      inkColor: resolveCategoryArtInk(catId, 'income', baseInk, customCategories),
      transactions: data.txs,
    });
  });

  // ---- Expense Categories anchored directly to their real illustrated objects in the plate ----
  const sortedExpenseCats = Array.from(expenseCatTotals.entries())
    .sort((a, b) => b[1].amountUAH - a[1].amountUAH)
    .slice(0, 8);

  const assignedExpenseSlots = new Map<string, SlotKey>();
  const usedExpenseSlots = new Set<SlotKey>();

  // Pass 1: Bind exact physical scene objects (housing -> house, cafe -> cafe, groceries -> market, transport -> vehicle)
  sortedExpenseCats.forEach(([catId]) => {
    for (const rule of PRIMARY_EXPENSE_SLOTS) {
      if (!usedExpenseSlots.has(rule.slot) && rule.regex.test(catId)) {
        assignedExpenseSlots.set(catId, rule.slot);
        usedExpenseSlots.add(rule.slot);
        break;
      }
    }
  });

  // Pass 2: Place any remaining expense categories onto remaining scene object slots
  sortedExpenseCats.forEach(([catId]) => {
    if (assignedExpenseSlots.has(catId)) return;
    const freeSlot = EXTRA_EXPENSE_SLOTS.find((s) => !usedExpenseSlots.has(s));
    if (freeSlot) {
      assignedExpenseSlots.set(catId, freeSlot);
      usedExpenseSlots.add(freeSlot);
    }
  });

  const overflowExpenseAnchors: Array<[number, number]> = [
    [24, 65],
    [76, 65],
  ];
  let overflowExpenseIdx = 0;

  sortedExpenseCats.forEach(([catId, data], idx) => {
    const slotKey = assignedExpenseSlots.get(catId);
    let baseCoord: [number, number];
    let hotspotId: string;
    let hintKey: SlotKey;
    if (slotKey) {
      baseCoord = plateAnchors[slotKey];
      hotspotId = `cat-${slotKey}`;
      hintKey = slotKey;
    } else if (overflowExpenseIdx < overflowExpenseAnchors.length) {
      baseCoord = overflowExpenseAnchors[overflowExpenseIdx];
      overflowExpenseIdx += 1;
      hotspotId = `cat-custom-exp-${idx}`;
      hintKey = 'extraCenter';
    } else {
      return;
    }
    const [xPct, yPct] = resolveAnchorCoord(baseCoord, flipX);
    const { emoji, label } = resolveSmartCategoryLabel(catId, data.txs, lang, rates);
    const sharePct = expenseUAH > 0 ? Math.round((data.amountUAH / expenseUAH) * 100) : 0;
    const baseInk = palette.slotInks[hintKey];
    hotspots.push({
      id: hotspotId,
      kind: 'category',
      txType: 'expense',
      categoryId: catId,
      emoji,
      label,
      objectHint: def.objectHints[hintKey][lang] || def.objectHints[hintKey].ru,
      amountUAH: data.amountUAH,
      formattedAmount: fmt(data.amountUAH, false),
      sharePct,
      xPct,
      yPct,
      inkColor: resolveCategoryArtInk(catId, 'expense', baseInk, customCategories),
      transactions: data.txs,
    });
  });

  const spacedHotspots = resolveHotspotCollisions(hotspots, dateCorner);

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
    hotspots: spacedHotspots,
    activeCategoryCount: expenseCatTotals.size + incomeCatTotals.size,
    txCount: periodTransactions.length,
  };
}

export interface HotspotBoxPct {
  wPct: number;
  hPct: number;
}

/**
 * Estimates a conservative rendered bounding box (% of 3:4 stage) for a hotspot
 * based on its visual tier and exact label/amount character lengths at compact mobile scale (360x480).
 * Ensuring zero overlap here guarantees clean breathing room on both phones and desktops.
 */
export function estimateHotspotBoxPct(
  spot: Pick<ArtSceneHotspot, 'kind' | 'label' | 'formattedAmount'>
): HotspotBoxPct {
  const refW = 360;
  if (spot.kind === 'balance') {
    const labelPx = spot.label.length * 10.6 + 18;
    const amountPx = spot.formattedAmount.length * 21.2 + 22;
    const wPct = Math.min(72, Math.max(28, (Math.max(labelPx, amountPx) / refW) * 100));
    return { wPct, hPct: 13.6 };
  }
  if (spot.kind === 'income' || spot.kind === 'expense') {
    const labelPx = (spot.label.length + 2) * 10.2 + 16;
    // Long "All Time" totals (>= 11 chars) render in a compact flow font so Income & Expenses always fit side-by-side
    const charW = spot.formattedAmount.length >= 11 ? 11.4 : 14.2;
    const amountPx = spot.formattedAmount.length * charW + 16;
    const wPct = Math.min(44.0, Math.max(24, (Math.max(labelPx, amountPx) / refW) * 100));
    return { wPct, hPct: 11.0 };
  }
  const labelPx = spot.label.length * 9.8 + 16;
  const amountPx = spot.formattedAmount.length * 11.8 + 16;
  const wPct = Math.min(46, Math.max(20, (Math.max(labelPx, amountPx) / refW) * 100));
  return { wPct, hPct: 9.6 };
}

interface ExclusionRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const SAFE_GAP_X_PCT = 2.6;
const SAFE_GAP_Y_PCT = 2.0;

function getCornerExclusions(dateCorner: DateCorner): ExclusionRect[] {
  const dateRect: ExclusionRect =
    dateCorner === 'top-left'
      ? { minX: 0, maxX: 38, minY: 0, maxY: 9.0 }
      : dateCorner === 'top-right'
        ? { minX: 62, maxX: 100, minY: 0, maxY: 9.0 }
        : { minX: 0, maxX: 38, minY: 91.0, maxY: 100 };

  const bottomRightControls: ExclusionRect = {
    minX: 76,
    maxX: 100,
    minY: 90.0,
    maxY: 100,
  };

  return [dateRect, bottomRightControls];
}

function clampToStage(x: number, y: number, box: HotspotBoxPct): [number, number] {
  const halfW = box.wPct / 2;
  const halfH = box.hPct / 2;
  const minX = Math.min(48, halfW + 2.0);
  const maxX = Math.max(52, 100 - halfW - 2.0);
  const minY = Math.min(48, halfH + 2.0);
  const maxY = Math.max(52, 100 - halfH - 2.0);
  return [
    Math.max(minX, Math.min(maxX, x)),
    Math.max(minY, Math.min(maxY, y)),
  ];
}

function overlapsAnyBox(
  x: number,
  y: number,
  box: HotspotBoxPct,
  others: Array<{ x: number; y: number; box: HotspotBoxPct }>,
  exclusions: ExclusionRect[],
  gapX: number,
  gapY: number
): boolean {
  const halfW = box.wPct / 2;
  const halfH = box.hPct / 2;
  for (const ex of exclusions) {
    if (
      x + halfW + 1.0 > ex.minX &&
      x - halfW - 1.0 < ex.maxX &&
      y + halfH + 0.8 > ex.minY &&
      y - halfH - 0.8 < ex.maxY
    ) {
      return true;
    }
  }
  for (const o of others) {
    const reqX = halfW + o.box.wPct / 2 + gapX;
    const reqY = halfH + o.box.hPct / 2 + gapY;
    if (Math.abs(x - o.x) < reqX && Math.abs(y - o.y) < reqY) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves all bounding-box collisions between object-bound financial labels while keeping
 * every callout as close as possible to its scene anchor and clear of corner UI chrome.
 */
export function resolveHotspotCollisions(
  hotspots: ArtSceneHotspot[],
  dateCorner: DateCorner
): ArtSceneHotspot[] {
  if (hotspots.length === 0) return hotspots;

  const exclusions = getCornerExclusions(dateCorner);
  const nodes = hotspots.map((spot) => {
    const box = estimateHotspotBoxPct(spot);
    const [cx, cy] = clampToStage(spot.xPct, spot.yPct, box);
    // Keep top triad (Balance, Income, Expenses) pinned in clean symmetric alignment; categories yield cleanly around them.
    const isTriad = spot.kind === 'balance' || spot.kind === 'income' || spot.kind === 'expense';
    return {
      spot,
      box,
      origX: cx,
      origY: cy,
      x: cx,
      y: cy,
      weight: isTriad ? 0 : 1.0,
    };
  });

  // Pre-align Income (left) and Expenses (right) symmetrically on the exact same row right beneath Balance
  const balNode = nodes.find((n) => n.spot.kind === 'balance');
  const incNode = nodes.find((n) => n.spot.kind === 'income');
  const expNode = nodes.find((n) => n.spot.kind === 'expense');
  if (balNode) {
    balNode.x = 50;
    balNode.y = Math.max(balNode.box.hPct / 2 + 5.2, Math.min(13.8, balNode.origY));
  }
  if (incNode && expNode) {
    const minRowY = balNode
      ? balNode.y + (balNode.box.hPct + Math.max(incNode.box.hPct, expNode.box.hPct)) / 2 + SAFE_GAP_Y_PCT
      : 25.2;
    const rowY = Math.max(24.8, Math.min(28.0, minRowY));
    const maxHalfW = Math.max(incNode.box.wPct / 2, expNode.box.wPct / 2);
    // Symmetric left/right alignment with comfortable edge margin & guaranteed center separation
    const minFromEdge = maxHalfW + 2.4;
    const symX = Math.max(minFromEdge, Math.min(23.5, 50 - maxHalfW - SAFE_GAP_X_PCT / 2 - 1.2));
    incNode.x = symX;
    expNode.x = 100 - symX;
    incNode.y = rowY;
    expNode.y = rowY;
    incNode.origX = incNode.x;
    incNode.origY = rowY;
    expNode.origX = expNode.x;
    expNode.origY = rowY;
  }

  // Phase 1: Iterative minimum-displacement relaxation (category nodes yield cleanly around pinned top triad)
  for (let iter = 0; iter < 65; iter += 1) {
    let maxViolation = 0;

    // 1a. Keep clear of reserved corner zones (date badge & bottom-right controls)
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      if (n.weight === 0) continue;
      const halfW = n.box.wPct / 2;
      const halfH = n.box.hPct / 2;
      for (const ex of exclusions) {
        const exLeft = ex.minX;
        const exRight = ex.maxX;
        const exTop = ex.minY;
        const exBottom = ex.maxY;
        const overlapX = Math.min(n.x + halfW + 1.0, exRight) - Math.max(n.x - halfW - 1.0, exLeft);
        const overlapY = Math.min(n.y + halfH + 0.8, exBottom) - Math.max(n.y - halfH - 0.8, exTop);
        if (overlapX > 0 && overlapY > 0) {
          maxViolation = Math.max(maxViolation, Math.min(overlapX, overlapY));
          if (exTop === 0) {
            n.y += overlapY + 0.6;
          } else {
            if (overlapY <= overlapX * 1.3) {
              n.y -= overlapY + 0.6;
            } else if (exRight === 100) {
              n.x -= overlapX + 0.6;
            } else {
              n.x += overlapX + 0.6;
            }
          }
          const [cx, cy] = clampToStage(n.x, n.y, n.box);
          n.x = cx;
          n.y = cy;
        }
      }
    }

    // 1b. Pairwise AABB separation with safety gaps
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const reqX = (a.box.wPct + b.box.wPct) / 2 + SAFE_GAP_X_PCT;
        const reqY = (a.box.hPct + b.box.hPct) / 2 + SAFE_GAP_Y_PCT;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = reqX - Math.abs(dx);
        const overlapY = reqY - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          const wSum = a.weight + b.weight;
          if (wSum === 0) continue; // Triad nodes are already symmetrically aligned
          maxViolation = Math.max(maxViolation, Math.min(overlapX, overlapY));
          const shareA = a.weight / wSum;
          const shareB = b.weight / wSum;

          // Check if both boxes can physically fit side-by-side inside the 96% stage width
          const canFitSideBySide = a.box.wPct + b.box.wPct + SAFE_GAP_X_PCT <= 94.0;
          const pinnedHorizontally =
            (a.x <= a.box.wPct / 2 + 2.6 && dx > 0 && b.x >= 100 - b.box.wPct / 2 - 2.6) ||
            (b.x <= b.box.wPct / 2 + 2.6 && dx < 0 && a.x >= 100 - a.box.wPct / 2 - 2.6);

          // Separate vertically whenever side-by-side won't fit, pinned at walls, or Y-shift is smaller
          if (!canFitSideBySide || pinnedHorizontally || overlapY <= overlapX * 1.25) {
            const dirY = dy === 0 ? (a.origY <= b.origY ? 1 : -1) : Math.sign(dy);
            const push = overlapY + 0.45;
            a.y -= dirY * push * shareA;
            b.y += dirY * push * shareB;
            if (Math.abs(dx) < 6 && canFitSideBySide) {
              const dirX = dx === 0 ? (a.origX <= b.origX ? 1 : -1) : Math.sign(dx);
              a.x -= dirX * 0.4 * shareA;
              b.x += dirX * 0.4 * shareB;
            }
          } else {
            const dirX = dx === 0 ? (a.origX <= b.origX ? 1 : -1) : Math.sign(dx);
            const push = overlapX + 0.45;
            a.x -= dirX * push * shareA;
            b.x += dirX * push * shareB;
          }

          if (a.weight > 0) {
            const [ax, ay] = clampToStage(a.x, a.y, a.box);
            a.x = ax;
            a.y = ay;
          }
          if (b.weight > 0) {
            const [bx, by] = clampToStage(b.x, b.y, b.box);
            b.x = bx;
            b.y = by;
          }
        }
      }
    }

    if (maxViolation <= 0.02) break;
  }

  // Phase 2: Deterministic nearest-clear-slot sweep for any stubborn crowded category labels (triad stays pinned!)
  for (let pass = 0; pass < 2; pass += 1) {
    let movedAny = false;
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const n = nodes[i];
      if (n.weight === 0) continue;
      const others = nodes
        .filter((_, idx) => idx !== i)
        .map((o) => ({ x: o.x, y: o.y, box: o.box }));

      if (!overlapsAnyBox(n.x, n.y, n.box, others, exclusions, 1.8, 1.5)) {
        continue;
      }

      const halfW = n.box.wPct / 2;
      const halfH = n.box.hPct / 2;
      const minX = Math.min(48, halfW + 2.0);
      const maxX = Math.max(52, 100 - halfW - 2.0);
      const minY = Math.min(48, halfH + 2.0);
      const maxY = Math.max(52, 100 - halfH - 2.0);

      let bestX = n.x;
      let bestY = n.y;
      let bestDist = Infinity;

      for (const [gxGap, gyGap] of [
        [SAFE_GAP_X_PCT, SAFE_GAP_Y_PCT],
        [1.8, 1.5],
        [0.8, 0.8],
        [0.2, 0.2],
      ]) {
        for (let gy = minY; gy <= maxY; gy += 1.8) {
          for (let gx = minX; gx <= maxX; gx += 2.2) {
            if (!overlapsAnyBox(gx, gy, n.box, others, exclusions, gxGap, gyGap)) {
              const dist = Math.hypot(gx - n.origX, gy - n.origY);
              if (dist < bestDist) {
                bestDist = dist;
                bestX = gx;
                bestY = gy;
              }
            }
          }
        }
        if (bestDist < Infinity) break;
      }

      if (bestDist < Infinity) {
        n.x = bestX;
        n.y = bestY;
        movedAny = true;
      }
    }
    if (!movedAny) break;
  }

  // Phase 3: Guaranteed zero-overlap shelf fallback for extreme high-density scenes (e.g. All Time with 10 giant 7-digit labels)
  const hasRealOverlap = (): boolean => {
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        if (a.weight === 0 && b.weight === 0) continue; // Top triad is already symmetrically locked
        if (
          Math.abs(a.x - b.x) < (a.box.wPct + b.box.wPct) / 2 + 0.3 &&
          Math.abs(a.y - b.y) < (a.box.hPct + b.box.hPct) / 2 + 0.3
        ) {
          return true;
        }
      }
    }
    return false;
  };

  if (hasRealOverlap()) {
    const balanceNode = nodes.find((n) => n.spot.kind === 'balance');
    const incomeSummary = nodes.find((n) => n.spot.kind === 'income');
    const expenseSummary = nodes.find((n) => n.spot.kind === 'expense');
    const catNodes = nodes
      .filter((n) => n.spot.kind === 'category')
      .sort((a, b) => a.origY - b.origY);
    const leftCats = catNodes.filter((n) => n.origX < 50);
    const rightCats = catNodes.filter((n) => n.origX >= 50);

    // ALWAYS keep Top Triad pinned: Balance centered-high, Income (left) & Expenses (right) on the EXACT SAME horizontal row directly below Balance
    if (balanceNode) {
      balanceNode.x = 50;
      balanceNode.y = Math.max(balanceNode.box.hPct / 2 + 5.0, Math.min(13.2, balanceNode.origY));
    }
    let categoryTopStart = 32.5;
    if (incomeSummary && expenseSummary) {
      const flowH = Math.max(incomeSummary.box.hPct, expenseSummary.box.hPct);
      const minFlowY = balanceNode
        ? balanceNode.y + (balanceNode.box.hPct + flowH) / 2 + SAFE_GAP_Y_PCT
        : 25.0;
      const flowY = Math.max(24.6, Math.min(27.5, minFlowY));
      const maxHalfW = Math.max(incomeSummary.box.wPct / 2, expenseSummary.box.wPct / 2);
      const symX = Math.max(maxHalfW + 2.0, Math.min(23.5, 50 - maxHalfW - 1.8));
      incomeSummary.x = symX;
      expenseSummary.x = 100 - symX;
      incomeSummary.y = flowY;
      expenseSummary.y = flowY;
      categoryTopStart = flowY + flowH / 2 + SAFE_GAP_Y_PCT + 0.5;
    } else if (incomeSummary || expenseSummary) {
      const only = (incomeSummary || expenseSummary)!;
      const flowY = balanceNode
        ? Math.min(27.5, balanceNode.y + (balanceNode.box.hPct + only.box.hPct) / 2 + SAFE_GAP_Y_PCT)
        : 25.0;
      only.x = incomeSummary ? Math.max(only.box.wPct / 2 + 2.2, 22) : Math.min(97.8 - only.box.wPct / 2, 78);
      only.y = flowY;
      categoryTopStart = flowY + only.box.hPct / 2 + SAFE_GAP_Y_PCT + 0.5;
    }

    const catRows: Array<{ left?: (typeof nodes)[number]; right?: (typeof nodes)[number] }> = [];
    let lIdx = 0;
    let rIdx = 0;
    while (lIdx < leftCats.length || rIdx < rightCats.length) {
      const lNode = leftCats[lIdx];
      const rNode = rightCats[rIdx];
      if (lNode && rNode && lNode.box.wPct + rNode.box.wPct + 2.0 <= 96.0) {
        catRows.push({ left: lNode, right: rNode });
        lIdx += 1;
        rIdx += 1;
      } else if (
        lNode &&
        !rNode &&
        lIdx + 1 < leftCats.length &&
        lNode.box.wPct + leftCats[lIdx + 1].box.wPct + 2.0 <= 96.0
      ) {
        catRows.push({ left: lNode, right: leftCats[lIdx + 1] });
        lIdx += 2;
      } else if (
        rNode &&
        !lNode &&
        rIdx + 1 < rightCats.length &&
        rNode.box.wPct + rightCats[rIdx + 1].box.wPct + 2.0 <= 96.0
      ) {
        catRows.push({ left: rNode, right: rightCats[rIdx + 1] });
        rIdx += 2;
      } else if (lNode) {
        catRows.push({ left: lNode });
        lIdx += 1;
      } else if (rNode) {
        catRows.push({ right: rNode });
        rIdx += 1;
      }
    }

    if (catRows.length > 0) {
      const rowHeights = catRows.map((row) =>
        Math.max(row.left?.box.hPct ?? 0, row.right?.box.hPct ?? 0)
      );
      const totalH = rowHeights.reduce((s, h) => s + h, 0);
      const availH = Math.max(totalH, 92.0 - categoryTopStart);
      const gapY = catRows.length > 1 ? Math.max(0.6, (availH - totalH) / (catRows.length - 1)) : 0;

      let cursorY = categoryTopStart;
      catRows.forEach((row, idx) => {
        const rh = rowHeights[idx];
        const cy = Math.min(94.5 - rh / 2, cursorY + rh / 2);
        if (row.left && row.right) {
          const freeW = Math.max(0.6, 96.0 - row.left.box.wPct - row.right.box.wPct);
          const sidePad = Math.min(2.0, freeW * 0.25);
          row.left.x = 2.0 + sidePad + row.left.box.wPct / 2;
          row.right.x = 98.0 - sidePad - row.right.box.wPct / 2;
          row.left.y = cy;
          row.right.y = cy;
        } else if (row.left) {
          row.left.x = Math.max(2.0 + row.left.box.wPct / 2, Math.min(34, row.left.origX));
          row.left.y = cy;
        } else if (row.right) {
          row.right.x = Math.min(98.0 - row.right.box.wPct / 2, Math.max(66, row.right.origX));
          row.right.y = cy;
        }
        cursorY += rh + gapY;
      });
    }
  }

  return nodes.map((n) => ({
    ...n.spot,
    xPct: Math.round(n.x * 10) / 10,
    yPct: Math.round(n.y * 10) / 10,
  }));
}

