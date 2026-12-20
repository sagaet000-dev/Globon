import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  LogOut,
  Moon,
  Send,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { FirebaseMigrationSummary } from '../utils/firebaseMigration';
import {
  GlobonMessage,
  GlobonNotification,
  GlobonProfile,
  MediaKind,
  SCHEMA_LIMITS,
  UserRole,
} from '../types';
import { formatRelativeTime, formatRoleLabel } from '../utils/formatters';
import { MediaImage } from './MediaImage';

interface NotificationsDrawerProps {
  notifications: GlobonNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectActor: (actorId: string) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  notifications,
  onClose,
  onMarkAllRead,
  onSelectActor,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161A]/40 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[420px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-t-[32px] sm:rounded-[32px] overflow-hidden globon-dock-shadow animate-globon-in max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="globon-mint-wash-profile px-6 pt-5 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#14161A] fill-[#14161A] dark:text-[#F3F5F8] dark:fill-[#F3F5F8]" />
            <h3 className="font-display text-lg font-bold text-[#14161A] dark:text-[#F3F5F8]">Activity</h3>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="h-9 px-3 rounded-full bg-white dark:bg-[#1C232E] text-xs font-semibold text-[#14161A] dark:text-[#F3F5F8] hover:bg-[#F5F6F8] dark:hover:bg-[#242C3A] flex items-center gap-1 shadow-sm cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#1FB982] dark:text-[#30E3A9]" />
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-2 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="text-sm text-[#8C939D] dark:text-[#8F99A8] text-center py-8">You are all caught up.</p>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => {
                  onSelectActor(notif.actorId);
                  onClose();
                }}
                className={`w-full p-3 rounded-2xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  notif.read
                    ? 'hover:bg-[#F5F6F8] dark:hover:bg-white/[0.05]'
                    : 'bg-[#EEFEF8] dark:bg-[#1AD99B]/12 hover:bg-[#E1FCF2] dark:hover:bg-[#1AD99B]/18'
                }`}
              >
                <div className="w-10 h-10 rounded-full overflow-hidden shrink-0">
                  <MediaImage
                    src={notif.actorAvatar}
                    alt={notif.actorName}
                    avatarName={notif.actorName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] text-[#14161A] dark:text-[#F3F5F8] leading-snug">
                    <span className="font-semibold">{notif.actorName}</span> {notif.message}
                  </p>
                  <span className="text-[11.5px] text-[#8C939D] dark:text-[#8F99A8]">
                    {formatRelativeTime(notif.createdAtMs)}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface MessagesDrawerProps {
  profiles: GlobonProfile[];
  messages: GlobonMessage[];
  currentUserId: string;
  initialPeerId?: string | null;
  onClose: () => void;
  onSendMessage: (recipient: GlobonProfile, text: string) => Promise<void>;
}

export const MessagesDrawer: React.FC<MessagesDrawerProps> = ({
  profiles,
  messages,
  currentUserId,
  initialPeerId,
  onClose,
  onSendMessage,
}) => {
  const peers = profiles.filter((p) => p.uid !== currentUserId);
  const [selectedPeerId, setSelectedPeerId] = useState<string>(
    initialPeerId && peers.some((p) => p.uid === initialPeerId)
      ? initialPeerId
      : peers[0]?.uid || ''
  );
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const activePeer = peers.find((p) => p.uid === selectedPeerId) || peers[0];
  const thread = messages.filter(
    (m) =>
      (m.senderId === currentUserId && m.recipientId === activePeer?.uid) ||
      (m.senderId === activePeer?.uid && m.recipientId === currentUserId)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !text.trim() || sending) return;
    setSending(true);
    try {
      await onSendMessage(activePeer, text.trim().slice(0, SCHEMA_LIMITS.MESSAGE_TEXT_MAX));
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161A]/40 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[460px] h-[80vh] max-h-[640px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-t-[32px] sm:rounded-[32px] overflow-hidden globon-dock-shadow animate-globon-in flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="globon-mint-wash-profile px-6 pt-5 pb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#14161A] dark:text-[#F3F5F8]">Messages</h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA6B5]">Direct chats on Globon</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close messages"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Peer Selector Row */}
        <div className="px-4 py-3 border-b border-[#EEF0F3] dark:border-white/[0.07] flex items-center gap-2 overflow-x-auto no-scrollbar">
          {peers.length === 0 ? (
            <span className="text-xs text-[#8C939D] dark:text-[#8F99A8]">
              No other members have joined yet.
            </span>
          ) : (
            peers.map((peer) => {
              const active = peer.uid === activePeer?.uid;
              return (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() => setSelectedPeerId(peer.uid)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full shrink-0 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14161A] dark:bg-[#F3F5F8] text-white dark:text-[#14161A]'
                      : 'bg-[#F5F6F8] dark:bg-[#1E2531] text-[#4B5563] dark:text-[#B4BDCB] hover:bg-[#EAECEF] dark:hover:bg-[#262F3D]'
                  }`}
                >
                  <div className="w-6 h-6 rounded-full overflow-hidden">
                    <MediaImage
                      src={peer.avatarUrl}
                      kind={peer.avatarKind}
                      alt={peer.displayName}
                      avatarName={peer.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="whitespace-nowrap">{peer.displayName.split(' ')[0]}</span>
                </button>
              );
            })
          )}
        </div>

        {/* Thread Body */}
        <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-[#F8F9FB] dark:bg-[#0E1218]">
          {!activePeer ? (
            <div className="text-center py-10 text-xs text-[#8C939D] dark:text-[#8F99A8]">
              Once other people sign in to Globon, you can start direct conversations here.
            </div>
          ) : thread.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#8C939D] dark:text-[#8F99A8]">
              Say hello to {activePeer.displayName}.
            </div>
          ) : (
            thread.map((msg) => {
              const isMine = msg.senderId === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMine && (
                    <div className="w-7 h-7 rounded-full overflow-hidden shrink-0">
                      <MediaImage
                        src={msg.senderAvatar}
                        alt={msg.senderName}
                        avatarName={msg.senderName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div
                    className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-[13.5px] leading-snug ${
                      isMine
                        ? 'bg-[#1AD99B] text-[#14161A] rounded-br-md font-medium'
                        : 'bg-white dark:bg-[#1B222E] text-[#14161A] dark:text-[#F3F5F8] rounded-bl-md shadow-xs'
                    }`}
                  >
                    <p className="break-words">{msg.text}</p>
                    <span
                      className={`block mt-1 text-[10px] ${
                        isMine ? 'text-[#14161A]/65 text-right' : 'text-[#8C939D] dark:text-[#8F99A8]'
                      }`}
                    >
                      {formatRelativeTime(msg.createdAtMs)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Message Input */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 bg-white dark:bg-[#151A22] border-t border-[#EEF0F3] dark:border-white/[0.07] flex items-center gap-2"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={SCHEMA_LIMITS.MESSAGE_TEXT_MAX}
            placeholder={activePeer ? `Message ${activePeer.displayName}...` : 'Write a message...'}
            className="flex-1 h-11 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] px-4 text-sm text-[#14161A] dark:text-[#F3F5F8] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-2 focus:ring-[#1AD99B]"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending || !activePeer}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-40 text-[#14161A] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

interface LightboxModalProps {
  items: { url: string; kind: MediaKind }[];
  initialIndex: number;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  items,
  initialIndex,
  onClose,
}) => {
  const [idx, setIdx] = useState(initialIndex);
  const current = items[idx];
  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-[560px] w-full animate-globon-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close media preview"
          className="absolute -top-12 right-0 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="rounded-[28px] overflow-hidden bg-[#14161A] aspect-[3/4] max-h-[78vh] mx-auto shadow-2xl">
          <MediaImage
            src={current.url}
            kind={current.kind}
            alt={`Media ${idx + 1} of ${items.length}`}
            controls={current.kind === 'video'}
            muted={false}
            className="w-full h-full object-contain bg-black"
          />
        </div>

        {items.length > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev - 1 + items.length) % items.length)}
              aria-label="Previous item"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-white/80 tabular-nums">
              {idx + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev + 1) % items.length)}
              aria-label="Next item"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface MenuDrawerProps {
  userEmail?: string | null;
  role: UserRole;
  savedCount: number;
  showSavedOnly: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleSavedOnly: () => void;
  onMigrateFirebase?: (onStatus?: (msg: string) => void) => Promise<FirebaseMigrationSummary>;
  onSignOut: () => void;
  onClose: () => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  userEmail,
  role,
  savedCount,
  showSavedOnly,
  isDark,
  onToggleTheme,
  onToggleSavedOnly,
  onMigrateFirebase,
  onSignOut,
  onClose,
}) => {
  const roleLabel = formatRoleLabel(role);
  const [migrating, setMigrating] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState<string | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);

  const handleRunMigration = async () => {
    if (!onMigrateFirebase || migrating) return;
    setMigrating(true);
    setMigrationError(null);
    setMigrationStatus('Başlatılıyor...');
    try {
      const summary = await onMigrateFirebase(setMigrationStatus);
      setMigrationStatus(
        `Tamamlandı: ${summary.profiles} profil, ${summary.posts} gönderi, ${summary.stories} hikaye, ${summary.mediaFiles} medya aktarıldı.`
      );
    } catch (err) {
      setMigrationStatus(null);
      setMigrationError(err instanceof Error ? err.message : 'Aktarım tamamlanamadı.');
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161A]/40 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[390px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-t-[32px] sm:rounded-[32px] overflow-hidden globon-dock-shadow animate-globon-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="globon-mint-wash-profile px-6 pt-5 pb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#14161A] dark:text-[#F3F5F8]">Globon Menu</h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA6B5]">
              {userEmail || 'Signed in'}
              {roleLabel ? ` · ${roleLabel}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          {roleLabel && (
            <div className="px-4 py-3 rounded-2xl bg-[#EEFEF8] dark:bg-[#1AD99B]/12 flex items-center gap-2.5 text-xs font-semibold text-[#14161A] dark:text-[#DCE2EC]">
              <Shield className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9] shrink-0" />
              <span>
                {role === 'owner'
                  ? 'Owner & Admin access active — you can moderate content and manage admins.'
                  : 'Admin access active — you can moderate posts and stories.'}
              </span>
            </div>
          )}

          {role === 'owner' && onMigrateFirebase && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleRunMigration}
                disabled={migrating}
                className="w-full h-12 px-4 rounded-2xl bg-[#1AD99B] hover:bg-[#14C58C] disabled:opacity-60 flex items-center justify-between text-sm font-bold text-[#14161A] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <CloudDownload className="w-4 h-4" />
                  {migrating ? 'Veriler Aktarılıyor...' : 'Eski Firebase Verilerini Aktar'}
                </span>
              </button>
              {migrationStatus && (
                <p className="px-3 py-2 rounded-xl bg-[#EEFEF8] dark:bg-[#1AD99B]/12 text-[11.5px] font-medium text-[#146B4F] dark:text-[#6AF3CF] leading-snug">
                  {migrationStatus}
                </p>
              )}
              {migrationError && (
                <p className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-[11.5px] font-medium text-rose-700 dark:text-rose-400 leading-snug">
                  {migrationError}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full h-12 px-4 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#232B38] flex items-center justify-between text-sm font-semibold text-[#14161A] dark:text-[#F3F5F8] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Sun className="w-4 h-4 text-[#1AD99B]" />
              ) : (
                <Moon className="w-4 h-4 text-[#1FB982]" />
              )}
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </span>
            <span className="text-xs text-[#8C939D] dark:text-[#8F99A8]">
              {isDark ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleSavedOnly();
              onClose();
            }}
            className="w-full h-12 px-4 rounded-2xl bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#232B38] flex items-center justify-between text-sm font-semibold text-[#14161A] dark:text-[#F3F5F8] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Bookmark className="w-4 h-4 text-[#1FB982] dark:text-[#30E3A9]" />
              {showSavedOnly ? 'Show All Feed Posts' : 'View Saved Posts'}
            </span>
            <span className="text-xs text-[#8C939D] dark:text-[#8F99A8] tabular-nums">{savedCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSignOut();
              onClose();
            }}
            className="w-full h-12 px-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log out of Globon
          </button>
        </div>
      </div>
    </div>
  );
};
