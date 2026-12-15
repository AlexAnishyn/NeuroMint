import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeChartScrollTarget,
  computeVisiblePeriodMax,
  reorderSeriesWithFocus,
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
