import React, { useMemo, useState } from 'react';
import type { AnalyticsGranularity, AnalyticsSeriesPoint } from '../../types/analytics';

interface TrafficChartProps {
  data: AnalyticsSeriesPoint[];
  granularity: AnalyticsGranularity;
}

type ChartMode = 'area' | 'bar';

const SVG_WIDTH = 760;
const SVG_HEIGHT = 250;
const PAD_TOP = 18;
const PAD_RIGHT = 16;
const PAD_BOTTOM = 32;
const PAD_LEFT = 46;
const INNER_W = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
const INNER_H = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatShortDate(raw: string, granularity: AnalyticsGranularity): string {
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  const d = new Date(parsed);
  if (granularity === 'month') {
    return d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
  }
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

function formatFullDate(raw: string, granularity: AnalyticsGranularity): string {
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  const d = new Date(parsed);
  if (granularity === 'month') {
    return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }
  if (granularity === 'week') {
    return `Minggu ${d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  }
  return d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
}

export const TrafficChart: React.FC<TrafficChartProps> = ({ data, granularity }) => {
  const [chartMode, setChartMode] = useState<ChartMode>('area');
  const [showViews, setShowViews] = useState(true);
  const [showVisitors, setShowVisitors] = useState(true);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const maxValue = useMemo(() => {
    let max = 4;
    for (const pt of data) {
      if (showViews && pt.pageviews > max) max = pt.pageviews;
      if (showVisitors && pt.visitors > max) max = pt.visitors;
    }
    const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
    const step = Math.max(1, Math.ceil(max / (4 * magnitude)) * magnitude);
    return step * 4;
  }, [data, showViews, showVisitors]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(maxValue * ratio),
      y: PAD_TOP + INNER_H - ratio * INNER_H,
    }));
  }, [maxValue]);

  const coords = useMemo(() => {
    const count = data.length;
    if (count === 0) return [];
    return data.map((pt, idx) => {
      const x =
        count === 1
          ? PAD_LEFT + INNER_W / 2
          : PAD_LEFT + (idx / (count - 1)) * INNER_W;
      const yViews = PAD_TOP + INNER_H - (pt.pageviews / maxValue) * INNER_H;
      const yVisitors = PAD_TOP + INNER_H - (pt.visitors / maxValue) * INNER_H;
      return {
        ...pt,
        x,
        yViews,
        yVisitors,
      };
    });
  }, [data, maxValue]);

  const viewsLine = useMemo(
    () => buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.yViews }))),
    [coords]
  );

  const viewsArea = useMemo(() => {
    if (coords.length === 0) return '';
    const baseY = PAD_TOP + INNER_H;
    if (coords.length === 1) {
      const c = coords[0];
      return `M ${c.x - 18} ${baseY} L ${c.x - 18} ${c.yViews} L ${c.x + 18} ${c.yViews} L ${c.x + 18} ${baseY} Z`;
    }
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${viewsLine} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [coords, viewsLine]);

  const visitorsLine = useMemo(
    () => buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.yVisitors }))),
    [coords]
  );

  const visitorsArea = useMemo(() => {
    if (coords.length === 0) return '';
    const baseY = PAD_TOP + INNER_H;
    if (coords.length === 1) {
      const c = coords[0];
      return `M ${c.x - 18} ${baseY} L ${c.x - 18} ${c.yVisitors} L ${c.x + 18} ${c.yVisitors} L ${c.x + 18} ${baseY} Z`;
    }
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${visitorsLine} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [coords, visitorsLine]);

  const xLabelIndices = useMemo(() => {
    if (coords.length <= 7) return coords.map((_, i) => i);
    const step = Math.ceil(coords.length / 6);
    const indices: number[] = [];
    for (let i = 0; i < coords.length; i += step) indices.push(i);
    if (indices[indices.length - 1] !== coords.length - 1) {
      indices.push(coords.length - 1);
    }
    return indices;
  }, [coords]);

  const activePoint =
    hoverIndex != null && coords[hoverIndex]
      ? coords[hoverIndex]
      : coords.length > 0
      ? coords[coords.length - 1]
      : null;

  const numFmt = useMemo(() => new Intl.NumberFormat('id-ID'), []);

  return (
    <div
      className="p-4 sm:p-5 border"
      style={{
        backgroundColor: 'var(--ad-surface)',
        borderColor: 'var(--ad-border)',
        borderRadius: '4px',
      }}
    >
      {/* Header Grafik & Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowViews((v) => (!v && !showVisitors ? true : !v))}
            className="inline-flex items-center gap-2 px-2.5 py-1 border label-mono text-xs cursor-pointer transition-colors duration-150"
            style={{
              backgroundColor: showViews ? 'var(--ad-surface-2)' : 'transparent',
              borderColor: showViews ? 'var(--ad-border-strong)' : 'var(--ad-border)',
              color: showViews ? 'var(--ad-text)' : 'var(--ad-text-3)',
              borderRadius: '4px',
            }}
          >
            <span
              className="w-2.5 h-2.5 inline-block"
              style={{ backgroundColor: 'var(--ad-chart-views)', borderRadius: '2px' }}
            />
            <span>Page Views</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVisitors((v) => (!v && !showViews ? true : !v))}
            className="inline-flex items-center gap-2 px-2.5 py-1 border label-mono text-xs cursor-pointer transition-colors duration-150"
            style={{
              backgroundColor: showVisitors ? 'var(--ad-surface-2)' : 'transparent',
              borderColor: showVisitors ? 'var(--ad-border-strong)' : 'var(--ad-border)',
              color: showVisitors ? 'var(--ad-text)' : 'var(--ad-text-3)',
              borderRadius: '4px',
            }}
          >
            <span
              className="w-2.5 h-2.5 inline-block"
              style={{ backgroundColor: 'var(--ad-chart-visitors)', borderRadius: '2px' }}
            />
            <span>Visitors</span>
          </button>
        </div>

        {/* Mode Switch Area / Batang */}
        <div
          className="inline-flex border self-start sm:self-auto"
          style={{ borderColor: 'var(--ad-border)', borderRadius: '4px' }}
        >
          {([
            { id: 'area', label: 'Area' },
            { id: 'bar', label: 'Batang' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setChartMode(m.id)}
              className="px-3 py-1 label-mono text-xs cursor-pointer transition-colors duration-150"
              style={{
                backgroundColor: chartMode === m.id ? 'var(--ad-surface-2)' : 'transparent',
                color: chartMode === m.id ? 'var(--ad-text)' : 'var(--ad-text-2)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ringkasan Titik Aktif (Hover / Terbaru) */}
      {activePoint && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mb-3 border text-xs"
          style={{
            backgroundColor: 'var(--ad-surface-2)',
            borderColor: 'var(--ad-border)',
            borderRadius: '4px',
          }}
        >
          <span className="label-mono text-xs" style={{ color: 'var(--ad-text-2)' }}>
            {hoverIndex != null ? 'Titik Dipilih:' : 'Periode Terakhir:'}{' '}
            <strong style={{ color: 'var(--ad-text)' }}>
              {formatFullDate(activePoint.date, granularity)}
            </strong>
          </span>
          <div className="flex items-center gap-4 label-mono text-xs">
            <span style={{ color: 'var(--ad-chart-views)' }}>
              Page Views: <strong>{numFmt.format(activePoint.pageviews)}</strong>
            </span>
            <span style={{ color: 'var(--ad-chart-visitors)' }}>
              Visitors: <strong>{numFmt.format(activePoint.visitors)}</strong>
            </span>
          </div>
        </div>
      )}

      {data.length === 0 ? (
        <div
          className="h-52 flex flex-col items-center justify-center border border-dashed text-center px-4"
          style={{
            borderColor: 'var(--ad-border)',
            color: 'var(--ad-text-2)',
            borderRadius: '4px',
          }}
        >
          <p className="font-sans text-sm font-medium" style={{ color: 'var(--ad-text)' }}>
            Belum ada data grafik untuk rentang tanggal ini
          </p>
          <p className="font-sans text-xs mt-1" style={{ color: 'var(--ad-text-2)' }}>
            Traffic akan muncul otomatis setelah Web Analytics aktif di production dan menerima kunjungan.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="w-full min-w-[540px] h-auto select-none"
            role="img"
            aria-label="Grafik statistik pengunjung website"
            onMouseLeave={() => setHoverIndex(null)}
          >
            {/* Horizontal Gridlines & Y Ticks */}
            {yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={PAD_LEFT}
                  y1={tick.y}
                  x2={SVG_WIDTH - PAD_RIGHT}
                  y2={tick.y}
                  stroke="var(--ad-border)"
                  strokeDasharray={idx === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
                <text
                  x={PAD_LEFT - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fill="var(--ad-text-3)"
                  fontSize="12"
                  fontFamily="var(--font-mono)"
                >
                  {numFmt.format(tick.value)}
                </text>
              </g>
            ))}

            {/* Chart Body: Area vs Bar */}
            {chartMode === 'area' ? (
              <>
                {showViews && (
                  <>
                    <path d={viewsArea} fill="var(--ad-chart-views-soft)" />
                    <path
                      d={viewsLine}
                      fill="none"
                      stroke="var(--ad-chart-views)"
                      strokeWidth={2}
                    />
                  </>
                )}
                {showVisitors && (
                  <>
                    <path d={visitorsArea} fill="var(--ad-chart-visitors-soft)" />
                    <path
                      d={visitorsLine}
                      fill="none"
                      stroke="var(--ad-chart-visitors)"
                      strokeWidth={2}
                    />
                  </>
                )}
              </>
            ) : (
              coords.map((pt, idx) => {
                const slotW = Math.max(8, INNER_W / Math.max(coords.length, 1));
                const singleW = Math.min(18, Math.max(4, slotW * 0.34));
                const baseY = PAD_TOP + INNER_H;
                const viewsH = Math.max(0, baseY - pt.yViews);
                const visitorsH = Math.max(0, baseY - pt.yVisitors);
                const isActive = hoverIndex === idx;

                return (
                  <g key={pt.date}>
                    {showViews && (
                      <rect
                        x={showVisitors ? pt.x - singleW - 1 : pt.x - singleW / 2}
                        y={pt.yViews}
                        width={singleW}
                        height={viewsH}
                        fill="var(--ad-chart-views)"
                        opacity={hoverIndex == null || isActive ? 0.92 : 0.45}
                      />
                    )}
                    {showVisitors && (
                      <rect
                        x={showViews ? pt.x + 1 : pt.x - singleW / 2}
                        y={pt.yVisitors}
                        width={singleW}
                        height={visitorsH}
                        fill="var(--ad-chart-visitors)"
                        opacity={hoverIndex == null || isActive ? 0.95 : 0.45}
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Hover Guide & Dots */}
            {hoverIndex != null && coords[hoverIndex] && (
              <g pointerEvents="none">
                <line
                  x1={coords[hoverIndex].x}
                  y1={PAD_TOP}
                  x2={coords[hoverIndex].x}
                  y2={PAD_TOP + INNER_H}
                  stroke="var(--ad-border-strong)"
                  strokeWidth={1}
                />
                {showViews && chartMode === 'area' && (
                  <circle
                    cx={coords[hoverIndex].x}
                    cy={coords[hoverIndex].yViews}
                    r={4.5}
                    fill="var(--ad-chart-views)"
                    stroke="var(--ad-bg)"
                    strokeWidth={2}
                  />
                )}
                {showVisitors && chartMode === 'area' && (
                  <circle
                    cx={coords[hoverIndex].x}
                    cy={coords[hoverIndex].yVisitors}
                    r={4.5}
                    fill="var(--ad-chart-visitors)"
                    stroke="var(--ad-bg)"
                    strokeWidth={2}
                  />
                )}
              </g>
            )}

            {/* X-Axis Labels */}
            {xLabelIndices.map((idx) => {
              const pt = coords[idx];
              if (!pt) return null;
              return (
                <text
                  key={pt.date}
                  x={pt.x}
                  y={SVG_HEIGHT - 8}
                  textAnchor="middle"
                  fill="var(--ad-text-3)"
                  fontSize="12"
                  fontFamily="var(--font-mono)"
                >
                  {formatShortDate(pt.date, granularity)}
                </text>
              );
            })}

            {/* Invisible Hit Zones for Smooth Hover/Tap Interaction */}
            {coords.map((pt, idx) => {
              const colW = INNER_W / Math.max(coords.length, 1);
              return (
                <rect
                  key={`hit-${pt.date}`}
                  x={Math.max(PAD_LEFT, pt.x - colW / 2)}
                  y={PAD_TOP}
                  width={Math.max(10, colW)}
                  height={INNER_H}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIndex(idx)}
                  onClick={() => setHoverIndex(idx)}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
