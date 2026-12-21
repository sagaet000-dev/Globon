import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import { MediaKind, SCHEMA_LIMITS } from '../types';

export const MEDIA_SCHEME = 'media://';
const CHUNK_CHAR_SIZE = 480_000; // Safe well below Firestore 1MB doc limit
const INLINE_CHAR_LIMIT = 520_000;

export interface UploadedMediaRef {
  uri: string;
  kind: MediaKind;
  previewUrl: string;
}

export interface ResolvedMedia {
  url: string;
  kind: MediaKind;
}

// Session-scoped cache so each uploaded asset is fetched from Firestore at most once
const resolvedCache = new Map<string, ResolvedMedia>();
const inFlightCache = new Map<string, Promise<ResolvedMedia | null>>();

function makeMediaId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `med_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Compress an uploaded image on an offscreen canvas so it stays crisp and fast.
 */
async function compressImageFile(
  file: File,
  maxDimension: number,
  quality: number
): Promise<{ dataUrl: string; mimeType: string }> {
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

    let q = quality;
    let dataUrl = canvas.toDataURL('image/jpeg', q);
    while (dataUrl.length > INLINE_CHAR_LIMIT && q > 0.35) {
      q -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', q);
    }

    return { dataUrl, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Upload a real photo or video File to Firestore `/media/{mediaId}` (chunked if video > 500KB).
 */
export async function uploadUserMediaFile(
  file: File,
  options: { purpose: 'avatar' | 'post' | 'story'; onProgress?: (pct: number) => void }
): Promise<UploadedMediaRef> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in to upload photos or videos.');
  }

  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) {
    throw new Error('Please choose a valid photo (JPG, PNG, WebP) or video (MP4, WebM, MOV) file.');
  }

  if (isVideo && file.size > SCHEMA_LIMITS.MAX_VIDEO_BYTES) {
    throw new Error('Video must be 8 MB or smaller. Trim or compress the clip and try again.');
  }
  if (isImage && file.size > SCHEMA_LIMITS.MAX_IMAGE_BYTES) {
    throw new Error('Photo must be 12 MB or smaller.');
  }

  const mediaId = makeMediaId();
  const uri = `${MEDIA_SCHEME}${mediaId}`;
  const mediaRef = doc(db, 'media', mediaId);

  if (isImage) {
    options.onProgress?.(20);
    const maxDim = options.purpose === 'avatar' ? 512 : 1280;
    const { dataUrl, mimeType } = await compressImageFile(file, maxDim, 0.84);
    options.onProgress?.(65);

    try {
      await setDoc(mediaRef, {
        ownerId: uid,
        kind: 'image',
        mimeType,
        chunkCount: 0,
        inlineData: dataUrl,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
    }

    resolvedCache.set(mediaId, { url: dataUrl, kind: 'image' });
    options.onProgress?.(100);
    return { uri, kind: 'image', previewUrl: dataUrl };
  }

  // Video upload path
  options.onProgress?.(10);
  const mimeType = (file.type || 'video/mp4').slice(0, 64);
  const base64 = await fileToBase64(file);
  options.onProgress?.(30);

  const previewUrl = URL.createObjectURL(file);

  if (base64.length <= INLINE_CHAR_LIMIT) {
    const dataUrl = `data:${mimeType};base64,${base64}`;
    try {
      await setDoc(mediaRef, {
        ownerId: uid,
        kind: 'video',
        mimeType,
        chunkCount: 0,
        inlineData: dataUrl,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
    }
    resolvedCache.set(mediaId, { url: previewUrl, kind: 'video' });
    options.onProgress?.(100);
    return { uri, kind: 'video', previewUrl };
  }

  // Chunked video upload (up to 25 chunks)
  const chunks: string[] = [];
  for (let offset = 0; offset < base64.length; offset += CHUNK_CHAR_SIZE) {
    chunks.push(base64.slice(offset, offset + CHUNK_CHAR_SIZE));
  }
  if (chunks.length > 25) {
    URL.revokeObjectURL(previewUrl);
    throw new Error('Video file is too large after encoding. Please keep videos under 8 MB.');
  }

  try {
    // 1. Create parent media metadata document first (satisfies Master Gate on chunks)
    await setDoc(mediaRef, {
      ownerId: uid,
      kind: 'video',
      mimeType,
      chunkCount: chunks.length,
      inlineData: '',
      visibility: 'public',
      createdAt: serverTimestamp(),
    });

    // 2. Write chunks in small sequential batches
    const BATCH_LIMIT = 4;
    for (let i = 0; i < chunks.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      const slice = chunks.slice(i, i + BATCH_LIMIT);
      slice.forEach((chunkData, offsetIdx) => {
        const chunkIndex = i + offsetIdx;
        const chunkDocId = `chunk_${String(chunkIndex).padStart(3, '0')}`;
        batch.set(doc(db, 'media', mediaId, 'chunks', chunkDocId), {
          mediaId,
          ownerId: uid,
          chunkIndex,
          data: chunkData,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
      const pct = Math.min(95, 35 + Math.round(((i + slice.length) / chunks.length) * 60));
      options.onProgress?.(pct);
    }
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
  }

  resolvedCache.set(mediaId, { url: previewUrl, kind: 'video' });
  options.onProgress?.(100);
  return { uri, kind: 'video', previewUrl };
}

/**
 * Resolve any `media://{id}` URI to a playable/displayable browser URL (with session caching).
 */
export async function resolveMediaUri(uri: string): Promise<ResolvedMedia | null> {
  if (!uri) return null;
  if (!uri.startsWith(MEDIA_SCHEME)) {
    const lower = uri.toLowerCase();
    const isVideo =
      lower.startsWith('data:video/') || /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(lower);
    return { url: uri, kind: isVideo ? 'video' : 'image' };
  }

  const mediaId = uri.slice(MEDIA_SCHEME.length);
  const cached = resolvedCache.get(mediaId);
  if (cached) return cached;

  const existingPromise = inFlightCache.get(mediaId);
  if (existingPromise) return existingPromise;

  const promise = (async (): Promise<ResolvedMedia | null> => {
    try {
      const snap = await getDoc(doc(db, 'media', mediaId));
      if (!snap.exists()) return null;
      const data = snap.data();
      const kind: MediaKind = data.kind === 'video' ? 'video' : 'image';
      const mimeType = String(data.mimeType || (kind === 'video' ? 'video/mp4' : 'image/jpeg'));
      const chunkCount = Number(data.chunkCount || 0);
      const inlineData = String(data.inlineData || '');

      if (chunkCount === 0 && inlineData) {
        const result: ResolvedMedia = { url: inlineData, kind };
        resolvedCache.set(mediaId, result);
        return result;
      }

      const chunksQ = query(
        collection(db, 'media', mediaId, 'chunks'),
        where('mediaId', '==', mediaId),
        limit(30)
      );
      const chunksSnap = await getDocs(chunksQ);
      const ordered = chunksSnap.docs
        .map((d) => ({
          index: Number(d.data().chunkIndex || 0),
          data: String(d.data().data || ''),
        }))
        .sort((a, b) => a.index - b.index);

      if (ordered.length === 0) return null;
      const fullBase64 = ordered.map((c) => c.data).join('');
      const blobUrl = base64ToBlobUrl(fullBase64, mimeType);
      const result: ResolvedMedia = { url: blobUrl, kind };
      resolvedCache.set(mediaId, result);
      return result;
    } catch {
      return null;
    } finally {
      inFlightCache.delete(mediaId);
    }
  })();

  inFlightCache.set(mediaId, promise);
  return promise;
}
