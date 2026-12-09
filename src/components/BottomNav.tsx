import { Home, CheckSquare, PlaySquare, Wallet, UserPlus, User } from 'lucide-react';
import type { NavTab } from '../types';
import { useLanguage } from '../lib/i18n';

interface BottomNavProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
}

const BOTTOM_BUTTONS: {
  id: Exclude<NavTab, 'admin'>;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'ads', label: 'Ads', icon: PlaySquare },
  { id: 'withdraw', label: 'Withdraw', icon: Wallet },
  { id: 'invite', label: 'Invite', icon: UserPlus },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({ activeTab, onNavigate }: BottomNavProps) {
  const { tx } = useLanguage();

  return (
    <nav
      aria-label={tx('নিচের প্রধান নেভিগেশন', 'Main bottom navigation')}
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#064E3B] border-t border-emerald-900"
    >
      <div className="max-w-4xl mx-auto grid grid-cols-6 h-15">
        {BOTTOM_BUTTONS.map((btn) => {
          const Icon = btn.icon;
          const isActive = activeTab === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => onNavigate(btn.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-1 transition-colors cursor-pointer text-white ${
                isActive ? 'bg-[#043729]' : 'hover:bg-[#054231]'
              }`}
            >
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-2.5 right-2.5 h-0.5 bg-white rounded-b-full"
                />
              ) : null}
              <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" strokeWidth={isActive ? 2.4 : 2} />
              <span className="text-[10px] sm:text-[11px] font-semibold leading-none text-white whitespace-nowrap">
                {btn.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
