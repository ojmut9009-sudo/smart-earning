import { useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { PlatformSettings, TaskItem, TaskSubmission, UserProfile } from '../types';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import { formatBDT, sanitizeExternalUrl } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import { claimTaskReward } from '../lib/rewards';

interface TasksPageProps {
  profile: UserProfile;
  tasks: TaskItem[];
  submissions: TaskSubmission[];
  settings: PlatformSettings;
  initialTaskId: string | null;
  onClearInitialTask: () => void;
}

export function TasksPage({
  profile,
  tasks,
  submissions,
  settings,
}: TasksPageProps) {
  const { tx } = useLanguage();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const claimingIdsRef = useRef<Set<string>>(new Set());

  const submissionMap = useMemo(() => {
    const map = new Map<string, TaskSubmission>();
    for (const sub of submissions) {
      map.set(sub.taskId, sub);
    }
    return map;
  }, [submissions]);

  const activeTasks = useMemo(() => {
    return tasks.filter((t) => t.isActive);
  }, [tasks]);

  const handleDirectTaskTap = async (task: TaskItem) => {
    if (submissionMap.has(task.id)) return;
    if (claimingIdsRef.current.has(task.id)) return;

    if (profile.status !== 'active') {
      setErrorMsg(
        tx(
          'আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। প্রোফাইল → ডিপোজিট অপশন থেকে ডিপোজিট করে আইডি অ্যাক্টিভ করুন।',
          'Your account is currently inactive. Please deposit from Profile → Deposit to activate your ID.',
        ),
      );
      return;
    }

    claimingIdsRef.current.add(task.id);
    setBusyTaskId(task.id);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      await claimTaskReward({
        profile,
        task,
        settings,
        proofText: 'Direct Task Visit',
      });
      setFeedbackMsg(
        tx(
          `${task.title} — ${formatBDT(task.reward)} আপনার ব্যালেন্সে যোগ হয়েছে।`,
          `${task.title} — ${formatBDT(task.reward)} has been added to your balance.`,
        ),
      );
    } catch (error) {
      claimingIdsRef.current.delete(task.id);
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `taskSubmissions/${profile.uid}_${task.id}`,
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Task</h1>
      </div>

      {profile.status !== 'active' ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900">
          {tx(
            `আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। কাজ শুরু করতে Profile → ডিপোজিট থেকে কমপক্ষে ${formatBDT(settings.minDeposit ?? 20)} ডিপোজিট করুন।`,
            `Your ID is currently inactive. Deposit at least ${formatBDT(settings.minDeposit ?? 20)} in Profile → Deposit to start tasks.`,
          )}
        </div>
      ) : null}

      {feedbackMsg ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-[#064E3B]">
          {feedbackMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      ) : null}

      {/* Direct-Open Task Cards */}
      {activeTasks.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            {tx('বর্তমানে কোনো টাস্ক নেই', 'No tasks available right now')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeTasks.map((task) => {
            const sub = submissionMap.get(task.id);
            const safeTaskUrl = task.targetUrl ? sanitizeExternalUrl(task.targetUrl) : '';
            const isBusy = busyTaskId === task.id;
            const statusLabel = !sub
              ? tx('নতুন', 'New')
              : sub.status === 'approved'
                ? tx('সম্পন্ন', 'Completed')
                : sub.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending';
            const statusColor = !sub
              ? 'text-[#064E3B]'
              : sub.status === 'approved'
                ? 'text-emerald-700'
                : sub.status === 'rejected'
                  ? 'text-red-600'
                  : 'text-amber-600';

            const buttonClass = `inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              sub
                ? 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100'
                : 'bg-[#064E3B] hover:bg-[#065F46] text-white'
            }`;

            return (
              <article
                key={task.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 leading-snug truncate">
                    {task.title}
                  </h2>
                  <div className="font-mono-num text-base font-bold text-[#064E3B]">
                    {formatBDT(task.reward)}
                  </div>
                </div>

                {safeTaskUrl ? (
                  <a
                    href={safeTaskUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void handleDirectTaskTap(task)}
                    className={buttonClass}
                  >
                    <span>
                      {isBusy
                        ? tx('যুক্ত হচ্ছে...', 'Claiming...')
                        : sub
                          ? tx('আবার দেখুন', 'Open')
                          : tx('কাজ শুরু করুন', 'Start Task')}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(sub) || isBusy}
                    onClick={() => void handleDirectTaskTap(task)}
                    className={buttonClass}
                  >
                    {isBusy
                      ? tx('যুক্ত হচ্ছে...', 'Claiming...')
                      : sub
                        ? tx('সম্পন্ন', 'Completed')
                        : tx('কাজ শুরু করুন', 'Start Task')}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
