import React, { useRef, useState } from 'react';
import { Film, ImagePlus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { MediaKind, SCHEMA_LIMITS } from '../types';
import { UploadedMediaRef, uploadUserMediaFile } from '../utils/mediaUpload';
import { inferMediaKindFromUrl } from '../utils/formatters';

interface ComposerModalProps {
  initialMode: 'post' | 'story';
  onClose: () => void;
  onPublishPost: (payload: {
    content: string;
    community: string;
    images: string[];
    mediaKinds: MediaKind[];
  }) => Promise<void>;
  onPublishStory: (payload: {
    mediaUrl: string;
    mediaKind: MediaKind;
    caption: string;
  }) => Promise<void>;
}

export const ComposerModal: React.FC<ComposerModalProps> = ({
  initialMode,
  onClose,
  onPublishPost,
  onPublishStory,
}) => {
  const [mode, setMode] = useState<'post' | 'story'>(initialMode);
  const [content, setContent] = useState('');
  const [community, setCommunity] = useState('globon');
  const [postMedia, setPostMedia] = useState<UploadedMediaRef[]>([]);
  const [storyMedia, setStoryMedia] = useState<UploadedMediaRef | null>(null);
  const [customUrl, setCustomUrl] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setError('');
    setUploading(true);
    setUploadPct(5);

    try {
      if (mode === 'story') {
        const uploaded = await uploadUserMediaFile(files[0], {
          purpose: 'story',
          onProgress: setUploadPct,
        });
        setStoryMedia(uploaded);
      } else {
        const remainingSlots = Math.max(1, SCHEMA_LIMITS.POST_IMAGES_MAX - postMedia.length);
        const batchFiles = files.slice(0, remainingSlots);
        const uploadedItems: UploadedMediaRef[] = [];
        for (const file of batchFiles) {
          const uploaded = await uploadUserMediaFile(file, {
            purpose: 'post',
            onProgress: setUploadPct,
          });
          uploadedItems.push(uploaded);
        }
        setPostMedia((prev) => [...prev, ...uploadedItems].slice(0, SCHEMA_LIMITS.POST_IMAGES_MAX));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try another file.');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleAddExternalUrl = () => {
    const trimmed = customUrl.trim().slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX);
    if (!trimmed) return;
    if (!/^https?:\/\/.+/.test(trimmed)) {
      setError('Enter a valid photo or video URL starting with https://');
      return;
    }
    setError('');
    const kind = inferMediaKindFromUrl(trimmed);
    const ref: UploadedMediaRef = { uri: trimmed, kind, previewUrl: trimmed };
    if (mode === 'story') {
      setStoryMedia(ref);
    } else {
      setPostMedia((prev) => [...prev, ref].slice(0, SCHEMA_LIMITS.POST_IMAGES_MAX));
    }
    setCustomUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'post') {
        const cleanedContent = content.trim().slice(0, SCHEMA_LIMITS.POST_CONTENT_MAX);
        const cleanedCommunity =
          community.trim().replace(/[^a-zA-Z0-9_.\- ]/g, '').slice(0, SCHEMA_LIMITS.COMMUNITY_MAX) ||
          'globon';
        if (!cleanedContent && postMedia.length === 0) {
          setError('Add a photo/video or write a caption to publish.');
          setSubmitting(false);
          return;
        }
        await onPublishPost({
          content: cleanedContent,
          community: cleanedCommunity,
          images: postMedia.map((m) => m.uri),
          mediaKinds: postMedia.map((m) => m.kind),
        });
      } else {
        if (!storyMedia) {
          setError('Upload a photo or video from your device for your story.');
          setSubmitting(false);
          return;
        }
        await onPublishStory({
          mediaUrl: storyMedia.uri,
          mediaKind: storyMedia.kind,
          caption: storyCaption.trim().slice(0, SCHEMA_LIMITS.STORY_CAPTION_MAX),
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161A]/45 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[460px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-t-[32px] sm:rounded-[32px] overflow-hidden globon-dock-shadow animate-globon-in max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mint Header Bar */}
        <div className="globon-mint-wash-profile px-6 pt-5 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-1 bg-white/85 dark:bg-[#1C232E]/90 p-1 rounded-full shadow-sm">
            <button
              type="button"
              onClick={() => {
                setMode('post');
                setError('');
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'post'
                  ? 'bg-[#14161A] dark:bg-[#1AD99B] text-white dark:text-[#14161A]'
                  : 'text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
              }`}
            >
              New Post
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('story');
                setError('');
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'story'
                  ? 'bg-[#14161A] dark:bg-[#1AD99B] text-white dark:text-[#14161A]'
                  : 'text-[#6B7280] dark:text-[#9CA6B5] hover:text-[#14161A] dark:hover:text-[#F3F5F8]'
              }`}
            >
              Add Story
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="w-10 h-10 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-sm hover:bg-[#F5F6F8] dark:hover:bg-[#242C3A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hidden Native File Pickers for Photo & Video */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple={mode === 'post'}
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          multiple={mode === 'post'}
          onChange={handleFileChange}
          className="hidden"
        />

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {mode === 'post' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-1.5">
                  Community
                </label>
                <input
                  type="text"
                  value={community}
                  onChange={(e) => setCommunity(e.target.value)}
                  maxLength={SCHEMA_LIMITS.COMMUNITY_MAX}
                  placeholder="globon"
                  className="w-full h-11 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-sm text-[#14161A] dark:text-[#F3F5F8] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5]">
                    Caption (use @username to mention)
                  </label>
                  <span className="text-[11px] text-[#8C939D] dark:text-[#8F99A8] tabular-nums">
                    {content.length}/{SCHEMA_LIMITS.POST_CONTENT_MAX}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  maxLength={SCHEMA_LIMITS.POST_CONTENT_MAX}
                  placeholder="Share your photo, video, or update with Globon..."
                  className="w-full rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] p-4 text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B] resize-none"
                />
              </div>

              {/* Upload Real Photo or Video Controls */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5]">
                    Upload Photos or Videos (up to 3)
                  </span>
                  <span className="text-[11px] font-semibold text-[#1FB982] dark:text-[#30E3A9] tabular-nums">
                    {postMedia.length}/3 added
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={uploading || postMedia.length >= SCHEMA_LIMITS.POST_IMAGES_MAX}
                    onClick={() => photoInputRef.current?.click()}
                    className="h-12 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-45 text-[#14161A] dark:text-[#F3F5F8] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9]" />
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    disabled={uploading || postMedia.length >= SCHEMA_LIMITS.POST_IMAGES_MAX}
                    onClick={() => videoInputRef.current?.click()}
                    className="h-12 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-45 text-[#14161A] dark:text-[#F3F5F8] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9]" />
                    Upload Video
                  </button>
                </div>

                {uploading && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280] dark:text-[#9CA6B5] mb-1">
                      <span>Uploading media...</span>
                      <span className="tabular-nums">{uploadPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EEF0F3] dark:bg-[#242C3A] overflow-hidden">
                      <div
                        className="h-full bg-[#1AD99B] transition-all duration-150"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {postMedia.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2.5">
                    {postMedia.map((item, idx) => (
                      <div
                        key={item.uri}
                        className="relative h-24 rounded-2xl overflow-hidden bg-[#14161A]"
                      >
                        {item.kind === 'video' ? (
                          <video
                            src={item.previewUrl}
                            className="w-full h-full object-cover"
                            muted
                            loop
                            autoPlay
                            playsInline
                          />
                        ) : (
                          <img
                            src={item.previewUrl}
                            alt={`Upload ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPostMedia((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove uploaded item"
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <span className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-2">
                  Upload Story Photo or Video
                </span>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => photoInputRef.current?.click()}
                    className="h-12 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-45 text-[#14161A] dark:text-[#F3F5F8] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9]" />
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => videoInputRef.current?.click()}
                    className="h-12 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-45 text-[#14161A] dark:text-[#F3F5F8] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9]" />
                    Upload Video
                  </button>
                </div>

                {uploading && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280] dark:text-[#9CA6B5] mb-1">
                      <span>Uploading story media...</span>
                      <span className="tabular-nums">{uploadPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EEF0F3] dark:bg-[#242C3A] overflow-hidden">
                      <div
                        className="h-full bg-[#1AD99B] transition-all duration-150"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {storyMedia ? (
                  <div className="mt-3 relative h-56 rounded-[24px] overflow-hidden bg-[#14161A]">
                    {storyMedia.kind === 'video' ? (
                      <video
                        src={storyMedia.previewUrl}
                        className="w-full h-full object-cover"
                        autoPlay
                        loop
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        src={storyMedia.previewUrl}
                        alt="Story preview"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setStoryMedia(null)}
                      aria-label="Remove story media"
                      className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 h-36 rounded-[24px] border border-dashed border-[#D5DCE4] dark:border-white/[0.14] bg-[#FAFBFD] dark:bg-[#11161E] flex flex-col items-center justify-center text-center px-4">
                    <Upload className="w-5 h-5 text-[#1FB982] dark:text-[#30E3A9]" />
                    <p className="mt-2 text-xs font-semibold text-[#14161A] dark:text-[#F3F5F8]">
                      Select a photo or video from your device
                    </p>
                    <p className="text-[11px] text-[#8C939D] dark:text-[#8F99A8] mt-0.5">
                      Supports JPG, PNG, WebP, MP4, WebM, MOV (videos up to 8 MB)
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-1.5">
                  Story Note (optional)
                </label>
                <input
                  type="text"
                  value={storyCaption}
                  onChange={(e) => setStoryCaption(e.target.value)}
                  maxLength={SCHEMA_LIMITS.STORY_CAPTION_MAX}
                  placeholder="Add a note to your story..."
                  className="w-full h-11 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
                />
              </div>
            </>
          )}

          {/* Optional Direct Photo / Video URL */}
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Or paste a direct photo/video URL (https://...)"
              className="flex-1 h-10 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-xs text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
            />
            <button
              type="button"
              onClick={handleAddExternalUrl}
              className="h-10 px-4 rounded-full bg-[#EEF0F3] dark:bg-[#232B38] hover:bg-[#E2E6EC] dark:hover:bg-[#2C3647] text-xs font-semibold text-[#14161A] dark:text-[#F3F5F8] cursor-pointer whitespace-nowrap"
            >
              Add URL
            </button>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2 rounded-xl break-words overflow-hidden">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full h-12 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-50 text-[#14161A] font-display font-bold text-sm globon-fab-shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {submitting
              ? 'Publishing...'
              : mode === 'post'
              ? 'Publish to Globon'
              : 'Share Story'}
          </button>
        </form>
      </div>
    </div>
  );
};
