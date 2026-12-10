import type { LangCode, UiStyle } from '../types';
import type { HoldReactionStyle } from './turnMath';

export type CreatureMoodTone =
  | 'gothic_strict'
  | 'gothic_contrast'
  | 'minimal'
  | 'glass'
  | 'neomorph'
  | 'organic'
  | 'base';

export type BaseReactionStyle = 'playful' | 'shy' | 'acrobatic' | 'affectionate' | 'sparkle';

export type ReactionSpeechMap = Record<BaseReactionStyle, Record<LangCode, string>>;

/**
 * Resolves the behavioral & visual tone of a creature within the active UI style.
 * Gothic creatures default to deadpan, strict "Wednesday" composure — with
 * `gothic_skeleton_pup` serving as the dryly endearing contrast exception.
 */
export function getCreatureMoodTone(kind: string, uiStyle?: UiStyle): CreatureMoodTone {
  if (kind === 'gothic_skeleton_pup') return 'gothic_contrast';
  if (kind.startsWith('gothic_') || uiStyle === 'gothic') return 'gothic_strict';
  if (uiStyle === 'minimal' || kind.startsWith('minimal_') || kind === 'pixar_astro_bot' || kind === 'pikachu_cyber') {
    return 'minimal';
  }
  if (uiStyle === 'glass' || kind.startsWith('sea_') || kind === 'glass_jellyfish' || kind === 'pixar_cloud_sprite') {
    return 'glass';
  }
  if (uiStyle === 'neomorph' || kind.startsWith('neo_') || kind === 'pixar_chubby_cat' || kind === 'disney_bunny') {
    return 'neomorph';
  }
  if (uiStyle === 'organic' || kind.startsWith('organic_') || kind === 'pixar_hedgehog' || kind === 'pikachu_leaf') {
    return 'organic';
  }
  return 'base';
}

/**
 * Style-specific overrides for creatures shared across two UI themes
 * so their personality always matches the active style.
 */
export const STYLE_SCOPED_SPEECH: Record<string, ReactionSpeechMap> = {
  'minimal:disney_owl': {
    playful: {
      ru: 'Наблюдение завершено. Лишний шум исключён. 🦉',
      uk: 'Спостереження завершено. Зайвий шум виключено. 🦉',
      en: 'Observation complete. Excess noise removed. 🦉',
    },
    affectionate: {
      ru: 'Чёткий баланс достоин тихого одобрения. ✦',
      uk: 'Чіткий баланс вартий тихого схвалення. ✦',
      en: 'Clean balance earns a quiet nod. ✦',
    },
    acrobatic: {
      ru: 'Траектория идеальна. Ноль лишних движений. 📐',
      uk: 'Траєкторія ідеальна. Нуль зайвих рухів. 📐',
      en: 'Optimal flight path. Zero wasted motion. 📐',
    },
    shy: {
      ru: 'Режим тишины. Фокус на главном. ▫️',
      uk: 'Режим тиші. Фокус на головному. ▫️',
      en: 'Quiet mode. Focus on essentials. ▫️',
    },
    sparkle: {
      ru: 'Ясный взгляд — чистые цифры. ✧',
      uk: 'Ясний погляд — чисті цифри. ✧',
      en: 'Sharp eyes, clean numbers. ✧',
    },
  },
  'organic:disney_owl': {
    playful: {
      ru: 'Угу! Ночной ветер шепчет, что бюджет в ладу с природой. 🦉',
      uk: 'Угу! Нічний вітер шепоче, що бюджет у ладі з природою. 🦉',
      en: 'Hoo! The night breeze says your budget is in harmony. 🦉',
    },
    affectionate: {
      ru: 'Укрываю твои планы тёплым крылом старого дуба. 🌿',
      uk: 'Вкриваю твої плани теплим крилом старого дуба. 🌿',
      en: 'Sheltering your plans beneath an old oak wing. 🌿',
    },
    acrobatic: {
      ru: 'Бесшумный круг над мшистой поляной! 🍃',
      uk: 'Безшумне коло над моховитою галявиною! 🍃',
      en: 'A silent sweep over the mossy glade! 🍃',
    },
    shy: {
      ru: 'Прищурилась среди ветвей и слушаю шелест листьев… 🍂',
      uk: 'Примружилася серед гілок і слухаю шелест листя… 🍂',
      en: 'Blinking softly in the branches, listening to the leaves… 🍂',
    },
    sparkle: {
      ru: 'Лунная роса и лесная мудрость на твоей стороне. ✨',
      uk: 'Місячна роса й лісова мудрість на твоєму боці. ✨',
      en: 'Moonlit dew and woodland wisdom on your side. ✨',
    },
  },
  'base:pikachu_spark': {
    playful: {
      ru: 'Пика-заряд! Энергии хватит на все цели! ⚡',
      uk: 'Піка-заряд! Енергії вистачить на всі цілі! ⚡',
      en: 'Spark boost! Full energy for every goal! ⚡',
    },
    affectionate: {
      ru: 'Тёплая искорка дружбы — держи пять! 💛',
      uk: 'Тепла іскорка дружби — дай пʼять! 💛',
      en: 'A warm spark of friendship — high five! 💛',
    },
    acrobatic: {
      ru: 'Молниеносный прыжок и сальто в воздухе! ⚡',
      uk: 'Блискавичний стрибок і сальто в повітрі! ⚡',
      en: 'Lightning hop and mid-air flip! ⚡',
    },
    shy: {
      ru: 'Щёчки искрятся от смущения… хи-хи! ⚡',
      uk: 'Щічки іскряться від зніяковіння… хі-хі! ⚡',
      en: 'Cheeks sparking with a shy grin… ⚡',
    },
    sparkle: {
      ru: 'Максимум вольт в копилку настроения! ✨',
      uk: 'Максимум вольт у скарбничку настрою! ✨',
      en: 'Maximum voltage for good vibes! ✨',
    },
  },
  'neomorph:pikachu_spark': {
    playful: {
      ru: 'Мягкий уютный разряд — как тёплый плед! 🧸',
      uk: 'Мʼякий затишний розряд — мов теплий плед! 🧸',
      en: 'A soft cozy static pop — like a warm blanket! 🧸',
    },
    affectionate: {
      ru: 'Обнимашки с плюшевой искоркой комфорта! 🧡',
      uk: 'Обіймашки з плюшевою іскоркою комфорту! 🧡',
      en: 'Plush hugs with a gentle warm glow! 🧡',
    },
    acrobatic: {
      ru: 'Пружинистый мягкий прыжок на подушку! ☁️',
      uk: 'Пружний мʼякий стрибок на подушку! ☁️',
      en: 'A bouncy cushioned tumble! ☁️',
    },
    shy: {
      ru: 'Свернулся тёплым комочком и тихо потрескиваю… ✨',
      uk: 'Згорнувся теплим клубочком і тихо потріскую… ✨',
      en: 'Curled into a warm puff, softly crackling… ✨',
    },
    sparkle: {
      ru: 'Спокойный тёплый свет без суеты. 🕯️',
      uk: 'Спокійне тепле світло без метушні. 🕯️',
      en: 'Soft ambient warmth, zero rush. 🕯️',
    },
  },
};

/**
 * Individualized, species- and theme-authentic reactions for all 25 unique NeuroMint creatures.
 */
