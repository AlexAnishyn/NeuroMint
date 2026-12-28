import { extractCategoryEmojiAndText, getCategoryDisplayName } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import { convertCurrency, getCurrencySymbol, txAmountUAH } from './currency';
import {
  buildCrossScriptIndex,
  buildQueryTokenVariants,
  toPhoneticKey,
  tokenMatchesCrossScriptIndex,
  type CrossScriptIndex,
  type QueryTokenVariants,
} from './crossScriptSearch';
import { queryMiniSearchCandidates } from './fastSearchIndex';

/**
 * Normalizes text for tolerant multilingual search (RU / UK / EN).
 */
export function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ї/g, 'и')
    .replace(/і/g, 'и')
    .replace(/є/g, 'е')
    .replace(/[^\p{L}\p{N}.,><=+\-/\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes bounded Levenshtein distance; returns `maxDist + 1` early if exceeded.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[b.length];
}

const SHORT_CYRILLIC_WORD_RE = /^[а-я]+$/;
const CYRILLIC_VOWEL_ENDING_RE = /[аяеуюыи]$/;
const CYRILLIC_CASE_SUFFIX_4_RE = /^(?:а|я|е|у|ю|ы|и|ой|ей|ою|ею|ом|ем|ам|ям|ах|ях)$/;
const CYRILLIC_CASE_SUFFIX_3_RE = /^(?:а|я|е|у|ю|ы|и|ой|ей|ою|ею)$/;
const HAS_CYRILLIC_CONSONANT_RE = /[бвгджзйклмнпрстфхцчшщ]/;

function tokenMatchesWord(token: string, word: string): boolean {
  if (!token || !word) return false;
  if (word.includes(token)) return true;

  // Tolerate Russian/Ukrainian inflection endings (e.g. "квартиру" <-> "квартира", "продуктов" <-> "продукты")
  if (token.length >= 5 && word.length >= 4) {
    const stemLen = token.length >= 7 ? token.length - 2 : token.length - 1;
    const stem = token.slice(0, stemLen);
    if (stem.length >= 4 && word.startsWith(stem)) return true;
  }

  // Short Cyrillic nouns & personal names (e.g. "дима" <-> "диме"/"димой"/"димы"/"диму",
  // "оля" <-> "оле"/"олей"/"олю", "мама" <-> "маме"/"мамой")
  if (
    SHORT_CYRILLIC_WORD_RE.test(token) &&
    SHORT_CYRILLIC_WORD_RE.test(word) &&
    CYRILLIC_VOWEL_ENDING_RE.test(token)
  ) {
    if (token.length === 4 && word.length >= 4 && word.length <= 6) {
      const stem = token.slice(0, 3);
      if (word.startsWith(stem)) {
        const suffix = word.slice(3);
        if (CYRILLIC_CASE_SUFFIX_4_RE.test(suffix)) return true;
      }
    } else if (token.length === 3 && word.length >= 3 && word.length <= 5) {
      const stem = token.slice(0, 2);
      if (HAS_CYRILLIC_CONSONANT_RE.test(stem) && word.startsWith(stem)) {
        const suffix = word.slice(2);
        if (CYRILLIC_CASE_SUFFIX_3_RE.test(suffix)) return true;
      }
    }
  }

  // Tolerate 1-2 character typos for words >= 4 chars
  if (token.length >= 4 && word.length >= 4) {
    const maxDist = token.length >= 7 ? 2 : 1;
    if (boundedEditDistance(token, word, maxDist) <= maxDist) return true;
    if (word.length > token.length + 1) {
      const prefix = word.slice(0, token.length);
      if (boundedEditDistance(token, prefix, 1) <= 1) return true;
    }
  }

  return false;
}

/**
 * Semantic concept groups so natural / descriptive queries
 * ("расходы на питание", "продукты", "на машину", "поесть вкусного",
 * "за квартиру", "здоровье", "лекарства", "на отдых", "получил за работу")
 * semantically find ALL relevant categories, stores, and individual items
 * even when the exact query word isn't written in the comment.
 *
 * - `broadTriggers`: umbrella/category words ("питание", "еда", "продукты", "транспорт", "здоровье")
 *   that ALWAYS expand semantically across all matching concepts + direct literal hits.
 * - `specificTriggers`: concrete stores/items/brands ("сильпо", "хлеб", "кофе", "окко", "спотифай")
 *   that prefer direct literal/cross-script matches first when present, falling back to the
 *   concept only when no direct match exists.
 */
interface ConceptGroup {
  id: string;
  broadTriggers: string[];
  specificTriggers: string[];
  /** Whole-word matches (especially short words like "сыр", "рис", "сок", "чай", "бар", "атб") */
  exactTargetWords: string[];
  /** Word-prefix stems (len >= 4) checked via `word.startsWith(stem)` — zero substring false positives */
  prefixTargetStems: string[];
  /** Multi-word phrases checked via `fullText.includes(phrase)` */
  phraseTargets?: string[];
  /** Category ids / normalized category stems that immediately assign this concept */
  categoryStems?: string[];
  /** Category stems where ambiguous item words should NOT falsely assign this concept */
  excludeCategoryStems?: string[];
}

const SEMANTIC_CONCEPTS: ConceptGroup[] = [
  {
    id: 'groceries',
    broadTriggers: [
      'питани', 'харчуван', 'харч', 'еда', 'еду', 'еды', 'еде', 'едой', 'ижа', 'ижу', 'ижи',
      'провиз', 'продоволь', 'поест', 'покушат', 'кушат', 'поист', 'продукт', 'закупк',
      'бакале', 'супермаркет', 'food', 'meal', 'meals', 'grocer', 'supermarket', 'nutrition',
    ],
    specificTriggers: [
      'магазин', 'маркет', 'сильпо', 'атб', 'фора', 'ашан', 'новус', 'варус', 'таврия',
      'пятерочк', 'магнит', 'перекресток', 'лент', 'вкусвил', 'овощ', 'фрукт', 'молок',
      'хлеб', 'хлиб', 'мясо', 'сыр', 'сир', 'рыб', 'риб', 'куриц', 'курк', 'яйц', 'творог',
      'колбас', 'ковбас', 'картош', 'картопл', 'помидор', 'огурц', 'базар', 'рынок', 'ринок',
      'market', 'lidl', 'biedronk', 'auchan', 'silpo', 'atb', 'novus', 'varus', 'fora',
    ],
    categoryStems: ['продукт', 'grocer'],
    excludeCategoryStems: ['коммунал', 'комунал', 'utilit', 'транспорт', 'transport', 'кафе', 'кав', 'cafe', 'dining'],
    exactTargetWords: [
      // Core food words & short items (whole-word only so "рис" never hits "турист", "сок" never hits "носок")
      'еда', 'еду', 'еды', 'еде', 'едой', 'ижа', 'ижу', 'ижи', 'food', 'meal',
      'атб', 'atb', 'фора', 'форы', 'форе', 'fora', 'lidl', 'aldi', 'spar', 'eko', 'эко',
      'хлеб', 'хлеба', 'хлебу', 'хлиб', 'хлиба', 'батон', 'булка', 'булки', 'лаваш', 'багет', 'bread',
      'сыр', 'сыра', 'сыры', 'сыру', 'сыром', 'сырок', 'сырки', 'сир', 'сиру', 'сири', 'cheese',
      'мясо', 'мяса', 'мясу', 'мясом', 'мясной', 'фарш', 'филе', 'сало', 'сала', 'стейк', 'meat', 'beef', 'pork',
      'рыба', 'рыбы', 'рыбу', 'рыбой', 'риба', 'риби', 'рибу', 'икра', 'икры', 'fish', 'tuna',
      'яйца', 'яйцо', 'яиц', 'яйця', 'яйце', 'яец', 'egg', 'eggs',
      'рис', 'риса', 'рису', 'рисом', 'rice',
      'сок', 'сока', 'соки', 'соку', 'соком', 'juice',
      'чай', 'чая', 'чаю', 'чаем', 'чаек', 'чайку', 'tea',
      'мед', 'меда', 'меду', 'медом', 'honey',
      'лук', 'лука', 'луку', 'лучок', 'onion',
      'соль', 'соли', 'силь', 'salt',
      'мука', 'муки', 'муку', 'flour',
      'каша', 'каши', 'кашу', 'крупа', 'крупы', 'крупу',
      'суп', 'супа', 'супы', 'борщ', 'борща', 'плов', 'плова', 'блины', 'блин',
      'торт', 'торта', 'торты', 'кекс', 'кексы', 'пирог', 'пироги',
      'орех', 'орехи', 'орехов', 'горих', 'nuts',
      'квас', 'кола', 'колы', 'колу', 'pepsi', 'cola', 'вино', 'вина', 'пиво', 'пива',
      'киви', 'лайм', 'дыня', 'дыни', 'груша', 'груши', 'слива', 'сливы', 'вишня', 'тыква', 'перец', 'перца',
      'масло', 'масла', 'маслу', 'олия', 'олии', 'oil', 'butter',
      'молоко', 'молока', 'кефир', 'йогурт', 'творог', 'сливки', 'milk',
      'кура', 'куры', 'гусь', 'утка', 'утки', 'печень', 'паштет',
      'сахар', 'цукор', 'sugar', 'какао', 'cocoa', 'чипсы', 'снеки', 'вафли', 'зефир', 'халва', 'изюм',
      'грибы', 'гриб', 'укроп', 'салат', 'горох', 'пшено', 'манка', 'лапша', 'паста', 'pasta',
      'томат', 'чеснок', 'свекла', 'буряк', 'редис', 'шпинат', 'манго', 'банан', 'арбуз', 'кавун', 'лимон', 'хурма',
      'яблоко', 'яблоки', 'яблок', 'яблука', 'яблуко', 'apple', 'apples',
      'бананы', 'огурец', 'огурцы', 'томаты', 'морковь', 'капуста', 'фасоль', 'гречка', 'овсянка',
      'курица', 'курицы', 'курицу', 'курятина', 'говядина', 'свинина', 'индейка', 'колбаса', 'сосиски', 'ветчина', 'бекон',
      'пельмени', 'вареники', 'сырники', 'котлеты', 'креветки', 'лосось', 'семга', 'форель', 'селедка', 'тунец',
      'шоколад', 'печенье', 'конфеты', 'мороженое', 'сметана', 'ряженка', 'брынза', 'майонез', 'кетчуп', 'горчица',
    ],
    prefixTargetStems: [
      'продукт', 'питани', 'харчуван', 'харч', 'провиз', 'продоволь', 'бакале', 'гастрон',
      'супермаркет', 'магазин', 'маркет', 'закупк', 'закупил', 'базар', 'рынок', 'ринок', 'ярмарк',
      // Supermarkets & chains (UA / EU / RU / US)
      'сильп', 'silpo', 'новус', 'novus', 'варус', 'varus', 'ашан', 'auchan', 'таври', 'tavria',
      'фоззи', 'fozzy', 'велмарт', 'velmart', 'welmart', 'мегамаркет', 'megamarket', 'билла', 'billa',
      'лидл', 'бедронк', 'biedronk', 'кауфланд', 'kaufland', 'carrefour', 'tesco', 'walmart', 'costco',
      'пятероч', 'магнит', 'перекрест', 'вкусвил', 'дикси', 'азбук', 'самокат', 'grocer', 'supermarket',
      // Dairy & eggs
      'молок', 'молоч', 'творог', 'творож', 'кефир', 'сметан', 'йогурт', 'ряженк', 'сливк', 'вершк',
      'брынз', 'бринз', 'моцарел', 'пармез', 'сулугун', 'сырник', 'сирник', 'маргарин', 'сгущен', 'яичн',
      // Meat, poultry, deli, fish, seafood
      'куриц', 'курин', 'курят', 'курк', 'говяд', 'ялович', 'свинин', 'индейк', 'индич', 'баранин', 'телятин',
      'кролик', 'колбас', 'ковбас', 'сосиск', 'сардел', 'ветчин', 'шинк', 'бекон', 'салями', 'хамон', 'балык',
      'пельмен', 'вареник', 'хинкал', 'мант', 'котлет', 'наггет', 'фрикадел', 'тефтел', 'полуфабрик',
      'лосос', 'семг', 'форел', 'селед', 'оселед', 'скумбр', 'хек', 'минта', 'кревет', 'кальмар', 'миди',
      'морепрод', 'крабов', 'рыбн', 'рибн', 'мясн',
      // Bakery & sweets
      'хлеб', 'хлиб', 'батон', 'булоч', 'выпеч', 'випич', 'пекарн', 'пирож', 'круассан', 'маффин', 'пончик',
      'вафл', 'печень', 'печив', 'пряник', 'сухар', 'сушк', 'баранк', 'шоколад', 'конфет', 'цукерк', 'зефир',
      'мармелад', 'халв', 'морожен', 'морозив', 'сладост', 'солодощ', 'десерт', 'бисквит', 'рулет', 'эклер',
      'тортик', 'варен', 'джем', 'повидл', 'нутелл', 'nutella', 'сгущенк',
      // Vegetables & greens
      'овощ', 'овоч', 'фрукт', 'ягод', 'зелен', 'картош', 'картопл', 'картофел', 'помидор', 'томат',
      'огурц', 'огуре', 'огирк', 'капуст', 'морков', 'моркв', 'свекл', 'буряк', 'перец', 'перц', 'баклажан',
      'кабач', 'тыкв', 'гарбуз', 'чеснок', 'часник', 'редис', 'броккол', 'шпинат', 'салат', 'укроп', 'петруш',
      'базилик', 'кинз', 'руккол', 'цибул', 'гриб', 'шампиньон', 'вешенк', 'фасол', 'квасол', 'кукуруз',
      // Fruits & berries
      'яблок', 'яблук', 'банан', 'апельсин', 'мандарин', 'лимон', 'грейпфрут', 'груш', 'виноград', 'арбуз',
      'кавун', 'клубник', 'полуниц', 'малин', 'черник', 'лохин', 'голубик', 'ежевик', 'вишн', 'черешн',
      'персик', 'нектарин', 'абрикос', 'ананас', 'гранат', 'авокад', 'хурм', 'смородин', 'клюкв', 'облепих',
      // Grains, pasta, pantry, oils, sauces
      'гречк', 'гречан', 'овсян', 'вивс', 'макарон', 'спагет', 'лапш', 'вермишел', 'пшен', 'перлов',
      'булгур', 'кускус', 'чечевиц', 'горох', 'хлопь', 'мюсл', 'гранол', 'сахар', 'цукор', 'специ', 'приправ',
      'соус', 'майонез', 'кетчуп', 'горчиц', 'уксус', 'оливков', 'подсолнеч', 'соняшник', 'сливочн',
      'консерв', 'тушенк', 'шпрот', 'паштет', 'оливк', 'маслин', 'чипс', 'снек', 'попкорн', 'сухофрукт',
      'кураг', 'чернослив', 'финик', 'семечк', 'насиння', 'фисташ', 'миндал', 'кешью', 'арахис', 'фундук', 'орех',
      // Beverages
      'напит', 'напо', 'лимонад', 'пепси', 'фант', 'спрайт', 'минерал', 'моршин', 'боржом', 'бонакв',
      'компот', 'морс', 'какао', 'энергет', 'питьев', 'бутилир',
      // English groceries
      'chicken', 'turkey', 'sausage', 'bacon', 'salmon', 'shrimp', 'yogurt', 'cream', 'vegetabl', 'fruit',
      'tomato', 'potato', 'cucumber', 'carrot', 'cabbage', 'banana', 'orange', 'lemon', 'grape', 'berr',
      'strawberr', 'avocado', 'bread', 'bakery', 'oatmeal', 'buckwheat', 'spaghetti', 'noodle', 'chocolat',
      'cookie', 'candy', 'snack', 'cereal', 'sauce', 'ketchup', 'mayo', 'spice', 'olive', 'beverage', 'drink',
    ],
    phraseTargets: [
      'zakaz ua', 'заказ юа', 'доставка продуктов', 'доставка еды', 'питьевая вода', 'бутылка воды',
      'сливочное масло', 'подсолнечное масло', 'оливковое масло', 'масло сливоч', 'metro cash',
      'whole foods', 'trader joe', 'продуктовый магазин', 'мясная лавка', 'овощная лавка',
    ],
  },
  {
    id: 'cafe_dining',
    broadTriggers: [
      'питани', 'харчуван', 'харч', 'еда', 'еду', 'еды', 'еде', 'едой', 'ижа', 'ижу', 'ижи',
      'поест', 'покушат', 'кушат', 'поист', 'food', 'meal', 'meals', 'dining',
      'кафе', 'кафешк', 'кавярн', 'cafe', 'ресторан', 'restaurant', 'общепит', 'заведен', 'фастфуд',
    ],
    specificTriggers: [
      'перекус', 'перекусить', 'обед', 'обедал', 'ужин', 'ужинал', 'завтрак', 'завтракал', 'ланч',
      'вкусн', 'вкусняшк', 'кофе', 'кофейн', 'капучин', 'латте', 'эспрессо', 'чай', 'бар', 'паб',
      'пицц', 'суши', 'ролл', 'бургер', 'шаурм', 'кебаб', 'донер', 'макдональд', 'макдак', 'mcdonald',
      'кфс', 'kfc', 'пузат', 'глово', 'glovo', 'десерт', 'торт', 'пирожн', 'булочк', 'выпечк',
      'круассан', 'столов', 'попил', 'поели', 'вечеря', 'обид', 'сниданок', 'кава', 'смачн',
      'eat', 'eating', 'dinner', 'lunch', 'breakfast', 'coffee', 'snack', 'pizza', 'sushi', 'burger',
      'starbucks', 'dominos',
    ],
    categoryStems: ['кафе', 'кав', 'cafe', 'dining'],
    exactTargetWords: [
      'кафе', 'cafe', 'кофе', 'кава', 'кави', 'каву', 'coffee', 'латте', 'latte', 'раф', 'матча', 'чай', 'tea',
      'обед', 'обеда', 'обид', 'ужин', 'ужина', 'вечеря', 'ланч', 'lunch', 'dinner', 'еда', 'еду', 'еды', 'food',
      'бар', 'баре', 'бара', 'паб', 'пабе', 'pub', 'суши', 'sushi', 'ролл', 'роллы', 'пицца', 'pizza',
      'кфс', 'kfc', 'мак', 'маке', 'вог кафе', 'фобо', 'рамен', 'ramen', 'стейк', 'steak', 'паста', 'салат',
      'торт', 'десерт', 'булка', 'пиво', 'вино', 'коктейль', 'смузи', 'фреш', 'glovo', 'глово', 'wolt',
    ],
    prefixTargetStems: [
      'кафе', 'кавярн', 'кофейн', 'ресторан', 'restaurant', 'столов', 'буфет', 'бистро', 'bistro',
      'пекарн', 'кондитер', 'пиццери', 'суши', 'капучин', 'эспрессо', 'американо', 'круассан',
      'завтрак', 'снидан', 'breakfast', 'обед', 'ужин', 'вечер', 'перекус', 'пицц', 'бургер', 'burger',
      'шаурм', 'шаверм', 'кебаб', 'донер', 'хотдог', 'фастфуд', 'макдональд', 'макдак', 'mcdonald',
      'старбакс', 'starbucks', 'доминос', 'dominos', 'пузат', 'челентан', 'мафия', 'еврази', 'сушия',
      'хинкал', 'хачапур', 'шашлык', 'вареничн', 'блинн', 'чебуреч', 'пончик', 'пирожн', 'десерт',
      'морожен', 'кальян', 'коктейл', 'питани', 'харчуван', 'dining', 'bakery', 'canteen', 'coffee',
    ],
    phraseTargets: [
      'bolt food', 'болт фуд', 'uber eats', 'убер итс', 'aroma kava', 'арома кава', 'бизнес ланч',
      'fast food', 'coffee shop', 'доставка еды', 'burger king', 'бургер кинг', 'papa johns',
      'lviv croissants', 'львовские круассаны', 'львівські круасани',
    ],
  },
  {
    id: 'transport_car',
    broadTriggers: [
      'транспорт', 'машин', 'авто', 'автомобил', 'тачк', 'топлив', 'пальне', 'дорог', 'поездк',
      'поиздк', 'проезд', 'произд', 'transport', 'car', 'auto', 'commute', 'fuel',
    ],
    specificTriggers: [
      'бензин', 'бенз', 'заправк', 'заправил', 'дизел', 'солярк', 'такси', 'убер', 'болт', 'уклон',
      'метро', 'автобус', 'маршрутк', 'трамвай', 'троллейбус', 'поезд', 'электричк', 'билет', 'квиток',
      'добирал', 'ездил', 'парковк', 'мойк', 'шиномонтаж', 'сто', 'окко', 'вог', 'wog', 'socar', 'shell',
      'брсм', 'brsm', 'укрнафт', 'азс', 'самолет', 'перелет', 'авиа',
      'gas', 'petrol', 'taxi', 'uber', 'bolt', 'uklon', 'metro', 'bus', 'train', 'parking',
    ],
    categoryStems: ['транспорт', 'transport'],
    exactTargetWords: [
      'авто', 'auto', 'car', 'сто', 'азс', 'окко', 'okko', 'вог', 'wog', 'кло', 'klo', 'upg', 'брсм', 'brsm',
      'shell', 'socar', 'uber', 'убер', 'bolt', 'болт', 'uklon', 'уклон', 'такси', 'taxi', 'метро', 'metro',
      'bus', 'train', 'fuel', 'gas', 'petrol', 'уз', 'мойка', 'мойку', 'шины', 'шин', 'осаго', 'каско', 'пдд',
    ],
    prefixTargetStems: [
      'транспорт', 'transport', 'машин', 'автомоб', 'бензин', 'дизел', 'солярк', 'топлив', 'пальне',
      'заправк', 'такси', 'автобус', 'маршрут', 'трамва', 'троллейбус', 'поезд', 'потяг', 'электрич',
      'билет', 'квиток', 'проезд', 'произд', 'парков', 'parking', 'мойк', 'автомой', 'шиномонтаж',
      'автосервис', 'техосмотр', 'запчаст', 'резин', 'колес', 'антифриз', 'незамерз', 'эвакуатор',
      'укрзализ', 'блаблакар', 'blablacar', 'flixbus', 'укрнафт', 'дорог', 'перелет', 'авиа', 'самолет',
    ],
    phraseTargets: [
      'замена масла', 'газ на авто', 'штраф пдд', 'страховка авто', 'ремонт авто', 'ремонт машины',
    ],
  },
  {
    id: 'housing_home',
    broadTriggers: [
      'жиль', 'житл', 'квартир', 'аренд', 'оренд', 'коммунал', 'комунал', 'жкх', 'ремонт',
      'дом', 'хозяйств', 'бытов', 'housing', 'rent', 'utilities', 'apartment', 'home',
    ],
    specificTriggers: [
      'съем', 'снимал', 'снимаю', 'свет', 'свитло', 'электричеств', 'электроэнерг', 'вода', 'водоканал',
      'отоплен', 'опален', 'газ', 'осбб', 'жэк', 'жек', 'квартплат', 'мебел', 'посуд', 'бытхим',
      'порошок', 'стирк', 'уборк', 'сантехник', 'электрик', 'эпицентр', 'икеа', 'ikea', 'jysk', 'юск',
      'flat', 'house', 'bills', 'electricity', 'water', 'heating', 'furniture',
    ],
    categoryStems: ['жиль', 'житл', 'housing', 'коммунал', 'комунал', 'utilit'],
    exactTargetWords: [
      'дом', 'дома', 'дому', 'home', 'rent', 'flat', 'house', 'свет', 'света', 'свитло', 'вода', 'воды', 'воду',
      'газ', 'газа', 'газу', 'жкх', 'жэк', 'жек', 'осбб', 'осб', 'дтек', 'дтэк', 'dtek', 'yasno', 'ясно',
      'ikea', 'икеа', 'jysk', 'юск', 'лифт', 'мусор', 'bills', 'water',
    ],
    prefixTargetStems: [
      'жиль', 'житл', 'housing', 'квартир', 'аренд', 'оренд', 'коммунал', 'комунал', 'utilit',
      'электрич', 'электроэн', 'облэнерг', 'водоканал', 'отоплен', 'опален', 'теплоэн', 'теплосет',
      'нафтогаз', 'облгаз', 'квартплат', 'домофон', 'ремонт', 'строймат', 'эпицентр', 'epicentr',
      'леруа', 'leroy', 'мебел', 'посуд', 'порошок', 'стирк', 'уборк', 'клининг', 'сантехн', 'бытхим',
      'хозяйств', 'electricity', 'heating', 'furniture', 'apartment',
    ],
    phraseTargets: [
      'бытовая химия', 'вывоз мусора', 'горячая вода', 'холодная вода', 'съем квартиры',
    ],
  },
  {
    id: 'health_med',
    broadTriggers: [
      'здоров', 'медицин', 'лечен', 'ликуван', 'лекарств', 'лики', 'аптек',
      'health', 'medical', 'medicine', 'pharmacy',
    ],
    specificTriggers: [
      'таблетк', 'врач', 'доктор', 'ликар', 'больниц', 'клиник', 'поликлиник', 'анализ', 'узи', 'мрт',
      'рентген', 'стоматолог', 'зуб', 'витамин', 'бад', 'прививк', 'вакцин', 'массаж', 'терапевт',
      'хирург', 'окулист', 'оптика', 'линз', 'очки', 'синево', 'дила', 'инвитро', 'анц', 'подорожник',
      'pills', 'doctor', 'hospital', 'clinic', 'dentist', 'vitamins',
    ],
    categoryStems: ['здоров', 'health'],
    exactTargetWords: [
      'врач', 'врача', 'врачу', 'зуб', 'зубы', 'зубов', 'зуба', 'узи', 'мрт', 'кт', 'бад', 'бады',
      'анц', 'anc', 'дила', 'dila', 'лики', 'мазь', 'бинт', 'очки', 'линзы', 'pills', 'lab',
    ],
    prefixTargetStems: [
      'здоров', 'health', 'аптек', 'аптеч', 'лекарств', 'лечен', 'ликуван', 'медицин', 'медцентр',
      'таблет', 'витамин', 'доктор', 'ликар', 'клиник', 'больниц', 'поликлиник', 'стоматолог', 'анализ',
      'синево', 'synevo', 'инвитро', 'invitro', 'добробут', 'медиком', 'рентген', 'массаж', 'терапевт',
      'хирург', 'окулист', 'оптик', 'линз', 'антибиот', 'сироп', 'капл', 'спрей', 'пластыр', 'градусн',
      'тонометр', 'подорожн', 'бажаемо', 'прививк', 'вакцин', 'pharmacy', 'doctor', 'dentist', 'clinic', 'hospital', 'medical', 'medicine',
    ],
  },
  {
    id: 'entertainment',
    broadTriggers: [
      'развлеч', 'розваг', 'отдых', 'видпочин', 'досуг', 'хобби', 'подписк',
      'entertainment', 'leisure', 'fun', 'hobby', 'subscription',
    ],
    specificTriggers: [
      'кино', 'кинотеатр', 'фильм', 'театр', 'концерт', 'игр', 'стим', 'steam', 'playstation', 'xbox',
      'нетфликс', 'netflix', 'спотифай', 'spotify', 'ютуб', 'youtube', 'megogo', 'мегого',
      'прогулк', 'клуб', 'музык', 'вечеринк', 'боулинг', 'бильярд', 'квест', 'музей', 'выставк',
      'аквапарк', 'книг', 'cinema', 'movie', 'concert', 'games', 'gaming', 'music',
    ],
    categoryStems: ['развлеч', 'розваг', 'leisure', 'entertain'],
    exactTargetWords: [
      'кино', 'киношку', 'клуб', 'игра', 'игры', 'игр', 'игру', 'steam', 'стим', 'xbox', 'psn',
      'книга', 'книги', 'книгу', 'музей', 'цирк', 'квест', 'fun', 'game', 'games', 'movie', 'music',
    ],
    prefixTargetStems: [
      'развлеч', 'розваг', 'отдых', 'видпочин', 'досуг', 'хобби', 'подписк', 'кинотеатр', 'фильм',
      'театр', 'концерт', 'игров', 'playstation', 'nintendo', 'нетфликс', 'netflix', 'спотифай', 'spotify',
      'ютуб', 'youtube', 'megogo', 'мегого', 'музык', 'вечерин', 'боулинг', 'бильярд', 'выставк',
      'аттракцион', 'аквапарк', 'зоопарк', 'книжн', 'entertainment', 'leisure', 'cinema', 'concert', 'gaming', 'subscription',
    ],
  },
  {
    id: 'shopping_clothes',
    broadTriggers: [
      'одежд', 'одяг', 'обув', 'взутт', 'гардероб', 'шопинг', 'покупк', 'техник', 'электроник',
      'гаджет', 'красот', 'уход', 'косметик',
      'clothes', 'clothing', 'shoes', 'shopping', 'fashion', 'electronics', 'beauty', 'cosmetics',
    ],
    specificTriggers: [
      'куртк', 'кроссовк', 'ботинк', 'туфл', 'джинс', 'брюк', 'футболк', 'рубашк', 'свитер', 'худи',
      'кофт', 'плать', 'юбк', 'пальт', 'шапк', 'носк', 'белье', 'сумк', 'рюкзак', 'вещ',
      'парфюм', 'духи', 'шампун', 'крем', 'стрижк', 'парикмах', 'барбер', 'маникюр', 'педикюр', 'салон',
      'розетк', 'rozetka', 'comfy', 'комфи', 'фокстрот', 'алло', 'цитрус', 'зара', 'zara', 'найк', 'nike',
      'адидас', 'adidas', 'eva', 'ева', 'простор', 'watsons', 'makeup', 'брокард', 'смартфон', 'айфон',
      'ноутбук', 'наушник', 'чехол', 'зарядк',
    ],
    exactTargetWords: [
      'zara', 'зара', 'nike', 'найк', 'puma', 'пума', 'eva', 'ева', 'алло', 'allo', 'худи', 'крем', 'духи',
      'сумка', 'сумку', 'шапка', 'носки', 'туфли', 'юбка', 'кофта', 'обувь', 'вещи', 'вещей', 'чехол', 'shoes',
    ],
    prefixTargetStems: [
      'одежд', 'одяг', 'обув', 'взутт', 'гардероб', 'шопинг', 'покупк', 'куртк', 'кроссов', 'ботинк',
      'джинс', 'брюк', 'футболк', 'рубашк', 'свитер', 'плать', 'пальт', 'белье', 'рюкзак', 'косметик',
      'парфюм', 'шампун', 'стрижк', 'парикмах', 'барбер', 'маникюр', 'педикюр', 'салон', 'красот',
      'розетк', 'rozetka', 'comfy', 'комфи', 'фокстрот', 'цитрус', 'адидас', 'adidas', 'простор',
      'watsons', 'makeup', 'брокард', 'техник', 'электрон', 'гаджет', 'смартфон', 'айфон', 'iphone',
      'ноутбук', 'наушник', 'зарядк', 'clothes', 'clothing', 'shopping', 'fashion', 'cosmetic', 'beauty',
    ],
  },
  {
    id: 'sport_fitness',
    broadTriggers: ['спорт', 'фитнес', 'тренировк', 'sport', 'fitness', 'gym', 'workout'],
    specificTriggers: ['зал', 'спортзал', 'абонемент', 'бассейн', 'йог', 'пилатес', 'велосипед', 'тренер', 'протеин', 'спортпит', 'sportlife'],
    exactTargetWords: ['зал', 'зала', 'зале', 'йога', 'йогу', 'бег', 'gym', 'sport', 'pool'],
    prefixTargetStems: ['спорт', 'фитнес', 'трениров', 'абонемент', 'бассейн', 'пилатес', 'велосипед', 'тренер', 'протеин', 'sportlife', 'fitness', 'workout'],
  },
  {
    id: 'telecom_internet',
    broadTriggers: ['связ', 'звязок', 'интернет', 'мобильн', 'телеком', 'telecom', 'internet', 'mobile'],
    specificTriggers: [
      'вайфай', 'wifi', 'телефон', 'тариф', 'пополнен', 'симк', 'роуминг', 'киевстар', 'kyivstar',
      'водафон', 'vodafone', 'лайф', 'lifecell', 'триолан', 'воля', 'ланет', 'укртелеком', 'старлинк', 'starlink', 'phone',
    ],
    exactTargetWords: ['wifi', 'лайф', 'воля', 'phone', 'связь', 'связи'],
    prefixTargetStems: [
      'интернет', 'вайфай', 'связ', 'звязок', 'мобильн', 'телефон', 'тариф', 'симк', 'роуминг',
      'киевстар', 'kyivstar', 'водафон', 'vodafone', 'lifecell', 'триолан', 'ланет', 'укртелеком',
      'старлинк', 'starlink', 'internet', 'mobile', 'telecom',
    ],
  },
  {
    id: 'gifts_family_edu',
    broadTriggers: [
      'подарк', 'подарок', 'подарун', 'семь', 'дет', 'дит', 'образован', 'учеб', 'обучен', 'освит', 'навчан',
      'gift', 'gifts', 'family', 'kids', 'education',
    ],
    specificTriggers: [
      'цвет', 'букет', 'квит', 'день рожден', 'праздник', 'свято', 'ребенк', 'маме', 'папе', 'жене', 'мужу',
      'садик', 'школ', 'кружок', 'репетитор', 'курс', 'универ', 'игрушк', 'подгузник', 'памперс', 'flowers', 'birthday', 'school', 'course',
    ],
    categoryStems: ['подар', 'gift'],
    exactTargetWords: ['дети', 'детям', 'маме', 'папе', 'жене', 'мужу', 'цветы', 'букет', 'курс', 'курсы', 'gift', 'gifts', 'kids'],
    prefixTargetStems: [
      'подар', 'букет', 'квит', 'праздник', 'свято', 'семь', 'ребенк', 'садик', 'школ', 'кружок',
      'репетитор', 'образован', 'учеб', 'обучен', 'освит', 'навчан', 'универ', 'игрушк', 'подгузник', 'памперс',
      'flower', 'birthday', 'family', 'school', 'course', 'education',
    ],
  },
  {
    id: 'pets',
    broadTriggers: ['питомц', 'питомец', 'животн', 'тварин', 'pets', 'pet'],
    specificTriggers: ['кот', 'кошк', 'кишк', 'собак', 'пес', 'щенк', 'корм', 'наполнител', 'ветклиник', 'ветеринар', 'груминг', 'зоомагазин', 'masterzoo', 'cat', 'dog', 'vet'],
    exactTargetWords: ['кот', 'кота', 'коту', 'пес', 'пса', 'корм', 'корма', 'cat', 'dog', 'pet', 'pets', 'vet'],
    prefixTargetStems: ['питом', 'животн', 'тварин', 'кошк', 'кишк', 'собак', 'щенк', 'наполнител', 'ветклин', 'ветерин', 'груминг', 'зоомаг', 'зоомарк', 'masterzoo'],
  },
  {
    id: 'travel',
    broadTriggers: ['путешеств', 'подорож', 'отпуск', 'видпустк', 'туризм', 'travel', 'vacation', 'trip'],
    specificTriggers: ['отел', 'гостиниц', 'хостел', 'airbnb', 'booking', 'букинг', 'авиабилет', 'виза', 'чемодан', 'курорт', 'экскурси', 'hotel', 'flight'],
    exactTargetWords: ['виза', 'визу', 'trip', 'tour', 'hotel', 'тур'],
    prefixTargetStems: ['путешеств', 'подорож', 'отпуск', 'видпуст', 'туризм', 'отел', 'гостиниц', 'хостел', 'airbnb', 'booking', 'букинг', 'авиабил', 'чемодан', 'курорт', 'экскурс', 'travel', 'vacation', 'flight'],
  },
  {
    id: 'charity_debt',
    broadTriggers: ['донат', 'благотворит', 'волонтер', 'долг', 'борг', 'одолжил', 'позичив', 'займ', 'кредит', 'donation', 'charity', 'debt', 'loan'],
    specificTriggers: ['зсу', 'всу', 'фонд', 'сбор', 'збир', 'притул', 'рассрочк', 'ипотек'],
    categoryStems: ['донат', 'donat', 'одолж', 'позич', 'долг', 'борг', 'lent', 'borrow'],
    exactTargetWords: ['зсу', 'всу', 'фонд', 'сбор', 'збир', 'долг', 'долга', 'долги', 'борг', 'займ', 'loan', 'debt'],
    prefixTargetStems: ['донат', 'donat', 'благотворит', 'волонтер', 'одолж', 'позич', 'кредит', 'рассроч', 'ипотек', 'притул', 'charity', 'borrow'],
  },
  {
    id: 'income_work',
    broadTriggers: ['работ', 'робот', 'зарплат', 'заработ', 'заробит', 'фриланс', 'инвестиц', 'salary', 'freelance', 'investment'],
    specificTriggers: ['зп', 'аванс', 'преми', 'бонус', 'проект', 'клиент', 'заказ', 'подработк', 'дивиденд', 'депозит', 'кэшбэк', 'кешбек', 'акци', 'крипт', 'paycheck', 'wage', 'bonus', 'dividend'],
    categoryStems: ['зарплат', 'salary', 'фриланс', 'freelance', 'инвестиц', 'invest'],
    exactTargetWords: ['зп', 'аванс', 'бонус', 'доход', 'дохид', 'wage', 'bonus'],
    prefixTargetStems: ['зарплат', 'salary', 'фриланс', 'freelance', 'преми', 'проект', 'подработ', 'дивиденд', 'депозит', 'кэшбэк', 'кешбек', 'инвестиц', 'invest', 'бизнес', 'доход', 'дохид', 'income', 'paycheck'],
  },
];

interface IndexedConceptGroup extends ConceptGroup {
  allTriggers: string[];
  broadPhoneticTriggers: string[];
  specificPhoneticTriggers: string[];
  exactTargetSet: Set<string>;
  prefixByFirstChar: Map<string, string[]>;
  phoneticTargetSet: Set<string>;
}

// Precompute fast lookup tables once at module load so per-transaction concept tagging is O(words)
const SEMANTIC_CONCEPTS_INDEXED: IndexedConceptGroup[] = SEMANTIC_CONCEPTS.map((group) => {
  const exactTargetSet = new Set(group.exactTargetWords.map((w) => normalizeSearchText(w)).filter(Boolean));
  const prefixByFirstChar = new Map<string, string[]>();
  for (const rawStem of group.prefixTargetStems) {
    const stem = normalizeSearchText(rawStem);
    if (!stem) continue;
    const ch = stem[0];
    const bucket = prefixByFirstChar.get(ch);
    if (bucket) bucket.push(stem);
    else prefixByFirstChar.set(ch, [stem]);
  }

  // Phonetic keys for cross-script target terms (e.g. "Silpo" in Latin matches "сильп", "McDonalds" matches "макдональд")
  const phoneticTargetSet = new Set<string>();
  for (const w of [...group.exactTargetWords, ...group.prefixTargetStems]) {
    const pk = toPhoneticKey(w);
    if (pk.length >= 4 && !pk.includes(' ')) {
      phoneticTargetSet.add(pk);
    }
  }

  const broadPhoneticTriggers = Array.from(
    new Set(
      group.broadTriggers
        .map((tr) => toPhoneticKey(tr))
        .filter((k) => k.length >= 3 && !k.includes(' '))
    )
  );
  const specificPhoneticTriggers = Array.from(
    new Set(
      group.specificTriggers
        .map((tr) => toPhoneticKey(tr))
        .filter((k) => k.length >= 3 && !k.includes(' '))
    )
  );

  return {
    ...group,
    allTriggers: [...group.broadTriggers, ...group.specificTriggers],
    broadPhoneticTriggers,
    specificPhoneticTriggers,
    exactTargetSet,
    prefixByFirstChar,
    phoneticTargetSet,
  };
});

// Spoken filler / conversational noise words that should NOT block descriptive voice queries
const CONVERSATIONAL_STOP_WORDS = new Set([
  'найди', 'найти', 'покажи', 'показать', 'ищи', 'искать', 'поищи', 'глянь', 'посмотри',
  'где', 'когда', 'куда', 'откуда', 'сколько', 'скильки', 'что', 'чтото', 'что-то', 'какой', 'какая', 'какие',
  'какой-то', 'какая-то', 'какие-то', 'там', 'тут', 'здесь', 'это', 'этот', 'эта', 'эти', 'все', 'вси', 'весь', 'вся', 'всю',
  'было', 'был', 'была', 'были', 'есть', 'будет', 'уже', 'еще', 'ещё', 'ли', 'же', 'бы', 'вот', 'ну', 'типа', 'короче',
  'я', 'мне', 'меня', 'мой', 'моя', 'мое', 'мои', 'свой', 'свою', 'свои', 'мы', 'нам',
  'на', 'за', 'в', 'во', 'с', 'со', 'к', 'ко', 'у', 'о', 'об', 'про', 'для', 'из', 'по', 'при', 'через', 'и', 'или', 'но', 'а', 'не', 'как', 'так',
  'кажется', 'вроде', 'наверное', 'помоему', 'по-моему', 'помню', 'непомню', 'забыл', 'забыла',
  'точно', 'примерно', 'приблизительно', 'около', 'порядка', 'где-то', 'гдето', 'районе', 'райони',
  'тратил', 'тратила', 'потратил', 'потратила', 'купил', 'купила', 'покупал', 'покупала',
  'оплатил', 'оплатила', 'оплачивал', 'платил', 'платила', 'отдал', 'отдала', 'заплатил', 'заплатила',
  'получил', 'получила', 'пришли', 'пришло', 'ушли', 'ушло', 'деньги', 'денег', 'сумма', 'сумму', 'операция', 'операции', 'операцию', 'запись', 'записи',
  'грн', 'гривен', 'гривны', 'гривень', 'долларов', 'доллара', 'евро', 'рублей', 'рубля',
  'знайди', 'покажи', 'мени', 'витратив', 'витратила', 'купив', 'купила', 'здаеться', 'щось', 'приблизно', 'десь', 'близько', 'гроши', 'грошей',
  'find', 'show', 'search', 'how', 'much', 'many', 'all', 'me', 'my', 'the', 'a', 'an', 'in', 'on', 'at', 'for', 'to', 'of', 'with', 'about', 'around', 'approximately',
  'something', 'somewhere', 'some', 'i', 'spent', 'paid', 'bought', 'got', 'money', 'transaction', 'transactions', 'operation', 'operations',
]);

const SPOKEN_NUMBER_WORDS: Record<string, number> = {
  сто: 100,
  двести: 200,
  двисти: 200,
  триста: 300,
  четыреста: 400,
  чотириста: 400,
  пятьсот: 500,
  пятсот: 500,
  шестьсот: 600,
  семьсот: 700,
  восемьсот: 800,
  девятьсот: 900,
  тысяча: 1000,
  тысячи: 1000,
  тысяч: 1000,
  тысячу: 1000,
  тыс: 1000,
  тисяча: 1000,
  тисячи: 1000,
  тисяч: 1000,
  тисячу: 1000,
  полторы: 1500,
  полтора: 1500,
  пивтори: 1500,
  thousand: 1000,
  hundred: 100,
};

const SPOKEN_MULTIPLIERS: Record<string, number> = {
  один: 1, одна: 1, одну: 1, одного: 1, одной: 1, one: 1,
  два: 2, две: 2, дви: 2, двух: 2, двох: 2, two: 2,
  три: 3, трех: 3, трьох: 3, three: 3,
  четыре: 4, чотири: 4, четырех: 4, чотирьох: 4, four: 4,
  пять: 5, пят: 5, пяти: 5, five: 5,
  шесть: 6, шисть: 6, шести: 6, six: 6,
  семь: 7, сим: 7, семи: 7, seven: 7,
  восемь: 8, висим: 8, восьми: 8, eight: 8,
  девять: 9, девят: 9, девяти: 9, nine: 9,
  десять: 10, десят: 10, десяти: 10, ten: 10,
  одиннадцать: 11, twelve: 12, двенадцать: 12,
  тринадцать: 13, четырнадцать: 14, пятнадцать: 15, пятнадцять: 15, пятнадцати: 15,
  шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19,
  двадцать: 20, двадцять: 20, двадцати: 20, twenty: 20,
  тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90,
};

/**
 * Converts spoken numbers in RU/UK/EN into digits:
 * "полторы тысячи" -> "1500", "двух тысяч" -> "2000", "пятнадцать тысяч" -> "15000", "3к" -> "3000".
 */
function expandSpokenNumbers(text: string): string {
  // Replace shorthand like "3к", "1.5k", "15к"
  let out = text.replace(/(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s*[кk](?![\p{L}\p{N}])/giu, (_, num) => {
    const val = Number(String(num).replace(',', '.'));
    return Number.isFinite(val) ? String(Math.round(val * 1000)) : _;
  });

  // Replace "<digits> тысяч/тысячи/тыс/thousand"
  out = out.replace(
    /(?<![\p{L}\p{N}])(\d+(?:[.,]\d+)?)\s+(?:тысяч[аиу]?|тыс|тисяч[аиу]?|thousand)(?![\p{L}\p{N}])/giu,
    (_, num) => {
      const val = Number(String(num).replace(',', '.'));
      return Number.isFinite(val) ? String(Math.round(val * 1000)) : _;
    }
  );

  // Replace "полторы/полтора тысячи" -> "1500"
  out = out.replace(
    /(?<![\p{L}\p{N}])(?:полторы|полтора|пивтори)\s+(?:тысяч[аиу]?|тыс|тисяч[аиу]?)(?![\p{L}\p{N}])/giu,
    '1500'
  );

  // Replace "<word-number> тысяч/тысячи" (e.g. "двух тысяч" -> "2000", "пятнадцать тысяч" -> "15000")
  const tokens = out.split(/\s+/);
  const rebuilt: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const next = tokens[i + 1] || '';
    const mult = SPOKEN_MULTIPLIERS[t];
    if (mult !== undefined && /^(?:тысяч[аиу]?|тыс|тисяч[аиу]?|thousand)$/iu.test(next)) {
      rebuilt.push(String(mult * 1000));
      i += 1;
      continue;
    }
    if (mult !== undefined && /^(?:сот|сотни|сотен|hundred)$/iu.test(next)) {
      rebuilt.push(String(mult * 100));
      i += 1;
      continue;
    }
    if (SPOKEN_NUMBER_WORDS[t] !== undefined) {
      rebuilt.push(String(SPOKEN_NUMBER_WORDS[t]));
      continue;
    }
    rebuilt.push(t);
  }

  return rebuilt.join(' ');
}

interface ParsedDescriptiveIntent {
  typeFilter: 'income' | 'expense' | null;
  sizeIntent: 'largest' | 'smallest' | null;
  minAmount: number | null;
  maxAmount: number | null;
  approxAmount: number | null;
  monthPart: 'start' | 'mid' | 'end' | null;
  weekdayFilter: number[] | null; // 0=Sun..6=Sat
  matchedConceptIds: string[];
  hasBroadConceptTrigger: boolean;
  broadQueryTokens: string[];
  residualTokens: string[];
  rawTokens: string[];
}

const WEEKDAY_TRIGGERS: Array<{ regex: RegExp; days: number[] }> = [
  { regex: /(?<![\p{L}\p{N}])(?:выходн\p{L}*|уикенд\p{L}*|вихидн\p{L}*|weekend\p{L}*)(?![\p{L}\p{N}])/iu, days: [0, 6] },
  { regex: /(?<![\p{L}\p{N}])(?:будн\p{L}*|weekday\p{L}*)(?![\p{L}\p{N}])/iu, days: [1, 2, 3, 4, 5] },
  { regex: /(?<![\p{L}\p{N}])(?:понедельник\p{L}*|понедилок|monday)(?![\p{L}\p{N}])/iu, days: [1] },
  { regex: /(?<![\p{L}\p{N}])(?:вторник\p{L}*|вивторок|tuesday)(?![\p{L}\p{N}])/iu, days: [2] },
  { regex: /(?<![\p{L}\p{N}])(?:сред[ауеы]|серед[ауи]|wednesday)(?![\p{L}\p{N}])/iu, days: [3] },
  { regex: /(?<![\p{L}\p{N}])(?:четверг\p{L}*|четвер|thursday)(?![\p{L}\p{N}])/iu, days: [4] },
  { regex: /(?<![\p{L}\p{N}])(?:пятниц\p{L}*|friday)(?![\p{L}\p{N}])/iu, days: [5] },
  { regex: /(?<![\p{L}\p{N}])(?:суббот\p{L}*|субот\p{L}*|saturday)(?![\p{L}\p{N}])/iu, days: [6] },
  { regex: /(?<![\p{L}\p{N}])(?:воскресен\p{L}*|недил\p{L}*|sunday)(?![\p{L}\p{N}])/iu, days: [0] },
];

function parseNumericComparison(token: string): { op: '>' | '>=' | '<' | '<='; value: number } | null {
  const m = token.match(/^(>=|<=|>|<)(\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const val = Number(m[2].replace(',', '.'));
  if (!Number.isFinite(val)) return null;
  return { op: m[1] as '>' | '>=' | '<' | '<=', value: val };
}

function tokenMatchesTriggerList(
  tok: string,
  tokPhonetic: string,
  triggers: string[],
  phoneticTriggers: string[],
  allowTypo: boolean
): boolean {
  for (let i = 0; i < triggers.length; i += 1) {
    const tr = triggers[i];
    if (tok === tr || (tr.length >= 4 && tok.startsWith(tr)) || (tok.length >= 4 && tr.startsWith(tok))) {
      return true;
    }
    if (allowTypo && tok.length >= 6 && tr.length >= 5) {
      const prefix = tok.slice(0, tr.length);
      if (boundedEditDistance(prefix, tr, 1) <= 1) return true;
    }
  }
  if (tokPhonetic.length >= 4) {
    for (let i = 0; i < phoneticTriggers.length; i += 1) {
      const tr = phoneticTriggers[i];
      if (tokPhonetic === tr || (tr.length >= 4 && tokPhonetic.startsWith(tr))) {
        return true;
      }
    }
  }
  return false;
}

function parseDescriptiveQuery(rawQuery: string): ParsedDescriptiveIntent {
  const normalizedBase = normalizeSearchText(rawQuery);
  const collapsed = normalizedBase.replace(/(\d)\s+(?=\d{3}(?![\p{L}\p{N}]))/gu, '$1');
  const expanded = expandSpokenNumbers(collapsed);

  let working = expanded;
  let typeFilter: 'income' | 'expense' | null = null;
  let sizeIntent: 'largest' | 'smallest' | null = null;
  let minAmount: number | null = null;
  let maxAmount: number | null = null;
  let approxAmount: number | null = null;
  let monthPart: 'start' | 'mid' | 'end' | null = null;
  let weekdayFilter: number[] | null = null;

  // 1. Range phrases: "от 1000 до 5000", "между 500 и 2000", "between 100 and 500"
  const rangeMatch = working.match(
    /(?<![\p{L}\p{N}])(?:от|вид|from|между|миж|between)\s+(\d+(?:[.,]\d+)?)\s+(?:до|и|та|to|and|-)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (rangeMatch) {
    const a = Number(rangeMatch[1].replace(',', '.'));
    const b = Number(rangeMatch[2].replace(',', '.'));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      minAmount = Math.min(a, b);
      maxAmount = Math.max(a, b);
      working = working.replace(rangeMatch[0], ' ');
    }
  }

  // 2. Approximate amount phrases: "около 2000", "примерно 500", "где-то 2000", "в районе 15000", "about 1000"
  const approxMatch = working.match(
    /(?<![\p{L}\p{N}])(?:около|примерно|приблизительно|где\s*то|где-то|порядка|в\s+районе|приблизно|близько|десь|about|around|roughly|approx)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (approxMatch) {
    const v = Number(approxMatch[1].replace(',', '.'));
    if (Number.isFinite(v) && v > 0) {
      approxAmount = v;
      working = working.replace(approxMatch[0], ' ');
    }
  }

  // 3. Spoken comparisons: "больше 5000", "дороже 2000", "меньше 1000", "дешевле 500", "до 1500", "от 3000"
  const gtMatch = working.match(
    /(?<![\p{L}\p{N}])(?:больше|свыше|дороже|крупнее|выше|бильше|дорожче|over|more\s+than|above|от)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (gtMatch && minAmount === null) {
    const v = Number(gtMatch[1].replace(',', '.'));
    if (Number.isFinite(v)) {
      minAmount = v;
      working = working.replace(gtMatch[0], ' ');
    }
  }

  const ltMatch = working.match(
    /(?<![\p{L}\p{N}])(?:меньше|дешевле|ниже|не\s+больше|не\s+дороже|менше|дешевше|under|less\s+than|below|до)\s+(\d+(?:[.,]\d+)?)(?![\p{L}\p{N}])/iu
  );
  if (ltMatch && maxAmount === null) {
    const v = Number(ltMatch[1].replace(',', '.'));
    if (Number.isFinite(v)) {
      maxAmount = v;
      working = working.replace(ltMatch[0], ' ');
    }
  }

  // 4. Relative size intent: largest / smallest
  if (
    /(?<![\p{L}\p{N}])(?:сам\p{L}*\s+больш\p{L}*|сам\p{L}*\s+крупн\p{L}*|сам\p{L}*\s+дорог\p{L}*|крупн\p{L}*|больш\p{L}*\s+(?:трат|расход|сумм|покуп|доход)|дорог\p{L}*|много\s+денег|найбильш\p{L}*|largest|biggest|highest|expensive|major)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    sizeIntent = 'largest';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:сам\p{L}*|больш\p{L}*|крупн\p{L}*|дорог\p{L}*|много|найбильш\p{L}*|largest|biggest|highest|expensive|major)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:сам\p{L}*\s+маленьк\p{L}*|сам\p{L}*\s+мелк\p{L}*|сам\p{L}*\s+дешев\p{L}*|мелк\p{L}*|дешев\p{L}*|недорог\p{L}*|копейк\p{L}*|найменш\p{L}*|smallest|cheapest|minor|tiny)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    sizeIntent = 'smallest';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:сам\p{L}*|маленьк\p{L}*|мелк\p{L}*|дешев\p{L}*|недорог\p{L}*|копейк\p{L}*|найменш\p{L}*|smallest|cheapest|minor|tiny)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 5. Income vs Expense intent
  const hasIncomeIntent = /(?<![\p{L}\p{N}])(?:доход\p{L}*|дохид\p{L}*|заработ\p{L}*|заробит\p{L}*|получил\p{L}*|пришл\p{L}*\s+деньг|поступлен\p{L}*|надходжен\p{L}*|income\p{L}*|earned|received|revenue)(?![\p{L}\p{N}])/iu.test(
    working
  );
  const hasExpenseIntent = /(?<![\p{L}\p{N}])(?:расход\p{L}*|витрат\p{L}*|трат\p{L}*|потратил\p{L}*|ушл\p{L}*\s+деньг|expense\p{L}*|spending|spent)(?![\p{L}\p{N}])/iu.test(
    working
  );
  if (hasIncomeIntent && !hasExpenseIntent) {
    typeFilter = 'income';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:доход\p{L}*|дохид\p{L}*|заработ\p{L}*|заробит\p{L}*|получил\p{L}*|поступлен\p{L}*|надходжен\p{L}*|income\p{L}*|earned|received|revenue)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (hasExpenseIntent && !hasIncomeIntent) {
    typeFilter = 'expense';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:расход\p{L}*|витрат\p{L}*|трат\p{L}*|потратил\p{L}*|expense\p{L}*|spending|spent)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 6. Part of month intent
  if (
    /(?<![\p{L}\p{N}])(?:начал\p{L}*\s+месяц\p{L}*|початк\p{L}*\s+мисяц\p{L}*|перв\p{L}*\s+числ\p{L}*|early\s+month|start\s+of\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'start';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:начал\p{L}*|початк\p{L}*|месяц\p{L}*|мисяц\p{L}*|перв\p{L}*|числ\p{L}*|early|start|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:середин\p{L}*\s+месяц\p{L}*|середин\p{L}*\s+мисяц\p{L}*|mid\s+month|middle\s+of\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'mid';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:середин\p{L}*|месяц\p{L}*|мисяц\p{L}*|mid|middle|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  } else if (
    /(?<![\p{L}\p{N}])(?:конц\p{L}*\s+месяц\p{L}*|конец\s+месяц\p{L}*|кинец\p{L}*\s+мисяц\p{L}*|последн\p{L}*\s+дн\p{L}*|end\s+of\s+month|late\s+month)(?![\p{L}\p{N}])/iu.test(
      working
    )
  ) {
    monthPart = 'end';
    working = working.replace(
      /(?<![\p{L}\p{N}])(?:конц\p{L}*|конец|кинец\p{L}*|месяц\p{L}*|мисяц\p{L}*|последн\p{L}*|дн\p{L}*|end|late|month)(?![\p{L}\p{N}])/giu,
      ' '
    );
  }

  // 7. Weekday / weekend intent
  for (const wd of WEEKDAY_TRIGGERS) {
    if (wd.regex.test(working)) {
      weekdayFilter = wd.days;
      working = working.replace(wd.regex, ' ');
      break;
    }
  }

  // 8. Tokenize remaining terms and detect semantic concepts (broad umbrella vs specific item/brand)
  const rawTokens = expanded.split(/\s+/).filter(Boolean);
  const workingTokens = working.split(/\s+/).filter(Boolean);

  const broadSetsPerToken: Set<string>[] = [];
  const specificConceptIds = new Set<string>();
  const broadQueryTokens: string[] = [];
  const specificQueryTokens: string[] = [];
  const residualTokens: string[] = [];

  for (const tok of workingTokens) {
    // Keep explicit operator tokens like ">10000"
    if (parseNumericComparison(tok)) {
      residualTokens.push(tok);
      continue;
    }
    if (CONVERSATIONAL_STOP_WORDS.has(tok)) continue;

    // Pure numbers always remain as residual tokens
    if (/^\d+(?:[.,]\d+)?$/.test(tok)) {
      residualTokens.push(tok);
      continue;
    }

    const tokPhonetic = toPhoneticKey(tok);
    const tokenBroadHits = new Set<string>();
    const tokenSpecificHits = new Set<string>();

    for (const group of SEMANTIC_CONCEPTS_INDEXED) {
      if (
        tokenMatchesTriggerList(tok, tokPhonetic, group.broadTriggers, group.broadPhoneticTriggers, true)
      ) {
        tokenBroadHits.add(group.id);
      } else if (
        tokenMatchesTriggerList(tok, tokPhonetic, group.specificTriggers, group.specificPhoneticTriggers, false)
      ) {
        tokenSpecificHits.add(group.id);
      }
    }

    if (tokenBroadHits.size > 0) {
      broadSetsPerToken.push(tokenBroadHits);
      broadQueryTokens.push(tok);
    } else if (tokenSpecificHits.size > 0) {
      tokenSpecificHits.forEach((id) => specificConceptIds.add(id));
      specificQueryTokens.push(tok);
    } else {
      residualTokens.push(tok);
    }
  }

  const hasBroadConceptTrigger = broadSetsPerToken.length > 0;
  let finalConceptIds: string[] = [];

  if (hasBroadConceptTrigger) {
    // When multiple broad triggers appear ("питание в кафе", "питание продукты"),
    // intersect them if non-empty so "питание в кафе" narrows to cafe_dining instead of widening;
    // otherwise union them ("продукты и транспорт").
    let narrowed = new Set(broadSetsPerToken[0]);
    for (let i = 1; i < broadSetsPerToken.length; i += 1) {
      const next = broadSetsPerToken[i];
      const inter = new Set([...narrowed].filter((id) => next.has(id)));
      narrowed = inter.size > 0 ? inter : new Set([...narrowed, ...next]);
    }
    finalConceptIds = Array.from(narrowed);

    // If the user combined a broad concept with a specific brand/item (e.g. "продукты в сильпо",
    // "питание хлеб", "вкусное поесть"), keep the specific token as a residual so strict match
    // narrows to that item/brand when present, while still falling back softly on vague phrases!
    for (const st of specificQueryTokens) {
      residualTokens.push(st);
    }
  } else if (specificConceptIds.size > 0) {
    finalConceptIds = Array.from(specificConceptIds);
  }

  return {
    typeFilter,
    sizeIntent,
    minAmount,
    maxAmount,
    approxAmount,
    monthPart,
    weekdayFilter,
    matchedConceptIds: finalConceptIds,
    hasBroadConceptTrigger,
    broadQueryTokens,
    residualTokens,
    rawTokens,
  };
}

interface SearchFields {
  fullText: string;
  words: string[];
  crossScript: CrossScriptIndex;
  conceptIds: Set<string>;
  origAmount: number;
  displayAmount: number;
  amountUAH: number;
  amountStrings: string[];
  dayOfMonth: number | null;
  dayOfWeek: number | null;
}

const txSearchFieldsCache = new WeakMap<Transaction, { sig: string; fields: SearchFields }>();

/**
 * Tags a transaction with all semantic concept domains it belongs to
 * (based strictly on title, utilityService, and localized category names — never typeHints).
 * Precomputed once per transaction and cached in `txSearchFieldsCache` for O(1) lookup per query.
 */
function computeTxConcepts(
  tx: Transaction,
  semanticText: string,
  categoryNormalized: string,
  semanticWords: string[],
  semanticPhoneticWords: string[]
): Set<string> {
  const matched = new Set<string>();

  for (let g = 0; g < SEMANTIC_CONCEPTS_INDEXED.length; g += 1) {
    const group = SEMANTIC_CONCEPTS_INDEXED[g];

    if (group.id === 'income_work' && tx.type === 'income') {
      matched.add(group.id);
      continue;
    }

    // 1. Direct category stem match (e.g. "🛒 Продукты" -> groceries, "☕ Кафе" -> cafe_dining)
    if (
      group.categoryStems &&
      group.categoryStems.some((cs) => categoryNormalized.includes(cs))
    ) {
      matched.add(group.id);
      continue;
    }

    // Prevent ambiguous item words from falsely matching unrelated explicit categories
    // (e.g. "Вода" in "💡 Коммуналка" or "Замена масла" in "🚗 Транспорт" must NOT match groceries)
    if (
      group.excludeCategoryStems &&
      group.excludeCategoryStems.some((ex) => categoryNormalized.includes(ex))
    ) {
      continue;
    }

    let hit = false;

    // 2. Whole-word & first-letter-bucketed prefix stem match
    for (let i = 0; i < semanticWords.length; i += 1) {
      const w = semanticWords[i];
      if (!w) continue;
      if (group.exactTargetSet.has(w)) {
        hit = true;
        break;
      }
      if (w.length >= 4) {
        const stems = group.prefixByFirstChar.get(w[0]);
        if (stems) {
          for (let j = 0; j < stems.length; j += 1) {
            if (w.startsWith(stems[j])) {
              hit = true;
              break;
            }
          }
          if (hit) break;
        }
      }
    }

    // 3. Multi-word phrase targets (e.g. "bolt food", "доставка еды", "сливочное масло")
    if (!hit && group.phraseTargets) {
      for (let i = 0; i < group.phraseTargets.length; i += 1) {
        if (semanticText.includes(group.phraseTargets[i])) {
          hit = true;
          break;
        }
      }
    }

    // 4. Cross-script phonetic exact match (e.g. "Sylpo" / "Kofe" / "Glovo")
    if (!hit && group.phoneticTargetSet.size > 0) {
      for (let i = 0; i < semanticPhoneticWords.length; i += 1) {
        const pw = semanticPhoneticWords[i];
        if (pw.length >= 4 && group.phoneticTargetSet.has(pw)) {
          hit = true;
          break;
        }
      }
    }

    if (hit) {
      matched.add(group.id);
    }
  }

  return matched;
}

const categorySearchMetaCache = new Map<
  string,
  { categoryRaw: string; categoryNormalized: string }
>();
const isoDayOfWeekCache = new Map<string, number>();

function getCategorySearchMeta(category: string, lang: LangCode): {
  categoryRaw: string;
  categoryNormalized: string;
} {
  const key = `${lang}|${category}`;
  const hit = categorySearchMetaCache.get(key);
  if (hit) return hit;
  const catRu = getCategoryDisplayName(category, 'ru');
  const catUk = getCategoryDisplayName(category, 'uk');
  const catEn = getCategoryDisplayName(category, 'en');
  const { label: catActive } = extractCategoryEmojiAndText(category, lang);
  const categoryRaw = `${category || ''} ${catActive} ${catRu} ${catUk} ${catEn}`;
  const meta = {
    categoryRaw,
    categoryNormalized: normalizeSearchText(categoryRaw),
  };
  if (categorySearchMetaCache.size > 400) {
    categorySearchMetaCache.clear();
  }
  categorySearchMetaCache.set(key, meta);
  return meta;
}

function getCachedSearchFields(
  tx: Transaction,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  contextSig: string
): SearchFields {
  const hit = txSearchFieldsCache.get(tx);
  if (hit && hit.sig === contextSig) {
    return hit.fields;
  }

  const { categoryRaw, categoryNormalized } = getCategorySearchMeta(tx.category, lang);

  const origAmount = Math.abs(Number(tx.amount) || 0);
  const amountUAH = txAmountUAH(tx, rates);
  const displayAmount = Math.abs(convertCurrency(amountUAH, 'UAH', displayCurrency, rates));

  const typeHints =
    tx.type === 'income'
      ? 'доход доходы дохід доходи поступление зарплата income plus +'
      : 'расход расходы витрата витрати трата траты покупка expense minus -';

  const currSymbol = getCurrencySymbol(tx.currency);
  const displaySymbol = getCurrencySymbol(displayCurrency);

  // Date variations: YYYY-MM-DD, DD.MM.YYYY, DD.MM (cached dayOfWeek per ISO date)
  const iso = tx.date || '';
  let dayOfMonth: number | null = null;
  let dayOfWeek: number | null = null;
  let dateAliases = iso;
  if (iso.length >= 10 && iso[4] === '-' && iso[7] === '-') {
    const yStr = iso.slice(0, 4);
    const mStr = iso.slice(5, 7);
    const dStr = iso.slice(8, 10);
    const y = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
      dayOfMonth = d;
      const dayKey = iso.slice(0, 10);
      const cachedDow = isoDayOfWeekCache.get(dayKey);
      if (cachedDow !== undefined) {
        dayOfWeek = cachedDow;
      } else {
        dayOfWeek = new Date(y, m - 1, d).getDay();
        if (isoDayOfWeekCache.size > 4000) isoDayOfWeekCache.clear();
        isoDayOfWeekCache.set(dayKey, dayOfWeek);
      }
      dateAliases = `${dayKey} ${dStr}.${mStr}.${yStr} ${dStr}.${mStr}`;
    }
  }

  const amountStrings = [
    String(Math.round(origAmount)),
    origAmount.toFixed(2).replace(/\.00$/, ''),
    String(Math.round(displayAmount)),
    displayAmount.toFixed(2).replace(/\.00$/, ''),
  ];

  const semanticRaw = `${tx.title || ''} ${tx.utilityService || ''} ${categoryRaw}`;
  const semanticText = normalizeSearchText(semanticRaw);
  const semanticWords = semanticText.split(/[\s.,/+\-]+/).filter(Boolean);

  // Build crossScript index strictly on meaningful user/category text (skipping repetitive typeHints/dates)
  // and reuse its phoneticWords directly for concept tagging (eliminates double phonetic pass!).
  const crossScript = buildCrossScriptIndex(semanticRaw);
  const conceptIds = computeTxConcepts(
    tx,
    semanticText,
    categoryNormalized,
    semanticWords,
    crossScript.phoneticWords
  );

  const rawCombined = `${semanticText} ${tx.currency} ${currSymbol} ${displayCurrency} ${displaySymbol} ${typeHints} ${dateAliases} ${amountStrings.join(' ')}`;
  const fullText = normalizeSearchText(rawCombined);
  const words = fullText.split(/[\s.,/+\-]+/).filter(Boolean);

  const fields: SearchFields = {
    fullText,
    words,
    crossScript,
    conceptIds,
    origAmount,
    displayAmount,
    amountUAH,
    amountStrings,
    dayOfMonth,
    dayOfWeek,
  };
  txSearchFieldsCache.set(tx, { sig: contextSig, fields });
  return fields;
}

function txMatchesConcept(fields: SearchFields, conceptId: string): boolean {
  return fields.conceptIds.has(conceptId);
}

function tokenMatchesFields(
  token: string,
  tokenVariants: QueryTokenVariants,
  fields: SearchFields
): boolean {
  const cmp = parseNumericComparison(token);
  if (cmp) {
    const check = (n: number) => {
      if (cmp.op === '>') return n > cmp.value;
      if (cmp.op === '>=') return n >= cmp.value;
      if (cmp.op === '<') return n < cmp.value;
      return n <= cmp.value;
    };
    return check(fields.origAmount) || check(fields.displayAmount);
  }

  const cleanNum = token.replace(',', '.');
  if (/^\d+(?:\.\d+)?$/.test(cleanNum)) {
    if (fields.amountStrings.some((s) => s.includes(cleanNum))) return true;
    if (fields.fullText.includes(cleanNum)) return true;
    return false;
  }

  if (fields.fullText.includes(token)) return true;
  if (fields.words.some((word) => tokenMatchesWord(token, word))) return true;
  return tokenMatchesCrossScriptIndex(tokenVariants, fields.crossScript);
}

// 1-slot query result cache so App.tsx (Hero totals) and OperationsTab.tsx (list view)
// never run the exact same search twice on the same keystroke.
let lastSearchCache: {
  transactions: Transaction[];
  rawQuery: string;
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  result: Transaction[];
} | null = null;

/**
 * Filters transactions (already scoped to the active calendar period) using BOTH:
 * 1) Precise multi-token, cross-script (Cyrillic <-> Latin), phonetic, keyboard-layout, typo-tolerant & numeric search;
 * 2) Semantic & conversational search ("расходы на питание" -> продукты + кафе + отдельные продукты питания,
 *    "на машину", "поесть вкусного", "самый большой расход", "примерно две тысячи", "в начале месяца", "на выходных").
 */
export function filterTransactionsBySearch(
  transactions: Transaction[],
  rawQuery: string,
  lang: LangCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates
): Transaction[] {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return transactions;

  if (
    lastSearchCache &&
    lastSearchCache.transactions === transactions &&
    lastSearchCache.rawQuery === rawQuery &&
    lastSearchCache.lang === lang &&
    lastSearchCache.displayCurrency === displayCurrency &&
    lastSearchCache.rates === rates
  ) {
    return lastSearchCache.result;
  }

  const contextSig = `${lang}|${displayCurrency}|${rates.USD}|${rates.EUR}|${rates.RUB}`;
  const intent = parseDescriptiveQuery(rawQuery);
  const residualPairs = intent.residualTokens.map((tok) => ({
    tok,
    variants: buildQueryTokenVariants(tok),
  }));
  const broadPairs = intent.broadQueryTokens.map((tok) => ({
    tok,
    variants: buildQueryTokenVariants(tok),
  }));

  // Sub-millisecond MiniSearch inverted-index prefilter for standard keyword/cross-script queries on large datasets.
  // Skips prefiltering when semantic concepts or pure numeric/date/size intents require scanning the full period pool.
  let scanTransactions = transactions;
  if (
    transactions.length >= 40 &&
    intent.matchedConceptIds.length === 0 &&
    intent.residualTokens.length > 0 &&
    !intent.sizeIntent
  ) {
    const candidates = queryMiniSearchCandidates(
      transactions,
      contextSig,
      (tx) => getCachedSearchFields(tx, lang, displayCurrency, rates, contextSig).fullText,
      intent.residualTokens
    );
    if (candidates && candidates.length > 0) {
      scanTransactions = candidates;
    }
  }

  const prepared = scanTransactions.map((tx) => ({
    tx,
    fields: getCachedSearchFields(tx, lang, displayCurrency, rates, contextSig),
  }));

  // Step 1: Apply explicit structured intents (type, range, approx amount, monthPart, weekday)
  let pool = prepared.filter(({ tx, fields }) => {
    if (intent.typeFilter && tx.type !== intent.typeFilter) return false;

    if (intent.minAmount !== null) {
      const ok = fields.origAmount >= intent.minAmount || fields.displayAmount >= intent.minAmount;
      if (!ok) return false;
    }
    if (intent.maxAmount !== null) {
      const ok = fields.origAmount <= intent.maxAmount || fields.displayAmount <= intent.maxAmount;
      if (!ok) return false;
    }
    if (intent.approxAmount !== null) {
      const lo = intent.approxAmount * 0.65;
      const hi = intent.approxAmount * 1.35;
      const ok =
        (fields.origAmount >= lo && fields.origAmount <= hi) ||
        (fields.displayAmount >= lo && fields.displayAmount <= hi);
      if (!ok) return false;
    }
    if (intent.monthPart && fields.dayOfMonth !== null) {
      if (intent.monthPart === 'start' && fields.dayOfMonth > 10) return false;
      if (intent.monthPart === 'mid' && (fields.dayOfMonth < 11 || fields.dayOfMonth > 20)) return false;
      if (intent.monthPart === 'end' && fields.dayOfMonth < 21) return false;
    }
    if (intent.weekdayFilter && fields.dayOfWeek !== null) {
      if (!intent.weekdayFilter.includes(fields.dayOfWeek)) return false;
    }

    return true;
  });

  // Step 2: Apply semantic concepts + residual keyword tokens
  const hasConcepts = intent.matchedConceptIds.length > 0;
  const hasResiduals = intent.residualTokens.length > 0;

  // Step 1b: If the user typed ONLY specific store/brand/item terms (e.g. "silpo", "okko", "спотифай", "хлеб")
  // WITHOUT a broad semantic umbrella trigger ("питание", "еда", "продукты", "транспорт", "здоровье"),
  // prefer direct/cross-script matches over broad semantic concept expansion so "silpo" returns
  // ONLY Silpo records instead of every grocery receipt.
  // Broad semantic queries ("расходы на питание", "продукты", "на машину") ALWAYS skip Step 1b
  // so they include ALL semantically related records even if one record literally contains the word "питание".
  const meaningfulTokens = intent.rawTokens.filter(
    (t) =>
      !CONVERSATIONAL_STOP_WORDS.has(t) &&
      !/^\d+(?:[.,]\d+)?$/.test(t) &&
      !parseNumericComparison(t)
  );
  if (
    hasConcepts &&
    !intent.hasBroadConceptTrigger &&
    !hasResiduals &&
    meaningfulTokens.length > 0 &&
    intent.minAmount === null &&
    intent.maxAmount === null &&
    intent.approxAmount === null &&
    !intent.sizeIntent &&
    !intent.monthPart &&
    !intent.weekdayFilter
  ) {
    const directPairs = meaningfulTokens.map((tok) => ({
      tok,
      variants: buildQueryTokenVariants(tok),
    }));
    const directMatches = pool.filter(({ fields }) =>
      directPairs.every(({ tok, variants }) => tokenMatchesFields(tok, variants, fields))
    );
    if (directMatches.length > 0) {
      const result = directMatches.map((p) => p.tx);
      lastSearchCache = { transactions, rawQuery, lang, displayCurrency, rates, result };
      return result;
    }
  }

  if (hasConcepts || hasResiduals) {
    const matchesSemanticOrDirectBroad = (fields: SearchFields) => {
      if (!hasConcepts) return true;
      if (intent.matchedConceptIds.some((cid) => txMatchesConcept(fields, cid))) return true;
      // Also include any transaction that directly contains the broad query term(s)
      // (e.g. a custom record titled "Питание" in "📦 Прочие расходы")
      if (
        intent.hasBroadConceptTrigger &&
        broadPairs.length > 0 &&
        broadPairs.every(({ tok, variants }) => tokenMatchesFields(tok, variants, fields))
      ) {
        return true;
      }
      return false;
    };

    // First try strict match: matches at least one detected concept (or direct broad word) AND all residual tokens
    const strictMatches = pool.filter(({ fields }) => {
      const conceptOk = matchesSemanticOrDirectBroad(fields);
      const residualsOk =
        !hasResiduals ||
        residualPairs.every(({ tok, variants }) => tokenMatchesFields(tok, variants, fields));
      return conceptOk && residualsOk;
    });

    if (strictMatches.length > 0) {
      pool = strictMatches;
    } else if (hasConcepts && hasResiduals) {
      // Soft descriptive fallback: in natural voice queries a user may add extra descriptive
      // words not present verbatim in the title — keep concept matches and rank by residual overlap
      const conceptOnly = pool
        .filter(({ fields }) => matchesSemanticOrDirectBroad(fields))
        .map((item) => {
          const residualHits = residualPairs.reduce(
            (acc, { tok, variants }) => acc + (tokenMatchesFields(tok, variants, item.fields) ? 1 : 0),
            0
          );
          return { item, score: 10 + residualHits };
        })
        .sort((a, b) => b.score - a.score);

      if (conceptOnly.length > 0) {
        pool = conceptOnly.map((x) => x.item);
      } else {
        pool = [];
      }
    } else if (residualPairs.length >= 2) {
      // Multi-word descriptive fallback without explicit concept: score partial word matches
      const scored = pool
        .map((item) => {
          const hits = residualPairs.reduce(
            (acc, { tok, variants }) => acc + (tokenMatchesFields(tok, variants, item.fields) ? 1 : 0),
            0
          );
          return { item, hits };
        })
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.hits - a.hits);

      const minRequired = Math.ceil(residualPairs.length * 0.5);
      pool = scored.filter((x) => x.hits >= minRequired).map((x) => x.item);
    } else {
      pool = [];
    }
  }

  // Step 3: Apply relative size intent ("самый большой расход" / "мелкие траты")
  if (intent.sizeIntent && pool.length > 1) {
    const sorted = [...pool].sort((a, b) =>
      intent.sizeIntent === 'largest'
        ? b.fields.amountUAH - a.fields.amountUAH
        : a.fields.amountUAH - b.fields.amountUAH
    );
    const keepCount = Math.max(1, Math.min(2, Math.ceil(sorted.length * 0.35)));
    pool = sorted.slice(0, keepCount);
  }

  const result = pool.map((p) => p.tx);
  lastSearchCache = {
    transactions,
    rawQuery,
    lang,
    displayCurrency,
    rates,
    result,
  };
  return result;
}
