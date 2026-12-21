import {
  resolveHotspotCollisions,
  type ArtPlateKey,
  type ArtSceneHotspot,
  type ArtSceneModel,
  type DateCorner,
} from './artSceneModel';

export type ArtResolvedSource = 'pollinations' | 'offline';

export interface ArtGenerationResult {
  imageUrl: string;
  source: ArtResolvedSource;
  prompt: string;
  seed: number;
  cached: boolean;
  timedOut?: boolean;
  /** Seconds until Pollinations free-tier network cooldown resets, if HTTP 402 FREE_LIMIT was hit. */
  rateLimitRetrySec?: number;
}

export interface GeneratePollinationsArtOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  /** Maximum wait before falling back to prepared offline artwork (default 15_000 ms). */
  timeoutMs?: number;
  bypassCache?: boolean;
}

export const POLLINATIONS_DEFAULT_TIMEOUT_MS = 15_000;
export const POLLINATIONS_REQUEST_WIDTH = 768;
/** Request ~9.4% extra bottom height so trimming the bottom watermark strip yields a crisp, unstretched 768x1024 (3:4) image. */
export const POLLINATIONS_REQUEST_HEIGHT = 1120;
export const POLLINATIONS_OUTPUT_WIDTH = 768;
export const POLLINATIONS_OUTPUT_HEIGHT = 1024;
/** Guaranteed bottom-edge crop fraction (8.5%) that completely eliminates the ~4.5% bottom-right pollinations.ai logo badge. */
export const POLLINATIONS_WATERMARK_TRIM_RATIO = 0.085;
const MAX_CACHE_ENTRIES = 24;

const artworkCache = new Map<string, ArtGenerationResult>();

export function clearOpenSourceArtCache(): void {
  artworkCache.clear();
}

