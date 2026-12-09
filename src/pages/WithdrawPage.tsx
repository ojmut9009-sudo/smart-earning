import { FormEvent, useState } from 'react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Clock3, ShieldAlert } from 'lucide-react';
import { PlatformSettings, UserProfile, WithdrawalMethod, WithdrawalRequest } from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatBDT, formatDateTimeBn } from '../lib/format';
import { useLanguage } from '../lib/i18n';

interface WithdrawPageProps {
  profile: UserProfile;
  withdrawals: WithdrawalRequest[];
  settings: PlatformSettings;
}

export function WithdrawPage({ profile, withdrawals, settings }: WithdrawPageProps) {
  const { lang, tx } = useLanguage();
  const [method, setMethod] = useState<WithdrawalMethod>(
    profile.preferredMethod === 'nagad' ? 'nagad' : 'bkash',
  );
  const [accountNumber, setAccountNumber] = useState(profile.preferredNumber || profile.phone || '');
  const [amountStr, setAmountStr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRequestWithdraw = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (profile.status !== 'active') {
      setErrorMsg(
        tx(
          'আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। প্রোফাইল থেকে ডিপোজিট করে আইডি অ্যাক্টিভ করুন।',
          'Your account is currently inactive. Deposit from Profile to activate your ID.',
        ),
      );
      return;
    }

    if (profile.hasActiveWithdrawal) {
      setErrorMsg(
        tx(
          'আপনার একটি উত্তোলনের আবেদন ইতিমধ্যে চলমান রয়েছে। সেটি সম্পন্ন হওয়ার পর নতুন আবেদন করতে পারবেন।',
          'You already have an active withdrawal request. Please wait until it is completed.',
        ),
      );
      return;
    }

    if (method === 'bkash' && !settings.bkashEnabled) {
      setErrorMsg(tx('বিকাশ উত্তোলন সাময়িকভাবে বন্ধ রয়েছে।', 'bKash withdrawals are currently disabled.'));
      return;
    }
    if (method === 'nagad' && !settings.nagadEnabled) {
      setErrorMsg(tx('নগদ উত্তোলন সাময়িকভাবে বন্ধ রয়েছে।', 'Nagad withdrawals are currently disabled.'));
      return;
    }

    const cleanNumber = accountNumber.trim();
    if (!/^01[3-9][0-9]{8}$/.test(cleanNumber)) {
      setErrorMsg(
        tx(
          'সঠিক ১১ সংখ্যার বিকাশ বা নগদ নম্বর দিন (যেমন: 017XXXXXXXX)।',
          'Enter a valid 11-digit bKash or Nagad number (e.g., 017XXXXXXXX).',
        ),
      );
      return;
    }

    const parsedAmount = Number(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(tx('সঠিক উত্তোলনের পরিমাণ লিখুন।', 'Enter a valid withdrawal amount.'));
      return;
    }
    if (parsedAmount < settings.minWithdraw) {
      setErrorMsg(
        tx(
          `সর্বনিম্ন উত্তোলনের পরিমাণ ${formatBDT(settings.minWithdraw)}।`,
          `Minimum withdrawal amount is ${formatBDT(settings.minWithdraw)}.`,
        ),
      );
      return;
    }
    if (parsedAmount > profile.balance) {
      setErrorMsg(
        tx(
          'আপনার বর্তমান ব্যালেন্সের চেয়ে বেশি টাকা উত্তোলন করা যাবে না।',
          'You cannot withdraw more than your current balance.',
        ),
      );
      return;
    }

    const withdrawalRef = doc(collection(db, 'withdrawals'));
    const userRef = doc(db, 'users', profile.uid);

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      batch.set(withdrawalRef, {
        userId: profile.uid,
        userName: profile.displayName,
        userEmail: profile.email,
        method,
        accountNumber: cleanNumber,
        amount: Math.round(parsedAmount * 100) / 100,
        status: 'Pending',
        paymentReference: '',
        adminNote: '',
        processedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        hasActiveWithdrawal: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setAmountStr('');
      setSuccessMsg(
        tx(
          'আপনার উত্তোলনের আবেদন সফলভাবে জমা হয়েছে। পেমেন্ট যাচাই ও সম্পন্ন হলে স্ট্যাটাস Paid করা হবে।',
          'Your withdrawal request has been submitted. Once verified and sent, the status will be updated to Paid.',
        ),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `withdrawals/${withdrawalRef.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1 border-b border-slate-200 pb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          {tx('Withdraw — টাকা উত্তোলন', 'Withdraw — Cash Out')}
        </h1>
        <p className="text-sm text-slate-600">
          {tx(
            'আপনার অর্জিত টাকা বিকাশ অথবা নগদের মাধ্যমে উত্তোলনের আবেদন করুন।',
            'Request a payout of your earnings via bKash or Nagad.',
          )}
        </p>
      </div>

      {profile.status !== 'active' ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900">
          {tx(
            `আপনার আইডি এখনো আনঅ্যাক্টিভ রয়েছে। উত্তোলন করতে Profile → ডিপোজিট থেকে কমপক্ষে ${formatBDT(settings.minDeposit ?? 20)} ডিপোজিট করে আইডি অ্যাক্টিভ করুন।`,
            `Your ID is inactive. Deposit at least ${formatBDT(settings.minDeposit ?? 20)} in Profile → Deposit to activate withdrawals.`,
          )}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Request Form */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">{tx('বর্তমান ব্যালেন্স', 'Current Balance')}</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900 mt-0.5">
                {formatBDT(profile.balance)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">{tx('সর্বনিম্ন উত্তোলন', 'Minimum Withdraw')}</div>
              <div className="font-mono-num text-sm font-semibold text-[#064E3B] mt-0.5">
                {formatBDT(settings.minWithdraw)}
              </div>
            </div>
          </div>

          {profile.hasActiveWithdrawal ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-900 leading-relaxed">
              <Clock3 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                {tx(
                  'আপনার একটি উত্তোলনের আবেদন বর্তমানে চলমান রয়েছে। সেটি সম্পন্ন হলে আবার নতুন আবেদন করতে পারবেন।',
                  'You currently have an ongoing withdrawal request. You can submit a new one after it is completed.',
                )}
              </span>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {successMsg ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-[#064E3B] leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-[#064E3B] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          <form onSubmit={handleRequestWithdraw} className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-800">
                {tx('পেমেন্ট মাধ্যম নির্বাচন করুন', 'Select Payment Method')}
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!settings.bkashEnabled}
                  onClick={() => setMethod('bkash')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                    method === 'bkash'
                      ? 'bg-[#064E3B] border-[#064E3B] text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-[#064E3B]'
                  }`}
                >
                  {tx('বিকাশ (bKash)', 'bKash')}
                </button>
                <button
                  type="button"
                  disabled={!settings.nagadEnabled}
                  onClick={() => setMethod('nagad')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                    method === 'nagad'
                      ? 'bg-[#064E3B] border-[#064E3B] text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-[#064E3B]'
                  }`}
                >
                  {tx('নগদ (Nagad)', 'Nagad')}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="withdraw-number" className="block text-xs font-medium text-slate-800">
                {method === 'bkash' ? tx('বিকাশ নম্বর', 'bKash Number') : tx('নগদ নম্বর', 'Nagad Number')}
              </label>
              <input
                id="withdraw-number"
                type="tel"
                required
                maxLength={11}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="withdraw-amount" className="block text-xs font-medium text-slate-800">
                {tx('টাকার পরিমাণ (৳)', 'Amount (৳)')}
              </label>
              <input
                id="withdraw-amount"
                type="number"
                required
                min={settings.minWithdraw}
                step="1"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder={tx(`সর্বনিম্ন ${settings.minWithdraw}`, `Minimum ${settings.minWithdraw}`)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num placeholder:text-slate-400 focus:outline-none focus:border-[#064E3B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || profile.hasActiveWithdrawal || profile.balance < settings.minWithdraw}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#064E3B] hover:bg-[#065F46] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting
                ? tx('আবেদন পাঠানো হচ্ছে...', 'Submitting request...')
                : tx('উত্তোলনের আবেদন করুন', 'Request Withdrawal')}
            </button>
          </form>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#064E3B] shrink-0 mt-0.5" />
            <span>
              {tx(
                'আবেদন করার পর অ্যাডমিন যাচাই করে আপনার বিকাশ বা নগদ নম্বরে টাকা পাঠাবেন এবং স্ট্যাটাস Paid হিসেবে আপডেট করবেন।',
                'After submission, an admin will verify and send the payout to your bKash or Nagad number and update the status to Paid.',
              )}
            </span>
          </div>
        </section>

        {/* Right: Withdrawal History */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {tx('উত্তোলনের তালিকা', 'Withdrawal Requests')}
              </h2>
              <p className="text-xs text-slate-500">
                {tx('আপনার করা আবেদনগুলোর বর্তমান অবস্থা', 'Current status of your submitted requests')}
              </p>
            </div>
            <span className="font-mono-num text-xs text-[#064E3B] font-semibold">
              {tx(`মোট ${withdrawals.length}টি`, `${withdrawals.length} total`)}
            </span>
          </div>

          {withdrawals.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                {tx('এখনো কোনো উত্তোলনের আবেদন নেই', 'No withdrawal requests yet')}
              </p>
              <p className="text-xs text-slate-500">
                {tx(
                  'সর্বনিম্ন সীমা পূর্ণ হলে বিকাশ বা নগদে টাকা তোলার আবেদন করতে পারবেন।',
                  'Once you reach the minimum threshold, you can request a payout via bKash or Nagad.',
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {withdrawals.map((w) => {
                const statusColor =
                  w.status === 'Paid'
                    ? 'text-emerald-700'
                    : w.status === 'Rejected'
                      ? 'text-red-600'
                      : w.status === 'Processing'
                        ? 'text-sky-700'
                        : 'text-amber-600';

                return (
                  <div key={w.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <span>{w.method === 'bkash' ? tx('বিকাশ (bKash)', 'bKash') : tx('নগদ (Nagad)', 'Nagad')}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono-num text-[#064E3B]">{w.accountNumber}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {tx('আবেদনের সময়', 'Requested at')}: {formatDateTimeBn(w.createdAt, lang)}
                      </div>
                      {w.paymentReference ? (
                        <div className="text-xs text-[#064E3B] font-mono-num">
                          {tx('TrxID / রেফারেন্স', 'TrxID / Reference')}: {w.paymentReference}
                        </div>
                      ) : null}
                      {w.adminNote ? (
                        <div className="text-xs text-slate-600">
                          {tx('নোট', 'Note')}: {w.adminNote}
                        </div>
                      ) : null}
                    </div>

                    <div className="sm:text-right shrink-0 space-y-1">
                      <div className="font-mono-num text-lg font-bold text-slate-900">
                        {formatBDT(w.amount)}
                      </div>
                      <div className={`text-xs font-bold ${statusColor}`}>
                        {tx('অবস্থা', 'Status')}: {w.status}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
