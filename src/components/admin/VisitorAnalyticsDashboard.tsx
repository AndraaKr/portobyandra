import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  ExternalLink,
  Globe,
  Laptop,
  Monitor,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Tablet,
  Users,
  Eye,
  ArrowUpDown,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { isOwnerDeviceIgnored, setOwnerDeviceIgnored } from '../VercelAnalyticsTracker';
import { TrafficChart } from './TrafficChart';
import type {
  AnalyticsApiResponse,
  AnalyticsBreakdownRow,
  AnalyticsEnvironment,
  AnalyticsGranularity,
} from '../../types/analytics';

type DatePreset = '24h' | '7d' | '30d' | '90d' | 'custom';
type ClientTab = 'browser' | 'os';

function toInputDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

interface BreakdownPanelProps {
  title: string;
  subtitle: string;
  rows: AnalyticsBreakdownRow[];
  emptyMessage: string;
  barColorVar?: string;
}

const BreakdownPanel: React.FC<BreakdownPanelProps> = ({
  title,
  subtitle,
  rows,
  emptyMessage,
  barColorVar = 'var(--ad-chart-visitors-soft)',
}) => {
  const numFmt = useMemo(() => new Intl.NumberFormat('id-ID'), []);
  const maxViews = rows.reduce((m, r) => (r.pageviews > m ? r.pageviews : m), 1);

  return (
    <div
      className="border flex flex-col"
      style={{
        backgroundColor: 'var(--ad-surface)',
        borderColor: 'var(--ad-border)',
        borderRadius: '4px',
      }}
    >
      <div
        className="px-4 py-3 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--ad-border)' }}
      >
        <div>
          <h3 className="font-sans text-sm font-semibold" style={{ color: 'var(--ad-text)' }}>
            {title}
          </h3>
          <p className="label-mono text-xs mt-0.5" style={{ color: 'var(--ad-text-3)' }}>
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-4 label-mono text-xs" style={{ color: 'var(--ad-text-3)' }}>
          <span>Visitors</span>
          <span>Views</span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-6 text-center label-mono text-xs" style={{ color: 'var(--ad-text-3)' }}>
          {emptyMessage}
        </div>
      ) : (
        <div className="p-3 space-y-1.5 max-h-72 overflow-y-auto">
          {rows.slice(0, 10).map((row) => {
            const widthPct = Math.max(4, Math.round((row.pageviews / maxViews) * 100));
            return (
              <div
                key={row.key}
                className="relative px-3 py-2 overflow-hidden flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--ad-surface-2)',
                  borderRadius: '2px',
                }}
              >
                <div
                  className="absolute inset-y-0 left-0 pointer-events-none"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: barColorVar,
                  }}
                />
                <span
                  className="relative z-10 font-sans text-xs font-medium truncate"
                  style={{ color: 'var(--ad-text)' }}
                  title={row.label}
                >
                  {row.label}
                </span>
                <div className="relative z-10 flex items-center gap-4 shrink-0 label-mono text-xs">
                  <span style={{ color: 'var(--ad-text-2)' }}>{numFmt.format(row.visitors)}</span>
                  <span className="font-bold min-w-[40px] text-right" style={{ color: 'var(--ad-text)' }}>
                    {numFmt.format(row.pageviews)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const VisitorAnalyticsDashboard: React.FC = () => {
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [sinceDate, setSinceDate] = useState<string>(() => toInputDate(29));
  const [untilDate, setUntilDate] = useState<string>(() => toInputDate(0));
  const [granularity, setGranularity] = useState<AnalyticsGranularity>('day');
  const [environment, setEnvironment] = useState<AnalyticsEnvironment>('production');
  const [clientTab, setClientTab] = useState<ClientTab>('browser');
  const [tableDesc, setTableDesc] = useState(true);
  const [ignoreSelf, setIgnoreSelf] = useState<boolean>(() => isOwnerDeviceIgnored());

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<AnalyticsApiResponse | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const numFmt = useMemo(() => new Intl.NumberFormat('id-ID'), []);

  const applyPreset = (nextPreset: DatePreset) => {
    setPreset(nextPreset);
    const today = toInputDate(0);
    if (nextPreset === '24h') {
      setSinceDate(toInputDate(1));
      setUntilDate(today);
      setGranularity('day');
    } else if (nextPreset === '7d') {
      setSinceDate(toInputDate(6));
      setUntilDate(today);
      setGranularity('day');
    } else if (nextPreset === '30d') {
      setSinceDate(toInputDate(29));
      setUntilDate(today);
    } else if (nextPreset === '90d') {
      setSinceDate(toInputDate(89));
      setUntilDate(today);
      setGranularity('week');
    }
  };

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setNetworkError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setNetworkError('Sesi admin tidak aktif. Silakan masuk ulang.');
        setLoading(false);
        return;
      }

      const params = new URLSearchParams({
        since: sinceDate,
        until: untilDate,
        granularity,
        environment,
      });

      const res = await fetch(`/api/analytics?${params.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setNetworkError(
          'Endpoint /api/analytics tidak mengembalikan JSON. Jika sedang menjalankan mode dev Vite lokal, jalankan lewat "vercel dev" atau cek langsung di deployment Vercel.'
        );
        setLoading(false);
        return;
      }

      const data = (await res.json()) as AnalyticsApiResponse;
      setPayload(data);
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : 'Gagal menghubungi endpoint analitik server.'
      );
    } finally {
      setLoading(false);
    }
  }, [sinceDate, untilDate, granularity, environment]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const summary = payload?.summary ?? {
    totalVisitors: 0,
    uniqueVisitors: 0,
    totalPageviews: 0,
    avgPagesPerVisitor: 0,
  };

  const timeseries = payload?.timeseries ?? [];
  const topPages = payload?.topPages ?? [];
  const referrers = payload?.referrers ?? [];
  const countries = payload?.countries ?? [];
  const browsers = payload?.browsers ?? [];
  const operatingSystems = payload?.operatingSystems ?? [];
  const devices = payload?.devices ?? [];

  const sortedTableRows = useMemo(() => {
    const copy = [...timeseries];
    copy.sort((a, b) => (tableDesc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    return copy;
  }, [timeseries, tableDesc]);

  const deviceIcon = (label: string) => {
    const lower = label.toLowerCase();
    if (lower.includes('mobile')) return <Smartphone className="w-4 h-4" />;
    if (lower.includes('tablet')) return <Tablet className="w-4 h-4" />;
    return <Monitor className="w-4 h-4" />;
  };

  return (
    <div
      className="admin-analytics-dark p-4 sm:p-6 border space-y-6"
      style={{
        backgroundColor: 'var(--ad-bg)',
        borderColor: 'var(--ad-border)',
        color: 'var(--ad-text)',
        borderRadius: '4px',
      }}
    >
      {/* Top Cockpit Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--ad-border)' }}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-2xl font-bold tracking-tight" style={{ color: 'var(--ad-text)' }}>
              Statistik Pengunjung Web
            </h2>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 label-mono text-xs border"
              style={{
                backgroundColor: payload?.ok ? 'var(--ad-success-soft)' : 'var(--ad-warning-soft)',
                borderColor: payload?.ok ? 'var(--ad-success)' : 'var(--ad-warning)',
                color: payload?.ok ? 'var(--ad-success)' : 'var(--ad-warning)',
                borderRadius: '4px',
              }}
            >
              <span
                className="w-2 h-2 inline-block"
                style={{
                  backgroundColor: payload?.ok ? 'var(--ad-success)' : 'var(--ad-warning)',
                  borderRadius: '2px',
                }}
              />
              <span>{payload?.ok ? 'Vercel Analytics Live' : 'Setup Diperlukan'}</span>
            </span>
          </div>
          <p className="font-sans text-xs" style={{ color: 'var(--ad-text-2)' }}>
            Data resmi @vercel/analytics (tanpa cookie/identitas pribadi) diakses aman via backend serverless.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle Abaikan Perangkat Owner */}
          <button
            type="button"
            onClick={() => {
              const next = !ignoreSelf;
              setIgnoreSelf(next);
              setOwnerDeviceIgnored(next);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border label-mono text-xs cursor-pointer transition-colors duration-150"
            style={{
              backgroundColor: ignoreSelf ? 'var(--ad-success-soft)' : 'var(--ad-warning-soft)',
              borderColor: ignoreSelf ? 'var(--ad-success)' : 'var(--ad-warning)',
              color: ignoreSelf ? 'var(--ad-success)' : 'var(--ad-warning)',
              borderRadius: '4px',
            }}
            title="Kecualikan browser/laptop ini agar kunjunganmu sendiri tidak dihitung sebagai pengunjung"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{ignoreSelf ? 'Perangkat Owner: Diabaikan' : 'Perangkat Owner: Dilacak'}</span>
          </button>

          {/* Environment Filter */}
          <div
            className="inline-flex border"
            style={{ borderColor: 'var(--ad-border)', borderRadius: '4px' }}
          >
            {([
              { id: 'production' as AnalyticsEnvironment, label: 'Production' },
              { id: 'all' as AnalyticsEnvironment, label: 'Semua Env' },
            ]).map((envOpt) => (
              <button
                key={envOpt.id}
                type="button"
                onClick={() => setEnvironment(envOpt.id)}
                className="px-3 py-1.5 label-mono text-xs cursor-pointer transition-colors duration-150"
                style={{
                  backgroundColor:
                    environment === envOpt.id ? 'var(--ad-surface-2)' : 'transparent',
                  color: environment === envOpt.id ? 'var(--ad-text)' : 'var(--ad-text-2)',
                }}
              >
                {envOpt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border label-mono text-xs cursor-pointer transition-colors duration-150"
            style={{
              backgroundColor: 'var(--ad-surface-2)',
              borderColor: 'var(--ad-border-strong)',
              color: 'var(--ad-text)',
              borderRadius: '4px',
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{loading ? 'Memuat…' : 'Muat Ulang'}</span>
          </button>

          <a
            href="https://vercel.com/dashboard"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border label-mono text-xs transition-colors duration-150"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--ad-border)',
              color: 'var(--ad-text-2)',
              borderRadius: '4px',
            }}
          >
            <span>Vercel</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Filter Tanggal & Granularitas Grafik */}
      <div
        className="p-3.5 border flex flex-col xl:flex-row xl:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--ad-surface)',
          borderColor: 'var(--ad-border)',
          borderRadius: '4px',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 label-mono text-xs mr-1" style={{ color: 'var(--ad-text-2)' }}>
            <Calendar className="w-3.5 h-3.5" />
            <span>Periode:</span>
          </span>

          {([
            { id: '24h' as DatePreset, label: '24 Jam' },
            { id: '7d' as DatePreset, label: '7 Hari' },
            { id: '30d' as DatePreset, label: '30 Hari' },
            { id: '90d' as DatePreset, label: '90 Hari' },
          ]).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="px-2.5 py-1 border label-mono text-xs cursor-pointer transition-colors duration-150"
              style={{
                backgroundColor: preset === p.id ? 'var(--ad-accent)' : 'var(--ad-surface-2)',
                borderColor: preset === p.id ? 'var(--ad-accent)' : 'var(--ad-border)',
                color: 'var(--ad-text)',
                borderRadius: '4px',
              }}
            >
              {p.label}
            </button>
          ))}

          {/* Custom Date Inputs */}
          <div className="flex flex-wrap items-center gap-1.5 ml-0 sm:ml-2">
            <input
              type="date"
              value={sinceDate}
              max={untilDate}
              onChange={(e) => {
                setPreset('custom');
                setSinceDate(e.target.value);
              }}
              aria-label="Tanggal mulai"
              className="px-2.5 py-1 border label-mono text-xs"
              style={{
                backgroundColor: 'var(--ad-surface-2)',
                borderColor: 'var(--ad-border)',
                color: 'var(--ad-text)',
                borderRadius: '4px',
                colorScheme: 'dark',
              }}
            />
            <span className="label-mono text-xs" style={{ color: 'var(--ad-text-3)' }}>
              —
            </span>
            <input
              type="date"
              value={untilDate}
              min={sinceDate}
              max={toInputDate(0)}
              onChange={(e) => {
                setPreset('custom');
                setUntilDate(e.target.value);
              }}
              aria-label="Tanggal selesai"
              className="px-2.5 py-1 border label-mono text-xs"
              style={{
                backgroundColor: 'var(--ad-surface-2)',
                borderColor: 'var(--ad-border)',
                color: 'var(--ad-text)',
                borderRadius: '4px',
                colorScheme: 'dark',
              }}
            />
          </div>
        </div>

        {/* Granularity Harian / Mingguan / Bulanan */}
        <div className="flex items-center gap-2 self-start xl:self-auto">
          <span className="label-mono text-xs" style={{ color: 'var(--ad-text-2)' }}>
            Grafik:
          </span>
          <div
            className="inline-flex border"
            style={{ borderColor: 'var(--ad-border)', borderRadius: '4px' }}
          >
            {([
              { id: 'day' as AnalyticsGranularity, label: 'Harian' },
              { id: 'week' as AnalyticsGranularity, label: 'Mingguan' },
              { id: 'month' as AnalyticsGranularity, label: 'Bulanan' },
            ]).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className="px-3 py-1 label-mono text-xs cursor-pointer transition-colors duration-150"
                style={{
                  backgroundColor:
                    granularity === g.id ? 'var(--ad-accent)' : 'var(--ad-surface-2)',
                  color: 'var(--ad-text)',
                }}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Diagnostic / Setup Banner bila Token Server Belum Diisi atau Error */}
      {(networkError || (payload && !payload.ok)) && (
        <div
          className="p-4 sm:p-5 border space-y-3"
          style={{
            backgroundColor: 'var(--ad-surface)',
            borderColor: 'var(--ad-warning)',
            borderRadius: '4px',
          }}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--ad-warning)' }} />
            <div className="space-y-1.5">
              <h3 className="font-sans text-sm font-semibold" style={{ color: 'var(--ad-text)' }}>
                {networkError || payload?.error || 'Koneksi Vercel Analytics API belum aktif'}
              </h3>
              {payload?.hint && (
                <p className="font-sans text-xs" style={{ color: 'var(--ad-text-2)' }}>
                  {payload.hint}
                </p>
              )}
              {payload?.missingVars && payload.missingVars.length > 0 && (
                <div className="pt-1 space-y-1">
                  <p className="label-mono text-xs" style={{ color: 'var(--ad-text-2)' }}>
                    Env variable server yang perlu diisi di Vercel Dashboard:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {payload.missingVars.map((v) => (
                      <code
                        key={v}
                        className="px-2 py-0.5 border label-mono text-xs"
                        style={{
                          backgroundColor: 'var(--ad-surface-2)',
                          borderColor: 'var(--ad-border-strong)',
                          color: 'var(--ad-text)',
                          borderRadius: '2px',
                        }}
                      >
                        {v}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4 Card Statistik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'TOTAL VISITORS',
            value: numFmt.format(summary.totalVisitors),
            sub: `Akumulasi per ${granularity === 'day' ? 'hari' : granularity === 'week' ? 'minggu' : 'bulan'}`,
            icon: Users,
          },
          {
            label: 'UNIQUE VISITORS',
            value: numFmt.format(summary.uniqueVisitors),
            sub: 'Pengunjung unik dalam periode',
            icon: Activity,
          },
          {
            label: 'TOTAL PAGE VIEWS',
            value: numFmt.format(summary.totalPageviews),
            sub: 'Seluruh halaman website',
            icon: Eye,
          },
          {
            label: 'VIEWS / VISITOR',
            value: summary.avgPagesPerVisitor.toFixed(2),
            sub: 'Rata-rata halaman dilihat',
            icon: BarChart3,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-4 border flex flex-col justify-between gap-2"
              style={{
                backgroundColor: 'var(--ad-surface)',
                borderColor: 'var(--ad-border)',
                borderRadius: '4px',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="label-mono text-xs" style={{ color: 'var(--ad-text-2)' }}>
                  {card.label}
                </span>
                <Icon className="w-4 h-4" style={{ color: 'var(--ad-accent)' }} />
              </div>
              <div className="font-serif text-3xl font-bold leading-none py-1" style={{ color: 'var(--ad-text)' }}>
                {card.value}
              </div>
              <span className="font-sans text-xs" style={{ color: 'var(--ad-text-3)' }}>
                {card.sub}
              </span>
            </div>
          );
        })}
      </div>

      {/* Grafik Interaktif Harian / Mingguan / Bulanan */}
      <TrafficChart data={timeseries} granularity={granularity} />

      {/* Breakdown 2x2: Top Pages, Referrers, Countries, Browser/OS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BreakdownPanel
          title="Halaman Paling Sering Dikunjungi"
          subtitle="Top visited pages"
          rows={topPages}
          emptyMessage="Belum ada data halaman yang tercatat."
        />

        <BreakdownPanel
          title="Sumber Traffic / Referrer"
          subtitle="Domain asal pengunjung"
          rows={referrers}
          emptyMessage="Belum ada data referrer."
          barColorVar="var(--ad-accent-soft)"
        />

        <BreakdownPanel
          title="Negara Asal Pengunjung"
          subtitle="Lokasi geografis (level negara)"
          rows={countries}
          emptyMessage="Belum ada data negara pengunjung."
        />

        {/* Browser & Sistem Operasi (Tab Switcher Rapi) */}
        <div
          className="border flex flex-col"
          style={{
            backgroundColor: 'var(--ad-surface)',
            borderColor: 'var(--ad-border)',
            borderRadius: '4px',
          }}
        >
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--ad-border)' }}
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4" style={{ color: 'var(--ad-accent)' }} />
              <h3 className="font-sans text-sm font-semibold" style={{ color: 'var(--ad-text)' }}>
                Browser &amp; Sistem Operasi
              </h3>
            </div>
            <div
              className="inline-flex border"
              style={{ borderColor: 'var(--ad-border)', borderRadius: '4px' }}
            >
              {([
                { id: 'browser' as ClientTab, label: 'Browser' },
                { id: 'os' as ClientTab, label: 'OS' },
              ]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setClientTab(t.id)}
                  className="px-2.5 py-1 label-mono text-xs cursor-pointer transition-colors duration-150"
                  style={{
                    backgroundColor:
                      clientTab === t.id ? 'var(--ad-surface-2)' : 'transparent',
                    color: clientTab === t.id ? 'var(--ad-text)' : 'var(--ad-text-2)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const activeRows = clientTab === 'browser' ? browsers : operatingSystems;
            const maxVal = activeRows.reduce((m, r) => (r.pageviews > m ? r.pageviews : m), 1);
            if (activeRows.length === 0) {
              return (
                <div className="p-6 text-center label-mono text-xs" style={{ color: 'var(--ad-text-3)' }}>
                  Belum ada data {clientTab === 'browser' ? 'browser' : 'sistem operasi'}.
                </div>
              );
            }
            return (
              <div className="p-3 space-y-1.5 max-h-72 overflow-y-auto">
                {activeRows.slice(0, 10).map((row) => {
                  const widthPct = Math.max(4, Math.round((row.pageviews / maxVal) * 100));
                  return (
                    <div
                      key={row.key}
                      className="relative px-3 py-2 overflow-hidden flex items-center justify-between gap-3"
                      style={{ backgroundColor: 'var(--ad-surface-2)', borderRadius: '2px' }}
                    >
                      <div
                        className="absolute inset-y-0 left-0 pointer-events-none"
                        style={{ width: `${widthPct}%`, backgroundColor: 'var(--ad-chart-views-soft)' }}
                      />
                      <span className="relative z-10 font-sans text-xs font-medium truncate" style={{ color: 'var(--ad-text)' }}>
                        {row.label}
                      </span>
                      <div className="relative z-10 flex items-center gap-4 shrink-0 label-mono text-xs">
                        <span style={{ color: 'var(--ad-text-2)' }}>{numFmt.format(row.visitors)}</span>
                        <span className="font-bold min-w-[40px] text-right" style={{ color: 'var(--ad-text)' }}>
                          {numFmt.format(row.pageviews)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Jenis Perangkat & Tabel Statistik Pengunjung */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Jenis Perangkat (4/12) */}
        <div
          className="lg:col-span-4 border p-4 space-y-4"
          style={{
            backgroundColor: 'var(--ad-surface)',
            borderColor: 'var(--ad-border)',
            borderRadius: '4px',
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-sans text-sm font-semibold" style={{ color: 'var(--ad-text)' }}>
                Jenis Perangkat
              </h3>
              <p className="label-mono text-xs mt-0.5" style={{ color: 'var(--ad-text-3)' }}>
                Desktop, Mobile &amp; Tablet
              </p>
            </div>
            <Laptop className="w-4 h-4" style={{ color: 'var(--ad-accent)' }} />
          </div>

          {devices.length === 0 ? (
            <div className="py-8 text-center label-mono text-xs" style={{ color: 'var(--ad-text-3)' }}>
              Belum ada data perangkat.
            </div>
          ) : (
            <div className="space-y-3">
              {devices.map((dev) => (
                <div key={dev.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-sans font-medium" style={{ color: 'var(--ad-text)' }}>
                      {deviceIcon(dev.label)}
                      <span>{dev.label}</span>
                    </span>
                    <span className="label-mono text-xs" style={{ color: 'var(--ad-text-2)' }}>
                      {numFmt.format(dev.visitors)} visitors · <strong style={{ color: 'var(--ad-text)' }}>{dev.sharePercent}%</strong>
                    </span>
                  </div>
                  <div
                    className="w-full h-2 overflow-hidden"
                    style={{ backgroundColor: 'var(--ad-surface-2)', borderRadius: '2px' }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(3, dev.sharePercent)}%`,
                        backgroundColor: 'var(--ad-chart-visitors)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabel Statistik Pengunjung Per Periode (8/12) */}
        <div
          className="lg:col-span-8 border flex flex-col"
          style={{
            backgroundColor: 'var(--ad-surface)',
            borderColor: 'var(--ad-border)',
            borderRadius: '4px',
          }}
        >
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--ad-border)' }}
          >
            <div>
              <h3 className="font-sans text-sm font-semibold" style={{ color: 'var(--ad-text)' }}>
                Tabel Statistik Pengunjung ({granularity === 'day' ? 'Harian' : granularity === 'week' ? 'Mingguan' : 'Bulanan'})
              </h3>
              <p className="label-mono text-xs mt-0.5" style={{ color: 'var(--ad-text-3)' }}>
                {sortedTableRows.length} baris periode ditampilkan
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTableDesc((d) => !d)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border label-mono text-xs cursor-pointer"
              style={{
                backgroundColor: 'var(--ad-surface-2)',
                borderColor: 'var(--ad-border)',
                color: 'var(--ad-text)',
                borderRadius: '4px',
              }}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{tableDesc ? 'Terbaru' : 'Terlama'}</span>
            </button>
          </div>

          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className="border-b label-mono text-xs"
                  style={{
                    backgroundColor: 'var(--ad-surface-2)',
                    borderColor: 'var(--ad-border)',
                    color: 'var(--ad-text-2)',
                  }}
                >
                  <th className="py-2.5 px-4 font-semibold">Periode</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Visitors</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Page Views</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Views / Visitor</th>
                </tr>
              </thead>
              <tbody>
                {sortedTableRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 px-4 text-center label-mono text-xs"
                      style={{ color: 'var(--ad-text-3)' }}
                    >
                      Belum ada rekaman kunjungan pada rentang tanggal yang dipilih.
                    </td>
                  </tr>
                ) : (
                  sortedTableRows.map((row) => {
                    const ratio =
                      row.visitors > 0 ? (row.pageviews / row.visitors).toFixed(2) : '0.00';
                    const parsed = Date.parse(row.date);
                    const formattedDate = Number.isNaN(parsed)
                      ? row.date
                      : new Date(parsed).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        });
                    return (
                      <tr
                        key={row.date}
                        className="border-b transition-colors duration-150"
                        style={{ borderColor: 'var(--ad-border)' }}
                      >
                        <td className="py-2.5 px-4 font-sans text-xs font-medium" style={{ color: 'var(--ad-text)' }}>
                          {formattedDate}
                        </td>
                        <td className="py-2.5 px-4 label-mono text-xs text-right" style={{ color: 'var(--ad-chart-visitors)' }}>
                          {numFmt.format(row.visitors)}
                        </td>
                        <td className="py-2.5 px-4 label-mono text-xs text-right font-semibold" style={{ color: 'var(--ad-text)' }}>
                          {numFmt.format(row.pageviews)}
                        </td>
                        <td className="py-2.5 px-4 label-mono text-xs text-right" style={{ color: 'var(--ad-text-2)' }}>
                          {ratio}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
