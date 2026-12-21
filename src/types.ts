export const OWNER_EMAIL = 'sagaet000@gmail.com';
export const OWNER_USERNAME = 'sagaet000';

export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 50,
  USERNAME_MIN: 2,
  USERNAME_MAX: 30,
  USERNAME_PATTERN: /^[a-zA-Z0-9_.]+$/,
  BIO_MAX: 180,
  AVATAR_URL_MAX: 500,
  COMMUNITY_MAX: 30,
  POST_CONTENT_MAX: 500,
  POST_IMAGES_MAX: 3,
  POST_MENTIONS_MAX: 10,
  COMMENT_TEXT_MAX: 280,
  STORY_CAPTION_MAX: 140,
  NOTIFICATION_MSG_MAX: 160,
  MESSAGE_TEXT_MAX: 500,
  MAX_VIDEO_BYTES: 25 * 1024 * 1024, // 25 MB max video upload on Supabase Storage
  MAX_IMAGE_BYTES: 12 * 1024 * 1024, // 12 MB raw image before compression
} as const;

export type UserRole = 'owner' | 'admin' | 'member';
export type MediaKind = 'image' | 'video';

export interface GlobonProfile {
  uid: string;
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  avatarKind: MediaKind;
  role: UserRole;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isPublic: boolean;
}

export interface GlobonPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  community: string;
  content: string;
  mentions: string[];
  images: string[];
  mediaKinds: MediaKind[];
  visibility: 'public';
  likesCount: number;
  commentsCount: number;
  createdAtMs: number;
}

export interface GlobonComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAtMs: number;
}

export interface GlobonStory {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  mediaUrl: string;
  mediaKind: MediaKind;
  caption: string;
  visibility: 'public';
  createdAtMs: number;
}

export interface GlobonNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  actorAvatar: string;
  type: 'like' | 'comment' | 'follow' | 'mention';
  message: string;
  read: boolean;
  createdAtMs: number;
}

export interface GlobonMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  createdAtMs: number;
}

export type MainNavTab = 'home' | 'explore' | 'moments' | 'people';
export type FeedFilterTab = 'discover' | 'following';
export type ProfileTab = 'post' | 'mention';
