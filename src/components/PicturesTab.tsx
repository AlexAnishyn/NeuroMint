import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Maximize2, RefreshCw, X } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import {
  ART_PLATE_URLS,
  buildArtSceneModel,
  type ArtSceneHotspot,
  type ArtSceneModel,
} from '../utils/artSceneModel';
import {
  getOrInitArtDeckSession,
  stepArtDeckSession,
  type ArtDeckSessionState,
} from '../utils/artDeckSession';
import { formatMoney, txAmountUAH } from '../utils/currency';
import {
  IDENTITY_ZOOM,
  clampPanOffset,
  computePinchTransform,
  computeZoomAroundPoint,
  getTouchDistance,
  getTouchMidpoint,
  type Point2D,
  type ZoomTransform,
} from '../utils/pinchZoom';

import type { CustomCategoryDef } from '../utils/customCategories';

export interface PicturesTabProps {
  lang: LangCode;
  uiStyle: UiStyle;
  tabVisitCount?: number;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  periodTransactions: Transaction[];
  periodLabel: string;
  customCategories?: CustomCategoryDef[];
  onDownloadBinary: (bytes: Uint8Array, fileName: string, mimeType: string, successToast: string) => void;
  onToast: (msg: string) => void;
}

/**
 * Renders the composed frameless artwork (exact optical framing, mirror flip, lighting mood,
 * individual style font, corner date, 3-tier frameless typography, and same-color Income/Expense)
 * onto an offscreen 810x1080 PNG.
 */
