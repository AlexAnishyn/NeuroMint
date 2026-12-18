/**
 * Pure chart scaling and focused-series viewport visibility helpers for Analytics
 * and Fullscreen charts.
 */

/**
 * Computes the strict Y-axis maximum strictly from the active visible values
 * for the selected calendar period & slice (never inflated by out-of-period data).
 */
export function computeVisiblePeriodMax(values: number[]): number {
  let max = 0;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (Number.isFinite(v) && v > max) {
      max = v;
    }
  }
  return max > 0 ? max : 1;
}

/**
 * Temporarily promotes the selected/focused indicator to index 0 so it is always
 * immediately visible in the screen viewport while selected. As soon as focus is
 * cleared (`focusedId === null`), returns the exact original order unchanged.
 */
export function reorderSeriesWithFocus<T extends { id: string }>(
  items: T[],
  focusedId: string | null
): T[] {
  if (!focusedId || items.length <= 1) return items;
  const idx = items.findIndex((item) => item.id === focusedId);
  if (idx <= 0) return items;
  return [items[idx], ...items.slice(0, idx), ...items.slice(idx + 1)];
}

export interface ChartScrollTargetInput {
  pointXs: number[];
  values: number[];
  currentScrollLeft: number;
  viewportWidth: number;
  contentWidth: number;
  edgeMargin?: number;
}

/**
 * Determines whether a focused series' active data points are currently visible
 * inside the horizontal scroll viewport. If already visible, returns `null`
 * (no unnecessary scroll). If off-screen, returns a clamped target `scrollLeft`
 * that brings the focused line's active data into the visible portion of the screen.
 */
export function computeChartScrollTarget({
  pointXs,
  values,
  currentScrollLeft,
  viewportWidth,
  contentWidth,
  edgeMargin = 28,
}: ChartScrollTargetInput): number | null {
  const maxScroll = Math.max(0, contentWidth - viewportWidth);
  if (maxScroll <= 2 || pointXs.length === 0 || viewportWidth <= 0) {
    return null;
  }

  const activeXs: number[] = [];
  let peakVal = -1;
  let peakX = pointXs[0];

  for (let i = 0; i < pointXs.length; i += 1) {
    const v = values[i] ?? 0;
    const x = pointXs[i];
    if (v > 0) {
      activeXs.push(x);
    }
    if (v > peakVal) {
      peakVal = v;
      peakX = x;
    }
  }

  const viewLeft = currentScrollLeft + edgeMargin;
  const viewRight = currentScrollLeft + viewportWidth - edgeMargin;

  // Check if at least one active point (or the peak point) is already clearly visible
  const targetXs = activeXs.length > 0 ? activeXs : [peakX];
  const anyVisible = targetXs.some((x) => x >= viewLeft && x <= viewRight);
  if (anyVisible) {
    return null;
  }

  // Center the active span (or peak point if span is wider than viewport)
  const minX = Math.min(...targetXs);
  const maxX = Math.max(...targetXs);
  const spanCenter = maxX - minX <= viewportWidth - edgeMargin * 2 ? (minX + maxX) / 2 : peakX;
  const rawTarget = Math.round(spanCenter - viewportWidth / 2);
  return Math.max(0, Math.min(maxScroll, rawTarget));
}

export const TOTAL_SERIES_ID = '__total__';
export const TOTAL_SERIES_COLOR = '#0ea5e9';
export const FULLSCREEN_MIN_ZOOM = 1;
export const FULLSCREEN_MAX_ZOOM = 4.5;

export interface SeriesLike {
  id: string;
  name: string;
  color: string;
  values: number[];
  isTotal?: boolean;
}

export interface TotalSeriesItem extends SeriesLike {
  total: number;
  isTotal: true;
}

/**
 * Builds a synthetic "Total" ("Всего") series summing all non-excluded sub-series
 * at every bucket. Only created when there are at least 2 sub-series to aggregate.
 */
export function buildTotalSeries(
  subSeries: ReadonlyArray<{ id: string; values: number[] }>,
  label: string,
  excludedIds: readonly string[] = []
): TotalSeriesItem | null {
  if (subSeries.length <= 1) return null;
  const bucketCount = subSeries[0]?.values.length ?? 0;
  const excludedSet = new Set(excludedIds);
  const values = new Array<number>(bucketCount).fill(0);

  for (const s of subSeries) {
    if (s.id === TOTAL_SERIES_ID || excludedSet.has(s.id)) continue;
    for (let i = 0; i < bucketCount; i += 1) {
      const v = s.values[i] ?? 0;
      if (Number.isFinite(v) && v > 0) {
        values[i] += v;
      }
    }
  }

  const total = values.reduce((acc, v) => acc + v, 0);
  return {
    id: TOTAL_SERIES_ID,
    name: label,
    color: TOTAL_SERIES_COLOR,
    values,
    total,
    isTotal: true,
  };
}

/**
 * Ephemerally toggles an indicator's excluded state without mutating the input array.
 */
