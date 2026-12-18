import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TOTAL_SERIES_ID,
  buildTotalSeries,
  computeActiveChartMax,
  computeChartScrollTarget,
  computeFullscreenScrollZoom,
  computeRealAnimatedAmount,
  computeVisiblePeriodMax,
  easeOutCubic,
  reorderSeriesWithFocus,
  toggleExcludedSeriesId,
} from './chartFocus';

test('computeVisiblePeriodMax uses strictly the maximum value of the active visible period', () => {
  assert.equal(computeVisiblePeriodMax([0, 450, 1200, 800]), 1200);
  assert.equal(computeVisiblePeriodMax([0, 0, 0]), 1);
  assert.equal(computeVisiblePeriodMax([]), 1);
  assert.equal(computeVisiblePeriodMax([Number.NaN, -5, 320.5, Infinity]), 320.5);
});

test('reorderSeriesWithFocus moves selected indicator to front and restores exact original order on deselect', () => {
  const original = [
    { id: 's1', name: 'Food' },
    { id: 's2', name: 'Gas' },
    { id: 's3', name: 'Water' },
    { id: 's4', name: 'Internet' },
  ];

  const focused = reorderSeriesWithFocus(original, 's4');
  assert.deepEqual(
    focused.map((s) => s.id),
    ['s4', 's1', 's2', 's3']
  );

  // Deselect returns original exact order without mutating input
  const restored = reorderSeriesWithFocus(original, null);
  assert.deepEqual(
    restored.map((s) => s.id),
    ['s1', 's2', 's3', 's4']
  );
  assert.deepEqual(
    original.map((s) => s.id),
    ['s1', 's2', 's3', 's4']
  );
});

test('computeChartScrollTarget leaves viewport alone when active point is visible and scrolls cleanly when off-screen', () => {
  const xs = [60, 140, 220, 300, 380, 460, 540, 620, 700];

  // Active point at x=140 is already inside [0..320] -> returns null
  assert.equal(
    computeChartScrollTarget({
      pointXs: xs,
      values: [0, 500, 0, 0, 0, 0, 0, 0, 0],
      currentScrollLeft: 0,
      viewportWidth: 320,
      contentWidth: 760,
    }),
    null
  );

  // Active point at x=620 is off-screen right when scrollLeft=0 -> centers around 620, clamped to maxScroll=440
  const scrollRight = computeChartScrollTarget({
    pointXs: xs,
    values: [0, 0, 0, 0, 0, 0, 0, 900, 0],
    currentScrollLeft: 0,
    viewportWidth: 320,
    contentWidth: 760,
  });
  assert.ok(scrollRight !== null);
  assert.ok(scrollRight >= 300 && scrollRight <= 440, `Expected right scroll in [300..440], got ${scrollRight}`);

  // Active point at x=60 is off-screen left when scrollLeft=400 -> scrolls back to 0
  const scrollLeft = computeChartScrollTarget({
    pointXs: xs,
    values: [750, 0, 0, 0, 0, 0, 0, 0, 0],
    currentScrollLeft: 400,
    viewportWidth: 320,
    contentWidth: 760,
  });
  assert.equal(scrollLeft, 0);
});

test('buildTotalSeries sums non-excluded sub-series and dynamically updates when a large item is excluded', () => {
  const sub = [
    { id: 'rent', values: [15000, 15000, 16000] },
    { id: 'light', values: [800, 950, 900] },
    { id: 'water', values: [400, 450, 500] },
  ];

  // Single series needs no Total line
  assert.equal(buildTotalSeries([sub[0]], 'Всего'), null);

  // Full total across all 3 utilities
  const totalAll = buildTotalSeries(sub, 'Всего');
  assert.ok(totalAll);
  assert.equal(totalAll.id, TOTAL_SERIES_ID);
  assert.equal(totalAll.isTotal, true);
  assert.deepEqual(totalAll.values, [16200, 16400, 17400]);
  assert.equal(totalAll.total, 50000);

  // Excluding huge rent recalculates Total from light + water only
  const totalWithoutRent = buildTotalSeries(sub, 'Всего', ['rent']);
  assert.ok(totalWithoutRent);
  assert.deepEqual(totalWithoutRent.values, [1200, 1400, 1400]);
  assert.equal(totalWithoutRent.total, 4000);
});

