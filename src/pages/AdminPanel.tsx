import { FormEvent, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import {
  AdClaim,
  AdItem,
  AdType,
  DepositRequest,
  PlatformSettings,
  SupportTicket,
  TaskCategory,
  TaskItem,
  TaskSubmission,
  TransactionItem,
  UserProfile,
  WithdrawalRequest,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatBDT, formatDateBn, formatDateTimeBn, GENERATED_ASSETS } from '../lib/format';
import { formatMemberAccount, normalizeDigits } from '../lib/authHelpers';
import { getAdTypeLabel, getTaskCategoryLabel, useLanguage } from '../lib/i18n';
import { AD_DURATION_SECONDS, TASK_DURATION_SECONDS } from '../lib/rewards';

interface AdminPanelProps {
  adminUid: string;
  tasks: TaskItem[];
  ads: AdItem[];
  settings: PlatformSettings;
}

type AdminTab =
  | 'overview'
  | 'tasks'
  | 'ads'
  | 'history'
  | 'deposits'
  | 'withdrawals'
  | 'members'
  | 'transactions'
  | 'support'
  | 'settings';

const TASK_CATEGORY_KEYS: TaskCategory[] = ['telegram'];

const AD_TYPE_KEYS: AdType[] = [
  'image_ad',
  'banner_ad',
  'video_ad',
  'text_ad',
  'sponsored_ad',
];

export function AdminPanel({ adminUid, tasks, ads, settings }: AdminPanelProps) {
  const { lang, tx } = useLanguage();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [adClaims, setAdClaims] = useState<AdClaim[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCat, setTaskCat] = useState<TaskCategory>('telegram');
  const [taskImg, setTaskImg] = useState<string>('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskRules, setTaskRules] = useState('');
  const [taskUrl, setTaskUrl] = useState('');
  const [taskReward, setTaskReward] = useState('10');
  const [taskActive, setTaskActive] = useState(true);

  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adTitle, setAdTitle] = useState('');
  const [adType, setAdType] = useState<AdType>('banner_ad');
  const [adMedia, setAdMedia] = useState<string>(GENERATED_ASSETS.adBanner);
  const [adUrl, setAdUrl] = useState('');
  const [adContent, setAdContent] = useState('');
  const [adRules, setAdRules] = useState('');
  const [adReward, setAdReward] = useState('10');
  const [adActive, setAdActive] = useState(true);

  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [trxById, setTrxById] = useState<Record<string, string>>({});
  const [replyById, setReplyById] = useState<Record<string, string>>({});

  const [minWithdraw, setMinWithdraw] = useState(String(settings.minWithdraw));
  const [minDeposit, setMinDeposit] = useState(String(settings.minDeposit ?? 20));
  const [depositBkashNumber, setDepositBkashNumber] = useState(settings.depositBkashNumber ?? '');
  const [depositNagadNumber, setDepositNagadNumber] = useState(settings.depositNagadNumber ?? '');
  const [referralPercent, setReferralPercent] = useState(String(settings.referralCommissionPercent ?? 20));
  const [bkashEnabled, setBkashEnabled] = useState(settings.bkashEnabled);
  const [nagadEnabled, setNagadEnabled] = useState(settings.nagadEnabled);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);

  useEffect(() => {
    setMinWithdraw(String(settings.minWithdraw));
    setMinDeposit(String(settings.minDeposit ?? 20));
    setDepositBkashNumber(settings.depositBkashNumber ?? '');
    setDepositNagadNumber(settings.depositNagadNumber ?? '');
    setReferralPercent(String(settings.referralCommissionPercent ?? 20));
    setBkashEnabled(settings.bkashEnabled);
    setNagadEnabled(settings.nagadEnabled);
    setAnnouncement(settings.announcement);
    setSupportEmail(settings.supportEmail);
  }, [settings]);

  const loadAdminCollections = async () => {
    setLoadingData(true);
    try {
      const [mSnap, sSnap, cSnap, dSnap, wSnap, tSnap, tkSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'taskSubmissions'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'adClaims'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'deposits'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(100))),
      ]);

      setMembers(mSnap.docs.map((d) => d.data() as UserProfile));
      setSubmissions(
        sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskSubmission, 'id'>) })),
      );
      setAdClaims(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdClaim, 'id'>) })));
      setDeposits(
        dSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DepositRequest, 'id'>) })),
      );
      setWithdrawals(
        wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRequest, 'id'>) })),
      );
      setTransactions(
        tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionItem, 'id'>) })),
      );
      setTickets(
        tkSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) })),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_collections');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    void loadAdminCollections();
  }, []);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskCat('telegram');
    setTaskImg('');
    setTaskDesc('');
    setTaskRules('');
    setTaskUrl('');
    setTaskReward('10');
    setTaskActive(true);
  };

  const resetAdForm = () => {
    setEditingAdId(null);
    setAdTitle('');
    setAdType('banner_ad');
    setAdMedia(GENERATED_ASSETS.adBanner);
    setAdUrl('');
    setAdContent('');
    setAdRules('');
    setAdReward('10');
    setAdActive(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    const rewardNum = Number(taskReward);
    if (rewardNum <= 0) return;

    setBusyId('task-save');
    try {
      const payload = {
        title: taskTitle.trim().slice(0, 140),
        category: taskCat,
        imageUrl: taskImg.trim().slice(0, 500),
        description: taskDesc.trim().slice(0, 2000),
        rules: taskRules.trim().slice(0, 2000),
        targetUrl: taskUrl.trim().slice(0, 500),
        reward: Math.round(rewardNum * 100) / 100,
        estimatedMinutes: 1,
        isActive: taskActive,
        isDemo: false,
        updatedAt: serverTimestamp(),
      };

      if (editingTaskId) {
        await updateDoc(doc(db, 'tasks', editingTaskId), payload);
        setBannerMsg(tx('টাস্কটি সফলভাবে আপডেট করা হয়েছে।', 'Task updated successfully.'));
      } else {
        await addDoc(collection(db, 'tasks'), {
          ...payload,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        });
        setBannerMsg(tx('নতুন টাস্ক সফলভাবে যোগ করা হয়েছে।', 'New task added successfully.'));
      }
      resetTaskForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tasks');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBusyId(taskId);
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
      setBannerMsg(tx('টাস্কটি মুছে ফেলা হয়েছে।', 'Task deleted.'));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAd = async (e: FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    const rewardNum = Number(adReward);
    if (rewardNum <= 0) return;

    setBusyId('ad-save');
    try {
      const payload = {
        title: adTitle.trim().slice(0, 140),
        adType,
        mediaUrl: adMedia.trim().slice(0, 500),
        targetUrl: adUrl.trim().slice(0, 500),
        content: adContent.trim().slice(0, 2000),
        rules: adRules.trim().slice(0, 1500),
        verificationQuestion: '',
        verificationAnswer: '',
        requiredSeconds: AD_DURATION_SECONDS,
        reward: Math.round(rewardNum * 100) / 100,
        isActive: adActive,
        isDemo: false,
        updatedAt: serverTimestamp(),
      };

      if (editingAdId) {
        await updateDoc(doc(db, 'ads', editingAdId), payload);
        setBannerMsg(tx('বিজ্ঞাপনটি সফলভাবে আপডেট করা হয়েছে।', 'Ad updated successfully.'));
      } else {
        await addDoc(collection(db, 'ads'), {
          ...payload,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        });
        setBannerMsg(tx('নতুন বিজ্ঞাপন সফলভাবে যোগ করা হয়েছে।', 'New ad added successfully.'));
      }
      resetAdForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'ads');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    setBusyId(adId);
    try {
      await deleteDoc(doc(db, 'ads', adId));
      setBannerMsg(tx('বিজ্ঞাপনটি মুছে ফেলা হয়েছে।', 'Ad deleted.'));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `ads/${adId}`);
    } finally {
      setBusyId(null);
    }
  };

  const applyReferralCommission = async (
    batch: ReturnType<typeof writeBatch>,
    memberUid: string,
    memberName: string,
    rewardAmount: number,
    sourceId: string,
  ) => {
    const rate = settings.referralCommissionPercent ?? 20;
    if (rate <= 0) return;

    const memberSnap = await getDoc(doc(db, 'users', memberUid));
    if (!memberSnap.exists()) return;
    const memberData = memberSnap.data() as UserProfile;
    const referrerUid = memberData.referredByUid;
    if (!referrerUid || referrerUid === memberUid) return;

    const commission = Math.round(rewardAmount * (rate / 100) * 100) / 100;
    if (commission <= 0) return;

    const referrerSnap = await getDoc(doc(db, 'users', referrerUid));
    if (!referrerSnap.exists()) return;
    const referrerData = referrerSnap.data() as UserProfile;

    batch.update(doc(db, 'users', referrerUid), {
      balance: increment(commission),
      totalEarned: increment(commission),
      referralEarned: increment(commission),
      updatedAt: serverTimestamp(),
    });

    const refRecordSnap = await getDoc(doc(db, 'referrals', memberUid));
    if (refRecordSnap.exists()) {
      batch.update(doc(db, 'referrals', memberUid), {
        totalCommissionPaid: increment(commission),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(collection(db, 'transactions')), {
      userId: referrerUid,
      userName: referrerData.displayName,
      type: 'referral_commission',
      title: `রেফার কমিশন (${rate}%): ${memberName}`.slice(0, 160),
      amount: commission,
      direction: 'credit',
      referenceId: sourceId,
      status: 'completed',
      createdAt: serverTimestamp(),
    });
  };

  const handleReviewTask = async (sub: TaskSubmission, decision: 'approved' | 'rejected') => {
    setBusyId(sub.id);
    setBannerMsg(null);
    try {
      const batch = writeBatch(db);
      const subRef = doc(db, 'taskSubmissions', sub.id);
      const note = (noteById[sub.id] || '').trim().slice(0, 500);

      batch.update(subRef, {
        status: decision,
        adminNote: note,
        reviewedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        const userRef = doc(db, 'users', sub.userId);
        batch.update(userRef, {
          balance: increment(sub.reward),
          totalEarned: increment(sub.reward),
          completedTasksCount: increment(1),
          updatedAt: serverTimestamp(),
        });

        const txRef = doc(collection(db, 'transactions'));
        batch.set(txRef, {
          userId: sub.userId,
          userName: sub.userName,
          type: 'task_reward',
          title: `টাস্ক পুরস্কার: ${sub.taskTitle}`.slice(0, 160),
          amount: sub.reward,
          direction: 'credit',
          referenceId: sub.id,
          status: 'completed',
          createdAt: serverTimestamp(),
        });

        await applyReferralCommission(batch, sub.userId, sub.userName, sub.reward, sub.id);
      }

      await batch.commit();
      setBannerMsg(
        decision === 'approved'
          ? tx(
              'টাস্ক অনুমোদিত হয়েছে এবং মেম্বারের ব্যালেন্সে পুরস্কার যোগ করা হয়েছে।',
              'Task approved and reward credited to member balance.',
            )
          : tx('টাস্কটি বাতিল (Rejected) করা হয়েছে।', 'Task submission rejected.'),
      );
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `taskSubmissions/${sub.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAd = async (claim: AdClaim, decision: 'approved' | 'rejected') => {
    setBusyId(claim.id);
    setBannerMsg(null);
    try {
      const batch = writeBatch(db);
      const claimRef = doc(db, 'adClaims', claim.id);
      const note = (noteById[claim.id] || '').trim().slice(0, 500);

      batch.update(claimRef, {
        status: decision,
        adminNote: note,
        reviewedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        const userRef = doc(db, 'users', claim.userId);
        batch.update(userRef, {
          balance: increment(claim.reward),
          totalEarned: increment(claim.reward),
          updatedAt: serverTimestamp(),
        });

        const txRef = doc(collection(db, 'transactions'));
        batch.set(txRef, {
          userId: claim.userId,
          userName: claim.userName,
          type: 'ad_reward',
          title: `বিজ্ঞাপন পুরস্কার: ${claim.adTitle}`.slice(0, 160),
          amount: claim.reward,
          direction: 'credit',
          referenceId: claim.id,
          status: 'completed',
          createdAt: serverTimestamp(),
        });

        await applyReferralCommission(batch, claim.userId, claim.userName, claim.reward, claim.id);
      }

      await batch.commit();
      setBannerMsg(
        decision === 'approved'
          ? tx(
              'বিজ্ঞাপন দাবি অনুমোদিত হয়েছে এবং মেম্বারের ব্যালেন্সে যোগ হয়েছে।',
              'Ad claim approved and reward credited to member balance.',
            )
          : tx('বিজ্ঞাপন দাবিটি বাতিল (Rejected) করা হয়েছে।', 'Ad claim rejected.'),
      );
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `adClaims/${claim.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawalAction = async (
    w: WithdrawalRequest,
    nextStatus: 'Processing' | 'Paid' | 'Rejected',
  ) => {
    setBannerMsg(null);
    const trx = (trxById[w.id] || '').trim().slice(0, 120);
    const note = (noteById[w.id] || '').trim().slice(0, 500);

    if (nextStatus === 'Paid' && !trx) {
      setBannerMsg(
        tx(
          'Paid স্ট্যাটাস দেওয়ার আগে অনুগ্রহ করে সঠিক পেমেন্ট TrxID বা রেফারেন্স লিখুন।',
          'Please enter a payment TrxID or reference before marking as Paid.',
        ),
      );
      return;
    }

    setBusyId(w.id);
    try {
      const batch = writeBatch(db);
      const wRef = doc(db, 'withdrawals', w.id);
      const userRef = doc(db, 'users', w.userId);

      batch.update(wRef, {
        status: nextStatus,
        paymentReference: trx || w.paymentReference,
        adminNote: note || w.adminNote,
        processedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'Paid') {
        batch.update(userRef, {
          balance: increment(-w.amount),
          totalWithdrawn: increment(w.amount),
          hasActiveWithdrawal: false,
          updatedAt: serverTimestamp(),
        });

        const txRef = doc(collection(db, 'transactions'));
        batch.set(txRef, {
          userId: w.userId,
          userName: w.userName,
          type: 'withdrawal_paid',
          title: `${w.method === 'bkash' ? 'বিকাশ' : 'নগদ'} উত্তোলন (${trx})`.slice(0, 160),
          amount: w.amount,
          direction: 'debit',
          referenceId: w.id,
          status: 'completed',
          createdAt: serverTimestamp(),
        });
      } else if (nextStatus === 'Rejected') {
        batch.update(userRef, {
          hasActiveWithdrawal: false,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setBannerMsg(
        tx(
          `উত্তোলন স্ট্যাটাস "${nextStatus}" হিসেবে আপডেট হয়েছে।`,
          `Withdrawal status updated to "${nextStatus}".`,
        ),
      );
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `withdrawals/${w.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDepositAction = async (d: DepositRequest, decision: 'Approved' | 'Rejected') => {
    setBannerMsg(null);
    const note = (noteById[d.id] || '').trim().slice(0, 500);
    setBusyId(d.id);
    try {
      const batch = writeBatch(db);
      const depRef = doc(db, 'deposits', d.id);
      batch.update(depRef, {
        status: decision,
        adminNote: note,
        processedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'Approved') {
        const userRef = doc(db, 'users', d.userId);
        batch.update(userRef, {
          status: 'active',
          balance: increment(d.amount),
          updatedAt: serverTimestamp(),
        });

        const txRef = doc(collection(db, 'transactions'));
        batch.set(txRef, {
          userId: d.userId,
          userName: d.userName,
          type: 'deposit_approved',
          title: `${d.method === 'bkash' ? 'বিকাশ' : 'নগদ'} ডিপোজিট অনুমোদিত (${d.transactionId})`.slice(0, 160),
          amount: d.amount,
          direction: 'credit',
          referenceId: d.id,
          status: 'completed',
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setBannerMsg(
        decision === 'Approved'
          ? tx(
              `${d.userName}-এর ডিপোজিট অনুমোদিত হয়েছে এবং তার আইডি অ্যাক্টিভ করা হয়েছে।`,
              `${d.userName}'s deposit has been approved and their account is now Active.`,
            )
          : tx('ডিপোজিট আবেদনটি বাতিল (Rejected) করা হয়েছে।', 'Deposit request rejected.'),
      );
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `deposits/${d.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMemberStatus = async (m: UserProfile) => {
    const next = m.status === 'active' ? 'inactive' : 'active';
    setBusyId(m.uid);
    setBannerMsg(null);
    try {
      await updateDoc(doc(db, 'users', m.uid), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      setBannerMsg(
        next === 'active'
          ? tx(`${m.displayName}-এর আইডি অ্যাক্টিভ করা হয়েছে।`, `${m.displayName} is now Active.`)
          : tx(`${m.displayName}-এর আইডি আনঅ্যাক্টিভ করা হয়েছে।`, `${m.displayName} is now Inactive.`),
      );
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${m.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleReplyTicket = async (t: SupportTicket) => {
    const reply = (replyById[t.id] || '').trim().slice(0, 2000);
    if (!reply) return;
    setBusyId(t.id);
    try {
      await updateDoc(doc(db, 'supportTickets', t.id), {
        status: 'replied',
        adminReply: reply,
        updatedAt: serverTimestamp(),
      });
      setBannerMsg(tx('সাপোর্ট টিকিটের উত্তর পাঠানো হয়েছে।', 'Support ticket reply sent.'));
      await loadAdminCollections();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${t.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const minVal = Math.max(10, Math.min(50000, Number(minWithdraw) || 50));
    const minDepVal = Math.max(1, Math.min(50000, Number(minDeposit) || 20));
    const refPct = Math.max(0, Math.min(50, Number(referralPercent) || 20));
    setBusyId('save-settings');
    try {
      await setDoc(doc(db, 'settings', 'platform'), {
        minWithdraw: minVal,
        minDeposit: minDepVal,
        depositBkashNumber: normalizeDigits(depositBkashNumber).trim().slice(0, 20),
        depositNagadNumber: normalizeDigits(depositNagadNumber).trim().slice(0, 20),
        referralCommissionPercent: refPct,
        bkashEnabled,
        nagadEnabled,
        announcement: announcement.trim().slice(0, 500),
        supportEmail: supportEmail.trim().slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      setBannerMsg(tx('ওয়েবসাইটের সেটিংস সংরক্ষণ করা হয়েছে।', 'Platform settings saved.'));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/platform');
    } finally {
      setBusyId(null);
    }
  };

  const pendingDeposits = deposits.filter((d) => d.status === 'Pending');
  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'Pending' || w.status === 'Processing');
  const totalMemberBalance = members.reduce((sum, m) => sum + (m.balance || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-semibold text-[#064E3B]">
            {tx('SMART EARNING পরিচালনা কেন্দ্র', 'SMART EARNING Control Center')}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Admin Panel</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadAdminCollections()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            {tx('রিফ্রেশ করুন', 'Refresh')}
          </button>
        </div>
      </div>

      {bannerMsg ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-[#064E3B] font-medium">
          {bannerMsg}
        </div>
      ) : null}

      {/* Admin Sub-Nav */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['overview', tx('সারসংক্ষেপ', 'Overview')],
            ['tasks', `${tx('টাস্ক', 'Tasks')} (${tasks.length})`],
            ['ads', `${tx('বিজ্ঞাপন', 'Ads')} (${ads.length})`],
            ['history', `${tx('কাজ ও অ্যাড হিস্ট্রি', 'Task & Ad Logs')} (${submissions.length + adClaims.length})`],
            ['deposits', `${tx('ডিপোজিট', 'Deposits')} (${pendingDeposits.length})`],
            ['withdrawals', `${tx('উত্তোলন', 'Withdrawals')} (${pendingWithdrawals.length})`],
            ['members', `${tx('মেম্বার', 'Members')} (${members.length})`],
            ['transactions', `${tx('লেনদেন', 'Transactions')} (${transactions.length})`],
            ['support', `${tx('সাপোর্ট', 'Support')} (${tickets.filter((t) => t.status === 'open').length})`],
            ['settings', tx('সেটিংস', 'Settings')],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === id
                ? 'bg-[#064E3B] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:text-[#064E3B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
            <div className="text-xs text-slate-500">{tx('মোট মেম্বার', 'Total Members')}</div>
            <div className="font-mono-num text-2xl font-bold text-slate-900">{members.length}</div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
            <div className="text-xs text-slate-500">
              {tx('মেম্বারদের মোট ব্যালেন্স', 'Total Member Balance')}
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#064E3B]">
              {formatBDT(totalMemberBalance)}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
            <div className="text-xs text-slate-500">
              {tx('সম্পন্ন কাজ ও বিজ্ঞাপন', 'Completed Tasks & Ads')}
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#064E3B]">
              {submissions.length + adClaims.length}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
            <div className="text-xs text-slate-500">
              {tx('অপেক্ষমাণ ডিপোজিট', 'Pending Deposits')}
            </div>
            <div className="font-mono-num text-2xl font-bold text-amber-600">
              {pendingDeposits.length}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-1">
            <div className="text-xs text-slate-500">
              {tx('অপেক্ষমাণ উত্তোলন', 'Pending Withdrawals')}
            </div>
            <div className="font-mono-num text-2xl font-bold text-slate-900">
              {pendingWithdrawals.length}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tasks Management */}
      {tab === 'tasks' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveTask}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                {editingTaskId
                  ? tx('টাস্ক সম্পাদনা করুন', 'Edit Task')
                  : tx('নতুন টাস্ক যোগ করুন', 'Add New Task')}
              </h2>
              <p className="text-xs text-[#064E3B] font-medium">
                {tx(
                  'টাস্কে চাপ দিলেই সরাসরি লিংক ওপেন হবে এবং ব্যালেন্সে টাকা যোগ হবে',
                  'Tapping the task opens the link directly and credits the reward',
                )}
              </p>
            </div>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              placeholder={tx('টেলিগ্রাম টাস্কের নাম (যেমন: TG Channel)', 'Telegram task title (e.g. TG Channel)')}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={taskCat}
                onChange={(e) => setTaskCat(e.target.value as TaskCategory)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-[#064E3B]"
              >
                {TASK_CATEGORY_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {getTaskCategoryLabel(k, lang)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={0.5}
                step="0.5"
                placeholder={tx('টাকার পরিমাণ (৳)', 'Reward amount (৳)')}
                value={taskReward}
                onChange={(e) => setTaskReward(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <input
              type="text"
              placeholder={tx('কাস্টম ছবির লিংক (ঐচ্ছিক)', 'Custom image URL (optional)')}
              value={taskImg}
              onChange={(e) => setTaskImg(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
            />
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={2000}
              placeholder={tx('বিস্তারিত বিবরণ', 'Task description')}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <textarea
              rows={2}
              maxLength={2000}
              placeholder={tx('কাজের নিয়মাবলি (ঐচ্ছিক)', 'Task rules (optional)')}
              value={taskRules}
              onChange={(e) => setTaskRules(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <input
              type="url"
              placeholder={tx('টেলিগ্রাম চ্যানেল লিংক (যেমন: https://t.me/...)', 'Telegram link (e.g. https://t.me/...)')}
              value={taskUrl}
              onChange={(e) => setTaskUrl(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
            />
            <div className="flex items-center justify-between gap-4 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={taskActive} onChange={(e) => setTaskActive(e.target.checked)} />
                <span>{tx('সক্রিয় (Active)', 'Active')}</span>
              </label>
              <span className="font-mono-num font-semibold text-[#064E3B]">
                {tx(`সময়: ${TASK_DURATION_SECONDS} সেকেন্ড`, `Timer: ${TASK_DURATION_SECONDS}s`)}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busyId === 'task-save'}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {editingTaskId ? tx('আপডেট করুন', 'Update Task') : tx('টাস্ক যোগ করুন', 'Add Task')}
                </span>
              </button>
              {editingTaskId ? (
                <button
                  type="button"
                  onClick={resetTaskForm}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs text-slate-700 cursor-pointer"
                >
                  {tx('বাতিল', 'Cancel')}
                </button>
              ) : null}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-200">
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('কোনো টাস্ক নেই।', 'No tasks yet.')}
              </div>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-bold text-slate-900 truncate">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {getTaskCategoryLabel(t.category, lang)} ·{' '}
                      <span className="font-mono-num text-[#064E3B] font-semibold">{formatBDT(t.reward)}</span> ·{' '}
                      {TASK_DURATION_SECONDS}s · {t.isActive ? 'Active' : 'Hidden'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTaskId(t.id);
                        setTaskTitle(t.title);
                        setTaskCat('telegram');
                        setTaskImg(t.imageUrl);
                        setTaskDesc(t.description);
                        setTaskRules(t.rules);
                        setTaskUrl(t.targetUrl);
                        setTaskReward(String(t.reward));
                        setTaskActive(t.isActive);
                      }}
                      aria-label={tx('সম্পাদনা', 'Edit')}
                      className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => void handleDeleteTask(t.id)}
                      aria-label={tx('মুছুন', 'Delete')}
                      className="w-9 h-9 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* Ads Management */}
      {tab === 'ads' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveAd}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                {editingAdId
                  ? tx('বিজ্ঞাপন সম্পাদনা করুন', 'Edit Ad')
                  : tx('নতুন বিজ্ঞাপন যোগ করুন', 'Add New Ad')}
              </h2>
              <p className="text-xs text-[#064E3B] font-medium">
                {tx(
                  `সময়সীমা: ${AD_DURATION_SECONDS} সেকেন্ড · দেখার পর টাকা স্বয়ংক্রিয়ভাবে ব্যালেন্সে যোগ হবে`,
                  `Timer: ${AD_DURATION_SECONDS}s · Reward credits automatically after viewing`,
                )}
              </p>
            </div>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              placeholder={tx('বিজ্ঞাপনের শিরোনাম', 'Ad title')}
              value={adTitle}
              onChange={(e) => setAdTitle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={adType}
                onChange={(e) => setAdType(e.target.value as AdType)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
              >
                {AD_TYPE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {getAdTypeLabel(k, lang)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={0.5}
                step="0.5"
                placeholder={tx('টাকার পরিমাণ (৳)', 'Reward amount (৳)')}
                value={adReward}
                onChange={(e) => setAdReward(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <input
              type="text"
              placeholder={tx('মিডিয়া / ছবি / ভিডিও লিংক', 'Media / Image / Video URL')}
              value={adMedia}
              onChange={(e) => setAdMedia(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
            />
            <input
              type="url"
              placeholder={tx('বিজ্ঞাপনের ওয়েবসাইট লিংক (ঐচ্ছিক)', 'Ad website link (optional)')}
              value={adUrl}
              onChange={(e) => setAdUrl(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
            />
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={2000}
              placeholder={tx('বিজ্ঞাপনের মূল কনটেন্ট বা বার্তা', 'Ad content or message')}
              value={adContent}
              onChange={(e) => setAdContent(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <textarea
              rows={2}
              maxLength={1500}
              placeholder={tx('দেখার নিয়ম (ঐচ্ছিক)', 'Viewing rules (optional)')}
              value={adRules}
              onChange={(e) => setAdRules(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
            <div className="flex items-center justify-between gap-4 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={adActive} onChange={(e) => setAdActive(e.target.checked)} />
                <span>{tx('সক্রিয় (Active)', 'Active')}</span>
              </label>
              <span className="font-mono-num font-semibold text-[#064E3B]">
                {tx(`সময়: ${AD_DURATION_SECONDS} সেকেন্ড`, `Timer: ${AD_DURATION_SECONDS}s`)}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busyId === 'ad-save'}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{editingAdId ? tx('আপডেট করুন', 'Update Ad') : tx('বিজ্ঞাপন যোগ করুন', 'Add Ad')}</span>
              </button>
              {editingAdId ? (
                <button
                  type="button"
                  onClick={resetAdForm}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs text-slate-700 cursor-pointer"
                >
                  {tx('বাতিল', 'Cancel')}
                </button>
              ) : null}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-200">
            {ads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('কোনো বিজ্ঞাপন নেই।', 'No ads yet.')}
              </div>
            ) : (
              ads.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-bold text-slate-900 truncate">{a.title}</div>
                    <div className="text-xs text-slate-500">
                      {getAdTypeLabel(a.adType, lang)} ·{' '}
                      <span className="font-mono-num text-[#064E3B] font-semibold">{formatBDT(a.reward)}</span> ·{' '}
                      {AD_DURATION_SECONDS}s · {a.isActive ? 'Active' : 'Hidden'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdId(a.id);
                        setAdTitle(a.title);
                        setAdType(a.adType);
                        setAdMedia(a.mediaUrl);
                        setAdUrl(a.targetUrl);
                        setAdContent(a.content);
                        setAdRules(a.rules);
                        setAdReward(String(a.reward));
                        setAdActive(a.isActive);
                      }}
                      aria-label={tx('সম্পাদনা', 'Edit')}
                      className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => void handleDeleteAd(a.id)}
                      aria-label={tx('মুছুন', 'Delete')}
                      className="w-9 h-9 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* Task & Ad Activity Logs */}
      {tab === 'history' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 text-sm font-bold text-slate-900">
              {tx(
                `মেম্বারদের সম্পন্ন করা টাস্ক (${submissions.length} টি)`,
                `Completed Member Tasks (${submissions.length})`,
              )}
            </div>
            {loadingData ? (
              <div className="p-6 text-xs text-slate-500">{tx('লোড হচ্ছে...', 'Loading...')}</div>
            ) : submissions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('এখনো কোনো টাস্ক সম্পন্ন হয়নি।', 'No tasks completed yet.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {submissions.map((s) => (
                  <div key={s.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{s.taskTitle}</div>
                        <div className="text-xs text-slate-500">
                          {tx('মেম্বার', 'Member')}: {s.userName} ({s.userEmail}) ·{' '}
                          {formatDateTimeBn(s.createdAt, lang)}
                        </div>
                        {s.proofText ? (
                          <div className="text-xs text-[#064E3B] font-medium mt-0.5">
                            {tx('তথ্য', 'Verification')}: {s.proofText}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num text-sm font-bold text-[#064E3B]">
                          {formatBDT(s.reward)}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            s.status === 'approved'
                              ? 'text-emerald-700'
                              : s.status === 'rejected'
                                ? 'text-red-600'
                                : 'text-amber-600'
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                    </div>
                    {s.status === 'pending' ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder={tx('অ্যাডমিন নোট (ঐচ্ছিক)', 'Admin note (optional)')}
                          value={noteById[s.id] || ''}
                          onChange={(e) => setNoteById((p) => ({ ...p, [s.id]: e.target.value }))}
                          className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => void handleReviewTask(s, 'approved')}
                          className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => void handleReviewTask(s, 'rejected')}
                          className="min-h-[40px] px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 text-sm font-bold text-slate-900">
              {tx(
                `মেম্বারদের দেখা বিজ্ঞাপন (${adClaims.length} টি)`,
                `Completed Member Ad Views (${adClaims.length})`,
              )}
            </div>
            {adClaims.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx('এখনো কোনো বিজ্ঞাপন দেখা হয়নি।', 'No ad views yet.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {adClaims.map((c) => (
                  <div key={c.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{c.adTitle}</div>
                        <div className="text-xs text-slate-500">
                          {tx('মেম্বার', 'Member')}: {c.userName} ({c.userEmail}) ·{' '}
                          {tx('দেখার সময়', 'Watched')}: {c.watchedSeconds}s ·{' '}
                          {formatDateTimeBn(c.createdAt, lang)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num text-sm font-bold text-[#064E3B]">
                          {formatBDT(c.reward)}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            c.status === 'approved'
                              ? 'text-emerald-700'
                              : c.status === 'rejected'
                                ? 'text-red-600'
                                : 'text-amber-600'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                    </div>
                    {c.status === 'pending' ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder={tx('নোট (ঐচ্ছিক)', 'Note (optional)')}
                          value={noteById[c.id] || ''}
                          onChange={(e) => setNoteById((p) => ({ ...p, [c.id]: e.target.value }))}
                          className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void handleReviewAd(c, 'approved')}
                          className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => void handleReviewAd(c, 'rejected')}
                          className="min-h-[40px] px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Deposits Management */}
      {tab === 'deposits' ? (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 text-sm font-bold text-slate-900">
            {tx('ডিপোজিট ও আইডি অ্যাক্টিভেশন আবেদনসমূহ', 'Deposit & ID Activation Requests')}
          </div>
          {deposits.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx('কোনো ডিপোজিট আবেদন নেই।', 'No deposit requests yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {deposits.map((d) => (
                <div key={d.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-slate-900">
                        {d.userName}{' '}
                        <span className="font-mono-num text-xs text-[#064E3B]">({d.memberCode})</span>
                      </div>
                      <div className="text-xs text-slate-700">
                        {d.method === 'bkash' ? tx('বিকাশ', 'bKash') : tx('নগদ', 'Nagad')} ·{' '}
                        {tx('প্রেরক নম্বর', 'Sender')}:{' '}
                        <span className="font-mono-num font-semibold">{d.senderNumber}</span> · TrxID:{' '}
                        <span className="font-mono-num font-bold text-[#064E3B]">{d.transactionId}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatMemberAccount(d.userEmail)} · {formatDateTimeBn(d.createdAt, lang)}
                      </div>
                      {d.adminNote ? (
                        <div className="text-xs text-slate-600">
                          {tx('নোট', 'Note')}: {d.adminNote}
                        </div>
                      ) : null}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-lg font-bold text-[#064E3B]">
                        {formatBDT(d.amount)}
                      </div>
                      <div
                        className={`text-xs font-bold ${
                          d.status === 'Approved'
                            ? 'text-emerald-700'
                            : d.status === 'Rejected'
                              ? 'text-red-600'
                              : 'text-amber-600'
                        }`}
                      >
                        {d.status === 'Approved'
                          ? tx('অনুমোদিত (অ্যাক্টিভ)', 'Approved')
                          : d.status === 'Rejected'
                            ? tx('বাতিল', 'Rejected')
                            : tx('অপেক্ষমাণ', 'Pending')}
                      </div>
                    </div>
                  </div>

                  {d.status === 'Pending' ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        placeholder={tx('নোট (ঐচ্ছিক)', 'Admin note (optional)')}
                        value={noteById[d.id] || ''}
                        onChange={(e) => setNoteById((p) => ({ ...p, [d.id]: e.target.value }))}
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void handleDepositAction(d, 'Approved')}
                        className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold cursor-pointer"
                      >
                        {tx('অ্যাপ্রুভ ও অ্যাক্টিভ করুন', 'Approve & Activate')}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void handleDepositAction(d, 'Rejected')}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        {tx('বাতিল', 'Reject')}
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Withdrawals Management */}
      {tab === 'withdrawals' ? (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 text-sm font-bold text-slate-900">
            {tx('উত্তোলনের আবেদনসমূহ', 'Withdrawal Requests')}
          </div>
          {withdrawals.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx('কোনো উত্তোলনের আবেদন নেই।', 'No withdrawal requests yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {withdrawals.map((w) => (
                <div key={w.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {w.userName} · {w.method === 'bkash' ? tx('বিকাশ', 'bKash') : tx('নগদ', 'Nagad')} ({w.accountNumber})
                      </div>
                      <div className="text-xs text-slate-500">
                        {w.userEmail} · {formatDateTimeBn(w.createdAt, lang)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num text-lg font-bold text-[#064E3B]">
                        {formatBDT(w.amount)}
                      </div>
                      <div className="text-xs font-bold text-amber-600">{w.status}</div>
                    </div>
                  </div>

                  {w.paymentReference ? (
                    <div className="text-xs text-[#064E3B] font-mono-num">
                      {tx('সংরক্ষিত রেফারেন্স', 'Saved Reference')}: {w.paymentReference}
                    </div>
                  ) : null}

                  {(w.status === 'Pending' || w.status === 'Processing') ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-1">
                      <input
                        type="text"
                        placeholder={tx('পেমেন্ট TrxID বা রেফারেন্স নম্বর', 'Payment TrxID or reference')}
                        value={trxById[w.id] || ''}
                        onChange={(e) => setTrxById((p) => ({ ...p, [w.id]: e.target.value }))}
                        className="md:col-span-4 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 font-mono-num"
                      />
                      <input
                        type="text"
                        placeholder={tx('নোট (ঐচ্ছিক)', 'Note (optional)')}
                        value={noteById[w.id] || ''}
                        onChange={(e) => setNoteById((p) => ({ ...p, [w.id]: e.target.value }))}
                        className="md:col-span-3 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                      />
                      <div className="md:col-span-5 flex flex-wrap gap-2">
                        {w.status === 'Pending' ? (
                          <button
                            type="button"
                            disabled={busyId === w.id}
                            onClick={() => void handleWithdrawalAction(w, 'Processing')}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Processing
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={busyId === w.id}
                          onClick={() => void handleWithdrawalAction(w, 'Paid')}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold cursor-pointer"
                        >
                          {tx('Paid করুন', 'Mark Paid')}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === w.id}
                          onClick={() => void handleWithdrawalAction(w, 'Rejected')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Members Table */}
      {tab === 'members' ? (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                <th className="py-3.5 px-4">{tx('মেম্বার', 'Member')}</th>
                <th className="py-3.5 px-4">{tx('আইডি', 'ID')}</th>
                <th className="py-3.5 px-4">{tx('যোগদান', 'Joined')}</th>
                <th className="py-3.5 px-4 text-right">{tx('ব্যালেন্স', 'Balance')}</th>
                <th className="py-3.5 px-4 text-right">{tx('মোট আয়', 'Total Earned')}</th>
                <th className="py-3.5 px-4 text-right">{tx('মোট উত্তোলন', 'Total Withdrawn')}</th>
                <th className="py-3.5 px-4 text-right">{tx('অবস্থা', 'Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {members.map((m) => (
                <tr key={m.uid} className="hover:bg-slate-50">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-900">{m.displayName}</div>
                    <div className="text-slate-500">{formatMemberAccount(m.email, m.phone)}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-[#064E3B] font-semibold">{m.memberCode}</td>
                  <td className="py-3.5 px-4 text-slate-600">{formatDateBn(m.createdAt, lang)}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-bold text-slate-900">
                    {formatBDT(m.balance)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-[#064E3B]">
                    {formatBDT(m.totalEarned)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-slate-600">
                    {formatBDT(m.totalWithdrawn)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      disabled={busyId === m.uid}
                      onClick={() => void handleToggleMemberStatus(m)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        m.status === 'active'
                          ? 'bg-emerald-50 text-[#064E3B] border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                      }`}
                    >
                      {m.status === 'active'
                        ? tx('অ্যাক্টিভ', 'Active')
                        : tx('আনঅ্যাক্টিভ', 'Inactive')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Transactions Ledger */}
      {tab === 'transactions' ? (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-200">
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx('কোনো লেনদেন নেই।', 'No transactions yet.')}
            </div>
          ) : (
            transactions.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{item.title}</div>
                  <div className="text-slate-500">
                    {item.userName} · {formatDateTimeBn(item.createdAt, lang)}
                  </div>
                </div>
                <div
                  className={`font-mono-num text-sm font-bold ${
                    item.direction === 'credit' ? 'text-[#064E3B]' : 'text-amber-700'
                  }`}
                >
                  {item.direction === 'credit' ? '+' : '-'} {formatBDT(item.amount)}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Support Tickets */}
      {tab === 'support' ? (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-200">
          {tickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx('কোনো সাপোর্ট টিকিট নেই।', 'No support tickets yet.')}
            </div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900">{t.subject}</div>
                  <span className="text-[#064E3B] font-semibold">{t.status}</span>
                </div>
                <div className="text-slate-500">
                  {t.userName} ({t.userEmail}) · {formatDateTimeBn(t.createdAt, lang)}
                </div>
                <p className="text-slate-700">{t.message}</p>
                {t.adminReply ? (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-[#064E3B]">
                    {tx('উত্তর', 'Reply')}: {t.adminReply}
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={tx('উত্তর লিখুন...', 'Write a reply...')}
                    value={replyById[t.id] || ''}
                    onChange={(e) => setReplyById((p) => ({ ...p, [t.id]: e.target.value }))}
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => void handleReplyTicket(t)}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold cursor-pointer"
                  >
                    {tx('উত্তর পাঠান', 'Send Reply')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Platform Settings */}
      {tab === 'settings' ? (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            {tx('প্ল্যাটফর্ম সেটিংস', 'Platform Settings')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="adm-minw" className="block text-xs text-slate-700 font-medium">
                {tx('সর্বনিম্ন উত্তোলনের পরিমাণ (টাকা)', 'Minimum Withdrawal Amount (BDT)')}
              </label>
              <input
                id="adm-minw"
                type="number"
                min={10}
                max={50000}
                value={minWithdraw}
                onChange={(e) => setMinWithdraw(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-mindep" className="block text-xs text-slate-700 font-medium">
                {tx('সর্বনিম্ন ডিপোজিট (টাকা)', 'Minimum Deposit Amount (BDT)')}
              </label>
              <input
                id="adm-mindep"
                type="number"
                min={1}
                max={50000}
                value={minDeposit}
                onChange={(e) => setMinDeposit(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-bkash-dep" className="block text-xs text-slate-700 font-medium">
                {tx('বিকাশ ডিপোজিট নম্বর (Send Money)', 'bKash Deposit Number (Send Money)')}
              </label>
              <input
                id="adm-bkash-dep"
                type="tel"
                maxLength={20}
                value={depositBkashNumber}
                onChange={(e) => setDepositBkashNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adm-nagad-dep" className="block text-xs text-slate-700 font-medium">
                {tx('নগদ ডিপোজিট নম্বর (Send Money)', 'Nagad Deposit Number (Send Money)')}
              </label>
              <input
                id="adm-nagad-dep"
                type="tel"
                maxLength={20}
                value={depositNagadNumber}
                onChange={(e) => setDepositNagadNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="adm-refpct" className="block text-xs text-slate-700 font-medium">
                {tx('রেফার কমিশন হার (%)', 'Referral Commission Rate (%)')}
              </label>
              <input
                id="adm-refpct"
                type="number"
                min={0}
                max={50}
                value={referralPercent}
                onChange={(e) => setReferralPercent(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 font-mono-num"
              />
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bkashEnabled}
                onChange={(e) => setBkashEnabled(e.target.checked)}
              />
              <span>{tx('বিকাশ উত্তোলন চালু', 'Enable bKash Withdrawals')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={nagadEnabled}
                onChange={(e) => setNagadEnabled(e.target.checked)}
              />
              <span>{tx('নগদ উত্তোলন চালু', 'Enable Nagad Withdrawals')}</span>
            </label>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adm-ann" className="block text-xs text-slate-700 font-medium">
              {tx('হোম পেজ নোটিশ / ঘোষণা', 'Home Page Announcement')}
            </label>
            <textarea
              id="adm-ann"
              rows={2}
              maxLength={500}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder={tx('মেম্বারদের জন্য জরুরি নোটিশ...', 'Important notice for members...')}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adm-email" className="block text-xs text-slate-700 font-medium">
              {tx('সাপোর্ট ইমেইল', 'Support Email')}
            </label>
            <input
              id="adm-email"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={busyId === 'save-settings'}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold cursor-pointer"
          >
            {busyId === 'save-settings'
              ? tx('সংরক্ষণ হচ্ছে...', 'Saving...')
              : tx('সেটিংস সংরক্ষণ করুন', 'Save Settings')}
          </button>
        </form>
      ) : null}
    </div>
  );
}
