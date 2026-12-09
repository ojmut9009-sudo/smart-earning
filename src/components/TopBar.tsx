import { LogOut, ShieldCheck } from 'lucide-react';
import type { NavTab } from '../types';
import { useLanguage } from '../lib/i18n';

interface TopBarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  isAdmin: boolean;
  onLogout: () => void;
}

const NAV_ITEMS: { id: Exclude<NavTab, 'admin'>; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'ads', label: 'Ads' },
  { id: 'withdraw', label: 'Withdraw' },
  { id: 'invite', label: 'Invite' },
  { id: 'profile', label: 'Profile' },
];

export function TopBar({ activeTab, onNavigate, isAdmin, onLogout }: TopBarProps) {
  const { lang, setLang, tx } = useLanguage();

  return (
    <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-3 md:gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-base md:text-lg font-extrabold tracking-tight text-[#064E3B] whitespace-nowrap shrink-0 hover:text-emerald-800 transition-colors cursor-pointer"
        >
          SMART EARNING
        </button>

        {/* Zone 2: Desktop Single-line Nav Links */}
        <nav className="hidden md:flex items-center gap-6" aria-label={tx('প্রধান নেভিগেশন', 'Main navigation')}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#064E3B] border-[#064E3B]'
                    : 'text-slate-600 border-transparent hover:text-[#064E3B] hover:border-emerald-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={tx('ভাষা নির্বাচন', 'Select language')}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                lang === 'bn' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
              }`}
            >
              EN
            </button>
          </div>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate(activeTab === 'admin' ? 'home' : 'admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-emerald-50 text-[#064E3B] border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{activeTab === 'admin' ? 'Member View' : 'Admin Panel'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
