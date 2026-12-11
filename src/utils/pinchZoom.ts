export interface Point2D {
  x: number;
  y: number;
}

export interface ZoomTransform {
  scale: number;
  x: number;
  y: number;
}

export interface ViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const MIN_ZOOM_SCALE = 1;
export const MAX_ZOOM_SCALE = 3.5;
export const IDENTITY_ZOOM: ZoomTransform = { scale: 1, x: 0, y: 0 };

export function clampZoomScale(
  scale: number,
  min = MIN_ZOOM_SCALE,
  max = MAX_ZOOM_SCALE
): number {
  if (!Number.isFinite(scale)) return min;
  return Math.max(min, Math.min(max, scale));
}

export function getTouchDistance(p1: Point2D, p2: Point2D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.hypot(dx, dy);
}

export function getTouchMidpoint(p1: Point2D, p2: Point2D): Point2D {
  return {
    x: (p1.x + p2.x) / 2,
    y: (p1.y + p2.y) / 2,
  };
}

export function clampPanOffset(
  x: number,
  y: number,
  scale: number,
  viewportWidth: number,
  viewportHeight: number
): Point2D {
  if (scale <= MIN_ZOOM_SCALE + 0.001 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0 };
  }
  const maxX = ((scale - 1) * viewportWidth) / 2;
  const maxY = ((scale - 1) * viewportHeight) / 2;
  return {
    x: Math.max(-maxX, Math.min(maxX, Number.isFinite(x) ? x : 0)),
    y: Math.max(-maxY, Math.min(maxY, Number.isFinite(y) ? y : 0)),
  };
}

export interface PinchTransformInput {
  startScale: number;
  startPan: Point2D;
  startDistance: number;
  currentDistance: number;
  startMidpoint: Point2D;
  currentMidpoint: Point2D;
  viewport: ViewportRect;
}

/**
 * Computes the next zoom scale and clamped pan translation for a 2-finger pinch gesture,
 * anchoring the artwork point beneath the fingers' midpoint so spreading zooms in smoothly
 * and pinching zooms back out to 1x centered.
 */
export function computePinchTransform(input: PinchTransformInput): ZoomTransform {
  const safeStartDist = Math.max(8, input.startDistance);
  const ratio = Math.max(0.1, input.currentDistance) / safeStartDist;
  const nextScale = clampZoomScale(input.startScale * ratio);

  if (nextScale <= MIN_ZOOM_SCALE + 0.01) {
    return IDENTITY_ZOOM;
  }

  const centerX = input.viewport.left + input.viewport.width / 2;
  const centerY = input.viewport.top + input.viewport.height / 2;

  // Content point in unscaled coordinates under the initial pinch midpoint
  const startRelX = input.startMidpoint.x - centerX;
  const startRelY = input.startMidpoint.y - centerY;
  const contentX = (startRelX - input.startPan.x) / Math.max(0.01, input.startScale);
  const contentY = (startRelY - input.startPan.y) / Math.max(0.01, input.startScale);

  // Place that same content point under the current pinch midpoint at the new scale
  const curRelX = input.currentMidpoint.x - centerX;
  const curRelY = input.currentMidpoint.y - centerY;
  const rawX = curRelX - contentX * nextScale;
  const rawY = curRelY - contentY * nextScale;

  const clamped = clampPanOffset(rawX, rawY, nextScale, input.viewport.width, input.viewport.height);
  return {
    scale: Number(nextScale.toFixed(4)),
    x: Math.round(clamped.x * 100) / 100,
    y: Math.round(clamped.y * 100) / 100,
  };
}

export function computeZoomAroundPoint(
  current: ZoomTransform,
  nextScaleRaw: number,
  focalPoint: Point2D,
  viewport: ViewportRect
): ZoomTransform {
  const nextScale = clampZoomScale(nextScaleRaw);
  if (nextScale <= MIN_ZOOM_SCALE + 0.01) {
    return IDENTITY_ZOOM;
  }
  const centerX = viewport.left + viewport.width / 2;
  const centerY = viewport.top + viewport.height / 2;
  const relX = focalPoint.x - centerX;
  const relY = focalPoint.y - centerY;
  const contentX = (relX - current.x) / Math.max(0.01, current.scale);
  const contentY = (relY - current.y) / Math.max(0.01, current.scale);
  const rawX = relX - contentX * nextScale;
  const rawY = relY - contentY * nextScale;
  const clamped = clampPanOffset(rawX, rawY, nextScale, viewport.width, viewport.height);
  return {
    scale: Number(nextScale.toFixed(4)),
    x: Math.round(clamped.x * 100) / 100,
    y: Math.round(clamped.y * 100) / 100,
  };
}
