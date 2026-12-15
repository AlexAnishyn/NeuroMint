import React, { useEffect, useRef, useState } from 'react';
import { Hash, X } from 'lucide-react';
import { I18N, pickLang } from '../data/constants';
import type { CurrencyCode, ExchangeRates, FullscreenChartPayload, LangCode } from '../types';
import { buildSmoothLinePath } from '../utils/analyticsMath';
import {
  computeChartScrollTarget,
  computeVisiblePeriodMax,
  reorderSeriesWithFocus,
} from '../utils/chartFocus';
import { formatCompactChartNumber, formatMoney, fromUAH } from '../utils/currency';

export interface FullscreenChartModalProps {
  payload: FullscreenChartPayload | null;
  lang: LangCode;
  displayCurrency: CurrencyCode;
  rates: ExchangeRates;
  showNumbers: boolean;
  onToggleNumbers: () => void;
  onClose: () => void;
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
  const legendScrollRef = useRef<HTMLDivElement | null>(null);
  const savedChartScrollRef = useRef<number | null>(null);
  const savedLegendScrollRef = useRef<number | null>(null);
  const prevFocusedIdRef = useRef<string | null>(null);
  const [box, setBox] = useState({ width: 360, height: 320 });
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [drawReady, setDrawReady] = useState(false);

