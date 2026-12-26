-- ============================================================================
-- Globon — Supabase PostgreSQL Schema, RLS Policies & Media Storage Bucket
-- Run this entire script once in Supabase Dashboard → SQL Editor → New query.
-- ============================================================================

-- 1. Core Tables
CREATE TABLE IF NOT EXISTS public.profiles (
  uid TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Globon Member',
  username TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  avatar_kind TEXT NOT NULL DEFAULT 'image' CHECK (avatar_kind IN ('image', 'video')),
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  posts_count INTEGER NOT NULL DEFAULT 0,
  followers_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_username TEXT NOT NULL,
  author_avatar TEXT NOT NULL DEFAULT '',
  community TEXT NOT NULL DEFAULT 'globon',
  content TEXT NOT NULL DEFAULT '',
  mentions TEXT[] NOT NULL DEFAULT '{}',
  images TEXT[] NOT NULL DEFAULT '{}',
  media_kinds TEXT[] NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public')),
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.post_likes (
  post_id TEXT NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_avatar TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stories (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_username TEXT NOT NULL,
  author_avatar TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL,
  media_kind TEXT NOT NULL DEFAULT 'image' CHECK (media_kind IN ('image', 'video')),
  caption TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.follows (
  follower_id TEXT NOT NULL,
  following_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  recipient_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_avatar TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('like', 'comment', 'follow', 'mention')),
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_avatar TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast feed, profile, and DM queries
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON public.posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author_id ON public.posts(author_id);
CREATE INDEX IF NOT EXISTS idx_comments_post_id ON public.comments(post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_stories_created_at ON public.stories(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON public.messages(sender_id, recipient_id, created_at ASC);

-- 2. Helper Functions for Owner / Admin RBAC
CREATE OR REPLACE FUNCTION public.is_globon_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'sagaet000@gmail.com';
$$;

CREATE OR REPLACE FUNCTION public.is_globon_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_globon_owner()
    OR EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE uid = auth.uid()::text
        AND role IN ('owner', 'admin')
    );
$$;

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE uid = auth.uid()::text LIMIT 1;
$$;

-- 3. Enable Row-Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Profiles RLS (only Owner can grant/change roles; users can edit their own profile fields)
DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
CREATE POLICY "profiles_select_auth" ON public.profiles
  FOR SELECT TO authenticated
  USING (is_public = true OR uid = auth.uid()::text OR public.is_globon_admin());

DROP POLICY IF EXISTS "profiles_insert_self_or_owner" ON public.profiles;
CREATE POLICY "profiles_insert_self_or_owner" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    (uid = auth.uid()::text AND (role = 'member' OR public.is_globon_owner()))
    OR public.is_globon_owner()
  );

DROP POLICY IF EXISTS "profiles_update_self_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self_or_owner" ON public.profiles;
CREATE POLICY "profiles_update_self_or_owner" ON public.profiles
  FOR UPDATE TO authenticated
  USING (uid = auth.uid()::text OR public.is_globon_owner())
  WITH CHECK (
    public.is_globon_owner()
    OR (
      uid = auth.uid()::text
      AND role = coalesce(public.current_profile_role(), 'member')
    )
  );

-- Posts RLS
DROP POLICY IF EXISTS "posts_select_auth" ON public.posts;
CREATE POLICY "posts_select_auth" ON public.posts
  FOR SELECT TO authenticated
  USING (visibility = 'public' OR author_id = auth.uid()::text OR public.is_globon_admin());

DROP POLICY IF EXISTS "posts_insert_auth" ON public.posts;
CREATE POLICY "posts_insert_auth" ON public.posts
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "posts_update_auth" ON public.posts;
CREATE POLICY "posts_update_auth" ON public.posts
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid()::text OR public.is_globon_admin())
  WITH CHECK (author_id = auth.uid()::text OR public.is_globon_admin());

DROP POLICY IF EXISTS "posts_delete_auth" ON public.posts;
CREATE POLICY "posts_delete_auth" ON public.posts
  FOR DELETE TO authenticated
  USING (author_id = auth.uid()::text OR public.is_globon_admin());

-- Post Likes RLS
DROP POLICY IF EXISTS "post_likes_select_auth" ON public.post_likes;
CREATE POLICY "post_likes_select_auth" ON public.post_likes
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "post_likes_insert_auth" ON public.post_likes;
CREATE POLICY "post_likes_insert_auth" ON public.post_likes
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "post_likes_delete_auth" ON public.post_likes;
CREATE POLICY "post_likes_delete_auth" ON public.post_likes
  FOR DELETE TO authenticated
  USING (user_id = auth.uid()::text OR public.is_globon_admin());

-- Comments RLS
DROP POLICY IF EXISTS "comments_select_auth" ON public.comments;
CREATE POLICY "comments_select_auth" ON public.comments
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "comments_insert_auth" ON public.comments;
CREATE POLICY "comments_insert_auth" ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "comments_delete_auth" ON public.comments;
CREATE POLICY "comments_delete_auth" ON public.comments
  FOR DELETE TO authenticated
  USING (author_id = auth.uid()::text OR public.is_globon_admin());

-- Stories RLS
DROP POLICY IF EXISTS "stories_select_auth" ON public.stories;
CREATE POLICY "stories_select_auth" ON public.stories
  FOR SELECT TO authenticated
  USING (visibility = 'public' OR author_id = auth.uid()::text OR public.is_globon_admin());

DROP POLICY IF EXISTS "stories_insert_auth" ON public.stories;
CREATE POLICY "stories_insert_auth" ON public.stories
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "stories_delete_auth" ON public.stories;
CREATE POLICY "stories_delete_auth" ON public.stories
  FOR DELETE TO authenticated
  USING (author_id = auth.uid()::text OR public.is_globon_admin());

-- Follows RLS
DROP POLICY IF EXISTS "follows_select_auth" ON public.follows;
CREATE POLICY "follows_select_auth" ON public.follows
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "follows_insert_auth" ON public.follows;
CREATE POLICY "follows_insert_auth" ON public.follows
  FOR INSERT TO authenticated
  WITH CHECK (follower_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "follows_delete_auth" ON public.follows;
CREATE POLICY "follows_delete_auth" ON public.follows
  FOR DELETE TO authenticated
  USING (follower_id = auth.uid()::text OR public.is_globon_owner());

-- Notifications RLS
DROP POLICY IF EXISTS "notifications_select_auth" ON public.notifications;
CREATE POLICY "notifications_select_auth" ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_id = auth.uid()::text);

DROP POLICY IF EXISTS "notifications_insert_auth" ON public.notifications;
CREATE POLICY "notifications_insert_auth" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid()::text OR public.is_globon_owner());

DROP POLICY IF EXISTS "notifications_update_auth" ON public.notifications;
CREATE POLICY "notifications_update_auth" ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid()::text)
  WITH CHECK (recipient_id = auth.uid()::text);

