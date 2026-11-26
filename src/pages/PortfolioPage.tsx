import React, { useState, useEffect } from 'react';
import { usePortfolio } from '../context/PortfolioContext';
import { ContactSheet } from '../components/work/ContactSheet';
import { isAiMotionWork, isPublicWork, normalizeWork, sortWorks } from '../utils/work';

type FilterType = 'semua' | 'video' | 'ai-motion' | 'desain';

const FILTER_META: Record<FilterType, { label: string; hint: string }> = {
  semua: {
    label: 'Semua',
    hint: 'Seluruh karya publik: video editing manual, produksi AI & motion 3D, serta desain grafis.',
  },
  video: {
    label: 'Video Editing',
    hint: 'Editing manual dari footage asli — fokus pada pacing, storytelling, sound design, dan color grading.',
  },
  'ai-motion': {
    label: 'AI & Motion 3D',
    hint: 'Produksi video edukasi & animasi 3D menggunakan AI serta kode (Remotion / Three.js) untuk konten digital marketing.',
  },
  desain: {
    label: 'Desain',
    hint: 'Desain poster, materi promosi, dan komunikasi visual.',
  },
};

export const PortfolioPage: React.FC = () => {
  const { portfolioItems, isLoadingData, openWork } = usePortfolio();
  const [filter, setFilter] = useState<FilterType>('semua');

  useEffect(() => {
    document.title = 'Karya — Portofolio Muhammad Andra Kusuma Ramadhan';
  }, []);

  // Filter hanya item publik (Video Editing & Desain, bukan showreel)
  const publicItems = portfolioItems.filter(isPublicWork).sort(sortWorks);

  const videoManualWorks = publicItems
    .filter((item) => item.category === 'Video Editing' && !isAiMotionWork(item))
    .map(normalizeWork);
  const aiMotionWorks = publicItems
    .filter((item) => item.category === 'Video Editing' && isAiMotionWork(item))
    .map(normalizeWork);
  const desainWorks = publicItems
    .filter((item) => item.category === 'Desain')
    .map(normalizeWork);

  const countByFilter: Record<FilterType, number> = {
    semua: publicItems.length,
    video: videoManualWorks.length,
    'ai-motion': aiMotionWorks.length,
    desain: desainWorks.length,
  };

  const allGroups = [
    { key: 'video' as const, title: 'Video Editing', works: videoManualWorks },
    { key: 'ai-motion' as const, title: 'AI & Motion 3D', works: aiMotionWorks },
    { key: 'desain' as const, title: 'Desain', works: desainWorks },
  ].filter((g) => g.works.length > 0);

  const normalizedWorks =
    filter === 'video'
      ? videoManualWorks
      : filter === 'ai-motion'
      ? aiMotionWorks
      : filter === 'desain'
      ? desainWorks
      : [...videoManualWorks, ...aiMotionWorks, ...desainWorks];

  const activeCountStr = String(normalizedWorks.length).padStart(2, '0');
  const filterOrder: FilterType[] = ['semua', 'video', 'ai-motion', 'desain'];

  return (
    <div className="page py-8 md:py-16">
      {/* Header Halaman: Judul, Deskripsi Singkat, & Filter Tanpa Scroll Samping */}
      <div className="pb-6 mb-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-baseline gap-3">
            <h1
              className="text-ink font-serif tracking-tight select-none"
              style={{
                fontSize: 'var(--step-display-l)',
                lineHeight: 0.92,
                letterSpacing: '-0.03em',
              }}
            >
              Karya
            </h1>
            <span className="font-serif text-xl sm:text-2xl text-vermilion font-bold">
              ({activeCountStr})
            </span>
          </div>
          <p className="font-sans text-xs sm:text-sm text-ink-2 max-w-xl leading-relaxed">
            {FILTER_META[filter].hint}
          </p>
        </div>

        {/* Bar Filter: Grid 2x2 Rapi di HP (Semua langsung terlihat tanpa geser), Baris Garis Bawah Bersih di Desktop */}
        <div
          role="tablist"
          aria-label="Filter kategori karya"
          className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-0 sm:gap-6 border border-rule sm:border-0 sm:border-b sm:border-rule bg-paper sm:bg-transparent"
        >
          {filterOrder.map((key, idx) => {
            const isActive = filter === key;
            const count = countByFilter[key];
            const mobileBorderClass = `${idx % 2 === 0 ? 'border-r border-rule sm:border-r-0' : ''} ${
              idx < 2 ? 'border-b border-rule sm:border-b-0' : ''
            }`;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(key)}
                className={`relative px-3.5 py-2.5 sm:px-0 sm:py-2.5 label-mono text-xs cursor-pointer transition-colors duration-150 min-h-[44px] flex items-center justify-between sm:justify-start gap-2 ${mobileBorderClass} ${
                  isActive
                    ? 'bg-paper-2 sm:bg-transparent text-ink font-bold'
                    : 'bg-paper sm:bg-transparent text-ink-2 hover:text-ink'
                }`}
              >
                <span className="truncate">{FILTER_META[key].label}</span>
                <span className={isActive ? 'text-vermilion font-bold' : 'text-ink-3'}>
                  {count}
                </span>
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-vermilion"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Konten Karya — Terkelompok Rapi pada Tab "Semua" (Tidak Campur Aduk) */}
      {isLoadingData ? (
        <div className="w-full flex items-center justify-center py-24 bg-paper-2 border border-rule">
          <span className="label-mono text-xs text-ink-2">Memuat karya...</span>
        </div>
      ) : publicItems.length === 0 ? (
        <div className="py-20 text-center border border-rule bg-paper-2">
          <p className="label-mono text-xs text-ink-2">Belum ada karya yang diterbitkan.</p>
        </div>
      ) : normalizedWorks.length === 0 ? (
        <div className="py-20 text-center border border-rule bg-paper-2">
          <p className="label-mono text-xs text-ink-2">Belum ada karya pada kategori ini.</p>
        </div>
      ) : filter === 'semua' ? (
        <div className="space-y-12">
          {allGroups.map((group) => (
            <section key={group.key} className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-rule pb-2">
                <h2 className="font-serif text-xl sm:text-2xl text-ink font-semibold">
                  {group.title}
                </h2>
                <span className="label-mono text-xs text-ink-2">
                  {String(group.works.length).padStart(2, '0')} karya
                </span>
              </div>
              <ContactSheet
                works={group.works}
                openWork={openWork}
                isFilmstripOnMobile={false}
              />
            </section>
          ))}
        </div>
      ) : (
        <ContactSheet
          works={normalizedWorks}
          openWork={openWork}
          isFilmstripOnMobile={false}
        />
      )}
    </div>
  );
};
