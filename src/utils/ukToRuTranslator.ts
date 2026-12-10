/**
 * Automatic Ukrainian -> Russian translation for Monobank API statements
 * when the app is running in Russian (`lang === 'ru'`).
 *
 * Layer 1: Deterministic, instant, 100% offline banking/merchant/everyday phrase & word translator.
 * Layer 2: Best-effort online translation (cached, 2.5s timeout) for arbitrary free-form Ukrainian comments,
 * gracefully falling back to Layer 1 whenever offline or unavailable.
 */

const UK_UNIQUE_CHARS_RE = /[іїєґІЇЄҐ]/;
const CYRILLIC_RE = /[а-яА-ЯёЁіїєґІЇЄҐ]/;
const UK_APOSTROPHE_RE = /([бвгґджзклмнпрстфхцчшщБВГҐДЖЗКЛМНПРСТФХЦЧШЩ])['ʼ’]([яюєїЯЮЄЇ])/g;

const UK_MARKER_WORDS_RE =
  /(?<![а-яА-ЯёЁіїєґІЇЄҐ])(переказ|поповнення|зняття|виведення|кешбек|кешбеку|відсотк|картк|рахунк|кошт|повернення|скасування|частинами|комунальн|зарахування|готівк|послуг|товар|замовлення|подарунок|подарунк|квіти|одяг|взуття|ліки|лікар|лікарн|їж|їдальн|кав|хліб|м['ʼ’]яс|овоч|фрукт|пальн|проїзд|паркування|мийк|оренд|світл|опалення|зв['ʼ’]яз|квитк|нова пошта|укрпошта|укрзалізниця|сільпо|епіцентр|таврія|отримувач|від)(?![а-яА-ЯёЁіїєґІЇЄҐ])/iu;

function applyCasePattern(source: string, target: string): string {
  if (!source || !target) return target;
  const lettersOnly = source.replace(/[^а-яА-ЯёЁіїєґІЇЄҐa-zA-Z]/g, '');
  if (lettersOnly.length > 1 && lettersOnly === lettersOnly.toUpperCase()) {
    return target.toUpperCase();
  }
  const firstAlphaIdx = source.search(/[а-яА-ЯёЁіїєґІЇЄҐa-zA-Z]/);
  if (firstAlphaIdx >= 0) {
    const ch = source[firstAlphaIdx];
    if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) {
      return target.charAt(0).toUpperCase() + target.slice(1);
    }
  }
  return target;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Multi-word Monobank & Ukrainian banking/merchant phrases (ordered longest-first automatically)
const PHRASE_DICT: Array<[string, string]> = ([
  ['списання за покупку частинами', 'списание за покупку частями'],
  ['штраф за порушення пдр', 'штраф за нарушение ПДД'],
  ['поповнення через термінал', 'пополнение через терминал'],
  ['поповнення готівкою', 'пополнение наличными'],
  ['поповнення мобільного', 'пополнение мобильного'],
  ['поповнення телефону', 'пополнение телефона'],
  ['поповнення картки', 'пополнение карты'],
  ['поповнення рахунку', 'пополнение счёта'],
  ['переказ за реквізитами', 'перевод по реквизитам'],
  ['переказ на картку', 'перевод на карту'],
  ['переказ з картки', 'перевод с карты'],
  ['переказ на рахунок', 'перевод на счёт'],
  ['переказ з рахунку', 'перевод со счёта'],
  ['переказ на банку', 'перевод на банку'],
  ['переказ з банки', 'перевод с банки'],
  ['переказ коштів', 'перевод средств'],
  ['зняття з банки', 'снятие с банки'],
  ['розбиття банки', 'разбитие банки'],
  ['зняття готівки', 'снятие наличных'],
  ['виведення кешбеку', 'вывод кэшбэка'],
  ['нарахування кешбеку', 'начисление кэшбэка'],
  ['нарахування відсотків', 'начисление процентов'],
  ['відсотки за залишком', 'проценты по остатку'],
  ['списання відсотків', 'списание процентов'],
  ['комісія за переказ', 'комиссия за перевод'],
  ['комісія за зняття', 'комиссия за снятие'],
  ['комісія за обслуговування', 'комиссия за обслуживание'],
  ['повернення коштів', 'возврат средств'],
  ['повернення товару', 'возврат товара'],
  ['оплата частинами', 'оплата частями'],
  ['покупка частинами', 'покупка частями'],
  ['комунальні платежі', 'коммунальные платежи'],
  ['комунальні послуги', 'коммунальные услуги'],
  ['оплата комунальних', 'оплата коммунальных'],
  ['оплата проїзду', 'оплата проезда'],
  ['оплата паркування', 'оплата парковки'],
  ['зарахування зарплати', 'зачисление зарплаты'],
  ['зарахування коштів', 'зачисление средств'],
  ['списання коштів', 'списание средств'],
  ['власні кошти', 'личные средства'],
  ['кредитні кошти', 'кредитные средства'],
  ['єдиний податок', 'единый налог'],
  ['обмін валют', 'обмен валют'],
  ['купівля валюти', 'покупка валюты'],
  ['продаж валюти', 'продажа валюты'],
  ['доставка їжі', 'доставка еды'],
  ['аптека низьких цін', 'Аптека низких цен'],
  ['аптека доброго дня', 'Аптека Доброго Дня'],
  ['нова пошта', 'Новая почта'],
  ['київський метрополітен', 'Киевский метрополитен'],
  ['київ цифровий', 'Киев Цифровой'],
  ['оренда житла', 'аренда жилья'],
  ['оренда квартири', 'аренда квартиры'],
  ['мобільний звʼязок', 'мобильная связь'],
  ['мобільний зв\'язок', 'мобильная связь'],
  ['дитячий садок', 'детский сад'],
  ['день народження', 'день рождения'],
  ['таврія в', 'Таврия В'],
  ['велика кишеня', 'Велика Кишеня'],
  ['ашан україна', 'Ашан Украина'],
  ['чорна картка', 'чёрная карта'],
  ['біла картка', 'белая карта'],
  ['дитяча картка', 'детская карта'],
  ['рахунок фоп', 'счёт ФОП'],
  ['з картки', 'с карты'],
  ['на картку', 'на карту'],
  ['з рахунку', 'со счёта'],
  ['на рахунок', 'на счёт'],
  ['з банки', 'с банки'],
  ['на банку', 'на банку'],
  ['від:', 'От:'],
  ['отримувач:', 'Получатель:'],
] as Array<[string, string]>).sort((a, b) => b[0].length - a[0].length);

const WORD_DICT: Record<string, string> = {
  // Banking & transfers
  переказ: 'перевод',
  перекази: 'переводы',
  переказу: 'перевода',
  поповнення: 'пополнение',
  зняття: 'снятие',
  виведення: 'вывод',
  кешбек: 'кэшбэк',
  кешбеку: 'кэшбэка',
  відсотки: 'проценты',
  відсотків: 'процентов',
  відсоток: 'процент',
  комісія: 'комиссия',
  комісії: 'комиссии',
  повернення: 'возврат',
  скасування: 'отмена',
  частинами: 'частями',
  зарахування: 'зачисление',
  списання: 'списание',
  рахунок: 'счёт',
  рахунку: 'счёта',
  рахунки: 'счета',
  картка: 'карта',
  картки: 'карты',
  картку: 'карту',
  карткою: 'картой',
  кошти: 'средства',
  коштів: 'средств',
  готівка: 'наличные',
  готівки: 'наличных',
  готівкою: 'наличными',
  послуга: 'услуга',
  послуги: 'услуги',
  послуг: 'услуг',
  товари: 'товары',
  товарів: 'товаров',
  замовлення: 'заказ',
  знижка: 'скидка',
  чайові: 'чаевые',
  податок: 'налог',
  податки: 'налоги',
  податків: 'налогов',
  страхування: 'страхование',
  благодійність: 'благотворительность',
  допомога: 'помощь',
  підписка: 'подписка',
  підписки: 'подписки',
  позика: 'займ',
  борг: 'долг',
  премія: 'премия',
  зарплати: 'зарплаты',
  зарплатня: 'зарплата',
  отримувач: 'получатель',
  відправник: 'отправитель',
  передоплата: 'предоплата',
  квитанція: 'квитанция',
  термінал: 'терминал',
  обмін: 'обмен',
  купівля: 'покупка',
  продаж: 'продажа',
  валюти: 'валюты',
  валют: 'валют',
  єсв: 'ЕСВ',

  // Merchants & services
  сільпо: 'Сильпо',
  епіцентр: 'Эпицентр',
  укрзалізниця: 'Укрзализныця',
  укрпошта: 'Укрпочта',
  київстар: 'Киевстар',
  комфі: 'Комфи',
  пошта: 'почта',
  супермаркет: 'супермаркет',
  гіпермаркет: 'гипермаркет',
  крамниця: 'магазин',

  // Food & cafe
  продукти: 'продукты',
  продуктів: 'продуктов',
  овочі: 'овощи',
  фрукти: 'фрукты',
  'мʼясо': 'мясо',
  "м'ясо": 'мясо',
  хліб: 'хлеб',
  кава: 'кофе',
  кави: 'кофе',
  'кавʼярня': 'кофейня',
  "кав'ярня": 'кофейня',
  їжа: 'еда',
  їжі: 'еды',
  їдальня: 'столовая',
  обід: 'обед',
  сніданок: 'завтрак',
  вечеря: 'ужин',
  піца: 'пицца',
  суші: 'суши',
  випічка: 'выпечка',
  солодощі: 'сладости',
  напої: 'напитки',

  // Transport
  пальне: 'топливо',
  пального: 'топлива',
  таксі: 'такси',
  проїзд: 'проезд',
  проїзду: 'проезда',
  паркування: 'парковка',
  мийка: 'мойка',
  автомийка: 'автомойка',
  квиток: 'билет',
  квитки: 'билеты',
  квитків: 'билетов',
  потяг: 'поезд',
  автобус: 'автобус',
  залізниця: 'железная дорога',
  шиномонтаж: 'шиномонтаж',

  // Housing & utilities
  житло: 'жильё',
  житла: 'жилья',
  оренда: 'аренда',
  оренди: 'аренды',
  комуналка: 'коммуналка',
  комунальні: 'коммунальные',
  комунальних: 'коммунальных',
  електроенергія: 'электроэнергия',
  електроенергію: 'электроэнергию',
  світло: 'свет',
  опалення: 'отопление',
  водопостачання: 'водоснабжение',
  інтернет: 'интернет',
  меблі: 'мебель',
  ремонт: 'ремонт',
  додому: 'домой',
  вдома: 'дома',
  гроші: 'деньги',
  грошей: 'денег',
  дякую: 'спасибо',
  мамі: 'маме',
  татові: 'папе',
  дітям: 'детям',
  дитині: 'ребёнку',
  побутова: 'бытовая',
  побутові: 'бытовые',

  // Health
  здоровʼя: 'здоровье',
  "здоров'я": 'здоровье',
  ліки: 'лекарства',
  ліків: 'лекарств',
  лікар: 'врач',
  лікаря: 'врача',
  лікарня: 'больница',
  лікарні: 'больницы',
  клініка: 'клиника',
  клініки: 'клиники',
  стоматологія: 'стоматология',
  стоматолог: 'стоматолог',
  аналізи: 'анализы',
  аналізів: 'анализов',
  вітаміни: 'витамины',
  медицина: 'медицина',
  медичні: 'медицинские',
  медичний: 'медицинский',
  лабораторія: 'лаборатория',

  // Fun, gifts, shopping, lifestyle
  розваги: 'развлечения',
  кіно: 'кино',
  кінотеатр: 'кинотеатр',
  фітнес: 'фитнес',
  подарунок: 'подарок',
  подарунки: 'подарки',
  подарунків: 'подарков',
  квіти: 'цветы',
  квітів: 'цветов',
  одяг: 'одежда',
  одягу: 'одежды',
  взуття: 'обувь',
  перукарня: 'парикмахерская',
  навчання: 'обучение',
  дитячий: 'детский',
  дитячі: 'детские',
  тварини: 'животные',
  тварин: 'животных',
  книги: 'книги',
  книгарня: 'книжный магазин',
  техніка: 'техника',
  електроніка: 'электроника',

  // Ukrainian cities & regions
  київ: 'Киев',
  києва: 'Киева',
  львів: 'Львов',
  львова: 'Львова',
  харків: 'Харьков',
  харкова: 'Харькова',
  одеса: 'Одесса',
  одеси: 'Одессы',
  дніпро: 'Днепр',
  дніпра: 'Днепра',
  запоріжжя: 'Запорожье',
  вінниця: 'Винница',
  чернігів: 'Чернигов',
  черкаси: 'Черкассы',
  суми: 'Сумы',
  рівне: 'Ровно',
  'івано-франківськ': 'Ивано-Франковск',
  тернопіль: 'Тернополь',
  хмельницький: 'Хмельницкий',
  миколаїв: 'Николаев',
  чернівці: 'Черновцы',
  луцьк: 'Луцк',
  кропивницький: 'Кропивницкий',
  україна: 'Украина',
  україни: 'Украины',

  // Common Ukrainian connectors (only applied when text looks Ukrainian)
  від: 'от',
  та: 'и',
  або: 'или',
  після: 'после',
  між: 'между',
  більше: 'больше',
  менше: 'меньше',
  новий: 'новый',
  нова: 'новая',
  нове: 'новое',
  нові: 'новые',
  інші: 'прочие',
  інше: 'прочее',
  місяць: 'месяц',
  місяці: 'месяцы',
  рік: 'год',
  тиждень: 'неделя',
  сьогодні: 'сегодня',
  вчора: 'вчера',
  завтра: 'завтра',
  суботу: 'субботу',
  неділю: 'воскресенье',
  понеділок: 'понедельник',
  вівторок: 'вторник',
  середу: 'среду',
  четвер: 'четверг',
  'пʼятницю': 'пятницу',
  "п'ятницю": 'пятницу',
};

const COMPILED_PHRASES: Array<{ re: RegExp; replacement: string }> = PHRASE_DICT.map(
  ([uk, ru]) => ({
    re: new RegExp(`(?<![а-яА-ЯёЁіїєґІЇЄҐ])${escapeRegExp(uk)}(?![а-яА-ЯёЁіїєґІЇЄҐ])`, 'giu'),
    replacement: ru,
  })
);

export function looksLikeUkrainianText(text: string): boolean {
  if (!text || !CYRILLIC_RE.test(text)) return false;
  return (
    UK_UNIQUE_CHARS_RE.test(text) ||
    UK_APOSTROPHE_RE.test(text) ||
    UK_MARKER_WORDS_RE.test(text)
  );
}

function normalizeRemainingUkrainianChars(word: string): string {
  if (!UK_UNIQUE_CHARS_RE.test(word) && !UK_APOSTROPHE_RE.test(word)) {
    return word;
  }
  let out = word.replace(UK_APOSTROPHE_RE, (_m, cons: string, vowel: string) => {
    const lowV = vowel.toLowerCase();
    // Preserve Russian spelling like мясо vs подъезд (hard sign mainly after prefixes ending in д/т/з/с/б)
    const hardPrefix = /[дтзсбДТЗСБ]/.test(cons) && word.length >= 5;
    const mappedV = lowV === 'є' ? (vowel === 'Є' ? 'Е' : 'е') : lowV === 'ї' ? (vowel === 'Ї' ? 'И' : 'и') : vowel;
    return hardPrefix ? `${cons}ъ${mappedV}` : `${cons}${mappedV}`;
  });
  out = out
    .replace(/Ї/g, 'И')
    .replace(/ї/g, 'и')
    .replace(/І/g, 'И')
    .replace(/і/g, 'и')
    .replace(/Є/g, 'Е')
    .replace(/є/g, 'е')
    .replace(/Ґ/g, 'Г')
    .replace(/ґ/g, 'г');
  return out;
}

/**
 * Synchronous, offline-safe Ukrainian -> Russian translator for Monobank operation titles & comments.
 * Preserves Latin brand names and casing.
 */
export function translateUkrainianToRussianLocal(input: string): string {
  const raw = String(input || '');
  if (!raw.trim() || !CYRILLIC_RE.test(raw)) return raw;

  const isUk = looksLikeUkrainianText(raw);
  let out = raw;

  // 1. Replace known multi-word Monobank & Ukrainian phrases first
  for (const { re, replacement } of COMPILED_PHRASES) {
    out = out.replace(re, (match) => applyCasePattern(match, replacement));
  }

  // 2. Replace known single words (including hyphenated compounds & words with apostrophes)
  out = out.replace(/[а-яА-ЯёЁіїєґІЇЄҐ]+(?:['ʼ’-][а-яА-ЯёЁіїєґІЇЄҐ]+)*/gu, (token) => {
    const lower = token.toLowerCase();
    const direct = WORD_DICT[lower];
    if (direct) {
      // Only translate ambiguous short connectors like "та"/"від" if sentence has Ukrainian markers
      if ((lower === 'та' || lower === 'від') && !isUk) {
        return token;
      }
      return applyCasePattern(token, direct);
    }
    if (UK_UNIQUE_CHARS_RE.test(token) || UK_APOSTROPHE_RE.test(token)) {
      return normalizeRemainingUkrainianChars(token);
    }
    return token;
  });

  return out;
}

const onlineTranslationCache = new Map<string, string>();

/**
 * Checks whether a string likely needs online translation beyond our offline banking dictionary
 * (e.g. a multi-word free-form Ukrainian comment that still contains Ukrainian words/letters).
 */
function shouldTryOnlineTranslation(original: string, localTranslated: string): boolean {
  if (!original || !looksLikeUkrainianText(original)) return false;
  // If the original still had unique Ukrainian letters that weren't dictionary-matched cleanly,
  // or is a longer multi-word Ukrainian comment, online uk->ru can produce even more natural Russian.
  const words = original.trim().split(/\s+/).filter((w) => CYRILLIC_RE.test(w));
  if (words.length >= 3) return true;
  // If local translation only performed raw character substitution on an unknown Ukrainian word
  const unknownUkWord = original
    .split(/[\s,.;:!?()·/]+/)
    .some((tok) => {
      const low = tok.toLowerCase();
      return (UK_UNIQUE_CHARS_RE.test(tok) || UK_APOSTROPHE_RE.test(tok)) && !WORD_DICT[low];
    });
  return unknownUkWord || localTranslated === original;
}

async function fetchGoogleTranslateUkToRu(batch: string[], timeoutMs = 2500): Promise<string[] | null> {
  if (typeof fetch !== 'function' || batch.length === 0) return null;
  const separator = '\n⟪NM⟫\n';
  const joined = batch.join(separator);
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=uk&tl=ru&dt=t&q=${encodeURIComponent(joined)}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const combined = (data[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');
    const parts = combined.split(/\s*⟪NM⟫\s*/);
    if (parts.length !== batch.length) return null;
    return parts.map((p) => p.trim());
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Best-effort async batch translation from Ukrainian to Russian for Monobank statements.
 * Uses local dictionary first, optionally refines free-form Ukrainian texts via online uk->ru
 * with a fast timeout and cache, and always guarantees a clean Russian result even offline.
 */
export async function translateUkrainianBatchToRussian(
  texts: string[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const toFetch: string[] = [];
  const seenFetch = new Set<string>();

  for (const raw of texts) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const cached = onlineTranslationCache.get(clean);
    if (cached) {
      result.set(clean, cached);
      continue;
    }
    const local = translateUkrainianToRussianLocal(clean);
    result.set(clean, local);

    if (shouldTryOnlineTranslation(clean, local) && !seenFetch.has(clean)) {
      seenFetch.add(clean);
      toFetch.push(clean);
    }
  }

  // Batch into small chunks (max 18 items per request, max 2 requests) to stay fast & responsive
  const chunks: string[][] = [];
  for (let i = 0; i < Math.min(toFetch.length, 36); i += 18) {
    chunks.push(toFetch.slice(i, i + 18));
  }

  for (const chunk of chunks) {
    const translated = await fetchGoogleTranslateUkToRu(chunk);
    if (!translated) break; // Offline or blocked -> keep instant local translations
    chunk.forEach((orig, idx) => {
      const online = translated[idx];
      if (online && online.length > 0) {
        // Run local cleanup on top in case any Ukrainian glyph survived
        const polished = UK_UNIQUE_CHARS_RE.test(online)
          ? translateUkrainianToRussianLocal(online)
          : online;
        onlineTranslationCache.set(orig, polished);
        result.set(orig, polished);
      }
    });
  }

  return result;
}