const WORLD_SCENE_DESCRIPTIONS: Partial<Record<ArtPlateKey, string>> = {
  aztec_temple:
    'lush Mesoamerican jungle ruins, stepped stone pyramid with jaguar statues, emerald lagoon with water lilies, carved Mayan archway and friendly Xoloitzcuintli dog',
  organic_forest_apiary:
    'sunlit enchanted forest clearing at golden hour, ancient oak tree with ornate wooden beehive and golden bees, winding crystal brook, cute hedgehog and cozy cottage',
  gothic_vampires_bloodmoon:
    'dramatic moonlit gothic cathedral courtyard, crimson bloodmoon sky, stone gargoyles, velvet ravens and glowing amber iron lanterns',
  gothic_castle:
    'atmospheric midnight highland gothic castle spires, luminous silver full moon, flickering braziers, perched white owl and stone bridge',
  glass_crystal_aurora:
    'luminous Nordic crystal conservatory under shimmering aurora borealis, faceted ice prisms, glowing crystal swans on a mirror lagoon',
  real_coast_santorini:
    'sun-drenched Aegean Santorini caldera cliffs, whitewashed Cycladic domes, cobalt blue sea, bougainvillea petals and friendly white cat',
  real_nature_alpine:
    'crisp Swiss Alpine emerald valley at sunrise, snow-dusted mountain peaks, wildflower meadow, wooden alpine chalet and friendly golden marmot',
  neomorph_clay_diorama:
    'tactile handcrafted matte polymer clay miniature diorama, soft studio skylight, pastel miniature bakery, tiny clay fox and cozy round cottage',
  pixar_mountain:
    'warm 3D animated storybook mountain village at golden dusk, glowing lantern bridge, fluffy sheepdog and cozy timber lodge',
  real_city_prague:
    'golden-hour Old Town Prague cobblestone square, terracotta spires, warm gas streetlamps, charming tram and curious ginger cat',
  real_city_kyoto:
    'serene Kyoto autumn lane with vermilion torii arch, crimson maple leaves, wooden tea house, glowing paper lanterns and friendly Shiba Inu',
  real_city_bistro:
    'charming Parisian cobblestone boulevard at twilight, glowing brass bistro awning, striped cafe chairs, flower stand and terrier dog',
  real_coast_riviera:
    'sunlit Mediterranean Riviera harbor, pastel cliffside villas, turquoise bay, lemon trees, seagulls and classic wooden boat',
  vintage_circus_carnival:
    'whimsical golden-age vintage circus carnival square at dusk, red-and-cream striped big top tent, glowing string bulbs and friendly lion cub',
  moroccan_spice_bazaar:
    'vibrant Marrakech lantern-lit spice souk, brass filigree lamps, colorful ceramic bowls of spices, mosaic tile arches and sleeping bazaar cat',
  swiss_cuckoo_clockwork:
    'enchanted Alpine clockmaker workshop courtyard, intricate brass gears, carved oak cuckoo chalet, perched bluebird and mechanical brass owl',
  dia_de_muertos_fiesta:
    'festive candlelit Mexican marigold courtyard, vibrant papel picado banners, glowing orange flowers and friendly painted hummingbird',
  greek_olympus_myth:
    'radiant sunlit Mount Olympus marble sanctuary above golden clouds, olive groves, white Pegasus and wise Athenian owl',
  venetian_masquerade_ball:
    'romantic Venetian Grand Canal twilight plaza, ornate gondolas, golden carnival masks, velvet banners and graceful white swan',
  lego_brick_city:
    'playful colorful toy interlocking plastic brick miniature town square, glossy brick houses, tiny brick delivery van and brick dog',
  ancient_egypt_nile:
    'golden sunset along the Nile temple courtyard, sandstone lotus columns, sacred ibis, regal Egyptian cat and felucca sailboat',
  russian_palekh_fairytale:
    'luminous Slavic fairytale lacquer-art forest clearing, golden firebird, ornate carved wooden terem palace and birch grove',
  floating_sky_bathhouse:
    'dreamy floating cloud island bathhouse at sunset, glowing red wooden bridge, steam vents, fluffy sky spirits and soaring cranes',
  art_nouveau_botanical:
    'lush Art Nouveau conservatory garden, flowing wrought-iron arches, blooming irises and peonies, iridescent peacock and butterflies',
  miniature_bug_kingdom:
    'magical sunlit woodland floor miniature insect village, cozy acorn houses, dewdrop lanterns, friendly ladybug merchant and beetle',
  arctic_polar_harbor:
    'cozy twilight Arctic wooden harbor village, glowing amber cabin windows, playful puffins, friendly husky dog and aurora ribbons',
  wild_west_frontier:
    'warm sunset Western frontier canyon town, timber porch saloon, desert saguaro cacti, red mesa cliffs and friendly mustang horse',
  retro_mars_1960s:
    'optimistic 1960s retro-futuristic mid-century Mars dome colony, chrome rocket ship, red dunes, friendly domed robot pup and glass biodome',
  stained_glass_kingdom:
    'radiant cathedral stained-glass fairytale kingdom, jewel-toned mosaic spires, luminous glass griffin and golden sunbeams',
  knitted_wool_village:
    'cozy handcrafted knitted yarn and felt miniature village, chunky wool pine trees, button windows, knitted sheep and felted fox',
  caribbean_pirate_cove:
    'vibrant tropical Caribbean pirate harbor at sunset, wooden galleon ship, palm beach, glowing lanterns and colorful macaw parrot',
  starwars_citadel:
    'cinematic desert twin-sun sci-fi spaceport bazaar, sandstone cantina domes, friendly astromech droids and parked starfighter',
  pixel_rpg_16bit:
    'charming richly detailed 16-bit fantasy RPG town square illustration, cozy potion shop, stone fountain, cute pixel slime and knight cat',
  underwater_atlantis:
    'bioluminescent sunken Atlantis coral citadel, glowing pearls, marble arches, graceful sea turtle and clownfish',
  victorian_steampunk:
    'warm amber Victorian steampunk sky-harbor, brass airship, copper pipes, glowing Edison bulbs and monocled brass owl',
  origami_papercraft:
    'crisp layered architectural origami papercraft valley, warm sunlit paper folds, origami crane, paper fox and folded pagoda cottages',
  prehistoric_dino_world:
    'lush sunlit prehistoric fern valley, misty volcano in distance, friendly brontosaurus and baby triceratops beside sparkling waterfall',
  comics_superheroes:
    'dynamic golden-age comic-book metropolis rooftop at sunset, bold ink outlines, vibrant halftone sky and loyal rooftop dog',
  wonka_factory:
    'whimsical confectionery wonderland garden, flowing chocolate river, lollipop trees, glowing candy lanterns and golden squirrel',
  disco_80s:
    'vibrant 1980s sunset palm-lined coastal arcade boardwalk, warm magenta-and-gold twilight glow, chrome retro convertible and flamingo',
  amalfi_yacht:
    'golden-hour Amalfi coast cliffside marina, colorful Positano terraces, lemon pergolas, sleek classic wooden yacht and seagull',
  pixar_village:
    'heartwarming 3D storybook European hillside village at golden hour, warm glowing bakery windows, flower boxes, cheerful puppy and red bicycle',
  pixar_harbor:
    'charming animated coastal fishing harbor at sunrise, painted wooden boats, lighthouse, curious orange cat and fresh market pier',
  feudal_japan:
    'painterly feudal Japanese castle garden under drifting cherry blossoms, red arched bridge, koi pond, tranquil crane and stone lanterns',
  real_oil_maritime:
    'rich classical oil-painting coastal harbor at golden sunset, tall wooden clipper ship, luminous clouds, stone pier lighthouse and gulls',
};

