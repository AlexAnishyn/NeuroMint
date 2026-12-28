import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, RefreshCw, X } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import {
  ART_PLATE_URLS,
  buildArtSceneModel,
  resolveHotspotCollisions,
  type ArtSceneHotspot,
  type ArtSceneModel,
} from '../utils/artSceneModel';
import {
  getOrInitArtDeckSession,
  stepArtDeckSession,
  type ArtDeckSessionState,
} from '../utils/artDeckSession';
import {
  ART_DETAIL_INITIAL_VISIBLE,
  ART_DETAIL_PAGE_STEP,
  POLLINATIONS_DEFAULT_TIMEOUT_MS,
  generatePollinationsArtWithFallback,
  getArtDetailPagination,
  refineHotspotsForGeneratedImage,
  type ArtResolvedSource,
} from '../utils/openSourceArtGenerator';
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
  onFullscreenChange?: (open: boolean) => void;
  closeFullscreenSignal?: number;
  isActive?: boolean;
}

type SnappedCoordsMap = Record<string, { xPct: number; yPct: number }>;

function extractSnappedCoords(hotspots: ArtSceneHotspot[]): SnappedCoordsMap {
  const map: SnappedCoordsMap = {};
  hotspots.forEach((h) => {
    if (h.kind === 'category') {
      map[h.id] = { xPct: h.xPct, yPct: h.yPct };
    }
  });
  return map;
}

/**
 * Renders the frameless object-bound 3:4 artwork (Pollinations live image or prepared offline plate
 * + crisp frameless Balance/Income/Expenses triad & object-anchored categories) onto an 810x1080 PNG.
 */
async function renderFramelessArtToPngBytes(
  scene: ArtSceneModel,
  hotspots: ArtSceneHotspot[],
  imageSrc: string,
  isLiveAiImage: boolean
): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = imageSrc;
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

  // 1. Draw cover-fit 3:4 artwork with mood grade (or natural color for live Pollinations artwork)
  ctx.save();
  try {
    ctx.filter = isLiveAiImage
      ? 'brightness(1.01) contrast(1.03) saturate(1.04)'
      : scene.mood.canvasFilter;
  } catch {
    // ignore unsupported filter
  }
  const targetRatio = W / H;
  const srcRatio = img.width / Math.max(1, img.height);
  let baseW = img.width;
  let baseH = img.height;
  if (srcRatio > targetRatio) {
    baseW = img.height * targetRatio;
  } else {
    baseH = img.width / targetRatio;
  }
  const scaleFactor = isLiveAiImage ? 1 : scene.framing.scale;
  const sw = baseW / scaleFactor;
  const sh = baseH / scaleFactor;
  const posX = isLiveAiImage ? 0.5 : scene.framing.posX;
  const posY = isLiveAiImage ? 0.5 : scene.framing.posY;
  const sx = Math.max(0, Math.min(img.width - sw, (img.width - sw) * posX));
  const sy = Math.max(0, Math.min(img.height - sh, (img.height - sh) * posY));

  if (!isLiveAiImage && scene.framing.flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  ctx.restore();

  const fontStack = `"Noto Sans", ${scene.canvasFontFamily}, Georgia, serif`;
  const balanceFontStack = `"Rubik", "Inter", "Noto Sans", sans-serif`;

  const drawOutlinedText = (
    text: string,
    x: number,
    y: number,
    font: string,
    fillStyle: string,
    strokeWidth: number,
    align: CanvasTextAlign = 'center'
  ) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.strokeStyle = 'rgba(6, 9, 18, 0.94)';
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(text, x, y);
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = fillStyle;
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // 2. Corner period label
  const periodX = scene.dateCorner === 'top-right' ? W - 26 : 26;
  const periodY = scene.dateCorner === 'bottom-left' ? H - 28 : 28;
  const periodAlign: CanvasTextAlign = scene.dateCorner === 'top-right' ? 'right' : 'left';
  drawOutlinedText(
    scene.periodLabel,
    periodX,
    periodY,
    `800 22px ${fontStack}`,
    scene.periodInk,
    4.5,
    periodAlign
  );

  // 3. Frameless Balance, Income/Expenses & Object-Bound Category Hotspots
  hotspots.forEach((spot) => {
    const cx = (spot.xPct / 100) * W;
    const cy = (spot.yPct / 100) * H;

    if (spot.kind === 'balance') {
      const longNum = spot.formattedAmount.length >= 11;
      const amtSize = longNum ? 56 : 68;
      drawOutlinedText(spot.label, cx, cy - 36, `800 25px ${fontStack}`, spot.inkColor, 5.5, 'center');
      drawOutlinedText(
        spot.formattedAmount,
        cx,
        cy + 14,
        `${scene.balanceWeight} ${amtSize}px ${balanceFontStack}`,
        spot.inkColor,
        8.5,
        'center'
      );
      return;
    }

    if (spot.kind === 'income' || spot.kind === 'expense') {
      const arrow = spot.kind === 'income' ? '↑ ' : '↓ ';
      const longNum = spot.formattedAmount.length >= 11;
      const amtSize = longNum ? 32 : 38;
      drawOutlinedText(
        `${arrow}${spot.label}`,
        cx,
        cy - 20,
        `800 20px ${fontStack}`,
        spot.inkColor,
        5.0,
        'center'
      );
      drawOutlinedText(
        spot.formattedAmount,
        cx,
        cy + 14,
        `900 ${amtSize}px ${balanceFontStack}`,
        spot.inkColor,
        6.5,
        'center'
      );
      return;
    }

    // Object-bound Category label & amount (100% frameless)
    const longCatAmt = spot.formattedAmount.length >= 11;
    drawOutlinedText(spot.label, cx, cy - 15, `800 21px ${fontStack}`, spot.inkColor, 5.0, 'center');
    drawOutlinedText(
      spot.formattedAmount,
      cx,
      cy + 14,
      `900 ${longCatAmt ? 24 : 28}px ${balanceFontStack}`,
      spot.inkColor,
      5.5,
      'center'
    );
  });

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 0.94));
  if (!blob) throw new Error('PNG encoding failed');
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

