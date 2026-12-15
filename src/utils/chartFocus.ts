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