/**
 * Translates an exact percentage coordinate on the 3:4 canvas into an unambiguous
 * spatial composition zone so Pollinations paints each category's landmark right
 * where its amount sits.
 */
export function describeSpatialZone(xPct: number, yPct: number): string {
  const horiz =
    xPct < 30
      ? 'far-left'
      : xPct < 44
        ? 'left'
        : xPct <= 56
          ? 'center'
          : xPct <= 70
            ? 'right'
            : 'far-right';

  const vert =
    yPct < 48
      ? 'upper-middle'
      : yPct < 66
        ? 'middle'
        : yPct < 80
          ? 'lower-middle'
          : 'bottom foreground';

  return `${vert} ${horiz}`;
}

export function mapCategoryToVisualObject(
  label: string,
  categoryId?: string,
  txType?: 'income' | 'expense'
): string {
  const hay = `${label} ${categoryId || ''}`.toLowerCase();

  if (/(фриланс|freelance|подработ|проект|бизнес|business)/i.test(hay)) {
    return 'a bustling artisan workshop desk with golden coin pouches, glowing brass astrolabe, rolled parchments and flickering candles';
  }
  if (/(инвестиц|invest|акци|дивиденд|крипт)/i.test(hay)) {
    return 'a gleaming crystal-domed observatory beside a golden fruit-bearing tree, brass telescope and sparkling gemstones';
  }
  if (txType === 'income' || /(зарплат|доход|salary|bonus|преми|аванс|стипенд)/i.test(hay)) {
    return 'an open glowing golden treasure chest overflowing with glittering coins, jeweled goblets and a carved honey-gold beehive';
  }
  if (/(коммунал|свет|вода|газ|электр|отоплен|интернет|связ|utilit)/i.test(hay)) {
    return 'a glowing ornate lantern tower with a turning wooden waterwheel, warm hearth chimney, crystal lamps and sparkling brook';
  }
  if (/(жиль|аренд|кварт|дом|ипотек|ремонт|rent|housing|home)/i.test(hay)) {
    return 'a cozy storybook cottage with glowing amber windows, mossy tiled roof, stone steps, wooden porch and overflowing flower boxes';
  }
  if (/(бензин|окко|топлив|заправк|транспорт|авто|такси|метро|проезд|fuel|car|transport)/i.test(hay)) {
    return 'a charming brightly painted vintage car or ornate travel carriage parked beside a glowing roadside lantern pump and stacked luggage';
  }
  if (/(кафе|кофе|ужин|обед|ресторан|бар|пицц|суши|cafe|coffee|dinner|dining)/i.test(hay)) {
    return 'an inviting outdoor cafe table draped in a patterned cloth with steaming coffee cups, fresh pastries, ceramic bowls and warm lanterns';
  }
  if (/(продукт|сильпо|атб|маркет|супермаркет|еда|рынок|grocer|market)/i.test(hay)) {
    return 'a vibrant overflowing open-air market stall packed with woven baskets of glossy red apples, golden bread loaves, pumpkins and terracotta spice jars';
  }
  if (/(здоров|аптек|врач|лекарств|медиц|health|pharmacy|clinic)/i.test(hay)) {
    return 'a lush apothecary garden pavilion with glowing emerald herbal flasks, hanging lavender bundles, honey jars and wooden shelves';
  }
  if (/(развлеч|кино|концерт|игр|театр|отдых|entertain|cinema|fun)/i.test(hay)) {
    return 'a festive miniature carnival stage draped in warm string fairy lights, colorful pennants, masks and musical instruments';
  }
  if (/(одежд|обув|шопинг|покупк|магазин|cloth|shop|fashion)/i.test(hay)) {
    return 'a charming craft boutique canopy displaying colorful folded fabrics, woven rugs, hats and hanging brass lamps';
  }
  if (/(путешеств|поездк|билет|отель|отпуск|travel|flight|hotel)/i.test(hay)) {
    return 'a picturesque wooden sailboat and colorful hot-air balloon beside leather travel trunks and a brass compass';
  }
  if (/(образован|учёб|учеб|курс|книг|school|educat|book)/i.test(hay)) {
    return 'a warm storybook library turret stacked with colorful leather-bound books, brass globe, inkwells and a perched owl';
  }
  if (/(питомц|кот|собак|животн|pet|vet)/i.test(hay)) {
    return 'an adorable expressive companion pet sitting beside a woven basket of treats, colorful toys and blooming wildflowers';
  }
  if (/(подар|цвет|праздник|gift|flower)/i.test(hay)) {
    return 'ornate ribbon-wrapped gift boxes surrounded by lush blooming flower bouquets, ceramic vases and twinkling fireflies';
  }
  if (/(спорт|фитнес|зал|gym|sport)/i.test(hay)) {
    return 'an energetic sunlit stone courtyard fountain adorned with fluttering colorful banners, wooden gear racks and garlands';
  }
  return 'a lively illuminated storybook merchant cart brimming with colorful ceramic pottery, woven baskets, lanterns and curiosities';
}

