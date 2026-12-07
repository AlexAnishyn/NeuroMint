import { extractCategoryEmojiAndText, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import { formatMoney, txAmountUAH } from './currency';

export type ArtStyleId = 'real_nature' | 'real_oil' | 'real_city' | 'real_coast' | 'pixar';

export type HiddenSceneKey =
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
  | 'pixar_mountain';

export interface ArtMoodGrade {
  id: 'golden' | 'editorial' | 'velvet' | 'luminous';
  cssFilter: string;
  canvasFilter: string;
  tintOverlay: string;
  sunGlowColor: string;
}

export interface HiddenSceneBlueprint {
  key: HiddenSceneKey;
  objectHints: {
    balance: Record<LangCode, string>;
    income: Record<LangCode, string>;
    expense: Record<LangCode, string>;
    housing: Record<LangCode, string>;
    cafe: Record<LangCode, string>;
    groceries: Record<LangCode, string>;
    transport: Record<LangCode, string>;
    extraCenter: Record<LangCode, string>;
    extraBottom: Record<LangCode, string>;
  };
  anchors: {
    balance: [number, number];
    income: [number, number];
    expense: [number, number];
    housing: [number, number];
    cafe: [number, number];
    groceries: [number, number];
    transport: [number, number];
    extraCenter: [number, number];
    extraBottom: [number, number];
  };
}

export interface ArtStyleTheme {
  id: ArtStyleId;
  category: 'realistic' | 'pixar';
  name: Record<LangCode, string>;
  badge: Record<LangCode, string>;
  accentHex: string;
  balanceInk: string;
  incomeInk: string;
  expenseInk: string;
  categoryInk: string;
  hiddenScenes: HiddenSceneBlueprint[];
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
  transactions: Transaction[];
}

export interface ArtSceneModel {
  style: ArtStyleTheme;
  sceneKey: HiddenSceneKey;
  mood: ArtMoodGrade;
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
    cssFilter: 'brightness(1.01) contrast(1.04) saturate(1.08)',
    canvasFilter: 'brightness(1.01) contrast(1.04) saturate(1.08)',
    tintOverlay: 'radial-gradient(circle at 50% 18%, rgba(255, 224, 150, 0.14) 0%, rgba(10, 14, 24, 0.08) 70%, rgba(6, 10, 18, 0.24) 100%)',
    sunGlowColor: 'rgba(255, 226, 154, 0.22)',
  },
  {
    id: 'editorial',
    cssFilter: 'brightness(0.99) contrast(1.08) saturate(0.98)',
    canvasFilter: 'brightness(0.99) contrast(1.08) saturate(0.98)',
    tintOverlay: 'radial-gradient(circle at 50% 22%, rgba(255, 244, 224, 0.08) 0%, rgba(12, 18, 30, 0.12) 68%, rgba(6, 10, 20, 0.3) 100%)',
    sunGlowColor: 'rgba(248, 240, 220, 0.18)',
  },
  {
    id: 'velvet',
    cssFilter: 'brightness(0.96) contrast(1.10) saturate(1.12) sepia(0.06)',
    canvasFilter: 'brightness(0.96) contrast(1.10) saturate(1.12) sepia(0.06)',
    tintOverlay: 'radial-gradient(circle at 50% 16%, rgba(251, 191, 36, 0.16) 0%, rgba(18, 12, 24, 0.14) 68%, rgba(8, 6, 16, 0.34) 100%)',
    sunGlowColor: 'rgba(251, 191, 36, 0.2)',
  },
  {
    id: 'luminous',
    cssFilter: 'brightness(1.03) contrast(1.03) saturate(1.14)',
    canvasFilter: 'brightness(1.03) contrast(1.03) saturate(1.14)',
    tintOverlay: 'radial-gradient(circle at 50% 20%, rgba(255, 238, 190, 0.16) 0%, rgba(8, 16, 28, 0.08) 68%, rgba(6, 10, 20, 0.26) 100%)',
    sunGlowColor: 'rgba(255, 234, 172, 0.24)',
  },
];