async function renderFramelessArtToPngBytes(scene: ArtSceneModel): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = scene.imageUrl;
  });

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // non-fatal
    }
  }

  const W = 810;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // 1. Cover-fit plate with framing crop, scale, flipX, and lighting grade
  ctx.save();
  try {
    ctx.filter = scene.mood.canvasFilter;
  } catch {
    // ignore unsupported filter
  }
  const srcRatio = img.width / Math.max(1, img.height);
  const dstRatio = W / H;
  let baseW = img.width;
  let baseH = img.height;
  if (srcRatio > dstRatio) {
    baseW = img.height * dstRatio;
  } else {
    baseH = img.width / dstRatio;
  }
  const sw = baseW / scene.framing.scale;
  const sh = baseH / scene.framing.scale;
  const sx = Math.max(0, Math.min(img.width - sw, (img.width - sw) * scene.framing.posX));
  const sy = Math.max(0, Math.min(img.height - sh, (img.height - sh) * scene.framing.posY));

  if (scene.framing.flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  ctx.restore();

  // 2. Very delicate atmospheric top/bottom sky polish (zero dark muddy bands)
  const topGrad = ctx.createLinearGradient(0, 0, 0, 140);
  topGrad.addColorStop(0, 'rgba(6, 10, 20, 0.22)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 140);

  const fontStack = `"Noto Sans", ${scene.canvasFontFamily}, Georgia, serif`;

  // 3. Frameless Corner Period Date with crisp contour outline
  ctx.save();
  ctx.font = `800 25px ${fontStack}`;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = 'rgba(4, 6, 14, 0.96)';
  ctx.lineWidth = 5.4;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = scene.periodInk;
  ctx.textBaseline = 'middle';
  const dateText = scene.periodLabel.toUpperCase();
  if (scene.dateCorner === 'top-left') {
    ctx.textAlign = 'left';
    ctx.strokeText(dateText, 32, 42);
    ctx.fillText(dateText, 32, 42);
  } else if (scene.dateCorner === 'top-right') {
    ctx.textAlign = 'right';
    ctx.strokeText(dateText, W - 32, 42);
    ctx.fillText(dateText, W - 32, 42);
  } else {
    ctx.textAlign = 'left';
    ctx.strokeText(dateText, 32, H - 36);
    ctx.fillText(dateText, 32, H - 36);
  }
  ctx.restore();

  // 4. Clean 3-Tier High-Contrast Frameless Callouts (crisp dark contour + readable large scale)
  scene.hotspots.forEach((spot) => {
    const cx = Math.max(92, Math.min(W - 92, (spot.xPct / 100) * W));
    const cy = Math.max(66, Math.min(H - 54, (spot.yPct / 100) * H));
    const isBalance = spot.kind === 'balance';
    const isFlow = spot.kind === 'income' || spot.kind === 'expense';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = 'rgba(4, 6, 14, 0.98)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2.2;

    const balanceFontStack = '"Rubik", "Inter", "Noto Sans", system-ui, sans-serif';
    const labelStr = isBalance
      ? spot.label
      : isFlow
        ? `${spot.emoji} ${spot.label}`
        : spot.label;

    if (isBalance) {
      ctx.font = `800 28px ${balanceFontStack}`;
      ctx.lineWidth = 6.2;
      ctx.strokeText(labelStr, cx, cy - 34);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 34);

      ctx.font = `900 62px ${balanceFontStack}`;
      ctx.lineWidth = 7.8;
      ctx.strokeText(spot.formattedAmount, cx, cy + 18);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 18);
    } else if (isFlow) {
      ctx.font = `800 26px ${fontStack}`;
      ctx.lineWidth = 6;
      ctx.strokeText(labelStr, cx, cy - 23);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 23);

      const flowFontPx = spot.formattedAmount.length >= 11 ? 34 : 42;
      ctx.font = `900 ${flowFontPx}px ${fontStack}`;
      ctx.lineWidth = 6.8;
      ctx.strokeText(spot.formattedAmount, cx, cy + 18);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 18);
    } else {
      ctx.font = `800 24px ${fontStack}`;
      ctx.lineWidth = 5.6;
      ctx.strokeText(labelStr, cx, cy - 17);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 17);

      ctx.font = `900 32px ${fontStack}`;
      ctx.lineWidth = 6.4;
      ctx.strokeText(spot.formattedAmount, cx, cy + 17);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 17);
    }
    ctx.restore();
  });

  // Subtle corner signature (bottom-right)
  ctx.save();
  ctx.font = `700 14px ${fontStack}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 8;
  ctx.textAlign = 'right';
  ctx.fillText('NeuroMint', W - 26, H - 22);
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 0.94));
  if (!blob) throw new Error('PNG encoding failed');
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

interface ArtworkStageProps {
  scene: ArtSceneModel;
  displayedUrl: string;
  isTransitioning: boolean;
  selectedSpotId: string | null;
  fullscreen?: boolean;
  savingPng: boolean;
  lang: LangCode;
  onSelectSpot: (id: string) => void;
  onExpand?: () => void;
  onDownload: () => void;
}

function ArtworkStage({
  scene,
  displayedUrl,
  isTransitioning,
  selectedSpotId,
  fullscreen = false,
  savingPng,
  lang,
  onSelectSpot,
  onExpand,
  onDownload,
}: ArtworkStageProps) {
  const dateCornerClass =
    scene.dateCorner === 'top-left'
      ? 'top-3 left-3.5 text-left'
      : scene.dateCorner === 'top-right'
        ? 'top-3 right-3.5 text-right'
        : 'bottom-3 left-3.5 text-left';

  const imgTransform = `${scene.framing.flipX ? 'scaleX(-1) ' : ''}scale(${scene.framing.scale})`;

  return (
    <div
      data-testid={fullscreen ? 'art-fullscreen-stage' : 'art-canvas-stage'}
      data-scene-key={scene.plateKey}
      data-style-resolved={scene.resolvedStyleId}
      data-layout={scene.layoutId}
      data-date-corner={scene.dateCorner}
      data-mood={scene.mood.id}
      role={fullscreen ? undefined : 'button'}
      tabIndex={fullscreen ? undefined : 0}
      aria-label={
        fullscreen
          ? undefined
          : pickLang(
              lang,
              'Open artwork fullscreen',
              'Открыть картину на весь экран',
              'Відкрити картину на весь екран'
            )
      }
      onClick={() => {
        if (!fullscreen && onExpand) onExpand();
      }}
      onKeyDown={(e) => {
        if (!fullscreen && onExpand && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onExpand();
        }
      }}
      style={
        {
          '--art-font-family': scene.fontFamily,
        } as React.CSSProperties
      }
      className={`art-custom-font relative w-full aspect-[3/4] overflow-hidden shadow-xl select-none bg-slate-950 ${
        fullscreen ? 'rounded-[22px] max-h-[82vh] w-auto mx-auto' : 'rounded-[20px] cursor-zoom-in'
      }`}
    >
      <img
        src={displayedUrl}
        alt={pickLang(lang, 'Financial artwork', 'Финансовая картина', 'Фінансова картина')}
        decoding="async"
        style={{
          filter: scene.mood.cssFilter,
          objectPosition: scene.framing.objectPosition,
          transform: imgTransform,
        }}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 will-change-transform ${
          isTransitioning ? 'opacity-80' : 'opacity-100'
        }`}
      />

      {/* Subtle atmospheric mood tint ONLY (ZERO heavy black top/bottom bands or dark smudges!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: scene.mood.tintOverlay }}
      />

      {/* Corner Period Date (clearly readable at standard scale without zooming) */}
      <div className={`absolute z-10 pointer-events-none ${dateCornerClass}`}>
        <span
          data-testid={fullscreen ? 'art-fullscreen-period-badge' : 'art-period-badge'}
          style={{
            color: scene.periodInk,
            WebkitTextStroke: '1.8px rgba(4, 6, 14, 0.96)',
            paintOrder: 'stroke fill',
          }}
          className="art-frameless-period text-[13px] sm:text-[14.5px] font-black uppercase tracking-[0.09em]"
        >
          {scene.periodLabel}
        </span>
      </div>

      {/* 100% Frameless, Object-Bound High-Legibility Financial Callouts (Income & Expense Categories) */}
      {scene.hotspots.map((spot) => {
        const isBalance = spot.kind === 'balance';
        const isFlow = spot.kind === 'income' || spot.kind === 'expense';
        const isSelected = selectedSpotId === spot.id;

        return (
          <button
            key={spot.id}
            type="button"
            data-testid={fullscreen ? `art-fs-hotspot-${spot.id}` : `art-hotspot-${spot.id}`}
            aria-pressed={isSelected}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSpot(spot.id);
            }}
            style={{
              left: `${spot.xPct}%`,
              top: `${spot.yPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`art-frameless-spot absolute z-10 flex flex-col items-center justify-center text-center bg-transparent border-0 px-1.5 py-1 cursor-pointer transition-transform duration-200 ${
              isSelected ? 'scale-[1.07] z-20 is-selected' : 'hover:scale-[1.04]'
            }`}
          >
            {/* Label — bold crisp outline so text is readable even over dense cityscapes without zooming */}
            <span
              style={{
                color: spot.inkColor,
                letterSpacing: isBalance ? '0.04em' : scene.letterSpacing,
                WebkitTextStroke: isBalance
                  ? '2.2px rgba(4, 6, 14, 0.98)'
                  : isFlow
                    ? '2.1px rgba(4, 6, 14, 0.98)'
                    : '2.2px rgba(4, 6, 14, 0.98)',
                paintOrder: 'stroke fill',
              }}
              className={`relative z-10 leading-tight whitespace-nowrap ${
                isBalance
                  ? 'art-balance-standard text-[15px] sm:text-[16.5px] font-black'
                  : isFlow
                    ? 'art-frameless-flow text-[15px] sm:text-[16.5px] font-black tracking-wide'
                    : 'text-[14px] sm:text-[15.5px] font-black'
              }`}
            >
              {isFlow ? (
                <>
                  <span className="art-arrow-glyph" aria-hidden="true">
                    {spot.emoji}
                  </span>
                  {spot.label}
                </>
              ) : (
                spot.label
              )}
            </span>

            {/* Amount — Tier 1 White Balance > Tier 2 Green Income / Red Expense > Tier 3 Income (Mint) & Expense (White) Categories */}
            <span
              style={{
                color: spot.inkColor,
                fontWeight: 900,
                WebkitTextStroke: isBalance
                  ? '3px rgba(4, 6, 14, 0.98)'
                  : isFlow
                    ? '2.6px rgba(4, 6, 14, 0.98)'
                    : '2.5px rgba(4, 6, 14, 0.98)',
                paintOrder: 'stroke fill',
              }}
              className={`relative z-10 tabular-nums leading-none whitespace-nowrap mt-0.5 ${
                isBalance
                  ? 'art-balance-standard art-frameless-balance text-[32px] sm:text-[37px] tracking-tight'
                  : isFlow
                    ? spot.formattedAmount.length >= 11
                      ? 'art-frameless-flow text-[18px] sm:text-[22px] tracking-tight'
                      : 'art-frameless-flow text-[22px] sm:text-[26px] tracking-tight'
                    : 'text-[17.5px] sm:text-[19.5px] tracking-tight'
              }`}
            >
              {spot.formattedAmount}
            </span>

            {isSelected && (
              <span
                aria-hidden="true"
                className="relative z-10 mt-1 w-8 h-[2px] rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.95)]"
              />
            )}
          </button>
        );
      })}

      {/* Sleek Bottom-Right Corner Actions (Expand + Download PNG) */}
      <div
        className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {!fullscreen && onExpand && (
          <button
            type="button"
            data-testid="art-expand-btn"
            onClick={onExpand}
            aria-label={pickLang(lang, 'Expand fullscreen', 'На весь экран', 'На весь екран')}
            className="art-corner-btn w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer shadow-md"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          data-testid={fullscreen ? 'art-fs-save-png-btn' : 'art-save-png-btn'}
          disabled={savingPng}
          onClick={onDownload}
          aria-label={pickLang(lang, 'Download PNG', 'Скачать PNG', 'Завантажити PNG')}
          className="art-corner-btn w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer shadow-md disabled:opacity-50"
        >
          <Download className={`w-3.5 h-3.5 ${savingPng ? 'animate-pulse' : ''}`} />
        </button>
      </div>
    </div>
  );
}

export const PicturesTab = React.memo(function PicturesTab({
  lang,
  uiStyle,
  tabVisitCount = 1,
  displayCurrency,
  rates,
  periodTransactions,
  periodLabel,
  customCategories = [],
  onDownloadBinary,
  onToast,
}: PicturesTabProps) {
  const [deckState, setDeckState] = useState<ArtDeckSessionState>(() =>
    getOrInitArtDeckSession(uiStyle, tabVisitCount)
  );

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [spotListExpanded, setSpotListExpanded] = useState(false);
  const [spotVisibleLimit, setSpotVisibleLimit] = useState(40);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [savingPng, setSavingPng] = useState(false);

  useEffect(() => {
    setSpotListExpanded(false);
    setSpotVisibleLimit(40);
  }, [selectedSpotId]);

  // Fullscreen pinch-to-zoom & pan state
  const [fsZoom, setFsZoom] = useState<ZoomTransform>(IDENTITY_ZOOM);
  const [isFsGesturing, setIsFsGesturing] = useState(false);
  const fsZoomViewportRef = useRef<HTMLDivElement | null>(null);
  const fsZoomRef = useRef<ZoomTransform>(IDENTITY_ZOOM);
  fsZoomRef.current = fsZoom;
  const pinchGestureRef = useRef<{
    startScale: number;
    startPan: Point2D;
    startDistance: number;
    startMidpoint: Point2D;
  } | null>(null);
  const panGestureRef = useRef<{
    startX: number;
    startY: number;
    startPan: Point2D;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  // Sync deck session whenever UI style changes or user returns to Pictures from another tab
  useEffect(() => {
    setSelectedSpotId(null);
    setDeckState(getOrInitArtDeckSession(uiStyle, tabVisitCount));
  }, [uiStyle, tabVisitCount]);

  const scene = useMemo(
    () =>
      buildArtSceneModel(
        'random',
        periodTransactions,
        periodLabel,
        lang,
        displayCurrency,
        rates,
        deckState.stepCount,
        uiStyle,
        {
          plateKey: deckState.currentPlateKey,
          cycle: deckState.cycle,
          stepCount: deckState.stepCount,
        },
        customCategories
      ),
    [
      periodTransactions,
      periodLabel,
      lang,
      displayCurrency,
      rates,
      deckState.currentPlateKey,
      deckState.cycle,
      deckState.stepCount,
      uiStyle,
      customCategories,
    ]
  );

  // Zero-lag async image swap: keep current decoded image visible until next one decodes
  const [displayedUrl, setDisplayedUrl] = useState<string>(scene.imageUrl);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const latestRequestedUrlRef = useRef<string>(scene.imageUrl);

  useEffect(() => {
    latestRequestedUrlRef.current = scene.imageUrl;
    if (scene.imageUrl === displayedUrl) {
      setIsTransitioning(false);
      return;
    }

    let cancelled = false;
    setIsTransitioning(true);
    const loader = new Image();
    loader.decoding = 'async';
    loader.src = scene.imageUrl;

    const commit = () => {
      if (cancelled || latestRequestedUrlRef.current !== scene.imageUrl) return;
      setDisplayedUrl(scene.imageUrl);
      setIsTransitioning(false);
    };

    if (typeof loader.decode === 'function') {
      loader.decode().then(commit).catch(commit);
    } else {
      loader.onload = commit;
      loader.onerror = commit;
    }

    return () => {
      cancelled = true;
    };
  }, [scene.imageUrl, displayedUrl]);

  // Quietly prefetch the next unseen image in the shuffled queue so "Перегенерировать" feels instant
  useEffect(() => {
    const nextPlateKey = deckState.remainingQueue[0];
    if (!nextPlateKey) return;
    const nextUrl = ART_PLATE_URLS[nextPlateKey];
    if (nextUrl && nextUrl !== scene.imageUrl) {
      const pre = new Image();
      pre.decoding = 'async';
      pre.src = nextUrl;
    }
  }, [deckState.remainingQueue, scene.imageUrl]);

  const commitFsZoom = (next: ZoomTransform) => {
    fsZoomRef.current = next;
    setFsZoom(next);
  };

  // Close fullscreen modal on Escape key & reset zoom state whenever fullscreen toggles
  useEffect(() => {
    fsZoomRef.current = IDENTITY_ZOOM;
    setFsZoom(IDENTITY_ZOOM);
    setIsFsGesturing(false);
    pinchGestureRef.current = null;
    panGestureRef.current = null;
    if (!fullscreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenOpen]);

  // Native non-passive touch listeners so two-finger pinch-to-zoom & zoomed pan work smoothly on Android WebView & mobile browsers
  useEffect(() => {
    if (!fullscreenOpen) return;
    const vp = fsZoomViewportRef.current;
    if (!vp) return;

    const onTouchStart = (e: TouchEvent) => {
      const touches = e.touches;
      if (touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };
        panGestureRef.current = null;
        pinchGestureRef.current = {
          startScale: fsZoomRef.current.scale,
          startPan: { x: fsZoomRef.current.x, y: fsZoomRef.current.y },
          startDistance: Math.max(8, getTouchDistance(p1, p2)),
          startMidpoint: getTouchMidpoint(p1, p2),
        };
        setIsFsGesturing(true);
        return;
      }

      if (touches.length === 1) {
        const t = touches[0];
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < 300 &&
          Math.hypot(t.clientX - prevTap.x, t.clientY - prevTap.y) < 34
        ) {
          lastTapRef.current = null;
          const rect = vp.getBoundingClientRect();
          const targetScale = fsZoomRef.current.scale > 1.15 ? 1 : 2.2;
          commitFsZoom(
            computeZoomAroundPoint(
              fsZoomRef.current,
              targetScale,
              { x: t.clientX, y: t.clientY },
              { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
            )
          );
          return;
        }
        lastTapRef.current = { time: now, x: t.clientX, y: t.clientY };

        if (fsZoomRef.current.scale > 1.02) {
          panGestureRef.current = {
            startX: t.clientX,
            startY: t.clientY,
            startPan: { x: fsZoomRef.current.x, y: fsZoomRef.current.y },
          };
          setIsFsGesturing(true);
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const rect = vp.getBoundingClientRect();
      const touches = e.touches;

      if (touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };
        const dist = getTouchDistance(p1, p2);
        const mid = getTouchMidpoint(p1, p2);

        if (!pinchGestureRef.current) {
          pinchGestureRef.current = {
            startScale: fsZoomRef.current.scale,
            startPan: { x: fsZoomRef.current.x, y: fsZoomRef.current.y },
            startDistance: Math.max(8, dist),
            startMidpoint: mid,
          };
        }

        const next = computePinchTransform({
          startScale: pinchGestureRef.current.startScale,
          startPan: pinchGestureRef.current.startPan,
          startDistance: pinchGestureRef.current.startDistance,
          currentDistance: dist,
          startMidpoint: pinchGestureRef.current.startMidpoint,
          currentMidpoint: mid,
          viewport: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        });
        commitFsZoom(next);
        return;
      }

      if (touches.length === 1 && panGestureRef.current && fsZoomRef.current.scale > 1.02) {
        if (e.cancelable) e.preventDefault();
        const dx = touches[0].clientX - panGestureRef.current.startX;
        const dy = touches[0].clientY - panGestureRef.current.startY;
        const clamped = clampPanOffset(
          panGestureRef.current.startPan.x + dx,
          panGestureRef.current.startPan.y + dy,
          fsZoomRef.current.scale,
          rect.width,
          rect.height
        );
        commitFsZoom({ scale: fsZoomRef.current.scale, x: clamped.x, y: clamped.y });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1 && fsZoomRef.current.scale > 1.02) {
        pinchGestureRef.current = null;
        panGestureRef.current = {
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          startPan: { x: fsZoomRef.current.x, y: fsZoomRef.current.y },
        };
        return;
      }
      if (e.touches.length === 0) {
        pinchGestureRef.current = null;
        panGestureRef.current = null;
        setIsFsGesturing(false);
        if (fsZoomRef.current.scale <= 1.03) {
          commitFsZoom(IDENTITY_ZOOM);
        }
      }
    };

    vp.addEventListener('touchstart', onTouchStart, { passive: false });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', onTouchEnd, { passive: true });
    vp.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEnd);
      vp.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [fullscreenOpen]);

  const handleFsWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const rect = fsZoomViewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
    const next = computeZoomAroundPoint(
      fsZoomRef.current,
      fsZoomRef.current.scale * factor,
      { x: e.clientX, y: e.clientY },
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    );
    commitFsZoom(next);
  };

  const selectedSpot: ArtSceneHotspot | null = useMemo(() => {
    if (!selectedSpotId) return null;
    return scene.hotspots.find((h) => h.id === selectedSpotId) || null;
  }, [scene.hotspots, selectedSpotId]);

  const triggerSpin = () => {
    setSpinning(true);
    window.setTimeout(() => setSpinning(false), 260);
  };

  const handleRegenerate = () => {
    setSelectedSpotId(null);
    commitFsZoom(IDENTITY_ZOOM);
    triggerSpin();
    setDeckState(stepArtDeckSession(uiStyle, tabVisitCount));
  };

  const handleSaveArtwork = async () => {
    if (savingPng) return;
    setSavingPng(true);
    try {
      const bytes = await renderFramelessArtToPngBytes(scene);
      const safeStamp = new Date().toISOString().slice(0, 10);
      const fileName = `NeuroMint_${scene.resolvedStyleId}_${safeStamp}.png`;
      onDownloadBinary(
        bytes,
        fileName,
        'image/png',
        pickLang(
          lang,
          'Artwork saved (.png)',
          'Картинка сохранена (.png)',
          'Картинку збережено (.png)'
        )
      );
    } catch {
      onToast(
        pickLang(
          lang,
          'Could not export image',
          'Не удалось сохранить картинку',
          'Не вдалося зберегти картинку'
        )
      );
    } finally {
      setSavingPng(false);
    }
  };

  return (
    <section
      id="view-pictures"
      data-testid="view-pictures"
      data-seen-count={deckState.seenInCycle.length}
      data-cycle={deckState.cycle}
      data-next-plate={deckState.remainingQueue[0] || ''}
      data-remaining-order={deckState.remainingQueue.slice(0, 5).join(',')}
      className="space-y-2.5"
    >
      {/* Single Clean "Перегенерировать" Action Bar (all visual styles rotate invisibly under the hood) */}
      <div className="app-surface p-2">
        <button
          type="button"
          data-testid="art-reassemble-btn"
          onClick={handleRegenerate}
          className="art-regen-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-input)] text-xs font-black transition-transform active:scale-[0.98] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${spinning ? 'animate-spin' : ''}`} />
          <span>{pickLang(lang, 'Regenerate', 'Перегенерировать', 'Перегенерувати')}</span>
        </button>
      </div>

      {/* Main 3:4 Frameless Artwork Card (Zero helper text, Zero empty-period overlay) */}
      <div className="app-surface p-2 sm:p-2.5 space-y-2.5">
        <ArtworkStage
          scene={scene}
          displayedUrl={displayedUrl}
          isTransitioning={isTransitioning}
          selectedSpotId={selectedSpotId}
          savingPng={savingPng}
          lang={lang}
          onSelectSpot={(id) => setSelectedSpotId((prev) => (prev === id ? null : id))}
          onExpand={() => setFullscreenOpen(true)}
          onDownload={() => void handleSaveArtwork()}
        />

        {/* Interactive Selected Indicator Breakdown Card (appears ONLY when user taps a figure) */}
        {selectedSpot && (
          <div
            data-testid="art-hotspot-detail"
            className="app-subsurface p-3 space-y-2 border border-indigo-500/35"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black flex items-center gap-1.5 flex-wrap">
                  <span>{selectedSpot.emoji}</span>
                  <span>{selectedSpot.label}</span>
                  {selectedSpot.transactions.length > 0 && (
                    <span className="text-[10px] font-extrabold text-muted">
                      ({selectedSpot.transactions.length})
                    </span>
                  )}
                </div>
                <div className="text-sm font-black tabular-nums mt-0.5">
                  {selectedSpot.formattedAmount}
                  {typeof selectedSpot.sharePct === 'number' && selectedSpot.sharePct > 0 && (
                    <span className="text-[11px] font-bold text-muted ml-1.5">
                      ({selectedSpot.sharePct}%{' '}
                      {selectedSpot.txType === 'income'
                        ? pickLang(lang, 'of income', 'от доходов', 'від доходів')
                        : pickLang(lang, 'of expenses', 'от расходов', 'від витрат')}
                      )
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSpotId(null)}
                aria-label={pickLang(lang, 'Close details', 'Закрыть детали', 'Закрити деталі')}
                className="w-6 h-6 rounded-full flex items-center justify-center text-muted hover:opacity-80 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedSpot.transactions.length > 0 ? (
              <div className="space-y-1.5">
                <div
                  data-testid="art-hotspot-tx-list"
                  onScroll={(e) => {
                    if (!spotListExpanded) return;
                    const el = e.currentTarget;
                    if (
                      spotVisibleLimit < selectedSpot.transactions.length &&
                      el.scrollTop + el.clientHeight >= el.scrollHeight - 60
                    ) {
                      setSpotVisibleLimit((prev) =>
                        Math.min(selectedSpot.transactions.length, prev + 40)
                      );
                    }
                  }}
                  className={`space-y-1 pr-0.5 overflow-y-auto overscroll-contain transition-[max-height] duration-200 ${
                    spotListExpanded ? 'max-h-[46vh]' : 'max-h-44'
                  }`}
                >
                  {selectedSpot.transactions
                    .slice(0, spotListExpanded ? spotVisibleLimit : 6)
                    .map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-start justify-between gap-2 text-[11px] py-1 border-t border-slate-500/12"
                      >
                        <div className="min-w-0 flex-1 whitespace-normal break-words [overflow-wrap:anywhere] leading-snug">
                          <span className="font-mono text-[10px] text-muted mr-1.5">{tx.date}</span>
                          <span className="font-extrabold">{tx.title}</span>
                        </div>
                        <span
                          className={`font-black tabular-nums shrink-0 ${
                            tx.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '−'}
                          {formatMoney(txAmountUAH(tx, rates), lang, displayCurrency, rates, false)}
                        </span>
                      </div>
                    ))}
                </div>

                {selectedSpot.transactions.length > 6 && (
                  <button
                    type="button"
                    data-testid="art-hotspot-expand-btn"
                    onClick={() => {
                      setSpotListExpanded((v) => !v);
                      setSpotVisibleLimit(40);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-xl app-surface border border-indigo-500/25 text-[11px] font-black text-indigo-600 dark:text-indigo-300 flex items-center justify-center gap-1 hover:opacity-90 cursor-pointer transition-colors"
                  >
                    {spotListExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                        <span>{pickLang(lang, 'Collapse list', 'Свернуть список', 'Згорнути список')}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {pickLang(
                            lang,
                            `Show all (${selectedSpot.transactions.length})`,
                            `Развернуть весь список (${selectedSpot.transactions.length})`,
                            `Розгорнути весь список (${selectedSpot.transactions.length})`
                          )}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="text-[11px] font-bold text-muted">
                {pickLang(
                  lang,
                  'No transactions in this period yet.',
                  'За этот период операций пока нет.',
                  'За цей період операцій поки немає.'
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Immersive Fullscreen Artwork Lightbox */}
      {fullscreenOpen && (
        <div
          data-testid="art-fullscreen-modal"
          role="dialog"
          aria-modal="true"
          aria-label={pickLang(lang, 'Financial artwork', 'Финансовая картина', 'Фінансова картина')}
          onClick={() => setFullscreenOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-5"
        >
          <div
            className="w-full max-w-md flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-2 text-white">
              <div className="min-w-0 text-xs font-extrabold uppercase tracking-wider text-white/85 truncate">
                {scene.periodLabel}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {fsZoom.scale > 1.02 && (
                  <button
                    type="button"
                    data-testid="art-fs-zoom-reset"
                    onClick={() => commitFsZoom(IDENTITY_ZOOM)}
                    aria-label={pickLang(lang, 'Reset zoom', 'Сбросить масштаб', 'Скинути масштаб')}
                    className="art-corner-btn px-2.5 h-8 rounded-full text-[11px] font-black tabular-nums flex items-center justify-center cursor-pointer"
                  >
                    {fsZoom.scale.toFixed(1)}×
                  </button>
                )}
                <button
                  type="button"
                  data-testid="art-fs-regen-btn"
                  onClick={handleRegenerate}
                  className="art-regen-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-black cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
                  <span>{pickLang(lang, 'Regenerate', 'Перегенерировать', 'Перегенерувати')}</span>
                </button>
                <button
                  type="button"
                  data-testid="art-fs-close-btn"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label={pickLang(lang, 'Close fullscreen', 'Закрыть', 'Закрити')}
                  className="art-corner-btn w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={fsZoomViewportRef}
              data-testid="art-fullscreen-zoom-viewport"
              data-zoom-scale={fsZoom.scale.toFixed(2)}
              onWheel={handleFsWheel}
              style={{ touchAction: 'none' }}
              className="w-full overflow-hidden rounded-[22px] flex items-center justify-center"
            >
              <div
                data-testid="art-fullscreen-zoom-content"
                style={{
                  transform: `translate3d(${fsZoom.x}px, ${fsZoom.y}px, 0) scale(${fsZoom.scale})`,
                  transformOrigin: 'center center',
                }}
                className={`w-full will-change-transform ${
                  isFsGesturing ? '' : 'transition-transform duration-150 ease-out'
                }`}
              >
                <ArtworkStage
                  scene={scene}
                  displayedUrl={displayedUrl}
                  isTransitioning={isTransitioning}
                  selectedSpotId={selectedSpotId}
                  fullscreen
                  savingPng={savingPng}
                  lang={lang}
                  onSelectSpot={(id) => setSelectedSpotId((prev) => (prev === id ? null : id))}
                  onDownload={() => void handleSaveArtwork()}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});
