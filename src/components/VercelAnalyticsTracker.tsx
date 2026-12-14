import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import type { ActiveTab } from '../types';

export const ANALYTICS_IGNORE_KEY = 'andra_analytics_ignore_self';
export const ANALYTICS_IGNORE_EVENT = 'andra-analytics-ignore-change';

/**
 * Mengecek secara sinkron apakah browser/perangkat ini ditandai sebagai milik Owner/Admin
 * sehingga kunjungan tidak dihitung sebagai pengunjung publik di Vercel Web Analytics.
 */
export function isOwnerDeviceIgnored(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const pref = window.localStorage.getItem(ANALYTICS_IGNORE_KEY);
    if (pref === '0') return false;
    if (pref === '1') return true;

    // Jika sesi Supabase Auth masih tersimpan di browser ini, otomatis kecualikan owner
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token') && window.localStorage.getItem(k)) {
        return true;
      }
    }
  } catch {
    // Abaikan jika storage diblokir
  }
  return false;
}

export function setOwnerDeviceIgnored(ignored: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_IGNORE_KEY, ignored ? '1' : '0');
    window.dispatchEvent(new Event(ANALYTICS_IGNORE_EVENT));
  } catch {
    // Abaikan jika storage diblokir
  }
}

interface VercelAnalyticsTrackerProps {
  activeTab: ActiveTab;
  activeWorkSlug: string | null;
  isAdminLoggedIn: boolean;
}

/**
 * Mengintegrasikan @vercel/analytics/react dengan navigasi state/hash SPA
 * agar setiap halaman publik (Beranda, Pengalaman, Karya, Detail Karya, Sertifikat, Kontak)
 * tercatat otomatis sebagai rute bersih di Vercel Web Analytics, sementara rute admin
 * serta perangkat milik owner dikecualikan secara otomatis.
 */
export const VercelAnalyticsTracker: React.FC<VercelAnalyticsTrackerProps> = ({
  activeTab,
  activeWorkSlug,
  isAdminLoggedIn,
}) => {
  const [ignored, setIgnored] = useState<boolean>(() => isOwnerDeviceIgnored());

  useEffect(() => {
    // Saat admin berhasil login, tandai perangkat ini secara permanen sebagai owner
    // (kecuali admin sengaja mematikannya ke '0' untuk uji coba tracking).
    if (isAdminLoggedIn) {
      try {
        if (window.localStorage.getItem(ANALYTICS_IGNORE_KEY) !== '0') {
          window.localStorage.setItem(ANALYTICS_IGNORE_KEY, '1');
        }
      } catch {
        // noop
      }
      setIgnored(isOwnerDeviceIgnored());
    }
  }, [isAdminLoggedIn]);

  useEffect(() => {
    const syncIgnoreState = () => setIgnored(isOwnerDeviceIgnored());
    window.addEventListener(ANALYTICS_IGNORE_EVENT, syncIgnoreState);
    window.addEventListener('storage', syncIgnoreState);
    return () => {
      window.removeEventListener(ANALYTICS_IGNORE_EVENT, syncIgnoreState);
      window.removeEventListener('storage', syncIgnoreState);
    };
  }, []);

  const { route, path } = useMemo(() => {
    switch (activeTab) {
      case 'beranda':
        return { route: '/', path: '/' };
      case 'pengalaman':
        return { route: '/pengalaman', path: '/pengalaman' };
      case 'portofolio':
        return { route: '/portofolio', path: '/portofolio' };
      case 'portofolio-detail':
        return {
          route: '/portofolio/[slug]',
          path: activeWorkSlug ? `/portofolio/${activeWorkSlug}` : '/portofolio',
        };
      case 'sertifikat':
        return { route: '/sertifikat', path: '/sertifikat' };
      case 'kontak':
        return { route: '/kontak', path: '/kontak' };
      case 'marketing':
        return { route: '/marketing', path: '/marketing' };
      case 'admin-login':
      case 'admin-dashboard':
        return { route: null, path: null };
      default:
        return { route: '/', path: '/' };
    }
  }, [activeTab, activeWorkSlug]);

  const handleBeforeSend = useCallback((event: BeforeSendEvent) => {
    if (isOwnerDeviceIgnored()) {
      return null;
    }
    const lowerUrl = event.url.toLowerCase();
    if (lowerUrl.includes('gwadmin')) {
      return null;
    }
    return event;
  }, []);

  const isAdminRoute = activeTab === 'admin-login' || activeTab === 'admin-dashboard';

  if (ignored || isAdminRoute || (isAdminLoggedIn && window.localStorage.getItem(ANALYTICS_IGNORE_KEY) !== '0')) {
    return null;
  }

  return <Analytics route={route} path={path} beforeSend={handleBeforeSend} />;
};
