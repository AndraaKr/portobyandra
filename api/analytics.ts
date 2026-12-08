import type {
  AnalyticsApiResponse,
  AnalyticsBreakdownRow,
  AnalyticsEnvironment,
  AnalyticsGranularity,
  AnalyticsSeriesPoint,
} from '../src/types/analytics';

const VERCEL_ANALYTICS_BASE = 'https://api.vercel.com/v1/query/web-analytics';
const VALID_GRANULARITIES = new Set<AnalyticsGranularity>(['day', 'week', 'month']);

function jsonResponse(body: AnalyticsApiResponse | Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

async function verifyAdminSession(request: Request): Promise<{ ok: true; email?: string } | { ok: false; status: number; error: string }> {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return { ok: false, status: 401, error: 'Sesi admin diperlukan untuk mengakses analitik.' };
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('[api/analytics] Missing SUPABASE_URL or SUPABASE_ANON_KEY on server');
    return { ok: false, status: 500, error: 'Konfigurasi autentikasi server belum lengkap.' };
  }

  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!userRes.ok) {
      return { ok: false, status: 401, error: 'Token sesi admin tidak valid atau sudah kedaluwarsa.' };
    }

    const user = (await userRes.json()) as { id?: string; email?: string };
    if (!user?.id) {
      return { ok: false, status: 401, error: 'Akun admin tidak ditemukan.' };
    }

    const allowedAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (allowedAdminEmail && user.email?.toLowerCase() !== allowedAdminEmail) {
      return { ok: false, status: 403, error: 'Akun ini tidak memiliki izin akses analitik.' };
    }

    return { ok: true, email: user.email };
  } catch (err) {
    console.error('[api/analytics] Auth verification error:', err);
    return { ok: false, status: 500, error: 'Gagal memverifikasi sesi admin.' };
  }
}

function normalizeDateBound(input: string | null, isEnd: boolean, fallbackDaysAgo: number): string {
  if (input && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return `${input.trim()}${isEnd ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`;
  }
  if (input && !Number.isNaN(Date.parse(input))) {
    return new Date(input).toISOString();
  }
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - fallbackDaysAgo);
  if (isEnd) {
    d.setUTCHours(23, 59, 59, 999);
  } else {
    d.setUTCHours(0, 0, 0, 0);
  }
  return d.toISOString();
}

interface VercelQueryConfig {
  token: string;
  projectId: string;
  teamId?: string;
  since: string;
  until: string;
  environment: AnalyticsEnvironment;
}

async function queryVercelEndpoint<T>(
  endpoint: 'visits/count' | 'visits/aggregate',
  cfg: VercelQueryConfig,
  extraParams?: Record<string, string | number>
): Promise<T> {
  const url = new URL(`${VERCEL_ANALYTICS_BASE}/${endpoint}`);
  url.searchParams.set('projectId', cfg.projectId);
  if (cfg.teamId) {
    url.searchParams.set('teamId', cfg.teamId);
  }
  url.searchParams.set('since', cfg.since);
  url.searchParams.set('until', cfg.until);

  if (cfg.environment === 'production') {
    url.searchParams.set('filter', "environment eq 'production'");
  }

  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      url.searchParams.set(k, String(v));
    }
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const rawBody = await res.text().catch(() => '');
    const err = new Error(`Vercel Analytics API ${res.status}: ${rawBody || res.statusText}`);
    (err as Error & { status?: number; body?: string }).status = res.status;
    (err as Error & { status?: number; body?: string }).body = rawBody;
    throw err;
  }

  return (await res.json()) as T;
}