/**
 * Builds a vivid, object-rich vertical text-free Pollinations prompt whose visual landmarks
 * are spatially anchored to the exact canvas zones of each category's amount.
 */
export function buildPollinationsArtPrompt(scene: ArtSceneModel): string {
  const worldDesc =
    WORLD_SCENE_DESCRIPTIONS[scene.plateKey] ||
    `${scene.resolvedStyleName.en} colorful bustling storybook world with friendly creatures`;

  const categoryPlacements = scene.hotspots
    .filter((h) => h.kind === 'category')
    .slice(0, 6)
    .map((spot) => {
      const zone = describeSpatialZone(spot.xPct, spot.yPct);
      const obj = mapCategoryToVisualObject(spot.label, spot.categoryId, spot.txType);
      return `in the ${zone} area place ${obj}`;
    });

  const placementClause =
    categoryPlacements.length > 0
      ? `Key objects: ${categoryPlacements.join('; ')}.`
      : 'Key objects: glowing treasure chest, cozy timber cottage, bustling fruit market stall with woven baskets, outdoor cafe table with steaming coffee, colorful travel carriage and friendly animals.';

  return [
    `3:4 vertical richly crowded storybook diorama illustration packed with many vibrant diverse objects, cute animals, cozy buildings, market baskets, lanterns, vehicles, pottery, flowers and bustling details in ${worldDesc}.`,
    placementClause,
    'Keep top 28% as bright open sky; lower 72% densely packed with vibrant diverse objects, ornate props, cobblestone paths, bridges, sparkling water and charming creatures.',
    'Vibrant saturated fairytale colors, crisp Studio Ghibli and Pixar storybook detail, warm golden sunlight, STRICTLY NO TEXT, NO LETTERS, NO NUMBERS, NO WORDS, NO SIGNS, NO LOGOS, NO WATERMARKS.',
  ].join(' ');
}

export function buildPollinationsImageUrl(
  prompt: string,
  seed: number,
  options?: { width?: number; height?: number; model?: string }
): string {
  const width = options?.width ?? POLLINATIONS_REQUEST_WIDTH;
  const height = options?.height ?? POLLINATIONS_REQUEST_HEIGHT;
  const model = options?.model ?? 'flux';
  const safeSeed = (Math.abs(Math.floor(seed)) % 9999999) + 1;
  const encoded = encodeURIComponent(prompt);
  return `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&seed=${safeSeed}&model=${encodeURIComponent(model)}&nologo=true`;
}

export interface WatermarkCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  outWidth: number;
  outHeight: number;
}

/**
 * Computes a top-anchored 3:4 source crop rectangle that ALWAYS excludes at least the bottom
 * `trimBottomRatio` (8.5%) strip where Pollinations stamps its bottom-right logo watermark.
 * For our default 768x1120 request, this crops the exact top 768x1024 region with zero distortion.
 */
