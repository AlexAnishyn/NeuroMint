import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, Maximize2, RefreshCw, X } from 'lucide-react';
import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction, UiStyle } from '../types';
import {
  buildArtSceneModel,
  getDropdownStyleGroups,
  getExclusiveStylesForUiTheme,
  isValidArtStyleId,
  nextArtSeed,
  type ArtSceneHotspot,
  type ArtSceneModel,
  type ArtStyleId,
} from '../utils/artSceneModel';
import { formatMoney, txAmountUAH } from '../utils/currency';

const ART_STYLE_STORAGE_KEY = 'neuromint_art_style_v4';
const ART_SEED_STORAGE_KEY = 'neuromint_art_seed_v4';

export interface PicturesTabProps {
  lang: LangCode;
  uiStyle: UiStyle;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  periodTransactions: Transaction[];
  periodLabel: string;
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
  ctx.font = `800 21px ${fontStack}`;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = 'rgba(6, 8, 16, 0.94)';
  ctx.lineWidth = 4.2;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = scene.periodInk;
  ctx.textBaseline = 'middle';
  const dateText = /Pacifico|Marck Script|cursive/i.test(scene.fontFamily)
    ? scene.periodLabel
    : scene.periodLabel.toUpperCase();
  if (scene.dateCorner === 'top-left') {
    ctx.textAlign = 'left';
    ctx.strokeText(dateText, 34, 42);
    ctx.fillText(dateText, 34, 42);
  } else if (scene.dateCorner === 'top-right') {
    ctx.textAlign = 'right';
    ctx.strokeText(dateText, W - 34, 42);
    ctx.fillText(dateText, W - 34, 42);
  } else {
    ctx.textAlign = 'left';
    ctx.strokeText(dateText, 34, H - 36);
    ctx.fillText(dateText, 34, H - 36);
  }
  ctx.restore();

  // 4. Clean 3-Tier Frameless Callouts (ZERO boxes/smudges — crisp dark letter outline directly on art)
  const isCursiveCanvas = /Pacifico|Marck Script|cursive/i.test(scene.fontFamily);
  scene.hotspots.forEach((spot) => {
    const cx = Math.max(115, Math.min(W - 115, (spot.xPct / 100) * W));
    const cy = Math.max(88, Math.min(H - 64, (spot.yPct / 100) * H));
    const isBalance = spot.kind === 'balance';
    const isFlow = spot.kind === 'income' || spot.kind === 'expense';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = 'rgba(6, 8, 16, 0.95)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    const balanceFontStack = '"Inter", "Noto Sans", system-ui, sans-serif';
    const labelStr = isBalance
      ? spot.label
      : isFlow
        ? `${spot.emoji} ${spot.label}`
        : spot.label;

    if (isBalance) {
      ctx.font = `800 24px ${balanceFontStack}`;
      ctx.lineWidth = 5;
      ctx.strokeText(labelStr, cx, cy - 30);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 30);

      ctx.font = `900 56px ${balanceFontStack}`;
      ctx.lineWidth = 6.5;
      ctx.strokeText(spot.formattedAmount, cx, cy + 16);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 16);
    } else if (isFlow) {
      // Income (Emerald Green) & Expenses (Crimson Red): SAME vivid inkColor for BOTH label and amount
      ctx.font = `800 22px ${fontStack}`;
      ctx.lineWidth = 4.8;
      ctx.strokeText(labelStr, cx, cy - 20);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 20);

