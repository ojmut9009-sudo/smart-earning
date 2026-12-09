import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from './lib/firebase';
import {
  AdClaim,
  AdItem,
  DepositRequest,
  NavTab,
  PlatformSettings,
  ReferralRecord,
  SupportTicket,
  TaskItem,
  TaskSubmission,
  TransactionItem,
  UserProfile,
  WithdrawalRequest,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate, PasswordSignUpPayload } from './components/AuthGate';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { HomeDashboard } from './pages/HomeDashboard';
import { TasksPage } from './pages/TasksPage';
import { AdsPage } from './pages/AdsPage';
import { WithdrawPage } from './pages/WithdrawPage';
import { InvitePage } from './pages/InvitePage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPanel } from './pages/AdminPanel';
import { LanguageProvider, useLanguage } from './lib/i18n';
import { isSyntheticMemberEmail, parseMemberCredential } from './lib/authHelpers';

const DEFAULT_SETTINGS: PlatformSettings = {
  minWithdraw: 50,
  minDeposit: 20,
  depositBkashNumber: '',
  depositNagadNumber: '',
  referralCommissionPercent: 20,
  bkashEnabled: true,
  nagadEnabled: true,
  announcement: '',
  supportEmail: PRIMARY_ADMIN_EMAIL,
  updatedAt: null,
};

function sortByCreatedDesc<T extends { createdAt: { toMillis: () => number } | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
}

function getInitialReferralCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref')?.trim().toUpperCase();
    if (ref && /^[A-Z0-9_-]{4,32}$/.test(ref)) {
      sessionStorage.setItem('smart_earning_ref', ref);
      return ref;
    }
    return sessionStorage.getItem('smart_earning_ref') || '';
  } catch {
    return '';
  }
}

