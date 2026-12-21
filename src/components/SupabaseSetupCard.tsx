import React, { useState } from 'react';
import { Check, Copy, Database, ExternalLink, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import schemaSql from '../../supabase/schema.sql?raw';

interface SupabaseSetupCardProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onRecheck: () => Promise<void>;
  onSignOut: () => void;
}

export const SupabaseSetupCard: React.FC<SupabaseSetupCardProps> = ({
  isDark,
  onToggleTheme,
  onRecheck,
  onSignOut,
}) => {
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#090B0E] flex items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-[560px] bg-white dark:bg-[#151A22] dark:border dark:border-white/[0.08] rounded-[34px] overflow-hidden globon-card-shadow animate-globon-in">
        <div className="globon-mint-wash-profile px-6 pt-6 pb-6">
          <div className="flex items-center justify-between mb-4">
            <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#14161A] dark:text-[#F3F5F8]">
              Globon
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-9 h-9 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#1AD99B]" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="w-9 h-9 rounded-full bg-white dark:bg-[#1C232E] text-[#14161A] dark:text-[#F3F5F8] flex items-center justify-center shadow-xs cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#1C232E] shadow-sm flex items-center justify-center">
            <Database className="w-7 h-7 text-[#1FB982] dark:text-[#30E3A9]" />
          </div>
          <h1 className="mt-4 font-display text-[22px] font-bold tracking-[-0.02em] text-[#14161A] dark:text-[#F3F5F8]">
            Supabase tablolarını tek tıkla oluşturun
          </h1>
          <p className="mt-1.5 text-sm text-[#5B6470] dark:text-[#9CA6B5] leading-relaxed">
            Globon artık Supabase&apos;e bağlı. İlk kez kullanmadan önce aşağıdaki SQL kurulum kodunu
            Supabase SQL Editor&apos;a yapıştırıp <strong>Run</strong> butonuna basın.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="h-12 px-4 rounded-full bg-[#1AD99B] hover:bg-[#14C58C] text-[#14161A] font-display text-sm font-bold globon-fab-shadow flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'SQL Kopyalandı!' : '1. SQL Kodunu Kopyala'}
            </button>

            <a
              href="https://supabase.com/dashboard/project/mhcoefqlbkanygyrkpxj/sql/new"
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-4 rounded-full bg-[#14161A] dark:bg-[#F3F5F8] hover:opacity-90 text-white dark:text-[#14161A] font-display text-sm font-bold flex items-center justify-center gap-2 transition-opacity"
            >
              <ExternalLink className="w-4 h-4" />
              2. SQL Editor&apos;ı Aç
            </a>
          </div>

          <button
            type="button"
            onClick={handleRecheck}
            disabled={checking}
            className="w-full h-11 rounded-full bg-[#F5F6F8] dark:bg-[#1C222D] hover:bg-[#EAECEF] dark:hover:bg-[#242C3A] disabled:opacity-60 text-[#14161A] dark:text-[#F3F5F8] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Kontrol ediliyor...' : '3. Çalıştırdım, Globon’u Başlat'}
          </button>
        </div>
      </div>
    </div>
  );
};