-- Messages RLS
DROP POLICY IF EXISTS "messages_select_auth" ON public.messages;
CREATE POLICY "messages_select_auth" ON public.messages
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid()::text OR recipient_id = auth.uid()::text);

DROP POLICY IF EXISTS "messages_insert_auth" ON public.messages;
CREATE POLICY "messages_insert_auth" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid()::text OR public.is_globon_owner());

-- 4. Atomic Counter RPCs (so likes, comments, follows keep counts accurate under RLS)
CREATE OR REPLACE FUNCTION public.globon_toggle_like(p_post_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := auth.uid()::text;
  v_exists BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.post_likes WHERE post_id = p_post_id AND user_id = v_uid
  ) INTO v_exists;

  IF v_exists THEN
    DELETE FROM public.post_likes WHERE post_id = p_post_id AND user_id = v_uid;
    UPDATE public.posts
      SET likes_count = GREATEST(0, likes_count - 1), updated_at = now()
      WHERE id = p_post_id;
    RETURN false;
  ELSE
    INSERT INTO public.post_likes (post_id, user_id)
      VALUES (p_post_id, v_uid)
      ON CONFLICT (post_id, user_id) DO NOTHING;
    IF FOUND THEN
      UPDATE public.posts
        SET likes_count = likes_count + 1, updated_at = now()
        WHERE id = p_post_id;
    END IF;
    RETURN true;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.globon_add_comment(
  p_comment_id TEXT,
  p_post_id TEXT,
  p_author_name TEXT,
  p_author_avatar TEXT,
  p_text TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := auth.uid()::text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.comments (id, post_id, author_id, author_name, author_avatar, text)
  VALUES (p_comment_id, p_post_id, v_uid, left(p_author_name, 50), left(p_author_avatar, 500), left(p_text, 280));

  UPDATE public.posts
    SET comments_count = comments_count + 1, updated_at = now()
    WHERE id = p_post_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.globon_toggle_follow(p_target_uid TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT := auth.uid()::text;
  v_exists BOOLEAN;
BEGIN
  IF v_uid IS NULL OR v_uid = p_target_uid THEN
    RAISE EXCEPTION 'Invalid follow target';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.follows WHERE follower_id = v_uid AND following_id = p_target_uid
  ) INTO v_exists;

  IF v_exists THEN
    DELETE FROM public.follows WHERE follower_id = v_uid AND following_id = p_target_uid;
    UPDATE public.profiles SET followers_count = GREATEST(0, followers_count - 1), updated_at = now() WHERE uid = p_target_uid;
    UPDATE public.profiles SET following_count = GREATEST(0, following_count - 1), updated_at = now() WHERE uid = v_uid;
    RETURN false;
  ELSE
    INSERT INTO public.follows (follower_id, following_id)
      VALUES (v_uid, p_target_uid)
      ON CONFLICT (follower_id, following_id) DO NOTHING;
    IF FOUND THEN
      UPDATE public.profiles SET followers_count = followers_count + 1, updated_at = now() WHERE uid = p_target_uid;
      UPDATE public.profiles SET following_count = following_count + 1, updated_at = now() WHERE uid = v_uid;
    END IF;
    RETURN true;
  END IF;
END;
$$;

-- 5. Public Media Storage Bucket & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'globon-media',
  'globon-media',
  true,
  26214400,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "globon_media_public_read" ON storage.objects;
CREATE POLICY "globon_media_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'globon-media');

DROP POLICY IF EXISTS "globon_media_auth_upload" ON storage.objects;
CREATE POLICY "globon_media_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'globon-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_globon_owner()
    )
  );

DROP POLICY IF EXISTS "globon_media_owner_delete" ON storage.objects;
CREATE POLICY "globon_media_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'globon-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_globon_admin()
    )
  );

-- 6. Enable Realtime on key social tables
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