function SmartEarningApp() {
  const { tx } = useLanguage();
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profileChecked, setProfileChecked] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingRefCode] = useState<string>(() => getInitialReferralCodeFromUrl());

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [openAdId, setOpenAdId] = useState<string | null>(null);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [ads, setAds] = useState<AdItem[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [adClaims, setAdClaims] = useState<AdClaim[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setProfileChecked(false);
        setIsAdmin(false);
        setActiveTab('home');
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const userDocRef = doc(db, 'users', uid);

    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          setProfile(null);
        }
        setProfileChecked(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );

    const checkAdmin = async () => {
      if (firebaseUser.email === PRIMARY_ADMIN_EMAIL && firebaseUser.emailVerified) {
        setIsAdmin(true);
        return;
      }
      try {
        const admSnap = await getDoc(doc(db, 'admins', uid));
        setIsAdmin(admSnap.exists());
      } catch {
        setIsAdmin(false);
      }
    };
    void checkAdmin();

    return () => {
      unsubProfile();
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    const uid = firebaseUser.uid;

    const unsubTasks = onSnapshot(
      query(collection(db, 'tasks'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) }));
        setTasks(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'tasks'),
    );

    const unsubAds = onSnapshot(
      query(collection(db, 'ads'), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdItem, 'id'>) }));
        setAds(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'ads'),
    );

    const unsubSubs = onSnapshot(
      query(collection(db, 'taskSubmissions'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TaskSubmission, 'id'>),
        }));
        setSubmissions(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'taskSubmissions'),
    );

    const unsubClaims = onSnapshot(
      query(collection(db, 'adClaims'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdClaim, 'id'>) }));
        setAdClaims(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'adClaims'),
    );

    const unsubWithdrawals = onSnapshot(
      query(collection(db, 'withdrawals'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WithdrawalRequest, 'id'>),
        }));
        setWithdrawals(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawals'),
    );

    const unsubDeposits = onSnapshot(
      query(collection(db, 'deposits'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DepositRequest, 'id'>),
        }));
        setDeposits(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'deposits'),
    );

    const unsubTransactions = onSnapshot(
      query(collection(db, 'transactions'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionItem, 'id'>),
        }));
        setTransactions(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'transactions'),
    );

    const unsubReferrals = onSnapshot(
      query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReferralRecord, 'id'>),
        }));
        setReferrals(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'referrals'),
    );

    const unsubTickets = onSnapshot(
      query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportTicket, 'id'>),
        }));
        setTickets(sortByCreatedDesc(list));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'supportTickets'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        if (snap.exists()) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...(snap.data() as Partial<PlatformSettings>),
          });
        } else {
          setSettings(DEFAULT_SETTINGS);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/platform'),
    );

    const ensureReferralCode = async () => {
      if (!profile.memberCode) return;
      try {
        const codeRef = doc(db, 'referralCodes', profile.memberCode);
        const codeSnap = await getDoc(codeRef);
        if (!codeSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(codeRef, {
            code: profile.memberCode,
            uid,
            ownerName: profile.displayName.slice(0, 80),
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        }
      } catch {
        // non-blocking
      }
    };
    void ensureReferralCode();

    return () => {
      unsubTasks();
      unsubAds();
      unsubSubs();
      unsubClaims();
      unsubWithdrawals();
      unsubDeposits();
      unsubTransactions();
      unsubReferrals();
      unsubTickets();
      unsubSettings();
    };
  }, [authReady, firebaseUser, profile]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError(
          tx(
            'লগইন উইন্ডো বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
            'Sign-in popup was closed. Please try again.',
          ),
        );
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          tx(
            `এই ডোমেইনটি (${host}) Firebase Authorized Domains-এ যুক্ত করা নেই। Firebase Console থেকে ডোমেইনটি যুক্ত করুন।`,
            `This domain (${host}) is not authorized in Firebase Authentication. Add it under Authorized Domains in Firebase Console.`,
          ),
        );
      } else if (
        code === 'auth/popup-blocked' ||
        msg.includes('popup-blocked') ||
        msg.includes('disallowed_useragent')
      ) {
        setAuthError(
          tx(
            'ব্রাউজার পপআপ ব্লক করেছে। অনুগ্রহ করে ওয়েবসাইটটি Google Chrome ব্রাউজারে ওপেন করে আবার চেষ্টা করুন।',
            'Browser blocked the sign-in popup. Please open this site in Google Chrome and try again.',
          ),
        );
      } else {
        setAuthError(
          tx(
            'লগইন করতে সমস্যা হয়েছে। অনুগ্রহ করে Google Chrome ব্রাউজারে ওপেন করে আবার চেষ্টা করুন।',
            'Unable to sign in. Please open in Google Chrome and try again.',
          ),
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const createMemberAccountRecords = async (
    user: User,
    displayName: string,
    phone: string,
    referralCode: string,
  ) => {
    if (!user.email) return;

    const memberCode = `SE-${user.uid.slice(0, 6).toUpperCase()}`;
    const cleanRefCode = referralCode.trim().toUpperCase();
    const cleanDisplayName = displayName.trim().slice(0, 80);
    let referredByUid = '';
    let validRefCode = '';
    let referrerName = 'Member';

    if (cleanRefCode && cleanRefCode !== memberCode) {
      const codeSnap = await getDoc(doc(db, 'referralCodes', cleanRefCode));
      if (codeSnap.exists()) {
        const codeData = codeSnap.data() as { uid: string; ownerName?: string };
        if (codeData.uid && codeData.uid !== user.uid) {
          referredByUid = codeData.uid;
          validRefCode = cleanRefCode;
          referrerName = (codeData.ownerName || 'Member').slice(0, 80);
        }
      }
    }

    const signupTxId = `tx_signup_${user.uid}`;
    const batch = writeBatch(db);

    batch.set(doc(db, 'users', user.uid), {
      uid: user.uid,
      memberCode,
      displayName: cleanDisplayName,
      email: user.email,
      phone,
      preferredMethod: '',
      preferredNumber: '',
      referredByUid,
      referredByCode: validRefCode,
      referralEarned: 0,
      balance: 50,
      totalEarned: 50,
      totalWithdrawn: 0,
      completedTasksCount: 0,
      hasActiveWithdrawal: false,
      status: 'inactive',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'transactions', signupTxId), {
      userId: user.uid,
      userName: cleanDisplayName,
      type: 'signup_bonus',
      title: 'অ্যাকাউন্ট খোলার বোনাস',
      amount: 50,
      direction: 'credit',
      referenceId: user.uid,
      status: 'completed',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'referralCodes', memberCode), {
      code: memberCode,
      uid: user.uid,
      ownerName: cleanDisplayName,
      createdAt: serverTimestamp(),
    });

    if (referredByUid && validRefCode) {
      const refSignupTxId = `tx_ref_signup_${user.uid}`;

      batch.set(doc(db, 'referrals', user.uid), {
        referrerUid: referredByUid,
        referrerCode: validRefCode,
        referredUid: user.uid,
        referredName: cleanDisplayName,
        commissionRate: 20,
        totalCommissionPaid: 3,
        lastCommissionRef: refSignupTxId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', refSignupTxId), {
        userId: referredByUid,
        userName: referrerName,
        type: 'referral_signup_bonus',
        title: `রেফার বোনাস (৳3): ${cleanDisplayName}`.slice(0, 160),
        amount: 3,
        direction: 'credit',
        referenceId: user.uid,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', referredByUid), {
        balance: increment(3),
        totalEarned: increment(3),
        referralEarned: increment(3),
        lastCommissionRef: refSignupTxId,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    sessionStorage.removeItem('smart_earning_ref');
  };

  const mapAuthErrorMessage = (err: unknown, context: 'signup' | 'login'): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const msg = err instanceof Error ? err.message : '';

    if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
      return tx(
        'এই ফোন নম্বর বা ইউজারনেম দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে লগইন করুন অথবা অন্য নাম/নম্বর দিন।',
        'An account with this phone number or username already exists. Please sign in or use another.',
      );
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      msg.includes('invalid-credential')
    ) {
      return tx(
        'ফোন নম্বর/ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।',
        'Invalid phone number/username or password.',
      );
    }
    if (code === 'auth/weak-password' || msg.includes('weak-password')) {
      return tx(
        'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
        'Password must be at least 6 characters.',
      );
    }
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return tx(
        'Firebase Console থেকে Email/Password লগইন চালু করা হয়নি। Authentication → Sign-in method থেকে Email/Password চালু করুন।',
        'Email/Password sign-in is not enabled in Firebase Console yet. Enable it under Authentication → Sign-in method.',
      );
    }
    if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
      return tx(
        'অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
        'Too many attempts. Please try again in a few minutes.',
      );
    }
    return context === 'signup'
      ? tx(
          'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Could not create account. Please try again.',
        )
      : tx(
          'লগইন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Unable to sign in. Please try again.',
        );
  };

  const handlePasswordSignUp = async ({
    displayName,
    credentialInput,
    password,
    referralCode,
  }: PasswordSignUpPayload) => {
    const parsed = parseMemberCredential(credentialInput, false);
    if (!parsed.ok) return;

    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, parsed.authEmail, password);
      try {
        await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) });
      } catch {
        // non-blocking display name sync
      }
      await createMemberAccountRecords(cred.user, displayName, parsed.phone, referralCode);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err, 'signup'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordLogin = async (credentialInput: string, password: string) => {
    const parsed = parseMemberCredential(credentialInput, true);
    if (!parsed.ok) return;

    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, parsed.authEmail, password);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err, 'login'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCompleteOnboarding = async (
    displayName: string,
    phone: string,
    referralCode: string,
  ) => {
    if (!firebaseUser || !firebaseUser.email) return;
    setAuthError(null);
    setAuthLoading(true);

    const lowerEmail = firebaseUser.email.toLowerCase();
    const resolvedPhone =
      phone ||
      (lowerEmail.startsWith('p.') && lowerEmail.endsWith('@smartearning.app')
        ? lowerEmail.slice(2, -'@smartearning.app'.length)
        : '');

    try {
      await createMemberAccountRecords(firebaseUser, displayName, resolvedPhone, referralCode);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'admin' && !isAdmin) return;
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearInitialTask = useCallback(() => setOpenTaskId(null), []);
  const clearInitialAd = useCallback(() => setOpenAdId(null), []);

  if (!authReady || (firebaseUser && !profileChecked) || (firebaseUser && authLoading && !profile)) {
    return (
      <div className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display text-xl font-bold tracking-tight text-[#064E3B]">
            SMART EARNING
          </div>
          <p className="text-xs text-slate-500">
            {tx('তথ্য লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...', 'Loading account data, please wait...')}
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthGate
        mode="login"
        defaultReferralCode={pendingRefCode}
        loading={authLoading}
        error={authError}
        onPasswordSignUp={handlePasswordSignUp}
        onPasswordLogin={handlePasswordLogin}
        onGoogleLogin={handleGoogleLogin}
        onCompleteOnboarding={handleCompleteOnboarding}
        onLogout={handleLogout}
      />
    );
  }

  if (!firebaseUser.emailVerified && !isSyntheticMemberEmail(firebaseUser.email)) {
    return (
      <div className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            {tx('ইমেইল যাচাইকরণ প্রয়োজন', 'Email Verification Required')}
          </h2>
          <p className="text-sm text-slate-600">
            {tx(
              'নিরাপত্তার জন্য আপনার Google অ্যাকাউন্টের ইমেইলটি ভেরিফাই করা থাকা প্রয়োজন।',
              'Your Google account email must be verified before continuing.',
            )}
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="px-4 py-2 rounded-xl bg-[#064E3B] text-white text-sm font-semibold cursor-pointer"
          >
            {tx('লগআউট করুন', 'Logout')}
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthGate
        mode="onboarding"
        email={firebaseUser.email || ''}
        defaultName={firebaseUser.displayName || ''}
        defaultReferralCode={pendingRefCode}
        loading={authLoading}
        error={authError}
        onPasswordSignUp={handlePasswordSignUp}
        onPasswordLogin={handlePasswordLogin}
        onGoogleLogin={handleGoogleLogin}
        onCompleteOnboarding={handleCompleteOnboarding}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        isAdmin={isAdmin}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 pt-6 pb-24 bg-white">
        {activeTab === 'home' ? (
          <HomeDashboard
            profile={profile}
            submissions={submissions}
            settings={settings}
            onNavigate={handleNavigate}
          />
        ) : null}

        {activeTab === 'tasks' ? (
          <TasksPage
            profile={profile}
            tasks={tasks}
            submissions={submissions}
            settings={settings}
            initialTaskId={openTaskId}
            onClearInitialTask={clearInitialTask}
          />
        ) : null}

        {activeTab === 'ads' ? (
          <AdsPage
            profile={profile}
            ads={ads}
            adClaims={adClaims}
            settings={settings}
            initialAdId={openAdId}
            onClearInitialAd={clearInitialAd}
          />
        ) : null}

        {activeTab === 'withdraw' ? (
          <WithdrawPage profile={profile} withdrawals={withdrawals} settings={settings} />
        ) : null}

        {activeTab === 'invite' ? (
          <InvitePage
            profile={profile}
            referrals={referrals}
            transactions={transactions}
            settings={settings}
          />
        ) : null}

        {activeTab === 'profile' ? (
          <ProfilePage
            profile={profile}
            isAdmin={isAdmin}
            submissions={submissions}
            adClaims={adClaims}
            deposits={deposits}
            tickets={tickets}
            settings={settings}
            onNavigate={handleNavigate}
            onLogout={handleLogout}
          />
        ) : null}

        {activeTab === 'admin' && isAdmin ? (
          <AdminPanel
            adminUid={firebaseUser.uid}
            tasks={tasks}
            ads={ads}
            settings={settings}
          />
        ) : null}
      </main>

      <BottomNav activeTab={activeTab} onNavigate={handleNavigate} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <SmartEarningApp />
      </ErrorBoundary>
    </LanguageProvider>
  );
}
