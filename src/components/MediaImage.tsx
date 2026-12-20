import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Play } from 'lucide-react';
import { MediaKind } from '../types';
import { inferMediaKindFromUrl } from '../utils/formatters';
import { MEDIA_SCHEME, isSafeMediaUrl, resolveMediaUri } from '../utils/mediaUpload';

interface MediaImageProps {
  src: string;
  alt: string;
  kind?: MediaKind;
  className?: string;
  fallbackLabel?: string;
  avatarName?: string;
  controls?: boolean;
  muted?: boolean;
  showVideoBadge?: boolean;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  kind,
  className = '',
  fallbackLabel,
  avatarName,
  controls = false,
  muted = true,
  showVideoBadge = false,
}) => {
  const safeInitial = src && !src.startsWith(MEDIA_SCHEME) && isSafeMediaUrl(src) ? src : '';
  const [resolvedUrl, setResolvedUrl] = useState<string>(() => safeInitial);
  const [resolvedKind, setResolvedKind] = useState<MediaKind>(() =>
    inferMediaKindFromUrl(safeInitial, kind)
  );
  const [loading, setLoading] = useState<boolean>(() => Boolean(src && src.startsWith(MEDIA_SCHEME)));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (!src || !isSafeMediaUrl(src)) {
      setResolvedUrl('');
      setLoading(false);
      if (src) setFailed(true);
      return;
    }

    if (!src.startsWith(MEDIA_SCHEME)) {
      setResolvedUrl(src);
      setResolvedKind(inferMediaKindFromUrl(src, kind));
      setLoading(false);
      return;
    }

    setLoading(true);
    void resolveMediaUri(src).then((res) => {
      if (cancelled) return;
      if (res) {
        setResolvedUrl(res.url);
        setResolvedKind(kind || res.kind);
        setFailed(false);
      } else {
        setFailed(true);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [src, kind]);

  // Monogram fallback for avatars without a custom photo/video
  if ((!src || failed) && avatarName) {
    const initial = avatarName.trim().charAt(0).toUpperCase() || 'G';
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#BDFCE9] via-[#DDFEF4] to-[#EFFBF7] dark:from-[#123B31] dark:via-[#152D29] dark:to-[#18202B] text-[#14161A] dark:text-[#6AF3CF] font-display font-bold select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="text-[42%] leading-none">{initial}</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center bg-[#EEF3F2] dark:bg-[#1C222D] animate-pulse ${className}`}
        aria-label="Loading media"
      />
    );
  }

  if (!resolvedUrl || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#D6FDF2] via-[#ECFEF8] to-[#F1F5F9] dark:from-[#132924] dark:via-[#162028] dark:to-[#181E27] text-[#5B6470] dark:text-[#9AA4B2] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-5 h-5 text-[#1FB982] dark:text-[#30E3A9] opacity-80" />
        {fallbackLabel && (
          <span className="mt-1 text-[11px] font-medium truncate max-w-[85%] px-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  if (resolvedKind === 'video') {
    return (
      <div className="relative w-full h-full">
        <video
          src={resolvedUrl}
          aria-label={alt}
          className={className}
          autoPlay
          loop
          muted={muted}
          playsInline
          controls={controls}
          onError={() => setFailed(true)}
        />
        {showVideoBadge && !controls && (
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/50 backdrop-blur-xs text-white flex items-center justify-center pointer-events-none"
          >
            <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