export const CREATURE_INDIVIDUAL_SPEECH: Record<string, ReactionSpeechMap> = {
  // ========================== BASE / STANDARD ==========================
  pixar_fox: {
    playful: {
      ru: 'Хитрый рыжий вираж! Ни одна копейка не ускользнёт! 🦊',
      uk: 'Хитрий рудий віраж! Жодна копійка не втече! 🦊',
      en: 'Clever fox dash! Not a single coin slips past! 🦊',
    },
    affectionate: {
      ru: 'Пушистый хвост машет только для своих! 🧡',
      uk: 'Пухнастий хвіст махає лише для своїх! 🧡',
      en: 'Fluffy tail wags only for my favorite human! 🧡',
    },
    acrobatic: {
      ru: 'Лисий прыжок через осенний ветер! 🍂',
      uk: 'Лисячий стрибок крізь осінній вітер! 🍂',
      en: 'Fox leap right through the autumn breeze! 🍂',
    },
    shy: {
      ru: 'Прикрыл носик белым кончиком хвоста… 🦊',
      uk: 'Прикрив носик білим кінчиком хвоста… 🦊',
      en: 'Tucking my nose behind my white-tipped tail… 🦊',
    },
    sparkle: {
      ru: 'Острый нюх на выгодные решения! ✨',
      uk: 'Гострий нюх на вигідні рішення! ✨',
      en: 'Sharp nose for smart choices! ✨',
    },
  },
  base_corgi: {
    playful: {
      ru: 'Гав! Весёлый тыгыдык по солнечному парку! 🐶',
      uk: 'Гав! Веселий тигидик сонячним парком! 🐶',
      en: 'Woof! Full-speed corgi zoomies in the park! 🐶',
    },
    affectionate: {
      ru: 'Виляю хвостиком-пуговкой и шлю обнимашки! 💛',
      uk: 'Виляю хвостиком-ґудзиком і шлю обіймашки! 💛',
      en: 'Wiggling my nub tail at maximum love! 💛',
    },
    acrobatic: {
      ru: 'Короткие лапки — чемпионский прыжок! 🐾',
      uk: 'Короткі лапки — чемпіонський стрибок! 🐾',
      en: 'Short legs, championship leap! 🐾',
    },
    shy: {
      ru: 'Прижал ушки-локаторы… а вкусняшка будет? 🦴',
      uk: 'Притис вушка-локатори… а смаколик буде? 🦴',
      en: 'Radar ears down… is there a treat in the budget? 🦴',
    },
    sparkle: {
      ru: 'Солнечный настрой и 100% верности! ✨',
      uk: 'Сонячний настрій і 100% вірності! ✨',
      en: 'Pure sunshine and 100% loyalty! ✨',
    },
  },
  base_red_panda: {
    playful: {
      ru: 'Поднимаю лапки вверх! Смотри, какой я грозный и пушистый! 🐾',
      uk: 'Підіймаю лапки вгору! Дивись, який я грізний і пухнастий! 🐾',
      en: 'Paws up! Behold my fierce fluffy stance! 🐾',
    },
    affectionate: {
      ru: 'Делюсь самой свежей веточкой бамбука! 🎋',
      uk: 'Ділюся найсвіжішою гілочкою бамбука! 🎋',
      en: 'Sharing my freshest bamboo shoot with you! 🎋',
    },
    acrobatic: {
      ru: 'Кувырок с полосатым хвостом наперевес! 🌀',
      uk: 'Перекид із смугастим хвостом напереваги! 🌀',
      en: 'Ring-tailed somersault through the grove! 🌀',
    },
    shy: {
      ru: 'Прячу мордочку в полосатом хвосте… 🍁',
      uk: 'Ховаю мордочку у смугастому хвості… 🍁',
      en: 'Hiding my muzzle in my striped tail… 🍁',
    },
    sparkle: {
      ru: 'Спокойный ритм и бамбуковое равновесие! ✨',
      uk: 'Спокійний ритм і бамбукова рівновага! ✨',
      en: 'Calm rhythm and bamboo balance! ✨',
    },
  },
  disney_fawn: {
    playful: {
      ru: 'Лёгкий бег по росистой поляне! 🦌',
      uk: 'Легкий біг росистою галявиною! 🦌',
      en: 'Light-footed trot across the dewy meadow! 🦌',
    },
    affectionate: {
      ru: 'Тихонько тянусь носиком к твоей ладони. 💚',
      uk: 'Тихенько тягнуся носиком до твоєї долоні. 💚',
      en: 'Gently nudging your palm with my nose. 💚',
    },
    acrobatic: {
      ru: 'Грациозный прыжок над луговыми цветами! 🌸',
      uk: 'Граційний стрибок над луговими квітами! 🌸',
      en: 'Graceful bound over the wildflowers! 🌸',
    },
    shy: {
      ru: 'Замер в траве и прислушиваюсь ушками… 🌿',
      uk: 'Завмер у траві й прислухаюся вушками… 🌿',
      en: 'Frozen in the grass, ears listening softly… 🌿',
    },
    sparkle: {
      ru: 'Пятнышки на спинке ловят солнечные лучи! ✨',
      uk: 'Цятки на спинці ловлять сонячні промені! ✨',
      en: 'Sunbeams dancing on my speckled coat! ✨',
    },
  },
  pikachu_spark: {
    playful: {
      ru: 'Пика-заряд! Энергии хватит на все цели! ⚡',
      uk: 'Піка-заряд! Енергії вистачить на всі цілі! ⚡',
      en: 'Spark boost! Full energy for every goal! ⚡',
    },
    affectionate: {
      ru: 'Тёплая искорка дружбы — держи пять! 💛',
      uk: 'Тепла іскорка дружби — дай пʼять! 💛',
      en: 'A warm spark of friendship — high five! 💛',
    },
    acrobatic: {
      ru: 'Молниеносный прыжок и сальто в воздухе! ⚡',
      uk: 'Блискавичний стрибок і сальто в повітрі! ⚡',
      en: 'Lightning hop and mid-air flip! ⚡',
    },
    shy: {
      ru: 'Щёчки искрятся от смущения… хи-хи! ⚡',
      uk: 'Щічки іскряться від зніяковіння… хі-хі! ⚡',
      en: 'Cheeks sparking with a shy grin… ⚡',
    },
    sparkle: {
      ru: 'Максимум вольт в копилку настроения! ✨',
      uk: 'Максимум вольт у скарбничку настрою! ✨',
      en: 'Maximum voltage for good vibes! ✨',
    },
  },

  // ========================== MINIMAL ==========================
  pixar_astro_bot: {
    playful: {
      ru: 'Импульс принят. Орбитальный манёвр выполнен точно. 🤖',
      uk: 'Імпульс прийнято. Орбітальний маневр виконано точно. 🤖',
      en: 'Input logged. Orbital maneuver executed cleanly. 🤖',
    },
    affectionate: {
      ru: 'Диагностика: владелец в приоритете. Статус — отлично. 🔹',
      uk: 'Діагностика: власник у пріоритеті. Статус — відмінно. 🔹',
      en: 'Diagnostic: user prioritized. Status optimal. 🔹',
    },
    acrobatic: {
      ru: 'Поворот на 360°. Отклонение: 0.00%. 🛰️',
      uk: 'Оберт на 360°. Відхилення: 0.00%. 🛰️',
      en: '360° vector spin. Drift: 0.00%. 🛰️',
    },
    shy: {
      ru: 'Снижаю яркость визора. Энергосбережение активно. ▫️',
      uk: 'Знижую яскравість візора. Енергозбереження активне. ▫️',
      en: 'Dimming visor. Low-power standby engaged. ▫️',
    },
    sparkle: {
      ru: 'Телеметрия стабильна. Финансы в чистой орбите. ✦',
      uk: 'Телеметрія стабільна. Фінанси на чистій орбіті. ✦',
      en: 'Telemetry nominal. Finances in clean orbit. ✦',
    },
  },
  minimal_origami_crane: {
    playful: {
      ru: 'Один чистый сгиб — и ветер несёт вперёд. 🕊️',
      uk: 'Один чистий згин — і вітер несе вперед. 🕊️',
      en: 'One clean fold, and the breeze carries it forward. 🕊️',
    },
    affectionate: {
      ru: 'Бумажный журавлик хранит тихое пожелание достатка. 🤍',
      uk: 'Паперовий журавлик береже тихе побажання достатку. 🤍',
      en: 'A folded crane carries a quiet wish for abundance. 🤍',
    },
    acrobatic: {
      ru: 'Безупречная симметрия крыла на вираже. 📐',
      uk: 'Бездоганна симетрія крила на віражі. 📐',
      en: 'Crisp wing symmetry through the turn. 📐',
    },
    shy: {
      ru: 'Замираю на рассвете. Ни одной лишней линии. ▫️',
      uk: 'Завмираю на світанку. Жодної зайвої лінії. ▫️',
      en: 'Still at dawn. Not a single wasted crease. ▫️',
    },
    sparkle: {
      ru: 'Простота формы. Ясность бюджета. ✧',
      uk: 'Простота форми. Ясність бюджету. ✧',
      en: 'Clarity of form. Clarity of budget. ✧',
    },
  },
  minimal_arctic_fox: {
    playful: {
      ru: 'Бесшумный шаг по чистому насту. ❄️',
      uk: 'Безшумний крок чистим снігом. ❄️',
      en: 'Silent stride across fresh snow. ❄️',
    },
    affectionate: {
      ru: 'Холодный ветер снаружи, спокойное тепло внутри. 🤍',
      uk: 'Холодний вітер зовні, спокійне тепло всередині. 🤍',
      en: 'Crisp frost outside, calm warmth within. 🤍',
    },
    acrobatic: {
      ru: 'Точный нордический прыжок — след почти не виден. ❄️',
      uk: 'Точний нордичний стрибок — сліду майже не видно. ❄️',
      en: 'Clean Nordic leap — barely a track left behind. ❄️',
    },
    shy: {
      ru: 'Сливаюсь со снегом. Лишние слова не нужны. ▫️',
      uk: 'Зливаюся зі снігом. Зайві слова не потрібні. ▫️',
      en: 'Blending into the snow. No excess words needed. ▫️',
    },
    sparkle: {
      ru: 'Северное сияние любит дисциплину. ✦',
      uk: 'Північне сяйво любить дисципліну. ✦',
      en: 'The aurora favors quiet discipline. ✦',
    },
  },
  pikachu_cyber: {
    playful: {
      ru: 'Пинг 1 мс. Сетка чиста, сигнал чёткий. ⚡',
      uk: 'Пінг 1 мс. Сітка чиста, сигнал чіткий. ⚡',
      en: 'Ping 1ms. Grid clean, signal sharp. ⚡',
    },
    affectionate: {
      ru: 'Контакт подтверждён. Сбой в бюджете не обнаружен. 🔹',
      uk: 'Контакт підтверджено. Збоїв у бюджеті не виявлено. 🔹',
      en: 'Link verified. Zero budget anomalies found. 🔹',
    },
    acrobatic: {
      ru: 'Кибер-переворот без потери кадров. 🔷',
      uk: 'Кібер-переворот без втрати кадрів. 🔷',
      en: 'Cyber flip with zero frame drop. 🔷',
    },
    shy: {
      ru: 'Скрываю протокол. Приватный режим включён. ▫️',
      uk: 'Приховую протокол. Приватний режим увімкнено. ▫️',
      en: 'Masking protocol. Stealth mode active. ▫️',
    },
    sparkle: {
      ru: 'Неоновый импульс откалиброван до пикселя. ✦',
      uk: 'Неоновий імпульс відкалібровано до пікселя. ✦',
      en: 'Neon pulse calibrated to the pixel. ✦',
    },
  },
  disney_owl: {
    playful: {
      ru: 'Угу! Ночной ветер шепчет, что бюджет в ладу с природой. 🦉',
      uk: 'Угу! Нічний вітер шепоче, що бюджет у ладі з природою. 🦉',
      en: 'Hoo! The night breeze says your budget is in harmony. 🦉',
    },
    affectionate: {
      ru: 'Укрываю твои планы тёплым крылом. 🌿',
      uk: 'Вкриваю твої плани теплим крилом. 🌿',
      en: 'Sheltering your plans beneath a calm wing. 🌿',
    },
    acrobatic: {
      ru: 'Бесшумный вираж в ночной тишине! 🌙',
      uk: 'Безшумний віраж у нічній тиші! 🌙',
      en: 'A silent sweep through the night sky! 🌙',
    },
    shy: {
      ru: 'Тихо прищурилась среди ветвей… 🦉',
      uk: 'Тихо примружилася серед гілок… 🦉',
      en: 'Blinking softly among the branches… 🦉',
    },
    sparkle: {
      ru: 'Ясный ночной взгляд видит каждую деталь. ✨',
      uk: 'Ясний нічний погляд бачить кожну деталь. ✨',
      en: 'Sharp night vision catches every detail. ✨',
    },
  },

  // ========================== LIQUID GLASS ==========================
  sea_fish: {
    playful: {
      ru: 'Ловлю хрустальные пузырьки на вираже! 🫧',
      uk: 'Ловлю кришталеві бульбашки на віражі! 🫧',
      en: 'Chasing crystal bubbles through the turn! 🫧',
    },
    affectionate: {
      ru: 'Подплываю к самому стеклу поздороваться! 💙',
      uk: 'Підпливаю до самого скла привітатися! 💙',
      en: 'Gliding right up to the glass to say hello! 💙',
    },
    acrobatic: {
      ru: 'Водная бочка в солнечном луче! 🌊',
      uk: 'Водна бочка у сонячному промені! 🌊',
      en: 'Barrel roll through a sunbeam! 🌊',
    },
    shy: {
      ru: 'Ой, щекотно прозрачным плавникам… 🫧',
      uk: 'Ой, лоскотно прозорим плавцям… 🫧',
      en: 'Tickles my translucent fins… 🫧',
    },
    sparkle: {
      ru: 'Пускаю переливающиеся колечки света! ✨',
      uk: 'Пускаю переливчасті кільця світла! ✨',
      en: 'Blowing shimmering rings of light! ✨',
    },
  },
  glass_jellyfish: {
    playful: {
      ru: 'Плыву, преломляя свет в хрустальном куполе! 🪼',
      uk: 'Пливу, заломлюючи світло у кришталевому куполі! 🪼',
      en: 'Drifting as prisms dance across my crystal bell! 🪼',
    },
    affectionate: {
      ru: 'Дарит тебе мягкое бирюзовое спокойствие. 💙',
      uk: 'Дарую тобі мʼякий бірюзовий спокій. 💙',
      en: 'Sending you a serene turquoise glow. 💙',
    },
    acrobatic: {
      ru: 'Невесомый танец стеклянных лент! 🌀',
      uk: 'Невагомий танець скляних стрічок! 🌀',
      en: 'Weightless ribbon waltz in deep water! 🌀',
    },
    shy: {
      ru: 'Тихо мерцаю в глубине, как лунная капля… ✨',
      uk: 'Тихо мерехчу в глибині, мов місячна крапля… ✨',
      en: 'Pulsing softly like a moonlit droplet… ✨',
    },
    sparkle: {
      ru: 'Радужные блики разливаются по всей лагуне! 🌈',
      uk: 'Райдужні відблиски розливаються по всій лагуні! 🌈',
      en: 'Prismatic ripples glowing across the lagoon! 🌈',
    },
  },
  sea_squid: {
    playful: {
      ru: 'Реактивный рывок и щекотка щупальцами! 🐙',
      uk: 'Реактивний ривок і лоскотання щупальцями! 🐙',
      en: 'Jet dash and playful tentacle flourish! 🐙',
    },
    affectionate: {
      ru: 'Восемь прозрачных обнимашек за один миг! 💜',
      uk: 'Вісім прозорих обіймашок за одну мить! 💜',
      en: 'Eight shimmering hugs all at once! 💜',
    },
    acrobatic: {
      ru: 'Вихрь неоновых щупалец в потоке воды! 🌀',
      uk: 'Вихор неонових щупалець у потоці води! 🌀',
      en: 'Luminous tentacle spiral in the current! 🌀',
    },
    shy: {
      ru: 'Прячу глазки в сиреневой дымке… 💜',
      uk: 'Ховаю очі у бузковому серпанку… 💜',
      en: 'Shyly tucked inside a violet shimmer… 💜',
    },
    sparkle: {
      ru: 'Включаю глубинное биолюминесцентное шоу! ✨',
      uk: 'Вмикаю глибинне біолюмінесцентне шоу! ✨',
      en: 'Full bioluminescent prism show engaged! ✨',
    },
  },
  sea_moray: {
    playful: {
      ru: 'Изумрудной лентой скольжу за твоим касанием! 〰️',
      uk: 'Смарагдовою стрічкою ковзаю за твоїм дотиком! 〰️',
      en: 'Weaving an emerald ribbon around your touch! 〰️',
    },
    affectionate: {
      ru: 'Благородный поклон хранительницы рифа. 💚',
      uk: 'Шляхетний уклін хранительки рифу. 💚',
      en: 'A graceful nod from the reef guardian. 💚',
    },
    acrobatic: {
      ru: 'Гладкая восьмёрка сквозь коралловый свет! 🌀',
      uk: 'Гладка вісімка крізь коралове світло! 🌀',
      en: 'Silky figure-eight through coral sunbeams! 🌀',
    },
    shy: {
      ru: 'Свернулась изумрудным кольцом среди водорослей… 🌿',
      uk: 'Згорнулася смарагдовим кільцем серед водоростей… 🌿',
      en: 'Coiling quietly among the kelp fronds… 🌿',
    },
    sparkle: {
      ru: 'Чешуя вспыхивает золотыми бликами воды! ✨',
      uk: 'Луска спалахує золотими відблисками води! ✨',
      en: 'Scales catching liquid gold caustics! ✨',
    },
  },
  sea_mermaid: {
    playful: {
      ru: 'Наперегонки с волной по жемчужному рифу! 🐚',
      uk: 'Наввипередки з хвилею перлинним рифом! 🐚',
      en: 'Racing the tide across the pearl reef! 🐚',
    },
    affectionate: {
      ru: 'Воздушный поцелуй из хрустальной лагуны! 💖',
      uk: 'Повітряний поцілунок із кришталевої лагуни! 💖',
      en: 'Sending a shimmering kiss from the lagoon! 💖',
    },
    acrobatic: {
      ru: 'Грациозный пируэт бирюзовым хвостом! 🌊',
      uk: 'Граційний пірует бірюзовим хвостом! 🌊',
      en: 'Graceful turquoise fluke pirouette! 🌊',
    },
    shy: {
      ru: 'Застенчиво улыбаюсь сквозь вуаль пузырьков… 🌸',
      uk: 'Соромʼязливо усміхаюся крізь вуаль бульбашок… 🌸',
      en: 'A gentle smile behind a veil of bubbles… 🌸',
    },
    sparkle: {
      ru: 'Жемчужное сияние притягивает удачу! ✨',
      uk: 'Перлинне сяйво притягує удачу! ✨',
      en: 'Pearl luminescence drawing good fortune! ✨',
    },
  },
  pixar_cloud_sprite: {
    playful: {
      ru: 'Подпрыгиваю по прозрачным воздушным волнам! ☁️',
      uk: 'Підстрибую прозорими повітряними хвилями! ☁️',
      en: 'Bouncing lightly across crystal air currents! ☁️',
    },
    affectionate: {
      ru: 'Лёгкое облачное объятие для светлого дня! 🩵',
      uk: 'Легкі хмарні обійми для світлого дня! 🩵',
      en: 'A feather-light cloud hug for a bright day! 🩵',
    },
    acrobatic: {
      ru: 'Кружусь в небесной призме с нимбом из звёзд! 🌀',
      uk: 'Кружляю в небесній призмі з німбом із зірок! 🌀',
      en: 'Twirling in a sky prism with my starlight halo! 🌀',
    },
    shy: {
      ru: 'Растворяюсь в мягком утреннем тумане… ☁️',
      uk: 'Розчиняюся в мʼякому ранковому тумані… ☁️',
      en: 'Drifting softly into morning mist… ☁️',
    },
    sparkle: {
      ru: 'Небесные блики озаряют твои мечты! ✨',
      uk: 'Небесні відблиски осяюють твої мрії! ✨',
      en: 'Skyline sparkles lighting up your dreams! ✨',
    },
  },

  // ========================== NEOMORPH ==========================
  pixar_chubby_cat: {
    playful: {
      ru: 'Лапкой лениво трогаю воздух… ну ладно, чуть-чуть поиграем. 🐱',
      uk: 'Лапкою ліниво торкаюся повітря… ну добре, трохи пограємось. 🐱',
      en: 'One lazy paw swipe… fine, a tiny bit of play. 🐱',
    },
    affectionate: {
      ru: 'Мур-р-р… включаю самый мягкий плюшевый трактор! 🧡',
      uk: 'Мур-р-р… вмикаю наймʼякший плюшевий трактор! 🧡',
      en: 'Purrrr… plush comfort engine at full cozy! 🧡',
    },
    acrobatic: {
      ru: 'Перекат булочкой с боку на бок — максимум спорта на сегодня! 🥐',
      uk: 'Перекат булочкою з боку на бік — максимум спорту на сьогодні! 🥐',
      en: 'Full loaf roll — that covers cardio for today! 🥐',
    },
    shy: {
      ru: 'Уткнулся носиком в тёплую подушку и дремлю… 😴',
      uk: 'Уткнувся носиком у теплу подушку й дрімаю… 😴',
      en: 'Tucked my nose into a warm cushion for a nap… 😴',
    },
    sparkle: {
      ru: 'Когда бюджет спокоен — спится особенно сладко. ✨',
      uk: 'Коли бюджет спокійний — спиться особливо солодко. ✨',
      en: 'A calm budget makes for the sweetest naps. ✨',
    },
  },
  neo_koala: {
    playful: {
      ru: 'Медленно жую эвкалипт… это и есть мой ритм жизни. 🐨',
      uk: 'Повільно жую евкаліпт… це і є мій ритм життя. 🐨',
      en: 'Slowly munching eucalyptus… peak cozy pace. 🐨',
    },
    affectionate: {
      ru: 'Самые мягкие бархатные обнимашки без спешки. 🌿',
      uk: 'Наймʼякші оксамитові обіймашки без поспіху. 🌿',
      en: 'Slowest, softest velvet koala hugs. 🌿',
    },
    acrobatic: {
      ru: 'Осторожный перекат по ветке… уф, пора отдохнуть! 🐨',
      uk: 'Обережний перекат по гілці… уф, час відпочити! 🐨',
      en: 'One gentle branch roll… whew, nap time! 🐨',
    },
    shy: {
      ru: 'Спрятал носик за листиком и тихо соплю… 🍃',
      uk: 'Сховав носик за листочком і тихо сопу… 🍃',
      en: 'Hiding behind my eucalyptus leaf… 🍃',
    },
    sparkle: {
      ru: 'Никакой паники — всё идёт плавно и мягко. ✨',
      uk: 'Жодної паніки — усе йде плавно та мʼяко. ✨',
      en: 'Zero stress — smooth, gentle progress. ✨',
    },
  },
  neo_shiba: {
    playful: {
      ru: 'Хитрый взгляд сибы: «Такая экономия. Очень умный.» 🐕',
      uk: 'Хитрий погляд сіби: «Така економія. Дуже розумно.» 🐕',
      en: 'Classic Shiba side-eye: “Much savings. Very smart.” 🐕',
    },
    affectionate: {
      ru: 'Хвостик-бублик вертится, но делаю вид, что я важный! 🧡',
      uk: 'Хвостик-бублик крутиться, але вдаю, що я поважний! 🧡',
      en: 'Donut tail wagging, pretending to stay dignified! 🧡',
    },
    acrobatic: {
      ru: 'Бодрый мягкий прыжок гордого сиба-ину! 🐾',
      uk: 'Бадьорий мʼякий стрибок гордого сіба-іну! 🐾',
      en: 'Proud, bouncy Shiba hop! 🐾',
    },
    shy: {
      ru: 'Отворачиваю мордочку с независимым видом… но жду поглаживаний. 🐕',
      uk: 'Відвертаю мордочку з незалежним виглядом… але чекаю погладжувань. 🐕',
      en: 'Looking away proudly… still waiting for pets. 🐕',
    },
    sparkle: {
      ru: 'Плюшевый стиль, твёрдый баланс — одобрено сибой! ✨',
      uk: 'Плюшевий стиль, твердий баланс — схвалено сібою! ✨',
      en: 'Soft tactile style, solid balance — Shiba approved! ✨',
    },
  },
  disney_bunny: {
    playful: {
      ru: 'Прыг-скок! Пушистые ушки ловят хорошее настроение! 🐰',
      uk: 'Стриб-скок! Пухнасті вушка ловлять гарний настрій! 🐰',
      en: 'Hop-hop! Soft ears catching cozy vibes! 🐰',
    },
    affectionate: {
      ru: 'Нежный тычок розовым носиком! 💖',
      uk: 'Ніжний дотик рожевим носиком! 💖',
      en: 'A gentle pink-nose boop! 💖',
    },
    acrobatic: {
      ru: 'Высокий мягкий прыжок и хлопок ушками! 🌸',
      uk: 'Високий мʼякий стрибок і плеск вушками! 🌸',
      en: 'High plush bounce with a happy ear-flop! 🌸',
    },
    shy: {
      ru: 'Прикрыл глазки длинными бархатными ушками… 🐰',
      uk: 'Прикрив оченята довгими оксамитовими вушками… 🐰',
      en: 'Peeking from behind my velvet ears… 🐰',
    },
    sparkle: {
      ru: 'Мягкий уют и нежные искорки комфорта! ✨',
      uk: 'Мʼякий затишок і ніжні іскорки комфорту! ✨',
      en: 'Soft coziness and gentle sparks of joy! ✨',
    },
  },

  // ========================== ORGANIC ==========================
  pixar_hedgehog: {
    playful: {
      ru: 'Фыр-фыр! Несу осенний листочек на иголках! 🦔',
      uk: 'Фир-фир! Несу осінній листочок на голках! 🦔',
      en: 'Sniff-sniff! Carrying an autumn leaf on my quills! 🦔',
    },
    affectionate: {
      ru: 'Убираю колючки, чтобы ты мог погладить! 🧡',
      uk: 'Прибираю колючки, щоб ти міг погладити! 🧡',
      en: 'Softening my quills just for you! 🧡',
    },
    acrobatic: {
      ru: 'Колючий кувырок по мягкому лесному мху! 🍂',
      uk: 'Колючий перекид мʼяким лісовим мохом! 🍂',
      en: 'Spiky tumble across the forest moss! 🍂',
    },
    shy: {
      ru: 'Свернулся клубочком и выглядываю носиком… 🦔',
      uk: 'Згорнувся клубочком і визираю носиком… 🦔',
      en: 'Curled into a ball, peeking with my button nose… 🦔',
    },
    sparkle: {
      ru: 'Иголки сияют тёплым осенним золотом! ✨',
      uk: 'Голки сяють теплим осіннім золотом! ✨',
      en: 'Quills glowing in warm autumn gold! ✨',
    },
  },
  organic_squirrel: {
    playful: {
      ru: 'Мой золотой жёлудь в надёжных лапках! 🐿️',
      uk: 'Мій золотий жолудь у надійних лапках! 🐿️',
      en: 'My golden acorn is safe in my paws! 🐿️',
    },
    affectionate: {
      ru: 'Делюсь отборным орешком на финансовую удачу! 🌰',
      uk: 'Ділюся добірним горішком на фінансову удачу! 🌰',
      en: 'Sharing a prize acorn for financial luck! 🌰',
    },
    acrobatic: {
      ru: 'Ловкий прыжок с ветки на ветку — запасы растут! 🍂',
      uk: 'Спритний стрибок із гілки на гілку — запаси ростуть! 🍂',
      en: 'Nimble leap branch to branch — savings growing! 🍂',
    },
    shy: {
      ru: 'Спряталась за пушистым хвостом и пересчитываю орехи… 🍁',
      uk: 'Сховалася за пухнастим хвостом і перераховую горіхи… 🍁',
      en: 'Behind my fluffy tail, counting winter acorns… 🍁',
    },
    sparkle: {
      ru: 'Осенний бюджет копится, как золотые жёлуди! ✨',
      uk: 'Осінній бюджет збирається, мов золоті жолуді! ✨',
      en: 'Building reserves, one golden acorn at a time! ✨',
    },
  },
  organic_frog: {
    playful: {
      ru: 'Ква-ква! Тихий всплеск по глади пруда! 🐸',
      uk: 'Ква-ква! Тихий сплеск по гладі ставу! 🐸',
      en: 'Ribbit! Gentle ripple across the lily pond! 🐸',
    },
    affectionate: {
      ru: 'Уступаю тебе самую солнечную кувшинку! 🪷',
      uk: 'Поступаюся тобі найсонячнішим лататтям! 🪷',
      en: 'Saving you the sunniest lily pad! 🪷',
    },
    acrobatic: {
      ru: 'Дальний прыжок с листа на лист — без единой брызги! 💧',
      uk: 'Далекий стрибок із листа на лист — без жодної бризки! 💧',
      en: 'Long leap pad to pad — barely a splash! 💧',
    },
    shy: {
      ru: 'Слушаю летний дождик под большим листом… 🌧️',
      uk: 'Слухаю літній дощик під великим листком… 🌧️',
      en: 'Listening to warm rain under a broad leaf… 🌧️',
    },
    sparkle: {
      ru: 'Спокойствие пруда — лучший советник для кошелька. ✨',
      uk: 'Спокій ставу — найкращий порадник для гаманця. ✨',
      en: 'Pond stillness makes the wisest money choices. ✨',
    },
  },
  pikachu_leaf: {
    playful: {
      ru: 'Вихрь свежих листочков и аромат луговых трав! 🌿',
      uk: 'Вихор свіжих листочків і аромат лугових трав! 🌿',
      en: 'Swirl of fresh leaves and wildflower breeze! 🌿',
    },
    affectionate: {
      ru: 'Тёплый солнечный лучик сквозь зелёную крону! 🌱',
      uk: 'Теплий сонячний промінчик крізь зелену крону! 🌱',
      en: 'Warm dappled sunlight through the green canopy! 🌱',
    },
    acrobatic: {
      ru: 'Лёгкий кувырок по мягкому клеверу! 🍀',
      uk: 'Легкий перекид по мʼякій конюшині! 🍀',
      en: 'Breezy tumble across soft clover! 🍀',
    },
    shy: {
      ru: 'Шуршу веточкой на макушке и стесняюсь… 🍃',
      uk: 'Шурхочу гілочкою на маківці й соромлюся… 🍃',
      en: 'Rustling my little leaf sprout shyly… 🍃',
    },
    sparkle: {
      ru: 'Твои накопления прорастают, как весенний сад! ✨',
      uk: 'Твої заощадження проростають, мов весняний сад! ✨',
      en: 'Your savings are blooming like a spring garden! ✨',
    },
  },

  // ========================== GOTHIC ("Wednesday" strict/grim + 1 contrast exception!) ==========================
  gothic_vampire_bat: {
    playful: {
      ru: 'Развлечения? Предпочитаю тишину склепа и строгий учёт. 🦇',
      uk: 'Розваги? Віддаю перевагу тиші склепу й суворому обліку. 🦇',
      en: 'Amusement? I prefer crypt silence and strict accounting. 🦇',
    },
    affectionate: {
      ru: 'Не прикасайся к плащу. Моё одобрение исключительно молчаливо. 🖤',
      uk: 'Не торкайся плаща. Моє схвалення виключно мовчазне. 🖤',
      en: 'Do not touch the cape. My approval is strictly silent. 🖤',
    },
    acrobatic: {
      ru: 'Безупречный вираж в абсолютной тьме. Без аплодисментов. 🌑',
      uk: 'Бездоганний віраж в абсолютній темряві. Без оплесків. 🌑',
      en: 'A flawless dive into pure shadow. Hold the applause. 🌑',
    },
    shy: {
      ru: 'Слишком светло. Задёрни шторы немедленно. 🕯️',
      uk: 'Надто світло. Засмикни штори негайно. 🕯️',
      en: 'Far too bright. Draw the curtains immediately. 🕯️',
    },
    sparkle: {
      ru: 'Блеск допустим лишь на старом серебре и лунной тени. 🗡️',
      uk: 'Блиск доречний лише на старому сріблі й місячній тіні. 🗡️',
      en: 'Shine is acceptable only on old silver and moonlight. 🗡️',
    },
  },
  gothic_raven: {
    playful: {
      ru: 'Ворон не играет. Ворон фиксирует каждую твою трату. 🐦‍⬛',
      uk: 'Ворон не грається. Ворон фіксує кожну твою витрату. 🐦‍⬛',
      en: 'A raven does not play. A raven audits every coin. 🐦‍⬛',
    },
    affectionate: {
      ru: 'Любопытно. Ты решил, что сумел приручить тень. 🖤',
      uk: 'Цікаво. Ти вирішив, що зумів приручити тінь. 🖤',
      en: 'Fascinating. You think you have tamed a shadow. 🖤',
    },
    acrobatic: {
      ru: 'Никогда больше — особенно импульсивным покупкам. 👑',
      uk: 'Ніколи більше — особливо імпульсивним покупкам. 👑',
      en: 'Nevermore — especially to impulsive spending. 👑',
    },
    shy: {
      ru: 'Тишина красноречивее улыбок. Соблюдай порядок. 🌑',
      uk: 'Тиша красномовніша за усмішки. Дотримуйся порядку. 🌑',
      en: 'Silence speaks sharper than smiles. Keep order. 🌑',
    },
    sparkle: {
      ru: 'Золото тускнеет. Холодный расчёт вечен. 🕯️',
      uk: 'Золото тьмяніє. Холодний розрахунок вічний. 🕯️',
      en: 'Gold tarnishes. Cold discipline endures. 🕯️',
    },
  },
  gothic_moth: {
    playful: {
      ru: 'Мои крылья созданы для ночного дозора, а не для игр. 🦋',
      uk: 'Мої крила створені для нічної варти, а не для ігор. 🦋',
      en: 'These wings are built for night watch, not games. 🦋',
    },
    affectionate: {
      ru: 'Холодное уважение — предел моих эмоций. 🖤',
      uk: 'Холодна повага — межа моїх емоцій. 🖤',
      en: 'Frosty respect is the upper limit of my warmth. 🖤',
    },
    acrobatic: {
      ru: 'Полёт у самого пламени красив, но требует выдержки. 🕯️',
      uk: 'Політ біля самого полумʼя красивий, але вимагає витримки. 🕯️',
      en: 'Circling the flame is elegant, yet demands restraint. 🕯️',
    },
    shy: {
      ru: 'Уйди в тень. Лунная пыльца не терпит суеты. 🌙',
      uk: 'Відійди в тінь. Місячний пилок не терпить метушні. 🌙',
      en: 'Step into shadow. Lunar dust abhors commotion. 🌙',
    },
    sparkle: {
      ru: 'Мрачное мерцание куда благороднее яркого веселья. ✦',
      uk: 'Похмуре мерехтіння значно шляхетніше за галасливі веселощі. ✦',
      en: 'Somber luminescence outclasses cheerful glitter. ✦',
    },
  },
  gothic_black_cat: {
    playful: {
      ru: 'Я не стану гоняться за пальцем. Я выше этого. 🐈‍⬛',
      uk: 'Я не ганятимуся за пальцем. Я вище цього. 🐈‍⬛',
      en: 'I will not chase your finger. It is beneath me. 🐈‍⬛',
    },
    affectionate: {
      ru: 'Мурлыканье отменено. Просто созерцай моё величие. 🖤',
      uk: 'Муркотіння скасовано. Просто споглядай мою велич. 🖤',
      en: 'Purring is canceled. Simply admire my composure. 🖤',
    },
    acrobatic: {
      ru: 'Безупречная осанка не нуждается в твоём восторге. 🌙',
      uk: 'Бездоганна постава не потребує твого захвату. 🌙',
      en: 'Immaculate poise requires none of your enthusiasm. 🌙',
    },
    shy: {
      ru: 'Отвернись. У меня по расписанию мрачное уединение. 🕯️',
      uk: 'Відвернись. У мене за розкладом похмуре усамітнення. 🕯️',
      en: 'Look away. My scheduled brooding hour has begun. 🕯️',
    },
    sparkle: {
      ru: 'Твой баланс под моим суровым золотым взглядом. ✦',
      uk: 'Твій баланс під моїм суворим золотим поглядом. ✦',
      en: 'Your balance remains under my severe golden gaze. ✦',
    },
  },
  // Contrast exception inside Gothic: tries very hard to be brooding & macabre,
  // yet slips into deadpan, dryly endearing graveyard-puppy loyalty!
  gothic_skeleton_pup: {
    playful: {
      ru: 'Громыхаю рёбрами строго по уставу склепа… ладно, чуть-чуть рад. 🦴',
      uk: 'Гримлю ребрами суворо за статутом склепу… гаразд, трохи радий. 🦴',
      en: 'Rattling my ribs strictly per crypt code… alright, mildly pleased. 🦴',
    },
    affectionate: {
      ru: 'Я суровый страж тьмы… но эту старинную косточку принёс тебе. 🖤',
      uk: 'Я суворий вартовий темряви… але цю старовинну кісточку приніс тобі. 🖤',
      en: 'I am a grim hound of darkness… yet I fetched this vintage bone for you. 🖤',
    },
    acrobatic: {
      ru: 'Кувырок без единой мышцы. Не улыбайся — это серьёзный ритуал. 💀',
      uk: 'Перекид без жодного мʼяза. Не усміхайся — це серйозний ритуал. 💀',
      en: 'A somersault with zero muscles. Do not smile — this is solemn. 💀',
    },
    shy: {
      ru: 'Ой, выронил ребро. Сделай вид, что ничего не видел. 🦴',
      uk: 'Ой, упустив ребро. Зроби вигляд, що нічого не бачив. 🦴',
      en: 'Dropped a rib. Kindly pretend that never happened. 🦴',
    },
    sparkle: {
      ru: 'Призрачное сияние в норме. Охраняю твой бюджет до полуночи. 🕯️',
      uk: 'Примарне сяйво в нормі. Охороняю твій бюджет до півночі. 🕯️',
      en: 'Spectral glow nominal. Guarding your vault until midnight. 🕯️',
    },
  },
  gothic_skeleton_knight: {
    playful: {
      ru: 'Шутки неуместны. Я на страже твоей казны со времён XV века. ⚔️',
      uk: 'Жарти недоречні. Я на варті твоєї скарбниці ще з XV століття. ⚔️',
      en: 'Amusement declined. I have guarded this treasury since the 15th century. ⚔️',
    },
    affectionate: {
      ru: 'Клянусь мечом и плащом: ни одна лишняя трата не пройдёт. 🛡️',
      uk: 'Клянуся мечем і плащем: жодна зайва витрата не пройде. 🛡️',
      en: 'By cloak and crest: no reckless expense shall pass my watch. 🛡️',
    },
    acrobatic: {
      ru: 'Бесшумный шаг рыцаря. Кости гремят только по приказу. 💀',
      uk: 'Безшумний крок лицаря. Кістки гримлять лише за наказом. 💀',
      en: 'Silent knightly stance. Bones rattle only on command. 💀',
    },
    shy: {
      ru: 'Скрываюсь под капюшоном. Свет мне чужд. 🕯️',
      uk: 'Ховаюся під капюшоном. Світло мені чуже. 🕯️',
      en: 'Retreating beneath the hood. Daylight is overrated. 🕯️',
    },
    sparkle: {
      ru: 'Золотой блеск доспехов отражает железную дисциплину. ✦',
      uk: 'Золотий блиск обладунків відбиває залізну дисципліну. ✦',
      en: 'Gilded armor reflects iron financial discipline. ✦',
    },
  },
  gothic_lantern_ghost: {
    playful: {
      ru: 'Фонарь горит ровно. Суета здесь лишняя. 🏮',
      uk: 'Ліхтар горить рівно. Метушня тут зайва. 🏮',
      en: 'The lantern burns steady. Commotion is unnecessary. 🏮',
    },
    affectionate: {
      ru: 'Освещаю путь сквозь туман расходов. Можешь идти спокойно. 🕯️',
      uk: 'Освітлюю шлях крізь туман витрат. Можеш іти спокійно. 🕯️',
      en: 'Lighting your path through the fog of expenses. Walk calmly. 🕯️',
    },
    acrobatic: {
      ru: 'Парение сквозь стены — элементарная грация. 👻',
      uk: 'Ширяння крізь стіни — елементарна грація. 👻',
      en: 'Drifting through stone walls is basic composure. 👻',
    },
    shy: {
      ru: 'Растворяюсь в сумерках. Зови только по делу. 🌙',
      uk: 'Розчиняюся в сутінках. Клич лише у справі. 🌙',
      en: 'Fading into dusk. Summon me only on serious business. 🌙',
    },
    sparkle: {
      ru: 'Янтарный огонёк видит каждую скрытую копейку. ✦',
      uk: 'Бурштиновий вогник бачить кожну приховану копійку. ✦',
      en: 'This amber flame spots every hidden coin in the dark. ✦',
    },
  },
  base_axolotl: {
    playful: {
      ru: 'Бульк! Розовые жабры машут в ритме твоих побед! 🌸',
      uk: 'Бульк! Рожеві зябра махають у ритмі твоїх перемог! 🌸',
      en: 'Bloop! Rosy gills waving to celebrate your wins! 🌸',
    },
    affectionate: {
      ru: 'Улыбаюсь до самых ушей — обожаю, когда ты заглядываешь! 💖',
      uk: 'Усміхаюся до самих вух — обожнюю, коли ти зазираєш! 💖',
      en: 'Smiling ear to ear — love when you drop by! 💖',
    },
    acrobatic: {
      ru: 'Плавный кувырок в кристальной воде! 🫧',
      uk: 'Плавний перекид у кришталевій воді! 🫧',
      en: 'Smooth somersault through crystal water! 🫧',
    },
    shy: {
      ru: 'Прячу хвостик за камушек… но всё равно подглядываю! 🩷',
      uk: 'Ховаю хвостик за камінчик… але все одно підглядаю! 🩷',
      en: 'Hiding my tail behind a pebble… still peeking! 🩷',
    },
    sparkle: {
      ru: 'Сияю свежестью — день точно будет удачным! ✨',
      uk: 'Сяю свіжістю — день точно буде вдалим! ✨',
      en: 'Glowing bright — today is going to be a great day! ✨',
    },
  },
  base_capybara: {
    playful: {
      ru: 'Мандаринка на голове на месте. Полный дзен и спокойствие. 🍊',
      uk: 'Мандаринка на голові на місці. Повний дзен і спокій. 🍊',
      en: 'Yuzu balanced on head. Maximum chill achieved. 🍊',
    },
    affectionate: {
      ru: 'Никуда не спешим. Просто греемся и бережём нервы. 🤎',
      uk: 'Нікуди не поспішаємо. Просто гріємось і бережемо нерви. 🤎',
      en: 'No rush at all. Just vibing and keeping stress at zero. 🤎',
    },
    acrobatic: {
      ru: 'Осторожный прыжок — лишь бы не уронить апельсинку! 🍊',
      uk: 'Обережний стрибок — аби не впустити апельсинку! 🍊',
      en: 'Careful hop — must not drop the yuzu! 🍊',
    },
    shy: {
      ru: 'Прикрыл глазки и отдыхаю в тёплой воде… 🌿',
      uk: 'Прикрив оченята й відпочиваю в теплій воді… 🌿',
      en: 'Closing my eyes for a cozy warm soak… 🌿',
    },
    sparkle: {
      ru: 'Спокойный разум принимает лучшие финансовые решения. ✨',
      uk: 'Спокійний розум приймає найкращі фінансові рішення. ✨',
      en: 'A calm mind makes the smartest money choices. ✨',
    },
  },
  minimal_zen_golem: {
    playful: {
      ru: 'Орбита стабильна. Лишних колебаний не обнаружено. 💠',
      uk: 'Орбіта стабільна. Зайвих коливань не виявлено. 💠',
      en: 'Orbit stable. Zero unnecessary variance detected. 💠',
    },
    affectionate: {
      ru: 'Баланс синхронизирован. Чистая геометрия порядка. ✦',
      uk: 'Баланс синхронізовано. Чиста геометрія порядку. ✦',
      en: 'Balance synchronized. Pure geometry of order. ✦',
    },
    acrobatic: {
      ru: 'Кристаллическое вращение на 360 градусов выполнено. ▫️',
      uk: 'Кристалічне обертання на 360 градусів виконано. ▫️',
      en: '360-degree crystalline rotation complete. ▫️',
    },
    shy: {
      ru: 'Переход в тихий режим энергосбережения. ◽',
      uk: 'Перехід у тихий режим енергозбереження. ◽',
      en: 'Entering quiet low-power stillness. ◽',
    },
    sparkle: {
      ru: 'Чистый сигнал. Чёткие цели без шума. ✧',
      uk: 'Чистий сигнал. Чіткі цілі без шуму. ✧',
      en: 'Clean signal. Sharp goals with zero noise. ✧',
    },
  },
  neo_plush_bear: {
    playful: {
      ru: 'Мягкие лапки готовы обнять и поддержать твои планы! 🧸',
      uk: 'Мʼякі лапки готові обійняти й підтримати твої плани! 🧸',
      en: 'Soft paws ready to hug and cheer on your plans! 🧸',
    },
    affectionate: {
      ru: 'Самые тёплые плюшевые объятия за отличный день! 🧡',
      uk: 'Найтепліші плюшеві обійми за чудовий день! 🧡',
      en: 'Warmest plush hugs for a wonderful day! 🧡',
    },
    acrobatic: {
      ru: 'Уютный кувырок на мягкой подушке! ☁️',
      uk: 'Затишний перекид на мʼякій подушці! ☁️',
      en: 'Cozy tumble on a soft cushion! ☁️',
    },
    shy: {
      ru: 'Прижал лапки к сердечку и тихонько улыбаюсь… 🍯',
      uk: 'Притиснув лапки до сердечка й тихенько усміхаюся… 🍯',
      en: 'Holding my paws to my heart with a shy smile… 🍯',
    },
    sparkle: {
      ru: 'Немного медового уюта для твоего настроения! ✨',
      uk: 'Трохи медового затишку для твого настрою! ✨',
      en: 'A touch of honey-warm coziness for your mood! ✨',
    },
  },
  organic_moss_spirit: {
    playful: {
      ru: 'Листочки на макушке ловят солнечный зайчик! 🌱',
      uk: 'Листочки на маківці ловлять сонячного зайчика! 🌱',
      en: 'Head sprouts catching a warm sunbeam! 🌱',
    },
    affectionate: {
      ru: 'Лес бережёт тех, кто бережно растит свои мечты. 🌿',
      uk: 'Ліс береже тих, хто дбайливо плекає свої мрії. 🌿',
      en: 'The forest watches over those who nurture their dreams. 🌿',
    },
    acrobatic: {
      ru: 'Лёгкий скачок по мягкому изумрудному мху! 🍃',
      uk: 'Легкий стрибок по мʼякому смарагдовому моху! 🍃',
      en: 'Light bounce across soft emerald moss! 🍃',
    },
    shy: {
      ru: 'Притворился лесным камушком… тсс! 🪴',
      uk: 'Прикинувся лісовим камінчиком… тсс! 🪴',
      en: 'Pretending to be a mossy forest pebble… shh! 🪴',
    },
    sparkle: {
      ru: 'Из маленького ростка вырастает целый сад достатка. ✨',
      uk: 'Із маленького паростка виростає цілий сад достатку. ✨',
      en: 'From a tiny sprout grows an entire garden of abundance. ✨',
    },
  },
  base_otter: {
    playful: {
      ru: 'Ловлю речной камушек лапками — смотри, какой жонглёр! 🦦',
      uk: 'Ловлю річковий камінчик лапками — дивись, який жонглер! 🦦',
      en: 'Juggling my lucky river pebble with both paws! 🦦',
    },
    affectionate: {
      ru: 'Держу тебя за лапку, чтобы бюджет не унесло течением! 🤎',
      uk: 'Тримаю тебе за лапку, щоб бюджет не віднесло течією! 🤎',
      en: 'Holding paws so your budget never drifts away! 🤎',
    },
    acrobatic: {
      ru: 'Весёлый кувырок в речных брызгах! 🌊',
      uk: 'Веселий перекид у річкових бризках! 🌊',
      en: 'Playful splash-roll across the river! 🌊',
    },
    shy: {
      ru: 'Спрятал любимый камушек на животике и щурюсь… 🦦',
      uk: 'Сховав улюблений камінчик на животику й мружуся… 🦦',
      en: 'Tucking my lucky pebble on my tummy shyly… 🦦',
    },
    sparkle: {
      ru: 'Чистый поток и блестящие идеи каждый день! ✨',
      uk: 'Чистий потік і блискучі ідеї щодня! ✨',
      en: 'Smooth stream and sparkling ideas every day! ✨',
    },
  },
  base_raccoon: {
    playful: {
      ru: 'Полосатый ревизор проверил карманы — всё блестит! 🦝',
      uk: 'Смугастий ревізор перевірив кишені — усе блищить! 🦝',
      en: 'Masked inspector checked the pockets — everything shines! 🦝',
    },
    affectionate: {
      ru: 'Тщательно отмыл монетку до блеска специально для тебя! 🩶',
      uk: 'Ретельно відмив монетку до блиску спеціально для тебе! 🩶',
      en: 'Washed this shiny coin spotless just for you! 🩶',
    },
    acrobatic: {
      ru: 'Ловкий ночной кульбит через ветки! 🌙',
      uk: 'Спритний нічний кульбіт крізь гілки! 🌙',
      en: 'Nimble midnight somersault through the branches! 🌙',
    },
    shy: {
      ru: 'Прикрыл масочку пушистым полосатым хвостом… 🦝',
      uk: 'Прикрив масочку пухнастим смугастим хвостом… 🦝',
      en: 'Peeking from behind my ringed tail… 🦝',
    },
    sparkle: {
      ru: 'У енота нюх на самые блестящие накопления! ✨',
      uk: 'У єнота нюх на найблискучіші заощадження! ✨',
      en: 'A raccoon always spots the shiniest savings! ✨',
    },
  },
  minimal_snow_leopard: {
    playful: {
      ru: 'Бесшумный шаг по горному хребту. Полный контроль. 🐆',
      uk: 'Безшумний крок гірським хребтом. Повний контроль. 🐆',
      en: 'Silent stride across the ridge. Complete poise. 🐆',
    },
    affectionate: {
      ru: 'Высокогорное спокойствие и верная опора рядом. 🤍',
      uk: 'Високогірний спокій і надійна опора поруч. 🤍',
      en: 'High-altitude calm and quiet loyalty beside you. 🤍',
    },
    acrobatic: {
      ru: 'Идеально выверенный прыжок со скалы на скалу. ❄️',
      uk: 'Ідеально вивірений стрибок зі скелі на скелю. ❄️',
      en: 'Measured alpine leap with zero wasted motion. ❄️',
    },
    shy: {
      ru: 'Растворяюсь среди снежных вершин в тишине. ▫️',
      uk: 'Розчиняюся серед снігових вершин у тиші. ▫️',
      en: 'Blending calmly into the quiet alpine snow. ▫️',
    },
    sparkle: {
      ru: 'Холодная ясность ума бережёт вершины баланса. ✦',
      uk: 'Холодна ясність розуму береже вершини балансу. ✦',
      en: 'Alpine clarity guards the summit of your balance. ✦',
    },
  },
  minimal_prism_bird: {
    playful: {
      ru: 'Чистая геометрия полёта и мягкий свет призмы. 🕊️',
      uk: 'Чиста геометрія польоту й мʼяке світло призми. 🕊️',
      en: 'Clean flight geometry and soft prism light. 🕊️',
    },
    affectionate: {
      ru: 'Тонкий луч спектра — мой знак тихой поддержки. 🔹',
      uk: 'Тонкий промінь спектра — мій знак тихої підтримки. 🔹',
      en: 'A slender spectrum beam — my quiet sign of support. 🔹',
    },
    acrobatic: {
      ru: 'Безупречный вираж по золотому сечению. 📐',
      uk: 'Бездоганний віраж за золотим перетином. 📐',
      en: 'Crisp turn along the golden ratio. 📐',
    },
    shy: {
      ru: 'Складываю грани крыльев в идеальный покой. ▫️',
      uk: 'Складаю грані крил в ідеальний спокій. ▫️',
      en: 'Folding crystalline wings into pure stillness. ▫️',
    },
    sparkle: {
      ru: 'Свет преломляется чисто, когда цифры в порядке. ✧',
      uk: 'Світло заломлюється чисто, коли цифри в порядку. ✧',
      en: 'Light refracts cleanly when the numbers align. ✧',
    },
  },
  sea_seahorse: {
    playful: {
      ru: 'Кружусь в пузырьках среди золотых кораллов! 🫧',
      uk: 'Кружляю в бульбашках серед золотих коралів! 🫧',
      en: 'Twirling through bubbles along the coral reef! 🫧',
    },
    affectionate: {
      ru: 'Цепляюсь закрученным хвостиком за удачу для тебя! 💛',
      uk: 'Чіпляюся закрученим хвостиком за удачу для тебе! 💛',
      en: 'Hooking my curled tail onto good luck for you! 💛',
    },
    acrobatic: {
      ru: 'Изящный спиральный танец в морском течении! 🌊',
      uk: 'Витончений спіральний танець у морській течії! 🌊',
      en: 'Graceful spiral dance in the lagoon current! 🌊',
    },
    shy: {
      ru: 'Покачиваюсь среди водорослей, словно золотой ключик… 🌿',
      uk: 'Погойдуюся серед водоростей, мов золотий ключик… 🌿',
      en: 'Swaying gently in the seagrass like a golden charm… 🌿',
    },
    sparkle: {
      ru: 'Янтарный гребень сияет в хрустальной воде! ✨',
      uk: 'Бурштиновий гребінь сяє у кришталевій воді! ✨',
      en: 'Amber crest gleaming in crystal water! ✨',
    },
  },
  sea_turtle: {
    playful: {
      ru: 'Неспешный взмах ластами — и мы уже плывём по курсу! 🐢',
      uk: 'Неспішний помах ластами — і ми вже пливемо за курсом! 🐢',
      en: 'Steady flipper stroke — cruising right on course! 🐢',
    },
    affectionate: {
      ru: 'Мудрость океана всегда на твоей стороне. 💚',
      uk: 'Мудрість океану завжди на твоєму боці. 💚',
      en: 'Ocean wisdom is always swimming beside you. 💚',
    },
    acrobatic: {
      ru: 'Плавный скользящий разворот в бирюзовом течении! 🌊',
      uk: 'Плавний ковзний розворот у бірюзовій течії! 🌊',
      en: 'Effortless glide-turn through the turquoise tide! 🌊',
    },
    shy: {
      ru: 'Слегка прячу голову под изумрудный панцирь… 🐢',
      uk: 'Злегка ховаю голову під смарагдовий панцир… 🐢',
      en: 'Tucking shyly beneath my emerald shell… 🐢',
    },
    sparkle: {
      ru: 'Тихое терпение приносит самые крепкие накопления. ✨',
      uk: 'Тихе терпіння приносить найміцніші заощадження. ✨',
      en: 'Patient gliding builds the strongest reserves. ✨',
    },
  },
  neo_hamster: {
    playful: {
      ru: 'Щёчки полны запасов — вот это правильный бюджет! 🐹',
      uk: 'Щічки повні запасів — ось це правильний бюджет! 🐹',
      en: 'Cheeks packed with reserves — now that is budgeting! 🐹',
    },
    affectionate: {
      ru: 'Делюсь самой вкусной семечкой из своей заначки! 🌻',
      uk: 'Ділюся найсмачнішою насінинкою зі своєї схованки! 🌻',
      en: 'Sharing my best sunflower seed from the stash! 🌻',
    },
    acrobatic: {
      ru: 'Мягкий плюшевый кувырок с полными щёчками! ☁️',
      uk: 'Мʼякий плюшевий перекид із повними щічками! ☁️',
      en: 'Plush cheek-first tumble across the cushion! ☁️',
    },
    shy: {
      ru: 'Прячу лапки и тихо хрумкаю в тёплом уголке… 🐹',
      uk: 'Ховаю лапки й тихо хрумкаю в теплому куточку… 🐹',
      en: 'Nibbling quietly in a warm cozy corner… 🐹',
    },
    sparkle: {
      ru: 'По зёрнышку собирается большое счастье! ✨',
      uk: 'По зернятку збирається велике щастя! ✨',
      en: 'One tiny seed at a time builds a cozy fortune! ✨',
    },
  },
  neo_alpaca: {
    playful: {
      ru: 'Пушистая чёлка качается в такт твоему спокойствию! 🦙',
      uk: 'Пухнастий чубчик гойдається в такт твоєму спокою! 🦙',
      en: 'Fluffy bangs swaying to your calm rhythm! 🦙',
    },
    affectionate: {
      ru: 'Самое мягкое облачное объятие из кашемира! 🤍',
      uk: 'Наймʼякші хмарні обійми з кашеміру! 🤍',
      en: 'The softest cloud-warm cashmere hug! 🤍',
    },
    acrobatic: {
      ru: 'Изящный мягкий подскок на всех четырёх копытцах! ☁️',
      uk: 'Витончений мʼякий підскок на всіх чотирьох копитцях! ☁️',
      en: 'Gentle four-hoof plush hop in slow motion! ☁️',
    },
    shy: {
      ru: 'Прячусь за пушистой чёлкой и тихо мурлычу… 🦙',
      uk: 'Ховаюся за пухнастим чубчиком і тихо сопу… 🦙',
      en: 'Peeking softly through my fluffy fringe… 🦙',
    },
    sparkle: {
      ru: 'Мягкость, уют и никаких лишних переживаний. ✨',
      uk: 'Мʼякість, затишок і жодних зайвих хвилювань. ✨',
      en: 'Pure softness, coziness, and zero drama. ✨',
    },
  },
  organic_bee: {
    playful: {
      ru: 'Ж-ж-жу! Собираю золотой нектар в твою копилку! 🐝',
      uk: 'Ж-ж-жу! Збираю золотий нектар у твою скарбничку! 🐝',
      en: 'Bzzz! Gathering golden nectar for your savings! 🐝',
    },
    affectionate: {
      ru: 'Капелька тёплого лугового мёда для сладкого дня! 🍯',
      uk: 'Краплинка теплого лугового меду для солодкого дня! 🍯',
      en: 'A drop of warm meadow honey for a sweet day! 🍯',
    },
    acrobatic: {
      ru: 'Фирменный танец-восьмёрка над цветущим клевером! 🌸',
      uk: 'Фірмовий танець-вісімка над квітучою конюшиною! 🌸',
      en: 'Signature figure-eight waggle dance over clover! 🌸',
    },
    shy: {
      ru: 'Присела на лепесток и чищу усики… 🌼',
      uk: 'Присіла на пелюстку й чищу вусики… 🌼',
      en: 'Resting on a petal, brushing my tiny antennae… 🌼',
    },
    sparkle: {
      ru: 'Трудолюбивые крылышки превращают мелочи в золотой улей! ✨',
      uk: 'Працьовиті крильця перетворюють дрібниці на золотий вулик! ✨',
      en: 'Busy wings turn small drops into a golden hive! ✨',
    },
  },
  organic_badger: {
    playful: {
      ru: 'Фырк! Основательный лесной обход — всё на своих местах! 🦡',
      uk: 'Фирк! Ґрунтовний лісовий обхід — усе на своїх місцях! 🦡',
      en: 'Snort! Thorough woodland patrol — everything accounted for! 🦡',
    },
    affectionate: {
      ru: 'Надёжнее барсучьей норы только твой финансовый запас. 🌿',
      uk: 'Надійніше за борсукову нору лише твій фінансовий запас. 🌿',
      en: 'Nothing sturdier than a badger den except your reserve. 🌿',
    },
    acrobatic: {
      ru: 'Бодрый шаг через корни старого дуба! 🍂',
      uk: 'Бадьорий крок крізь коріння старого дуба! 🍂',
      en: 'Sturdy bound across old oak roots! 🍂',
    },
    shy: {
      ru: 'Спрятался в осенней листве и наблюдаю полосатой мордочкой… 🦡',
      uk: 'Сховався в осінньому листі й спостерігаю смугастою мордочкою… 🦡',
      en: 'Tucked in autumn leaves, watching calmly… 🦡',
    },
    sparkle: {
      ru: 'Спокойный нрав и крепкие корни — залог достатка. ✨',
      uk: 'Спокійна вдача й міцне коріння — запорука достатку. ✨',
      en: 'Steady heart and deep roots build lasting wealth. ✨',
    },
  },
  gothic_vampire_lord: {
    playful: {
      ru: 'Вечность учит терпению. Беспечные траты я нахожу утомительными. 🧛',
      uk: 'Вічність навчає терпінню. Безтурботні витрати я вважаю втомливими. 🧛',
      en: 'Eternity teaches patience. Reckless spending bores me. 🧛',
    },
    affectionate: {
      ru: 'Аристократический поклон. Моё покровительство — редкая честь. 🩸',
      uk: 'Аристократичний уклін. Моє заступництво — рідкісна честь. 🩸',
      en: 'An aristocratic bow. My patronage is a rare privilege. 🩸',
    },
    acrobatic: {
      ru: 'Взмах алого плаща — и лишние расходы растворились во мгле. 🦇',
      uk: 'Помах багряного плаща — і зайві витрати розчинилися в імлі. 🦇',
      en: 'One sweep of the crimson cloak, and waste vanishes into mist. 🦇',
    },
    shy: {
      ru: 'Спрячь дневной свет. Мои счета ведутся исключительно в полночь. 🕯️',
      uk: 'Сховай денне світло. Мої рахунки ведуться виключно опівночі. 🕯️',
      en: 'Keep the daylight away. My ledgers open only at midnight. 🕯️',
    },
    sparkle: {
      ru: 'Старинное золото и безупречный расчёт переживут века. 🖤',
      uk: 'Старовинне золото й бездоганний розрахунок переживуть століття. 🖤',
      en: 'Ancient gold and cold precision outlast centuries. 🖤',
    },
  },
  gothic_werewolf: {
    playful: {
      ru: 'Рык в полнолуние предупреждает: бюджет под охраной стаи. 🐺',
      uk: 'Рик у повню попереджає: бюджет під охороною зграї. 🐺',
      en: 'A full-moon growl warns: this vault is guarded by the pack. 🐺',
    },
    affectionate: {
      ru: 'Верность волка не нуждается в нежностях. Просто знай — я рядом. 🌕',
      uk: 'Вірність вовка не потребує ніжностей. Просто знай — я поруч. 🌕',
      en: 'A wolf’s loyalty needs no softness. Simply know I stand watch. 🌕',
    },
    acrobatic: {
      ru: 'Стремительный лунный бросок — ни одна лишняя трата не пройдёт. 🌑',
      uk: 'Стрімкий місячний кидок — жодна зайва витрата не пройде. 🌑',
      en: 'A swift moonlit lunge — no reckless spend slips past. 🌑',
    },
    shy: {
      ru: 'Ухожу в ночной туман. Звериный инстинкт любит тишину. 🌲',
      uk: 'Відходжу в нічний туман. Звіриний інстинкт любить тишу. 🌲',
      en: 'Stepping back into night mist. Instinct prefers silence. 🌲',
    },
    sparkle: {
      ru: 'Серебряный свет луны обостряет чутье на верные решения. ✦',
      uk: 'Срібне світло місяця загострює чуття на вірні рішення. ✦',
      en: 'Silver moonlight sharpens instinct for wise moves. ✦',
    },
  },
  gothic_gargoyle: {
    playful: {
      ru: 'Камень не суетится. Веками я сторожу собор и твою казну. 🗿',
      uk: 'Камінь не метушиться. Століттями я сторожу собор і твою скарбницю. 🗿',
      en: 'Stone does not fidget. For centuries I guard spire and vault. 🗿',
    },
    affectionate: {
      ru: 'Тяжёлый кивок гранита — высшая форма моего одобрения. 🖤',
      uk: 'Важкий кивок граніту — найвища форма мого схвалення. 🖤',
      en: 'A heavy granite nod is my highest form of approval. 🖤',
    },
    acrobatic: {
      ru: 'Размах каменных крыльев над ночным шпилем! 🌑',
      uk: 'Розмах камʼяних крил над нічним шпилем! 🌑',
      en: 'Stone wings unfurling above the midnight spire! 🌑',
    },
    shy: {
      ru: 'Замираю изваянием на карнизе. Не отвлекай стража. 🕯️',
      uk: 'Завмираю статуєю на карнизі. Не відволікай вартового. 🕯️',
      en: 'Turning to still sculpture on the ledge. Do not disturb the watch. 🕯️',
    },
    sparkle: {
      ru: 'Твёрдость камня и холодный расчёт выдержат любую бурю. ✦',
      uk: 'Твердість каменю й холодний розрахунок витримають будь-яку бурю. ✦',
      en: 'Granite resolve and cold accounting weather any storm. ✦',
    },
  },
};

