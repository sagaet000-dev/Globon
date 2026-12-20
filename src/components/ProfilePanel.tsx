import React, { useState } from 'react';
import {
  AtSign,
  ChevronDown,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Shield,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  GlobonComment,
  GlobonPost,
  GlobonProfile,
  GlobonStory,
  MediaKind,
  ProfileTab,
} from '../types';
import { formatCompactCount, formatRoleLabel } from '../utils/formatters';
import { MediaImage } from './MediaImage';
import { StoryStrip } from './StoryStrip';
import { PostCard } from './PostCard';

interface ProfilePanelProps {
  profile: GlobonProfile;
  allProfiles: GlobonProfile[];
  isOwnProfile: boolean;
  viewerIsOwner: boolean;
  viewerIsAdmin: boolean;
  isFollowing: boolean;
  stories: GlobonStory[];
  posts: GlobonPost[];
  mentionPosts: GlobonPost[];
  likedPostIds: Set<string>;
  savedPostIds: Set<string>;
  commentsByPost: Record<string, GlobonComment[]>;
  currentUserId: string;
  onEditProfile: () => void;
  onToggleFollow: (profile: GlobonProfile) => void;
  onToggleAdminRole: (profile: GlobonProfile, makeAdmin: boolean) => void;
  onAddStory: () => void;
  onOpenStory: (story: GlobonStory) => void;
  onOpenMenu: () => void;
  onSignOut: () => void;
  onReturnToOwnProfile: () => void;
  onMessageProfile: (profile: GlobonProfile) => void;
  onToggleLike: (post: GlobonPost) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (post: GlobonPost, text: string) => Promise<void>;
  onDeletePost: (post: GlobonPost) => void;
  onSelectAuthor: (authorId: string, username: string) => void;
  onSelectMention: (username: string) => void;
  onOpenLightbox: (items: { url: string; kind: MediaKind }[], startIndex: number) => void;
  onShare: (post: GlobonPost) => void;
}

