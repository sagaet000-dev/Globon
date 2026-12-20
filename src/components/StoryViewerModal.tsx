import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { GlobonStory } from '../types';
import { formatRelativeTime } from '../utils/formatters';
import { MediaImage } from './MediaImage';

interface StoryViewerModalProps {
  stories: GlobonStory[];
  initialIndex: number;
  currentUserId: string;
  isAdmin: boolean;
  onDeleteStory: (story: GlobonStory) => Promise<void>;
  onClose: () => void;
  onSelectAuthor: (authorId: string, username: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  stories,
  initialIndex,
  currentUserId,
  isAdmin,
  onDeleteStory,
  onClose,
  onSelectAuthor,
}) => {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setIndex((prev) => (prev < stories.length - 1 ? prev + 1 : prev));
      }
      if (e.key === 'ArrowLeft') {
        setIndex((prev) => (prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, stories.length]);

  const current = stories[index];
  if (!current) return null;

  const canDelete = current.authorId === currentUserId || isAdmin;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F1216]/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[400px] h-[82vh] max-h-[720px] rounded-[32px] overflow-hidden bg-[#14161A] shadow-2xl animate-globon-in"
        onClick={(e) => e.stopPropagation()}
      >
        <MediaImage
          src={current.mediaUrl}
          kind={current.mediaKind}
          alt={current.caption || `${current.authorName}'s story`}
          controls={current.mediaKind === 'video'}
          muted={false}
          className="w-full h-full object-cover"
        />

        {/* Top Progress Bars + Author Header */}
        <div className="absolute inset-x-0 top-0 p-4 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none">
          <div className="flex items-center gap-1.5 mb-3">
            {stories.map((story, idx) => (
              <div
                key={story.id}
                className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    idx <= index ? 'w-full bg-[#1AD99B]' : 'w-0 bg-white'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                onSelectAuthor(current.authorId, current.authorUsername);
                onClose();
              }}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white">
                <MediaImage
                  src={current.authorAvatar}
                  alt={current.authorName}
                  avatarName={current.authorName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">
                  {current.authorName}
                </div>
                <div className="text-[11px] text-white/75">
                  @{current.authorUsername} · {formatRelativeTime(current.createdAtMs)}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2">
              {canDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteStory(current);
                    onClose();
                  }}
                  aria-label="Delete story"
                  className="w-10 h-10 rounded-full bg-black/40 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story"
                className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Arrows */}
        {index > 0 && (
          <button
            type="button"
            onClick={() => setIndex((prev) => prev - 1)}
            aria-label="Previous story"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {index < stories.length - 1 && (
          <button
            type="button"
            onClick={() => setIndex((prev) => prev + 1)}
            aria-label="Next story"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Measured Contrast Caption Scrim */}
        {current.caption && (
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/85 via-black/45 to-transparent pointer-events-none">
            <p className="text-sm text-white leading-relaxed font-medium">
              {current.caption}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
