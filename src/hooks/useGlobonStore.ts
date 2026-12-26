import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSchemaMissingError, supabase } from '../supabase';
import {
  GlobonComment,
  GlobonMessage,
  GlobonNotification,
  GlobonPost,
  GlobonProfile,
  GlobonStory,
  MediaKind,
  OWNER_EMAIL,
  OWNER_USERNAME,
  SCHEMA_LIMITS,
  UserRole,
} from '../types';
import {
  FirebaseMigrationSummary,
  migrateLegacyFirebaseToSupabase,
} from '../utils/firebaseMigration';

function toMillis(val: unknown): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeFilterId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_.]{2,30})/g) || [];
  const unique = Array.from(new Set(matches.map((m) => m.slice(1))));
  return unique.slice(0, SCHEMA_LIMITS.POST_MENTIONS_MAX);
}

function sanitizeUsername(raw: string, fallbackUid: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, SCHEMA_LIMITS.USERNAME_MAX);
  if (base.length >= SCHEMA_LIMITS.USERNAME_MIN && SCHEMA_LIMITS.USERNAME_PATTERN.test(base)) {
    return base;
  }
  return `user_${fallbackUid.slice(0, 8).replace(/[^a-zA-Z0-9]/g, '')}`;
}

function normalizeRole(val: unknown): UserRole {
  if (val === 'owner' || val === 'admin') return val;
  return 'member';
}

function normalizeMediaKind(val: unknown): MediaKind {
  return val === 'video' ? 'video' : 'image';
}

function mapProfileRow(row: Record<string, unknown>): GlobonProfile {
  return {
    uid: String(row.uid || ''),
    displayName: String(row.display_name || 'Globon Member'),
    username: String(row.username || 'member'),
    bio: String(row.bio || ''),
    avatarUrl: String(row.avatar_url || ''),
    avatarKind: normalizeMediaKind(row.avatar_kind),
    role: normalizeRole(row.role),
    postsCount: Number(row.posts_count || 0),
    followersCount: Number(row.followers_count || 0),
    followingCount: Number(row.following_count || 0),
    isPublic: Boolean(row.is_public ?? true),
  };
}

function mapPostRow(row: Record<string, unknown>): GlobonPost {
  const images = Array.isArray(row.images) ? row.images.map(String) : [];
  const rawKinds = Array.isArray(row.media_kinds) ? row.media_kinds : [];
  const mediaKinds: MediaKind[] = images.map((_, idx) => normalizeMediaKind(rawKinds[idx]));
  return {
    id: String(row.id || ''),
    authorId: String(row.author_id || ''),
    authorName: String(row.author_name || 'Globon Member'),
    authorUsername: String(row.author_username || 'member'),
    authorAvatar: String(row.author_avatar || ''),
    community: String(row.community || 'globon'),
    content: String(row.content || ''),
    mentions: Array.isArray(row.mentions) ? row.mentions.map(String) : [],
    images,
    mediaKinds,
    visibility: 'public',
    likesCount: Number(row.likes_count || 0),
    commentsCount: Number(row.comments_count || 0),
    createdAtMs: toMillis(row.created_at),
  };
}

function mapStoryRow(row: Record<string, unknown>): GlobonStory {
  return {
    id: String(row.id || ''),
    authorId: String(row.author_id || ''),
    authorName: String(row.author_name || 'Globon Member'),
    authorUsername: String(row.author_username || 'member'),
    authorAvatar: String(row.author_avatar || ''),
    mediaUrl: String(row.media_url || ''),
    mediaKind: normalizeMediaKind(row.media_kind),
    caption: String(row.caption || ''),
    visibility: 'public',
    createdAtMs: toMillis(row.created_at),
  };
}

function mapCommentRow(row: Record<string, unknown>): GlobonComment {
  return {
    id: String(row.id || ''),
    postId: String(row.post_id || ''),
    authorId: String(row.author_id || ''),
    authorName: String(row.author_name || 'Member'),
    authorAvatar: String(row.author_avatar || ''),
    text: String(row.text || ''),
    createdAtMs: toMillis(row.created_at),
  };
}