function normalizeBreakdownRows(
  rows: Array<Record<string, unknown>> | undefined,
  dimKey: string,
  emptyLabel: string,
  transformLabel?: (raw: string) => string
): AnalyticsBreakdownRow[] {
  const list = Array.isArray(rows) ? rows : [];
  const totalViews = list.reduce((acc, row) => acc + Number(row.pageviews ?? 0), 0);

  return list
    .map((row) => {
      const rawVal = row[dimKey];
      const key = rawVal == null || String(rawVal).trim() === '' ? '' : String(rawVal);
      const visitors = Number(row.visitors ?? 0);
      const pageviews = Number(row.pageviews ?? 0);
      const label = !key ? emptyLabel : transformLabel ? transformLabel(key) : key;
      const base = totalViews > 0 ? totalViews : 1;
      return {
        key: key || emptyLabel.toLowerCase().replace(/\s+/g, '-'),
        label,
        visitors,
        pageviews,
        sharePercent: totalViews > 0 ? Math.round((pageviews / base) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.pageviews - a.pageviews || b.visitors - a.visitors);
}

function formatCountryLabel(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!upper || upper === 'OTHERS') return 'Lainnya';
  try {
    const dn = new Intl.DisplayNames(['id'], { type: 'region' });
    const name = dn.of(upper);
    return name ? `${name} (${upper})` : upper;
  } catch {
    return upper;
  }
}

function formatDeviceLabel(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === 'desktop') return 'Desktop';
  if (lower === 'mobile') return 'Mobile';
  if (lower === 'tablet') return 'Tablet';
  if (lower === 'others') return 'Lainnya';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export async function GET(request: Request): Promise<Response> {
  const auth = await verifyAdminSession(request);
  if (!auth.ok) {
    return jsonResponse({ ok: false, configured: false, error: auth.error }, auth.status);
  }

  const token = (process.env.VERCEL_ANALYTICS_TOKEN || process.env.VERCEL_TOKEN || '').trim();
  const projectId = (process.env.VERCEL_PROJECT_ID || process.env.VERCEL_PROJECT_NAME || '').trim();
  const teamId = (process.env.VERCEL_TEAM_ID || '').trim() || undefined;

  const missingVars: string[] = [];
  if (!token) missingVars.push('VERCEL_ANALYTICS_TOKEN');
  if (!projectId) missingVars.push('VERCEL_PROJECT_ID');

  const url = new URL(request.url);
  const rawGranularity = (url.searchParams.get('granularity') || 'day') as AnalyticsGranularity;
  const granularity: AnalyticsGranularity = VALID_GRANULARITIES.has(rawGranularity)
    ? rawGranularity
    : 'day';
  const environment: AnalyticsEnvironment =
    url.searchParams.get('environment') === 'all' ? 'all' : 'production';
  const since = normalizeDateBound(url.searchParams.get('since'), false, 29);
  const until = normalizeDateBound(url.searchParams.get('until'), true, 0);

  if (missingVars.length > 0) {
    return jsonResponse({
      ok: false,
      configured: false,
      missingVars,
      query: { since, until, granularity, environment },
      error: 'Kredensial Vercel Analytics API di server belum dikonfigurasi.',
      hint: 'Tambahkan VERCEL_ANALYTICS_TOKEN dan VERCEL_PROJECT_ID di Vercel Project Settings > Environment Variables.',
    });
  }

  const cfg: VercelQueryConfig = { token, projectId, teamId, since, until, environment };

  try {
    const [
      countRes,
      seriesRes,
      pagesRes,
      referrersRes,
      countriesRes,
      browsersRes,
      osRes,
      devicesRes,
    ] = await Promise.all([
      queryVercelEndpoint<{ data?: { pageviews?: number; visitors?: number } }>('visits/count', cfg),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: granularity,
        limit: 100,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'requestPath',
        limit: 20,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'referrerHostname',
        limit: 20,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'country',
        limit: 25,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'browserName',
        limit: 15,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'osName',
        limit: 15,
      }),
      queryVercelEndpoint<{ data?: Array<Record<string, unknown>> }>('visits/aggregate', cfg, {
        by: 'deviceType',
        limit: 10,
      }),
    ]);

    const timeseries: AnalyticsSeriesPoint[] = (seriesRes.data || [])
      .map((row) => ({
        date: String(row[granularity] ?? row.timestamp ?? row.date ?? ''),
        visitors: Number(row.visitors ?? 0),
        pageviews: Number(row.pageviews ?? 0),
      }))
      .filter((p) => p.date !== '')
      .sort((a, b) => a.date.localeCompare(b.date));

    const uniqueVisitors = Number(countRes.data?.visitors ?? 0);
    const totalPageviews = Number(countRes.data?.pageviews ?? 0);
    const summedBucketVisitors = timeseries.reduce((acc, p) => acc + p.visitors, 0);
    const totalVisitors = summedBucketVisitors > 0 ? summedBucketVisitors : uniqueVisitors;
    const avgPagesPerVisitor =
      uniqueVisitors > 0 ? Math.round((totalPageviews / uniqueVisitors) * 100) / 100 : 0;

    return jsonResponse({
      ok: true,
      configured: true,
      query: { since, until, granularity, environment },
      summary: {
        totalVisitors,
        uniqueVisitors,
        totalPageviews,
        avgPagesPerVisitor,
      },
      timeseries,
      topPages: normalizeBreakdownRows(pagesRes.data, 'requestPath', '/'),
      referrers: normalizeBreakdownRows(referrersRes.data, 'referrerHostname', 'Direct / Langsung'),
      countries: normalizeBreakdownRows(countriesRes.data, 'country', 'Tidak Diketahui', formatCountryLabel),
      browsers: normalizeBreakdownRows(browsersRes.data, 'browserName', 'Lainnya'),
      operatingSystems: normalizeBreakdownRows(osRes.data, 'osName', 'Lainnya'),
      devices: normalizeBreakdownRows(devicesRes.data, 'deviceType', 'Lainnya', formatDeviceLabel),
    });
  } catch (err) {
    const status = (err as Error & { status?: number }).status || 502;
    console.error('[api/analytics] Failed fetching Vercel Web Analytics:', err);

    let hint = 'Pastikan fitur Web Analytics sudah diaktifkan di dashboard project Vercel dan sudah ter-deploy.';
    if (status === 401 || status === 403) {
      hint = 'Periksa kembali VERCEL_ANALYTICS_TOKEN (dan VERCEL_TEAM_ID jika proyek berada di Vercel Team).';
    } else if (status === 400 || status === 404) {
      hint = 'Periksa VERCEL_PROJECT_ID / rentang tanggal (paket Hobby maksimal 30 hari terakhir).';
    }

    return jsonResponse(
      {
        ok: false,
        configured: true,
        query: { since, until, granularity, environment },
        error: err instanceof Error ? err.message : 'Gagal mengambil data analitik dari Vercel.',
        hint,
      },
      status >= 400 && status < 500 ? status : 502
    );
  }
}