const FINANCE_APP_SPEECH: Record<CreatureMoodTone, Array<Record<LangCode, string>>> = {
  gothic_strict: [
    {
      ru: 'Каждая запись в NeuroMint — удар по хаосу. Одобряю. 🕯️',
      uk: 'Кожен запис у NeuroMint — удар по хаосу. Схвалюю. 🕯️',
      en: 'Every entry in NeuroMint strikes down chaos. Approved. 🕯️',
    },
    {
      ru: 'Загляни в аналитику. Цифры не лгут, в отличие от импульсов. 📊',
      uk: 'Зазирни в аналітику. Цифри не брешуть, на відміну від імпульсів. 📊',
      en: 'Check analytics. Numbers never lie, unlike impulses. 📊',
    },
    {
      ru: 'Строгий учёт расходов — редкая и благородная привычка. ✦',
      uk: 'Суворий облік витрат — рідкісна й шляхетна звичка. ✦',
      en: 'Strict expense tracking is a rare, noble discipline. ✦',
    },
  ],
  gothic_contrast: [
    {
      ru: 'Записал расход в NeuroMint? Молодец… то есть, приемлемо. 🦴',
      uk: 'Записав витрату в NeuroMint? Молодець… тобто, прийнятно. 🦴',
      en: 'Logged your expense in NeuroMint? Good… I mean, acceptable. 🦴',
    },
    {
      ru: 'Охраняю твои лимиты и графики. Ни одна лишняя трата не сбежит! 📊',
      uk: 'Охороняю твої ліміти й графіки. Жодна зайва витрата не втече! 📊',
      en: 'Guarding your limits and charts. No rogue spend escapes! 📊',
    },
  ],
  minimal: [
    {
      ru: 'Чистый учёт — ясная голова. Продолжай фиксировать операции. 📊',
      uk: 'Чистий облік — ясна голова. Продовжуй фіксувати операції. 📊',
      en: 'Clean ledger, clear mind. Keep logging every move. 📊',
    },
    {
      ru: 'Аналитика и лимиты работают на тебя. Ничего лишнего. ✦',
      uk: 'Аналітика й ліміти працюють на тебе. Нічого зайвого. ✦',
      en: 'Analytics and limits working smoothly. Zero clutter. ✦',
    },
  ],
  glass: [
    {
      ru: 'Прозрачный бюджет сияет лучше любых сокровищ! 💎',
      uk: 'Прозорий бюджет сяє краще за будь-які скарби! 💎',
      en: 'A crystal-clear budget shines brighter than any treasure! 💎',
    },
    {
      ru: 'Каждая запись в трекере делает денежный поток спокойным! 🌊',
      uk: 'Кожен запис у трекері робить грошовий потік спокійним! 🌊',
      en: 'Every logged entry keeps your cash flow calm and steady! 🌊',
    },
  ],
  neomorph: [
    {
      ru: 'Уютный порядок в NeuroMint: все доходы и траты на своих местах! 🧸',
      uk: 'Затишний порядок у NeuroMint: усі доходи й витрати на своїх місцях! 🧸',
      en: 'Cozy order in NeuroMint: every income and spend neatly tucked! 🧸',
    },
    {
      ru: 'Записывать траты вовремя — суперсила для спокойного сна! ✨',
      uk: 'Записувати витрати вчасно — суперсила для спокійного сну! ✨',
      en: 'Logging expenses on time is a superpower for peaceful sleep! ✨',
    },
  ],
  organic: [
    {
      ru: 'Учёт финансов — как полив сада: заботишься сегодня, растёт завтра! 🌿',
      uk: 'Облік фінансів — мов полив саду: дбаєш сьогодні, росте завтра! 🌿',
      en: 'Tracking finances is like tending a garden — care today, flourish tomorrow! 🌿',
    },
    {
      ru: 'Лимиты и цели в балансе — бюджет цветёт! 🌱',
      uk: 'Ліміти й цілі в балансі — бюджет квітне! 🌱',
      en: 'Limits and goals in harmony — your budget is blooming! 🌱',
    },
  ],
  base: [
    {
      ru: 'Каждая записанная трата в NeuroMint приближает тебя к цели! 🎯',
      uk: 'Кожна записана витрата в NeuroMint наближає тебе до мети! 🎯',
      en: 'Every tracked expense in NeuroMint brings your goal closer! 🎯',
    },
    {
      ru: 'Учёт под контролем — аналитика и прогноз в идеальной форме! 📊',
      uk: 'Облік під контролем — аналітика й прогноз в ідеальній формі! 📊',
      en: 'Finances on track — analytics and forecast looking sharp! 📊',
    },
    {
      ru: 'Голосовой ввод, лимиты и цели — ты управляешь деньгами как профи! ✨',
      uk: 'Голосове введення, ліміти й цілі — ти керуєш грошима як профі! ✨',
      en: 'Voice input, limits & goals — managing money like a pro! ✨',
    },
  ],
};

