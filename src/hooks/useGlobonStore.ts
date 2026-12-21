import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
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

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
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

export function useGlobonStore() {
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Ensure Firestore private user doc, public profile, and Owner/Admin RBAC for @sagaet000
  const ensureUserProfile = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const isOwnerEmail =
      firebaseUser.email?.toLowerCase() === OWNER_EMAIL && firebaseUser.emailVerified;
    const profileRef = doc(db, 'profiles', uid);
    const privateRef = doc(db, 'users', uid);
    const adminRef = doc(db, 'admins', uid);

    try {
      const existingProfile = await getDoc(profileRef);
      if (!existingProfile.exists()) {
        const displayName = (firebaseUser.displayName || (isOwnerEmail ? 'Sagaet' : 'Globon Member'))
          .trim()
          .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
        const username = isOwnerEmail
          ? OWNER_USERNAME
          : sanitizeUsername(firebaseUser.email?.split('@')[0] || displayName, uid);
        const avatarUrl =
          firebaseUser.photoURL && firebaseUser.photoURL.length <= SCHEMA_LIMITS.AVATAR_URL_MAX
            ? firebaseUser.photoURL
            : '';

        const batch = writeBatch(db);
        batch.set(privateRef, {
          uid,
          email: (firebaseUser.email || 'member@globon.app').slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(profileRef, {
          uid,
          displayName,
          username,
          bio: '',
          avatarUrl,
          avatarKind: 'image',
          role: isOwnerEmail ? 'owner' : 'member',
          postsCount: 0,
          followersCount: 0,
          followingCount: 0,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isOwnerEmail) {
          batch.set(adminRef, {
            uid,
            role: 'owner',
            grantedBy: uid,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else if (isOwnerEmail) {
        const data = existingProfile.data();
        const existingAdmin = await getDoc(adminRef);
        const needsProfileUpgrade = data.role !== 'owner' || !data.avatarKind;

        if (needsProfileUpgrade || !existingAdmin.exists()) {
          const batch = writeBatch(db);
          if (needsProfileUpgrade) {
            batch.update(profileRef, {
              role: 'owner',
              avatarKind: normalizeMediaKind(data.avatarKind),
              updatedAt: serverTimestamp(),
            });
          }
          if (!existingAdmin.exists()) {
            batch.set(adminRef, {
              uid,
              role: 'owner',
              grantedBy: uid,
              active: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } else {
        // Backfill missing avatarKind/role on pre-existing regular member docs
        const data = existingProfile.data();
        if (!data.avatarKind || !data.role) {
          await updateDoc(profileRef, {
            avatarKind: normalizeMediaKind(data.avatarKind),
            role: normalizeRole(data.role),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
    }
  }, []);

  // Auth listener & redirect sign-in completion
  useEffect(() => {
    void getRedirectResult(auth).catch((err: unknown) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Bu alan adı (${host}) Firebase Yetkili Alan Adları listesinde değil. Firebase Console → Authentication → Settings → Authorized domains kısmına "${host}" adresini ekleyin.`
        );
      } else if (code) {
        setAuthError(`Google girişi tamamlanamadı (${code}).`);
      }
    });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setAuthError(null);
        void ensureUserProfile(firebaseUser);
      } else {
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
    return unsub;
  }, [ensureUserProfile]);

  const uid = user?.uid ?? null;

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

  // Authenticated Firestore real-time subscriptions
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubs: (() => void)[] = [];

    const profilesQ = query(
      collection(db, 'profiles'),
      where('isPublic', '==', true),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        profilesQ,
        (snap) => {
          const items: GlobonProfile[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              displayName: String(data.displayName || 'Globon Member'),
              username: String(data.username || 'member'),
              bio: String(data.bio || ''),
              avatarUrl: String(data.avatarUrl || ''),
              avatarKind: normalizeMediaKind(data.avatarKind),
              role: normalizeRole(data.role),
              postsCount: Number(data.postsCount || 0),
              followersCount: Number(data.followersCount || 0),
              followingCount: Number(data.followingCount || 0),
              isPublic: Boolean(data.isPublic),
            };
          });
          setAllProfiles(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'profiles')
      )
    );

    const postsQ = query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      limit(40)
    );
    unsubs.push(
      onSnapshot(
        postsQ,
        (snap) => {
          const items: GlobonPost[] = snap.docs
            .map((d) => {
              const data = d.data();
              const images = Array.isArray(data.images) ? data.images.map(String) : [];
              const rawKinds = Array.isArray(data.mediaKinds) ? data.mediaKinds : [];
              const mediaKinds: MediaKind[] = images.map((_, idx) =>
                normalizeMediaKind(rawKinds[idx])
              );
              return {
                id: d.id,
                authorId: String(data.authorId || ''),
                authorName: String(data.authorName || 'Globon Member'),
                authorUsername: String(data.authorUsername || 'member'),
                authorAvatar: String(data.authorAvatar || ''),
                community: String(data.community || 'globon'),
                content: String(data.content || ''),
                mentions: Array.isArray(data.mentions) ? data.mentions.map(String) : [],
                images,
                mediaKinds,
                visibility: 'public' as const,
                likesCount: Number(data.likesCount || 0),
                commentsCount: Number(data.commentsCount || 0),
                createdAtMs: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAllPosts(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      )
    );

    const storiesQ = query(
      collection(db, 'stories'),
      where('visibility', '==', 'public'),
      limit(25)
    );
    unsubs.push(
      onSnapshot(
        storiesQ,
        (snap) => {
          const items: GlobonStory[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                authorId: String(data.authorId || ''),
                authorName: String(data.authorName || 'Globon Member'),
                authorUsername: String(data.authorUsername || 'member'),
                authorAvatar: String(data.authorAvatar || ''),
                mediaUrl: String(data.mediaUrl || ''),
                mediaKind: normalizeMediaKind(data.mediaKind),
                caption: String(data.caption || ''),
                visibility: 'public' as const,
                createdAtMs: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAllStories(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
      )
    );

    const followsQ = query(
      collection(db, 'follows'),
      where('followerId', '==', uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        followsQ,
        (snap) => {
          const ids = new Set<string>();
          snap.docs.forEach((d) => {
            const target = d.data().followingId;
            if (typeof target === 'string') ids.add(target);
          });
          setFollowingIds(ids);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
      )
    );

    const notifsQ = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(30)
    );
    unsubs.push(
      onSnapshot(
        notifsQ,
        (snap) => {
          const items: GlobonNotification[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                recipientId: String(data.recipientId || uid),
                actorId: String(data.actorId || ''),
                actorName: String(data.actorName || 'Member'),
                actorAvatar: String(data.actorAvatar || ''),
                type: (data.type as GlobonNotification['type']) || 'like',
                message: String(data.message || ''),
                read: Boolean(data.read),
                createdAtMs: toMillis(data.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAllNotifications(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    let sentMsgs: GlobonMessage[] = [];
    let recvMsgs: GlobonMessage[] = [];
    const mergeMsgs = () => {
      const map = new Map<string, GlobonMessage>();
      [...sentMsgs, ...recvMsgs].forEach((m) => map.set(m.id, m));
      setAllMessages(Array.from(map.values()).sort((a, b) => a.createdAtMs - b.createdAtMs));
    };

    const sentQ = query(collection(db, 'messages'), where('senderId', '==', uid), limit(30));
    const recvQ = query(collection(db, 'messages'), where('recipientId', '==', uid), limit(30));

    unsubs.push(
      onSnapshot(
        sentQ,
        (snap) => {
          sentMsgs = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderId: String(data.senderId),
              recipientId: String(data.recipientId),
              senderName: String(data.senderName || 'You'),
              senderAvatar: String(data.senderAvatar || ''),
              text: String(data.text || ''),
              createdAtMs: toMillis(data.createdAt),
            };
          });
          mergeMsgs();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
      )
    );

    unsubs.push(
      onSnapshot(
        recvQ,
        (snap) => {
          recvMsgs = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderId: String(data.senderId),
              recipientId: String(data.recipientId),
              senderName: String(data.senderName || 'Member'),
              senderAvatar: String(data.senderAvatar || ''),
              text: String(data.text || ''),
              createdAtMs: toMillis(data.createdAt),
            };
          });
          mergeMsgs();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid]);

  // One-time load of like status & comments for loaded posts
  useEffect(() => {
    if (!uid || allPosts.length === 0) return;
    let cancelled = false;

    const loadPostExtras = async () => {
      const liked = new Set<string>();
      const commentsMap: Record<string, GlobonComment[]> = {};

      await Promise.all(
        allPosts.slice(0, 20).map(async (p) => {
          try {
            const likeSnap = await getDoc(doc(db, 'posts', p.id, 'likes', uid));
            if (likeSnap.exists()) liked.add(p.id);

            const commentsQ = query(
              collection(db, 'posts', p.id, 'comments'),
              where('postId', '==', p.id),
              limit(25)
            );
            const commentsSnap = await getDocs(commentsQ);
            commentsMap[p.id] = commentsSnap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  postId: p.id,
                  authorId: String(data.authorId || ''),
                  authorName: String(data.authorName || 'Member'),
                  authorAvatar: String(data.authorAvatar || ''),
                  text: String(data.text || ''),
                  createdAtMs: toMillis(data.createdAt),
                };
              })
              .sort((a, b) => a.createdAtMs - b.createdAtMs);
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `posts/${p.id}`);
          }
        })
      );

      if (!cancelled) {
        setLikedPostIds(liked);
        setCommentsByPost(commentsMap);
      }
    };

    void loadPostExtras();
    return () => {
      cancelled = true;
    };
  }, [uid, allPosts]);

  const currentProfile: GlobonProfile | null = useMemo(() => {
    if (!uid) return null;
    const isOwnerEmail = user?.email?.toLowerCase() === OWNER_EMAIL;
    const found = allProfiles.find((p) => p.uid === uid);
    if (found) return found;
    return {
      uid,
      displayName: user?.displayName || (isOwnerEmail ? 'Sagaet' : 'Globon Member'),
      username: isOwnerEmail
        ? OWNER_USERNAME
        : sanitizeUsername(user?.email?.split('@')[0] || 'member', uid),
      bio: '',
      avatarUrl: user?.photoURL || '',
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
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          recipientId,
          actorId: uid,
          actorName: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
          actorAvatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          type,
          message: message.slice(0, SCHEMA_LIMITS.NOTIFICATION_MSG_MAX),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking notification failure
      }
    },
    [uid, currentProfile]
  );

  // --- Auth Actions ---
  const handleSignIn = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Welcome to Globon');
      return true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in window was closed before completing.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch {
          setAuthError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
        }
      } else if (
        code === 'auth/unauthorized-domain' ||
        msg.includes('unauthorized-domain')
      ) {
        const host = window.location.hostname;
        setAuthError(
          `Bu alan adı (${host}) Firebase Yetkili Alan Adları listesinde değil. Firebase Console → Authentication → Settings → Authorized domains kısmına "${host}" adresini ekleyin.`
        );
      } else if (msg.includes('API_KEY_HTTP_REFERRER_BLOCKED')) {
        setAuthError(
          `API anahtarı bu alan adını (${window.location.hostname}) engelliyor. Google Cloud Console → Credentials kısmından bu alan adına izin verin.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('Google ile giriş Firebase Authentication ayarlarında etkin değil.');
      } else {
        setAuthError(
          code
            ? `Google ile giriş yapılamadı (${code}). Lütfen tekrar deneyin.`
            : 'Could not sign in with Google right now. Please try again.'
        );
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      return true;
    } catch {
      showToast('Unable to log out right now.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  // --- Owner/Admin Role Management ---
  const setMemberAdminRole = useCallback(
    async (target: GlobonProfile, makeAdmin: boolean) => {
      if (!uid || !isOwner || target.uid === uid) return;
      const newRole: UserRole = makeAdmin ? 'admin' : 'member';
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'profiles', target.uid), {
          role: newRole,
          updatedAt: serverTimestamp(),
        });
        if (makeAdmin) {
          batch.set(doc(db, 'admins', target.uid), {
            uid: target.uid,
            role: 'admin',
            grantedBy: uid,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.delete(doc(db, 'admins', target.uid));
        }
        await batch.commit();
        showToast(
          makeAdmin
            ? `Granted Admin role to @${target.username}`
            : `Removed Admin role from @${target.username}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admins/${target.uid}`);
      }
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
      const postRef = doc(db, 'posts', postId);
      const profileRef = doc(db, 'profiles', uid);
      try {
        await setDoc(postRef, {
          authorId: uid,
          authorName: safeAuthorName,
          authorUsername: safeAuthorUsername,
          authorAvatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          community: safeCommunity,
          content: payload.content.slice(0, SCHEMA_LIMITS.POST_CONTENT_MAX),
          mentions,
          images: safeImages,
          mediaKinds: safeKinds,
          visibility: 'public',
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        try {
          await updateDoc(profileRef, {
            postsCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking counter sync if profile bootstrap is still settling
        }

        for (const handle of mentions) {
          const matched = allProfiles.find(
            (p) => p.username.toLowerCase() === handle.toLowerCase()
          );
          if (matched && matched.uid !== uid) {
            void createNotification(
              matched.uid,
              'mention',
              `mentioned you in ${safeCommunity}`
            );
          }
        }

        showToast('Post published to Globon');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `posts/${postId}`);
      }
    },
    [uid, currentProfile, allProfiles, createNotification, showToast]
  );

  const publishStory = useCallback(
    async (payload: { mediaUrl: string; mediaKind: MediaKind; caption: string }) => {
      if (!uid || !currentProfile) return;
      const storyId = makeCleanId('story');
      try {
        await setDoc(doc(db, 'stories', storyId), {
          authorId: uid,
          authorName: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
          authorUsername: currentProfile.username.slice(0, SCHEMA_LIMITS.USERNAME_MAX),
          authorAvatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          mediaUrl: payload.mediaUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          mediaKind: payload.mediaKind,
          caption: payload.caption.slice(0, SCHEMA_LIMITS.STORY_CAPTION_MAX),
          visibility: 'public',
          createdAt: serverTimestamp(),
        });
        showToast('Story published');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `stories/${storyId}`);
      }
    },
    [uid, currentProfile, showToast]
  );

  const toggleLike = useCallback(
    async (post: GlobonPost) => {
      if (!uid) return;
      const alreadyLiked = likedPostIds.has(post.id);
      const postRef = doc(db, 'posts', post.id);
      const likeRef = doc(db, 'posts', post.id, 'likes', uid);

      try {
        const batch = writeBatch(db);
        if (alreadyLiked) {
          batch.delete(likeRef);
          batch.update(postRef, {
            likesCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(likeRef, {
            userId: uid,
            createdAt: serverTimestamp(),
          });
          batch.update(postRef, {
            likesCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setLikedPostIds((prev) => {
          const next = new Set(prev);
          if (alreadyLiked) next.delete(post.id);
          else next.add(post.id);
          return next;
        });
        if (!alreadyLiked && post.authorId !== uid) {
          void createNotification(post.authorId, 'like', 'liked your post on Globon');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes/${uid}`);
      }
    },
    [uid, likedPostIds, createNotification]
  );

  const addComment = useCallback(
    async (post: GlobonPost, text: string) => {
      if (!uid || !currentProfile) return;
      const cleaned = text.trim().slice(0, SCHEMA_LIMITS.COMMENT_TEXT_MAX);
      if (!cleaned) return;

      const commentId = makeCleanId('comment');
      const commentRef = doc(db, 'posts', post.id, 'comments', commentId);
      const postRef = doc(db, 'posts', post.id);
      try {
        const batch = writeBatch(db);
        batch.set(commentRef, {
          postId: post.id,
          authorId: uid,
          authorName: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
          authorAvatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          text: cleaned,
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          commentsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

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

        if (post.authorId !== uid) {
          void createNotification(post.authorId, 'comment', `replied: "${cleaned.slice(0, 60)}"`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments/${commentId}`);
      }
    },
    [uid, currentProfile, createNotification]
  );

  const deletePost = useCallback(
    async (post: GlobonPost) => {
      if (!uid || (post.authorId !== uid && !isAdmin)) return;
      try {
        await deleteDoc(doc(db, 'posts', post.id));
        const authorProfile = allProfiles.find((p) => p.uid === post.authorId);
        if (authorProfile && authorProfile.postsCount > 0 && (post.authorId === uid || isAdmin)) {
          try {
            await updateDoc(doc(db, 'profiles', post.authorId), {
              postsCount: increment(-1),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking counter decrement
          }
        }
        showToast('Post deleted');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`);
      }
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
      const profileRef = doc(db, 'profiles', uid);
      const isOwnerEmail =
        user?.email?.toLowerCase() === OWNER_EMAIL && Boolean(user?.emailVerified);
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          await setDoc(profileRef, {
            uid,
            displayName: updates.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
            username: updates.username.slice(0, SCHEMA_LIMITS.USERNAME_MAX),
            bio: updates.bio.slice(0, SCHEMA_LIMITS.BIO_MAX),
            avatarUrl: updates.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
            avatarKind: updates.avatarKind,
            role: isOwnerEmail ? 'owner' : 'member',
            postsCount: 0,
            followersCount: 0,
            followingCount: 0,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(profileRef, {
            displayName: updates.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
            username: updates.username.slice(0, SCHEMA_LIMITS.USERNAME_MAX),
            bio: updates.bio.slice(0, SCHEMA_LIMITS.BIO_MAX),
            avatarUrl: updates.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
            avatarKind: updates.avatarKind,
            updatedAt: serverTimestamp(),
          });
        }
        showToast('Profile updated');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `profiles/${uid}`);
      }
    },
    [uid, user, showToast]
  );

  const toggleFollow = useCallback(
    async (target: GlobonProfile) => {
      if (!uid || target.uid === uid) return;
      const alreadyFollowing = followingIds.has(target.uid);
      const followId = `${uid}_${target.uid}`;
      const followRef = doc(db, 'follows', followId);
      const targetProfileRef = doc(db, 'profiles', target.uid);
      const myProfileRef = doc(db, 'profiles', uid);

      try {
        const batch = writeBatch(db);
        if (alreadyFollowing) {
          batch.delete(followRef);
          batch.update(targetProfileRef, {
            followersCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
          batch.update(myProfileRef, {
            followingCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(followRef, {
            followerId: uid,
            followingId: target.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(targetProfileRef, {
            followersCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          batch.update(myProfileRef, {
            followingCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        if (!alreadyFollowing) {
          void createNotification(target.uid, 'follow', 'started following you on Globon');
        }
        showToast(
          alreadyFollowing ? `Unfollowed @${target.username}` : `Following @${target.username}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `follows/${followId}`);
      }
    },
    [uid, followingIds, createNotification, showToast]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!uid || !allNotifications.some((n) => !n.read)) return;
    try {
      const batch = writeBatch(db);
      allNotifications
        .filter((n) => !n.read)
        .forEach((n) => {
          batch.update(doc(db, 'notifications', n.id), { read: true });
        });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  }, [uid, allNotifications]);

  const sendMessage = useCallback(
    async (recipient: GlobonProfile, text: string) => {
      if (!uid || !currentProfile) return;
      const cleaned = text.trim().slice(0, SCHEMA_LIMITS.MESSAGE_TEXT_MAX);
      if (!cleaned) return;

      const msgId = makeCleanId('msg');
      try {
        await setDoc(doc(db, 'messages', msgId), {
          senderId: uid,
          recipientId: recipient.uid,
          senderName: currentProfile.displayName.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
          senderAvatar: currentProfile.avatarUrl.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX),
          text: cleaned,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `messages/${msgId}`);
      }
    },
    [uid, currentProfile]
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
      try {
        await deleteDoc(doc(db, 'stories', story.id));
        showToast('Story removed');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `stories/${story.id}`);
      }
    },
    [uid, isAdmin, showToast]
  );

  return {
    authReady,
    authBusy,
    authError,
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
    handleSignIn,
    handleSignOut,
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