const DEFAULT_ANCHORS: HiddenSceneBlueprint['anchors'] = {
  balance: [50, 15],
  income: [24, 29],
  expense: [76, 29],
  housing: [24, 54],
  cafe: [76, 54],
  groceries: [24, 82],
  transport: [76, 82],
  extraCenter: [50, 67],
  extraBottom: [50, 92],
};

export const ART_STYLE_THEMES: ArtStyleTheme[] = [
  {
    id: 'real_nature',
    category: 'realistic',
    name: { ru: 'Природа · Фото', uk: 'Природа · Фото', en: 'Nature Photo' },
    badge: { ru: 'Реализм', uk: 'Реалізм', en: 'Realistic' },
    accentHex: '#10b981',
    balanceInk: '#fffbeb',
    incomeInk: '#86efac',
    expenseInk: '#fda4af',
    categoryInk: '#ffffff',
    hiddenScenes: [
      {
        key: 'real_nature_alpine',
        anchors: { ...DEFAULT_ANCHORS, housing: [23, 56], cafe: [77, 56], groceries: [22, 82], transport: [77, 84] },
        objectHints: {
          balance: { ru: 'Солнце над Альпами', uk: 'Сонце над Альпами', en: 'Alpine golden sun' },
          income: { ru: 'Хвойная ветвь на свету', uk: 'Хвойна гілка на світлі', en: 'Sunlit pine bough' },
          expense: { ru: 'Осенний клён', uk: 'Осінній клен', en: 'Autumn maple branch' },
          housing: { ru: 'Альпийское шале', uk: 'Альпійське шале', en: 'Timber alpine chalet' },
          cafe: { ru: 'Кофе на веранде', uk: 'Кава на веранді', en: 'Terrace espresso' },
          groceries: { ru: 'Корзина с урожаем', uk: 'Кошик із врожаєм', en: 'Farmers harvest basket' },
          transport: { ru: 'Внедорожник на тропе', uk: 'Позашляховик на стежці', en: 'Mountain touring SUV' },
          extraCenter: { ru: 'Горная долина', uk: 'Гірська долина', en: 'Mountain valley' },
          extraBottom: { ru: 'Дорога в долине', uk: 'Дорога в долині', en: 'Gravel lane' },
        },
      },
      {
        key: 'real_nature_tuscany',
        anchors: { ...DEFAULT_ANCHORS, housing: [25, 53], cafe: [77, 62], groceries: [23, 84], transport: [68, 86] },
        objectHints: {
          balance: { ru: 'Закат над Тосканой', uk: 'Захід над Тосканою', en: 'Tuscan sunset' },
          income: { ru: 'Оливковая ветвь', uk: 'Оливкова гілка', en: 'Olive tree branch' },
          expense: { ru: 'Терракотовая крыша', uk: 'Теракотовий дах', en: 'Terracotta eaves' },
          housing: { ru: 'Каменная вилла', uk: 'Кам’яна вілла', en: 'Stone Tuscan villa' },
          cafe: { ru: 'Капучино и круассаны', uk: 'Капучино й круасани', en: 'Patio cappuccino' },
          groceries: { ru: 'Ящик с овощами и хлебом', uk: 'Ящик з овочами й хлібом', en: 'Tuscan produce crate' },
          transport: { ru: 'Классический кабриолет', uk: 'Класичний кабріолет', en: 'Vintage convertible' },
          extraCenter: { ru: 'Холмы и кипарисы', uk: 'Пагорби й кипариси', en: 'Cypress hills' },
          extraBottom: { ru: 'Аллея у виноградника', uk: 'Алея біля виноградника', en: 'Vineyard road' },
        },
      },
      {
        key: 'real_nature_nordic',
        anchors: { ...DEFAULT_ANCHORS, housing: [23, 56], cafe: [77, 58], groceries: [23, 83], transport: [76, 84] },
        objectHints: {
          balance: { ru: 'Рассвет над фьордом', uk: 'Світанок над фіордом', en: 'Fjord sunrise' },
          income: { ru: 'Берёзовая ветвь', uk: 'Березова гілка', en: 'Sunlit birch branch' },
          expense: { ru: 'Осенний склон', uk: 'Осінній схил', en: 'Golden mountain slope' },
          housing: { ru: 'Домик у озера', uk: 'Будиночок біля озера', en: 'Nordic lake cabin' },
          cafe: { ru: 'Горячий кофе на пирсе', uk: 'Гаряча кава на пірсі', en: 'Pier coffee mug' },
          groceries: { ru: 'Корзина лесных ягод', uk: 'Кошик лісових ягід', en: 'Nordic berry basket' },
          transport: { ru: 'Универсал у фьорда', uk: 'Універсал біля фіорду', en: 'Touring wagon' },
          extraCenter: { ru: 'Зеркальная гладь воды', uk: 'Дзеркальна гладь води', en: 'Mirror fjord water' },
          extraBottom: { ru: 'Каменистый берег', uk: 'Кам’янистий берег', en: 'Lakeshore path' },
        },
      },
    ],
  },
  {
    id: 'real_oil',
    category: 'realistic',
    name: { ru: 'Живопись маслом', uk: 'Живопис олією', en: 'Oil Realism' },
    badge: { ru: 'Картина', uk: 'Картина', en: 'Fine Art' },
    accentHex: '#d97706',
    balanceInk: '#fef3c7',
    incomeInk: '#86efac',
    expenseInk: '#fda4af',
    categoryInk: '#fffbeb',
    hiddenScenes: [
      {
        key: 'real_oil_pastoral',
        anchors: { ...DEFAULT_ANCHORS, housing: [24, 54], cafe: [77, 56], groceries: [24, 83], transport: [74, 80] },
        objectHints: {
          balance: { ru: 'Золотое небо маслом', uk: 'Золоте небо олією', en: 'Golden oil sky' },
          income: { ru: 'Крона старого дуба', uk: 'Крона старого дуба', en: 'Sunlit oak canopy' },
          expense: { ru: 'Багряная осенняя ветвь', uk: 'Багряна осіння гілка', en: 'Autumn russet leaves' },
          housing: { ru: 'Уютный каменный коттедж', uk: 'Затишний кам’яний котедж', en: 'Stone country cottage' },
          cafe: { ru: 'Кофейник на террасе', uk: 'Кавник на терасі', en: 'Antique coffee service' },
          groceries: { ru: 'Натюрморт с фруктами', uk: 'Натюрморт із фруктами', en: 'Fruit still-life basket' },
          transport: { ru: 'Гран-турер на мосту', uk: 'Гран-турер на мосту', en: 'Classic coupe on bridge' },
          extraCenter: { ru: 'Река в долине', uk: 'Річка в долині', en: 'Winding valley river' },
          extraBottom: { ru: 'Каменный мост', uk: 'Кам’яний міст', en: 'Old stone bridge' },
        },
      },
      {
        key: 'real_oil_maritime',
        anchors: { ...DEFAULT_ANCHORS, housing: [26, 52], cafe: [80, 62], groceries: [23, 83], transport: [72, 82] },
        objectHints: {
          balance: { ru: 'Закат над каналом', uk: 'Захід над каналом', en: 'Canal sunset' },
          income: { ru: 'Арка в плюще', uk: 'Арка в плющі', en: 'Ivy stone arch' },
          expense: { ru: 'Медный уличный фонарь', uk: 'Мідний вуличний ліхтар', en: 'Brass lantern' },
          housing: { ru: 'Дом у набережной', uk: 'Будинок біля набережної', en: 'Brick canal townhouse' },
          cafe: { ru: 'Столик у воды', uk: 'Столик біля води', en: 'Waterside espresso' },
          groceries: { ru: 'Корзина с плодами', uk: 'Кошик із плодами', en: 'Harvest fruit basket' },
          transport: { ru: 'Ретро-авто на набережной', uk: 'Ретро-авто на набережній', en: 'Burgundy vintage tourer' },
          extraCenter: { ru: 'Отражение в воде', uk: 'Відображення у воді', en: 'Golden reflections' },
          extraBottom: { ru: 'Брусчатка набережной', uk: 'Бруківка набережної', en: 'Cobblestone quay' },
        },
      },
      {
        key: 'real_oil_autumn',
        anchors: { ...DEFAULT_ANCHORS, housing: [24, 53], cafe: [77, 60], groceries: [23, 83], transport: [74, 84] },
        objectHints: {
          balance: { ru: 'Осеннее солнце', uk: 'Осіннє сонце', en: 'Autumn afternoon sun' },
          income: { ru: 'Дубовые листья', uk: 'Дубове листя', en: 'Sunlit oak leaves' },
          expense: { ru: 'Золотой клён', uk: 'Золотий клен', en: 'Fiery autumn maple' },
          housing: { ru: 'Поместье на холме', uk: 'Маєток на пагорбі', en: 'Stone manor house' },
          cafe: { ru: 'Чайник и пирог в саду', uk: 'Чайник і пиріг у саду', en: 'Garden tea & tart' },
          groceries: { ru: 'Фруктовая корзина', uk: 'Фруктовий кошик', en: 'Orchard basket' },
          transport: { ru: 'Классический родстер', uk: 'Класичний родстер', en: 'Ivory touring car' },
          extraCenter: { ru: 'Излучина реки', uk: 'Вигин річки', en: 'Golden river bend' },
          extraBottom: { ru: 'Лиственная аллея', uk: 'Листяна алея', en: 'Leaf-strewn lane' },
        },
      },
    ],
  },
  {
    id: 'real_city',
    category: 'realistic',
    name: { ru: 'Город · Плёнка', uk: 'Місто · Плівка', en: 'Editorial City' },
    badge: { ru: '35mm Фото', uk: '35mm Фото', en: '35mm Film' },
    accentHex: '#6366f1',
    balanceInk: '#fffbeb',
    incomeInk: '#86efac',
    expenseInk: '#fda4af',
    categoryInk: '#ffffff',
    hiddenScenes: [
      {
        key: 'real_city_bistro',
        anchors: { ...DEFAULT_ANCHORS, housing: [26, 50], cafe: [80, 62], groceries: [23, 82], transport: [70, 84] },
        objectHints: {
          balance: { ru: 'Закат над бульваром', uk: 'Захід над бульваром', en: 'Boulevard sunset' },
          income: { ru: 'Балкон в цветах', uk: 'Балкон у квітах', en: 'Flowering balcony' },
          expense: { ru: 'Кованый фонарь и маркиза', uk: 'Кований ліхтар і маркіза', en: 'Streetlamp & awning' },
          housing: { ru: 'Парижский фасад', uk: 'Паризький фасад', en: 'Limestone apartment' },
          cafe: { ru: 'Мраморный столик бистро', uk: 'Мармуровий столик бістро', en: 'Sidewalk bistro table' },
          groceries: { ru: 'Тележка с багетами', uk: 'Візок із багетами', en: 'Market produce cart' },
          transport: { ru: 'Мятный скутер Vespa', uk: 'М’ятний скутер Vespa', en: 'Mint Vespa scooter' },
          extraCenter: { ru: 'Улица на закате', uk: 'Вулиця на заході', en: 'Cobblestone avenue' },
          extraBottom: { ru: 'Мостовая в лучах', uk: 'Бруківка в променях', en: 'Sunlit stones' },
        },
      },
      {
        key: 'real_city_prague',
        anchors: { ...DEFAULT_ANCHORS, housing: [24, 52], cafe: [78, 56], groceries: [22, 82], transport: [74, 84] },
        objectHints: {
          balance: { ru: 'Золотое небо старого города', uk: 'Золоте небо старого міста', en: 'Old-town golden sky' },
          income: { ru: 'Цветущий балкон', uk: 'Квітучий балкон', en: 'Flower balcony' },
          expense: { ru: 'Старинный фонарь', uk: 'Старовинний ліхтар', en: 'Antique streetlamp' },
          housing: { ru: 'Уютный городской дом', uk: 'Затишний міський будинок', en: 'Historic townhouse' },
          cafe: { ru: 'Кофе и штрудель', uk: 'Кава й штрудель', en: 'Cappuccino & strudel' },
          groceries: { ru: 'Фермерская лавка', uk: 'Фермерська крамниця', en: 'Farmers stall' },
          transport: { ru: 'Классическое купе', uk: 'Класичне купе', en: 'Midnight-blue coupe' },
          extraCenter: { ru: 'Старинная площадь', uk: 'Старовинна площа', en: 'Historic square' },
          extraBottom: { ru: 'Тёплая брусчатка', uk: 'Тепла бруківка', en: 'Warm cobblestones' },
        },
      },
      {
        key: 'real_city_kyoto',
        anchors: { ...DEFAULT_ANCHORS, housing: [23, 52], cafe: [78, 59], groceries: [23, 84], transport: [76, 84] },
        objectHints: {
          balance: { ru: 'Закат над переулком', uk: 'Захід над провулком', en: 'Lantern-lane sunset' },
          income: { ru: 'Ветвь осеннего клёна', uk: 'Гілка осіннього клена', en: 'Maple branch' },
          expense: { ru: 'Тёплые уличные фонари', uk: 'Теплі вуличні ліхтарі', en: 'Glowing street lanterns' },
          housing: { ru: 'Фахверковый домик', uk: 'Фахверковий будиночок', en: 'Timber-plaster house' },
          cafe: { ru: 'Кофе на уличном столике', uk: 'Кава на вуличному столику', en: 'Wooden cafe table' },
          groceries: { ru: 'Корзина свежей зелени', uk: 'Кошик свіжої зелені', en: 'Woven market basket' },
          transport: { ru: 'Оливковый ретро-скутер', uk: 'Оливковий ретро-скутер', en: 'Olive retro scooter' },
          extraCenter: { ru: 'Мощёный переулок', uk: 'Брукований провулок', en: 'Flagstone lane' },
          extraBottom: { ru: 'Вечерние плиты', uk: 'Вечірні плити', en: 'Sunlit flagstones' },
        },
      },
    ],
  },
  {
    id: 'real_coast',
    category: 'realistic',
    name: { ru: 'Море и закат', uk: 'Море і захід', en: 'Coastal Sunset' },
    badge: { ru: 'Реализм', uk: 'Реалізм', en: 'Realistic' },
    accentHex: '#0ea5e9',
    balanceInk: '#fffbeb',
    incomeInk: '#86efac',
    expenseInk: '#fda4af',
    categoryInk: '#ffffff',
    hiddenScenes: [
      {
        key: 'real_coast_amalfi',
        anchors: { ...DEFAULT_ANCHORS, housing: [23, 54], cafe: [80, 68], groceries: [22, 84], transport: [74, 86] },
        objectHints: {
          balance: { ru: 'Солнце над морем', uk: 'Сонце над морем', en: 'Sun over turquoise sea' },
          income: { ru: 'Лимонное дерево Амальфи', uk: 'Лимонне дерево Амальфі', en: 'Amalfi lemon branch' },
          expense: { ru: 'Пергола в бугенвиллеях', uk: 'Пергола в бугенвіліях', en: 'Bougainvillea pergola' },
          housing: { ru: 'Вилла на скале', uk: 'Вілла на скелі', en: 'Cliffside villa' },
          cafe: { ru: 'Эспрессо над бухтой', uk: 'Еспресо над бухтою', en: 'Seaside espresso' },
          groceries: { ru: 'Корзина с инжиром и лимонами', uk: 'Кошик з інжиром і лимонами', en: 'Coastal citrus basket' },
          transport: { ru: 'Алый родстер у моря', uk: 'Червоний родстер біля моря', en: 'Red coastal roadster' },
          extraCenter: { ru: 'Солнечная дорожка на воде', uk: 'Сонячна доріжка на воді', en: 'Sunlit sea shimmer' },
          extraBottom: { ru: 'Прибрежный серпантин', uk: 'Прибережний серпантин', en: 'Coastal overlook' },
        },
      },
      {
        key: 'real_coast_santorini',
        anchors: { ...DEFAULT_ANCHORS, housing: [22, 62], cafe: [77, 61], groceries: [22, 84], transport: [72, 86] },
        objectHints: {
          balance: { ru: 'Горизонт Эгейского моря', uk: 'Горизонт Егейського моря', en: 'Aegean sunset horizon' },
          income: { ru: 'Ветвь инжира', uk: 'Гілка інжиру', en: 'Fig tree branch' },
          expense: { ru: 'Каменная арка с цветами', uk: 'Кам’яна арка з квітами', en: 'Flowered stone arch' },
          housing: { ru: 'Терраса с фонарями', uk: 'Тераса з ліхтарями', en: 'Limestone terrace villa' },
          cafe: { ru: 'Завтрак с видом на бухту', uk: 'Сніданок із видом на бухту', en: 'Balcony espresso table' },
          groceries: { ru: 'Плетёная корзина с виноградом', uk: 'Плетений кошик із виноградом', en: 'Straw harvest basket' },
          transport: { ru: 'Белый кабриолет на набережной', uk: 'Білий кабріолет на набережній', en: 'Pearl-white convertible' },
          extraCenter: { ru: 'Бирюзовая бухта', uk: 'Бірюзова бухта', en: 'Turquoise bay' },
          extraBottom: { ru: 'Солнечный променад', uk: 'Сонячний променад', en: 'Sea promenade' },
        },
      },
      {
        key: 'real_coast_riviera',
        anchors: { ...DEFAULT_ANCHORS, housing: [22, 54], cafe: [78, 59], groceries: [23, 84], transport: [74, 85] },
        objectHints: {
          balance: { ru: 'Закат на Ривьере', uk: 'Захід на Рив’єрі', en: 'Riviera golden sunset' },
          income: { ru: 'Прованская олива', uk: 'Прованська олива', en: 'Provençal olive branch' },
          expense: { ru: 'Розы на терракотовой арке', uk: 'Троянди на теракотовій арці', en: 'Roses on villa pergola' },
          housing: { ru: 'Охровая вилла у залива', uk: 'Охрова вілла біля затоки', en: 'Ochre Riviera villa' },
          cafe: { ru: 'Кофе и круассаны у моря', uk: 'Кава й круасани біля моря', en: 'Stone balcony coffee' },
          groceries: { ru: 'Французская рыночная корзина', uk: 'Французький ринковий кошик', en: 'French market basket' },
          transport: { ru: 'Тёмно-синий кабриолет', uk: 'Темно-синій кабріолет', en: 'Navy vintage cabriolet' },
          extraCenter: { ru: 'Сапфировый залив', uk: 'Сапфірова затока', en: 'Sapphire cove' },
          extraBottom: { ru: 'Прибрежная дорога', uk: 'Прибережна дорога', en: 'Riviera cliff road' },
        },
      },
    ],
  },
  {
    id: 'pixar',
    category: 'pixar',
    name: { ru: 'Pixar 3D', uk: 'Pixar 3D', en: 'Pixar 3D' },
    badge: { ru: 'Мульт-кино', uk: 'Мульт-кіно', en: '3D Film' },
    accentHex: '#f59e0b',
    balanceInk: '#fffbeb',
    incomeInk: '#86efac',
    expenseInk: '#fda4af',
    categoryInk: '#ffffff',
    hiddenScenes: [
      {
        key: 'pixar_village',
        anchors: { ...DEFAULT_ANCHORS, housing: [26, 46], cafe: [36, 68], groceries: [18, 84], transport: [76, 82] },
        objectHints: {
          balance: { ru: 'Лучи солнца над деревней', uk: 'Промені сонця над селом', en: 'Golden film sunbeams' },
          income: { ru: 'Изумрудная дубовая ветвь', uk: 'Смарагдова дубова гілка', en: 'Emerald oak branch' },
          expense: { ru: 'Гирлянда тёплых фонариков', uk: 'Гірлянда теплих ліхтариків', en: 'Glowing autumn lanterns' },
          housing: { ru: 'Сказочный домик на холме', uk: 'Казковий будиночок на пагорбі', en: 'Storybook hillside cottage' },
          cafe: { ru: 'Лисёнок с кружкой кофе', uk: 'Лисеня з кухлем кави', en: 'Pixar fox with coffee' },
          groceries: { ru: 'Яблоки и багеты на прилавке', uk: 'Яблука й багети на прилавку', en: 'Market basket of apples' },
          transport: { ru: 'Ёжик в ретро-машинке', uk: 'Їжачок у ретро-машинці', en: 'Hedgehog in vintage car' },
          extraCenter: { ru: 'Уютная улочка', uk: 'Затишна вуличка', en: 'Cobblestone village lane' },
          extraBottom: { ru: 'Каменная тропа', uk: 'Кам’яна стежка', en: 'Sunlit stone path' },
        },
      },
      {
        key: 'pixar_harbor',
        anchors: { ...DEFAULT_ANCHORS, housing: [22, 46], cafe: [76, 53], groceries: [22, 83], transport: [76, 84] },
        objectHints: {
          balance: { ru: 'Закат над гаванью', uk: 'Захід над гаванню', en: 'Harbor golden sun' },
          income: { ru: 'Ветвь спелых лимонов', uk: 'Гілка стиглих лимонів', en: 'Sunlit lemon branch' },
          expense: { ru: 'Праздничные огни Ривьеры', uk: 'Святкові вогні Рив’єри', en: 'Harbor festival lights' },
          housing: { ru: 'Домики у причала', uk: 'Будиночки біля причалу', en: 'Pastel harbor homes' },
          cafe: { ru: 'Котик за столиком у моря', uk: 'Котик за столиком біля моря', en: 'Cat sipping espresso' },
          groceries: { ru: 'Корзина с багетами и лимонами', uk: 'Кошик із багетами й лимонами', en: 'Pier fruit basket' },
          transport: { ru: 'Щенок на бирюзовом скутере', uk: 'Цуценя на бірюзовому скутері', en: 'Puppy on teal scooter' },
          extraCenter: { ru: 'Лодки в лагуне', uk: 'Човни в лагуні', en: 'Harbor boats' },
          extraBottom: { ru: 'Каменный причал', uk: 'Кам’яний причал', en: 'Sunlit stone pier' },
        },
      },
      {
        key: 'pixar_mountain',
        anchors: { ...DEFAULT_ANCHORS, housing: [25, 50], cafe: [66, 62], groceries: [22, 84], transport: [76, 84] },
        objectHints: {
          balance: { ru: 'Лучи над горными пиками', uk: 'Промені над гірськими піками', en: 'Twilight mountain sun' },
          income: { ru: 'Сосновая ветвь', uk: 'Соснова гілка', en: 'Pine boughs' },
          expense: { ru: 'Осенние листья с фонариками', uk: 'Осіннє листя з ліхтариками', en: 'Autumn leaves & lanterns' },
          housing: { ru: 'Бревенчатый домик в лесу', uk: 'Зрубний будиночок у лісі', en: 'Storybook pine cabin' },
          cafe: { ru: 'Медвежонок с горячим какао', uk: 'Ведмежа з гарячим какао', en: 'Bear cub with cocoa' },
          groceries: { ru: 'Корзина с хлебом и яблоками', uk: 'Кошик із хлібом і яблуками', en: 'Picnic harvest basket' },
          transport: { ru: 'Белочка в красном кемпере', uk: 'Білочка в червоному кемпері', en: 'Squirrel in red camper' },
          extraCenter: { ru: 'Лесная полянка', uk: 'Лісова галявина', en: 'Autumn glade' },
          extraBottom: { ru: 'Тропинка среди листьев', uk: 'Стежка серед листя', en: 'Forest trail' },
        },
      },
    ],
  },
];

