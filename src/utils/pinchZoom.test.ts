import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDENTITY_ZOOM,
  MAX_ZOOM_SCALE,
  MIN_ZOOM_SCALE,
  clampPanOffset,
  clampZoomScale,
  computePinchTransform,
  computeZoomAroundPoint,
  getTouchDistance,
  getTouchMidpoint,
} from './pinchZoom';

test('getTouchDistance and getTouchMidpoint compute geometry accurately', () => {
  assert.equal(getTouchDistance({ x: 0, y: 0 }, { x: 30, y: 40 }), 50);
  assert.deepEqual(getTouchMidpoint({ x: 100, y: 200 }, { x: 200, y: 400 }), { x: 150, y: 300 });
});

test('clampZoomScale enforces [1, 3.5] bounds', () => {
  assert.equal(clampZoomScale(0.4), MIN_ZOOM_SCALE);
  assert.equal(clampZoomScale(1), 1);
  assert.equal(clampZoomScale(2.25), 2.25);
  assert.equal(clampZoomScale(8), MAX_ZOOM_SCALE);
});

test('computePinchTransform zooms in when spreading two fingers and zooms out to 1x when pinching together', () => {
  const viewport = { left: 0, top: 0, width: 360, height: 480 };

  // Spread fingers from 100px -> 220px at center => scale = 2.2
  const zoomedIn = computePinchTransform({
    startScale: 1,
    startPan: { x: 0, y: 0 },
    startDistance: 100,
    currentDistance: 220,
    startMidpoint: { x: 180, y: 240 },
    currentMidpoint: { x: 180, y: 240 },
    viewport,
  });
  assert.equal(zoomedIn.scale, 2.2);
  assert.equal(zoomedIn.x, 0);
  assert.equal(zoomedIn.y, 0);

  // Pinch fingers together from 220px -> 95px => smoothly returns to 1x centered
  const zoomedOut = computePinchTransform({
    startScale: zoomedIn.scale,
    startPan: { x: 40, y: -30 },
    startDistance: 220,
    currentDistance: 95,
    startMidpoint: { x: 180, y: 240 },
    currentMidpoint: { x: 180, y: 240 },
    viewport,
  });
  assert.deepEqual(zoomedOut, IDENTITY_ZOOM);
});

test('computePinchTransform anchors off-center focal point and clamps pan within viewport edges', () => {
  const viewport = { left: 20, top: 40, width: 300, height: 400 };
  const res = computePinchTransform({
    startScale: 1,
    startPan: { x: 0, y: 0 },
    startDistance: 80,
    currentDistance: 160,
    startMidpoint: { x: 240, y: 300 },
    currentMidpoint: { x: 240, y: 300 },
    viewport,
  });
  assert.equal(res.scale, 2);
  // Focal point is to the right/bottom of center (170, 240), so artwork shifts left/up
  assert.ok(res.x < 0);
  assert.ok(res.y < 0);
  // Clamped inside maxX = (2 - 1) * 300 / 2 = 150, maxY = 200
  assert.ok(Math.abs(res.x) <= 150);
  assert.ok(Math.abs(res.y) <= 200);
});

test('clampPanOffset resets pan to (0, 0) at 1x scale and bounds extreme offsets when zoomed', () => {
  assert.deepEqual(clampPanOffset(120, -90, 1, 300, 400), { x: 0, y: 0 });
  assert.deepEqual(clampPanOffset(500, -500, 2, 300, 400), { x: 150, y: -200 });
});

test('computeZoomAroundPoint toggles cleanly between 1x and 2.2x', () => {
  const viewport = { left: 0, top: 0, width: 300, height: 400 };
  const z2 = computeZoomAroundPoint(IDENTITY_ZOOM, 2.2, { x: 150, y: 200 }, viewport);
  assert.equal(z2.scale, 2.2);
  const z1 = computeZoomAroundPoint(z2, 1, { x: 150, y: 200 }, viewport);
  assert.deepEqual(z1, IDENTITY_ZOOM);
});
