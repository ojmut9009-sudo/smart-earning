import { FormEvent, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { LogOut, ShieldCheck } from 'lucide-react';
import {
  AdClaim,
  NavTab,
  SupportTicket,
  TaskSubmission,
  UserProfile,
  WithdrawalMethod,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatBDT, formatDateBn, formatDateTimeBn } from '../lib/format';
import { formatMemberAccount } from '../lib/authHelpers';
import { useLanguage } from '../lib/i18n';

interface ProfilePageProps {
  profile: UserProfile;
  isAdmin: boolean;
  submissions: TaskSubmission[];
  adClaims: AdClaim[];
  tickets: SupportTicket[];
  onNavigate: (tab: NavTab) => void;
  onLogout: () => Promise<void>;
}

type ProfileSection = 'earnings' | 'support' | 'settings';

export function ProfilePage({
  profile,
  isAdmin,
  submissions,
  adClaims,
  tickets,
  onNavigate,
  onLogout,
}: ProfilePageProps) {
  const { lang, setLang, tx } = useLanguage();
  const [section, setSection] = useState<ProfileSection>('earnings');

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [preferredMethod, setPreferredMethod] = useState<'' | WithdrawalMethod>(profile.preferredMethod);
  const [preferredNumber, setPreferredNumber] = useState(profile.preferredNumber);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsErr, setSettingsErr] = useState<string | null>(null);

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);
  const [ticketMsg, setTicketMsg] = useState<string | null>(null);

  const approvedTaskSum = submissions
    .filter((s) => s.status === 'approved')
    .reduce((acc, s) => acc + s.reward, 0);
  const approvedAdSum = adClaims
    .filter((a) => a.status === 'approved')
    .reduce((acc, a) => acc + a.reward, 0);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsMsg(null);
    setSettingsErr(null);

    const cleanName = displayName.trim();
    const cleanPhone = phone.trim();
    const cleanPrefNum = preferredNumber.trim();

    if (cleanName.length < 2) {
      setSettingsErr(tx('নাম কমপক্ষে ২ অক্ষরের হতে হবে।', 'Name must be at least 2 characters.'));
      return;
    }
    if (cleanPhone && !/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
      setSettingsErr(
        tx(
          'সঠিক ১১ সংখ্যার মোবাইল নম্বর (01XXXXXXXXX) দিন।',
          'Enter a valid 11-digit mobile number (01XXXXXXXXX).',
        ),
      );
      return;
    }
    if (cleanPrefNum && !/^01[3-9][0-9]{8}$/.test(cleanPrefNum)) {
      setSettingsErr(
        tx(
          'সঠিক ১১ সংখ্যার বিকাশ/নগদ নম্বর (01XXXXXXXXX) দিন।',
          'Enter a valid 11-digit bKash/Nagad number (01XXXXXXXXX).',
        ),
      );
      return;
    }

    const path = `users/${profile.uid}`;
    setSavingSettings(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: cleanName.slice(0, 80),
        phone: cleanPhone,
        preferredMethod,
        preferredNumber: cleanPrefNum,
        updatedAt: serverTimestamp(),
      });
      setSettingsMsg(
        tx('আপনার প্রোফাইল সেটিংস সফলভাবে আপডেট হয়েছে।', 'Your profile settings have been saved.'),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    setTicketMsg(null);
    const cleanSub = subject.trim();
    const cleanBody = message.trim();
    if (cleanSub.length < 3 || cleanBody.length < 5) return;

    setSendingTicket(true);
    try {
      await addDoc(collection(db, 'supportTickets'), {
        userId: profile.uid,
        userName: profile.displayName,
        userEmail: profile.email,
        subject: cleanSub.slice(0, 140),
        message: cleanBody.slice(0, 2000),
        status: 'open',
        adminReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubject('');
      setMessage('');
      setTicketMsg(
        tx(
          'আপনার সাপোর্ট বার্তা পাঠানো হয়েছে। অ্যাডমিন উত্তর দিলে এখানেই দেখতে পাবেন।',
          'Your support message has been sent. You will see the admin reply here.',
        ),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'supportTickets');
    } finally {
      setSendingTicket(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Member Identity Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-[#064E3B] font-semibold">
              {tx('Profile · সদস্য পরিচিতি', 'Profile · Member Overview')}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
                profile.status === 'active'
                  ? 'bg-emerald-50 text-[#064E3B] border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  profile.status === 'active' ? 'bg-emerald-600' : 'bg-red-600'
                }`}
              />
              <span>
                {profile.status === 'active'
                  ? tx('অ্যাক্টিভ', 'Active')
                  : tx('আনঅ্যাক্টিভ', 'Inactive')}
              </span>
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">{profile.displayName}</h1>
          <div className="text-xs md:text-sm text-slate-600 space-y-1.5">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 max-w-md">
              <div>
                {tx('ইউজার আইডি:', 'User ID:')}{' '}
                <span className="font-mono-num font-bold text-[#064E3B]">{profile.memberCode}</span>
              </div>
              <span
                className={`text-xs font-bold ${
                  profile.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {profile.status === 'active'
                  ? tx('অ্যাক্টিভ', 'Active')
                  : tx('আনঅ্যাক্টিভ', 'Inactive')}
              </span>
            </div>
            <div>
              {tx('অ্যাকাউন্ট:', 'Account:')} {formatMemberAccount(profile.email, profile.phone)}
            </div>
            <div>
              {tx('অ্যাকাউন্ট তৈরির তারিখ:', 'Joined:')} {formatDateBn(profile.createdAt, lang)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 shrink-0">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5">
            <div className="text-xs text-slate-500">{tx('বর্তমান ব্যালেন্স', 'Current Balance')}</div>
            <div className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
              {formatBDT(profile.balance)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-5 py-3.5">
            <div className="text-xs text-[#064E3B]">{tx('মোট আয়', 'Total Earnings')}</div>
            <div className="font-mono-num text-xl font-bold text-[#064E3B] mt-0.5">
              {formatBDT(profile.totalEarned)}
            </div>
          </div>
        </div>
      </section>

      {/* Admin Panel Shortcut (Strictly visible to verified Admin only) */}
      {isAdmin ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#064E3B] shrink-0" />
            <div className="text-sm text-slate-800">
              {tx(
                'অ্যাডমিন অ্যাকাউন্ট সক্রিয় রয়েছে। এখান থেকে সরাসরি Admin Panel পরিচালনা করুন।',
                'Admin access is active. Manage tasks, ads, users, and payouts in Admin Panel.',
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tx('Admin Panel খুলুন', 'Open Admin Panel')}
          </button>
        </div>
      ) : null}

      {/* Strictly 4 Profile Controls: My Earnings, Support, Settings, Logout */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['earnings', 'My Earnings'],
              ['support', 'Support'],
              ['settings', 'Settings'],
            ] as [ProfileSection, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === id
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:text-[#064E3B]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>

      {/* Section Content */}
      {section === 'earnings' ? (
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
              <div className="text-xs text-slate-500">{tx('টাস্ক থেকে আয়', 'Task Earnings')}</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {formatBDT(approvedTaskSum)}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
              <div className="text-xs text-slate-500">{tx('বিজ্ঞাপন থেকে আয়', 'Ad Earnings')}</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {formatBDT(approvedAdSum)}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
              <div className="text-xs text-slate-500">
                {tx('রেফার কমিশন (২০%)', 'Referral Commission (20%)')}
              </div>
              <div className="font-mono-num text-2xl font-bold text-[#064E3B]">
                {formatBDT(profile.referralEarned ?? 0)}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
              <div className="text-xs text-slate-500">{tx('মোট উত্তোলন', 'Total Withdrawn')}</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {formatBDT(profile.totalWithdrawn)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-slate-900">
              {tx('আপনার করা কাজ ও বিজ্ঞাপনের তালিকা', 'Submitted Tasks & Ads')}
            </div>
            {submissions.length === 0 && adClaims.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('এখনো কোনো কাজ বা বিজ্ঞাপন জমা দেওয়া হয়নি।', 'No tasks or ads submitted yet.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {submissions.map((s) => (
                  <div key={s.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {tx('টাস্ক:', 'Task:')} {s.taskTitle}
                      </div>
                      <div className="text-slate-500">{formatDateTimeBn(s.createdAt, lang)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold text-[#064E3B]">{formatBDT(s.reward)}</div>
                      <div
                        className={
                          s.status === 'approved'
                            ? 'text-emerald-700 font-semibold'
                            : s.status === 'rejected'
                              ? 'text-red-600 font-semibold'
                              : 'text-amber-600 font-semibold'
                        }
                      >
                        {s.status === 'approved'
                          ? 'Approved'
                          : s.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                      </div>
                    </div>
                  </div>
                ))}
                {adClaims.map((a) => (
                  <div key={a.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {tx('বিজ্ঞাপন:', 'Ad:')} {a.adTitle}
                      </div>
                      <div className="text-slate-500">{formatDateTimeBn(a.createdAt, lang)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold text-[#064E3B]">{formatBDT(a.reward)}</div>
                      <div
                        className={
                          a.status === 'approved'
                            ? 'text-emerald-700 font-semibold'
                            : a.status === 'rejected'
                              ? 'text-red-600 font-semibold'
                              : 'text-amber-600 font-semibold'
                        }
                      >
                        {a.status === 'approved'
                          ? 'Approved'
                          : a.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {section === 'support' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateTicket}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              {tx('Support — যোগাযোগ ও সহায়তা', 'Support — Help Center')}
            </h2>
            {ticketMsg ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#064E3B]">
                {ticketMsg}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label htmlFor="ticket-sub" className="block text-xs text-slate-700 font-medium">
                {tx('বিষয়', 'Subject')}
              </label>
              <input
                id="ticket-sub"
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={tx('যেমন: পেমেন্ট সংক্রান্ত সহায়তা', 'e.g., Payment inquiry')}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ticket-msg" className="block text-xs text-slate-700 font-medium">
                {tx('বিস্তারিত বার্তা', 'Message')}
              </label>
              <textarea
                id="ticket-msg"
                rows={4}
                required
                minLength={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={tx('আপনার সমস্যা বা প্রশ্নটি বিস্তারিত লিখুন...', 'Describe your issue or question...')}
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={sendingTicket}
              className="w-full min-h-[44px] rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold cursor-pointer"
            >
              {sendingTicket ? tx('পাঠানো হচ্ছে...', 'Sending...') : tx('বার্তা পাঠান', 'Send Message')}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-slate-900">
              {tx('পূর্বের বার্তাসমূহ', 'Previous Support Tickets')}
            </div>
            {tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('এখনো কোনো বার্তা পাঠানো হয়নি।', 'No support messages sent yet.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {tickets.map((t) => (
                  <div key={t.id} className="p-5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{t.subject}</span>
                      <span className="text-[#064E3B] font-semibold">
                        {t.status === 'replied'
                          ? tx('উত্তর দেওয়া হয়েছে', 'Replied')
                          : t.status === 'closed'
                            ? tx('বন্ধ', 'Closed')
                            : tx('খোলা', 'Open')}
                      </span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{t.message}</p>
                    {t.adminReply ? (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-slate-800">
                        <span className="font-semibold text-[#064E3B]">
                          {tx('অ্যাডমিনের উত্তর: ', 'Admin Reply: ')}
                        </span>
                        {t.adminReply}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {section === 'settings' ? (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            {tx('Settings — তথ্য ও ভাষা পরিবর্তন', 'Settings — Profile & Language')}
          </h2>

          {/* Language Selector */}
          <div className="space-y-2 pb-4 border-b border-slate-200">
            <span className="block text-xs text-slate-700 font-semibold">
              {tx('ওয়েবসাইটের ভাষা নির্বাচন করুন', 'Select Website Language')}
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-[#064E3B] border-[#064E3B] text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-[#064E3B]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#064E3B] border-[#064E3B] text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-[#064E3B]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {settingsErr ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {settingsErr}
            </div>
          ) : null}
          {settingsMsg ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#064E3B]">
              {settingsMsg}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="set-name" className="block text-xs text-slate-700 font-medium">
              {tx('নাম', 'Full Name')}
            </label>
            <input
              id="set-name"
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="set-phone" className="block text-xs text-slate-700 font-medium">
              {tx('মোবাইল নম্বর', 'Mobile Number')}
            </label>
            <input
              id="set-phone"
              type="tel"
              maxLength={11}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="set-method" className="block text-xs text-slate-700 font-medium">
                {tx('পছন্দের পেমেন্ট মাধ্যম', 'Preferred Payment Method')}
              </label>
              <select
                id="set-method"
                value={preferredMethod}
                onChange={(e) => setPreferredMethod(e.target.value as '' | WithdrawalMethod)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              >
                <option value="">{tx('নির্বাচন করুন', 'Select method')}</option>
                <option value="bkash">{tx('বিকাশ', 'bKash')}</option>
                <option value="nagad">{tx('নগদ', 'Nagad')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="set-prefnum" className="block text-xs text-slate-700 font-medium">
                {tx('পছন্দের পেমেন্ট নম্বর', 'Preferred Payment Number')}
              </label>
              <input
                id="set-prefnum"
                type="tel"
                maxLength={11}
                value={preferredNumber}
                onChange={(e) => setPreferredNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold cursor-pointer"
          >
            {savingSettings
              ? tx('সংরক্ষণ হচ্ছে...', 'Saving...')
              : tx('তথ্য সংরক্ষণ করুন', 'Save Changes')}
          </button>
        </form>
      ) : null}
    </div>
  );
}