export function computePollinationsWatermarkCrop(
  srcWidth: number,
  srcHeight: number,
  trimBottomRatio = POLLINATIONS_WATERMARK_TRIM_RATIO,
  targetAspect = POLLINATIONS_OUTPUT_WIDTH / POLLINATIONS_OUTPUT_HEIGHT
): WatermarkCropRect {
  const safeSrcW = Math.max(1, Math.floor(srcWidth));
  const safeSrcH = Math.max(1, Math.floor(srcHeight));
  const clampedTrim = Math.max(0.06, Math.min(0.25, trimBottomRatio));
  const usableH = Math.max(1, Math.floor(safeSrcH * (1 - clampedTrim)));

  let sw: number;
  let sh: number;
  if (safeSrcW / usableH > targetAspect) {
    sh = usableH;
    sw = Math.max(1, Math.min(safeSrcW, Math.round(sh * targetAspect)));
  } else {
    sw = safeSrcW;
    sh = Math.max(1, Math.min(usableH, Math.round(sw / targetAspect)));
  }

  const sx = Math.max(0, Math.floor((safeSrcW - sw) / 2));
  const sy = 0;

  return {
    sx,
    sy,
    sw,
    sh,
    outWidth: POLLINATIONS_OUTPUT_WIDTH,
    outHeight: POLLINATIONS_OUTPUT_HEIGHT,
  };
}

/**
 * Browser helper: trims off the bottom Pollinations watermark strip cleanly on an offscreen canvas
 * and outputs a razor-sharp 768x1024 (3:4) JPEG data URL with zero watermark remnants.
 */
export async function stripPollinationsWatermarkDataUrl(rawDataUrl: string): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = rawDataUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW < 32 || srcH < 32) return rawDataUrl;

    const crop = computePollinationsWatermarkCrop(srcW, srcH);
    const canvas = document.createElement('canvas');
    canvas.width = crop.outWidth;
    canvas.height = crop.outHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      crop.outWidth,
      crop.outHeight
    );

    const cleaned = canvas.toDataURL('image/jpeg', 0.93);
    return cleaned && cleaned.length > 256 ? cleaned : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

/**
 * Computes a fast per-pixel visual object saliency map (edge density + chroma/luminance contrast)
 * on a downsampled RGBA buffer so category sums can snap onto real painted landmarks.
 */
export function computeSaliencyGrid(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const size = width * height;
  const luma = new Float32Array(size);
  const sat = new Float32Array(size);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  for (let i = 0; i < size; i += 1) {
    const o = i * 4;
    const r = rgba[o] / 255;
    const g = rgba[o + 1] / 255;
    const b = rgba[o + 2] / 255;
    sumR += r;
    sumG += g;
    sumB += b;
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sat[i] = maxC > 0.01 ? (maxC - minC) / maxC : 0;
  }

  const meanR = sumR / Math.max(1, size);
  const meanG = sumG / Math.max(1, size);
  const meanB = sumB / Math.max(1, size);

  const raw = new Float32Array(size);
  const skyCutY = Math.floor(height * 0.30);
  const marginX = Math.max(2, Math.floor(width * 0.05));
  const marginBottom = Math.max(2, Math.floor(height * 0.05));

  for (let y = Math.max(1, skyCutY); y < height - marginBottom; y += 1) {
    for (let x = marginX; x < width - marginX; x += 1) {
      const idx = y * width + x;
      const gx =
        -luma[idx - width - 1] +
        luma[idx - width + 1] -
        2 * luma[idx - 1] +
        2 * luma[idx + 1] -
        luma[idx + width - 1] +
        luma[idx + width + 1];
      const gy =
        -luma[idx - width - 1] -
        2 * luma[idx - width] -
        luma[idx - width + 1] +
        luma[idx + width - 1] +
        2 * luma[idx + width] +
        luma[idx + width + 1];
      const edge = Math.min(1.5, Math.hypot(gx, gy));

      const o = idx * 4;
      const dr = rgba[o] / 255 - meanR;
      const dg = rgba[o + 1] / 255 - meanG;
      const db = rgba[o + 2] / 255 - meanB;
      const colorDist = Math.hypot(dr, dg, db);

      raw[idx] = edge * 0.62 + colorDist * 0.25 + sat[idx] * 0.13;
    }
  }

  // Fast 5x5 box-blur smoothing so we locate whole objects rather than single noisy pixels
  const smooth = new Float32Array(size);
  const R = 2;
  for (let y = Math.max(R, skyCutY); y < height - marginBottom; y += 1) {
    for (let x = Math.max(R, marginX); x < width - Math.max(R, marginX); x += 1) {
      let acc = 0;
      let count = 0;
      for (let dy = -R; dy <= R; dy += 1) {
        const row = (y + dy) * width;
        for (let dx = -R; dx <= R; dx += 1) {
          acc += raw[row + x + dx];
          count += 1;
        }
      }
      smooth[y * width + x] = acc / Math.max(1, count);
    }
  }

  return smooth;
}

