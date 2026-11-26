import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  Upload,
  CloudUpload,
  Trash2,
  Video as VideoIcon,
  Image as ImageIcon,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Play,
  Link2,
  SlidersHorizontal,
  Wand2,
  Plus,
  Check,
} from 'lucide-react';
import { PortfolioItem, Category, MediaType, WorkRole } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { processLocalImage } from '../utils/imageUpload';
import { uploadLocalVideo } from '../utils/videoUpload';
import { probeVideoFile, probeImageFile, probeImageUrl, extractYouTubeInfo } from '../utils/mediaProbe';
import { isAiMotionWork } from '../utils/work';

export type WorkKind = 'video' | 'ai' | 'design' | 'archive';

interface PortfolioFormProps {
  itemToEdit?: PortfolioItem | null;
  onSuccess: () => void;
  onCancel: () => void;
  compact?: boolean;
}

const ALL_ROLES: { id: WorkRole; label: string }[] = [
  { id: 'editor', label: 'Editor' },
  { id: 'motion', label: 'Motion' },
  { id: 'designer', label: 'Designer' },
  { id: 'colorist', label: 'Colorist' },
  { id: 'director', label: 'Director' },
];

const QUICK_TOOLS_BY_KIND: Record<WorkKind, string[]> = {
  video: ['CapCut Pro', 'Adobe Premiere Pro', 'After Effects', 'DaVinci Resolve'],
  ai: ['Remotion', 'Three.js', 'Claude', 'Gemini', 'VsCode', 'Runway'],
  design: ['Figma', 'Canva', 'Photoshop', 'Illustrator'],
  archive: ['Figma', 'React', 'TypeScript', 'Tailwind CSS'],
};

const DEFAULT_TOOLS_BY_KIND: Record<WorkKind, string> = {
  video: 'CapCut Pro, Adobe Premiere Pro',
  ai: 'Remotion, Claude, Gemini',
  design: 'Figma, Canva',
  archive: 'Figma, React',
};

const DEFAULT_ROLES_BY_KIND: Record<WorkKind, WorkRole[]> = {
  video: ['editor'],
  ai: ['motion', 'editor'],
  design: ['designer'],
  archive: ['designer'],
};

