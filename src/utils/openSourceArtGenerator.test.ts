import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExchangeRates, Transaction } from '../types';
import { buildArtSceneModel, estimateHotspotBoxPct } from './artSceneModel';
import {
  ART_DETAIL_INITIAL_VISIBLE,
  ART_DETAIL_PAGE_STEP,
  POLLINATIONS_DEFAULT_TIMEOUT_MS,
  POLLINATIONS_OUTPUT_HEIGHT,
  POLLINATIONS_OUTPUT_WIDTH,
  POLLINATIONS_REQUEST_HEIGHT,
  POLLINATIONS_REQUEST_WIDTH,
  buildPollinationsArtPrompt,
  buildPollinationsImageUrl,
  clearOpenSourceArtCache,
  computePollinationsWatermarkCrop,
  computeSaliencyGrid,
  describeSpatialZone,
  generatePollinationsArtWithFallback,
  getArtDetailPagination,
  mapCategoryToVisualObject,
  parsePollinationsRetryAfterSec,
  snapHotspotsToPixelSaliency,
} from './openSourceArtGenerator';

const RATES: ExchangeRates = { USD: 41.2, EUR: 44.5, RUB: 0.43 };

const REF_TXS: Transaction[] = [
  {
    id: '1',
    title: 'Зарплата',
    amount: 83000,
    currency: 'UAH',
    amountUAH: 83000,
    type: 'income',
    category: '💼 Зарплата',
    date: '2026-11-01',
  },
  {
    id: '2',
    title: 'Аренда квартиры',
    amount: 16600,
    currency: 'UAH',
    amountUAH: 16600,
    type: 'expense',
    category: '🏠 Жильё',
    date: '2026-11-02',
  },
  {
    id: '3',
    title: 'Бензин ОККО',
    amount: 3400,
    currency: 'UAH',
    amountUAH: 3400,
    type: 'expense',
    category: '🚗 Транспорт',
    date: '2026-11-05',
  },
  {
    id: '4',
    title: 'Продукты Сильпо',
    amount: 2850,
    currency: 'UAH',
    amountUAH: 2850,
    type: 'expense',
    category: '🛒 Продукты',
    date: '2026-11-08',
  },
  {
    id: '5',
    title: 'Ужин и кофе',
    amount: 1250,
    currency: 'UAH',
    amountUAH: 1250,
    type: 'expense',
    category: '☕ Кафе',
    date: '2026-11-10',
  },
];

function makeFakeImageResponse(byteSize = 512): Response {
  const bytes = new Uint8Array(byteSize);
  bytes.fill(0xab);
  return new Response(bytes, {
    status: 200,
    headers: { 'content-type': 'image/jpeg' },
  });
}