/**
 * Refines each category hotspot's position toward the strongest painted visual object
 * inside its prompted spatial zone, while preserving Balance/Income/Expenses in the
 * upper sky and running collision resolution for zero overlaps.
 */
export function snapHotspotsToPixelSaliency(
  hotspots: ArtSceneHotspot[],
  dateCorner: DateCorner,
  saliency: Float32Array,
  width: number,
  height: number
): ArtSceneHotspot[] {
  if (hotspots.length === 0 || width < 8 || height < 8) return hotspots;

  const claimed: Array<{ xPct: number; yPct: number }> = [];
  const searchRadiusXPct = 14;
  const searchRadiusYPct = 12;

  const adjusted = hotspots.map((spot) => {
    if (spot.kind !== 'category') return spot;

    const minX = Math.max(Math.floor(width * 0.12), Math.floor(((spot.xPct - searchRadiusXPct) / 100) * width));
    const maxX = Math.min(Math.ceil(width * 0.88), Math.ceil(((spot.xPct + searchRadiusXPct) / 100) * width));
    const minY = Math.max(Math.floor(height * 0.34), Math.floor(((spot.yPct - searchRadiusYPct) / 100) * height));
    const maxY = Math.min(Math.ceil(height * 0.90), Math.ceil(((spot.yPct + searchRadiusYPct) / 100) * height));

    let bestScore = -1;
    let bestX = spot.xPct;
    let bestY = spot.yPct;

    for (let y = minY; y <= maxY; y += 2) {
      const yPct = (y / height) * 100;
      const dyNorm = (yPct - spot.yPct) / searchRadiusYPct;
      for (let x = minX; x <= maxX; x += 2) {
        const xPct = (x / width) * 100;
        // Stay clear of bottom-right download icon corner
        if (xPct > 80 && yPct > 86) continue;
        const dxNorm = (xPct - spot.xPct) / searchRadiusXPct;
        const distSq = dxNorm * dxNorm + dyNorm * dyNorm;
        if (distSq > 1.35) continue;

        const sal = saliency[y * width + x];
        if (sal <= 0.04) continue;

        // Gentle proximity Gaussian keeps the landmark faithful to the category's prompted zone
        const proximityWeight = Math.exp(-0.42 * distSq);

        // Repel softly from already-claimed landmarks so two categories don't stack on one object
        let claimPenalty = 1;
        for (const prev of claimed) {
          const d = Math.hypot(xPct - prev.xPct, yPct - prev.yPct);
          if (d < 16) {
            claimPenalty *= Math.max(0.12, d / 16);
          }
        }

        const score = sal * proximityWeight * claimPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestX = xPct;
          bestY = yPct;
        }
      }
    }

    // Slightly crown the detected object (-2.2% upward) so the amount sits cleanly on top of the landmark
    const snappedX = Math.round(Math.max(16, Math.min(84, bestX)) * 10) / 10;
    const snappedY = Math.round(Math.max(35, Math.min(89, bestY - (bestScore > 0 ? 2.2 : 0))) * 10) / 10;
    claimed.push({ xPct: snappedX, yPct: snappedY });

    return {
      ...spot,
      xPct: snappedX,
      yPct: snappedY,
    };
  });

  return resolveHotspotCollisions(adjusted, dateCorner);
}

/**
 * Browser helper: analyzes the returned Pollinations image pixels on a tiny offscreen canvas
 * and snaps each category's amount onto the actual painted landmark in its zone.
 */