interface ArtworkStageProps {
  scene: ArtSceneModel;
  hotspots: ArtSceneHotspot[];
  displayedUrl: string;
  activeSource: ArtResolvedSource;
  isGeneratingManual: boolean;
  isTransitioning: boolean;
  selectedSpotId: string | null;
  savingPng: boolean;
  fullscreen?: boolean;
  lang: LangCode;
  onSelectSpot: (id: string) => void;
  onExpand?: () => void;
  onSavePng: () => void;
}

function ArtworkStage({
  scene,
  hotspots,
  displayedUrl,
  activeSource,
  isGeneratingManual,
  isTransitioning,
  selectedSpotId,
  savingPng,
  fullscreen = false,
  lang,
  onSelectSpot,
  onExpand,
  onSavePng,
}: ArtworkStageProps) {
  const isLiveAiImage = activeSource === 'pollinations';
  const imgTransform = isLiveAiImage
    ? 'scale(1)'
    : `${scene.framing.flipX ? 'scaleX(-1) ' : ''}scale(${scene.framing.scale})`;

  const periodPosClass =
    scene.dateCorner === 'top-right'
      ? 'top-2.5 right-3 text-right'
      : scene.dateCorner === 'bottom-left'
        ? 'bottom-2.5 left-3 text-left'
        : 'top-2.5 left-3 text-left';

  return (
    <div
      data-testid={fullscreen ? 'art-fullscreen-stage' : 'art-canvas-stage'}
      data-scene-key={scene.plateKey}
      data-style-resolved={scene.resolvedStyleId}
      data-layout={scene.layoutId}
      data-art-source={activeSource}
      data-generating={isGeneratingManual ? 'true' : 'false'}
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
          letterSpacing: scene.letterSpacing,
        } as React.CSSProperties
      }
      className={`group art-custom-font relative w-full aspect-[3/4] overflow-hidden shadow-xl select-none bg-slate-950 ${
        fullscreen
          ? 'rounded-[20px] max-h-[84vh] max-w-[calc(84vh*0.75)] mx-auto'
          : 'rounded-[20px] cursor-zoom-in'
      }`}
    >
      <img
        src={displayedUrl}
        alt={pickLang(lang, 'Financial artwork', 'Финансовая картина', 'Фінансова картина')}
        decoding="async"
        style={{
          filter: isLiveAiImage
            ? 'brightness(1.01) contrast(1.03) saturate(1.04)'
            : scene.mood.cssFilter,
          objectPosition: isLiveAiImage ? '50% 50%' : scene.framing.objectPosition,
          transform: imgTransform,
        }}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 will-change-transform ${
          isGeneratingManual ? 'opacity-60' : isTransitioning ? 'opacity-85' : 'opacity-100'
        }`}
      />

      {/* Subtle atmospheric color vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLiveAiImage
            ? 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 56%, rgba(8,10,16,0.18) 100%)'
            : scene.mood.tintOverlay,
        }}
      />

      {/* Active Pollinations generation overlay while waiting (up to 15s) */}
      {isGeneratingManual && (
        <div
          data-testid="art-generating-overlay"
          className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-slate-950/30 backdrop-blur-[2px]"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/80 border border-amber-300/45 text-amber-100 text-xs font-extrabold shadow-xl backdrop-blur-md">
            <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
            <span>{pickLang(lang, 'Generating…', 'Генерация…', 'Генерація…')}</span>
          </div>
        </div>
      )}

      {/* Frameless Corner Period Label */}
      <span
        data-testid={fullscreen ? 'art-fullscreen-period-badge' : 'art-period-badge'}
        style={{ color: scene.periodInk }}
        className={`art-frameless-period pointer-events-none absolute z-10 text-[11px] sm:text-[12px] font-extrabold tracking-[0.04em] leading-none whitespace-nowrap ${periodPosClass}`}
      >
        {scene.periodLabel}
      </span>

      {/* 100% Frameless Object-Bound Financial Typography */}
      {hotspots.map((spot) => {
        const isSelected = selectedSpotId === spot.id;

        // 1. Hero Balance centered in upper sky
        if (spot.kind === 'balance') {
          const longAmt = spot.formattedAmount.length >= 11;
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
              className={`art-frameless-spot absolute z-20 flex flex-col items-center justify-center text-center cursor-pointer transition-transform duration-150 ${
                isSelected ? 'scale-[1.06]' : 'hover:scale-[1.03]'
              }`}
            >
              <span
                style={{ color: spot.inkColor }}
                className="text-[11px] sm:text-[12.5px] font-extrabold tracking-[0.06em] uppercase leading-none whitespace-nowrap"
              >
                {spot.label}
              </span>
              <span
                style={{
                  color: spot.inkColor,
                  fontWeight: scene.balanceWeight,
                }}
                className={`art-frameless-balance art-balance-standard leading-[1.05] whitespace-nowrap mt-0.5 ${
                  longAmt ? 'text-[24px] sm:text-[30px]' : 'text-[29px] sm:text-[36px]'
                }`}
              >
                {spot.formattedAmount}
              </span>
            </button>
          );
        }

        // 2. Symmetrical Income (Left) & Expenses (Right) directly below Balance
        if (spot.kind === 'income' || spot.kind === 'expense') {
          const isInc = spot.kind === 'income';
          const longAmt = spot.formattedAmount.length >= 11;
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
              className={`art-frameless-spot absolute z-20 flex flex-col items-center justify-center text-center cursor-pointer transition-transform duration-150 ${
                isSelected ? 'scale-[1.07]' : 'hover:scale-[1.04]'
              }`}
            >
              <span
                style={{ color: spot.inkColor }}
                className="text-[10px] sm:text-[11px] font-extrabold leading-none whitespace-nowrap"
              >
                <span className="art-arrow-glyph">{isInc ? '↑' : '↓'}</span>
                {spot.label}
              </span>
              <span
                style={{ color: spot.inkColor }}
                className={`art-frameless-flow art-balance-standard font-black leading-tight whitespace-nowrap mt-0.5 ${
                  longAmt ? 'text-[14px] sm:text-[17px]' : 'text-[16.5px] sm:text-[20px]'
                }`}
              >
                {spot.formattedAmount}
              </span>
            </button>
          );
        }

        // 3. Object-Bound Categories directly above their illustrated world landmarks
        const longAmt = spot.formattedAmount.length >= 11;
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
            className={`art-frameless-spot absolute z-10 flex flex-col items-center justify-center text-center max-w-[44%] cursor-pointer transition-transform duration-150 ${
              isSelected ? 'scale-[1.09] z-30' : 'hover:scale-[1.05]'
            }`}
          >
            <span
              style={{ color: spot.inkColor }}
              className="text-[10px] sm:text-[11px] font-extrabold leading-[1.1] whitespace-nowrap truncate max-w-[130px] sm:max-w-[165px]"
            >
              {spot.label}
            </span>
            <span
              style={{ color: spot.inkColor }}
              className={`art-balance-standard font-black leading-tight whitespace-nowrap ${
                longAmt ? 'text-[11px] sm:text-[13px]' : 'text-[12.5px] sm:text-[14.5px]'
              }`}
            >
              {spot.formattedAmount}
            </span>
          </button>
        );
      })}

      {/* Subtle semi-transparent corner Download PNG button (brightens on hover) */}
      {!fullscreen && (
        <button
          type="button"
          data-testid="art-save-png-btn"
          disabled={savingPng}
          onClick={(e) => {
            e.stopPropagation();
            onSavePng();
          }}
          aria-label={pickLang(lang, 'Download PNG', 'Скачать PNG', 'Завантажити PNG')}
          title={pickLang(lang, 'Download PNG', 'Скачать PNG', 'Завантажити PNG')}
          className="art-corner-btn absolute bottom-2.5 right-2.5 z-30 w-9 h-9 rounded-full flex items-center justify-center opacity-40 group-hover:opacity-100 hover:opacity-100 focus-visible:opacity-100 active:opacity-100 transition-opacity duration-200 cursor-pointer disabled:opacity-30"
        >
          <Download className={`w-4 h-4 ${savingPng ? 'animate-pulse' : ''}`} />
        </button>
      )}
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
  onFullscreenChange,
  closeFullscreenSignal = 0,
  isActive = true,
}: PicturesTabProps) {
  const [deckState, setDeckState] = useState<ArtDeckSessionState>(() =>
    getOrInitArtDeckSession(uiStyle, tabVisitCount)
  );

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [spotVisibleCount, setSpotVisibleCount] = useState(ART_DETAIL_INITIAL_VISIBLE);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [savingPng, setSavingPng] = useState(false);

  // Inform App back-navigation handler whenever the fullscreen artwork viewer opens or closes
  useEffect(() => {
    onFullscreenChange?.(fullscreenOpen);
  }, [fullscreenOpen, onFullscreenChange]);

  useEffect(() => {
    return () => {
      onFullscreenChange?.(false);
    };
  }, [onFullscreenChange]);

  // Collapse fullscreen artwork when hardware/system Back button fires from App.tsx
  useEffect(() => {
    if (closeFullscreenSignal > 0) {
      setFullscreenOpen(false);
    }
  }, [closeFullscreenSignal]);

  // Reset pagination back to first 20 transactions whenever selected hotspot changes
  useEffect(() => {
    setSpotVisibleCount(ART_DETAIL_INITIAL_VISIBLE);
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

  const buildSceneForDeck = (deck: ArtDeckSessionState): ArtSceneModel =>
    buildArtSceneModel(
      'random',
      periodTransactions,
      periodLabel,
      lang,
      displayCurrency,
      rates,
      deck.stepCount,
      uiStyle,
      {
        plateKey: deck.currentPlateKey,
        cycle: deck.cycle,
        stepCount: deck.stepCount,
      },
      customCategories
    );

  const lastSceneRef = useRef<ArtSceneModel | null>(null);
  const scene = useMemo(() => {
    if (!isActive && lastSceneRef.current) {
      return lastSceneRef.current;
    }
    const built = buildSceneForDeck(deckState);
    lastSceneRef.current = built;
    return built;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isActive,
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
  ]);

  // Active image & object-snapped coordinates for the currently displayed scene
  const [displayedUrl, setDisplayedUrl] = useState<string>(scene.imageUrl);
  const [activeSource, setActiveSource] = useState<ArtResolvedSource>('offline');
  const [snappedCoords, setSnappedCoords] = useState<SnappedCoordsMap | null>(null);
  const [isGeneratingManual, setIsGeneratingManual] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const latestRequestedUrlRef = useRef<string>(scene.imageUrl);
  const activeGenControllerRef = useRef<AbortController | null>(null);
  const genNonceRef = useRef<number>(0);

  const commitImageSmoothly = (
    targetUrl: string,
    source: ArtResolvedSource,
    nextSnapped: SnappedCoordsMap | null,
    nextDeck?: ArtDeckSessionState
  ) => {
    latestRequestedUrlRef.current = targetUrl;
    const apply = () => {
      if (latestRequestedUrlRef.current !== targetUrl) return;
      if (nextDeck) setDeckState(nextDeck);
      setDisplayedUrl(targetUrl);
      setActiveSource(source);
      setSnappedCoords(nextSnapped);
      setIsTransitioning(false);
    };

    if (targetUrl === displayedUrl && !nextDeck) {
      apply();
      return;
    }

    setIsTransitioning(true);
    const loader = new Image();
    loader.decoding = 'async';
    loader.src = targetUrl;

    if (typeof loader.decode === 'function') {
      loader.decode().then(apply).catch(apply);
    } else {
      loader.onload = apply;
      loader.onerror = apply;
    }
  };

  // Sync deck session whenever UI style changes or user returns to Pictures from another tab.
  // Shows the prepared offline plate instantly WITHOUT burning Pollinations' free 45s network quota,
  // keeping Pollinations 100% ready for when the user actually taps "Сгенерировать".
  useEffect(() => {
    activeGenControllerRef.current?.abort();
    activeGenControllerRef.current = null;

    setSelectedSpotId(null);
    setIsGeneratingManual(false);

    const initDeck = getOrInitArtDeckSession(uiStyle, tabVisitCount);
    const initScene = buildSceneForDeck(initDeck);
    setDeckState(initDeck);
    commitImageSmoothly(initScene.imageUrl, 'offline', null);

    return () => {
      activeGenControllerRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uiStyle, tabVisitCount]);

  // Quietly prefetch next prepared offline plate so fallback after 15s is instant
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

  // Combine fresh live financial numbers/labels with pixel-snapped landmark coordinates on Pollinations images
  const effectiveHotspots: ArtSceneHotspot[] = useMemo(() => {
    if (activeSource !== 'pollinations' || !snappedCoords) {
      return scene.hotspots;
    }
    const mapped = scene.hotspots.map((spot) => {
      if (spot.kind !== 'category') return spot;
      const snap = snappedCoords[spot.id];
      if (!snap) return spot;
      return {
        ...spot,
        xPct: snap.xPct,
        yPct: snap.yPct,
      };
    });
    return resolveHotspotCollisions(mapped, scene.dateCorner);
  }, [activeSource, snappedCoords, scene.hotspots, scene.dateCorner]);

  const commitFsZoom = (next: ZoomTransform) => {
    fsZoomRef.current = next;
    setFsZoom(next);
  };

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
    return effectiveHotspots.find((h) => h.id === selectedSpotId) || null;
  }, [effectiveHotspots, selectedSpotId]);

  const spotPagination = useMemo(
    () => getArtDetailPagination(selectedSpot?.transactions.length ?? 0, spotVisibleCount),
    [selectedSpot?.transactions.length, spotVisibleCount]
  );

  /**
   * Every single click on "Сгенерировать" runs a fresh Pollinations attempt (15s timeout):
   * - Holds the current artwork cleanly while Pollinations generates (never switches prematurely to offline).
   * - If Pollinations returns within 15s: snaps category sums onto the painted objects & shows the new artwork.
   * - If Pollinations takes > 15s or fails: automatically switches to the next prepared offline plate.
   * - Next click ALWAYS repeats the exact same fresh Pollinations attempt from scratch.
   */
  const handleGenerate = () => {
    activeGenControllerRef.current?.abort();
    const controller = new AbortController();
    activeGenControllerRef.current = controller;

    setSelectedSpotId(null);
    commitFsZoom(IDENTITY_ZOOM);
    setIsGeneratingManual(true);

    const nextDeck = stepArtDeckSession(uiStyle, tabVisitCount);
    const nextScene = buildSceneForDeck(nextDeck);
    const attemptNonce = ++genNonceRef.current;

    void generatePollinationsArtWithFallback(
      nextScene,
      {
        signal: controller.signal,
        timeoutMs: POLLINATIONS_DEFAULT_TIMEOUT_MS,
        bypassCache: true,
      },
      attemptNonce
    )
      .then(async (res) => {
        if (controller.signal.aborted) return;

        if (res.source === 'pollinations') {
          const refined = await refineHotspotsForGeneratedImage(nextScene, res.imageUrl);
          if (controller.signal.aborted) return;
          setIsGeneratingManual(false);
          commitImageSmoothly(res.imageUrl, 'pollinations', extractSnappedCoords(refined), nextDeck);
          return;
        }

        // Timed out (>15s), rate-limited, or failed -> silently switch to prepared offline plate
        setIsGeneratingManual(false);
        commitImageSmoothly(nextScene.imageUrl, 'offline', null, nextDeck);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setIsGeneratingManual(false);
        commitImageSmoothly(nextScene.imageUrl, 'offline', null, nextDeck);
      });
  };

  const handleSaveArtwork = async () => {
    if (savingPng) return;
    setSavingPng(true);
    try {
      const bytes = await renderFramelessArtToPngBytes(
        scene,
        effectiveHotspots,
        displayedUrl,
        activeSource === 'pollinations'
      );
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

  const isBusyGenerating = isGeneratingManual;
  const generateLabel = isGeneratingManual
    ? pickLang(lang, 'Generating…', 'Генерация…', 'Генерація…')
    : pickLang(lang, 'Generate', 'Сгенерировать', 'Згенерувати');

  return (
    <section
      id="view-pictures"
      data-testid="view-pictures"
      data-seen-count={deckState.seenInCycle.length}
      data-cycle={deckState.cycle}
      data-next-plate={deckState.remainingQueue[0] || ''}
      data-remaining-order={deckState.remainingQueue.slice(0, 5).join(',')}
      data-active-source={activeSource}
      className="space-y-2.5"
    >
      {/* Single clean Generate button above the artwork */}
      <div className="app-surface p-2">
        <button
          type="button"
          data-testid="art-reassemble-btn"
          onClick={handleGenerate}
          className="art-regen-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-input)] text-xs font-black transition-transform active:scale-[0.98] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isBusyGenerating ? 'animate-spin' : ''}`} />
          <span>{generateLabel}</span>
        </button>
      </div>

      {/* Main 3:4 Frameless Object-Bound Artwork Card */}
      <div className="app-surface p-2 sm:p-2.5 space-y-2.5">
        <ArtworkStage
          scene={scene}
          hotspots={effectiveHotspots}
          displayedUrl={displayedUrl}
          activeSource={activeSource}
          isGeneratingManual={isGeneratingManual}
          isTransitioning={isTransitioning}
          selectedSpotId={selectedSpotId}
          savingPng={savingPng}
          lang={lang}
          onSelectSpot={(id) => setSelectedSpotId((prev) => (prev === id ? null : id))}
          onExpand={() => setFullscreenOpen(true)}
          onSavePng={() => void handleSaveArtwork()}
        />

        {/* Selected Indicator Breakdown Card (natural page scroll, 20 rows + single Show 20 more button like Operations) */}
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
              <div className="space-y-2">
                <div data-testid="art-hotspot-tx-list" className="space-y-1">
                  {selectedSpot.transactions.slice(0, spotPagination.shownCount).map((tx) => (
                    <div
                      key={tx.id}
                      data-testid="art-hotspot-tx-row"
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

                {spotPagination.canShowMore && (
                  <div className="pt-1">
                    <button
                      type="button"
                      data-testid="art-hotspot-more-btn"
                      onClick={() => setSpotVisibleCount((prev) => prev + ART_DETAIL_PAGE_STEP)}
                      className="w-full app-surface py-2.5 px-4 text-xs sm:text-sm font-black text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 hover:border-indigo-500/60 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <span>
                        {pickLang(
                          lang,
                          `Show ${spotPagination.nextStepCount} more`,
                          `Показать ещё ${spotPagination.nextStepCount}`,
                          `Показати ще ${spotPagination.nextStepCount}`
                        )}
                      </span>
                      <span className="text-[11px] font-bold text-muted tabular-nums">
                        ({pickLang(
                          lang,
                          `${spotPagination.remainingCount} left`,
                          `осталось ${spotPagination.remainingCount}`,
                          `залишилось ${spotPagination.remainingCount}`
                        )})
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[11px] font-semibold text-muted">
                {pickLang(
                  lang,
                  'No transactions in this period yet.',
                  'За этот период пока нет операций.',
                  'За цей період ще немає операцій.'
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Artwork Modal with Pinch-to-Zoom & Pan */}
      {fullscreenOpen && (
        <div
          data-testid="art-fullscreen-modal"
          role="dialog"
          aria-modal="true"
          aria-label={pickLang(lang, 'Fullscreen artwork', 'Картина на весь экран', 'Картина на весь екран')}
          onClick={() => setFullscreenOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-2.5 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] flex flex-col items-center gap-2.5"
          >
            <div className="w-full flex items-center justify-between gap-2 px-0.5">
              <button
                type="button"
                data-testid="art-fullscreen-regen-btn"
                onClick={handleGenerate}
                className="art-regen-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-black shadow-lg active:scale-95 transition-transform cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isBusyGenerating ? 'animate-spin' : ''}`} />
                <span>{generateLabel}</span>
              </button>

              <div className="flex items-center gap-1.5">
                {fsZoom.scale > 1.05 && (
                  <button
                    type="button"
                    data-testid="art-fullscreen-zoom-reset"
                    onClick={() => commitFsZoom(IDENTITY_ZOOM)}
                    className="art-corner-btn px-2.5 h-9 rounded-full text-[11px] font-black tabular-nums cursor-pointer"
                  >
                    {fsZoom.scale.toFixed(1)}×
                  </button>
                )}

                <button
                  type="button"
                  data-testid="art-fullscreen-save-btn"
                  disabled={savingPng}
                  onClick={() => void handleSaveArtwork()}
                  aria-label={pickLang(lang, 'Download PNG', 'Скачать PNG', 'Завантажити PNG')}
                  className="art-corner-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <Download className={`w-4 h-4 ${savingPng ? 'animate-pulse' : ''}`} />
                </button>

                <button
                  type="button"
                  data-testid="art-fullscreen-close-btn"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label={pickLang(lang, 'Close', 'Закрыть', 'Закрити')}
                  className="art-corner-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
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
              className="w-full overflow-hidden rounded-[22px] touch-none"
            >
              <div
                style={{
                  transform: `translate3d(${fsZoom.x}px, ${fsZoom.y}px, 0) scale(${fsZoom.scale})`,
                  transformOrigin: '50% 50%',
                  transition: isFsGesturing ? 'none' : 'transform 160ms ease-out',
                }}
                className="w-full will-change-transform"
              >
                <ArtworkStage
                  scene={scene}
                  hotspots={effectiveHotspots}
                  displayedUrl={displayedUrl}
                  activeSource={activeSource}
                  isGeneratingManual={isGeneratingManual}
                  isTransitioning={isTransitioning}
                  selectedSpotId={selectedSpotId}
                  savingPng={savingPng}
                  fullscreen
                  lang={lang}
                  onSelectSpot={(id) => setSelectedSpotId((prev) => (prev === id ? null : id))}
                  onSavePng={() => void handleSaveArtwork()}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});
