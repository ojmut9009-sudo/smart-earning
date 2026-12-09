import { FormEvent, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { formatMemberAccount, normalizeDigits, parseMemberCredential } from '../lib/authHelpers';

export interface PasswordSignUpPayload {
  displayName: string;
  credentialInput: string;
  password: string;
  referralCode: string;
}

interface AuthGateProps {
  mode: 'login' | 'onboarding';
  email?: string;
  defaultName?: string;
  defaultReferralCode?: string;
  loading: boolean;
  error: string | null;
  onPasswordSignUp: (payload: PasswordSignUpPayload) => Promise<void>;
  onPasswordLogin: (credentialInput: string, password: string) => Promise<void>;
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
  onPasswordSignUp,
  onPasswordLogin,
  onGoogleLogin,
  onCompleteOnboarding,
  onLogout,
}: AuthGateProps) {
  const { lang, setLang, tx } = useLanguage();
  const [authTab, setAuthTab] = useState<'signup' | 'signin'>('signup');

  // Sign-up state
  const [signUpName, setSignUpName] = useState('');
  const [signUpCredential, setSignUpCredential] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpReferral, setSignUpReferral] = useState(defaultReferralCode);
  const [showSignUpPass, setShowSignUpPass] = useState(false);

  // Sign-in state
  const [signInCredential, setSignInCredential] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPass, setShowSignInPass] = useState(false);

  // Google onboarding fallback state
  const [displayName, setDisplayName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState(defaultReferralCode);

  const [formError, setFormError] = useState<string | null>(null);
  const isAdminRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1');

  const switchTab = (next: 'signup' | 'signin') => {
    setAuthTab(next);
    setFormError(null);
  };

  const handlePasswordSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = signUpName.trim();
    const cleanCred = signUpCredential.trim();
    const cleanRef = signUpReferral.trim().toUpperCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setFormError(
        tx(
          'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।',
          'Please enter a full name of at least 2 characters.',
        ),
      );
      return;
    }

    const parsed = parseMemberCredential(cleanCred, false);
    if (!parsed.ok) {
      if (parsed.reason === 'invalid_phone') {
        setFormError(
          tx(
            'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX) অথবা ইউজারনেম লিখুন।',
            'Enter a valid 11-digit mobile number (e.g. 017XXXXXXXX) or a username.',
          ),
        );
      } else {
        setFormError(
          tx(
            'ফোন নম্বর (01XXXXXXXXX) অথবা ইংরেজি অক্ষরের ইউজারনেম (যেমন: rashed_12) লিখুন।',
            'Enter a mobile number (01XXXXXXXXX) or username (letters/numbers, 3-24 chars).',
          ),
        );
      }
      return;
    }

    if (signUpPassword.length < 6) {
      setFormError(
        tx(
          'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
          'Password must be at least 6 characters long.',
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

    await onPasswordSignUp({
      displayName: cleanName,
      credentialInput: cleanCred,
      password: signUpPassword,
      referralCode: cleanRef,
    });
  };

  const handlePasswordLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanCred = signInCredential.trim();
    const parsed = parseMemberCredential(cleanCred, true);
    if (!parsed.ok) {
      setFormError(
        tx(
          'সঠিক ফোন নম্বর (01XXXXXXXXX) অথবা ইউজারনেম লিখুন।',
          'Please enter a valid mobile number or username.',
        ),
      );
      return;
    }

    if (signInPassword.length < 6) {
      setFormError(
        tx(
          'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।',
          'Please enter your password (at least 6 characters).',
        ),
      );
      return;
    }

    await onPasswordLogin(cleanCred, signInPassword);
  };

  const handleOnboardingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = displayName.trim();
    const cleanPhone = normalizeDigits(phone).trim();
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
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-[#064E3B] whitespace-nowrap shrink-0">
            SMART EARNING
          </span>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'bn' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'en' ? 'bg-[#064E3B] text-white' : 'text-slate-700 hover:text-[#064E3B]'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-start sm:items-center justify-center px-4 py-6 sm:py-10">
        <div className="max-w-lg w-full rounded-2xl bg-white border border-slate-200 p-5 sm:p-8 shadow-sm">
          {mode === 'login' ? (
            <div className="space-y-5">
              {/* Mode Switcher Tabs: Create Account / Login */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => switchTab('signup')}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'signup'
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#064E3B]'
                  }`}
                >
                  {tx('নতুন অ্যাকাউন্ট খুলুন', 'Create Account')}
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('signin')}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'signin'
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#064E3B]'
                  }`}
                >
                  {tx('লগইন করুন', 'Sign In')}
                </button>
              </div>

              {defaultReferralCode && authTab === 'signup' ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-[#064E3B] font-medium">
                  {tx('রেফার কোড যুক্ত হয়েছে:', 'Referral code applied:')}{' '}
                  <span className="font-mono-num font-bold">{defaultReferralCode}</span>
                </div>
              ) : null}

              {formError || error ? (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 leading-relaxed">
                  {formError || error}
                </div>
              ) : null}

              {authTab === 'signup' ? (
                <form onSubmit={handlePasswordSignUpSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                      {tx('অ্যাকাউন্ট খুললেই ৫০ টাকা বোনাস', 'Create Account & Get ৳50 Bonus')}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {tx(
                        'আপনার ফোন নম্বর অথবা ইউজারনেম ও পাসওয়ার্ড দিয়ে নিবন্ধন করুন।',
                        'Register using your phone number or username and a password.',
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="su-name" className="block text-sm font-medium text-slate-800">
                      {tx('আপনার নাম', 'Full Name')} <span className="text-[#064E3B]">*</span>
                    </label>
                    <input
                      id="su-name"
                      type="text"
                      required
                      maxLength={80}
                      value={signUpName}
                      onChange={(e) => setSignUpName(e.target.value)}
                      placeholder={tx('যেমন: রাশেদুল ইসলাম', 'e.g. Rashedul Islam')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="su-cred" className="block text-sm font-medium text-slate-800">
                      {tx('ফোন নম্বর অথবা ইউজারনেম', 'Phone Number or Username')}{' '}
                      <span className="text-[#064E3B]">*</span>
                    </label>
                    <input
                      id="su-cred"
                      type="text"
                      required
                      maxLength={32}
                      value={signUpCredential}
                      onChange={(e) => setSignUpCredential(e.target.value)}
                      placeholder={tx('017XXXXXXXX অথবা rashed_12', '017XXXXXXXX or rashed_12')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="su-pass" className="block text-sm font-medium text-slate-800">
                      {tx('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 characters)')}{' '}
                      <span className="text-[#064E3B]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="su-pass"
                        type={showSignUpPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={64}
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full min-h-[44px] pl-4 pr-11 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignUpPass((v) => !v)}
                        aria-label={tx('পাসওয়ার্ড দেখুন', 'Toggle password visibility')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showSignUpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="su-ref" className="block text-sm font-medium text-slate-800">
                      {tx('রেফার কোড (থাকলে দিন, না থাকলে ফাঁকা রাখুন)', 'Referral Code (Optional)')}
                    </label>
                    <input
                      id="su-ref"
                      type="text"
                      maxLength={32}
                      value={signUpReferral}
                      onChange={(e) => setSignUpReferral(e.target.value.toUpperCase())}
                      placeholder={tx('যেমন: SE-ABC123', 'e.g. SE-ABC123')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm font-mono-num"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {loading
                        ? tx('অ্যাকাউন্ট তৈরি হচ্ছে...', 'Creating account...')
                        : tx('অ্যাকাউন্ট তৈরি করুন (৫০ টাকা বোনাস)', 'Create Account (৳50 Bonus)')}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordLoginSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                      {tx('আপনার অ্যাকাউন্টে লগইন করুন', 'Sign In to Your Account')}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600">
                      {tx(
                        'আপনার ফোন নম্বর অথবা ইউজারনেম এবং পাসওয়ার্ড দিয়ে প্রবেশ করুন।',
                        'Enter your phone number or username and password to continue.',
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="si-cred" className="block text-sm font-medium text-slate-800">
                      {tx('ফোন নম্বর অথবা ইউজারনেম', 'Phone Number or Username')}
                    </label>
                    <input
                      id="si-cred"
                      type="text"
                      required
                      maxLength={120}
                      value={signInCredential}
                      onChange={(e) => setSignInCredential(e.target.value)}
                      placeholder={tx('017XXXXXXXX অথবা rashed_12', '017XXXXXXXX or rashed_12')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="si-pass" className="block text-sm font-medium text-slate-800">
                      {tx('পাসওয়ার্ড', 'Password')}
                    </label>
                    <div className="relative">
                      <input
                        id="si-pass"
                        type={showSignInPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={64}
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full min-h-[44px] pl-4 pr-11 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignInPass((v) => !v)}
                        aria-label={tx('পাসওয়ার্ড দেখুন', 'Toggle password visibility')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showSignInPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {loading ? tx('প্রবেশ করা হচ্ছে...', 'Signing in...') : tx('লগইন করুন', 'Sign In')}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </form>
              )}

              {/* Benefits Summary */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
                  <p>
                    •{' '}
                    {tx(
                      'অ্যাকাউন্ট খুললে ৫০ টাকা বোনাস ও প্রতি রেফারে ৩ টাকা + ২০% কমিশন।',
                      '৳50 welcome bonus + ৳3 per referral & 20% task commission.',
                    )}
                  </p>
                  <p>
                    •{' '}
                    {tx(
                      'বিকাশ ও নগদে সরাসরি পেমেন্ট উত্তোলন।',
                      'Direct payouts via bKash and Nagad.',
                    )}
                  </p>
                </div>

                {isAdminRoute ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void onGoogleLogin()}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 font-medium text-xs transition-colors cursor-pointer"
                  >
                    {tx('Google দিয়ে লগইন করুন', 'Continue with Google')}
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <form onSubmit={handleOnboardingSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#064E3B]">
                  {tx('নতুন সদস্য নিবন্ধন', 'New Member Registration')}
                </div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {tx('প্রোফাইলের তথ্য দিন', 'Complete Your Profile')}
                </h1>
                {email ? (
                  <p className="text-xs text-slate-600">
                    {tx('অ্যাকাউন্ট:', 'Account:')} {formatMemberAccount(email)}
                  </p>
                ) : null}
              </div>

              {formError || error ? (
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
                  {tx('রেফার কোড (থাকলে দিন, না থাকলে ফাঁকা রাখুন)', 'Referral Code (Optional)')}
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
                  className="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {loading
                    ? tx('সংরক্ষণ হচ্ছে...', 'Saving...')
                    : tx('অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void onLogout()}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
                >
                  {tx('অন্য অ্যাকাউন্ট', 'Switch Account')}
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
                <CheckCircle2 className="w-4 h-4 text-[#064E3B] shrink-0" />
                <span>
                  {tx(
                    'অ্যাকাউন্ট তৈরি হলেই ৫০ টাকা ওয়েলকাম বোনাস যোগ হবে',
                    'Your ৳50 welcome bonus is credited right after account creation',
                  )}
                </span>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
