import { parseVideoSource } from './videoParser';

export interface VideoProbeResult {
  durationSeconds?: number;
  width?: number;
  height?: number;
  posterFile?: File;
}

export interface ImageProbeResult {
  width: number;
  height: number;
}

export interface YouTubeProbeResult {
  videoId: string;
  posterUrl: string;
  isShort: boolean;
}

/**
 * Mengekstrak informasi thumbnail & format (Shorts / Standar) dari tautan YouTube.
 */
export function extractYouTubeInfo(rawUrl: string): YouTubeProbeResult | null {
  const parsed = parseVideoSource(rawUrl);
  if (parsed.type !== 'youtube' || !parsed.videoId) return null;

  const isShort = /youtube\.com\/shorts\//i.test(rawUrl);
  return {
    videoId: parsed.videoId,
    posterUrl: `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`,
    isShort,
  };
}

/**
 * Membaca dimensi asli gambar (width & height) dari berkas lokal.
 */
export function probeImageFile(file: File): Promise<ImageProbeResult> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      URL.revokeObjectURL(objectUrl);
      resolve({ width, height });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca dimensi gambar.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Membaca dimensi asli gambar dari URL eksternal secara otomatis.
 */
export function probeImageUrl(url: string): Promise<ImageProbeResult | null> {
  return new Promise((resolve) => {
    if (!url || !/^https?:\/\//i.test(url)) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Membaca durasi, dimensi asli (width × height), dan mengekstrak 1 frame poster JPEG
 * dari berkas video lokal di browser sebelum/saat diunggah.
 */
export function probeVideoFile(file: File): Promise<VideoProbeResult> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (res: VideoProbeResult) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(res);
    };

    // Fallback timeout agar tidak menggantung jika codec browser lambat
    const timeoutId = window.setTimeout(() => {
      finish({
        durationSeconds: isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : undefined,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
      });
    }, 6000);

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      finish({});
    };

    video.onloadedmetadata = () => {
      const durationSeconds =
        isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : undefined;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;

      // Seek sebentar ke awal video (misal 0.5 detik) untuk mengambil frame poster
      const targetTime =
        isFinite(video.duration) && video.duration > 0.8 ? 0.5 : isFinite(video.duration) ? video.duration * 0.25 : 0;

      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timeoutId);
        finish({ durationSeconds, width, height });
      }
    };

    video.onseeked = () => {
      const durationSeconds =
        isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : undefined;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;

      if (!width || !height) {
        window.clearTimeout(timeoutId);
        finish({ durationSeconds, width, height });
        return;
      }

      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          window.clearTimeout(timeoutId);
          finish({ durationSeconds, width, height });
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            window.clearTimeout(timeoutId);
            const posterFile = blob
              ? new File([blob], 'poster-auto.jpg', { type: 'image/jpeg' })
              : undefined;
            finish({ durationSeconds, width, height, posterFile });
          },
          'image/jpeg',
          0.85
        );
      } catch {
        window.clearTimeout(timeoutId);
        finish({ durationSeconds, width, height });
      }
    };

    video.src = objectUrl;
  });
}