test('buildPollinationsArtPrompt places each category object into the exact spatial zone of its rendered amount', () => {
  const aztec = buildArtSceneModel('aztec', REF_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  const prompt = buildPollinationsArtPrompt(aztec);

  assert.ok(prompt.includes('3:4 vertical'), 'Prompt should specify 3:4 portrait aspect ratio');
  assert.ok(prompt.includes('Mesoamerican jungle ruins'), 'Prompt should describe world scene');
  assert.ok(prompt.includes('STRICTLY NO TEXT'), 'Prompt must enforce no garbled AI text');
  assert.ok(prompt.includes('NO NUMBERS'), 'Prompt must forbid AI-drawn numbers');
  assert.ok(prompt.includes('NO WATERMARKS'), 'Prompt must forbid watermarks');
  assert.ok(
    prompt.includes('densely packed with vibrant diverse objects'),
    'Prompt must request rich diverse objects across the scene'
  );

  const categorySpots = aztec.hotspots.filter((h) => h.kind === 'category');
  categorySpots.forEach((spot) => {
    const expectedZone = describeSpatialZone(spot.xPct, spot.yPct);
    const expectedObj = mapCategoryToVisualObject(spot.label, spot.categoryId, spot.txType);
    assert.ok(
      prompt.includes(`in the ${expectedZone} area place ${expectedObj}`),
      `Prompt missing exact spatial object binding for "${spot.label}" at (${spot.xPct}, ${spot.yPct})`
    );
  });

  // Diverse extra categories also map to distinctive landmarks
  assert.ok(mapCategoryToVisualObject('Аптека', '💊 Здоровье', 'expense').includes('apothecary'));
  assert.ok(mapCategoryToVisualObject('Коммуналка', '💡 Коммуналка', 'expense').includes('lantern'));
});

test('snapHotspotsToPixelSaliency binds category sums onto real painted visual landmarks with zero overlaps', () => {
  const scene = buildArtSceneModel('aztec', REF_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  const W = 96;
  const H = 128;
  // Flat calm sky/ground background (zero edges)
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i += 1) {
    rgba[i * 4] = 95;
    rgba[i * 4 + 1] = 125;
    rgba[i * 4 + 2] = 155;
    rgba[i * 4 + 3] = 255;
  }

  // Paint high-contrast checkered landmark objects shifted slightly (+8% X, +6% Y) from each category's initial anchor
  const targetCenters = new Map<string, { xPct: number; yPct: number }>();
  scene.hotspots
    .filter((h) => h.kind === 'category')
    .forEach((spot, idx) => {
      const txPct = Math.max(20, Math.min(80, spot.xPct + (idx % 2 === 0 ? 7 : -7)));
      const tyPct = Math.max(40, Math.min(84, spot.yPct + (idx % 2 === 0 ? 5 : -4)));
      targetCenters.set(spot.id, { xPct: txPct, yPct: tyPct });

      const cx = Math.round((txPct / 100) * W);
      const cy = Math.round((tyPct / 100) * H);
      for (let dy = -5; dy <= 5; dy += 1) {
        for (let dx = -5; dx <= 5; dx += 1) {
          const px = cx + dx;
          const py = cy + dy;
          if (px < 1 || px >= W - 1 || py < 1 || py >= H - 1) continue;
          const checker = (dx + dy) % 2 === 0;
          const o = (py * W + px) * 4;
          rgba[o] = checker ? 255 : 20;
          rgba[o + 1] = checker ? 210 : 15;
          rgba[o + 2] = checker ? 30 : 10;
        }
      }
    });

  const saliency = computeSaliencyGrid(rgba, W, H);
  const snapped = snapHotspotsToPixelSaliency(scene.hotspots, scene.dateCorner, saliency, W, H);

  // Balance/Income/Expenses remain pinned in top sky triad
  const bal = snapped.find((h) => h.id === 'balance')!;
  const origBal = scene.hotspots.find((h) => h.id === 'balance')!;
  assert.equal(bal.xPct, origBal.xPct);
  assert.ok(bal.yPct <= 15);

  // Category sums moved measurably closer to the painted visual landmarks
  let closerCount = 0;
  snapped
    .filter((h) => h.kind === 'category')
    .forEach((spot) => {
      const orig = scene.hotspots.find((h) => h.id === spot.id)!;
      const target = targetCenters.get(spot.id)!;
      const origDist = Math.hypot(orig.xPct - target.xPct, orig.yPct - target.yPct);
      const snappedDist = Math.hypot(spot.xPct - target.xPct, spot.yPct - target.yPct);
      if (snappedDist < origDist) closerCount += 1;
    });
  assert.ok(closerCount >= 3, `Expected snapped categories to move toward painted landmarks (${closerCount} moved closer)`);

  // Zero pairwise overlaps after snapping
  for (let i = 0; i < snapped.length; i += 1) {
    for (let j = i + 1; j < snapped.length; j += 1) {
      const a = snapped[i];
      const b = snapped[j];
      const boxA = estimateHotspotBoxPct(a);
      const boxB = estimateHotspotBoxPct(b);
      const overlapX = Math.abs(a.xPct - b.xPct) < (boxA.wPct + boxB.wPct) / 2;
      const overlapY = Math.abs(a.yPct - b.yPct) < (boxA.hPct + boxB.hPct) / 2;
      assert.equal(overlapX && overlapY, false, `Snapped overlap: ${a.id} vs ${b.id}`);
    }
  }
});

test('buildPollinationsImageUrl requests taller 768x1120 portrait and computePollinationsWatermarkCrop cleanly trims bottom watermark strip to exact 3:4', () => {
  assert.equal(POLLINATIONS_DEFAULT_TIMEOUT_MS, 15_000);
  assert.equal(POLLINATIONS_REQUEST_WIDTH, 768);
  assert.equal(POLLINATIONS_REQUEST_HEIGHT, 1120);
  const url = buildPollinationsImageUrl('enchanted forest clearing', 42);
  assert.ok(url.startsWith('https://image.pollinations.ai/prompt/'));
  assert.ok(url.includes('width=768&height=1120'));
  assert.ok(url.includes('model=flux'));
  assert.ok(url.includes('nologo=true'));

  // Standard 768x1120 response -> crops exact top 768x1024, discarding bottom 96px (8.57%) watermark band
  const cropTall = computePollinationsWatermarkCrop(768, 1120);
  assert.deepEqual(cropTall, {
    sx: 0,
    sy: 0,
    sw: 768,
    sh: 1024,
    outWidth: POLLINATIONS_OUTPUT_WIDTH,
    outHeight: POLLINATIONS_OUTPUT_HEIGHT,
  });
  assert.ok(1120 - (cropTall.sy + cropTall.sh) >= 90, 'Must discard >= 90px bottom watermark margin');

  // Even if server ignores tall height and returns 768x1024, still trims bottom >= 8.5% while preserving exact 3:4
  const cropStd = computePollinationsWatermarkCrop(768, 1024);
  assert.equal(cropStd.sy, 0);
  assert.ok(1024 - cropStd.sh >= 85, 'Must discard bottom watermark strip on 768x1024 too');
  assert.ok(Math.abs(cropStd.sw / cropStd.sh - 0.75) < 0.01, 'Cropped region must keep 3:4 aspect ratio');
});

test('repeated Generate clicks always retry Pollinations fresh (timeout -> offline, next click -> Pollinations, next click -> timeout)', async () => {
  clearOpenSourceArtCache();
  const scene = buildArtSceneModel('aztec', REF_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');
  let callIndex = 0;

  const alternatingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    callIndex += 1;
    if (callIndex === 2) {
      return makeFakeImageResponse();
    }
    // Calls 1 and 3 hang until aborted by timeout
    return await new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('Aborted due to timeout')), {
        once: true,
      });
    });
  }) as typeof fetch;

  const first = await generatePollinationsArtWithFallback(
    scene,
    { fetchImpl: alternatingFetch, timeoutMs: 50, bypassCache: true },
    1
  );
  assert.equal(first.source, 'offline');
  assert.equal(first.timedOut, true);
  assert.equal(first.imageUrl, scene.imageUrl);

  const second = await generatePollinationsArtWithFallback(
    scene,
    { fetchImpl: alternatingFetch, timeoutMs: 50, bypassCache: true },
    2
  );
  assert.equal(second.source, 'pollinations');
  assert.equal(second.timedOut, false);
  assert.ok(second.imageUrl.startsWith('data:image/jpeg;base64,'));

  const third = await generatePollinationsArtWithFallback(
    scene,
    { fetchImpl: alternatingFetch, timeoutMs: 50, bypassCache: true },
    3
  );
  assert.equal(third.source, 'offline');
  assert.equal(third.timedOut, true);
  assert.equal(callIndex, 3, 'Every Generate attempt must invoke Pollinations fresh');
});

