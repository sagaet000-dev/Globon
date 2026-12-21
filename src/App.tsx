import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  LogOut,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Plus,
  Sun,
} from 'lucide-react';
import { useGlobonStore } from './hooks/useGlobonStore';
import { useTheme } from './hooks/useTheme';
import { FeedFilterTab, GlobonProfile, GlobonStory, MainNavTab, MediaKind } from './types';
import { MediaImage } from './components/MediaImage';
import { StoryStrip } from './components/StoryStrip';
import { PostCard } from './components/PostCard';
import { FloatingDock } from './components/FloatingDock';
import { ProfilePanel } from './components/ProfilePanel';
import { ComposerModal } from './components/ComposerModal';
import { EditProfileModal } from './components/EditProfileModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import {
  LightboxModal,
  MenuDrawer,
  MessagesDrawer,
  NotificationsDrawer,
} from './components/ActivityDrawers';
import { ExploreView, MomentsView, PeopleView } from './components/SecondaryViews';
import {
  LoggedOutPage,
  LoginPage,
  LogoutConfirmPage,
} from './components/AuthPages';
import { SupabaseSetupCard } from './components/SupabaseSetupCard';

export default function App() {
  const store = useGlobonStore();
  const { isDark, toggleTheme } = useTheme();

  const [navTab, setNavTab] = useState<MainNavTab>('home');
  const [feedFilter, setFeedFilter] = useState<FeedFilterTab>('discover');
  const [sortMode, setSortMode] = useState<'recent' | 'popular'>('recent');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  // Dedicated Auth Page states
  const [showLogoutPage, setShowLogoutPage] = useState(false);
  const [justLoggedOut, setJustLoggedOut] = useState(false);

  // Mobile profile overlay vs desktop side-by-side companion profile
  const [mobileShowProfile, setMobileShowProfile] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Modals & Drawers
  const [composerMode, setComposerMode] = useState<'post' | 'story' | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [messagesPeerId, setMessagesPeerId] = useState<string | null | undefined>(undefined);
  const [showMenu, setShowMenu] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<{
    items: { url: string; kind: MediaKind }[];
    index: number;
  } | null>(null);

  const activeProfile: GlobonProfile | null = useMemo(() => {
    if (!store.currentProfile) return null;
    if (selectedProfileId) {
      const match = store.allProfiles.find((p) => p.uid === selectedProfileId);
      if (match) return match;
    }
    return store.currentProfile;
  }, [selectedProfileId, store.allProfiles, store.currentProfile]);

  const unreadNotificationsCount = useMemo(
    () => store.allNotifications.filter((n) => !n.read).length,
    [store.allNotifications]
  );

  // Filtered & sorted main feed
  const feedPosts = useMemo(() => {
    if (!store.currentProfile) return [];
    let list = [...store.allPosts];
    if (showSavedOnly) {
      list = list.filter((p) => store.savedPostIds.has(p.id));
    } else if (feedFilter === 'following') {
      list = list.filter(
        (p) =>
          p.authorId === store.currentProfile!.uid ||
          store.followingIds.has(p.authorId)
      );
    }
    if (sortMode === 'popular') {
      list.sort((a, b) => b.likesCount - a.likesCount);
    } else {
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }
    return list;
  }, [
    store.allPosts,
    store.savedPostIds,
    store.followingIds,
    store.currentProfile,
    showSavedOnly,
    feedFilter,
    sortMode,
  ]);

  const profilePosts = useMemo(() => {
    if (!activeProfile) return [];
    return store.allPosts.filter((p) => p.authorId === activeProfile.uid);
  }, [store.allPosts, activeProfile]);

  const profileMentionPosts = useMemo(() => {
    if (!activeProfile) return [];
    const handleLower = activeProfile.username.toLowerCase();
    return store.allPosts.filter(
      (p) =>
        p.mentions.some((m) => m.toLowerCase() === handleLower) ||
        p.content.toLowerCase().includes(`@${handleLower}`)
    );
  }, [store.allPosts, activeProfile]);

  // 1. Initial Firebase Auth Boot Screen
  if (!store.authReady) {
    return (
      <div className="min-h-screen globon-mint-wash-feed flex items-center justify-center p-6">
        <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-[28px] px-8 py-6 globon-card-shadow flex items-center gap-3.5">
          <div className="w-5 h-5 rounded-full border-2 border-[#1AD99B] border-t-transparent animate-spin" />
          <span className="font-display text-base font-bold text-[#14161A] dark:text-[#F3F5F8]">
            Loading Globon...
          </span>
        </div>
      </div>
    );
  }

  // 2. Signed-Out Confirmation Page
  if (!store.user && justLoggedOut) {
    return (
      <LoggedOutPage
        loading={store.authBusy}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSignInAgain={async () => {
          const ok = await store.handleSignInWithGoogle();
          if (ok) setJustLoggedOut(false);
        }}
        onGoToLogin={() => setJustLoggedOut(false)}
      />
    );
  }

  // 3. Dedicated Production Login Page
  if (!store.user || !store.currentProfile || !activeProfile) {
    return (
      <LoginPage
        loading={store.authBusy}
        error={store.authError}
        notice={store.authNotice}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSignInWithEmail={async (email, password) => {
          const ok = await store.handleSignInWithEmail(email, password);
          if (ok) {
            setJustLoggedOut(false);
            setShowLogoutPage(false);
          }
        }}
        onSignUpWithEmail={async (email, password, displayName) => {
          const ok = await store.handleSignUpWithEmail(email, password, displayName);
          if (ok) {
            setJustLoggedOut(false);
            setShowLogoutPage(false);
          }
        }}
        onSignInWithGoogle={async () => {
          const ok = await store.handleSignInWithGoogle();
          if (ok) {
            setJustLoggedOut(false);
            setShowLogoutPage(false);
          }
        }}
      />
    );
  }

  // 3.5 One-time Supabase SQL Schema Setup Prompt (if tables not created yet)
  if (store.needsSchemaSetup) {
    return (
      <SupabaseSetupCard
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onRecheck={store.recheckSchemaSetup}
        onSignOut={() => void store.handleSignOut()}
      />
    );
  }

  // 4. Dedicated Logout Confirmation Page
  if (showLogoutPage) {
    return (
      <LogoutConfirmPage
        profile={store.currentProfile}
        userEmail={store.user.email ?? null}
        loading={store.authBusy}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onCancel={() => setShowLogoutPage(false)}
        onConfirmLogout={async () => {
          const ok = await store.handleSignOut();
          if (ok) {
            setShowLogoutPage(false);
            setJustLoggedOut(true);
            setSelectedProfileId(null);
            setMobileShowProfile(false);
          }
        }}
      />
    );
  }

  const isOwnProfile = activeProfile.uid === store.currentProfile.uid;

  const openProfileByAuthor = (authorId: string, username?: string) => {
    const byId = store.allProfiles.find((p) => p.uid === authorId);
    if (byId) {
      setSelectedProfileId(byId.uid);
      setMobileShowProfile(true);
      return;
    }
    if (username) {
      const byHandle = store.allProfiles.find(
        (p) => p.username.toLowerCase() === username.toLowerCase()
      );
      if (byHandle) {
        setSelectedProfileId(byHandle.uid);
        setMobileShowProfile(true);
      }
    }
  };

  const openProfileByMention = (username: string) => {
    const match = store.allProfiles.find(
      (p) => p.username.toLowerCase() === username.toLowerCase()
    );
    if (match) {
      setSelectedProfileId(match.uid);
      setMobileShowProfile(true);
    }
  };

  const openStory = (story: GlobonStory) => {
    const idx = store.allStories.findIndex((s) => s.id === story.id);
    if (idx !== -1) setActiveStoryIndex(idx);
  };

  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#090B0E] lg:py-7 lg:px-6 flex justify-center transition-colors duration-200">
      <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_minmax(0,440px)] gap-7 items-start justify-center">
        {/* LEFT COLUMN: Globon Main Feed / Explore / Moments / People */}
        <section
          aria-label="Globon feed"
          className={`${
            mobileShowProfile ? 'hidden lg:flex' : 'flex'
          } flex-col min-h-screen lg:min-h-[820px] globon-mint-wash-feed lg:rounded-[34px] lg:globon-card-shadow dark:lg:border dark:lg:border-white/[0.06] relative overflow-x-clip`}
        >
          {/* Top Mint Header Bar */}
          <header className="px-5 pt-5 pb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNotifications(true)}
                aria-label={`Notifications (${unreadNotificationsCount} unread)`}
                className="h-11 px-4 rounded-full bg-white dark:bg-[#171D26] dark:border dark:border-white/[0.08] shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-[#FAFAFB] dark:hover:bg-[#1E2531] active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px] fill-[#14161A] text-[#14161A] dark:fill-[#F3F5F8] dark:text-[#F3F5F8]" />
                <span className="font-display text-[15px] font-bold text-[#14161A] dark:text-[#F3F5F8] tabular-nums">
                  {unreadNotificationsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMessagesPeerId(null)}
                aria-label="Direct messages"
                className="w-11 h-11 rounded-full bg-white dark:bg-[#171D26] dark:border dark:border-white/[0.08] shadow-[0_4px_14px_rgba(15,23,42,0.06)] hover:bg-[#FAFAFB] dark:hover:bg-[#1E2531] active:scale-95 transition-all flex items-center justify-center text-[#9BA2AE] dark:text-[#9AA4B2] hover:text-[#14161A] dark:hover:text-[#F3F5F8] cursor-pointer"
              >
                <MessageCircle className="w-[19px] h-[19px] fill-[#C7CDD6] text-[#C7CDD6] dark:fill-[#7F8A9B] dark:text-[#7F8A9B]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setNavTab('home');
                setShowSavedOnly(false);
                setMobileShowProfile(false);
              }}
              className="font-display text-[17px] font-extrabold tracking-[-0.03em] text-[#14161A] dark:text-[#F3F5F8] whitespace-nowrap cursor-pointer"
            >
              Globon
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Light mode' : 'Dark mode'}
                className="w-10 h-10 rounded-full bg-white/85 dark:bg-[#171D26] dark:border dark:border-white/[0.08] hover:bg-white dark:hover:bg-[#1E2531] text-[#6B7280] dark:text-[#F3F5F8] hover:text-[#14161A] shadow-[0_4px_14px_rgba(15,23,42,0.05)] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-[#1AD99B]" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowLogoutPage(true)}
                aria-label="Log out"
                title="Log out"
                className="w-10 h-10 rounded-full bg-white/85 dark:bg-[#171D26] dark:border dark:border-white/[0.08] hover:bg-white dark:hover:bg-[#1E2531] text-[#6B7280] dark:text-[#9AA4B2] hover:text-[#14161A] dark:hover:text-[#F3F5F8] shadow-[0_4px_14px_rgba(15,23,42,0.05)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedProfileId(store.currentProfile!.uid);
                  setMobileShowProfile(true);
                }}
                aria-label="Open your Globon profile"
                className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-white dark:ring-[#263140] shadow-[0_4px_14px_rgba(15,23,42,0.08)] hover:scale-105 transition-transform shrink-0 cursor-pointer"
              >
                <MediaImage
                  src={store.currentProfile.avatarUrl}
                  kind={store.currentProfile.avatarKind}
                  alt={store.currentProfile.displayName}
                  avatarName={store.currentProfile.displayName}
                  className="w-full h-full object-cover"
                />
              </button>
            </div>
          </header>

          {/* Feed Body */}
          <main className="px-5 pt-2 pb-28 lg:pb-6 flex-1">
            {navTab === 'home' && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => {
                        setFeedFilter('discover');
                        setShowSavedOnly(false);
                      }}
                      className={`min-h-[40px] font-display text-[17px] font-bold tracking-[-0.01em] transition-colors cursor-pointer whitespace-nowrap ${
                        feedFilter === 'discover' && !showSavedOnly
                          ? 'text-[#14161A] dark:text-[#F3F5F8]'
                          : 'text-[#8C939D] dark:text-[#7F8A9B] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
                      }`}
                    >
                      Discover
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedFilter('following');
                        setShowSavedOnly(false);
                      }}
                      className={`min-h-[40px] font-display text-[17px] font-bold tracking-[-0.01em] transition-colors cursor-pointer whitespace-nowrap ${
                        feedFilter === 'following' && !showSavedOnly
                          ? 'text-[#14161A] dark:text-[#F3F5F8]'
                          : 'text-[#8C939D] dark:text-[#7F8A9B] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
                      }`}
                    >
                      Following
                    </button>
                  </div>

                  {showSavedOnly && (
                    <button
                      type="button"
                      onClick={() => setShowSavedOnly(false)}
                      className="text-xs font-semibold text-[#1FB982] dark:text-[#30E3A9] hover:underline cursor-pointer"
                    >
                      Saved · Clear
                    </button>
                  )}
                </div>

                {/* Horizontal Story Strip */}
                <StoryStrip
                  currentAvatar={store.currentProfile.avatarUrl}
                  currentAvatarKind={store.currentProfile.avatarKind}
                  currentDisplayName={store.currentProfile.displayName}
                  firstCardLabel="Your Story"
                  stories={store.allStories}
                  showAuthorBadge
                  onAddStory={() => setComposerMode('story')}
                  onOpenStory={openStory}
                />

                {/* Recently Post Section Header + Sort Menu */}
                <div className="mt-6 mb-3.5 flex items-center justify-between relative">
                  <h2 className="text-[14.5px] font-medium text-[#8C939D] dark:text-[#8F99A8]">
                    {showSavedOnly
                      ? 'Saved Posts'
                      : sortMode === 'popular'
                      ? 'Popular Posts'
                      : 'Recently Post'}
                  </h2>

                  <button
                    type="button"
                    onClick={() => setShowSortMenu((prev) => !prev)}
                    aria-label="Feed sort options"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#8C939D] dark:text-[#8F99A8] hover:text-[#14161A] dark:hover:text-[#F3F5F8] hover:bg-white/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>

                  {showSortMenu && (
                    <div className="absolute right-0 top-10 z-30 w-44 bg-white dark:bg-[#1A212C] rounded-2xl p-1.5 globon-dock-shadow border border-[#EEF0F3] dark:border-white/[0.08] animate-globon-in">
                      <button
                        type="button"
                        onClick={() => {
                          setSortMode('recent');
                          setShowSavedOnly(false);
                          setShowSortMenu(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                          sortMode === 'recent' && !showSavedOnly
                            ? 'bg-[#E8FDF5] dark:bg-[#1AD99B]/15 text-[#14161A] dark:text-[#30E3A9]'
                            : 'text-[#6B7280] dark:text-[#B4BDCB] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        Recently Posted
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSortMode('popular');
                          setShowSavedOnly(false);
                          setShowSortMenu(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                          sortMode === 'popular' && !showSavedOnly
                            ? 'bg-[#E8FDF5] dark:bg-[#1AD99B]/15 text-[#14161A] dark:text-[#30E3A9]'
                            : 'text-[#6B7280] dark:text-[#B4BDCB] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        Most Liked
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSavedOnly(true);
                          setShowSortMenu(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                          showSavedOnly
                            ? 'bg-[#E8FDF5] dark:bg-[#1AD99B]/15 text-[#14161A] dark:text-[#30E3A9]'
                            : 'text-[#6B7280] dark:text-[#B4BDCB] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        Saved Collection
                      </button>
                    </div>
                  )}
                </div>

                {/* Feed Posts List */}
                <div className="space-y-4">
                  {feedPosts.length === 0 ? (
                    <div className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[28px] p-8 text-center globon-card-shadow">
                      <p className="font-display text-base font-bold text-[#14161A] dark:text-[#F3F5F8]">
                        {showSavedOnly
                          ? 'No saved posts yet'
                          : feedFilter === 'following'
                          ? 'Your Following feed is quiet'
                          : 'Welcome to Globon'}
                      </p>
                      <p className="text-sm text-[#8C939D] dark:text-[#8F99A8] mt-1.5 max-w-[34ch] mx-auto leading-relaxed">
                        {showSavedOnly
                          ? 'Bookmark posts you want to revisit and they will be saved here.'
                          : feedFilter === 'following'
                          ? 'Follow people in the People tab or upload a post to fill your feed.'
                          : 'Upload your own photos or videos to share your first post on Globon.'}
                      </p>
                      {!showSavedOnly && (
                        <button
                          type="button"
                          onClick={() => setComposerMode('post')}
                          className="mt-5 h-11 px-6 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] text-[#14161A] font-display text-sm font-bold inline-flex items-center gap-2 globon-fab-shadow transition-all cursor-pointer"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                          Upload first post
                        </button>
                      )}
                    </div>
                  ) : (
                    feedPosts.map((post) => {
                      const author = store.allProfiles.find((p) => p.uid === post.authorId);
                      return (
                        <PostCard
                          key={post.id}
                          post={post}
                          authorRole={author?.role}
                          authorAvatarKind={author?.avatarKind}
                          isLiked={store.likedPostIds.has(post.id)}
                          isSaved={store.savedPostIds.has(post.id)}
                          canDelete={
                            post.authorId === store.currentProfile!.uid || store.isAdmin
                          }
                          comments={store.commentsByPost[post.id] || []}
                          onToggleLike={store.toggleLike}
                          onToggleSave={store.toggleSavePost}
                          onAddComment={store.addComment}
                          onDeletePost={store.deletePost}
                          onSelectAuthor={openProfileByAuthor}
                          onSelectMention={openProfileByMention}
                          onOpenLightbox={(items, index) => setLightbox({ items, index })}
                          onShare={store.sharePost}
                        />
                      );
                    })
                  )}
                </div>
              </>
            )}

            {navTab === 'explore' && (
              <ExploreView
                posts={store.allPosts}
                profiles={store.allProfiles}
                onSelectAuthor={openProfileByAuthor}
                onOpenLightbox={(items, index) => setLightbox({ items, index })}
              />
            )}

            {navTab === 'moments' && (
              <MomentsView
                stories={store.allStories}
                onOpenStory={openStory}
                onSelectAuthor={openProfileByAuthor}
                onAddStory={() => setComposerMode('story')}
              />
            )}

            {navTab === 'people' && (
              <PeopleView
                profiles={store.allProfiles}
                currentUserId={store.currentProfile.uid}
                viewerIsOwner={store.isOwner}
                followingIds={store.followingIds}
                onToggleFollow={store.toggleFollow}
                onToggleAdminRole={store.setMemberAdminRole}
                onSelectAuthor={openProfileByAuthor}
              />
            )}
          </main>

          <FloatingDock
            activeTab={navTab}
            onSelectTab={(tab) => {
              setNavTab(tab);
              setMobileShowProfile(false);
            }}
            onOpenComposer={() => setComposerMode('post')}
          />
        </section>

        {/* RIGHT COLUMN: Globon Profile View */}
        <aside
          aria-label="Globon profile"
          className={`${
            mobileShowProfile ? 'block' : 'hidden lg:block'
          } lg:sticky lg:top-7`}
        >
          <div className="lg:hidden px-4 pt-3 pb-2 bg-[#F5F6F8] dark:bg-[#090B0E] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileShowProfile(false)}
              className="min-h-[44px] px-3 rounded-full bg-white dark:bg-[#171D26] text-[#14161A] dark:text-[#F3F5F8] text-sm font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Feed
            </button>
            <span className="font-display text-sm font-bold text-[#14161A] dark:text-[#F3F5F8]">Globon</span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#171D26] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#1AD99B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <ProfilePanel
            profile={activeProfile}
            allProfiles={store.allProfiles}
            isOwnProfile={isOwnProfile}
            viewerIsOwner={store.isOwner}
            viewerIsAdmin={store.isAdmin}
            isFollowing={store.followingIds.has(activeProfile.uid)}
            stories={store.allStories.filter((s) => s.authorId === activeProfile.uid)}
            posts={profilePosts}
            mentionPosts={profileMentionPosts}
            likedPostIds={store.likedPostIds}
            savedPostIds={store.savedPostIds}
            commentsByPost={store.commentsByPost}
            currentUserId={store.currentProfile.uid}
            onEditProfile={() => setShowEditProfile(true)}
            onToggleFollow={store.toggleFollow}
            onToggleAdminRole={store.setMemberAdminRole}
            onAddStory={() => setComposerMode('story')}
            onOpenStory={openStory}
            onOpenMenu={() => setShowMenu(true)}
            onSignOut={() => setShowLogoutPage(true)}
            onReturnToOwnProfile={() => setSelectedProfileId(store.currentProfile!.uid)}
            onMessageProfile={(p) => setMessagesPeerId(p.uid)}
            onToggleLike={store.toggleLike}
            onToggleSave={store.toggleSavePost}
            onAddComment={store.addComment}
            onDeletePost={store.deletePost}
            onSelectAuthor={openProfileByAuthor}
            onSelectMention={openProfileByMention}
            onOpenLightbox={(items, index) => setLightbox({ items, index })}
            onShare={store.sharePost}
          />
        </aside>
      </div>

      {/* Interactive Modals & Drawers */}
      {composerMode && (
        <ComposerModal
          initialMode={composerMode}
          onClose={() => setComposerMode(null)}
          onPublishPost={store.publishPost}
          onPublishStory={store.publishStory}
        />
      )}

      {showEditProfile && (
        <EditProfileModal
          profile={store.currentProfile}
          onClose={() => setShowEditProfile(false)}
          onSave={store.updateProfile}
        />
      )}

      {activeStoryIndex !== null && (
        <StoryViewerModal
          stories={store.allStories}
          initialIndex={activeStoryIndex}
          currentUserId={store.currentProfile.uid}
          isAdmin={store.isAdmin}
          onDeleteStory={store.deleteStory}
          onClose={() => setActiveStoryIndex(null)}
          onSelectAuthor={openProfileByAuthor}
        />
      )}

      {showNotifications && (
        <NotificationsDrawer
          notifications={store.allNotifications}
          onClose={() => setShowNotifications(false)}
          onMarkAllRead={store.markAllNotificationsRead}
          onSelectActor={(actorId) => openProfileByAuthor(actorId)}
        />
      )}

      {messagesPeerId !== undefined && (
        <MessagesDrawer
          profiles={store.allProfiles}
          messages={store.allMessages}
          currentUserId={store.currentProfile.uid}
          initialPeerId={messagesPeerId}
          onClose={() => setMessagesPeerId(undefined)}
          onSendMessage={store.sendMessage}
        />
      )}

      {lightbox && (
        <LightboxModal
          items={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}

      {showMenu && (
        <MenuDrawer
          userEmail={store.user.email ?? null}
          role={store.currentProfile.role}
          savedCount={store.savedPostIds.size}
          showSavedOnly={showSavedOnly}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onToggleSavedOnly={() => setShowSavedOnly((prev) => !prev)}
          onMigrateFirebase={store.isOwner ? store.migrateFromLegacyFirebase : undefined}
          onSignOut={() => setShowLogoutPage(true)}
          onClose={() => setShowMenu(false)}
        />
      )}

      {/* Clean Floating Toast Feedback */}
      {store.toast && (
        <div
          role="status"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#14161A] dark:bg-[#1AD99B] text-white dark:text-[#0E1318] text-xs font-semibold shadow-xl animate-globon-in whitespace-nowrap"
        >
          {store.toast}
        </div>
      )}
    </div>
  );
}