const BALANCE_POSITIVE_SPEECH: Record<CreatureMoodTone, Array<Record<LangCode, string>>> = {
  gothic_strict: [
    {
      ru: 'Казна полна. Золото звенит достойно и сдержанно. 🪙',
      uk: 'Скарбниця повна. Золото дзвенить гідно й стримано. 🪙',
      en: 'The vault is full. Gold chimes with proper restraint. 🪙',
    },
    {
      ru: 'Уверенный плюс на счёте. Пожалуй, я впечатлён. 💰',
      uk: 'Упевнений плюс на рахунку. Мабуть, я вражений. 💰',
      en: 'A commanding positive balance. I am almost impressed. 💰',
    },
  ],
  gothic_contrast: [
    {
      ru: 'Ого, сколько монет! Разбрасываю золотишко строго по уставу! 🪙',
      uk: 'Ого, скільки монет! Розкидаю золоті монети суворо за статутом! 🪙',
      en: 'Whoa, so many coins! Scattering gold strictly per crypt code! 🪙',
    },
  ],
  minimal: [
    {
      ru: 'Уверенный профицит. Денежный дождь в идеальной пропорции. 🪙',
      uk: 'Упевнений профіцит. Грошовий дощ в ідеальній пропорції. 🪙',
      en: 'Solid surplus. A clean golden shower in perfect balance. 🪙',
    },
  ],
  glass: [
    {
      ru: 'Баланс в плюсе — лови фонтан золотых монет и купюр! 💸',
      uk: 'Баланс у плюсі — лови фонтан золотих монет і купюр! 💸',
      en: 'Balance shining bright — catch this fountain of coins and bills! 💸',
    },
  ],
  neomorph: [
    {
      ru: 'Красивый плюс на балансе! Устраиваем уютный денежный дождь! 🪙',
      uk: 'Гарний плюс на балансі! Влаштовуємо затишний грошовий дощ! 🪙',
      en: 'Lovely surplus on your balance! Time for a cozy coin shower! 🪙',
    },
  ],
  organic: [
    {
      ru: 'Щедрый урожай на балансе — монеты сыплются как золотые листья! 🪙',
      uk: 'Щедрий врожай на балансі — монети сиплються мов золоте листя! 🪙',
      en: 'A rich harvest on your balance — coins falling like golden leaves! 🪙',
    },
  ],
  base: [
    {
      ru: 'Баланс в отличном плюсе! Салют из монет и купюр! 💸',
      uk: 'Баланс у чудовому плюсі! Салют із монет і купюр! 💸',
      en: 'Awesome positive balance! Cue the coins & cash shower! 💸',
    },
    {
      ru: 'Денежки водятся! Лови золотой дождь за отличную работу! 🪙',
      uk: 'Грошики водяться! Лови золотий дощ за чудову роботу! 🪙',
      en: 'Looking wealthy! Catch this golden coin shower! 🪙',
    },
  ],
};

