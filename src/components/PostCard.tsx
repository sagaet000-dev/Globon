import React, { useState } from 'react';
import { Bookmark, Heart, MessageCircle, Send, Share2, Trash2 } from 'lucide-react';
import { GlobonComment, GlobonPost, MediaKind, SCHEMA_LIMITS, UserRole } from '../types';
import { formatCompactCount, formatRelativeTime, formatRoleLabel } from '../utils/formatters';
import { MediaImage } from './MediaImage';

interface PostCardProps {
  post: GlobonPost;
  authorRole?: UserRole;
  authorAvatarKind?: MediaKind;
  isLiked: boolean;
  isSaved: boolean;
  canDelete: boolean;
  comments: GlobonComment[];
  onToggleLike: (post: GlobonPost) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (post: GlobonPost, text: string) => Promise<void>;
  onDeletePost: (post: GlobonPost) => void;
  onSelectAuthor: (authorId: string, username: string) => void;
  onSelectMention: (username: string) => void;
  onOpenLightbox: (items: { url: string; kind: MediaKind }[], startIndex: number) => void;
  onShare: (post: GlobonPost) => void;
  compact?: boolean;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  authorRole,
  authorAvatarKind = 'image',
  isLiked,
  isSaved,
  canDelete,
  comments,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onSelectAuthor,
  onSelectMention,
  onOpenLightbox,
  onShare,
  compact = false,
}) => {
  const [showComments, setShowComments] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const roleLabel = formatRoleLabel(authorRole);

  const renderRichContent = (text: string) => {
    const parts = text.split(/(@[a-zA-Z0-9_.]+)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('@') && part.length > 1) {
        const handle = part.slice(1);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectMention(handle)}
            className="text-[#1FB982] hover:text-[#159B6B] font-medium transition-colors cursor-pointer inline"
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = commentInput.trim().slice(0, SCHEMA_LIMITS.COMMENT_TEXT_MAX);
    if (!cleaned || submittingComment) return;
    setSubmittingComment(true);
    try {
      await onAddComment(post, cleaned);
      setCommentInput('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const mediaItems = post.images.slice(0, 3).map((url, idx) => ({
    url,
    kind: (post.mediaKinds?.[idx] || 'image') as MediaKind,
  }));

  return (
    <article className="bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.06] rounded-[28px] p-5 globon-card-shadow transition-colors duration-200 animate-globon-in">
      {/* Author Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelectAuthor(post.authorId, post.authorUsername)}
          className="flex items-center gap-3 text-left group min-w-0 cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 ring-2 ring-[#F5F6F8] dark:ring-[#262F3D]">
            <MediaImage
              src={post.authorAvatar}
              kind={authorAvatarKind}
              alt={post.authorName}
              avatarName={post.authorName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-[15px] font-bold text-[#14161A] dark:text-[#F3F5F8] leading-tight truncate group-hover:text-[#1FB982] dark:group-hover:text-[#30E3A9] transition-colors">
                {post.authorName}
              </span>
              {roleLabel && (
                <span className="text-[11.5px] font-semibold text-[#1FB982] dark:text-[#30E3A9] whitespace-nowrap shrink-0">
                  · {roleLabel}
                </span>
              )}
            </div>
            <div className="text-[12.5px] text-[#8C939D] dark:text-[#8F99A8] leading-snug mt-0.5 truncate">
              Posted in {post.community} - {formatRelativeTime(post.createdAtMs)}
            </div>
          </div>
        </button>

        {canDelete && (
          <button
            type="button"
            onClick={() => onDeletePost(post)}
            aria-label="Delete post"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#9CA3AF] dark:text-[#7F8A9B] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Post Copy */}
      {post.content.trim().length > 0 && (
        <p className="mt-3.5 text-[14.5px] leading-[1.52] text-[#1D2129] dark:text-[#DCE2EC] dark:tracking-[0.008em] whitespace-pre-wrap break-words">
          {renderRichContent(post.content)}
        </p>
      )}

      {/* Signature Fanned 3-Media Collage Stack (Photos & Videos) */}
      {mediaItems.length === 3 && (
        <div
          className={`relative mt-5 ${compact ? 'h-[190px]' : 'h-[235px] sm:h-[255px]'} w-full flex items-center justify-center select-none overflow-hidden rounded-[22px]`}
        >
          <button
            type="button"
            onClick={() => onOpenLightbox(mediaItems, 0)}
            aria-label="View first collage item"
            className="absolute left-[4%] sm:left-[6%] bottom-1 w-[46%] h-[82%] rounded-[20px] overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.1)] -rotate-[8deg] origin-bottom-left hover:scale-[1.03] hover:-rotate-[5deg] transition-transform duration-200 cursor-pointer z-10 border border-white/60 dark:border-white/15"
          >
            <MediaImage
              src={mediaItems[0].url}
              kind={mediaItems[0].kind}
              alt="Collage left frame"
              showVideoBadge
              className="w-full h-full object-cover"
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenLightbox(mediaItems, 2)}
            aria-label="View third collage item"
            className="absolute right-[4%] sm:right-[6%] bottom-2 w-[46%] h-[84%] rounded-[20px] overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.1)] rotate-[8deg] origin-bottom-right hover:scale-[1.03] hover:rotate-[5deg] transition-transform duration-200 cursor-pointer z-10 border border-white/60 dark:border-white/15"
          >
            <MediaImage
              src={mediaItems[2].url}
              kind={mediaItems[2].kind}
              alt="Collage right frame"
              showVideoBadge
              className="w-full h-full object-cover"
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenLightbox(mediaItems, 1)}
            aria-label="View featured collage item"
            className="relative w-[52%] h-[92%] translate-y-2 rounded-[22px] overflow-hidden shadow-[0_14px_34px_rgba(15,23,42,0.18)] ring-2 ring-white/80 dark:ring-[#151A22] hover:scale-[1.02] transition-transform duration-200 cursor-pointer z-20"
          >
            <MediaImage
              src={mediaItems[1].url}
              kind={mediaItems[1].kind}
              alt="Collage featured frame"
              showVideoBadge
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      )}

      {mediaItems.length === 2 && (
        <div className="grid grid-cols-2 gap-2.5 mt-4">
          {mediaItems.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onOpenLightbox(mediaItems, i)}
              className="h-[195px] rounded-[20px] overflow-hidden shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <MediaImage
                src={item.url}
                kind={item.kind}
                alt={`Post media ${i + 1}`}
                showVideoBadge
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {mediaItems.length === 1 && (
        <button
          type="button"
          onClick={() => onOpenLightbox(mediaItems, 0)}
          className="mt-4 w-full h-[250px] rounded-[22px] overflow-hidden shadow-sm hover:opacity-95 transition-opacity block cursor-pointer"
        >
          <MediaImage
            src={mediaItems[0].url}
            kind={mediaItems[0].kind}
            alt="Post media"
            showVideoBadge
            className="w-full h-full object-cover"
          />
        </button>
      )}

      {/* Subtle Interactive Action Row */}
      <div className="mt-4 pt-3 border-t border-[#F1F3F6] dark:border-white/[0.07] flex items-center justify-between text-[#8C939D] dark:text-[#8F99A8]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleLike(post)}
            className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
              isLiked
                ? 'text-[#14161A] dark:text-[#30E3A9] bg-[#E8FDF5] dark:bg-[#1AD99B]/15'
                : 'text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06]'
            }`}
          >
            <Heart
              className={`w-[17px] h-[17px] transition-transform duration-150 ${
                isLiked ? 'fill-[#1AD99B] text-[#1AD99B] scale-110' : ''
              }`}
            />
            <span className="tabular-nums">{formatCompactCount(post.likesCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
              showComments
                ? 'text-[#14161A] dark:text-[#F3F5F8] bg-[#F5F6F8] dark:bg-white/[0.08]'
                : 'text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06]'
            }`}
          >
            <MessageCircle className="w-[17px] h-[17px]" />
            <span className="tabular-nums">{formatCompactCount(Math.max(post.commentsCount, comments.length))}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onShare(post)}
            aria-label="Share post"
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Share2 className="w-[17px] h-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(post.id)}
            aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
            className={`min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'text-[#1FB982] dark:text-[#30E3A9] bg-[#E8FDF5] dark:bg-[#1AD99B]/15'
                : 'text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-white/[0.06]'
            }`}
          >
            <Bookmark className={`w-[17px] h-[17px] ${isSaved ? 'fill-[#1FB982] dark:fill-[#30E3A9]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Expandable Comments Drawer */}
      {showComments && (
        <div className="mt-3 pt-3 border-t border-[#F1F3F6] dark:border-white/[0.07] space-y-3 animate-globon-in">
          {comments.length === 0 ? (
            <p className="text-xs text-[#8C939D] dark:text-[#8F99A8]">No replies yet. Start the conversation.</p>
          ) : (
            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {comments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 mt-0.5">
                    <MediaImage
                      src={comment.authorAvatar}
                      alt={comment.authorName}
                      avatarName={comment.authorName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 bg-[#F5F6F8] dark:bg-[#1C222D] rounded-2xl px-3.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#14161A] dark:text-[#F3F5F8]">
                        {comment.authorName}
                      </span>
                      <span className="text-[11px] text-[#8C939D] dark:text-[#8F99A8]">
                        {formatRelativeTime(comment.createdAtMs)}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#2B303A] dark:text-[#D2D8E2] mt-0.5 leading-snug break-words">
                      {comment.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              maxLength={SCHEMA_LIMITS.COMMENT_TEXT_MAX}
              placeholder="Add a reply..."
              className="flex-1 h-10 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-[13px] text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
            />
            <button
              type="submit"
              disabled={!commentInput.trim() || submittingComment}
              aria-label="Send comment"
              className="w-10 h-10 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-40 text-[#14161A] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
};