  useEffect(() => {
    if (!payload) return;
    setFocusedId(payload.focusedId || null);
    savedChartScrollRef.current = null;
    savedLegendScrollRef.current = null;
    prevFocusedIdRef.current = null;
    setDrawReady(false);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setDrawReady(true));
    });
    return () => cancelAnimationFrame(id);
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

  // Auto-position focused indicator into visible viewport (both chart scroll and legend strip)
  // and restore exact original positions when deselected.
  useEffect(() => {
    if (!payload) return;
    const prevFocus = prevFocusedIdRef.current;
    prevFocusedIdRef.current = focusedId;

    const chartScroller = chartScrollRef.current;
    const legendScroller = legendScrollRef.current;

    if (focusedId) {
      if (prevFocus === null) {
        if (chartScroller) savedChartScrollRef.current = chartScroller.scrollLeft;
        if (legendScroller) savedLegendScrollRef.current = legendScroller.scrollLeft;
      }
      if (legendScroller) {
        legendScroller.scrollTo({ left: 0, behavior: 'smooth' });
      }
      if (chartScroller) {
        const targetSeries = payload.series.find((s) => s.id === focusedId);
        if (targetSeries) {
          const isLandscapeLocal = box.width > box.height * 1.15;
          const ptCount = Math.max(1, payload.labels.length);
          const pL = 22;
          const pR = 26;
          const minSp = isLandscapeLocal ? 54 : 50;
          const needed = pL + pR + Math.max(1, ptCount - 1) * minSp;
          const totalW = Math.max(box.width, needed);
          const pW = Math.max(80, totalW - pL - pR);
          const pointXs = targetSeries.values.map((_, idx) =>
            ptCount === 1 ? pL + pW / 2 : pL + (idx / (ptCount - 1)) * pW
          );
          const scrollTarget = computeChartScrollTarget({
            pointXs,
            values: targetSeries.values,
            currentScrollLeft: chartScroller.scrollLeft,
            viewportWidth: chartScroller.clientWidth,
            contentWidth: totalW,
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
      if (legendScroller && savedLegendScrollRef.current !== null) {
        const restoreLegend = savedLegendScrollRef.current;
        savedLegendScrollRef.current = null;
        legendScroller.scrollTo({ left: restoreLegend, behavior: 'smooth' });
      }
    }
  }, [focusedId, payload, box.width, box.height]);

  if (!payload) return null;

  const { labels, series, mode } = payload;
  const isLandscape = box.width > box.height * 1.15;
  const pointCount = Math.max(1, labels.length);
  const yAxisW = 54;
  const padL = 22;
  const padR = 26;
  const minSpacing = isLandscape ? 54 : 50;
  const neededW = padL + padR + Math.max(1, pointCount - 1) * minSpacing;
  const svgW = Math.max(box.width, neededW);
  const svgH = Math.max(210, box.height - 4);
  const padT = showNumbers ? 32 : 22;
  const padB = 40;
  const plotW = Math.max(80, svgW - padL - padR);
  const plotH = Math.max(100, svgH - padT - padB);
  const baselineY = padT + plotH;

  // Max value strictly from visible (or focused) series in active period
  const activeSeries =
    focusedId && series.some((s) => s.id === focusedId)
      ? series.filter((s) => s.id === focusedId)
      : series;
  const maxUAH = computeVisiblePeriodMax(activeSeries.flatMap((s) => s.values));

  const xFor = (idx: number) => {
    if (pointCount === 1) return padL + plotW / 2;
    return padL + (idx / (pointCount - 1)) * plotW;
  };
  const yFor = (valUAH: number) => {
    const ratio = Math.max(0, valUAH) / maxUAH;
    return baselineY - ratio * plotH;
  };

  const gridSteps = [0, 0.25, 0.5, 0.75, 1];
  const toggleFocus = (id: string) => {
    if (series.length <= 1) return;
    setFocusedId((prev) => (prev === id ? null : id));
  };

  // Paint focused series last so it stays on top of dimmed lines
  const orderedSvgSeries =
    focusedId && series.some((s) => s.id === focusedId)
      ? [...series.filter((s) => s.id !== focusedId), ...series.filter((s) => s.id === focusedId)]
      : series;

  // Temporarily move focused indicator chip to front of visible legend strip; restores exact original order on deselect
  const displayLegendSeries = reorderSeriesWithFocus(series, focusedId);

  const barStepW = plotW / pointCount;
  const barW = Math.min(48, Math.max(16, barStepW * 0.56));

  return (
    <div
      id="fullscreen-chart-modal"
      data-testid="fullscreen-chart-modal"
      className="fixed inset-0 z-[120] flex flex-col bg-slate-950/92 backdrop-blur-md text-slate-50"
      role="dialog"
      aria-modal="true"
      aria-label={payload.title}
    >
      {/* Minimal top toolbar: title, Numbers toggle, Close ✕ */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-3 pb-2 shrink-0 border-b border-white/10">
        <div className="min-w-0">
          <div className="font-black text-sm sm:text-base truncate">{payload.title}</div>
          {payload.subtitle && (
            <div className="text-[11px] font-bold text-slate-300 truncate">{payload.subtitle}</div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleNumbers}
            aria-pressed={showNumbers}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all ${
              showNumbers
                ? 'bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-500/30'
                : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/15'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span>{dict.showValues}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(lang, 'Close fullscreen chart', 'Закрыть график', 'Закрити графік')}
            className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-white flex items-center justify-center transition-transform active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Fullscreen Visual Stage (pinned Y-axis + full-width scrollable plot) */}
      <div ref={stageRef} className="flex-1 min-h-0 w-full px-2 sm:px-4 py-2 overflow-hidden flex items-stretch">
        {/* Pinned left Y-axis column so tick labels never clip during horizontal scroll */}
        <svg
          width={yAxisW}
          height={svgH}
          viewBox={`0 0 ${yAxisW} ${svgH}`}
          className="block shrink-0 select-none"
          aria-hidden="true"
        >
          {gridSteps.map((frac) => {
            const gy = baselineY - frac * plotH;
            const uahVal = maxUAH * frac;
            const dispVal = fromUAH(uahVal, displayCurrency, rates);
            return (
              <g key={frac}>
                <line
                  x1={yAxisW - 4}
                  y1={gy}
                  x2={yAxisW}
                  y2={gy}
                  stroke="rgba(148,163,184,0.28)"
                  strokeWidth={frac === 0 ? 1.2 : 1}
                />
                <text
                  x={yAxisW - 8}
                  y={gy + 3.5}
                  textAnchor="end"
                  fill="rgba(203,213,225,0.78)"
                  fontSize="10"
                  fontWeight="700"
                >
                  {frac === 0 ? '0' : formatCompactChartNumber(dispVal, displayCurrency)}
                </text>
              </g>
            );
          })}
        </svg>

        <div ref={chartScrollRef} data-testid="fullscreen-chart-scroll" className="chart-scroll-area flex-1 min-w-0 min-h-0">
          <svg
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="block select-none"
          >
            <defs>
              <clipPath id="fs-plot-clip">
                <rect x={0} y={0} width={svgW} height={baselineY + 10} />
              </clipPath>
              {series.map((s) => (
                <linearGradient key={s.id} id={`fs-grad-${s.id.replace(/[^a-z0-9]/gi, '_')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.32" />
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
            {mode === 'bars' && series[0] && (
              <g>
                {series[0].values.map((valUAH, idx) => {
                  const cx = padL + barStepW * idx + barStepW / 2;
                  const targetH = (Math.max(0, valUAH) / maxUAH) * plotH;
                  const h = drawReady ? targetH : 0;
                  const y = baselineY - h;
                  const dispVal = fromUAH(valUAH, displayCurrency, rates);
                  return (
                    <g key={idx}>
                      <rect
                        x={cx - barW / 2}
                        y={y}
                        width={barW}
                        height={Math.max(0, h)}
                        rx={Math.min(10, barW / 3)}
                        fill={series[0].color}
                        style={{ transition: 'height 0.55s cubic-bezier(0.22,1,0.36,1), y 0.55s cubic-bezier(0.22,1,0.36,1)' }}
                      />
                      {showNumbers && valUAH > 0 && (
                        <text
                          x={cx}
                          y={Math.max(14, baselineY - targetH - 7)}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10.5"
                          fontWeight="800"
                          style={{ opacity: drawReady ? 1 : 0, transition: 'opacity 0.45s ease 0.25s' }}
                        >
                          {formatCompactChartNumber(dispVal, displayCurrency)}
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
                    fill="rgba(226,232,240,0.88)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {lbl}
                  </text>
                ))}

                <g clipPath="url(#fs-plot-clip)">
                {orderedSvgSeries.map((s) => {
                  const isFocused = focusedId === s.id;
                  const isDimmed = Boolean(focusedId && !isFocused);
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
                      style={{
                        opacity: isDimmed ? 0.11 : 1,
                        transition: 'opacity 0.25s ease',
                        cursor: series.length > 1 ? 'pointer' : 'default',
                      }}
                      onClick={() => toggleFocus(s.id)}
                    >
                      {areaD && (!focusedId || isFocused) && (
                        <path
                          d={areaD}
                          fill={`url(#${gradId})`}
                          style={{ opacity: drawReady ? (series.length === 1 || isFocused ? 0.9 : 0.35) : 0, transition: 'opacity 0.6s ease' }}
                        />
                      )}

                      {/* Animated smooth curve */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={isFocused ? 4 : 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pathLength={1000}
                        strokeDasharray={1000}
                        strokeDashoffset={drawReady ? 0 : 1000}
                        style={{
                          transition: 'stroke-dashoffset 0.85s cubic-bezier(0.22,1,0.36,1), stroke-width 0.22s ease',
                        }}
                      />

                      {/* Wide invisible hit target for easy touch tapping on any line */}
                      {series.length > 1 && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={22}
                          strokeLinecap="round"
                        />
                      )}

                      {/* Data points + optional numeric labels */}
                      {pts.map((pt, pIdx) => {
                        const dispVal = fromUAH(pt.valUAH, displayCurrency, rates);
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
                            {showNumbers && pt.valUAH > 0 && !isDimmed && (
                              <text
                                x={pt.x}
                                y={Math.max(14, pt.y - 10)}
                                textAnchor="middle"
                                fill="#f8fafc"
                                fontSize="10.5"
                                fontWeight="800"
                                style={{
                                  opacity: drawReady ? 1 : 0,
                                  transition: 'opacity 0.4s ease 0.3s',
                                }}
                              >
                                {formatCompactChartNumber(dispVal, displayCurrency)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                        </g>
                      );
                    })}
                </g>
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Bottom Interactive Series Legend (selected indicator temporarily moves to visible front, restores on deselect) */}
      {series.length > 1 && (
        <div
          ref={legendScrollRef}
          data-testid="fullscreen-chart-legend"
          className="px-3 sm:px-5 pb-3 pt-1.5 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {displayLegendSeries.map((s) => {
            const total = s.values.reduce((a, b) => a + b, 0);
            const active = focusedId === s.id;
            const dimmed = Boolean(focusedId && !active);
            return (
              <button
                key={s.id}
                type="button"
                data-testid={`fs-legend-chip-${s.id}`}
                data-series-id={s.id}
                aria-pressed={active}
                onClick={() => toggleFocus(s.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-extrabold border shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-white/20 border-white/60 text-white scale-[1.03]'
                    : dimmed
                      ? 'bg-white/5 border-white/10 text-slate-400 opacity-60'
                      : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/15'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
                <span className="text-[11px] opacity-80 tabular-nums">
                  {formatMoney(total, lang, displayCurrency, rates, false)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
