import { signInWithPopup } from 'firebase/auth';
import { Timestamp, collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { auth as legacyAuth, db as legacyDb, googleProvider as legacyGoogleProvider } from '../firebase';
import { SUPABASE_STORAGE_BUCKET, supabase } from '../supabase';
import { OWNER_EMAIL, SCHEMA_LIMITS } from '../types';
import { MEDIA_SCHEME } from './mediaUpload';

export interface FirebaseMigrationSummary {
  profiles: number;
  posts: number;
  comments: number;
  likes: number;
  stories: number;
  follows: number;
  notifications: number;
  messages: number;
  mediaFiles: number;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'number') return new Date(val).toISOString();
  if (typeof val === 'string' && !Number.isNaN(Date.parse(val))) return new Date(val).toISOString();
  return new Date().toISOString();
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  const binary = window.atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function extFromMime(mime: string, kind: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('quicktime') || lower.includes('mov')) return 'mov';
  if (lower.includes('mp4') || kind === 'video') return 'mp4';
  return 'jpg';
}

/**
 * Migrate all legacy Firebase Firestore profiles, posts, stories, comments, likes, follows,
 * notifications, messages, and uploaded `media://` photos/videos into Supabase.
 */
export async function migrateLegacyFirebaseToSupabase(
  currentSupabaseUid: string,
  onStatus?: (message: string) => void
): Promise<FirebaseMigrationSummary> {
  onStatus?.('Eski Firebase hesabına bağlanılıyor...');

  if (!legacyAuth.currentUser) {
    try {
      await signInWithPopup(legacyAuth, legacyGoogleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        throw new Error('Eski Firebase giriş penceresi kapatıldı.');
      }
      throw new Error(
        'Eski Firebase hesabına bağlanılamadı. Eğer Vercel üzerinden deniyorsanız, eski verileri aktarmak için AI Studio önizlemesinden tek seferlik aktarımı çalıştırabilirsiniz.'
      );
    }
  }

  const legacyUid = legacyAuth.currentUser?.uid || '';
  const legacyEmail = legacyAuth.currentUser?.email?.toLowerCase() || '';

  const mapUid = (uid: string): string => {
    if (!uid) return currentSupabaseUid;
    if (legacyUid && uid === legacyUid) return currentSupabaseUid;
    return uid;
  };

  // Cache for migrated `media://{id}` -> permanent Supabase Storage public URL
  const mediaUrlMap = new Map<string, string>();
  let migratedMediaCount = 0;

  const migrateMediaUri = async (rawUri: string): Promise<string> => {
    if (!rawUri) return '';
    if (!rawUri.startsWith(MEDIA_SCHEME)) return rawUri.slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX);
    const existing = mediaUrlMap.get(rawUri);
    if (existing) return existing;

    const mediaId = rawUri.slice(MEDIA_SCHEME.length);
    try {
      const snap = await getDoc(doc(legacyDb, 'media', mediaId));
      if (!snap.exists()) return '';
      const data = snap.data();
      const kind = data.kind === 'video' ? 'video' : 'image';
      const mimeType = String(data.mimeType || (kind === 'video' ? 'video/mp4' : 'image/jpeg'));
      const chunkCount = Number(data.chunkCount || 0);
      const inlineData = String(data.inlineData || '');

      let blob: Blob | null = null;
      if (chunkCount === 0 && inlineData) {
        blob = base64ToBlob(inlineData, mimeType);
      } else {
        const chunksQ = query(
          collection(legacyDb, 'media', mediaId, 'chunks'),
          where('mediaId', '==', mediaId),
          limit(30)
        );
        const chunksSnap = await getDocs(chunksQ);
        const fullBase64 = chunksSnap.docs
          .map((d) => ({
            idx: Number(d.data().chunkIndex || 0),
            data: String(d.data().data || ''),
          }))
          .sort((a, b) => a.idx - b.idx)
          .map((c) => c.data)
          .join('');
        if (fullBase64) {
          blob = base64ToBlob(fullBase64, mimeType);
        }
      }

      if (!blob) return '';
      const ext = extFromMime(mimeType, kind);
      const storagePath = `migrated/${mediaId}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .upload(storagePath, blob, {
          contentType: mimeType,
          upsert: true,
          cacheControl: '31536000',
        });

      if (uploadErr) {
        console.warn('Media migration upload failed:', mediaId, uploadErr.message);
        return '';
      }

      const { data: pub } = supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      mediaUrlMap.set(rawUri, pub.publicUrl);
      migratedMediaCount += 1;
      return pub.publicUrl;
    } catch {
      return '';
    }
  };

  try {
    // 1. Profiles
    onStatus?.('Eski profiller okunuyor...');
    const profilesSnap = await getDocs(
      query(collection(legacyDb, 'profiles'), where('isPublic', '==', true), limit(200))
    );
    const profileRows = [];
    for (const d of profilesSnap.docs) {
      const data = d.data();
      const targetUid = mapUid(d.id);
      const avatarUrl = await migrateMediaUri(String(data.avatarUrl || ''));
      const isMappedOwner = targetUid === currentSupabaseUid && legacyEmail === OWNER_EMAIL;
      profileRows.push({
        uid: targetUid,
        display_name: String(data.displayName || 'Globon Member').slice(
          0,
          SCHEMA_LIMITS.DISPLAY_NAME_MAX
        ),
        username: String(data.username || 'member').slice(0, SCHEMA_LIMITS.USERNAME_MAX),
        bio: String(data.bio || '').slice(0, SCHEMA_LIMITS.BIO_MAX),
        avatar_url: avatarUrl,
        avatar_kind: data.avatarKind === 'video' ? 'video' : 'image',
        role: isMappedOwner
          ? 'owner'
          : data.role === 'owner' || data.role === 'admin'
            ? data.role
            : 'member',
        posts_count: Number(data.postsCount || 0),
        followers_count: Number(data.followersCount || 0),
        following_count: Number(data.followingCount || 0),
        is_public: true,
        created_at: toIsoString(data.createdAt),
        updated_at: toIsoString(data.updatedAt || data.createdAt),
      });
    }
    if (profileRows.length > 0) {
      const { error } = await supabase
        .from('profiles')
        .upsert(profileRows, { onConflict: 'uid' });
      if (error) throw new Error(`Profiller aktarılamadı: ${error.message}`);
    }

    // 2. Posts + Comments + Likes
    onStatus?.('Gönderiler, fotoğraflar ve videolar aktarılıyor...');
    const postsSnap = await getDocs(
      query(collection(legacyDb, 'posts'), where('visibility', '==', 'public'), limit(200))
    );
    const postRows = [];
    const commentRows = [];
    const likeRows = [];

    for (const d of postsSnap.docs) {
      const data = d.data();
      const rawImages = Array.isArray(data.images) ? data.images.map(String) : [];
      const migratedImages: string[] = [];
      for (const imgUri of rawImages) {
        const migrated = await migrateMediaUri(imgUri);
        if (migrated) migratedImages.push(migrated);
      }
      const rawKinds = Array.isArray(data.mediaKinds) ? data.mediaKinds : [];
      const mediaKinds = migratedImages.map((_, idx) =>
        rawKinds[idx] === 'video' ? 'video' : 'image'
      );
      const authorAvatar = await migrateMediaUri(String(data.authorAvatar || ''));

      postRows.push({
        id: d.id,
        author_id: mapUid(String(data.authorId || '')),
        author_name: String(data.authorName || 'Globon Member').slice(
          0,
          SCHEMA_LIMITS.DISPLAY_NAME_MAX
        ),
        author_username: String(data.authorUsername || 'member').slice(
          0,
          SCHEMA_LIMITS.USERNAME_MAX
        ),
        author_avatar: authorAvatar,
        community: String(data.community || 'globon').slice(0, SCHEMA_LIMITS.COMMUNITY_MAX),
        content: String(data.content || '').slice(0, SCHEMA_LIMITS.POST_CONTENT_MAX),
        mentions: Array.isArray(data.mentions) ? data.mentions.map(String) : [],
        images: migratedImages,
        media_kinds: mediaKinds,
        visibility: 'public',
        likes_count: Number(data.likesCount || 0),
        comments_count: Number(data.commentsCount || 0),
        created_at: toIsoString(data.createdAt),
        updated_at: toIsoString(data.updatedAt || data.createdAt),
      });

      // Comments for this post
      try {
        const commentsSnap = await getDocs(
          query(
            collection(legacyDb, 'posts', d.id, 'comments'),
            where('postId', '==', d.id),
            limit(100)
          )
        );
        for (const c of commentsSnap.docs) {
          const cd = c.data();
          const commentAvatar = await migrateMediaUri(String(cd.authorAvatar || ''));
          commentRows.push({
            id: c.id,
            post_id: d.id,
            author_id: mapUid(String(cd.authorId || '')),
            author_name: String(cd.authorName || 'Member').slice(
              0,
              SCHEMA_LIMITS.DISPLAY_NAME_MAX
            ),
            author_avatar: commentAvatar,
            text: String(cd.text || '').slice(0, SCHEMA_LIMITS.COMMENT_TEXT_MAX),
            created_at: toIsoString(cd.createdAt),
          });
        }
      } catch {
        // Ignore subcollection errors on individual posts
      }

      // Check owner's like on this post
      if (legacyUid) {
        try {
          const myLike = await getDoc(doc(legacyDb, 'posts', d.id, 'likes', legacyUid));
          if (myLike.exists()) {
            likeRows.push({
              post_id: d.id,
              user_id: currentSupabaseUid,
              created_at: toIsoString(myLike.data().createdAt),
            });
          }
        } catch {
          // Ignore
        }
      }
    }

    if (postRows.length > 0) {
      const { error } = await supabase.from('posts').upsert(postRows, { onConflict: 'id' });
      if (error) throw new Error(`Gönderiler aktarılamadı: ${error.message}`);
    }
    if (commentRows.length > 0) {
      const { error } = await supabase.from('comments').upsert(commentRows, { onConflict: 'id' });
      if (error) console.warn('Comments migration error:', error.message);
    }
    if (likeRows.length > 0) {
      const { error } = await supabase
        .from('post_likes')
        .upsert(likeRows, { onConflict: 'post_id,user_id' });
      if (error) console.warn('Likes migration error:', error.message);
    }

    // 3. Stories
    onStatus?.('Hikayeler aktarılıyor...');
    const storiesSnap = await getDocs(
      query(collection(legacyDb, 'stories'), where('visibility', '==', 'public'), limit(100))
    );
    const storyRows = [];
    for (const d of storiesSnap.docs) {
      const data = d.data();
      const mediaUrl = await migrateMediaUri(String(data.mediaUrl || ''));
      if (!mediaUrl) continue;
      const authorAvatar = await migrateMediaUri(String(data.authorAvatar || ''));
      storyRows.push({
        id: d.id,
        author_id: mapUid(String(data.authorId || '')),
        author_name: String(data.authorName || 'Globon Member').slice(
          0,
          SCHEMA_LIMITS.DISPLAY_NAME_MAX
        ),
        author_username: String(data.authorUsername || 'member').slice(
          0,
          SCHEMA_LIMITS.USERNAME_MAX
        ),
        author_avatar: authorAvatar,
        media_url: mediaUrl,
        media_kind: data.mediaKind === 'video' ? 'video' : 'image',
        caption: String(data.caption || '').slice(0, SCHEMA_LIMITS.STORY_CAPTION_MAX),
        visibility: 'public',
        created_at: toIsoString(data.createdAt),
      });
    }
    if (storyRows.length > 0) {
      const { error } = await supabase.from('stories').upsert(storyRows, { onConflict: 'id' });
      if (error) console.warn('Stories migration error:', error.message);
    }

    // 4. Follows, Notifications, Messages (for the signed-in legacy owner)
    onStatus?.('Takip, bildirim ve mesajlar aktarılıyor...');
    const followRows = [];
    const notifRows = [];
    const msgRows = [];

    if (legacyUid) {
      try {
        const followsSnap = await getDocs(
          query(collection(legacyDb, 'follows'), where('followerId', '==', legacyUid), limit(200))
        );
        for (const d of followsSnap.docs) {
          const data = d.data();
          const followingId = mapUid(String(data.followingId || ''));
          if (followingId && followingId !== currentSupabaseUid) {
            followRows.push({
              follower_id: currentSupabaseUid,
              following_id: followingId,
              created_at: toIsoString(data.createdAt),
            });
          }
        }
      } catch {
        // Ignore
      }

      try {
        const notifsSnap = await getDocs(
          query(
            collection(legacyDb, 'notifications'),
            where('recipientId', '==', legacyUid),
            limit(100)
          )
        );
        for (const d of notifsSnap.docs) {
          const data = d.data();
          const actorAvatar = await migrateMediaUri(String(data.actorAvatar || ''));
          notifRows.push({
            id: d.id,
            recipient_id: currentSupabaseUid,
            actor_id: mapUid(String(data.actorId || '')),
            actor_name: String(data.actorName || 'Member').slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
            actor_avatar: actorAvatar,
            type:
              data.type === 'comment' || data.type === 'follow' || data.type === 'mention'
                ? data.type
                : 'like',
            message: String(data.message || '').slice(0, SCHEMA_LIMITS.NOTIFICATION_MSG_MAX),
            read: Boolean(data.read),
            created_at: toIsoString(data.createdAt),
          });
        }
      } catch {
        // Ignore
      }

      try {
        const [sentSnap, recvSnap] = await Promise.all([
          getDocs(
            query(collection(legacyDb, 'messages'), where('senderId', '==', legacyUid), limit(100))
          ),
          getDocs(
            query(
              collection(legacyDb, 'messages'),
              where('recipientId', '==', legacyUid),
              limit(100)
            )
          ),
        ]);
        const seen = new Set<string>();
        for (const d of [...sentSnap.docs, ...recvSnap.docs]) {
          if (seen.has(d.id)) continue;
          seen.add(d.id);
          const data = d.data();
          const senderAvatar = await migrateMediaUri(String(data.senderAvatar || ''));
          msgRows.push({
            id: d.id,
            sender_id: mapUid(String(data.senderId || '')),
            recipient_id: mapUid(String(data.recipientId || '')),
            sender_name: String(data.senderName || 'Member').slice(
              0,
              SCHEMA_LIMITS.DISPLAY_NAME_MAX
            ),
            sender_avatar: senderAvatar,
            text: String(data.text || '').slice(0, SCHEMA_LIMITS.MESSAGE_TEXT_MAX),
            created_at: toIsoString(data.createdAt),
          });
        }
      } catch {
        // Ignore
      }
    }

    if (followRows.length > 0) {
      await supabase.from('follows').upsert(followRows, { onConflict: 'follower_id,following_id' });
    }
    if (notifRows.length > 0) {
      await supabase.from('notifications').upsert(notifRows, { onConflict: 'id' });
    }
    if (msgRows.length > 0) {
      await supabase.from('messages').upsert(msgRows, { onConflict: 'id' });
    }

    onStatus?.('Aktarım tamamlandı!');
    return {
      profiles: profileRows.length,
      posts: postRows.length,
      comments: commentRows.length,
      likes: likeRows.length,
      stories: storyRows.length,
      follows: followRows.length,
      notifications: notifRows.length,
      messages: msgRows.length,
      mediaFiles: migratedMediaCount,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.toLowerCase().includes('resource-exhausted') ||
      rawMsg.toLowerCase().includes('quota')
    ) {
      throw new Error(
        'Eski Firebase okuma kotası şu an tamamen dolu. Günlük kota sıfırlandığında (sabah ~10:00 TR) bu butona tekrar bastığınızda tüm eski veriler otomatik aktarılacaktır.'
      );
    }
    throw err;
  }
}
