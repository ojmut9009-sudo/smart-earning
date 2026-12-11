import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { AdItem, PlatformSettings, TaskItem, UserProfile } from '../types';

export const TASK_DURATION_SECONDS = 10;
export const AD_DURATION_SECONDS = 15;

interface ReferralContext {
  referrerUid: string;
  referrerName: string;
  commission: number;
  rate: number;
  hasReferralDoc: boolean;
}

async function resolveReferralContext(
  profile: UserProfile,
  reward: number,
  settings: PlatformSettings,
): Promise<ReferralContext | null> {
  const rate = settings.referralCommissionPercent ?? 20;
  const referrerUid = profile.referredByUid;
  if (!referrerUid || referrerUid === profile.uid || rate <= 0) return null;

  const commission = Math.round(reward * (rate / 100) * 100) / 100;
  if (commission <= 0) return null;

  try {
    const refDocSnap = await getDoc(doc(db, 'referrals', profile.uid));
    if (!refDocSnap.exists()) return null;

    let referrerName = 'Member';
    if (profile.referredByCode) {
      try {
        const codeSnap = await getDoc(doc(db, 'referralCodes', profile.referredByCode));
        if (codeSnap.exists()) {
          const codeData = codeSnap.data() as { ownerName?: string };
          if (codeData.ownerName) {
            referrerName = codeData.ownerName.slice(0, 80);
          }
        }
      } catch {
        // Fallback to default referrerName
      }
    }

    return {
      referrerUid,
      referrerName,
      commission,
      rate,
      hasReferralDoc: true,
    };
  } catch {
    return null;
  }
}

export async function claimTaskReward({
  profile,
  task,
  settings,
  proofText,
}: {
  profile: UserProfile;
  task: TaskItem;
  settings: PlatformSettings;
  proofText?: string;
}): Promise<void> {
  const claimId = `${profile.uid}_${task.id}`;
  const txId = `tx_task_${claimId}`;
  const refCtx = await resolveReferralContext(profile, task.reward, settings);
  const safeProof = (proofText || 'Telegram Joined (10s)').trim().slice(0, 1500) || 'Telegram Joined (10s)';
  const userEmail = auth.currentUser?.email || profile.email;

  const batch = writeBatch(db);

  batch.set(doc(db, 'taskSubmissions', claimId), {
    userId: profile.uid,
    userEmail,
    userName: (profile.displayName || 'Member').slice(0, 80),
    taskId: task.id,
    taskTitle: task.title.slice(0, 140),
    reward: task.reward,
    proofText: safeProof,
    proofUrl: '',
    status: 'approved',
    adminNote: '',
    reviewedBy: 'auto',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', profile.uid), {
    balance: increment(task.reward),
    totalEarned: increment(task.reward),
    completedTasksCount: increment(1),
    lastClaimId: claimId,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', txId), {
    userId: profile.uid,
    userName: (profile.displayName || 'Member').slice(0, 80),
    type: 'task_reward',
    title: `টাস্ক পুরস্কার: ${task.title}`.slice(0, 160),
    amount: task.reward,
    direction: 'credit',
    referenceId: claimId,
    status: 'completed',
    createdAt: serverTimestamp(),
  });

  if (refCtx) {
    const refTxId = `tx_ref_${claimId}`;
    batch.set(doc(db, 'transactions', refTxId), {
      userId: refCtx.referrerUid,
      userName: refCtx.referrerName,
      type: 'referral_commission',
      title: `রেফার কমিশন (${refCtx.rate}%): ${profile.displayName}`.slice(0, 160),
      amount: refCtx.commission,
      direction: 'credit',
      referenceId: claimId,
      status: 'completed',
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', refCtx.referrerUid), {
      balance: increment(refCtx.commission),
      totalEarned: increment(refCtx.commission),
      referralEarned: increment(refCtx.commission),
      lastCommissionRef: refTxId,
      updatedAt: serverTimestamp(),
    });

    if (refCtx.hasReferralDoc) {
      batch.update(doc(db, 'referrals', profile.uid), {
        totalCommissionPaid: increment(refCtx.commission),
        lastCommissionRef: refTxId,
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();
}

export async function claimAdReward({
  profile,
  ad,
  watchedSeconds,
  settings,
}: {
  profile: UserProfile;
  ad: AdItem;
  watchedSeconds: number;
  settings: PlatformSettings;
}): Promise<void> {
  const claimId = `${profile.uid}_${ad.id}`;
  const txId = `tx_ad_${claimId}`;
  const safeSeconds = Math.max(AD_DURATION_SECONDS, Math.floor(watchedSeconds));
  const refCtx = await resolveReferralContext(profile, ad.reward, settings);
  const userEmail = auth.currentUser?.email || profile.email;

  const batch = writeBatch(db);

  batch.set(doc(db, 'adClaims', claimId), {
    userId: profile.uid,
    userEmail,
    userName: (profile.displayName || 'Member').slice(0, 80),
    adId: ad.id,
    adTitle: ad.title.slice(0, 140),
    adType: ad.adType,
    reward: ad.reward,
    watchedSeconds: safeSeconds,
    answerText: '15s-auto',
    status: 'approved',
    adminNote: '',
    reviewedBy: 'auto',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', profile.uid), {
    balance: increment(ad.reward),
    totalEarned: increment(ad.reward),
    lastClaimId: claimId,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', txId), {
    userId: profile.uid,
    userName: (profile.displayName || 'Member').slice(0, 80),
    type: 'ad_reward',
    title: `বিজ্ঞাপন পুরস্কার: ${ad.title}`.slice(0, 160),
    amount: ad.reward,
    direction: 'credit',
    referenceId: claimId,
    status: 'completed',
    createdAt: serverTimestamp(),
  });

  if (refCtx) {
    const refTxId = `tx_ref_${claimId}`;
    batch.set(doc(db, 'transactions', refTxId), {
      userId: refCtx.referrerUid,
      userName: refCtx.referrerName,
      type: 'referral_commission',
      title: `রেফার কমিশন (${refCtx.rate}%): ${profile.displayName}`.slice(0, 160),
      amount: refCtx.commission,
      direction: 'credit',
      referenceId: claimId,
      status: 'completed',
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', refCtx.referrerUid), {
      balance: increment(refCtx.commission),
      totalEarned: increment(refCtx.commission),
      referralEarned: increment(refCtx.commission),
      lastCommissionRef: refTxId,
      updatedAt: serverTimestamp(),
    });

    if (refCtx.hasReferralDoc) {
      batch.update(doc(db, 'referrals', profile.uid), {
        totalCommissionPaid: increment(refCtx.commission),
        lastCommissionRef: refTxId,
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();
}