const BALANCE_LOW_SPEECH: Record<CreatureMoodTone, Array<Record<LangCode, string>>> = {
  gothic_strict: [
    {
      ru: 'Казна пустеет. Достаю копилку — пора копить с достоинством. 🐷',
      uk: 'Скарбниця порожніє. Дістаю скарбничку — час збирати з гідністю. 🐷',
      en: 'The vault runs thin. Fetching the piggy bank — time to save. 🐷',
    },
    {
      ru: 'На балансе тишина. Начнём с первой монеты в копилку. 🪙',
      uk: 'На балансі тиша. Почнемо з першої монети у скарбничку. 🪙',
      en: 'A quiet balance. Let us drop the first coin into the bank. 🪙',
    },
  ],
  gothic_contrast: [
    {
      ru: 'Притащил копилку! Даже по одной монетке скоро наберём сундук! 🐷',
      uk: 'Притягнув скарбничку! Навіть по одній монетці скоро наберемо скриню! 🐷',
      en: 'Brought the piggy bank! One coin at a time builds a treasure chest! 🐷',
    },
  ],
  minimal: [
    {
      ru: 'Запас минимален. Ставим копилку — копить проще шаг за шагом. 🐷',
      uk: 'Запас мінімальний. Ставимо скарбничку — збирати простіше крок за кроком. 🐷',
      en: 'Reserve is low. Piggy bank ready — rebuild step by step. 🐷',
    },
  ],
  glass: [
    {
      ru: 'Сейчас баланс скромный — достаём копилку и наполняем по капле! 🐷',
      uk: 'Зараз баланс скромний — дістаємо скарбничку й наповнюємо по краплі! 🐷',
      en: 'Balance is light right now — out comes the piggy bank! 🐷',
    },
  ],
  neomorph: [
    {
      ru: 'Не переживай! Достал копилку — вместе быстро накопим подушку! 🐷',
      uk: 'Не хвилюйся! Дістав скарбничку — разом швидко накопичимо подушку! 🐷',
      en: 'No worries! Brought the piggy bank — let us save up together! 🐷',
    },
  ],
  organic: [
    {
      ru: 'Пора посадить первые монетки в копилку — скоро всё вырастет! 🐷',
      uk: 'Час покласти перші монетки у скарбничку — скоро все виросте! 🐷',
      en: 'Time to plant the first coins in the piggy bank — it will grow! 🐷',
    },
  ],
  base: [
    {
      ru: 'На балансе пока скромно — достаю копилку! Копим вместе! 🐷',
      uk: 'На балансі поки скромно — дістаю скарбничку! Збираємо разом! 🐷',
      en: 'Balance is running low — bringing out the piggy bank! Let us save! 🐷',
    },
    {
      ru: 'Затягиваем поясок и кормим копилку — скоро снова в плюс! 🪙',
      uk: 'Затягуємо пасок і годуємо скарбничку — скоро знову в плюс! 🪙',
      en: 'Feeding the piggy bank today — back in the green soon! 🪙',
    },
  ],
};

