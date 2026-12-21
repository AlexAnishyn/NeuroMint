import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Hash, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { I18N, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, FullscreenChartPayload, LangCode } from '../types';
import { buildSmoothLinePath } from '../utils/analyticsMath';
import {
  FULLSCREEN_MAX_ZOOM,
  FULLSCREEN_MIN_ZOOM,
  buildTotalSeries,
  computeActiveChartMax,
  computeChartScrollTarget,
  computeFullscreenScrollZoom,
  easeOutCubic,
  reorderSeriesWithFocus,
  toggleExcludedSeriesId,
} from '../utils/chartFocus';
import {
  formatAnimatedCompactChartNumber,
  formatAnimatedMoney,
  formatCompactChartNumber,
  fromUAH,
} from '../utils/currency';
import { getTouchDistance, getTouchMidpoint } from '../utils/pinchZoom';

export interface FullscreenChartModalProps {
  payload: FullscreenChartPayload | null;
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  showNumbers: boolean;
  onToggleNumbers: () => void;
  onClose: () => void;
}

interface PinchGestureState {
  startDistance: number;
  startZoom: number;
  startScrollLeft: number;
  startScrollTop: number;
  startMidX: number;
  startMidY: number;
}

export function FullscreenChartModal({
  payload,
  lang,
  displayCurrency,
  rates,
  showNumbers,
  onToggleNumbers,
  onClose,
}: FullscreenChartModalProps) {
  const dict = I18N[lang] || I18N.ru;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const chartScrollRef = useRef<HTMLDivElement | null>(null);
  const yAxisScrollRef = useRef<HTMLDivElement | null>(null);
  const savedChartScrollRef = useRef<number | null>(null);
  const prevFocusedIdRef = useRef<string | null>(null);
  const pinchRef = useRef<PinchGestureState | null>(null);
  const pendingScrollRef = useRef<{ left: number; top: number } | null>(null);

  const [box, setBox] = useState({ width: 360, height: 320 });
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState<number>(FULLSCREEN_MIN_ZOOM);
  const [legendOpen, setLegendOpen] = useState(false);
  const [anim, setAnim] = useState({ raw: 0, ease: 0 });

  const zoomRef = useRef<number>(FULLSCREEN_MIN_ZOOM);
  zoomRef.current = zoom;

  useEffect(() => {
    if (!payload) return;
    setFocusedId(payload.focusedId || null);
    setExcludedIds(payload.initialExcludedIds ? [...payload.initialExcludedIds] : []);
    setZoom(FULLSCREEN_MIN_ZOOM);
    setLegendOpen(false);
    zoomRef.current = FULLSCREEN_MIN_ZOOM;
    pinchRef.current = null;
    pendingScrollRef.current = null;
    savedChartScrollRef.current = null;
    prevFocusedIdRef.current = null;
    if (chartScrollRef.current) {
      chartScrollRef.current.scrollTo({ left: 0, top: 0 });
    }
    if (yAxisScrollRef.current) {
      yAxisScrollRef.current.scrollTop = 0;
    }

    let raf = 0;
    let startTs = 0;
    const DURATION_MS = 680;
    setAnim({ raw: 0, ease: 0 });
    const step = (ts: number) => {
      if (!startTs) startTs = ts;
      const raw = Math.min(1, (ts - startTs) / DURATION_MS);
      setAnim({ raw, ease: easeOutCubic(raw) });
      if (raw < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, onClose]);

  useEffect(() => {
    if (!payload) return;
    const el = chartScrollRef.current || stageRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 40 && h > 40) {
        setBox({ width: Math.floor(w), height: Math.floor(h) });
      }
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('orientationchange', measure);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('resize', measure);
    };
  }, [payload]);

  // Dynamically recompute any synthetic Total ("Всего") series from non-excluded sub-series
  const computedSeries = useMemo(() => {
    if (!payload) return [];
    const totalTemplate = payload.series.find((s) => s.isTotal);
    const subSeries = payload.series.filter((s) => !s.isTotal);
    if (!totalTemplate || subSeries.length <= 1) {
      return payload.series;
    }
    const recomputedTotal = buildTotalSeries(subSeries, totalTemplate.name, excludedIds);
    if (!recomputedTotal) return subSeries;
    return [
      {
        ...totalTemplate,
        values: recomputedTotal.values,
        color: totalTemplate.color || recomputedTotal.color,
        isTotal: true,
      },
      ...subSeries,
    ];
  }, [payload, excludedIds]);

  const pointCount = Math.max(1, payload?.labels.length ?? 1);
  const isLandscape = box.width > box.height * 1.15;
  const padL = 36;
  const padR = 34;
  const minSpacing = isLandscape ? 58 : 54;
  const neededW = padL + padR + Math.max(1, pointCount - 1) * minSpacing;
  const baseSvgW = Math.max(box.width, neededW);
  const baseSvgH = Math.max(210, box.height - 4);
  const svgW = Math.round(baseSvgW * zoom);
  const svgH = Math.round(baseSvgH * zoom);

  const dimsRef = useRef({ baseSvgW, baseSvgH, viewportW: box.width, viewportH: box.height });
  dimsRef.current = { baseSvgW, baseSvgH, viewportW: box.width, viewportH: box.height };

  // Apply anchored scroll position synchronously right after SVG dimensions update
  useLayoutEffect(() => {
    const pending = pendingScrollRef.current;
    const scroller = chartScrollRef.current;
    if (!pending || !scroller) return;
    pendingScrollRef.current = null;
    scroller.scrollLeft = pending.left;
    scroller.scrollTop = pending.top;
    if (yAxisScrollRef.current) {
      yAxisScrollRef.current.scrollTop = pending.top;
    }
  }, [zoom, svgW, svgH]);

  const applyZoomAroundPoint = useCallback((targetZoomRaw: number, midX?: number, midY?: number) => {
    const scroller = chartScrollRef.current;
    const { baseSvgW: bW, baseSvgH: bH, viewportW, viewportH } = dimsRef.current;
    const vw = scroller?.clientWidth || viewportW;
    const vh = scroller?.clientHeight || viewportH;
    const cx = midX ?? vw / 2;
    const cy = midY ?? vh / 2;
    const res = computeFullscreenScrollZoom({
      startZoom: zoomRef.current,
      targetZoom: targetZoomRaw,
      startScrollLeft: scroller?.scrollLeft ?? 0,
      startScrollTop: scroller?.scrollTop ?? 0,
      startMidX: cx,
      startMidY: cy,
      currentMidX: cx,
      currentMidY: cy,
      baseContentWidth: bW,
      baseContentHeight: bH,
      viewportWidth: vw,
      viewportHeight: vh,
    });
    pendingScrollRef.current = { left: res.scrollLeft, top: res.scrollTop };
    zoomRef.current = res.zoom;
    setZoom(res.zoom);
  }, []);

  // Two-finger pinch-to-zoom + Ctrl+wheel zoom on the scrollable fullscreen plot
  useEffect(() => {
    if (!payload) return;
    const scroller = chartScrollRef.current;
    if (!scroller) return;

    const getRelPoint = (clientX: number, clientY: number) => {
      const rect = scroller.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const t1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const t2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        const mid = getTouchMidpoint(t1, t2);
        const relMid = getRelPoint(mid.x, mid.y);
        pinchRef.current = {
          startDistance: Math.max(10, getTouchDistance(t1, t2)),
          startZoom: zoomRef.current,
          startScrollLeft: scroller.scrollLeft,
          startScrollTop: scroller.scrollTop,
          startMidX: relMid.x,
          startMidY: relMid.y,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const t1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const t2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        const curDist = Math.max(8, getTouchDistance(t1, t2));
        const curMid = getTouchMidpoint(t1, t2);
        const relMid = getRelPoint(curMid.x, curMid.y);
        const state = pinchRef.current;
        const { baseSvgW: bW, baseSvgH: bH } = dimsRef.current;
        const targetZoom = state.startZoom * (curDist / state.startDistance);

        const res = computeFullscreenScrollZoom({
          startZoom: state.startZoom,
          targetZoom,
          startScrollLeft: state.startScrollLeft,
          startScrollTop: state.startScrollTop,
          startMidX: state.startMidX,
          startMidY: state.startMidY,
          currentMidX: relMid.x,
          currentMidY: relMid.y,
          baseContentWidth: bW,
          baseContentHeight: bH,
          viewportWidth: scroller.clientWidth,
          viewportHeight: scroller.clientHeight,
        });
        pendingScrollRef.current = { left: res.scrollLeft, top: res.scrollTop };
        zoomRef.current = res.zoom;
        setZoom(res.zoom);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rel = getRelPoint(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyZoomAroundPoint(zoomRef.current * factor, rel.x, rel.y);
    };

    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', onTouchEnd, { passive: true });
    scroller.addEventListener('touchcancel', onTouchEnd, { passive: true });
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', onTouchEnd);
      scroller.removeEventListener('touchcancel', onTouchEnd);
      scroller.removeEventListener('wheel', onWheel);
    };
  }, [payload, applyZoomAroundPoint]);

  // Auto-position focused indicator into visible viewport and restore exact original position on deselect
  useEffect(() => {
    if (!payload) return;
    const prevFocus = prevFocusedIdRef.current;
    prevFocusedIdRef.current = focusedId;
    const chartScroller = chartScrollRef.current;

    if (focusedId) {
      if (prevFocus === null && chartScroller) {
        savedChartScrollRef.current = chartScroller.scrollLeft;
      }
      if (chartScroller) {
        const targetSeries = computedSeries.find((s) => s.id === focusedId);
        if (targetSeries) {
          const pW = Math.max(80, svgW - padL - padR);
          const pointXs = targetSeries.values.map((_, idx) =>
            pointCount === 1 ? padL + pW / 2 : padL + (idx / (pointCount - 1)) * pW
          );
          const scrollTarget = computeChartScrollTarget({
            pointXs,
            values: targetSeries.values,
            currentScrollLeft: chartScroller.scrollLeft,
            viewportWidth: chartScroller.clientWidth,
            contentWidth: svgW,
          });
          if (scrollTarget !== null) {
            chartScroller.scrollTo({ left: scrollTarget, behavior: 'smooth' });
          }
        }
      }
    } else if (prevFocus !== null) {
      if (chartScroller && savedChartScrollRef.current !== null) {
        const restoreChart = savedChartScrollRef.current;
        savedChartScrollRef.current = null;
        chartScroller.scrollTo({ left: restoreChart, behavior: 'smooth' });
      }
    }
  }, [focusedId, payload, computedSeries, svgW, pointCount]);

  if (!payload) return null;

  const { labels, mode } = payload;
  const yAxisW = 54;
  const padT = showNumbers ? 32 : 22;
  const padB = 40;
  const plotW = Math.max(80, svgW - padL - padR);
  const plotH = Math.max(100, svgH - padT - padB);
  const baselineY = padT + plotH;

  const excludedSet = new Set(excludedIds);
  const activeFocusId = focusedId && !excludedSet.has(focusedId) ? focusedId : null;
  const visibleSeries = computedSeries.filter((s) => !excludedSet.has(s.id));
  const maxUAH = computeActiveChartMax(computedSeries, activeFocusId, excludedIds);

  const xFor = (idx: number) => {
    if (pointCount === 1) return padL + plotW / 2;
    return padL + (idx / (pointCount - 1)) * plotW;
  };
  const yFor = (valUAH: number) => {
    const ratio = Math.max(0, valUAH) / maxUAH;
    return baselineY - ratio * plotH;
  };

  // Show finer Y-axis subdivisions when zoomed in so detailed areas stay readable
  const gridSteps =
    zoom >= 1.8
      ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
      : [0, 0.25, 0.5, 0.75, 1];

  const toggleFocus = (id: string) => {
    if (computedSeries.length <= 1) return;
    if (excludedSet.has(id)) {
      setExcludedIds((prev) => toggleExcludedSeriesId(prev, id));
      return;
    }
    setFocusedId((prev) => (prev === id ? null : id));
  };

  const handleToggleExclude = (id: string) => {
    setExcludedIds((prev) => toggleExcludedSeriesId(prev, id));
    if (focusedId === id) {
      setFocusedId(null);
    }
  };

  // Paint focused series last so it stays on top of dimmed lines
  const orderedSvgSeries =
    activeFocusId && visibleSeries.some((s) => s.id === activeFocusId)
      ? [
          ...visibleSeries.filter((s) => s.id !== activeFocusId),
          ...visibleSeries.filter((s) => s.id === activeFocusId),
        ]
      : visibleSeries;

  const displayLegendSeries = reorderSeriesWithFocus(computedSeries, activeFocusId);
  const showAreaFill = visibleSeries.length === 1 || Boolean(activeFocusId);
  const isZoomed = zoom > FULLSCREEN_MIN_ZOOM + 0.02;
  const zoomPct = Math.round(zoom * 100);
  const effectiveEase = isZoomed ? 1 : anim.ease;
  const activeFocusSeries = activeFocusId
    ? computedSeries.find((s) => s.id === activeFocusId) || null
    : null;

  const barStepW = plotW / pointCount;
  const barW = Math.min(54, Math.max(16, barStepW * 0.56));

  return (
    <div
      id="fullscreen-chart-modal"
      data-testid="fullscreen-chart-modal"
      data-zoom={zoom.toFixed(2)}
      data-max-val={Math.round(maxUAH)}
      className="fixed inset-0 z-[120] flex flex-col bg-slate-950/94 backdrop-blur-md text-slate-50"
      role="dialog"
      aria-modal="true"
      aria-label={payload.title}
    >
      {/* Top toolbar: title, Zoom controls, Numbers toggle, Close ✕ */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-2 shrink-0 border-b border-white/10">
        <div className="min-w-0">
          <div className="font-black text-sm sm:text-base whitespace-normal break-words leading-snug">
            {payload.title}
          </div>
          {payload.subtitle && (
            <div className="text-[11px] font-bold text-slate-300 truncate">{payload.subtitle}</div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact zoom controls (mirrors 2-finger pinch zoom) */}
          <div className="inline-flex items-center rounded-full bg-white/10 border border-white/20 overflow-hidden">
            <button
              type="button"
              data-testid="fs-zoom-out"
              disabled={!isZoomed}
              onClick={() => applyZoomAroundPoint(zoomRef.current / 1.35)}
              aria-label={pickLang(lang, 'Zoom out', 'Уменьшить масштаб', 'Зменшити масштаб')}
              className="w-7 h-7 flex items-center justify-center text-slate-200 hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            {isZoomed && (
              <button
                type="button"
                data-testid="fs-zoom-reset"
                onClick={() => applyZoomAroundPoint(FULLSCREEN_MIN_ZOOM)}
                title={pickLang(lang, 'Reset zoom', 'Сбросить масштаб', 'Скинути масштаб')}
                className="px-1.5 h-7 text-[11px] font-black tabular-nums text-sky-300 hover:bg-white/15 border-x border-white/15 cursor-pointer"
              >
                {zoomPct}%
              </button>
            )}
            <button
              type="button"
              data-testid="fs-zoom-in"
              disabled={zoom >= FULLSCREEN_MAX_ZOOM - 0.05}
              onClick={() => applyZoomAroundPoint(zoomRef.current * 1.35)}
              aria-label={pickLang(lang, 'Zoom in', 'Увеличить масштаб', 'Збільшити масштаб')}
              className="w-7 h-7 flex items-center justify-center text-slate-200 hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleNumbers}
            aria-pressed={showNumbers}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
              showNumbers
                ? 'bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-500/30'
                : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/15'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span className="hidden xs:inline sm:inline">{dict.showValues}</span>
          </button>

          <button
            type="button"
            data-testid="fs-close-btn"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close fullscreen chart', 'Закрыть график', 'Закрити графік')}
            className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Fullscreen Visual Stage (pinned vertically-synced Y-axis + 2D pinch-zoomable plot) */}
      <div ref={stageRef} className="flex-1 min-h-0 w-full px-2 sm:px-4 py-2 overflow-hidden flex items-stretch">
        {/* Pinned left Y-axis column synced to vertical scroll when zoomed */}
        <div
          ref={yAxisScrollRef}
          className="shrink-0 overflow-hidden select-none"
          style={{ width: yAxisW }}
          aria-hidden="true"
        >
          <svg
            width={yAxisW}
            height={svgH}
            viewBox={`0 0 ${yAxisW} ${svgH}`}
            shapeRendering="geometricPrecision"
            className="block"
          >
            {gridSteps.map((frac) => {
              const gy = baselineY - frac * plotH;
              const uahVal = maxUAH * frac;
              const rawDispVal = fromUAH(uahVal, displayCurrency, rates);
              const tickVal = rawDispVal >= 10 ? Math.round(rawDispVal) : rawDispVal;
              return (
                <g key={frac}>
                  <line
                    x1={yAxisW - 4}
                    y1={gy}
                    x2={yAxisW}
                    y2={gy}
                    stroke="rgba(148,163,184,0.32)"
                    strokeWidth={frac === 0 ? 1.2 : 1}
                  />
                  <text
                    x={yAxisW - 8}
                    y={gy + 3.5}
                    textAnchor="end"
                    fill="rgba(226,232,240,0.86)"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {frac === 0 ? '0' : formatCompactChartNumber(tickVal, displayCurrency)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div
          ref={chartScrollRef}
          data-testid="fullscreen-chart-scroll"
          onScroll={(e) => {
            if (yAxisScrollRef.current) {
              yAxisScrollRef.current.scrollTop = e.currentTarget.scrollTop;
            }
          }}
          className="flex-1 min-w-0 min-h-0 overflow-auto overscroll-contain touch-pan-x touch-pan-y"
        >
          <svg
            data-testid="fullscreen-chart-svg"
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            shapeRendering="geometricPrecision"
            className="block select-none"
          >
            <defs>
              <clipPath id="fs-plot-reveal">
                <rect
                  x={0}
                  y={0}
                  width={
                    effectiveEase >= 0.995
                      ? svgW
                      : Math.max(0, padL + plotW * effectiveEase + 14)
                  }
                  height={baselineY + 12}
                />
              </clipPath>
              {computedSeries.map((s) => (
                <linearGradient
                  key={s.id}
                  id={`fs-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>

            {/* Subtle dashed horizontal gridlines */}
            {gridSteps.map((frac) => {
              const gy = baselineY - frac * plotH;
              return (
                <line
                  key={frac}
                  x1={0}
                  y1={gy}
                  x2={svgW - 6}
                  y2={gy}
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth={frac === 0 ? 1.2 : 1}
                  strokeDasharray={frac === 0 ? undefined : '4 5'}
                />
              );
            })}

            {/* BARS MODE */}
            {mode === 'bars' && visibleSeries[0] && (
              <g>
                {visibleSeries[0].values.map((valUAH, idx) => {
                  const cx = padL + barStepW * idx + barStepW / 2;
                  const targetH = (Math.max(0, valUAH) / maxUAH) * plotH;
                  const h = targetH * effectiveEase;
                  const y = baselineY - h;
                  return (
                    <g key={idx}>
                      <rect
                        x={cx - barW / 2}
                        y={y}
                        width={barW}
                        height={Math.max(0, h)}
                        rx={Math.min(10, barW / 3)}
                        fill={visibleSeries[0].color}
                      />
                      {showNumbers && valUAH > 0 && effectiveEase > 0.04 && (
                        <text
                          x={cx}
                          y={Math.max(14, y - 7)}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10.5"
                          fontWeight="800"
                        >
                          {formatAnimatedCompactChartNumber(
                            valUAH,
                            effectiveEase,
                            displayCurrency,
                            rates
                          )}
                        </text>
                      )}
                      <text
                        x={cx}
                        y={baselineY + 20}
                        textAnchor="middle"
                        fill="rgba(226,232,240,0.86)"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {labels[idx]}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* LINE / MULTI-LINE MODE */}
            {mode !== 'bars' && (
              <>
                {/* X axis labels */}
                {labels.map((lbl, idx) => (
                  <text
                    key={`${lbl}-${idx}`}
                    x={xFor(idx)}
                    y={baselineY + 22}
                    textAnchor="middle"
                    fill="rgba(226,232,240,0.9)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {lbl}
                  </text>
                ))}

                {visibleSeries.length === 0 ? (
                  <text
                    x={svgW / 2}
                    y={padT + plotH / 2}
                    textAnchor="middle"
                    fill="rgba(226,232,240,0.65)"
                    fontSize="13"
                    fontWeight="700"
                  >
                    {pickLang(
                      lang,
                      'All indicators are hidden',
                      'Все показатели скрыты',
                      'Усі показники приховані'
                    )}
                  </text>
                ) : (
                  <g clipPath="url(#fs-plot-reveal)">
                    {orderedSvgSeries.map((s) => {
                      const isFocused = activeFocusId === s.id;
                      const isDimmed = Boolean(activeFocusId && !isFocused);
                      const isTotalLine = Boolean(s.isTotal);
                      const pts = s.values.map((v, i) => ({ x: xFor(i), y: yFor(v), valUAH: v }));
                      const pathD = buildSmoothLinePath(pts, baselineY);
                      const areaD =
                        pts.length >= 2
                          ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
                          : '';
                      const gradId = `fs-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`;

                      return (
                        <g
                          key={s.id}
                          data-fs-series-line={s.id}
                          style={{
                            opacity: isDimmed ? 0.12 : 1,
                            transition: isZoomed ? undefined : 'opacity 0.22s ease',
                            cursor: computedSeries.length > 1 ? 'pointer' : 'default',
                          }}
                          onClick={() => toggleFocus(s.id)}
                        >
                          {areaD && showAreaFill && (!activeFocusId || isFocused) && (
                            <path
                              d={areaD}
                              fill={`url(#${gradId})`}
                              style={{ opacity: 0.85 * effectiveEase }}
                            />
                          )}

                          {/* Crisp smooth curve (dashed for Total "Всего") */}
                          <path
                            d={pathD}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={isFocused ? 4 : isTotalLine ? 3.2 : 3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray={isTotalLine ? '7 4' : undefined}
                            style={
                              isZoomed
                                ? undefined
                                : {
                                    transition: 'stroke-width 0.2s ease',
                                  }
                            }
                          />

                          {/* Wide invisible hit target for easy touch tapping on any line */}
                          {computedSeries.length > 1 && (
                            <path
                              d={pathD}
                              fill="none"
                              stroke="transparent"
                              strokeWidth={22}
                              strokeLinecap="round"
                            />
                          )}

                          {/* Data points + optional smooth real-number labels */}
                          {pts.map((pt, pIdx) => {
                            return (
                              <g key={pIdx}>
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={isFocused ? 5.2 : 4}
                                  fill="#0f172a"
                                  stroke={s.color}
                                  strokeWidth={2.5}
                                />
                                {showNumbers && pt.valUAH > 0 && !isDimmed && effectiveEase > 0.05 && (
                                  <text
                                    x={pt.x}
                                    y={Math.max(14, pt.y - 10)}
                                    textAnchor="middle"
                                    fill="#f8fafc"
                                    fontSize="10.5"
                                    fontWeight="800"
                                  >
                                    {formatAnimatedCompactChartNumber(
                                      pt.valUAH,
                                      effectiveEase,
                                      displayCurrency,
                                      rates
                                    )}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                  </g>
                )}
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Collapsible Bottom Indicator Legend Drawer — collapsed by default so chart fills the screen */}
      {computedSeries.length > 1 && (
        <div
          data-testid="fullscreen-chart-legend"
          className="relative shrink-0 border-t border-white/10 bg-slate-950/95"
        >
          {/* Expandable upward dropdown panel with full wrapped indicator names & Eye hide toggles */}
          {legendOpen && (
            <div
              data-testid="fs-legend-dropdown"
              className="absolute left-0 right-0 bottom-full z-20 max-h-[46vh] overflow-y-auto overscroll-contain border-t border-white/15 bg-slate-950/96 backdrop-blur-xl shadow-2xl shadow-black/70 px-3 sm:px-5 py-3"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {displayLegendSeries.map((s) => {
                  const total = s.values.reduce((a, b) => a + b, 0);
                  const isExcluded = excludedSet.has(s.id);
                  const active = !isExcluded && activeFocusId === s.id;
                  const dimmed = Boolean(activeFocusId && !active && !isExcluded);
                  const isTotalItem = Boolean(s.isTotal);

                  return (
                    <div
                      key={s.id}
                      data-testid={`fs-legend-chip-${s.id}`}
                      data-series-id={s.id}
                      data-excluded={isExcluded ? 'true' : 'false'}
                      className={`inline-flex items-stretch max-w-full rounded-2xl text-xs font-extrabold border transition-all ${
                        isExcluded
                          ? 'bg-white/5 border-dashed border-white/20 text-slate-400 opacity-55'
                          : active
                            ? 'bg-white/20 border-white/60 text-white'
                            : dimmed
                              ? 'bg-white/5 border-white/10 text-slate-400 opacity-60'
                              : isTotalItem
                                ? 'bg-sky-500/15 border-sky-400/45 text-sky-100 hover:bg-sky-500/20'
                                : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/15'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFocus(s.id)}
                        className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 min-w-0 text-left cursor-pointer"
                      >
                        {isTotalItem ? (
                          <span
                            className="w-3.5 h-0 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: s.color }}
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                        )}
                        <span
                          className={`whitespace-normal break-words leading-tight ${
                            isExcluded ? 'line-through' : ''
                          }`}
                        >
                          {s.name}
                        </span>
                        <span className="text-[11px] opacity-85 tabular-nums shrink-0">
                          {formatAnimatedMoney(total, effectiveEase, lang, displayCurrency, rates, false)}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid={`fs-exclude-${s.id}`}
                        aria-pressed={isExcluded}
                        aria-label={
                          isExcluded
                            ? pickLang(lang, `Show ${s.name}`, `Показать ${s.name}`, `Показати ${s.name}`)
                            : pickLang(lang, `Hide ${s.name}`, `Скрыть ${s.name}`, `Приховати ${s.name}`)
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleExclude(s.id);
                        }}
                        className="px-2 py-1.5 flex items-center justify-center shrink-0 border-l border-white/15 hover:bg-white/15 text-slate-300 hover:text-white rounded-r-2xl cursor-pointer"
                      >
                        {isExcluded ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Compact single-row dropdown trigger bar */}
          <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2">
            <button
              type="button"
              data-testid="fs-legend-toggle"
              aria-expanded={legendOpen}
              onClick={() => setLegendOpen((prev) => !prev)}
              className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center -space-x-1 shrink-0">
                  {computedSeries.slice(0, 4).map((s) => (
                    <span
                      key={s.id}
                      className="w-2.5 h-2.5 rounded-full ring-1 ring-slate-950"
                      style={{ backgroundColor: s.color }}
                    />
                  ))}
                </div>
                <span className="text-xs font-extrabold text-slate-100 shrink-0">
                  {pickLang(lang, 'Indicators', 'Показатели', 'Показники')}{' '}
                  <span className="text-slate-400 tabular-nums">
                    ({visibleSeries.length}/{computedSeries.length})
                  </span>
                </span>
                {activeFocusSeries && (
                  <span className="text-[11px] font-bold text-sky-300 truncate">
                    · {activeFocusSeries.name}
                  </span>
                )}
                {!activeFocusSeries && excludedIds.length > 0 && (
                  <span className="text-[11px] font-bold text-amber-300 shrink-0">
                    · {pickLang(lang, 'Hidden', 'Скрыто', 'Приховано')}: {excludedIds.length}
                  </span>
                )}
              </div>
              <span className="shrink-0 text-slate-300 flex items-center">
                {legendOpen ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </span>
            </button>

            {excludedIds.length > 0 && (
              <button
                type="button"
                data-testid="fs-restore-all-btn"
                onClick={() => setExcludedIds([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black border border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{pickLang(lang, 'Show all', 'Все', 'Всі')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