      ctx.font = `800 37px ${fontStack}`;
      ctx.lineWidth = 5.4;
      ctx.strokeText(spot.formattedAmount, cx, cy + 16);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 16);
    } else {
      ctx.font = `800 18px ${fontStack}`;
      ctx.lineWidth = 4.2;
      ctx.strokeText(labelStr, cx, cy - 14);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(labelStr, cx, cy - 14);

      ctx.font = `800 25px ${fontStack}`;
      ctx.lineWidth = 4.8;
      ctx.strokeText(spot.formattedAmount, cx, cy + 14);
      ctx.fillStyle = spot.inkColor;
      ctx.fillText(spot.formattedAmount, cx, cy + 14);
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
  const isCursiveFont = /Pacifico|Marck Script|cursive/i.test(scene.fontFamily);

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
        alt={scene.resolvedStyleName[lang] || scene.resolvedStyleName.ru}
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

      {/* Corner Period Date (cleanly anchored to a corner, never blocking bottom-right buttons) */}
      <div className={`absolute z-10 pointer-events-none ${dateCornerClass}`}>
        <span
          data-testid={fullscreen ? 'art-fullscreen-period-badge' : 'art-period-badge'}
          style={{ color: scene.periodInk }}
          className={`art-frameless-period ${
            isCursiveFont
              ? 'text-[14px] sm:text-[15.5px] font-normal tracking-wide'
              : 'text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.14em]'
          }`}
        >
          {scene.periodLabel}
        </span>
      </div>

      {/* 100% Frameless, Object-Bound 3-Tier Financial Callouts (NO dark oval clouds!) */}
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
            {/* Label — standard visible white text for Balance & Categories, Green/Red for Income/Expense */}
            <span
              style={{
                color: spot.inkColor,
                letterSpacing: isBalance ? '0.04em' : scene.letterSpacing,
                WebkitTextStroke: isBalance
                  ? '1.6px rgba(6, 8, 16, 0.96)'
                  : isFlow
                    ? '1.5px rgba(6, 8, 16, 0.95)'
                    : '1.45px rgba(6, 8, 16, 0.96)',
                paintOrder: 'stroke fill',
              }}
              className={`relative z-10 leading-tight whitespace-nowrap ${
                isBalance
                  ? 'art-balance-standard text-[13.5px] sm:text-[15px] font-black'
                  : isFlow
                    ? 'art-frameless-flow text-[13.5px] sm:text-[14.5px] font-black tracking-wide'
                    : 'text-[11.5px] sm:text-[12.5px] font-black'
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

            {/* Amount — Tier 1 Standard Crisp White Balance > Tier 2 Green Income / Red Expense > Tier 3 White Categories */}
            <span
              style={{
                color: spot.inkColor,
                fontWeight: 900,
                WebkitTextStroke: isBalance
                  ? '2.4px rgba(6, 8, 16, 0.96)'
                  : isFlow
                    ? '1.9px rgba(6, 8, 16, 0.95)'
                    : '1.75px rgba(6, 8, 16, 0.96)',
                paintOrder: 'stroke fill',
              }}
              className={`relative z-10 tabular-nums leading-none whitespace-nowrap mt-0.5 ${
                isBalance
                  ? 'art-balance-standard art-frameless-balance text-[30px] sm:text-[35px] tracking-tight'
                  : isFlow
                    ? 'art-frameless-flow text-[21px] sm:text-[24px] tracking-tight'
                    : 'text-[15.5px] sm:text-[17px] tracking-tight'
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
  displayCurrency,
  rates,
  periodTransactions,
  periodLabel,
  onDownloadBinary,
  onToast,
}: PicturesTabProps) {
  const [styleId, setStyleId] = useState<ArtStyleId>(() => {
    try {
      const saved = localStorage.getItem(ART_STYLE_STORAGE_KEY);
      if (saved && isValidArtStyleId(saved, uiStyle)) return saved;
    } catch {
      // ignore
    }
    return 'random';
  });

  const [seedByStyle, setSeedByStyle] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(ART_SEED_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, number>;
    } catch {
      // ignore
    }
    return {};
  });

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [savingPng, setSavingPng] = useState(false);

  // If user switches app UI theme while viewing an exclusive style from the previous theme,
  // switch cleanly to the new theme's exclusive style
  useEffect(() => {
    if (!isValidArtStyleId(styleId, uiStyle)) {
      const newExclusives = getExclusiveStylesForUiTheme(uiStyle);
      const fallbackId = newExclusives[0]?.id;
      setStyleId(fallbackId && isValidArtStyleId(fallbackId, uiStyle) ? fallbackId : 'random');
    }
  }, [uiStyle, styleId]);

  useEffect(() => {
    try {
      localStorage.setItem(ART_STYLE_STORAGE_KEY, styleId);
    } catch {
      // ignore
    }
  }, [styleId]);

  useEffect(() => {
    try {
      localStorage.setItem(ART_SEED_STORAGE_KEY, JSON.stringify(seedByStyle));
    } catch {
      // ignore
    }
  }, [seedByStyle]);

  const activeSeed = seedByStyle[styleId] || 0;

  const scene = useMemo(
    () =>
      buildArtSceneModel(
        styleId,
        periodTransactions,
        periodLabel,
        lang,
        displayCurrency,
        rates,
        activeSeed,
        uiStyle
      ),
    [
      styleId,
      periodTransactions,
      periodLabel,
      lang,
      displayCurrency,
      rates,
      activeSeed,
      uiStyle,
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

  // Quietly prefetch the next regeneration's image so "Перегенерировать" feels instant
  useEffect(() => {
    const nextScene = buildArtSceneModel(
      styleId,
      periodTransactions,
      periodLabel,
      lang,
      displayCurrency,
      rates,
      nextArtSeed(activeSeed),
      uiStyle
    );
    if (nextScene.imageUrl !== scene.imageUrl) {
      const pre = new Image();
      pre.decoding = 'async';
      pre.src = nextScene.imageUrl;
    }
  }, [
    styleId,
    activeSeed,
    uiStyle,
    scene.imageUrl,
    periodTransactions,
    periodLabel,
    lang,
    displayCurrency,
    rates,
  ]);

  // Close fullscreen modal on Escape key
  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenOpen]);

  const dropdownGroups = useMemo(() => getDropdownStyleGroups(uiStyle, lang), [uiStyle, lang]);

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
    triggerSpin();
    setSeedByStyle((prev) => ({
      ...prev,
      [styleId]: nextArtSeed(prev[styleId] || 0),
    }));
  };

  const handleChangeDropdown = (nextValue: string) => {
    if (!isValidArtStyleId(nextValue, uiStyle)) return;
    setSelectedSpotId(null);
    triggerSpin();
    setStyleId(nextValue);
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
    <section id="view-pictures" data-testid="view-pictures" className="space-y-2.5">
      {/* Compact Ergonomic Style Dropdown + Universally Legible "Перегенерировать" Button */}
      <div className="app-surface p-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="art-style-select" className="sr-only">
              {pickLang(lang, 'Art Style', 'Стиль картины', 'Стиль картини')}
            </label>
            <select
              id="art-style-select"
              data-testid="art-style-select"
              value={styleId}
              onChange={(e) => handleChangeDropdown(e.target.value)}
              className="w-full appearance-none app-subsurface rounded-[var(--radius-input)] pl-3 pr-8 py-2 text-xs font-extrabold truncate cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/70"
            >
              {dropdownGroups.special.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.icon} {opt.label}
                </option>
              ))}
              <optgroup label={dropdownGroups.exclusiveGroupLabel}>
                {dropdownGroups.exclusive.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.icon} {opt.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label={dropdownGroups.thematicGroupLabel}>
                {dropdownGroups.thematic.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.icon} {opt.label}
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
          </div>

          <button
            type="button"
            data-testid="art-reassemble-btn"
            onClick={handleRegenerate}
            className="art-regen-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--radius-input)] text-xs font-black shrink-0 transition-transform active:scale-95 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${spinning ? 'animate-spin' : ''}`} />
            <span>{pickLang(lang, 'Regenerate', 'Перегенерировать', 'Перегенерувати')}</span>
          </button>
        </div>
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

        {/* Interactive Selected Object Breakdown Card (appears ONLY when user taps a figure) */}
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
                  <span className="text-muted font-bold">· {selectedSpot.objectHint}</span>
                </div>
                <div className="text-sm font-black tabular-nums mt-0.5">
                  {selectedSpot.formattedAmount}
                  {typeof selectedSpot.sharePct === 'number' && selectedSpot.sharePct > 0 && (
                    <span className="text-[11px] font-bold text-muted ml-1.5">
                      ({selectedSpot.sharePct}%{' '}
                      {pickLang(lang, 'of expenses', 'от расходов', 'від витрат')})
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
              <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                {selectedSpot.transactions.slice(0, 8).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 text-[11px] py-1 border-t border-slate-500/12"
                  >
                    <div className="min-w-0 flex-1 truncate">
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
                {selectedSpot.transactions.length > 8 && (
                  <div className="text-[10px] font-bold text-muted text-center pt-1">
                    +{selectedSpot.transactions.length - 8}{' '}
                    {pickLang(lang, 'more items', 'ещё записей', 'ще записів')}
                  </div>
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
          aria-label={scene.resolvedStyleName[lang] || scene.resolvedStyleName.ru}
          onClick={() => setFullscreenOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-5"
        >
          <div
            className="w-full max-w-md flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-2 text-white">
              <div className="min-w-0 flex items-center gap-1.5 text-xs font-extrabold truncate">
                <span>{scene.resolvedStyleIcon}</span>
                <span className="truncate">
                  {scene.resolvedStyleName[lang] || scene.resolvedStyleName.ru}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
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
      )}
    </section>
  );
});