const secondsToMmSs = (s?: number) => {
  if (s == null) return '';
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

const mmSsToSeconds = (val: string): number | undefined => {
  if (!val.trim()) return undefined;
  const parts = val.split(':');
  if (parts.length === 2) {
    const m = parseInt(parts[0], 10);
    const s = parseInt(parts[1], 10);
    if (!isNaN(m) && !isNaN(s)) return m * 60 + s;
  }
  const num = parseInt(val, 10);
  return !isNaN(num) ? num : undefined;
};

const detectKind = (item?: PortfolioItem | null): WorkKind => {
  if (!item) return 'video';
  if (item.category === 'Desain') return 'design';
  if (item.category === 'Video Editing') {
    return isAiMotionWork(item) ? 'ai' : 'video';
  }
  return 'archive';
};

const formatAspectLabel = (w: number, h: number): string => {
  if (!w || !h) return 'Otomatis';
  const r = w / h;
  if (Math.abs(r - 16 / 9) < 0.08) return '16:9 Landscape';
  if (Math.abs(r - 9 / 16) < 0.08) return '9:16 Vertikal';
  if (Math.abs(r - 4 / 5) < 0.06) return '4:5 Potret';
  if (Math.abs(r - 1) < 0.06) return '1:1 Persegi';
  return r > 1 ? 'Landscape' : 'Vertikal';
};

export const PortfolioForm: React.FC<PortfolioFormProps> = ({
  itemToEdit,
  onSuccess,
  onCancel,
  compact = false,
}) => {
  const { addPortfolioItem, updatePortfolioItem, showToast } = usePortfolio();

  const [workKind, setWorkKind] = useState<WorkKind>(() => detectKind(itemToEdit));
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<Category>('Video Editing');
  const [mediaType, setMediaType] = useState<MediaType>('video');
  const [aiAssisted, setAiAssisted] = useState(false);

  const [posterUrl, setPosterUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [toolsInput, setToolsInput] = useState(DEFAULT_TOOLS_BY_KIND.video);
  const [toolsTouched, setToolsTouched] = useState(false);
  const [featured, setFeatured] = useState(false);

  // Metadata otomatis & opsi lanjutan
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCustomPosterUrl, setShowCustomPosterUrl] = useState(false);
  const [mediaWidth, setMediaWidth] = useState<number>(1920);
  const [mediaHeight, setMediaHeight] = useState<number>(1080);
  const [durationInput, setDurationInput] = useState('');
  const [roles, setRoles] = useState<WorkRole[]>(['editor']);
  const [client, setClient] = useState('');
  const [workYear, setWorkYear] = useState<number>(new Date().getFullYear());
  const [projectUrl, setProjectUrl] = useState('');
  const [metrics, setMetrics] = useState('');
  const [sortOrder, setSortOrder] = useState<number | undefined>(undefined);
  const [isShowreel, setIsShowreel] = useState(false);

  // Upload states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [autoDetectedNote, setAutoDetectedNote] = useState<string>('');
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);

  useEffect(() => {
    if (itemToEdit) {
      const kind = detectKind(itemToEdit);
      setWorkKind(kind);
      setTitle(itemToEdit.title);
      setSlug(itemToEdit.slug);
      setCategory(itemToEdit.category);
      setMediaType(itemToEdit.mediaType || (itemToEdit.category === 'Desain' ? 'image' : 'video'));
      setAiAssisted(!!itemToEdit.aiAssisted || kind === 'ai');
      setPosterUrl(itemToEdit.posterUrl || itemToEdit.imageUrl || '');
      setVideoUrl(itemToEdit.videoUrl || '');
      setDescription(itemToEdit.description || '');
      setToolsInput(itemToEdit.tools.join(', '));
      setToolsTouched(true);
      setFeatured(!!itemToEdit.featured);

      const w = itemToEdit.mediaWidth || (itemToEdit.category === 'Desain' ? 1600 : 1920);
      const h = itemToEdit.mediaHeight || (itemToEdit.category === 'Desain' ? 1200 : 1080);
      setMediaWidth(w);
      setMediaHeight(h);
      setDurationInput(secondsToMmSs(itemToEdit.durationSeconds));
      setRoles(itemToEdit.roles || DEFAULT_ROLES_BY_KIND[kind]);
      setClient(itemToEdit.client || '');
      setWorkYear(itemToEdit.workYear || new Date().getFullYear());
      setProjectUrl(itemToEdit.projectUrl || '');
      setMetrics(itemToEdit.metrics || '');
      setSortOrder(itemToEdit.sortOrder);
      setIsShowreel(!!itemToEdit.isShowreel);
      setAutoDetectedNote('');
      setShowAdvanced(kind === 'archive');
      setShowCustomPosterUrl(false);
    } else {
      setWorkKind('video');
      setTitle('');
      setSlug('');
      setCategory('Video Editing');
      setMediaType('video');
      setAiAssisted(false);
      setPosterUrl('');
      setVideoUrl('');
      setDescription('');
      setToolsInput(DEFAULT_TOOLS_BY_KIND.video);
      setToolsTouched(false);
      setFeatured(false);

      setMediaWidth(1920);
      setMediaHeight(1080);
      setDurationInput('');
      setRoles(['editor']);
      setClient('');
      setWorkYear(new Date().getFullYear());
      setProjectUrl('');
      setMetrics('');
      setSortOrder(undefined);
      setIsShowreel(false);
      setAutoDetectedNote('');
      setShowAdvanced(false);
      setShowCustomPosterUrl(false);
    }
  }, [itemToEdit]);

  const handleSelectWorkKind = (kind: WorkKind) => {
    setWorkKind(kind);

    if (kind === 'video') {
      setCategory('Video Editing');
      setMediaType('video');
      setAiAssisted(false);
    } else if (kind === 'ai') {
      setCategory('Video Editing');
      setMediaType('video');
      setAiAssisted(true);
    } else if (kind === 'design') {
      setCategory('Desain');
      setMediaType('image');
      setAiAssisted(false);
      if (!itemToEdit && mediaWidth === 1920 && mediaHeight === 1080) {
        setMediaWidth(1600);
        setMediaHeight(2000);
      }
    }

    if (!itemToEdit && !toolsTouched) {
      setToolsInput(DEFAULT_TOOLS_BY_KIND[kind]);
      setRoles(DEFAULT_ROLES_BY_KIND[kind]);
    }
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!itemToEdit) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      setSlug(generated);
    }
  };

  const handleVideoUrlChange = (val: string) => {
    setVideoUrl(val);
    const yt = extractYouTubeInfo(val);
    if (yt) {
      const notes: string[] = [];
      if (!posterUrl || posterUrl.includes('i.ytimg.com/vi/')) {
        setPosterUrl(yt.posterUrl);
        notes.push('Thumbnail YouTube');
      }
      if (yt.isShort) {
        setMediaWidth(1080);
        setMediaHeight(1920);
        notes.push('Shorts 9:16');
      } else {
        setMediaWidth(1920);
        setMediaHeight(1080);
        notes.push('16:9');
      }
      if (notes.length > 0) {
        setAutoDetectedNote(notes.join(' · '));
      }
    }
  };

  const handlePosterUrlChange = async (val: string) => {
    setPosterUrl(val);
    if (mediaType === 'image' || workKind === 'design') {
      const dims = await probeImageUrl(val.trim());
      if (dims) {
        setMediaWidth(dims.width);
        setMediaHeight(dims.height);
        setAutoDetectedNote(`${dims.width}×${dims.height}`);
      }
    }
  };

  const handleApplyYoutubeThumb = () => {
    const yt = extractYouTubeInfo(videoUrl);
    if (!yt) return;
    setPosterUrl(yt.posterUrl);
    setAutoDetectedNote('Thumbnail YouTube');
  };

  const maybeFillTitleFromFile = (file: File) => {
    if (title.trim()) return;
    const base = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (base) handleTitleChange(base);
  };

  const processVideoFile = async (file: File, skipAutoPoster = false) => {
    maybeFillTitleFromFile(file);
    if (workKind === 'design') {
      handleSelectWorkKind('video');
    }

    let progressTimer: number | undefined;
    try {
      setIsUploadingVideo(true);
      setUploadStage('Membaca durasi & resolusi video…');
      setVideoUploadProgress(8);

      const probe = await probeVideoFile(file);
      const detectedParts: string[] = [];

      if (probe.durationSeconds) {
        setDurationInput(secondsToMmSs(probe.durationSeconds));
        detectedParts.push(secondsToMmSs(probe.durationSeconds));
      }
      if (probe.width && probe.height) {
        setMediaWidth(probe.width);
        setMediaHeight(probe.height);
        detectedParts.push(`${probe.width}×${probe.height}`);
      }

      setUploadStage('Mengunggah video ke server…');
      setVideoUploadProgress(22);

      // Ramp progress halus agar animasi loading terlihat berjalan selama upload berlangsung
      progressTimer = window.setInterval(() => {
        setVideoUploadProgress((prev) => (prev < 86 ? prev + 4 : prev));
      }, 300);

      const res = await uploadLocalVideo(file, (p) => {
        setVideoUploadProgress((prev) => Math.max(prev, Math.min(88, p)));
      });
      if (progressTimer) window.clearInterval(progressTimer);
      setVideoUrl(res.publicUrl);

      if (!skipAutoPoster && !posterUrl && probe.posterFile) {
        setUploadStage('Menyiapkan poster otomatis…');
        setVideoUploadProgress(93);
        try {
          const posterRes = await processLocalImage(probe.posterFile);
          setPosterUrl(posterRes.dataUrl);
          detectedParts.push('Poster otomatis');
        } catch {
          // Abaikan bila gagal ekstrak poster; pengguna bisa unggah manual
        }
      }

      setVideoUploadProgress(100);
      if (detectedParts.length > 0) {
        setAutoDetectedNote(detectedParts.join(' · '));
      }
      showToast(`Video berhasil diunggah (${res.sizeMb} MB)`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengunggah berkas video', 'error');
    } finally {
      if (progressTimer) window.clearInterval(progressTimer);
      setIsUploadingVideo(false);
      setVideoUploadProgress(0);
      setUploadStage('');
      if (videoFileInputRef.current) videoFileInputRef.current.value = '';
    }
  };

  const processImageFile = async (file: File, forceDesignDims = false) => {
    maybeFillTitleFromFile(file);
    try {
      setIsProcessingImage(true);
      setUploadStage('Mengompresi & mengunggah gambar…');
      setVideoUploadProgress(45);
      const [dims, result] = await Promise.all([
        probeImageFile(file).catch(() => null),
        processLocalImage(file),
      ]);
      setVideoUploadProgress(100);
      setPosterUrl(result.dataUrl);

      if (dims && (forceDesignDims || mediaType === 'image' || workKind === 'design')) {
        setMediaWidth(dims.width);
        setMediaHeight(dims.height);
        setAutoDetectedNote(`${dims.width}×${dims.height}`);
      }
    } catch (err: any) {
      showToast(err?.message || 'Gagal memproses berkas gambar', 'error');
    } finally {
      setIsProcessingImage(false);
      setVideoUploadProgress(0);
      setUploadStage('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processVideoFile(file);
  };

  const handleLocalImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processImageFile(file);
  };

  const handleMediaDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingMedia) setIsDraggingMedia(true);
  };

  const handleMediaDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDraggingMedia(false);
    }
  };

  const handleMediaDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingMedia(false);

    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length === 0) return;

    const videoFile = droppedFiles.find(
      (f) => f.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(f.name)
    );
    const imageFile = droppedFiles.find(
      (f) => f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(f.name)
    );

    if (!videoFile && !imageFile) {
      showToast('Format file belum didukung. Gunakan MP4/WebM/MOV atau JPG/PNG/WebP.', 'error');
      return;
    }

    if (videoFile && imageFile) {
      await Promise.all([processVideoFile(videoFile, true), processImageFile(imageFile, false)]);
      return;
    }

    if (videoFile) {
      await processVideoFile(videoFile);
      return;
    }

    if (imageFile) {
      await processImageFile(imageFile);
    }
  };

  const activeToolsList = toolsInput
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const toggleQuickTool = (toolName: string) => {
    setToolsTouched(true);
    const exists = activeToolsList.some((t) => t.toLowerCase() === toolName.toLowerCase());
    const next = exists
      ? activeToolsList.filter((t) => t.toLowerCase() !== toolName.toLowerCase())
      : [...activeToolsList, toolName];
    setToolsInput(next.join(', '));
  };

  const toggleRole = (r: WorkRole) => {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Mohon isi Judul karya.', 'error');
      return;
    }
    if (mediaType === 'video' && !videoUrl.trim()) {
      showToast('Mohon unggah video atau tempel link video.', 'error');
      return;
    }
    if (mediaType === 'image' && !posterUrl.trim()) {
      showToast('Mohon unggah gambar atau tempel URL gambar.', 'error');
      return;
    }

    const payload = {
      title: title.trim(),
      slug: slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category,
      description: description.trim(),
      tools: activeToolsList.length > 0 ? activeToolsList : ['CapCut Pro'],
      imageUrl: posterUrl.trim() || undefined,
      posterUrl: posterUrl.trim() || undefined,
      videoUrl: mediaType === 'video' ? videoUrl.trim() || undefined : undefined,
      mediaType,
      mediaWidth: Number(mediaWidth) || 1920,
      mediaHeight: Number(mediaHeight) || 1080,
      roles: roles.length > 0 ? roles : DEFAULT_ROLES_BY_KIND[workKind],
      durationSeconds: mmSsToSeconds(durationInput),
      client: client.trim() || undefined,
      workYear: Number(workYear) || new Date().getFullYear(),
      isShowreel,
      aiAssisted: workKind === 'ai' ? true : workKind === 'video' || workKind === 'design' ? false : aiAssisted,
      sortOrder: sortOrder !== undefined && !isNaN(Number(sortOrder)) ? Number(sortOrder) : undefined,
      projectUrl: projectUrl.trim() || undefined,
      metrics: metrics.trim() || undefined,
      featured,
    };

    try {
      setIsSaving(true);
      const ok = itemToEdit
        ? await updatePortfolioItem(itemToEdit.id, payload)
        : await addPortfolioItem(payload);

      if (ok !== false) {
        onSuccess();
      }
    } catch (err: any) {
      if (err?.message?.includes('portfolio_one_showreel') || err?.code === '23505') {
        showToast('Gagal: Hanya satu showreel yang boleh aktif di sistem.', 'error');
      } else {
        showToast('Gagal menyimpan data karya.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const ytInfo = mediaType === 'video' ? extractYouTubeInfo(videoUrl) : null;
  const quickTools = QUICK_TOOLS_BY_KIND[workKind] || QUICK_TOOLS_BY_KIND.video;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Hidden File Inputs */}
      <input
        type="file"
        ref={videoFileInputRef}
        accept="video/mp4,video/webm,video/quicktime"
        onChange={handleVideoFileSelect}
        className="hidden"
      />
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleLocalImageSelect}
        className="hidden"
      />

      {/* STUDIO 2-KOLOM LAYOUT: Kiri (Media & Pratinjau Kartu), Kanan (Detail Karya) */}
      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12 gap-5' : 'lg:grid-cols-12 gap-6'}`}>
        {/* ============================================================
            KOLOM KIRI (5/12): KANVAS DROPZONE & PRATINJAU KARTU
            ============================================================ */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="label-mono text-xs text-ink font-semibold">
              {mediaType === 'video' ? 'Pratinjau & File Video' : 'Pratinjau Gambar'}
            </span>
            {autoDetectedNote && (
              <span className="inline-flex items-center gap-1 label-mono text-xs text-ink px-2 py-0.5 border border-rule bg-paper-2">
                <Wand2 className="w-3 h-3" />
                <span>{autoDetectedNote}</span>
              </span>
            )}
          </div>

          {/* Dropzone Visual Interaktif */}
          <div
            onDragOver={handleMediaDragOver}
            onDragEnter={handleMediaDragOver}
            onDragLeave={handleMediaDragLeave}
            onDrop={handleMediaDrop}
            onClick={() => {
              if (!posterUrl && !isUploadingVideo && !isProcessingImage) {
                if (mediaType === 'video') videoFileInputRef.current?.click();
                else fileInputRef.current?.click();
              }
            }}
            className={`relative aspect-[4/3] w-full overflow-hidden flex flex-col items-center justify-center transition-colors duration-150 ${
              !posterUrl ? 'cursor-pointer' : ''
            }`}
            style={{
              backgroundColor: isDraggingMedia ? 'var(--paper-2)' : 'var(--paper)',
              borderColor: isDraggingMedia ? 'var(--ink)' : 'var(--rule)',
              borderStyle: !posterUrl || isDraggingMedia ? 'dashed' : 'solid',
              borderWidth: !posterUrl || isDraggingMedia ? '2px' : '1px',
              borderRadius: '4px',
            }}
          >
            {posterUrl ? (
              <>
                <img
                  src={posterUrl}
                  alt={title || 'Pratinjau media karya'}
                  className="w-full h-full object-cover"
                />

                {/* Overlay Badges Seperti Tampilan Publik */}
                {workKind === 'ai' && (
                  <div className="absolute top-2.5 right-2.5 pointer-events-none">
                    <span className="media-chip font-bold">AI</span>
                  </div>
                )}

                {mediaType === 'video' && (durationInput || videoUrl) && (
                  <div className="absolute bottom-2.5 left-2.5 pointer-events-none">
                    <span className="media-chip">
                      <Play className="w-3 h-3 fill-ink stroke-none" />
                      <span>{durationInput || 'Video'}</span>
                    </span>
                  </div>
                )}

                {/* Tombol Hapus Poster */}
                <button
                  type="button"
                  onClick={() => setPosterUrl('')}
                  className="absolute top-2.5 left-2.5 p-1.5 bg-ink text-paper border-none cursor-pointer"
                  title="Hapus poster/gambar"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div className="px-6 py-8 text-center flex flex-col items-center justify-center gap-3">
                <CloudUpload className="w-8 h-8 text-ink stroke-[1.5]" />

                <div className="space-y-1">
                  <p className="font-sans text-sm font-medium text-ink">
                    {isDraggingMedia
                      ? 'Lepas file di sini sekarang'
                      : 'Pilih file atau seret & lepas di sini'}
                  </p>
                  <p className="font-sans text-xs text-ink-2">
                    {mediaType === 'video'
                      ? 'Format MP4, WebM, MOV, atau JPG/PNG, maks 50MB'
                      : 'Format JPG, PNG, atau WebP, ukuran hingga 50MB'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (mediaType === 'video') videoFileInputRef.current?.click();
                    else fileInputRef.current?.click();
                  }}
                  disabled={isUploadingVideo || isProcessingImage}
                  className="btn-secondary mt-1 py-2 px-5 normal-case tracking-normal font-sans text-xs font-medium"
                  style={{ borderRadius: '4px' }}
                >
                  <span>
                    {isUploadingVideo
                      ? `Mengunggah ${videoUploadProgress}%`
                      : isProcessingImage
                      ? 'Memproses…'
                      : 'Pilih File'}
                  </span>
                </button>
              </div>
            )}

            {/* Loading Overlay dengan Progress Bar saat Drag / Upload */}
            {(isUploadingVideo || isProcessingImage) && (
              <div
                className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-6 text-center"
                style={{ backgroundColor: 'rgba(243, 238, 227, 0.94)' }}
              >
                <CloudUpload className="w-8 h-8 text-ink stroke-[1.5]" />
                <div className="w-full max-w-xs space-y-2">
                  <div className="flex items-center justify-between label-mono text-xs text-ink font-semibold">
                    <span>{uploadStage || 'Memproses media…'}</span>
                    <span>{videoUploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 border border-rule bg-paper overflow-hidden">
                    <div
                      className="h-full bg-ink transition-[width] duration-200"
                      style={{ width: `${Math.max(8, videoUploadProgress)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Dragging Overlay ketika sudah ada gambar */}
            {isDraggingMedia && posterUrl && !(isUploadingVideo || isProcessingImage) && (
              <div
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center"
                style={{ backgroundColor: 'rgba(243, 238, 227, 0.92)' }}
              >
                <Upload className="w-6 h-6 text-ink" />
                <span className="label-mono text-xs text-ink font-bold">
                  Lepas file untuk memperbarui media
                </span>
              </div>
            )}
          </div>

          {/* Bar Aksi Media di Bawah Dropzone */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessingImage || isUploadingVideo}
              className="btn-secondary py-2.5 px-4 w-full flex-1"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isProcessingImage
                  ? 'Memproses Gambar…'
                  : mediaType === 'video'
                  ? posterUrl
                    ? 'Ganti Poster (Opsional)'
                    : 'Unggah Poster (Opsional)'
                  : posterUrl
                  ? 'Ganti Gambar Karya'
                  : 'Unggah Gambar Karya'}
              </span>
            </button>

            {ytInfo && (
              <button
                type="button"
                onClick={handleApplyYoutubeThumb}
                className="btn-secondary py-2.5 px-3 shrink-0"
                title="Ambil thumbnail dari tautan YouTube"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Thumb YT</span>
              </button>
            )}
          </div>

          {/* Link Video / URL Gambar */}
          <div className="space-y-2 pt-1">
            {mediaType === 'video' ? (
              <div>
                <label className="flex items-center gap-1.5 label-mono text-xs text-ink-2 mb-1">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Atau tempel link YouTube / Vimeo / MP4 *</span>
                </label>
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => handleVideoUrlChange(e.target.value)}
                  placeholder="https://youtu.be/… atau https://…/video.mp4"
                  className="input-swiss text-xs"
                />
                <div className="flex items-center justify-between mt-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCustomPosterUrl(!showCustomPosterUrl)}
                    className="label-mono text-xs text-ink-2 hover:text-ink underline bg-transparent border-none p-0 cursor-pointer"
                  >
                    {showCustomPosterUrl ? 'Sembunyikan URL poster' : 'Atau tempel URL poster'}
                  </button>
                  <span className="label-mono text-xs text-ink-2">
                    {formatAspectLabel(mediaWidth, mediaHeight)}
                  </span>
                </div>

                {showCustomPosterUrl && (
                  <input
                    type="text"
                    value={posterUrl}
                    onChange={(e) => handlePosterUrlChange(e.target.value)}
                    placeholder="https://…/poster.jpg"
                    className="input-swiss text-xs mt-1.5"
                  />
                )}
              </div>
            ) : (
              <div>
                <label className="flex items-center gap-1.5 label-mono text-xs text-ink-2 mb-1">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Atau tempel URL gambar *</span>
                </label>
                <input
                  type="text"
                  value={posterUrl}
                  onChange={(e) => handlePosterUrlChange(e.target.value)}
                  placeholder="https://…/desain.jpg"
                  className="input-swiss text-xs"
                />
                <div className="flex justify-end mt-1.5">
                  <span className="label-mono text-xs text-ink-2">
                    {formatAspectLabel(mediaWidth, mediaHeight)} · {mediaWidth}×{mediaHeight}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ============================================================
            KOLOM KANAN (7/12): JENIS, JUDUL, DESKRIPSI, TOOLS & OPSI
            ============================================================ */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Segmented Jenis Karya */}
          <div>
            <label className="block label-mono text-xs text-ink font-semibold mb-2">
              Jenis Karya
            </label>
            <div className="flex flex-col sm:flex-row border border-rule divide-y sm:divide-y-0 sm:divide-x divide-rule">
              {[
                { id: 'video' as WorkKind, label: 'Video Editing', icon: VideoIcon },
                { id: 'ai' as WorkKind, label: 'AI & Motion 3D', icon: Sparkles },
                { id: 'design' as WorkKind, label: 'Desain', icon: ImageIcon },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = workKind === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectWorkKind(opt.id)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 cursor-pointer transition-colors duration-150"
                    style={{
                      backgroundColor: active ? 'var(--ink)' : 'var(--paper)',
                      color: active ? 'var(--paper)' : 'var(--ink)',
                      borderRadius: 0,
                    }}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="label-mono text-xs font-bold">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Judul Karya (Tipografi Editorial Besar) */}
          <div>
            <label className="block label-mono text-xs text-ink-2 mb-1">
              Judul Karya *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder={
                workKind === 'design'
                  ? 'Contoh: Poster Promo Ramadan'
                  : workKind === 'ai'
                  ? 'Contoh: Edukasi Cara Kerja Pompa 3D'
                  : 'Contoh: Recap Acara di Pacet'
              }
              className="input-swiss font-serif text-xl sm:text-2xl font-semibold text-ink py-2"
            />
          </div>

          {/* 3. Deskripsi Singkat */}
          <div>
            <label className="block label-mono text-xs text-ink-2 mb-1">
              Deskripsi Singkat
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ceritakan konsep, gaya editing, atau hasil singkatnya…"
              className="input-swiss resize-y text-sm"
            />
          </div>

          {/* 4. Tools / Software + Quick-Add Chips */}
          <div className="space-y-2">
            <label className="block label-mono text-xs text-ink-2">
              Tools / Software
            </label>
            <input
              type="text"
              value={toolsInput}
              onChange={(e) => {
                setToolsInput(e.target.value);
                setToolsTouched(true);
              }}
              placeholder={DEFAULT_TOOLS_BY_KIND[workKind]}
              className="input-swiss text-sm"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickTools.map((tool) => {
                const selected = activeToolsList.some(
                  (t) => t.toLowerCase() === tool.toLowerCase()
                );
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => toggleQuickTool(tool)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-rule label-mono text-xs cursor-pointer transition-colors duration-150"
                    style={{
                      backgroundColor: selected ? 'var(--ink)' : 'var(--paper-2)',
                      color: selected ? 'var(--paper)' : 'var(--ink)',
                    }}
                  >
                    {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    <span>{tool}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Toggle Beranda (Switch Card) */}
          <button
            type="button"
            role="switch"
            aria-checked={featured}
            onClick={() => setFeatured(!featured)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 border border-rule text-left cursor-pointer transition-colors duration-150"
            style={{
              backgroundColor: featured ? 'var(--ink)' : 'var(--paper-2)',
              color: featured ? 'var(--paper)' : 'var(--ink)',
            }}
          >
            <div>
              <span className="block label-mono text-xs font-bold leading-tight">
                Tampilkan di Beranda (Karya Pilihan)
              </span>
              <span
                className="block font-sans text-xs mt-0.5"
                style={{ opacity: featured ? 0.85 : 0.7 }}
              >
                {featured
                  ? 'Aktif — karya muncul di bagian sorotan halaman depan'
                  : 'Nonaktif — hanya tampil di halaman Karya'}
              </span>
            </div>

            <span
              className="label-mono text-xs font-bold px-2.5 py-1 border shrink-0"
              style={{
                borderColor: featured ? 'var(--paper)' : 'var(--rule)',
                backgroundColor: featured ? 'var(--paper)' : 'var(--paper)',
                color: 'var(--ink)',
              }}
            >
              {featured ? 'AKTIF' : 'MATI'}
            </span>
          </button>

          {/* Opsi Lanjutan Accordion */}
          <div className="border border-rule bg-paper">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              aria-expanded={showAdvanced}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer transition-colors duration-150 hover:bg-paper-2"
              style={{
                backgroundColor: showAdvanced ? 'var(--paper-2)' : 'var(--paper)',
                color: 'var(--ink)',
                borderBottom: showAdvanced ? '1px solid var(--rule)' : 'none',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-ink shrink-0" />
                <div className="min-w-0">
                  <span className="block label-mono text-xs font-bold text-ink leading-tight">
                    Opsi Lanjutan (Opsional)
                  </span>
                  <span className="block font-sans text-xs text-ink-2 truncate mt-0.5">
                    Klien, tahun, peran, durasi, urutan tampil &amp; showreel
                  </span>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 border border-rule label-mono text-xs font-semibold shrink-0 bg-paper">
                <span>{showAdvanced ? 'Tutup' : 'Buka'}</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            </button>

            {showAdvanced && (
              <div className="p-4 space-y-4 bg-paper-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block label-mono text-xs text-ink-2 mb-1">Slug URL</label>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="otomatis-dari-judul"
                      className="input-swiss text-xs"
                    />
                  </div>
                  <div>
                    <label className="block label-mono text-xs text-ink-2 mb-1">
                      Klien / Konteks
                    </label>
                    <input
                      type="text"
                      value={client}
                      onChange={(e) => setClient(e.target.value)}
                      placeholder="mis. Proyek Pribadi"
                      className="input-swiss text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <label className="block label-mono text-xs text-ink-2 mb-1">Tahun Rilis</label>
                    <input
                      type="number"
                      value={workYear}
                      onChange={(e) => setWorkYear(Number(e.target.value))}
                      className="input-swiss text-xs"
                    />
                  </div>
                  {mediaType === 'video' && (
                    <div className="flex-1">
                      <label className="block label-mono text-xs text-ink-2 mb-1">
                        Durasi (mm:ss)
                      </label>
                      <input
                        type="text"
                        value={durationInput}
                        onChange={(e) => setDurationInput(e.target.value)}
                        placeholder="00:45"
                        className="input-swiss text-xs"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <label className="block label-mono text-xs text-ink-2 mb-1">
                      Urutan Tampil
                    </label>
                    <input
                      type="number"
                      value={sortOrder ?? ''}
                      onChange={(e) =>
                        setSortOrder(e.target.value ? Number(e.target.value) : undefined)
                      }
                      placeholder="1, 2, 3…"
                      className="input-swiss text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block label-mono text-xs text-ink-2 mb-1.5">
                    Peran Produksi
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_ROLES.map((r) => {
                      const active = roles.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => toggleRole(r.id)}
                          className="px-2.5 py-1 border border-rule label-mono text-xs cursor-pointer transition-colors duration-150"
                          style={{
                            backgroundColor: active ? 'var(--ink)' : 'var(--paper)',
                            color: active ? 'var(--paper)' : 'var(--ink)',
                          }}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block label-mono text-xs text-ink-2 mb-1">
                      Hasil / Metrik
                    </label>
                    <input
                      type="text"
                      value={metrics}
                      onChange={(e) => setMetrics(e.target.value)}
                      placeholder="mis. 150K+ Views"
                      className="input-swiss text-xs"
                    />
                  </div>
                  <div>
                    <label className="block label-mono text-xs text-ink-2 mb-1">
                      Tautan Asli (Opsional)
                    </label>
                    <input
                      type="url"
                      value={projectUrl}
                      onChange={(e) => setProjectUrl(e.target.value)}
                      placeholder="https://…"
                      className="input-swiss text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-rule">
                  <div className="flex items-center gap-2">
                    <label className="label-mono text-xs text-ink-2">Visibilitas:</label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const c = e.target.value as Category;
                        setCategory(c);
                        if (c === 'UI/UX Desain' || c === 'Web Development') {
                          setWorkKind('archive');
                        } else if (c === 'Desain') {
                          setWorkKind('design');
                          setMediaType('image');
                        } else {
                          setWorkKind(aiAssisted ? 'ai' : 'video');
                          setMediaType('video');
                        }
                      }}
                      className="input-swiss text-xs w-auto cursor-pointer"
                    >
                      <option value="Video Editing">Video Editing (Publik)</option>
                      <option value="Desain">Desain (Publik)</option>
                      <option value="UI/UX Desain">UI/UX Desain (Non-Publik)</option>
                      <option value="Web Development">Web Development (Non-Publik)</option>
                    </select>
                  </div>

                  <label className="inline-flex items-center gap-2 label-mono text-xs text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isShowreel}
                      onChange={(e) => setIsShowreel(e.target.checked)}
                    />
                    <span>Jadikan Showreel Hero</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER AKSI */}
      <div className="pt-4 flex items-center justify-end gap-3 border-t border-rule">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Batal
        </button>
        <button
          type="submit"
          disabled={isSaving || isUploadingVideo || isProcessingImage}
          className="btn-primary"
        >
          <Save className="w-3.5 h-3.5 text-paper" />
          <span>
            {isSaving ? 'Menyimpan…' : itemToEdit ? 'Simpan Perubahan' : 'Simpan Karya'}
          </span>
        </button>
      </div>
    </form>
  );
};
