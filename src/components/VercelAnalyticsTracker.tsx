import React, { useCallback, useMemo } from 'react';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import type { ActiveTab } from '../types';

interface VercelAnalyticsTrackerProps {
  activeTab: ActiveTab;
  activeWorkSlug: string | null;
}

/**
 * Mengintegrasikan @vercel/analytics/react dengan navigasi state/hash SPA
 * agar setiap halaman publik (Beranda, Pengalaman, Karya, Detail Karya, Sertifikat, Kontak)
 * tercatat otomatis sebagai rute bersih di Vercel Web Analytics, sementara rute admin dikecualikan.
 */
export const VercelAnalyticsTracker: React.FC<VercelAnalyticsTrackerProps> = ({
  activeTab,
  activeWorkSlug,
}) => {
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
        // Jangan melacak kunjungan ke panel admin
        return { route: null, path: null };
      default:
        return { route: '/', path: '/' };
    }
  }, [activeTab, activeWorkSlug]);

  const handleBeforeSend = useCallback((event: BeforeSendEvent) => {
    const lowerUrl = event.url.toLowerCase();
    if (lowerUrl.includes('gwadmin')) {
      return null;
    }
    return event;
  }, []);

  return <Analytics route={route} path={path} beforeSend={handleBeforeSend} />;
};
