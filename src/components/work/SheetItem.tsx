import React from 'react';
import { isAiMotionWork, type Work } from '../../utils/work';
import { MediaFrame } from './MediaFrame';
import { Play } from 'lucide-react';
import { useInViewOnce } from '../../lib/useInViewOnce';

interface SheetItemProps {
  work: Work;
  index: number;
  openWork?: (slug: string) => void;
  priority?: boolean;
  layout?: 'sheet' | 'grid';
  aspectRatio?: 'original' | '3:4';
  className?: string;
}

export const SheetItem: React.FC<SheetItemProps> = ({
  work,
  openWork,
  priority = false,
  layout = 'sheet',
  aspectRatio = '3:4',
  className = '',
}) => {
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.05, priority);
  const isFrameInView = priority || inView;
  const isAi = isAiMotionWork(work);

  const ar = aspectRatio === 'original'
    ? `${work.mediaWidth} / ${work.mediaHeight}`
    : '0.75';
  const containerAspect = aspectRatio === 'original'
    ? `${work.mediaWidth} / ${work.mediaHeight}`
    : '3 / 4';

  // Durasi
  const durationText =
    work.mediaType === 'video' && work.durationSeconds
      ? `${String(Math.floor(work.durationSeconds / 60)).padStart(2, '0')}:${String(
          work.durationSeconds % 60
        ).padStart(2, '0')}`
      : null;

  // Label kategori ringkas yang akurat (Video Editing vs AI & Motion 3D vs Desain)
  const categoryLabel =
    work.category === 'Desain'
      ? 'Desain'
      : isAi
      ? 'AI & Motion 3D'
      : 'Video Editing';

  const yearText = work.workYear ? String(work.workYear) : null;
  const metadataLine = [categoryLabel, yearText].filter(Boolean).join(' · ');

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (openWork) {
      openWork(work.slug);
    } else {
      window.location.hash = `portofolio/${work.slug}`;
    }
  };

  const rootClass = layout === 'grid'
    ? `group accent-row relative flex flex-col w-full ${className}`
    : `sheet__item group accent-row relative flex flex-col ${className}`;

  return (
    <div
      ref={ref}
      className={rootClass}
      style={{ '--ar': ar } as React.CSSProperties}
    >
      {/* Container Poster Media 3:4 — Bingkai Garis Rambut Editorial Swiss */}
      <div
        className={`relative w-full overflow-hidden bg-paper-2 border border-rule frame-step ${isFrameInView ? 'in-view' : ''}`}
        style={{ aspectRatio: containerAspect }}
      >
        <MediaFrame work={work} variant="index" priority={priority} aspectRatio={aspectRatio} />

        {/* Chip AI ringkas di Sudut Kanan-Atas (Khusus karya AI / Motion 3D) */}
        {isAi && (
          <div className="absolute top-2 right-2 pointer-events-none z-10">
            <span className="media-chip font-bold">AI</span>
          </div>
        )}

        {/* Chip Durasi Video di Sudut Kiri-Bawah */}
        {work.mediaType === 'video' && durationText && (
          <div className="absolute bottom-2 left-2 pointer-events-none z-10">
            <span className="media-chip">
              <Play className="w-3 h-3 fill-ink stroke-none" />
              <span>{durationText}</span>
            </span>
          </div>
        )}

        {/* M4: Tanda Potong (Crop Marks) Overlay saat Hover/Fokus */}
        <div className="crop-overlay" aria-hidden="true" />
      </div>

      {/* Caption Bersih di Bawah Poster */}
      <div className="pt-2.5 pb-1 space-y-0.5 min-w-0">
        <h3 className="font-serif text-lg sm:text-xl text-ink font-semibold leading-snug line-clamp-2 text-balance">
          <a
            href={`#portofolio/${work.slug}`}
            onClick={handleClick}
            className="text-ink accent-row-target focus:outline-none after:absolute after:inset-0 after:z-10"
          >
            {work.title}
          </a>
        </h3>

        <p className="label-mono text-xs text-ink-2 truncate">
          {metadataLine}
        </p>
      </div>
    </div>
  );
};
