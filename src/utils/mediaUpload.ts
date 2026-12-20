import { SUPABASE_STORAGE_BUCKET, supabase } from '../supabase';
import { MediaKind, SCHEMA_LIMITS } from '../types';

export const MEDIA_SCHEME = 'media://';

export interface UploadedMediaRef {
  uri: string;
  kind: MediaKind;
  previewUrl: string;
}

export interface ResolvedMedia {
  url: string;
  kind: MediaKind;
}

const resolvedCache = new Map<string, ResolvedMedia>();

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith(MEDIA_SCHEME)) return true;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:video/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function makeFileName(purpose: string, ext: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${purpose}_${Date.now()}_${rand}.${ext}`.replace(/[^a-zA-Z0-9._-]/g, '');
}

function getExtensionFromMime(mime: string, fallback: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('quicktime') || lower.includes('mov')) return 'mov';
  if (lower.includes('mp4')) return 'mp4';
  return fallback;
}

/**
 * Compress an uploaded image on an offscreen canvas so it loads fast and uses minimal storage.
 */
async function compressImageToBlob(
  file: File,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; mimeType: string; previewUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable in this browser.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Could not encode image file.'));
        },
        'image/jpeg',
        quality
      );
    });

    const previewUrl = URL.createObjectURL(blob);
    return { blob, mimeType: 'image/jpeg', previewUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Upload a real photo or video File directly to Supabase Storage (`globon-media` bucket).
 */
export async function uploadUserMediaFile(
  file: File,
  options: { purpose: 'avatar' | 'post' | 'story'; onProgress?: (pct: number) => void }
): Promise<UploadedMediaRef> {
  const { data: sessionData } = await supabase.auth.getSession();
  const uid = sessionData.session?.user?.id;
  if (!uid) {
    throw new Error('Sign in to upload photos or videos.');
  }

  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) {
    throw new Error('Please choose a valid photo (JPG, PNG, WebP) or video (MP4, WebM, MOV) file.');
  }

  if (isVideo && file.size > SCHEMA_LIMITS.MAX_VIDEO_BYTES) {
    throw new Error('Video must be 25 MB or smaller. Trim or compress the clip and try again.');
  }
  if (isImage && file.size > SCHEMA_LIMITS.MAX_IMAGE_BYTES) {
    throw new Error('Photo must be 12 MB or smaller.');
  }

  options.onProgress?.(15);

  let uploadBody: Blob = file;
  let contentType = file.type || (isVideo ? 'video/mp4' : 'image/jpeg');
  let previewUrl = '';

  if (isImage && file.type !== 'image/gif') {
    const maxDim = options.purpose === 'avatar' ? 512 : 1440;
    const compressed = await compressImageToBlob(file, maxDim, 0.85);
    uploadBody = compressed.blob;
    contentType = compressed.mimeType;
    previewUrl = compressed.previewUrl;
  } else {
    previewUrl = URL.createObjectURL(file);
  }

  options.onProgress?.(55);

  const ext = getExtensionFromMime(contentType, isVideo ? 'mp4' : 'jpg');
  const filePath = `${uid}/${makeFileName(options.purpose, ext)}`;

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(filePath, uploadBody, {
      contentType,
      upsert: false,
      cacheControl: '31536000',
    });

  if (uploadError) {
    if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    if (
      uploadError.message.toLowerCase().includes('bucket') ||
      uploadError.message.toLowerCase().includes('not found')
    ) {
      throw new Error(
        'Supabase Storage bucket (globon-media) bulunamadı. Lütfen SQL kurulum betiğini Supabase SQL Editor üzerinde çalıştırın.'
      );
    }
    throw new Error(`Medya yüklenemedi: ${uploadError.message}`);
  }

  options.onProgress?.(90);

  const { data: urlData } = supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .getPublicUrl(filePath);

  const publicUrl = urlData.publicUrl;
  const kind: MediaKind = isVideo ? 'video' : 'image';
  resolvedCache.set(publicUrl, { url: publicUrl, kind });
  options.onProgress?.(100);

  return {
    uri: publicUrl,
    kind,
    previewUrl: publicUrl,
  };
}

/**
 * Resolve any media URI to a displayable browser URL.
 * Supabase Storage URLs resolve synchronously; legacy `media://` URIs return null unless already cached.
 */
export async function resolveMediaUri(uri: string): Promise<ResolvedMedia | null> {
  if (!uri || !isSafeMediaUrl(uri)) return null;
  if (!uri.startsWith(MEDIA_SCHEME)) {
    const lower = uri.toLowerCase();
    const isVideo =
      lower.startsWith('data:video/') || /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(lower);
    return { url: uri, kind: isVideo ? 'video' : 'image' };
  }

  const mediaId = uri.slice(MEDIA_SCHEME.length);
  const cached = resolvedCache.get(mediaId);
  if (cached) return cached;
  return null;
}
