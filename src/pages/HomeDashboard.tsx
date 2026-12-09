import { ArrowUpRight, CheckCircle2, Clock3, Megaphone, UserPlus, Wallet } from 'lucide-react';
import { NavTab, PlatformSettings, TaskSubmission, UserProfile } from '../types';
import { formatBDT, GENERATED_ASSETS } from '../lib/format';
import { useLanguage } from '../lib/i18n';

interface HomeDashboardProps {
  profile: UserProfile;
  submissions: TaskSubmission[];
  settings: PlatformSettings;
  onNavigate: (tab: NavTab) => void;
}

export function HomeDashboard({
  profile,
  submissions,
  settings,
  onNavigate,
}: HomeDashboardProps) {
  const { tx } = useLanguage();
  const pendingTasksCount = submissions.filter((s) => s.status === 'pending').length;
  const commissionPercent = settings.referralCommissionPercent ?? 20;

  return (
    <div className="space-y-6">
      {/* Inactive Account Notice */}
      {profile.status !== 'active' ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="space-y-0.5">
            <div className="font-bold text-amber-950">
              {tx('আপনার আইডি এখনো আনঅ্যাক্টিভ রয়েছে', 'Your ID is currently Inactive')}
            </div>
            <p className="leading-relaxed">
              {tx(
                `কাজ, বিজ্ঞাপন ও টাকা উত্তোলন চালু করতে প্রোফাইল থেকে কমপক্ষে ${formatBDT(settings.minDeposit ?? 20)} ডিপোজিট করুন। অ্যাডমিন অনুমোদন করলেই আইডি অ্যাক্টিভ হয়ে যাবে।`,
                `Deposit at least ${formatBDT(settings.minDeposit ?? 20)} from your Profile to activate tasks, ads, and withdrawals.`,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="min-h-[38px] px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tx('প্রোফাইল থেকে ডিপোজিট করুন', 'Deposit in Profile')}
          </button>
        </div>
      ) : null}

      {/* Platform Announcement */}
      {settings.announcement ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-3 text-sm text-[#064E3B]">
          <Megaphone className="w-4 h-4 text-[#064E3B] shrink-0 mt-0.5" />
          <p className="leading-relaxed">{settings.announcement}</p>
        </div>
      ) : null}

      {/* Featured Banner + Balance Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-xs">
          <img
            src={GENERATED_ASSETS.homeBanner}
            alt="SMART EARNING"
            className="w-full h-auto block"
          />
        </div>

        <div className="lg:col-span-5 h-full rounded-2xl bg-white border border-slate-200 p-6 md:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#064E3B]">
              {tx(`স্বাগতম, ${profile.displayName}`, `Welcome, ${profile.displayName}`)}
            </div>
            <p className="text-sm text-slate-600">{tx('মোট ব্যালেন্স', 'Total Balance')}</p>
            <div className="font-mono-num text-4xl font-bold text-slate-900 tracking-tight">
              {formatBDT(profile.balance)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {tx('টাস্ক শুরু করুন', 'Start Tasks')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('withdraw')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              {tx('টাকা উত্তোলন', 'Withdraw Money')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('invite')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#064E3B] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>Invite ({commissionPercent}%)</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-Metric Dashboard Strip */}
      <section
        aria-label={tx('ড্যাশবোর্ড পরিসংখ্যান', 'Dashboard statistics')}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="rounded-xl bg-white border border-slate-200 p-4 md:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('মোট আয়', 'Total Earnings')}</span>
            <Wallet className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-xl md:text-2xl font-bold text-slate-900">
            {formatBDT(profile.totalEarned)}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 md:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('মোট সম্পন্ন টাস্ক', 'Completed Tasks')}</span>
            <CheckCircle2 className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-xl md:text-2xl font-bold text-slate-900">
            {profile.completedTasksCount}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 md:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Pending Task</span>
            <Clock3 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono-num text-xl md:text-2xl font-bold text-slate-900">
            {pendingTasksCount}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 md:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('মোট উত্তোলন', 'Total Withdrawn')}</span>
            <ArrowUpRight className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-xl md:text-2xl font-bold text-slate-900">
            {formatBDT(profile.totalWithdrawn)}
          </div>
        </div>
      </section>
    </div>
  );
}
