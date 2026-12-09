import type { Timestamp } from 'firebase/firestore';

export type NavTab = 'home' | 'tasks' | 'ads' | 'withdraw' | 'invite' | 'profile' | 'admin';

export type TaskCategory =
  | 'telegram'
  | 'website_visit'
  | 'survey'
  | 'data_entry'
  | 'app_testing'
  | 'article_reading'
  | 'sponsored_content'
  | 'other';

export type AdType =
  | 'image_ad'
  | 'banner_ad'
  | 'video_ad'
  | 'text_ad'
  | 'sponsored_ad';

export type WithdrawalMethod = 'bkash' | 'nagad';
export type WithdrawalStatus = 'Pending' | 'Processing' | 'Paid' | 'Rejected';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  memberCode: string;
  displayName: string;
  email: string;
  phone: string;
  preferredMethod: '' | WithdrawalMethod;
  preferredNumber: string;
  referredByUid: string;
  referredByCode: string;
  referralEarned: number;
  balance: number;
  totalEarned: number;
  totalWithdrawn: number;
  completedTasksCount: number;
  hasActiveWithdrawal: boolean;
  status: 'active' | 'inactive' | 'suspended';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode: string;
  referredUid: string;
  referredName: string;
  commissionRate: number;
  totalCommissionPaid: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  imageUrl: string;
  description: string;
  rules: string;
  targetUrl: string;
  reward: number;
  estimatedMinutes: number;
  isActive: boolean;
  isDemo: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdItem {
  id: string;
  title: string;
  adType: AdType;
  mediaUrl: string;
  targetUrl: string;
  content: string;
  rules: string;
  verificationQuestion: string;
  verificationAnswer: string;
  requiredSeconds: number;
  reward: number;
  isActive: boolean;
  isDemo: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TaskSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  taskId: string;
  taskTitle: string;
  reward: number;
  proofText: string;
  proofUrl: string;
  status: ReviewStatus;
  adminNote: string;
  reviewedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdClaim {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  adId: string;
  adTitle: string;
  adType: AdType;
  reward: number;
  watchedSeconds: number;
  answerText: string;
  status: ReviewStatus;
  adminNote: string;
  reviewedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  method: WithdrawalMethod;
  accountNumber: string;
  amount: number;
  status: WithdrawalStatus;
  paymentReference: string;
  adminNote: string;
  processedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type DepositStatus = 'Pending' | 'Approved' | 'Rejected';

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  memberCode: string;
  method: WithdrawalMethod;
  senderNumber: string;
  transactionId: string;
  amount: number;
  status: DepositStatus;
  adminNote: string;
  processedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TransactionItem {
  id: string;
  userId: string;
  userName: string;
  type:
    | 'task_reward'
    | 'ad_reward'
    | 'referral_commission'
    | 'signup_bonus'
    | 'referral_signup_bonus'
    | 'deposit_approved'
    | 'withdrawal_paid';
  title: string;
  amount: number;
  direction: 'credit' | 'debit';
  referenceId: string;
  status: 'completed';
  createdAt: Timestamp | null;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  adminReply: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PlatformSettings {
  minWithdraw: number;
  minDeposit?: number;
  depositBkashNumber?: string;
  depositNagadNumber?: string;
  referralCommissionPercent: number;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  announcement: string;
  supportEmail: string;
  updatedAt: Timestamp | null;
}

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  telegram: 'টেলিগ্রাম টাস্ক',
  website_visit: 'ওয়েবসাইট ভিজিট',
  survey: 'সার্ভে',
  data_entry: 'ডাটা এন্ট্রি',
  app_testing: 'অ্যাপ টেস্টিং',
  article_reading: 'আর্টিকেল পড়া',
  sponsored_content: 'স্পনসরড কনটেন্ট',
  other: 'অন্যান্য কাজ',
};

export const AD_TYPE_LABELS: Record<AdType, string> = {
  image_ad: 'ছবি বিজ্ঞাপন',
  banner_ad: 'ব্যানার বিজ্ঞাপন',
  video_ad: 'ভিডিও বিজ্ঞাপন',
  text_ad: 'টেক্সট বিজ্ঞাপন',
  sponsored_ad: 'স্পনসরড বিজ্ঞাপন',
};