export function toggleExcludedSeriesId(
  excludedIds: readonly string[],
  id: string
): string[] {
  if (excludedIds.includes(id)) {
    return excludedIds.filter((item) => item !== id);
  }
  return [...excludedIds, id];
}

/**
 * Computes the strict Y-axis maximum from currently visible (non-excluded) series.
 * If `focusedId` is active and not excluded, scales tightly to that focused series.
 */
export function computeActiveChartMax(
  series: ReadonlyArray<{ id: string; values: number[] }>,
  focusedId: string | null,
  excludedIds: readonly string[] = []
): number {
  const excludedSet = new Set(excludedIds);
  const visible = series.filter((s) => !excludedSet.has(s.id));
  if (visible.length === 0) return 1;

  if (focusedId && !excludedSet.has(focusedId)) {
    const focused = visible.find((s) => s.id === focusedId);
    if (focused) {
      return computeVisiblePeriodMax(focused.values);
    }
  }

  return computeVisiblePeriodMax(visible.flatMap((s) => s.values));
}

export interface FullscreenScrollZoomInput {
  startZoom: number;
  targetZoom: number;
  startScrollLeft: number;
  startScrollTop: number;
  startMidX: number; // relative to scroll viewport left
  startMidY: number; // relative to scroll viewport top
  currentMidX: number;
  currentMidY: number;
  baseContentWidth: number;
  baseContentHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  minZoom?: number;
  maxZoom?: number;
}

export interface FullscreenScrollZoomResult {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
}

/**
 * Anchors the chart content point under the two-finger pinch midpoint while scaling
 * a scrollable fullscreen SVG plot, returning clamped zoom + scroll offsets.
 */
export function computeFullscreenScrollZoom(
  input: FullscreenScrollZoomInput
): FullscreenScrollZoomResult {
  const minZoom = input.minZoom ?? FULLSCREEN_MIN_ZOOM;
  const maxZoom = input.maxZoom ?? FULLSCREEN_MAX_ZOOM;
  const safeStartZoom = Math.max(minZoom, Number.isFinite(input.startZoom) ? input.startZoom : minZoom);
  const rawNextZoom = Number.isFinite(input.targetZoom) ? input.targetZoom : safeStartZoom;
  const clampedZoom = Math.max(minZoom, Math.min(maxZoom, rawNextZoom));
  const zoom = Number(clampedZoom.toFixed(3));

  const nextContentWidth = Math.round(input.baseContentWidth * zoom);
  const nextContentHeight = Math.round(input.baseContentHeight * zoom);
  const maxScrollLeft = Math.max(0, nextContentWidth - input.viewportWidth);
  const maxScrollTop = Math.max(0, nextContentHeight - input.viewportHeight);

  if (zoom <= minZoom + 0.005) {
    return {
      zoom: minZoom,
      scrollLeft: Math.max(0, Math.min(maxScrollLeft, Math.round(input.startScrollLeft))),
      scrollTop: 0,
    };
  }

  const ratio = zoom / safeStartZoom;
  const anchorContentX = input.startScrollLeft + input.startMidX;
  const anchorContentY = input.startScrollTop + input.startMidY;

  const rawScrollLeft = anchorContentX * ratio - input.currentMidX;
  const rawScrollTop = anchorContentY * ratio - input.currentMidY;

  return {
    zoom,
    scrollLeft: Math.max(0, Math.min(maxScrollLeft, Math.round(rawScrollLeft))),
    scrollTop: Math.max(0, Math.min(maxScrollTop, Math.round(rawScrollTop))),
  };
}

/**
 * Smooth ease-out cubic curve clamped cleanly to [0, 1].
 */
export function easeOutCubic(rawProgress: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(rawProgress) ? rawProgress : 1));
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Computes an intermediate counter value strictly grounded in the real target number:
 * - Never fabricates fractional decimals for integer targets (e.g. target=7 counts 0→1→2→...→7).
 * - Preserves 2-decimal steps only when the real target itself has cents/kopecks.
 * - Always lands on the exact target value at progress >= 1 and 0 at progress <= 0.
 */
export function computeRealAnimatedAmount(targetValue: number, progress: number): number {
  if (!Number.isFinite(targetValue) || targetValue === 0) return 0;
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
  if (p <= 0) return 0;
  if (p >= 1) return targetValue;

  const sign = targetValue < 0 ? -1 : 1;
  const absTarget = Math.abs(targetValue);
  const hasRealDecimals = Math.abs(absTarget - Math.round(absTarget)) >= 0.005;

  if (!hasRealDecimals) {
    const intTarget = Math.round(absTarget);
    const stepped = Math.min(intTarget, Math.floor(intTarget * p + 0.5));
    return sign * stepped;
  }

  const targetCents = Math.round(absTarget * 100);
  const steppedCents = Math.min(targetCents, Math.round(targetCents * p));
  return sign * (steppedCents / 100);
}