export const ProfilePanel: React.FC<ProfilePanelProps> = ({
  profile,
  allProfiles,
  isOwnProfile,
  viewerIsOwner,
  viewerIsAdmin,
  isFollowing,
  stories,
  posts,
  mentionPosts,
  likedPostIds,
  savedPostIds,
  commentsByPost,
  currentUserId,
  onEditProfile,
  onToggleFollow,
  onToggleAdminRole,
  onAddStory,
  onOpenStory,
  onOpenMenu,
  onSignOut,
  onReturnToOwnProfile,
  onMessageProfile,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onSelectAuthor,
  onSelectMention,
  onOpenLightbox,
  onShare,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('post');
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const firstName = profile.displayName.split(' ')[0] || profile.displayName;
  const visiblePosts = activeTab === 'post' ? posts : mentionPosts;
  const roleLabel = formatRoleLabel(profile.role);

  return (
    <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[32px] lg:rounded-[34px] overflow-hidden globon-card-shadow flex flex-col">
      {/* Mint Gradient Profile Header */}
      <div className="globon-mint-wash-profile px-5 pt-5 pb-6">
        <div className="flex items-center justify-between gap-3 relative">
          <button
            type="button"
            onClick={() => setShowAccountMenu((prev) => !prev)}
            className="min-h-[44px] flex items-center gap-1.5 font-display text-[17px] font-bold text-[#14161A] dark:text-[#F3F5F8] hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="truncate max-w-[160px]">{firstName}</span>
            <ChevronDown className="w-4 h-4 text-[#14161A] dark:text-[#F3F5F8] shrink-0" />
          </button>

          {showAccountMenu && (
            <div className="absolute left-0 top-12 z-30 w-56 bg-white dark:bg-[#1A212C] rounded-2xl p-2 globon-dock-shadow border border-[#EEF0F3] dark:border-white/[0.08] animate-globon-in">
              {!isOwnProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAccountMenu(false);
                    onReturnToOwnProfile();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-left text-sm font-medium text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Back to my profile
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowAccountMenu(false);
                  onSignOut();
                }}
                className="w-full px-3 py-2.5 rounded-xl text-left text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Log out
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={onEditProfile}
                className="h-10 px-5 rounded-full bg-white dark:bg-[#1C232E] dark:border dark:border-white/[0.1] text-[#14161A] dark:text-[#F3F5F8] font-display text-[13.5px] font-bold shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-[#FAFAFB] dark:hover:bg-[#232C3A] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                Edit
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {viewerIsOwner && profile.role !== 'owner' && (
                  <button
                    type="button"
                    onClick={() => onToggleAdminRole(profile, profile.role !== 'admin')}
                    className={`h-10 px-3.5 rounded-full font-display text-xs font-bold shadow-[0_4px_14px_rgba(15,23,42,0.06)] flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                      profile.role === 'admin'
                        ? 'bg-[#14161A] dark:bg-[#F3F5F8] text-white dark:text-[#14161A] hover:bg-[#262A32]'
                        : 'bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#E8FDF5] dark:hover:bg-[#232C3A]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {profile.role === 'admin' ? 'Revoke Admin' : 'Make Admin'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onMessageProfile(profile)}
                  aria-label={`Message ${profile.displayName}`}
                  className="w-10 h-10 rounded-full bg-white dark:bg-[#1C232E] dark:border dark:border-white/[0.1] text-[#14161A] dark:text-[#F3F5F8] shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-[#FAFAFB] dark:hover:bg-[#232C3A] flex items-center justify-center cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFollow(profile)}
                  className={`h-10 px-4 rounded-full font-display text-[13px] font-bold shadow-[0_4px_14px_rgba(15,23,42,0.06)] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isFollowing
                      ? 'bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-[#232C3A]'
                      : 'bg-[#1AD99B] text-[#14161A] hover:bg-[#14C58C]'
                  }`}
                >
                  {isFollowing ? (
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
            )}

            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="w-10 h-10 rounded-full flex flex-col items-center justify-center gap-[5px] hover:bg-white/50 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <span className="w-[18px] h-[2px] rounded-full bg-[#14161A] dark:bg-[#F3F5F8]" />
              <span className="w-[18px] h-[2px] rounded-full bg-[#14161A] dark:bg-[#F3F5F8]" />
            </button>
          </div>
        </div>

        {/* Centered Large Circular Photo or Video PP + Name + Handle + Role */}
        <div className="mt-5 flex flex-col items-center text-center">
          <div className="w-[108px] h-[108px] rounded-full overflow-hidden ring-4 ring-white dark:ring-[#1F2733] shadow-[0_10px_28px_rgba(15,23,42,0.09)] bg-white dark:bg-[#1C232E]">
            <MediaImage
              src={profile.avatarUrl}
              kind={profile.avatarKind}
              alt={profile.displayName}
              avatarName={profile.displayName}
              className="w-full h-full object-cover"
            />
          </div>

          <h2 className="mt-4 font-display text-[22px] font-bold tracking-[-0.02em] text-[#14161A] dark:text-[#F3F5F8] leading-tight">
            {profile.displayName}
          </h2>
          <div className="mt-1 flex items-center justify-center gap-1.5 text-[14px] font-medium text-[#8C939D] dark:text-[#8F99A8]">
            <span>@{profile.username}</span>
            {roleLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#1FB982] dark:text-[#30E3A9] font-semibold">{roleLabel}</span>
              </>
            )}
          </div>
          {profile.bio && (
            <p className="mt-2 text-[13px] text-[#6B7280] dark:text-[#B4BDCB] max-w-[30ch] leading-relaxed">
              {profile.bio}
            </p>
          )}
        </div>
      </div>

      {/* 3-Column Stats Bar: Post | Follower | Following */}
      <div className="px-6">
        <div className="grid grid-cols-3 py-4 border-y border-[#EEF0F3] dark:border-white/[0.07] text-center">
          <div>
            <div className="font-display text-[17px] font-bold text-[#14161A] dark:text-[#F3F5F8] tabular-nums">
              {formatCompactCount(profile.postsCount)}
            </div>
            <div className="text-[12.5px] text-[#8C939D] dark:text-[#8F99A8] mt-0.5">Post</div>
          </div>
          <div>
            <div className="font-display text-[17px] font-bold text-[#14161A] dark:text-[#F3F5F8] tabular-nums">
              {formatCompactCount(profile.followersCount)}
            </div>
            <div className="text-[12.5px] text-[#8C939D] dark:text-[#8F99A8] mt-0.5">Follower</div>
          </div>
          <div>
            <div className="font-display text-[17px] font-bold text-[#14161A] dark:text-[#F3F5F8] tabular-nums">
              {formatCompactCount(profile.followingCount)}
            </div>
            <div className="text-[12.5px] text-[#8C939D] dark:text-[#8F99A8] mt-0.5">Following</div>
          </div>
        </div>
      </div>

      {/* Add Story + Highlight Stories Strip */}
      <div className="px-5 py-4">
        <StoryStrip
          currentAvatar={profile.avatarUrl}
          currentAvatarKind={profile.avatarKind}
          currentDisplayName={profile.displayName}
          firstCardLabel="Add Story"
          stories={stories}
          showAuthorBadge={false}
          onAddStory={onAddStory}
          onOpenStory={onOpenStory}
        />
      </div>

      {/* Post / Mention Segmented Tabs */}
      <div className="grid grid-cols-2 border-b border-[#EEF0F3] dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => setActiveTab('post')}
          className={`min-h-[48px] flex items-center justify-center gap-2 text-[14.5px] font-semibold transition-colors relative cursor-pointer ${
            activeTab === 'post'
              ? 'text-[#14161A] dark:text-[#F3F5F8]'
              : 'text-[#8C939D] dark:text-[#8F99A8] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
          }`}
        >
          <LayoutGrid className="w-[17px] h-[17px]" />
          <span>Post</span>
          {activeTab === 'post' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#14161A] dark:bg-[#1AD99B] rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('mention')}
          className={`min-h-[48px] flex items-center justify-center gap-2 text-[14.5px] font-semibold transition-colors relative cursor-pointer ${
            activeTab === 'mention'
              ? 'text-[#14161A] dark:text-[#F3F5F8]'
              : 'text-[#8C939D] dark:text-[#8F99A8] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
          }`}
        >
          <AtSign className="w-[17px] h-[17px]" />
          <span>Mention</span>
          {activeTab === 'mention' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#14161A] dark:bg-[#1AD99B] rounded-full" />
          )}
        </button>
      </div>

      {/* Profile Feed Posts */}
      <div className="bg-[#F5F6F8] dark:bg-[#0E1218] p-4 space-y-4 flex-1">
        {visiblePosts.length === 0 ? (
          <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[24px] p-8 text-center">
            <p className="font-display text-sm font-semibold text-[#14161A] dark:text-[#F3F5F8]">
              {activeTab === 'post' ? 'No posts yet' : 'No mentions yet'}
            </p>
            <p className="text-xs text-[#8C939D] dark:text-[#8F99A8] mt-1">
              {activeTab === 'post'
                ? 'Tap the mint + button to upload your own photos or videos.'
                : `Posts mentioning @${profile.username} will appear here.`}
            </p>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const author = allProfiles.find((p) => p.uid === post.authorId);
            return (
              <PostCard
                key={post.id}
                post={post}
                authorRole={author?.role}
                authorAvatarKind={author?.avatarKind}
                compact
                isLiked={likedPostIds.has(post.id)}
                isSaved={savedPostIds.has(post.id)}
                canDelete={post.authorId === currentUserId || viewerIsAdmin}
                comments={commentsByPost[post.id] || []}
                onToggleLike={onToggleLike}
                onToggleSave={onToggleSave}
                onAddComment={onAddComment}
                onDeletePost={onDeletePost}
                onSelectAuthor={onSelectAuthor}
                onSelectMention={onSelectMention}
                onOpenLightbox={onOpenLightbox}
                onShare={onShare}
              />
            );
          })
        )}
      </div>
    </div>
  );
};
