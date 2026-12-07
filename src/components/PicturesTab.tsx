import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Clapperboard,
  Download,
  Mountain,
  Palette,
  RefreshCw,
  Waves,
  X,
} from 'lucide-react';
import imgPixarHarbor from '../assets/images/art_pixar_harbor_1796608893745.jpg';
import imgPixarMountain from '../assets/images/art_pixar_mountain_1796608895323.jpg';
import imgPixarVillage from '../assets/images/art_pixar_village_1796608850286.jpg';
import imgCityBistro from '../assets/images/art_real_city_bistro_1796608847442.jpg';
import imgCityKyoto from '../assets/images/art_real_city_kyoto_1796608921952.jpg';
import imgCityPrague from '../assets/images/art_real_city_prague_1796608890812.jpg';
import imgCoastAmalfi from '../assets/images/art_real_coast_amalfi_1796608849581.jpg';
import imgCoastRiviera from '../assets/images/art_real_coast_riviera_1796608924881.jpg';
import imgCoastSantorini from '../assets/images/art_real_coast_santorini_1796608891802.jpg';
import imgNatureAlpine from '../assets/images/art_real_nature_alpine_1796608842135.jpg';
import imgNatureNordic from '../assets/images/art_real_nature_nordic_1796608892517.jpg';
import imgNatureTuscany from '../assets/images/art_real_nature_tuscany_1796608843555.jpg';
import imgOilAutumn from '../assets/images/art_real_oil_autumn_1796608919515.jpg';
import imgOilMaritime from '../assets/images/art_real_oil_maritime_1796608887887.jpg';
import imgOilPastoral from '../assets/images/art_real_oil_pastoral_1796608845945.jpg';
import { pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, LangCode, Transaction } from '../types';
import {
  ART_STYLE_THEMES,
  buildArtSceneModel,
  nextArtSeed,
  type ArtSceneHotspot,
  type ArtSceneModel,
  type ArtStyleId,
  type HiddenSceneKey,
} from '../utils/artSceneModel';
import { formatMoney, txAmountUAH } from '../utils/currency';

const ART_STYLE_STORAGE_KEY = 'neuromint_art_style_v2';
const ART_SEED_STORAGE_KEY = 'neuromint_art_seed_v2';

// Hidden pre-generated internal artwork pool (never listed or previewed as a gallery)
const HIDDEN_SCENE_IMAGES: Record<HiddenSceneKey, string> = {
  real_nature_alpine: imgNatureAlpine,
  real_nature_tuscany: imgNatureTuscany,
  real_nature_nordic: imgNatureNordic,
  real_oil_pastoral: imgOilPastoral,
  real_oil_maritime: imgOilMaritime,
  real_oil_autumn: imgOilAutumn,
  real_city_bistro: imgCityBistro,
  real_city_prague: imgCityPrague,
  real_city_kyoto: imgCityKyoto,
  real_coast_amalfi: imgCoastAmalfi,
  real_coast_santorini: imgCoastSantorini,
  real_coast_riviera: imgCoastRiviera,
  pixar_village: imgPixarVillage,
  pixar_harbor: imgPixarHarbor,
  pixar_mountain: imgPixarMountain,
};

function StyleIcon({ id, className }: { id: ArtStyleId; className?: string }) {
  switch (id) {
    case 'real_nature':
      return <Mountain className={className} />;
    case 'real_oil':
      return <Palette className={className} />;
    case 'real_city':
      return <Building2 className={className} />;
    case 'real_coast':
      return <Waves className={className} />;
    case 'pixar':
      return <Clapperboard className={className} />;
  }
}

export interface PicturesTabProps {
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  periodTransactions: Transaction[];
  periodLabel: string;
  onDownloadBinary: (bytes: Uint8Array, fileName: string, mimeType: string, successToast: string) => void;
  onToast: (msg: string) => void;
}

/**
 * Renders the composed frameless artwork (with lighting grade + soft radial atmospheric depth
 * + organic borderless editorial typography) onto an offscreen 810x1080 PNG.
 */
