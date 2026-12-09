import { useState } from 'react';
import { Check, Copy, Share2, Users, Wallet } from 'lucide-react';
import { PlatformSettings, ReferralRecord, TransactionItem, UserProfile } from '../types';
import { formatBDT, formatDateBn, formatDateTimeBn } from '../lib/format';
import { useLanguage } from '../lib/i18n';

interface InvitePageProps {
  profile: UserProfile;
  referrals: ReferralRecord[];
  transactions: TransactionItem[];
  settings: PlatformSettings;
}

export function InvitePage({ profile, referrals, transactions, settings }: InvitePageProps) {
  const { lang, tx } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const commissionPercent = settings.referralCommissionPercent ?? 20;
  const inviteLink = `${window.location.origin}/?ref=${encodeURIComponent(profile.memberCode)}`;
  const commissionTx = transactions.filter(
    (t) => t.type === 'referral_commission' || t.type === 'referral_signup_bonus',
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.memberCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: tx('SMART EARNING — অনলাইন আয়ের প্ল্যাটফর্ম', 'SMART EARNING — Online Earning Platform'),
          text: tx(
            `SMART EARNING-এ আমার রেফারেল কোড (${profile.memberCode}) ব্যবহার করে ফ্রি নিবন্ধন করুন ও বৈধ টাস্ক থেকে আয় করুন!`,
            `Join SMART EARNING for free using my referral code (${profile.memberCode}) and earn from verified tasks and ads!`,
          ),
          url: inviteLink,
        });
      } catch {
        // user cancelled share
      }
    } else {
      await handleCopyLink();
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1 border-b border-slate-200 pb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          {tx('Invite — বন্ধুদের আমন্ত্রণ জানান', 'Invite — Refer Friends')}
        </h1>
        <p className="text-sm text-slate-600">
          {tx(
            'প্রতিটি সফল রেফারে সরাসরি ',
            'Earn ',
          )}
          <span className="font-bold text-[#064E3B]">{tx('৳ 3.00 বোনাস', '৳ 3.00 per referral')}</span>{' '}
          {tx('এবং আমন্ত্রিত বন্ধুদের কাজের আয়ের ', 'plus ')}
          <span className="font-bold text-[#064E3B]">
            {commissionPercent}% {tx('কমিশন', 'commission')}
          </span>{' '}
          {tx('সরাসরি আপনার ব্যালেন্সে যোগ হবে।', 'on their task and ad earnings.')}
        </p>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('মোট রেফারকৃত সদস্য', 'Total Referred Members')}</span>
            <Users className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-2xl font-bold text-slate-900">{referrals.length}</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('রেফার কমিশন', 'Referral Commission')}</span>
            <Share2 className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-2xl font-bold text-[#064E3B]">
            {commissionPercent}%
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{tx('রেফার থেকে আয়', 'Referral Earnings')}</span>
            <Wallet className="w-4 h-4 text-[#064E3B]" />
          </div>
          <div className="font-mono-num text-2xl font-bold text-slate-900">
            {formatBDT(profile.referralEarned ?? 0)}
          </div>
        </div>
      </section>

      {/* Invite Share Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {tx('আপনার রেফার লিংক ও কোড', 'Your Referral Link & Code')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {tx(
                `বন্ধুরা আপনার কোড বা ইনভাইট লিংক দিয়ে অ্যাকাউন্ট খুললে সাথে সাথেই পাবেন ৩ টাকা, এবং তারা টাস্ক বা বিজ্ঞাপনের কাজ করলে প্রতিটি কাজের ${commissionPercent}% কমিশন আপনার ব্যালেন্সে যোগ হবে।`,
                `When friends sign up with your code or invite link, you immediately receive ৳3, plus ${commissionPercent}% commission whenever they complete tasks or ads.`,
              )}
            </p>

            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-num font-bold text-slate-900 flex items-center justify-between">
                  <span className="truncate">{profile.memberCode}</span>
                  <span className="text-xs font-normal text-slate-500 ml-2 shrink-0">
                    {tx('রেফার কোড', 'Referral Code')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-[#064E3B]" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? tx('কপি হয়েছে', 'Copied') : tx('কোড কপি', 'Copy Code')}</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteLink}
                  aria-label={tx('ইনভাইট লিংক', 'Invite link')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? tx('লিংক কপি হয়েছে', 'Link Copied') : tx('লিংক কপি করুন', 'Copy Link')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#064E3B] text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Invite</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-emerald-50/70 border border-emerald-200 p-5 space-y-2.5 text-xs text-slate-700 leading-relaxed">
            <h3 className="text-sm font-bold text-[#064E3B]">
              {tx(
                `রেফার বোনাস ও ${commissionPercent}% কমিশন কীভাবে পাবেন?`,
                `How do referral bonus & ${commissionPercent}% commission work?`,
              )}
            </h3>
            <p>
              {tx(
                '১. আপনার ইনভাইট লিংক বা কোড দিয়ে বন্ধু অ্যাকাউন্ট খুললেই তিনি ৫০ টাকা এবং আপনি ৩ টাকা বোনাস পাবেন।',
                '1. When a friend signs up using your invite link or code, they get ৳50 and you instantly receive ৳3.',
              )}
            </p>
            <p>
              {tx(
                `২. আপনার রেফারকৃত সদস্য টাস্ক বা বিজ্ঞাপনের কাজ করলে প্রতিটি কাজের ${commissionPercent}% কমিশন স্বয়ংক্রিয়ভাবে আপনার ব্যালেন্সে যোগ হবে।`,
                `2. Every time your referred member earns from tasks or ads, ${commissionPercent}% commission is automatically credited to your balance.`,
              )}
            </p>
            <p>
              {tx(
                '৩. নিয়ম ভঙ্গ বা ভুয়া অ্যাকাউন্ট তৈরি করলে রেফার বোনাস ও কমিশন বাতিল হবে।',
                '3. Fraudulent or duplicate accounts will void referral bonuses and commissions.',
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Referred Members + Commission History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {tx('রেফারকৃত সদস্যের তালিকা', 'Referred Members')}
            </h2>
            <span className="font-mono-num text-xs text-slate-500">
              {tx(`মোট ${referrals.length} জন`, `${referrals.length} total`)}
            </span>
          </div>
          {referrals.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                {tx('এখনো কেউ আপনার লিংকে যোগ দেননি', 'No one has joined via your link yet')}
              </p>
              <p className="text-xs text-slate-500">
                {tx(
                  'বন্ধুদের ইনভাইট লিংক শেয়ার করলে নতুন সদস্যদের তালিকা এখানে দেখাবে।',
                  'Share your invite link with friends and referred members will appear here.',
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {referrals.map((r) => (
                <div key={r.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{r.referredName}</div>
                    <div className="text-slate-500">
                      {tx('যোগদান', 'Joined')}: {formatDateBn(r.createdAt, lang)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-sm font-bold text-[#064E3B]">
                      {formatBDT(r.totalCommissionPaid)}
                    </div>
                    <div className="text-slate-500">
                      {r.commissionRate}% {tx('কমিশন', 'commission')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {tx('রেফার কমিশনের তালিকা', 'Referral Commissions')}
            </h2>
            <span className="font-mono-num text-xs text-slate-500">
              {tx(`মোট ${commissionTx.length}টি`, `${commissionTx.length} total`)}
            </span>
          </div>
          {commissionTx.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                {tx('এখনো কোনো কমিশন যুক্ত হয়নি', 'No commission credits yet')}
              </p>
              <p className="text-xs text-slate-500">
                {tx(
                  `আপনার আমন্ত্রিত বন্ধুদের কাজ অনুমোদিত হলেই ${commissionPercent}% কমিশন এখানে দেখাবে।`,
                  `When your referrals earn approved rewards, your ${commissionPercent}% commission appears here.`,
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {commissionTx.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                    <div className="text-slate-500">{formatDateTimeBn(item.createdAt, lang)}</div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-[#064E3B]">
                    + {formatBDT(item.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
