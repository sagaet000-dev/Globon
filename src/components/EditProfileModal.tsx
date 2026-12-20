import React, { useRef, useState } from 'react';
import { Film, ImagePlus, Trash2, X } from 'lucide-react';
import { GlobonProfile, MediaKind, SCHEMA_LIMITS } from '../types';
import { uploadUserMediaFile } from '../utils/mediaUpload';
import { MediaImage } from './MediaImage';

interface EditProfileModalProps {
  profile: GlobonProfile;
  onClose: () => void;
  onSave: (updates: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string;
    avatarKind: MediaKind;
  }) => Promise<void>;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  profile,
  onClose,
  onSave,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [avatarKind, setAvatarKind] = useState<MediaKind>(profile.avatarKind || 'image');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploading(true);
    setUploadPct(10);
    try {
      const uploaded = await uploadUserMediaFile(file, {
        purpose: 'avatar',
        onProgress: setUploadPct,
      });
      setAvatarUrl(uploaded.uri);
      setAvatarKind(uploaded.kind);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload profile media.');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    const cleanUser = username.trim().replace(/^@/, '').slice(0, SCHEMA_LIMITS.USERNAME_MAX);
    const cleanBio = bio.trim().slice(0, SCHEMA_LIMITS.BIO_MAX);
    const cleanAvatar = avatarUrl.trim().slice(0, SCHEMA_LIMITS.AVATAR_URL_MAX);

    if (!cleanName) {
      setError('Display name is required.');
      return;
    }
    if (
      cleanUser.length < SCHEMA_LIMITS.USERNAME_MIN ||
      !SCHEMA_LIMITS.USERNAME_PATTERN.test(cleanUser)
    ) {
      setError('Username must be 2–30 characters (letters, numbers, underscores, or dots).');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        displayName: cleanName,
        username: cleanUser,
        bio: cleanBio,
        avatarUrl: cleanAvatar,
        avatarKind: cleanAvatar ? avatarKind : 'image',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161A]/45 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[440px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-t-[32px] sm:rounded-[32px] overflow-hidden globon-dock-shadow animate-globon-in max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="globon-mint-wash-profile px-6 pt-5 pb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#14161A] dark:text-[#F3F5F8]">Edit Profile</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit profile"
            className="w-10 h-10 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-sm hover:bg-[#F5F6F8] dark:hover:bg-[#242C3A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Native File Pickers for Photo PP & Video PP */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarFile}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          onChange={handleAvatarFile}
          className="hidden"
        />

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Live Circular Photo / Video PP Preview + Upload Controls */}
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-[#E8FDF5] dark:ring-[#1AD99B]/25 shadow-sm bg-white dark:bg-[#1C232E]">
              <MediaImage
                src={avatarUrl}
                kind={avatarKind}
                alt={displayName}
                avatarName={displayName}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="mt-3.5 flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={uploading}
                onClick={() => photoInputRef.current?.click()}
                className="h-9 px-3.5 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-50 text-xs font-bold text-[#14161A] dark:text-[#F3F5F8] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#1FB982] dark:text-[#30E3A9]" />
                Photo PP
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => videoInputRef.current?.click()}
                className="h-9 px-3.5 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#E8FDF5] dark:hover:bg-[#1AD99B]/15 disabled:opacity-50 text-xs font-bold text-[#14161A] dark:text-[#F3F5F8] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-[#1FB982] dark:text-[#30E3A9]" />
                Video PP
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setAvatarUrl('');
                    setAvatarKind('image');
                  }}
                  aria-label="Remove profile picture"
                  className="h-9 px-3 rounded-full bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>

            {uploading && (
              <div className="w-full mt-3">
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#9CA6B5] mb-1">
                  <span>Uploading profile media...</span>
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
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              className="w-full h-11 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-sm text-[#14161A] dark:text-[#F3F5F8] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-1">Username</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#8C939D] dark:text-[#8F99A8]">@</span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={SCHEMA_LIMITS.USERNAME_MAX}
                className="w-full h-11 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] pl-8 pr-4 text-sm text-[#14161A] dark:text-[#F3F5F8] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA6B5] mb-1">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={SCHEMA_LIMITS.BIO_MAX}
              className="w-full rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] p-3.5 text-sm text-[#14161A] dark:text-[#F3F5F8] focus:outline-none focus:ring-2 focus:ring-[#1AD99B] resize-none"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2 rounded-xl break-words overflow-hidden">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-11 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#242C3A] text-sm font-semibold text-[#14161A] dark:text-[#F3F5F8] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-1 h-11 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-50 text-sm font-bold text-[#14161A] transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