test('toggleExcludedSeriesId and computeActiveChartMax rescale Y-axis cleanly when huge outlier is excluded', () => {
  const sub = [
    { id: 'rent', values: [15000, 16000] },
    { id: 'light', values: [800, 950] },
    { id: 'water', values: [400, 500] },
  ];
  const total = buildTotalSeries(sub, 'Всего')!;
  const all = [total, ...sub];

  // Unexcluded max is Total peak (17450)
  assert.equal(computeActiveChartMax(all, null, []), 17450);

  // Exclude rent + update Total -> Y-axis drops from 17450 to 1450 so light & water fill the chart!
  const ex1 = toggleExcludedSeriesId([], 'rent');
  assert.deepEqual(ex1, ['rent']);
  const updatedAll = [buildTotalSeries(sub, 'Всего', ex1)!, ...sub];
  assert.equal(computeActiveChartMax(updatedAll, null, ex1), 1450);

  // Also excluding Total scales strictly to the largest remaining individual line (950)
  const ex2 = toggleExcludedSeriesId(ex1, TOTAL_SERIES_ID);
  assert.equal(computeActiveChartMax(updatedAll, null, ex2), 950);

  // Toggle rent back on restores it cleanly
  const ex3 = toggleExcludedSeriesId(ex2, 'rent');
  assert.deepEqual(ex3, [TOTAL_SERIES_ID]);
});

test('computeFullscreenScrollZoom anchors pinch midpoint and clamps zoom & scroll offsets', () => {
  const zoomed = computeFullscreenScrollZoom({
    startZoom: 1,
    targetZoom: 2,
    startScrollLeft: 0,
    startScrollTop: 0,
    startMidX: 200,
    startMidY: 150,
    currentMidX: 200,
    currentMidY: 150,
    baseContentWidth: 600,
    baseContentHeight: 300,
    viewportWidth: 400,
    viewportHeight: 300,
  });

  assert.equal(zoomed.zoom, 2);
  // Point (200, 150) at 1x maps to (400, 300) at 2x -> scrollLeft = 400 - 200 = 200, scrollTop = 300 - 150 = 150
  assert.equal(zoomed.scrollLeft, 200);
  assert.equal(zoomed.scrollTop, 150);

  // Clamping above maxZoom (4.5) and below minZoom (1)
  const clampedMax = computeFullscreenScrollZoom({
    startZoom: 2,
    targetZoom: 10,
    startScrollLeft: 200,
    startScrollTop: 150,
    startMidX: 200,
    startMidY: 150,
    currentMidX: 200,
    currentMidY: 150,
    baseContentWidth: 600,
    baseContentHeight: 300,
    viewportWidth: 400,
    viewportHeight: 300,
  });
  assert.equal(clampedMax.zoom, 4.5);
  assert.ok(clampedMax.scrollLeft <= Math.round(600 * 4.5) - 400);
  assert.ok(clampedMax.scrollTop <= Math.round(300 * 4.5) - 300);

  const clampedMin = computeFullscreenScrollZoom({
    startZoom: 2,
    targetZoom: 0.4,
    startScrollLeft: 120,
    startScrollTop: 150,
    startMidX: 200,
    startMidY: 150,
    currentMidX: 200,
    currentMidY: 150,
    baseContentWidth: 600,
    baseContentHeight: 300,
    viewportWidth: 400,
    viewportHeight: 300,
  });
  assert.equal(clampedMin.zoom, 1);
  assert.equal(clampedMin.scrollTop, 0);
});

test('easeOutCubic and computeRealAnimatedAmount count real integers without inventing fake decimals', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5 && easeOutCubic(0.5) < 1);

  // Small integer (7): counts smoothly 0 -> 1 -> ... -> 7 with strictly integer steps (zero fake decimals!)
  const seen = new Set<number>();
  for (let i = 0; i <= 20; i += 1) {
    const val = computeRealAnimatedAmount(7, i / 20);
    assert.equal(Number.isInteger(val), true, `Expected integer step for target=7, got ${val}`);
    assert.ok(val >= 0 && val <= 7);
    seen.add(val);
  }
  assert.equal(computeRealAnimatedAmount(7, 0), 0);
  assert.equal(computeRealAnimatedAmount(7, 1), 7);
  assert.ok(seen.has(1) && seen.has(3) && seen.has(5) && seen.has(7));

  // Real decimal amount (8.50): preserves real 2-decimal precision cleanly
  assert.equal(computeRealAnimatedAmount(8.5, 0), 0);
  assert.equal(computeRealAnimatedAmount(8.5, 0.5), 4.25);
  assert.equal(computeRealAnimatedAmount(8.5, 1), 8.5);
});