export function getArtStyleTheme(styleId: ArtStyleId): ArtStyleTheme {
  return ART_STYLE_THEMES.find((s) => s.id === styleId) || ART_STYLE_THEMES[0];
}

/**
 * Advances the local composition seed so each "Reassemble" tap picks a distinct hidden scene
 * and shifts the atmospheric lighting grade without repeating the previous backdrop.
 */
export function nextArtSeed(currentSeed: number, styleId: ArtStyleId): number {
  const theme = getArtStyleTheme(styleId);
  const count = Math.max(1, theme.hiddenScenes.length);
  const safeCurrent = Math.max(0, Math.floor(currentSeed));
  // Advance by 1 guarantees scene index changes every click, while mood index cycles across 4 lighting moods
  const next = safeCurrent + 1;
  if (count > 1 && next % count === safeCurrent % count) {
    return next + 1;
  }
  return next;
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

type SlotKey = 'housing' | 'cafe' | 'groceries' | 'transport' | 'extraCenter' | 'extraBottom';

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
 * Pure local scene composer: picks a hidden scene and lighting mood from the chosen style
 * based on `seed`, then maps real period financial figures onto organic frameless landmark points.
 */
export function buildArtSceneModel(
  styleId: ArtStyleId,
  periodTransactions: Transaction[],
  periodLabel: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  seed = 0
): ArtSceneModel {
  const style = getArtStyleTheme(styleId);
  const safeSeed = Math.abs(Math.floor(seed));
  const sceneIdx = safeSeed % style.hiddenScenes.length;
  const moodIdx = Math.floor(safeSeed / style.hiddenScenes.length + safeSeed) % ART_MOOD_GRADES.length;
  const blueprint = style.hiddenScenes[sceneIdx];
  const mood = ART_MOOD_GRADES[moodIdx];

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

  const hotspots: ArtSceneHotspot[] = [
    {
      id: 'balance',
      kind: 'balance',
      emoji: '☀️',
      label: pickLang(lang, 'Net Balance', 'Чистый баланс', 'Чистий баланс'),
      objectHint: blueprint.objectHints.balance[lang] || blueprint.objectHints.balance.ru,
      amountUAH: netUAH,
      formattedAmount: fmt(netUAH, true),
      xPct: blueprint.anchors.balance[0],
      yPct: blueprint.anchors.balance[1],
      transactions: periodTransactions,
    },
    {
      id: 'income',
      kind: 'income',
      emoji: '↑',
      label: pickLang(lang, 'Income', 'Доходы', 'Доходи'),
      objectHint: blueprint.objectHints.income[lang] || blueprint.objectHints.income.ru,
      amountUAH: incomeUAH,
      formattedAmount: `+${fmt(incomeUAH, false)}`,
      xPct: blueprint.anchors.income[0],
      yPct: blueprint.anchors.income[1],
      transactions: incomes,
    },
    {
      id: 'expense',
      kind: 'expense',
      emoji: '↓',
      label: pickLang(lang, 'Expenses', 'Расходы', 'Витрати'),
      objectHint: blueprint.objectHints.expense[lang] || blueprint.objectHints.expense.ru,
      amountUAH: expenseUAH,
      formattedAmount: `−${fmt(expenseUAH, false)}`,
      xPct: blueprint.anchors.expense[0],
      yPct: blueprint.anchors.expense[1],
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

  ([...PRIMARY_SLOTS.map((s) => s.slotKey), ...EXTRA_SLOTS.map((s) => s.slotKey)] as SlotKey[]).forEach((slotKey) => {
    const assigned = slotAssignments.get(slotKey);
    if (!assigned) return;
    const { emoji, label } = resolveSmartCategoryLabel(assigned.catId, assigned.txs, lang, rates);
    const sharePct = expenseUAH > 0 ? Math.round((assigned.amountUAH / expenseUAH) * 100) : 0;
    const [xPct, yPct] = blueprint.anchors[slotKey];
    hotspots.push({
      id: `cat-${slotKey}`,
      kind: 'category',
      categoryId: assigned.catId,
      emoji,
      label,
      objectHint: blueprint.objectHints[slotKey][lang] || blueprint.objectHints[slotKey].ru,
      amountUAH: assigned.amountUAH,
      formattedAmount: fmt(assigned.amountUAH, false),
      sharePct,
      xPct,
      yPct,
      transactions: assigned.txs,
    });
  });

  return {
    style,
    sceneKey: blueprint.key,
    mood,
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
