import React from 'react';
import { Plus } from 'lucide-react';
import { GlobonStory, MediaKind } from '../types';
import { MediaImage } from './MediaImage';

interface StoryStripProps {
  currentAvatar: string;
  currentAvatarKind?: MediaKind;
  currentDisplayName: string;
  firstCardLabel: 'Your Story' | 'Add Story';
  stories: GlobonStory[];
  showAuthorBadge?: boolean;
  onAddStory: () => void;
  onOpenStory: (story: GlobonStory) => void;
}

export const StoryStrip: React.FC<StoryStripProps> = ({
  currentAvatar,
  currentAvatarKind = 'image',
  currentDisplayName,
  firstCardLabel,
  stories,
  showAuthorBadge = true,
  onAddStory,
  onOpenStory,
}) => {
  return (
    <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1 pt-0.5">
      {/* First Card: Your Story / Add Story */}
      <button
        type="button"
        onClick={onAddStory}
        className="w-[82px] h-[116px] rounded-[22px] bg-white dark:bg-[#171D26] dark:border dark:border-white/[0.07] globon-card-shadow shrink-0 flex flex-col items-center justify-center px-2 hover:-translate-y-0.5 transition-transform duration-200 cursor-pointer group"
      >
        <div className="relative">
          <div className="w-[50px] h-[50px] rounded-full overflow-hidden ring-2 ring-[#F5F6F8] dark:ring-[#262F3D]">
            <MediaImage
              src={currentAvatar}
              kind={currentAvatarKind}
              alt={firstCardLabel}
              avatarName={currentDisplayName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          </div>
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-[22px] h-[22px] rounded-full bg-[#1AD99B] text-[#14161A] border-2 border-white dark:border-[#171D26] flex items-center justify-center shadow-sm">
            <Plus className="w-3 h-3 stroke-[2.75]" />
          </span>
        </div>
        <span className="mt-3 text-[11px] font-medium text-[#7B838E] dark:text-[#9CA6B5] whitespace-nowrap">
          {firstCardLabel}
        </span>
      </button>

      {/* Story Cards (Photo & Video) */}
      {stories.map((story) => (
        <button
          key={story.id}
          type="button"
          onClick={() => onOpenStory(story)}
          className="relative w-[82px] h-[116px] rounded-[22px] overflow-hidden shrink-0 globon-card-shadow hover:-translate-y-0.5 transition-transform duration-200 cursor-pointer group dark:ring-1 dark:ring-white/[0.08]"
        >
          <MediaImage
            src={story.mediaUrl}
            kind={story.mediaKind}
            alt={`${story.authorName}'s story`}
            showVideoBadge
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/20 pointer-events-none" />
          {showAuthorBadge && (
            <div className="absolute top-2 left-2 w-7 h-7 rounded-full overflow-hidden border-2 border-white dark:border-[#151A22] shadow-sm bg-white dark:bg-[#151A22]">
              <MediaImage
                src={story.authorAvatar}
                alt={story.authorName}
                avatarName={story.authorName}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </button>
      ))}
    </div>
  );
};