async function renderFramelessArtToPngBytes(scene: ArtSceneModel, imgSrc: string): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = imgSrc;
  });

  const W = 810;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // 1. Cover-fit hidden scene with mood lighting filter
  ctx.save();
  try {
    ctx.filter = scene.mood.canvasFilter;
  } catch {
    // ignore unsupported canvas filter on older webviews
  }
  const srcRatio = img.width / Math.max(1, img.height);
  const dstRatio = W / H;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  ctx.restore();

  // 2. Subtle atmospheric sky & edge feathering (NO visible boxes or frames)
  const topGrad = ctx.createLinearGradient(0, 0, 0, 260);
  topGrad.addColorStop(0, 'rgba(8, 12, 24, 0.44)');
  topGrad.addColorStop(0.6, 'rgba(8, 12, 24, 0.14)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 260);

  const botGrad = ctx.createLinearGradient(0, H - 220, 0, H);
  botGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  botGrad.addColorStop(1, 'rgba(8, 12, 24, 0.52)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - 220, W, 220);

  // 3. Frameless Period Header floating organically at top
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px "Noto Sans", Inter, sans-serif';
  ctx.shadowColor = 'rgba(5, 8, 18, 0.9)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = 'rgba(255, 250, 236, 0.92)';
  ctx.fillText(`— ${scene.periodLabel.toUpperCase()} —`, W / 2, 42);
  ctx.restore();

  // 4. Organic frameless typographic callouts (NO rectangles, NO borders, NO pills)
  scene.hotspots.forEach((spot) => {
    const cx = Math.max(125, Math.min(W - 125, (spot.xPct / 100) * W));
    const cy = Math.max(96, Math.min(H - 68, (spot.yPct / 100) * H));
    const isBalance = spot.kind === 'balance';
    const isFlow = spot.kind === 'income' || spot.kind === 'expense';

    // Wide invisible radial ambient contrast pocket (softly feathered to 0% alpha)
    const rx = isBalance ? 210 : 145;
    const ry = isBalance ? 76 : 58;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    halo.addColorStop(0, isBalance ? 'rgba(10, 12, 22, 0.52)' : 'rgba(8, 11, 20, 0.50)');
    halo.addColorStop(0.55, 'rgba(8, 11, 20, 0.18)');
    halo.addColorStop(1, 'rgba(8, 11, 20, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(4, 7, 16, 0.95)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 2;

    const labelStr = isBalance
      ? spot.label.toUpperCase()
      : isFlow
        ? `${spot.emoji} ${spot.label}`
        : spot.label;

    ctx.font = isBalance
      ? '700 17px "Noto Sans", Inter, sans-serif'
      : '700 18px "Noto Sans", Inter, sans-serif';
    ctx.fillStyle = isBalance ? 'rgba(255, 245, 214, 0.90)' : 'rgba(255, 252, 245, 0.92)';
    ctx.fillText(labelStr, cx, cy - (isBalance ? 22 : 16));

    ctx.font = isBalance
      ? '900 44px "Philosopher", "Playfair Display", Georgia, serif'
      : '900 28px "Noto Sans", Inter, sans-serif';
    ctx.fillStyle =
      spot.kind === 'income'
        ? scene.style.incomeInk
        : spot.kind === 'expense'
          ? scene.style.expenseInk
          : isBalance
            ? scene.style.balanceInk
            : scene.style.categoryInk;
    ctx.fillText(spot.formattedAmount, cx, cy + (isBalance ? 16 : 14));
    ctx.restore();
  });

  // Subtle signature
  ctx.save();
  ctx.font = '700 14px "Noto Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.textAlign = 'center';
  ctx.fillText('NeuroMint', W / 2, H - 18);
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 0.94));
  if (!blob) throw new Error('PNG encoding failed');
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

export const PicturesTab = React.memo(function PicturesTab({
  lang,
  displayCurrency,
  rates,
  periodTransactions,
  periodLabel,
  onDownloadBinary,
  onToast,
}: PicturesTabProps) {
  const [styleId, setStyleId] = useState<ArtStyleId>(() => {
    try {
      const saved = localStorage.getItem(ART_STYLE_STORAGE_KEY) as ArtStyleId | null;
      if (saved && ART_STYLE_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'real_nature';
  });

  const [seedByStyle, setSeedByStyle] = useState<Record<ArtStyleId, number>>(() => {
    try {
      const raw = localStorage.getItem(ART_SEED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<ArtStyleId, number>>;
        return {
          real_nature: Number(parsed.real_nature) || 0,
          real_oil: Number(parsed.real_oil) || 0,
          real_city: Number(parsed.real_city) || 0,
          real_coast: Number(parsed.real_coast) || 0,
          pixar: Number(parsed.pixar) || 0,
        };
      }
    } catch {
      // ignore
    }
    return { real_nature: 0, real_oil: 0, real_city: 0, real_coast: 0, pixar: 0 };
  });

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [savingPng, setSavingPng] = useState(false);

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
        activeSeed
      ),
    [styleId, periodTransactions, periodLabel, lang, displayCurrency, rates, activeSeed]
  );

  const selectedSpot: ArtSceneHotspot | null = useMemo(() => {
    if (!selectedSpotId) return null;
    return scene.hotspots.find((h) => h.id === selectedSpotId) || null;
  }, [scene.hotspots, selectedSpotId]);

  const activeImage = HIDDEN_SCENE_IMAGES[scene.sceneKey];

  const triggerComposeAnim = () => {
    setComposing(true);
    window.setTimeout(() => setComposing(false), 320);
  };

  const handleReassemble = () => {
    setSelectedSpotId(null);
    triggerComposeAnim();
    setSeedByStyle((prev) => ({
      ...prev,
      [styleId]: nextArtSeed(prev[styleId] || 0, styleId),
    }));
  };

  const handleSelectStyle = (nextStyle: ArtStyleId) => {
    setSelectedSpotId(null);
    triggerComposeAnim();
    if (nextStyle === styleId) {
      // Tapping the active style also composes a fresh hidden scene!
      setSeedByStyle((prev) => ({
        ...prev,
        [nextStyle]: nextArtSeed(prev[nextStyle] || 0, nextStyle),
      }));
    } else {
      setStyleId(nextStyle);
    }
  };

  const handleSaveArtwork = async () => {
    if (savingPng) return;
    setSavingPng(true);
    try {
      const bytes = await renderFramelessArtToPngBytes(scene, activeImage);
      const safeStamp = new Date().toISOString().slice(0, 10);
      const fileName = `NeuroMint_${styleId}_${safeStamp}.png`;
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
    <section id="view-pictures" data-testid="view-pictures" className="space-y-3">
      {/* Hidden-library Style Selector (ZERO image thumbnails / ZERO visible list of hidden artworks) */}
      <div className="app-surface p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-nowrap">
          <h2 className="font-black text-[13px] min-w-0 truncate">
            {pickLang(lang, 'Art Style', 'Стиль картины', 'Стиль картини')}
          </h2>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="art-reassemble-btn"
              onClick={handleReassemble}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-black bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${composing ? 'animate-spin' : ''}`} />
              <span>{pickLang(lang, 'Reassemble', 'Пересобрать', 'Перезібрати')}</span>
            </button>

            <button
              type="button"
              data-testid="art-save-png-btn"
              disabled={savingPng}
              onClick={() => void handleSaveArtwork()}
              aria-label={pickLang(lang, 'Save PNG', 'Сохранить PNG', 'Зберегти PNG')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-black app-subsurface hover:opacity-90 transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="hidden sm:inline">
                {savingPng
                  ? pickLang(lang, 'Saving...', 'Сохранение...', 'Збереження...')
                  : pickLang(lang, 'Save', 'PNG', 'PNG')}
              </span>
            </button>
          </div>
        </div>

        {/* Pure typographic style picker — hidden scenes are never previewed ahead of time */}
        <div data-testid="art-style-strip" className="flex flex-wrap gap-1.5">
          {ART_STYLE_THEMES.map((theme) => {
            const isActive = theme.id === styleId;
            return (
              <button
                key={theme.id}
                type="button"
                data-testid={`art-style-btn-${theme.id}`}
                aria-pressed={isActive}
                onClick={() => handleSelectStyle(theme.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white shadow-sm'
                    : 'app-subsurface border-transparent hover:opacity-90'
                }`}
              >
                <StyleIcon
                  id={theme.id}
                  className={`w-3.5 h-3.5 shrink-0 ${isActive ? '' : 'opacity-75'}`}
                />
                <span>{theme.name[lang] || theme.name.ru}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3:4 Frameless Artwork Canvas */}
      <div className="app-surface p-2 sm:p-2.5 space-y-2.5">
        <div
          data-testid="art-canvas-stage"
          data-scene-key={scene.sceneKey}
          data-mood={scene.mood.id}
          className="relative w-full aspect-[3/4] rounded-[20px] overflow-hidden shadow-lg select-none bg-slate-950"
        >
          <img
            key={`${scene.sceneKey}-${scene.seed}`}
            src={activeImage}
            alt={scene.style.name[lang] || scene.style.name.ru}
            decoding="async"
            style={{ filter: scene.mood.cssFilter }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              composing ? 'opacity-65 scale-[1.015]' : 'opacity-100 scale-100'
            }`}
          />

          {/* Subtle mood atmosphere & top/bottom optical feathering (NO boxes or borders) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: scene.mood.tintOverlay }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,11,22,0.50) 0%, rgba(7,11,22,0.14) 62%, rgba(7,11,22,0) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
            style={{
              background:
                'linear-gradient(0deg, rgba(7,11,22,0.54) 0%, rgba(7,11,22,0.14) 60%, rgba(7,11,22,0) 100%)',
            }}
          />

          {/* Organic Frameless Period Caption */}
          <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none z-10">
            <span
              data-testid="art-period-badge"
              className="art-frameless-period text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-amber-50/92"
            >
              — {scene.periodLabel} —
            </span>
          </div>

          {/* 100% FRAMELESS Organic Floating Financial Callouts — ZERO boxes, ZERO borders */}
          {scene.hotspots.map((spot) => {
            const isBalance = spot.kind === 'balance';
            const isFlow = spot.kind === 'income' || spot.kind === 'expense';
            const isSelected = selectedSpot?.id === spot.id;
            const inkColor =
              spot.kind === 'income'
                ? scene.style.incomeInk
                : spot.kind === 'expense'
                  ? scene.style.expenseInk
                  : isBalance
                    ? scene.style.balanceInk
                    : scene.style.categoryInk;

            return (
              <button
                key={spot.id}
                type="button"
                data-testid={`art-hotspot-${spot.id}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedSpotId((prev) => (prev === spot.id ? null : spot.id))}
                style={{
                  left: `${spot.xPct}%`,
                  top: `${spot.yPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`art-frameless-spot absolute z-10 flex flex-col items-center justify-center text-center bg-transparent border-0 p-2 cursor-pointer transition-transform duration-200 ${
                  isSelected ? 'scale-[1.08] z-20 is-selected' : 'hover:scale-[1.04]'
                }`}
              >
                {/* Invisible wide feathered ambient pocket behind glyphs (NO edges, NO frame) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-6 -inset-y-3 rounded-full"
                  style={{
                    background: isBalance
                      ? 'radial-gradient(ellipse at center, rgba(8,10,20,0.48) 0%, rgba(8,10,20,0.16) 46%, rgba(8,10,20,0) 74%)'
                      : 'radial-gradient(ellipse at center, rgba(7,10,18,0.50) 0%, rgba(7,10,18,0.18) 44%, rgba(7,10,18,0) 72%)',
                  }}
                />

                <span
                  className={`relative z-10 font-bold leading-tight whitespace-nowrap ${
                    isBalance
                      ? 'text-[10px] uppercase tracking-[0.18em] text-amber-100/92'
                      : 'text-[11px] tracking-wide text-white/92'
                  }`}
                >
                  {isBalance ? spot.label : isFlow ? `${spot.emoji} ${spot.label}` : spot.label}
                </span>

                <span
                  style={{ color: inkColor }}
                  className={`relative z-10 tabular-nums leading-none whitespace-nowrap mt-0.5 ${
                    isBalance
                      ? 'art-frameless-balance text-2xl sm:text-[28px] font-black tracking-tight'
                      : 'text-sm sm:text-base font-black tracking-tight'
                  }`}
                >
                  {spot.formattedAmount}
                </span>

                {/* Delicate glowing pinpoint beneath selected item only (still 100% frameless) */}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="relative z-10 mt-1 w-8 h-[2px] rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.95)]"
                  />
                )}
              </button>
            );
          })}

          {scene.activeCategoryCount === 0 && (
            <div className="absolute bottom-6 inset-x-5 flex justify-center pointer-events-none z-10">
              <p className="art-frameless-period text-xs font-bold text-white/92 text-center max-w-xs leading-snug">
                {pickLang(
                  lang,
                  'Add expenses in this period to weave your categories into the scene',
                  'Добавьте расходы за выбранный период — категории органично появятся в картине',
                  'Додайте витрати за обраний період — категорії органічно з’являться у картині'
                )}
              </p>
            </div>
          )}
        </div>

        {/* Interactive Selected Object Breakdown Card */}
        {selectedSpot ? (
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
                className="w-6 h-6 rounded-full flex items-center justify-center text-muted hover:opacity-80 shrink-0"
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
        ) : (
          <div className="text-[11px] font-bold text-muted text-center px-2 pb-0.5">
            {pickLang(
              lang,
              'Tap Reassemble for a new composition, or tap any sum on the artwork to view entries',
              'Нажмите «Пересобрать» для новой композиции или нажмите на любую цифру в картине',
              'Натисніть «Перезібрати» для нової композиції або торкніться будь-якої цифри на картині'
            )}
          </div>
        )}
      </div>
    </section>
  );
});
