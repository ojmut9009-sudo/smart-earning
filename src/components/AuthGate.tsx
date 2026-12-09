import { FormEvent, useState } from 'react';
import { ShieldCheck, CheckCircle2, WalletCards, ArrowRight, UserPlus } from 'lucide-react';
import { GENERATED_ASSETS } from '../lib/format';
import { MediaThumb } from './MediaThumb';
import { useLanguage } from '../lib/i18n';

interface AuthGateProps {
  mode: 'login' | 'onboarding';
  email?: string;
  defaultName?: string;
  defaultReferralCode?: string;
  loading: boolean;
  error: string | null;
  onGoogleLogin: () => Promise<void>;
  onCompleteOnboarding: (displayName: string, phone: string, referralCode: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function AuthGate({
  mode,
  email,
  defaultName = '',
  defaultReferralCode = '',
  loading,
  error,
  onGoogleLogin,
  onCompleteOnboarding,
  onLogout,
}: AuthGateProps) {
  const { lang, setLang, tx } = useLanguage();
  const [displayName, setDisplayName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState(defaultReferralCode);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = displayName.trim();
    const cleanPhone = phone.trim();
    const cleanRef = referralCode.trim().toUpperCase();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setFormError(
        tx(
          'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।',
          'Please enter a full name of at least 2 characters.',
        ),
      );
      return;
    }
    if (cleanPhone && !/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
      setFormError(
        tx(
          'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
          'Enter a valid 11-digit mobile number (e.g. 017XXXXXXXX).',
        ),
      );
      return;
    }
    if (cleanRef && !/^[A-Z0-9_-]{4,32}$/.test(cleanRef)) {
      setFormError(
        tx(
          'সঠিক রেফার কোড দিন অথবা ঘরটি ফাঁকা রাখুন।',
          'Enter a valid referral code or leave the field blank.',
        ),
      );
      return;
    }
    await onCompleteOnboarding(cleanName, cleanPhone, cleanRef);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-4 md:p-8">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-lg">
        {/* Left Visual Column */}
        <div className="lg:col-span-6 relative flex flex-col justify-between bg-[#064E3B] border-b lg:border-b-0 lg:border-r border-slate-200">
          <MediaThumb
            src={GENERATED_ASSETS.hero}
            alt="SMART EARNING"
            className="w-full h-52 lg:h-full lg:min-h-[460px]"
            label="SMART EARNING"
            withScrim
          />
          <div className="lg:absolute lg:inset-0 bg-gradient-to-t from-[#042F24] via-[#042F24]/75 to-transparent p-6 md:p-8 flex flex-col justify-end gap-4">
            <div className="text-xs font-semibold tracking-wide text-emerald-200">
              {tx(
                'SMART EARNING · নিরাপদ অনলাইন আয়ের প্ল্যাটফর্ম',
                'SMART EARNING · Trusted Online Earning Platform',
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white leading-snug">
              {tx(
                'সহজ টাস্ক, বিজ্ঞাপন ও ২০% রেফার কমিশনে নিয়মিত আয় করুন',
                'Earn Regularly from Simple Tasks, Ads & 20% Referral Commission',
              )}
            </h1>
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              {tx(
                'কোনো বিনিয়োগ ছাড়াই ওয়েবসাইট ভিজিট, সার্ভে, ডাটা এন্ট্রি এবং বিজ্ঞাপন দেখে আয় করুন ও বিকাশ বা নগদে টাকা তুলুন।',
                'Earn with zero deposit through website visits, surveys, data entry, and ads, then withdraw via bKash or Nagad.',
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-emerald-700/60 text-xs text-white">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>{tx('যাচাইকৃত নিরাপদ আয়', 'Verified Earnings')}</span>
              </div>
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>{tx('২০% রেফার কমিশন', '20% Refer Commission')}</span>
              </div>
              <div className="flex items-center gap-2">
                <WalletCards className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>{tx('বিকাশ ও নগদে পেমেন্ট', 'bKash & Nagad Payouts')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Interactive Auth / Registration Column */}
        <div className="lg:col-span-6 p-6 md:p-10 flex flex-col justify-center bg-white">
          <div className="flex justify-end mb-4">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  lang === 'bn' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {mode === 'login' ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#064E3B]">
                  {tx('স্বাগতম · অ্যাকাউন্টে প্রবেশ', 'Welcome · Member Sign In')}
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {tx('আপনার অ্যাকাউন্টে লগইন করুন', 'Sign in to your account')}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {tx(
                    'নতুন অ্যাকাউন্ট খুলতে অথবা আগের অ্যাকাউন্টে প্রবেশ করতে আপনার Google অ্যাকাউন্ট ব্যবহার করুন।',
                    'Use your verified Google account to create a new account or sign in.',
                  )}
                </p>
              </div>

              {defaultReferralCode ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-[#064E3B] font-medium">
                  {tx('রেফার কোড যুক্ত হয়েছে:', 'Referral code applied:')}{' '}
                  <span className="font-mono-num font-bold">{defaultReferralCode}</span>
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <button
                type="button"
                disabled={loading}
                onClick={() => void onGoogleLogin()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-3 transition-colors cursor-pointer"
              >
                <span>
                  {loading
                    ? tx('প্রক্রিয়া চলছে...', 'Signing in...')
                    : tx('Google দিয়ে লগইন / নিবন্ধন করুন', 'Continue with Google')}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600 leading-relaxed">
                <p className="font-semibold text-[#064E3B]">
                  {tx('আমাদের নিয়ম ও সুবিধা', 'Platform Highlights')}
                </p>
                <p>
                  •{' '}
                  {tx(
                    'নতুন অ্যাকাউন্ট খোলার সাথে সাথেই ৫০ টাকা ওয়েলকাম বোনাস পাবেন।',
                    'Get a ৳50 instant welcome bonus as soon as you create an account.',
                  )}
                </p>
                <p>
                  •{' '}
                  {tx(
                    'প্রতি রেফারে ৩ টাকা বোনাস এবং বন্ধুর প্রতিটি কাজের আয়ের ২০% কমিশন পাবেন।',
                    'Earn ৳3 per referral signup plus 20% commission on their task and ad work.',
                  )}
                </p>
                <p>
                  •{' '}
                  {tx(
                    'উত্তোলনের আবেদন যাচাই করে বিকাশ বা নগদে পেমেন্ট পাঠানো হয়।',
                    'Withdrawals are reviewed and paid directly to bKash or Nagad.',
                  )}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#064E3B]">
                  {tx('নতুন সদস্য নিবন্ধন', 'New Member Registration')}
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {tx('প্রোফাইলের তথ্য দিন', 'Complete Your Profile')}
                </h2>
                <p className="text-xs text-slate-600">
                  {tx('ইমেইল:', 'Email:')} {email}
                </p>
              </div>

              {(formError || error) ? (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  {formError || error}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-800">
                  {tx('আপনার পূর্ণ নাম', 'Full Name')} <span className="text-[#064E3B]">*</span>
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={tx('যেমন: রাশেদুল ইসলাম', 'e.g. Rashedul Islam')}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-800">
                  {tx('মোবাইল নম্বর (ঐচ্ছিক)', 'Mobile Number (Optional)')}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  maxLength={11}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm font-mono-num"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-ref" className="block text-sm font-medium text-slate-800">
                  {tx(
                    'রেফার কোড (থাকলে দিন, না থাকলে ফাঁকা রাখুন)',
                    'Referral Code (Optional)',
                  )}
                </label>
                <input
                  id="reg-ref"
                  type="text"
                  maxLength={32}
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder={tx('যেমন: SE-ABC123', 'e.g. SE-ABC123')}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm font-mono-num"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {loading
                    ? tx('সংরক্ষণ হচ্ছে...', 'Saving...')
                    : tx('অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void onLogout()}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
                >
                  {tx('অন্য অ্যাকাউন্ট', 'Switch Account')}
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
                <CheckCircle2 className="w-4 h-4 text-[#064E3B] shrink-0" />
                <span>
                  {tx('সঠিক তথ্য দিয়ে বিনামূল্যে নিবন্ধন সম্পন্ন করুন', 'Complete your free registration with valid details')}
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