test('getArtDetailPagination starts at 5 items and steps cleanly by +10 until exhausted with collapse support', () => {
  assert.equal(ART_DETAIL_INITIAL_VISIBLE, 5);
  assert.equal(ART_DETAIL_PAGE_STEP, 10);

  assert.deepEqual(getArtDetailPagination(3, 5), {
    shownCount: 3,
    remainingCount: 0,
    nextStepCount: 0,
    canShowMore: false,
    canCollapse: false,
  });

  assert.deepEqual(getArtDetailPagination(18, 5), {
    shownCount: 5,
    remainingCount: 13,
    nextStepCount: 10,
    canShowMore: true,
    canCollapse: false,
  });

  assert.deepEqual(getArtDetailPagination(18, 15), {
    shownCount: 15,
    remainingCount: 3,
    nextStepCount: 3,
    canShowMore: true,
    canCollapse: true,
  });

  assert.deepEqual(getArtDetailPagination(18, 25), {
    shownCount: 18,
    remainingCount: 0,
    nextStepCount: 0,
    canShowMore: false,
    canCollapse: true,
  });
});

test('handles Pollinations HTTP 402 FREE_LIMIT cleanly with Retry-After parsing', async () => {
  assert.equal(
    parsePollinationsRetryAfterSec(
      null,
      '{"status":402,"error":{"code":"FREE_LIMIT","message":"Free limit reached: 1 image every 45 seconds per network. Retry after 32s"}}'
    ),
    32
  );
  assert.equal(parsePollinationsRetryAfterSec('19', ''), 19);

  clearOpenSourceArtCache();
  const scene = buildArtSceneModel('aztec', REF_TXS, 'Ноябрь 2026', 'ru', 'UAH', RATES, 0, 'base');

  const rateLimitedFetch = (async () =>
    new Response(
      JSON.stringify({
        status: 402,
        error: { code: 'FREE_LIMIT', message: 'Free limit reached. Retry after 34s' },
      }),
      { status: 402, headers: { 'content-type': 'application/json' } }
    )) as typeof fetch;

  const res = await generatePollinationsArtWithFallback(
    scene,
    { fetchImpl: rateLimitedFetch, timeoutMs: 15_000, bypassCache: true },
    99
  );
  assert.equal(res.source, 'offline');
  assert.equal(res.timedOut, false);
  assert.equal(res.rateLimitRetrySec, 34);
  assert.equal(res.imageUrl, scene.imageUrl);
});