export async function refineHotspotsForGeneratedImage(
  scene: ArtSceneModel,
  imageSrc: string
): Promise<ArtSceneHotspot[]> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return scene.hotspots;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imageSrc;
    });

    const W = 96;
    const H = 128;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return scene.hotspots;

    const targetRatio = W / H;
    const srcRatio = img.width / Math.max(1, img.height);
    let sw = img.width;
    let sh = img.height;
    if (srcRatio > targetRatio) {
      sw = img.height * targetRatio;
    } else {
      sh = img.width / targetRatio;
    }
    const sx = Math.max(0, (img.width - sw) * 0.5);
    const sy = Math.max(0, (img.height - sh) * 0.5);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);

    const { data } = ctx.getImageData(0, 0, W, H);
    const saliency = computeSaliencyGrid(data, W, H);
    return snapHotspotsToPixelSaliency(scene.hotspots, scene.dateCorner, saliency, W, H);
  } catch {
    return scene.hotspots;
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Failed to encode blob'));
      };
      reader.onerror = () => reject(new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }
  const buf = Buffer.from(await blob.arrayBuffer());
  const mime = blob.type || 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function createTimedSignal(parentSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  isTimedOut: () => boolean;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('Pollinations timeout'));
  }, timeoutMs);

  const onParentAbort = () => controller.abort(parentSignal?.reason);
  if (parentSignal) {
    if (parentSignal.aborted) {
      clearTimeout(timer);
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
    },
  };
}

class PollinationsRateLimitError extends Error {
  readonly retryAfterSec: number;
  constructor(retryAfterSec: number) {
    super(`Pollinations rate limit (${retryAfterSec}s)`);
    this.name = 'PollinationsRateLimitError';
    this.retryAfterSec = retryAfterSec;
  }
}