function hashKindIndex(kind: string, len: number): number {
  let h = 0;
  for (let i = 0; i < kind.length; i++) {
    h = (h * 31 + kind.charCodeAt(i)) >>> 0;
  }
  return len > 0 ? h % len : 0;
}

export function resolveCreatureSpeech(
  kind: string,
  reaction: HoldReactionStyle,
  lang: LangCode,
  uiStyle?: UiStyle,
  netBalanceUAH = 0
): string {
  const tone = getCreatureMoodTone(kind, uiStyle);

  if (reaction === 'finance_app') {
    const list = FINANCE_APP_SPEECH[tone] || FINANCE_APP_SPEECH.base;
    const picked = list[hashKindIndex(kind, list.length)];
    return picked[lang] || picked.ru;
  }

  if (reaction === 'balance_react') {
    const isHealthyPositive = netBalanceUAH >= 1000;
    const pool = isHealthyPositive ? BALANCE_POSITIVE_SPEECH : BALANCE_LOW_SPEECH;
    const list = pool[tone] || pool.base;
    const picked = list[hashKindIndex(kind, list.length)];
    return picked[lang] || picked.ru;
  }

  if (uiStyle) {
    const scoped = STYLE_SCOPED_SPEECH[`${uiStyle}:${kind}`]?.[reaction]?.[lang];
    if (scoped) return scoped;
  }
  const direct = CREATURE_INDIVIDUAL_SPEECH[kind]?.[reaction]?.[lang];
  if (direct) return direct;
  // Should never be reached for registered creatures, but stays safe & themed
  if (uiStyle === 'gothic') {
    return lang === 'en'
      ? 'Silence and order above all. 🕯️'
      : lang === 'uk'
        ? 'Тиша й порядок понад усе. 🕯️'
        : 'Тишина и порядок превыше всего. 🕯️';
  }
  return lang === 'en'
    ? 'Ready when you are! ✨'
    : lang === 'uk'
      ? 'Завжди поруч! ✨'
      : 'Всегда рядом! ✨';
}
