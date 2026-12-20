import React from 'react';
import { Home, Plus, Search, UserPlus, Video } from 'lucide-react';
import { MainNavTab } from '../types';

interface FloatingDockProps {
  activeTab: MainNavTab;
  onSelectTab: (tab: MainNavTab) => void;
  onOpenComposer: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  onSelectTab,
  onOpenComposer,
}) => {
  const navItems: {
    id: MainNavTab;
    label: string;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      id: 'home',
      label: 'Home',
      renderIcon: (active) => (
        <Home
          className={`w-[22px] h-[22px] transition-colors ${
            active
              ? 'fill-[#14161A] text-[#14161A] dark:fill-[#F3F5F8] dark:text-[#F3F5F8]'
              : 'text-[#9BA2AE] dark:text-[#7F8A9B]'
          }`}
          strokeWidth={active ? 2.2 : 1.9}
        />
      ),
    },
    {
      id: 'explore',
      label: 'Search',
      renderIcon: (active) => (
        <Search
          className={`w-[22px] h-[22px] transition-colors ${
            active ? 'text-[#14161A] dark:text-[#F3F5F8]' : 'text-[#9BA2AE] dark:text-[#7F8A9B]'
          }`}
          strokeWidth={active ? 2.4 : 1.9}
        />
      ),
    },
    {
      id: 'moments',
      label: 'Moments',
      renderIcon: (active) => (
        <Video
          className={`w-[22px] h-[22px] transition-colors ${
            active
              ? 'fill-[#14161A] text-[#14161A] dark:fill-[#F3F5F8] dark:text-[#F3F5F8]'
              : 'text-[#9BA2AE] dark:text-[#7F8A9B]'
          }`}
          strokeWidth={active ? 2.2 : 1.9}
        />
      ),
    },
    {
      id: 'people',
      label: 'People',
      renderIcon: (active) => (
        <UserPlus
          className={`w-[22px] h-[22px] transition-colors ${
            active ? 'text-[#14161A] dark:text-[#F3F5F8]' : 'text-[#9BA2AE] dark:text-[#7F8A9B]'
          }`}
          strokeWidth={active ? 2.4 : 1.9}
        />
      ),
    },
  ];

  return (
    <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-40 flex justify-center px-4 lg:sticky lg:bottom-5 lg:px-0">
      <div className="pointer-events-auto flex items-center gap-3.5 max-w-[380px] w-full justify-center">
        {/* Floating Pill Navigation Dock */}
        <nav
          aria-label="Primary navigation"
          className="h-[64px] flex-1 bg-white/95 dark:bg-[#181E27]/95 backdrop-blur-md rounded-full px-3 globon-dock-shadow flex items-center justify-around border border-white/80 dark:border-white/[0.08]"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className="relative min-w-[48px] min-h-[48px] flex flex-col items-center justify-center rounded-full hover:bg-[#F5F6F8]/80 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                {item.renderIcon(isActive)}
                <span
                  aria-hidden="true"
                  className={`mt-1 w-1.5 h-1.5 rounded-full transition-all duration-200 ${
                    isActive ? 'bg-[#1AD99B] scale-100 opacity-100' : 'scale-0 opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Signature Detached Mint Green Circular + FAB */}
        <button
          type="button"
          onClick={onOpenComposer}
          aria-label="Create post or story"
          className="w-[64px] h-[64px] rounded-full bg-[#1AD99B] hover:bg-[#14C58C] active:scale-95 text-[#14161A] globon-fab-shadow flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-7 h-7 stroke-[2.2]" />
        </button>
      </div>
    </div>
  );
};