function mapNotificationRow(row: Record<string, unknown>): GlobonNotification {
  const rawType = String(row.type || 'like');
  const type: GlobonNotification['type'] =
    rawType === 'comment' || rawType === 'follow' || rawType === 'mention' ? rawType : 'like';
  return {
    id: String(row.id || ''),
    recipientId: String(row.recipient_id || ''),
    actorId: String(row.actor_id || ''),
    actorName: String(row.actor_name || 'Member'),
    actorAvatar: String(row.actor_avatar || ''),
    type,
    message: String(row.message || ''),
    read: Boolean(row.read),
    createdAtMs: toMillis(row.created_at),
  };
}

function mapMessageRow(row: Record<string, unknown>): GlobonMessage {
  return {
    id: String(row.id || ''),
    senderId: String(row.sender_id || ''),
    recipientId: String(row.recipient_id || ''),
    senderName: String(row.sender_name || 'Member'),
    senderAvatar: String(row.sender_avatar || ''),
    text: String(row.text || ''),
    createdAtMs: toMillis(row.created_at),
  };
}

export function useGlobonStore() {
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [needsSchemaSetup, setNeedsSchemaSetup] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [allProfiles, setAllProfiles] = useState<GlobonProfile[]>([]);
  const [allPosts, setAllPosts] = useState<GlobonPost[]>([]);
  const [allStories, setAllStories] = useState<GlobonStory[]>([]);
  const [allNotifications, setAllNotifications] = useState<GlobonNotification[]>([]);
  const [allMessages, setAllMessages] = useState<GlobonMessage[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, GlobonComment[]>>({});
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const uid = user?.id ?? null;

  // Fetch all social data for the authenticated user
  const fetchAllData = useCallback(async (activeUid: string) => {
    const safeUid = sanitizeFilterId(activeUid);
    if (!safeUid) return;

    const [
      profilesRes,
      postsRes,
      storiesRes,
      followsRes,
      likesRes,
      commentsRes,
      notifsRes,
      msgsRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('is_public', true).limit(100),
      supabase
        .from('posts')
        .select('*')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('stories')
        .select('*')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .limit(35),
      supabase.from('follows').select('following_id').eq('follower_id', safeUid).limit(200),
      supabase.from('post_likes').select('post_id').eq('user_id', safeUid).limit(200),
      supabase.from('comments').select('*').order('created_at', { ascending: true }).limit(400),
      supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', safeUid)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${safeUid},recipient_id.eq.${safeUid}`)
        .order('created_at', { ascending: true })
        .limit(200),
    ]);

    if (
      isSchemaMissingError(profilesRes.error) ||
      isSchemaMissingError(postsRes.error) ||
      isSchemaMissingError(storiesRes.error)
    ) {
      setNeedsSchemaSetup(true);
      return;
    }

    setNeedsSchemaSetup(false);

    if (!profilesRes.error && profilesRes.data) {
      setAllProfiles(profilesRes.data.map((r) => mapProfileRow(r as Record<string, unknown>)));
    }
    if (!postsRes.error && postsRes.data) {
      setAllPosts(postsRes.data.map((r) => mapPostRow(r as Record<string, unknown>)));
    }
    if (!storiesRes.error && storiesRes.data) {
      setAllStories(storiesRes.data.map((r) => mapStoryRow(r as Record<string, unknown>)));
    }
    if (!followsRes.error && followsRes.data) {
      setFollowingIds(new Set(followsRes.data.map((r) => String(r.following_id))));
    }
    if (!likesRes.error && likesRes.data) {
      setLikedPostIds(new Set(likesRes.data.map((r) => String(r.post_id))));
    }
    if (!commentsRes.error && commentsRes.data) {
      const grouped: Record<string, GlobonComment[]> = {};
      for (const row of commentsRes.data) {
        const c = mapCommentRow(row as Record<string, unknown>);
        if (!grouped[c.postId]) grouped[c.postId] = [];
        grouped[c.postId].push(c);
      }
      setCommentsByPost(grouped);
    }
    if (!notifsRes.error && notifsRes.data) {
      setAllNotifications(
        notifsRes.data.map((r) => mapNotificationRow(r as Record<string, unknown>))
      );
    }
    if (!msgsRes.error && msgsRes.data) {
      setAllMessages(msgsRes.data.map((r) => mapMessageRow(r as Record<string, unknown>)));
    }
  }, []);

  // Ensure Supabase profile row & Owner/Admin RBAC for @sagaet000
  const ensureUserProfile = useCallback(
    async (supaUser: User) => {
      const activeUid = supaUser.id;
      const email = supaUser.email?.toLowerCase() || '';
      const isOwnerEmail = email === OWNER_EMAIL;

      const { data: existing, error: fetchErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('uid', activeUid)
        .maybeSingle();

      if (isSchemaMissingError(fetchErr)) {
        setNeedsSchemaSetup(true);
        return;
      }

      if (!existing) {
        const meta = supaUser.user_metadata || {};
        const rawName = String(
          meta.full_name || meta.name || meta.display_name || (isOwnerEmail ? 'Sagaet' : 'Globon Member')
        ).trim();
        const displayName = rawName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'Globon Member';
        const username = isOwnerEmail
          ? OWNER_USERNAME
          : sanitizeUsername(email.split('@')[0] || displayName, activeUid);
        const rawAvatar = String(meta.avatar_url || meta.picture || '');
        const avatarUrl = rawAvatar.length <= SCHEMA_LIMITS.AVATAR_URL_MAX ? rawAvatar : '';

        const { error: insertErr } = await supabase.from('profiles').insert({
          uid: activeUid,
          display_name: displayName,
          username,
          bio: '',
          avatar_url: avatarUrl,
          avatar_kind: 'image',
          role: isOwnerEmail ? 'owner' : 'member',
          posts_count: 0,
          followers_count: 0,
          following_count: 0,
          is_public: true,
        });

        if (isSchemaMissingError(insertErr)) {
          setNeedsSchemaSetup(true);
          return;
        }
      } else if (isOwnerEmail && existing.role !== 'owner') {
        await supabase
          .from('profiles')
          .update({ role: 'owner', updated_at: new Date().toISOString() })
          .eq('uid', activeUid);
      }

      await fetchAllData(activeUid);
    },
    [fetchAllData]
  );

  // Supabase Auth session listener
  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const current = data.session?.user ?? null;
      setUser(current);
      setAuthReady(true);
      if (current) {
        void ensureUserProfile(current);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        setAuthNotice(null);
        void ensureUserProfile(nextUser);
      } else {
        setNeedsSchemaSetup(false);
        setAllProfiles([]);
        setAllPosts([]);
        setAllStories([]);
        setAllNotifications([]);
        setAllMessages([]);
        setCommentsByPost({});
        setLikedPostIds(new Set());
        setFollowingIds(new Set());
        setSavedPostIds(new Set());
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [ensureUserProfile]);

  // Restore saved bookmarks from localStorage
  useEffect(() => {
    if (!uid) return;
    try {
      const raw = window.localStorage.getItem(`globon_saved_${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedPostIds(new Set(parsed.map(String)));
        }
      }
    } catch {
      // ignore storage read errors
    }
  }, [uid]);

  // Supabase Realtime subscriptions for instant live updates across devices
  useEffect(() => {
    if (!authReady || !uid || needsSchemaSetup) return;

    const channel = supabase
      .channel(`globon-live-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void fetchAllData(uid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
        void fetchAllData(uid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, () => {
        void fetchAllData(uid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => {
        void fetchAllData(uid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void fetchAllData(uid);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        void fetchAllData(uid);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [authReady, uid, needsSchemaSetup, fetchAllData]);

  const currentProfile: GlobonProfile | null = useMemo(() => {
    if (!uid) return null;
    const isOwnerEmail = user?.email?.toLowerCase() === OWNER_EMAIL;
    const found = allProfiles.find((p) => p.uid === uid);
    if (found) return found;
    const meta = user?.user_metadata || {};
    return {
      uid,
      displayName: String(
        meta.full_name || meta.name || (isOwnerEmail ? 'Sagaet' : 'Globon Member')
      ),
      username: isOwnerEmail
        ? OWNER_USERNAME
        : sanitizeUsername(user?.email?.split('@')[0] || 'member', uid),
      bio: '',
      avatarUrl: String(meta.avatar_url || meta.picture || ''),
      avatarKind: 'image',
      role: isOwnerEmail ? 'owner' : 'member',
      postsCount: 0,
      followersCount: 0,
      followingCount: 0,
      isPublic: true,
    };
  }, [uid, allProfiles, user]);

  const isOwner = Boolean(
    currentProfile?.role === 'owner' || user?.email?.toLowerCase() === OWNER_EMAIL
  );
  const isAdmin = Boolean(isOwner || currentProfile?.role === 'admin');

  const createNotification = useCallback(
    async (
      recipientId: string,
      type: GlobonNotification['type'],
      message: string
    ) => {
      if (!uid || !currentProfile || recipientId === uid) return;
      const notifId = makeCleanId('notif');
      await supabase.from('notifications').insert({
        id: notifId,
        recipient_id: recipientId,
        actor_id: uid,
        actor_name: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        actor_avatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        type,
        message: message.slice(0, SCHEMA_LIMITS.NOTIFICATION_MSG_MAX),
        read: false,
      });
    },
    [uid, currentProfile]
  );

  // --- Auth Actions ---
  const handleSignInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes('invalid login credentials')) {
            setAuthError('E-posta veya şifre hatalı. Hesabınız yoksa "Create Account" sekmesinden kayıt olun.');
          } else if (error.message.toLowerCase().includes('email not confirmed')) {
            setAuthError('E-posta adresiniz henüz onaylanmamış. Gelen kutunuzdaki onay bağlantısına tıklayın.');
          } else {
            setAuthError(error.message);
          }
          return false;
        }
        showToast('Welcome to Globon');
        return true;
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const handleSignUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        const cleanName = displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'Globon Member';
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: cleanName },
          },
        });
        if (error) {
          setAuthError(error.message);
          return false;
        }
        if (data.session) {
          showToast('Welcome to Globon');
          return true;
        }
        setAuthNotice(
          'Hesap oluşturuldu! E-posta kutunuzdaki onay linkine tıkladıktan sonra giriş yapabilirsiniz.'
        );
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const handleSignInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes('provider is not enabled')) {
          setAuthError(
            'Google girişi Supabase panelinde henüz açılmamış. E-posta & şifre ile hemen giriş yapabilir veya Supabase → Authentication → Providers → Google ayarını açabilirsiniz.'
          );
        } else {
          setAuthError(error.message);
        }
        return false;
      }
      return true;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return true;
    } catch {
      showToast('Unable to log out right now.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const recheckSchemaSetup = useCallback(async () => {
    if (!user) return;
    await ensureUserProfile(user);
  }, [user, ensureUserProfile]);

  // --- Owner/Admin Role Management ---
  const setMemberAdminRole = useCallback(
    async (target: GlobonProfile, makeAdmin: boolean) => {
      if (!uid || !isOwner || target.uid === uid) return;
      const newRole: UserRole = makeAdmin ? 'admin' : 'member';
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('uid', target.uid);
      if (error) {
        showToast(`Role update failed: ${error.message}`);
        return;
      }
      setAllProfiles((prev) =>
        prev.map((p) => (p.uid === target.uid ? { ...p, role: newRole } : p))
      );
      showToast(
        makeAdmin
          ? `Granted Admin role to @${target.username}`
          : `Removed Admin role from @${target.username}`
      );
    },
    [uid, isOwner, showToast]
  );

  // --- Content Mutations ---
  const publishPost = useCallback(
    async (payload: {
      content: string;
      community: string;
      images: string[];
      mediaKinds: MediaKind[];
    }) => {
      if (!uid || !currentProfile) return;
      const mentions = extractMentions(payload.content);
      const safeImages = payload.images
        .slice(0, SCHEMA_LIMITS.POST_IMAGES_MAX)
        .map((url) => url.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX));
      const safeKinds = payload.mediaKinds.slice(0, safeImages.length);
      const safeAuthorName =
        (currentProfile.displayName || 'Globon Member')
          .trim()
          .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'Globon Member';
      const safeAuthorUsername = sanitizeUsername(currentProfile.username, uid);
      const safeCommunity =
        payload.community.trim().slice(0, SCHEMA_LIMITS.COMMUNITY_MAX) || 'globon';

      const postId = makeCleanId('post');
      const { error } = await supabase.from('posts').insert({
        id: postId,
        author_id: uid,
        author_name: safeAuthorName,
        author_username: safeAuthorUsername,
        author_avatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        community: safeCommunity,
        content: payload.content.slice(0, SCHEMA_LIMITS.POST_CONTENT_MAX),
        mentions,
        images: safeImages,
        media_kinds: safeKinds,
        visibility: 'public',
        likes_count: 0,
        comments_count: 0,
      });

      if (error) {
        throw new Error(error.message);
      }

      await supabase
        .from('profiles')
        .update({
          posts_count: currentProfile.postsCount + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', uid);

      for (const handle of mentions) {
        const matched = allProfiles.find(
          (p) => p.username.toLowerCase() === handle.toLowerCase()
        );
        if (matched && matched.uid !== uid) {
          void createNotification(matched.uid, 'mention', `mentioned you in ${safeCommunity}`);
        }
      }

      await fetchAllData(uid);
      showToast('Post published to Globon');
    },
    [uid, currentProfile, allProfiles, createNotification, fetchAllData, showToast]
  );

  const publishStory = useCallback(
    async (payload: { mediaUrl: string; mediaKind: MediaKind; caption: string }) => {
      if (!uid || !currentProfile) return;
      const storyId = makeCleanId('story');
      const { error } = await supabase.from('stories').insert({
        id: storyId,
        author_id: uid,
        author_name: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        author_username: currentProfile.username.slice(0, SCHEMA_LIMITS.USERNAME_MAX),
        author_avatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        media_url: payload.mediaUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        media_kind: payload.mediaKind,
        caption: payload.caption.slice(0, SCHEMA_LIMITS.STORY_CAPTION_MAX),
        visibility: 'public',
      });
      if (error) {
        throw new Error(error.message);
      }
      await fetchAllData(uid);
      showToast('Story published');
    },
    [uid, currentProfile, fetchAllData, showToast]
  );

  const toggleLike = useCallback(
    async (post: GlobonPost) => {
      if (!uid) return;
      const alreadyLiked = likedPostIds.has(post.id);

      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (alreadyLiked) next.delete(post.id);
        else next.add(post.id);
        return next;
      });
      setAllPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likesCount: Math.max(0, p.likesCount + (alreadyLiked ? -1 : 1)) }
            : p
        )
      );

      const { error } = await supabase.rpc('globon_toggle_like', { p_post_id: post.id });
      if (error) {
        await fetchAllData(uid);
        showToast('Could not update like right now.');
        return;
      }

      if (!alreadyLiked && post.authorId !== uid) {
        void createNotification(post.authorId, 'like', 'liked your post on Globon');
      }
    },
    [uid, likedPostIds, createNotification, fetchAllData, showToast]
  );

  const addComment = useCallback(
    async (post: GlobonPost, text: string) => {
      if (!uid || !currentProfile) return;
      const cleaned = text.trim().slice(0, SCHEMA_LIMITS.COMMENT_TEXT_MAX);
      if (!cleaned) return;

      const commentId = makeCleanId('comment');
      const { error } = await supabase.rpc('globon_add_comment', {
        p_comment_id: commentId,
        p_post_id: post.id,
        p_author_name: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        p_author_avatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        p_text: cleaned,
      });

      if (error) {
        showToast(`Could not add comment: ${error.message}`);
        return;
      }

      const optimistic: GlobonComment = {
        id: commentId,
        postId: post.id,
        authorId: uid,
        authorName: currentProfile.displayName,
        authorAvatar: currentProfile.avatarUrl,
        text: cleaned,
        createdAtMs: Date.now(),
      };
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] || []), optimistic],
      }));
      setAllPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      );

      if (post.authorId !== uid) {
        void createNotification(post.authorId, 'comment', `replied: "${cleaned.slice(0, 60)}"`);
      }
    },
    [uid, currentProfile, createNotification, showToast]
  );

  const deletePost = useCallback(
    async (post: GlobonPost) => {
      if (!uid || (post.authorId !== uid && !isAdmin)) return;
      const { error } = await supabase.from('posts').delete().eq('id', post.id);
      if (error) {
        showToast(`Could not delete post: ${error.message}`);
        return;
      }
      const authorProfile = allProfiles.find((p) => p.uid === post.authorId);
      if (authorProfile && authorProfile.postsCount > 0) {
        await supabase
          .from('profiles')
          .update({
            posts_count: Math.max(0, authorProfile.postsCount - 1),
            updated_at: new Date().toISOString(),
          })
          .eq('uid', post.authorId);
      }
      setAllPosts((prev) => prev.filter((p) => p.id !== post.id));
      showToast('Post deleted');
    },
    [uid, isAdmin, allProfiles, showToast]
  );

  const updateProfile = useCallback(
    async (updates: {
      displayName: string;
      username: string;
      bio: string;
      avatarUrl: string;
      avatarKind: MediaKind;
    }) => {
      if (!uid) return;
      const isOwnerEmail = user?.email?.toLowerCase() === OWNER_EMAIL;
      const nowIso = new Date().toISOString();
      const editableFields = {
        display_name: updates.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        username: updates.username.slice(0, SCHEMA_LIMITS.USERNAME_MAX),
        bio: updates.bio.slice(0, SCHEMA_LIMITS.BIO_MAX),
        avatar_url: updates.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        avatar_kind: updates.avatarKind,
        is_public: true,
        updated_at: nowIso,
      };

      // Update existing row first without touching `role` so members & admins never trigger INSERT RLS via upsert
      const { data: updatedRows, error: updateError } = await supabase
        .from('profiles')
        .update(editableFields)
        .eq('uid', uid)
        .select('uid');

      if (updateError) {
        throw new Error(updateError.message);
      }

      if (!updatedRows || updatedRows.length === 0) {
        const { error: insertError } = await supabase.from('profiles').insert({
          uid,
          ...editableFields,
          role: isOwnerEmail ? 'owner' : 'member',
          posts_count: 0,
          followers_count: 0,
          following_count: 0,
        });
        if (insertError) {
          throw new Error(insertError.message);
        }
      }

      await fetchAllData(uid);
      showToast('Profile updated');
    },
    [uid, user, fetchAllData, showToast]
  );

  const toggleFollow = useCallback(
    async (target: GlobonProfile) => {
      if (!uid || target.uid === uid) return;
      const alreadyFollowing = followingIds.has(target.uid);

      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (alreadyFollowing) next.delete(target.uid);
        else next.add(target.uid);
        return next;
      });

      const { error } = await supabase.rpc('globon_toggle_follow', {
        p_target_uid: target.uid,
      });

      if (error) {
        await fetchAllData(uid);
        showToast('Could not update follow status.');
        return;
      }

      if (!alreadyFollowing) {
        void createNotification(target.uid, 'follow', 'started following you on Globon');
      }
      await fetchAllData(uid);
      showToast(
        alreadyFollowing ? `Unfollowed @${target.username}` : `Following @${target.username}`
      );
    },
    [uid, followingIds, createNotification, fetchAllData, showToast]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!uid || !allNotifications.some((n) => !n.read)) return;
    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('recipient_id', uid)
      .eq('read', false);
    setAllNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [uid, allNotifications]);

  const sendMessage = useCallback(
    async (recipient: GlobonProfile, text: string) => {
      if (!uid || !currentProfile) return;
      const cleaned = text.trim().slice(0, SCHEMA_LIMITS.MESSAGE_TEXT_MAX);
      if (!cleaned) return;

      const msgId = makeCleanId('msg');
      const { error } = await supabase.from('messages').insert({
        id: msgId,
        sender_id: uid,
        recipient_id: recipient.uid,
        sender_name: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        sender_avatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
        text: cleaned,
      });
      if (error) {
        showToast(`Could not send message: ${error.message}`);
        return;
      }
      await fetchAllData(uid);
    },
    [uid, currentProfile, fetchAllData, showToast]
  );

  const toggleSavePost = useCallback(
    (postId: string) => {
      setSavedPostIds((prev) => {
        const next = new Set(prev);
        if (next.has(postId)) {
          next.delete(postId);
          showToast('Removed from saved');
        } else {
          next.add(postId);
          showToast('Saved to collection');
        }
        if (uid) {
          try {
            window.localStorage.setItem(`globon_saved_${uid}`, JSON.stringify(Array.from(next)));
          } catch {
            // ignore storage write errors
          }
        }
        return next;
      });
    },
    [uid, showToast]
  );

  const sharePost = useCallback(
    (post: GlobonPost) => {
      const shareText = `${post.authorName} on Globon: ${post.content}`;
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareText).catch(() => {});
      }
      showToast('Post link copied to clipboard');
    },
    [showToast]
  );

  const deleteStory = useCallback(
    async (story: GlobonStory) => {
      if (!uid || (story.authorId !== uid && !isAdmin)) return;
      const { error } = await supabase.from('stories').delete().eq('id', story.id);
      if (error) {
        showToast(`Could not delete story: ${error.message}`);
        return;
      }
      setAllStories((prev) => prev.filter((s) => s.id !== story.id));
      showToast('Story removed');
    },
    [uid, isAdmin, showToast]
  );

  const migrateFromLegacyFirebase = useCallback(
    async (onStatus?: (msg: string) => void): Promise<FirebaseMigrationSummary> => {
      if (!uid || !isOwner) {
        throw new Error('Only the Globon Owner can run legacy Firebase migration.');
      }
      const summary = await migrateLegacyFirebaseToSupabase(uid, onStatus);
      await fetchAllData(uid);
      showToast(
        `Aktarıldı: ${summary.posts} gönderi, ${summary.profiles} profil, ${summary.mediaFiles} medya`
      );
      return summary;
    },
    [uid, isOwner, fetchAllData, showToast]
  );

  return {
    authReady,
    authBusy,
    authError,
    authNotice,
    needsSchemaSetup,
    user,
    isOwner,
    isAdmin,
    toast,
    currentProfile,
    allProfiles,
    allPosts,
    allStories,
    allNotifications,
    allMessages,
    commentsByPost,
    likedPostIds,
    savedPostIds,
    followingIds,
    handleSignInWithEmail,
    handleSignUpWithEmail,
    handleSignInWithGoogle,
    handleSignOut,
    recheckSchemaSetup,
    migrateFromLegacyFirebase,
    setMemberAdminRole,
    publishPost,
    publishStory,
    deleteStory,
    toggleLike,
    addComment,
    deletePost,
    updateProfile,
    toggleFollow,
    markAllNotificationsRead,
    sendMessage,
    toggleSavePost,
    sharePost,
  };
}
