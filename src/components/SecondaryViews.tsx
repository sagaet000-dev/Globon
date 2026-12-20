import React, { useState } from 'react';
import { Heart, Search, Shield, UserCheck, UserPlus } from 'lucide-react';
import { GlobonPost, GlobonProfile, GlobonStory, MediaKind } from '../types';
import { formatCompactCount, formatRelativeTime, formatRoleLabel } from '../utils/formatters';
import { MediaImage } from './MediaImage';

interface ExploreViewProps {
  posts: GlobonPost[];
  profiles: GlobonProfile[];
  onSelectAuthor: (uid: string, username: string) => void;
  onOpenLightbox: (items: { url: string; kind: MediaKind }[], index: number) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  posts,
  profiles,
  onSelectAuthor,
  onOpenLightbox,
}) => {
  const [queryText, setQueryText] = useState('');
  const q = queryText.trim().toLowerCase();

  const filteredPosts = q
    ? posts.filter(
        (p) =>
          p.content.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.community.toLowerCase().includes(q)
      )
    : posts;

  const filteredProfiles = q
    ? profiles.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      )
    : profiles.slice(0, 6);

  return (
    <div className="space-y-5 animate-globon-in">
      <div className="relative">
        <Search className="w-4 h-4 text-[#8C939D] dark:text-[#8F99A8] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search members, communities, or posts..."
          className="w-full h-12 rounded-full bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] pl-11 pr-4 text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] globon-card-shadow focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
        />
      </div>

      {/* Matching Members */}
      <div>
        <div className="text-xs font-semibold text-[#8C939D] dark:text-[#8F99A8] mb-2.5 px-1">Members</div>
        {filteredProfiles.length === 0 ? (
          <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[24px] p-6 text-center globon-card-shadow text-xs text-[#8C939D] dark:text-[#8F99A8]">
            No matching members found.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredProfiles.map((person) => {
              const roleLabel = formatRoleLabel(person.role);
              return (
                <button
                  key={person.uid}
                  type="button"
                  onClick={() => onSelectAuthor(person.uid, person.username)}
                  className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[22px] p-3.5 globon-card-shadow flex items-center gap-3 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0">
                    <MediaImage
                      src={person.avatarUrl}
                      kind={person.avatarKind}
                      alt={person.displayName}
                      avatarName={person.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[#14161A] dark:text-[#F3F5F8] truncate">
                      {person.displayName}
                    </div>
                    <div className="text-xs text-[#8C939D] dark:text-[#8F99A8] truncate">
                      @{person.username}
                      {roleLabel ? ` · ${roleLabel}` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Visual Discovery Grid */}
      <div>
        <div className="text-xs font-semibold text-[#8C939D] dark:text-[#8F99A8] mb-2.5 px-1">Visual Discovery</div>
        {filteredPosts.filter((p) => p.images.length > 0).length === 0 ? (
          <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[24px] p-8 text-center globon-card-shadow">
            <p className="font-display text-sm font-bold text-[#14161A] dark:text-[#F3F5F8]">No visual posts yet</p>
            <p className="text-xs text-[#8C939D] dark:text-[#8F99A8] mt-1">
              Uploaded photo and video posts will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredPosts.map((post) => {
              const items = post.images.map((url, idx) => ({
                url,
                kind: (post.mediaKinds?.[idx] || 'image') as MediaKind,
              }));
              const cover = items[1] || items[0];
              if (!cover) return null;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenLightbox(items, 0)}
                  className="relative h-52 rounded-[24px] overflow-hidden globon-card-shadow group text-left cursor-pointer"
                >
                  <MediaImage
                    src={cover.url}
                    kind={cover.kind}
                    alt={post.content}
                    showVideoBadge
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-3 bottom-3 pointer-events-none">
                    <div className="text-xs font-bold text-white truncate">{post.authorName}</div>
                    <div className="text-[11px] text-white/80 line-clamp-1 mt-0.5">
                      {post.content}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface MomentsViewProps {
  stories: GlobonStory[];
  onOpenStory: (story: GlobonStory) => void;
  onSelectAuthor: (uid: string, username: string) => void;
  onAddStory: () => void;
}

export const MomentsView: React.FC<MomentsViewProps> = ({
  stories,
  onOpenStory,
  onSelectAuthor,
  onAddStory,
}) => {
  return (
    <div className="space-y-4 animate-globon-in">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-medium text-[#8C939D]">Visual Moments</span>
        <span className="text-xs text-[#8C939D] tabular-nums">{stories.length} stories</span>
      </div>

      {stories.length === 0 ? (
        <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[28px] p-8 text-center globon-card-shadow">
          <p className="font-display text-base font-bold text-[#14161A] dark:text-[#F3F5F8]">No stories yet</p>
          <p className="text-sm text-[#8C939D] dark:text-[#8F99A8] mt-1">
            Upload a photo or video story to share with Globon.
          </p>
          <button
            type="button"
            onClick={onAddStory}
            className="mt-4 h-11 px-6 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] text-[#14161A] font-display text-sm font-bold transition-colors cursor-pointer"
          >
            Upload Story
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {stories.map((story) => (
            <div
              key={story.id}
              className="relative h-[340px] rounded-[28px] overflow-hidden globon-card-shadow group"
            >
              <button
                type="button"
                onClick={() => onOpenStory(story)}
                className="w-full h-full block text-left cursor-pointer"
              >
                <MediaImage
                  src={story.mediaUrl}
                  kind={story.mediaKind}
                  alt={story.caption || story.authorName}
                  showVideoBadge
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
              </button>

              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 pointer-events-none">
                <button
                  type="button"
                  onClick={() => onSelectAuthor(story.authorId, story.authorUsername)}
                  className="pointer-events-auto flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white shrink-0">
                    <MediaImage
                      src={story.authorAvatar}
                      alt={story.authorName}
                      avatarName={story.authorName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{story.authorName}</div>
                    <div className="text-xs text-white/80 line-clamp-1">
                      {story.caption || formatRelativeTime(story.createdAtMs)}
                    </div>
                  </div>
                </button>
                <span className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm text-white flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface PeopleViewProps {
  profiles: GlobonProfile[];
  currentUserId: string;
  viewerIsOwner: boolean;
  followingIds: Set<string>;
  onToggleFollow: (profile: GlobonProfile) => void;
  onToggleAdminRole: (profile: GlobonProfile, makeAdmin: boolean) => void;
  onSelectAuthor: (uid: string, username: string) => void;
}

export const PeopleView: React.FC<PeopleViewProps> = ({
  profiles,
  currentUserId,
  viewerIsOwner,
  followingIds,
  onToggleFollow,
  onToggleAdminRole,
  onSelectAuthor,
}) => {
  const others = profiles.filter((p) => p.uid !== currentUserId);

  return (
    <div className="space-y-3 animate-globon-in">
      <div className="px-1 text-sm font-medium text-[#8C939D] dark:text-[#8F99A8]">People on Globon</div>
      {others.length === 0 ? (
        <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[28px] p-8 text-center globon-card-shadow">
          <p className="font-display text-base font-bold text-[#14161A] dark:text-[#F3F5F8]">
            You are the first member here
          </p>
          <p className="text-sm text-[#8C939D] dark:text-[#8F99A8] mt-1">
            As real users sign in to Globon, they will appear here so you can follow, message, and manage roles.
          </p>
        </div>
      ) : (
        others.map((person) => {
          const following = followingIds.has(person.uid);
          const roleLabel = formatRoleLabel(person.role);
          return (
            <div
              key={person.uid}
              className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[24px] p-4 globon-card-shadow flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => onSelectAuthor(person.uid, person.username)}
                className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 ring-2 ring-[#F5F6F8] dark:ring-[#262F3D]">
                  <MediaImage
                    src={person.avatarUrl}
                    kind={person.avatarKind}
                    alt={person.displayName}
                    avatarName={person.displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display text-[15px] font-bold text-[#14161A] dark:text-[#F3F5F8] truncate">
                      {person.displayName}
                    </span>
                    {roleLabel && (
                      <span className="text-[11px] font-semibold text-[#1FB982] dark:text-[#30E3A9] shrink-0">
                        · {roleLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#8C939D] dark:text-[#8F99A8] truncate">
                    @{person.username} · {formatCompactCount(person.followersCount)} followers
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {viewerIsOwner && person.role !== 'owner' && (
                  <button
                    type="button"
                    onClick={() => onToggleAdminRole(person, person.role !== 'admin')}
                    title={person.role === 'admin' ? 'Revoke Admin' : 'Make Admin'}
                    className={`h-10 px-3 rounded-full text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      person.role === 'admin'
                        ? 'bg-[#14161A] dark:bg-[#F3F5F8] text-white dark:text-[#14161A] hover:bg-[#262A32]'
                        : 'bg-[#F5F6F8] dark:bg-[#1E2531] text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/20'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {person.role === 'admin' ? 'Admin' : 'Promote'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleFollow(person)}
                  className={`h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                    following
                      ? 'bg-[#F5F6F8] dark:bg-[#1E2531] text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#EAECEF] dark:hover:bg-[#262F3D]'
                      : 'bg-[#1AD99B] text-[#14161A] hover:bg-[#14C58C]'
                  }`}
                >
                  {following ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      Following
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      Follow
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