export function parsePollinationsRetryAfterSec(
  retryAfterHeader: string | null,
  bodyText: string
): number | undefined {
  if (retryAfterHeader) {
    const parsed = Number.parseInt(retryAfterHeader, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const match = bodyText.match(/retry\s+after\s+(\d+)\s*s/i);
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchPollinationsArtwork(
  prompt: string,
  seed: number,
  options?: {
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  }
): Promise<{ dataUrl: string }> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? POLLINATIONS_DEFAULT_TIMEOUT_MS;
  const url = buildPollinationsImageUrl(prompt, seed);

  const { signal, isTimedOut, cleanup } = createTimedSignal(options?.signal, timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      mode: 'cors',
      referrerPolicy: 'no-referrer',
      signal,
    });
    if (!res.ok) {
      if (res.status === 402 || res.status === 429) {
        let bodyText = '';
        try {
          bodyText = await res.text();
        } catch {
          // ignore read error
        }
        const retrySec = parsePollinationsRetryAfterSec(res.headers.get('retry-after'), bodyText) ?? 45;
        throw new PollinationsRateLimitError(retrySec);
      }
      throw new Error(`Pollinations HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.toLowerCase().startsWith('image/')) {
      throw new Error(`Pollinations returned non-image (${contentType})`);
    }
    const blob = await res.blob();
    if (!blob || blob.size < 256) {
      throw new Error('Pollinations returned empty image');
    }
    const rawDataUrl = await blobToDataUrl(blob);
    const dataUrl = await stripPollinationsWatermarkDataUrl(rawDataUrl);
    return { dataUrl };
  } catch (err) {
    if (isTimedOut()) {
      const timeoutErr = new Error('POLLINATIONS_TIMEOUT');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    throw err;
  } finally {
    cleanup();
  }
}

export function buildArtCacheKey(scene: ArtSceneModel, extraNonce = 0): string {
  const catSig = scene.hotspots
    .filter((h) => h.kind === 'category')
    .slice(0, 6)
    .map((h) => `${h.categoryId || h.label}@${Math.round(h.xPct)},${Math.round(h.yPct)}`)
    .join('|');
  return `pollinations::${scene.plateKey}::${scene.seed}::${extraNonce}::${catSig}`;
}

function setCacheEntry(key: string, result: ArtGenerationResult): void {
  if (artworkCache.has(key)) artworkCache.delete(key);
  artworkCache.set(key, result);
  while (artworkCache.size > MAX_CACHE_ENTRIES) {
    const oldest = artworkCache.keys().next().value;
    if (oldest !== undefined) artworkCache.delete(oldest);
    else break;
  }
}

/**
 * Generates a unique 3:4 artwork via Pollinations.ai.
 * If generation exceeds `timeoutMs` (default 15 seconds) or fails, cleanly falls back
 * to the pre-bundled offline artwork plate (`scene.imageUrl`).
 * If Pollinations returns a short 402 cooldown that fits inside the remaining timeout budget,
 * automatically waits and retries once within the same 15-second window.
 */
export async function generatePollinationsArtWithFallback(
  scene: ArtSceneModel,
  options: GeneratePollinationsArtOptions = {},
  extraNonce = 0
): Promise<ArtGenerationResult> {
  const prompt = buildPollinationsArtPrompt(scene);
  const seed = Math.abs(scene.seed * 131 + extraNonce * 977 + scene.plateKey.length * 37) + 17;
  const cacheKey = buildArtCacheKey(scene, extraNonce);
  const totalBudgetMs = options.timeoutMs ?? POLLINATIONS_DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();

  if (!options.bypassCache) {
    const hit = artworkCache.get(cacheKey);
    if (hit) {
      return { ...hit, cached: true };
    }
  }

  const attempt = async (budgetMs: number): Promise<ArtGenerationResult> => {
    const { dataUrl } = await fetchPollinationsArtwork(prompt, seed, {
      signal: options.signal,
      fetchImpl: options.fetchImpl,
      timeoutMs: budgetMs,
    });
    const result: ArtGenerationResult = {
      imageUrl: dataUrl,
      source: 'pollinations',
      prompt,
      seed,
      cached: false,
      timedOut: false,
    };
    setCacheEntry(cacheKey, result);
    return result;
  };

  try {
    return await attempt(totalBudgetMs);
  } catch (err) {
    if (options.signal?.aborted) {
      throw new Error('Aborted');
    }

    if (err instanceof PollinationsRateLimitError) {
      const waitMs = err.retryAfterSec * 1000 + 350;
      const elapsedMs = Date.now() - startedAt;
      const remainingAfterWaitMs = totalBudgetMs - elapsedMs - waitMs;
      // Only wait & retry if enough time (>= 4s) remains in the 15s budget for image generation
      if (err.retryAfterSec > 0 && remainingAfterWaitMs >= 4000) {
        try {
          await sleepWithAbort(waitMs, options.signal);
          return await attempt(Math.max(3500, totalBudgetMs - (Date.now() - startedAt)));
        } catch (retryErr) {
          if (options.signal?.aborted) throw new Error('Aborted');
          const retryTimeout = retryErr instanceof Error && retryErr.name === 'TimeoutError';
          const retryCooldown =
            retryErr instanceof PollinationsRateLimitError ? retryErr.retryAfterSec : undefined;
          return {
            imageUrl: scene.imageUrl,
            source: 'offline',
            prompt,
            seed,
            cached: false,
            timedOut: retryTimeout,
            rateLimitRetrySec: retryCooldown,
          };
        }
      }
      return {
        imageUrl: scene.imageUrl,
        source: 'offline',
        prompt,
        seed,
        cached: false,
        timedOut: false,
        rateLimitRetrySec: err.retryAfterSec,
      };
    }

    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      imageUrl: scene.imageUrl,
      source: 'offline',
      prompt,
      seed,
      cached: false,
      timedOut: isTimeout,
    };
  }
}

/**
 * Pure pagination helper for the transaction breakdown list below the artwork:
 * starts at 5 visible entries and expands by +10 per click until all items are visible.
 */
export const ART_DETAIL_INITIAL_VISIBLE = 5;
export const ART_DETAIL_PAGE_STEP = 10;

export function getArtDetailPagination(totalCount: number, visibleCount: number): {
  shownCount: number;
  remainingCount: number;
  nextStepCount: number;
  canShowMore: boolean;
  canCollapse: boolean;
} {
  const safeTotal = Math.max(0, Math.floor(totalCount));
  const safeVisible = Math.max(ART_DETAIL_INITIAL_VISIBLE, Math.floor(visibleCount));
  const shownCount = Math.min(safeTotal, safeVisible);
  const remainingCount = Math.max(0, safeTotal - shownCount);
  const nextStepCount = Math.min(ART_DETAIL_PAGE_STEP, remainingCount);
  return {
    shownCount,
    remainingCount,
    nextStepCount,
    canShowMore: remainingCount > 0,
    canCollapse: safeTotal > ART_DETAIL_INITIAL_VISIBLE && shownCount > ART_DETAIL_INITIAL_VISIBLE,
  };
}
