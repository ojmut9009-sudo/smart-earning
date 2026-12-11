import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink } from 'lucide-react';
import { PlatformSettings, TaskItem, TaskSubmission, UserProfile } from '../types';
import { formatBDT, sanitizeExternalUrl } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import { claimTaskReward, TASK_DURATION_SECONDS } from '../lib/rewards';

interface TasksPageProps {
  profile: UserProfile;
  tasks: TaskItem[];
  submissions: TaskSubmission[];
  settings: PlatformSettings;
  initialTaskId: string | null;
  onClearInitialTask: () => void;
}

function loadTimers(storageKey: string): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function TasksPage({
  profile,
  tasks,
  submissions,
  settings,
}: TasksPageProps) {
  const { tx } = useLanguage();
  const storageKey = `smart_earning_task_timers_${profile.uid}`;

  const [startedTimers, setStartedTimers] = useState<Record<string, number>>(() =>
    loadTimers(storageKey),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [failedTaskIds, setFailedTaskIds] = useState<string[]>([]);
  const [justClaimedIds, setJustClaimedIds] = useState<string[]>([]);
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

  // Persist timers in sessionStorage so returning from Telegram/browser preserves elapsed time
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(startedTimers));
    } catch {
      // ignore storage errors
    }
  }, [startedTimers, storageKey]);

  // Clean up timers for already submitted tasks
  useEffect(() => {
    setStartedTimers((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const taskId of Object.keys(next)) {
        if (submissionMap.has(taskId) || justClaimedIds.includes(taskId)) {
          delete next[taskId];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [submissionMap, justClaimedIds]);

  const clearTimer = useCallback((taskId: string) => {
    setStartedTimers((prev) => {
      if (!(taskId in prev)) return prev;
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
  }, []);

  const executeTaskClaim = useCallback(
    async (task: TaskItem) => {
      if (submissionMap.has(task.id) || justClaimedIds.includes(task.id)) {
        clearTimer(task.id);
        return;
      }
      if (claimingIdsRef.current.has(task.id)) return;

      if (profile.status !== 'active') {
        clearTimer(task.id);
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
      setFailedTaskIds((prev) => prev.filter((id) => id !== task.id));
      setErrorMsg(null);

      try {
        await claimTaskReward({
          profile,
          task,
          settings,
          proofText: `Link Visited (${TASK_DURATION_SECONDS}s)`,
        });
        clearTimer(task.id);
        setJustClaimedIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
        setFeedbackMsg(
          tx(
            `কমপ্লিট! "${task.title}" টাস্ক সম্পন্ন হয়েছে — ${formatBDT(task.reward)} আপনার ব্যালেন্সে যোগ হয়েছে।`,
            `Completed! "${task.title}" — ${formatBDT(task.reward)} has been added to your balance.`,
          ),
        );
      } catch (error) {
        claimingIdsRef.current.delete(task.id);
        setFailedTaskIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
        const raw = error instanceof Error ? error.message : String(error);
        console.error('Task claim failed:', error);
        setErrorMsg(
          raw.includes('permission') || raw.includes('insufficient')
            ? tx(
                'টাস্ক কমপ্লিট করতে অনুমতিজনিত সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করে আবার চেষ্টা করুন।',
                'Permission error while completing task. Please reload and try again.',
              )
            : tx(
                'নেটওয়ার্ক সমস্যার কারণে টাস্ক কমপ্লিট হয়নি। অনুগ্রহ করে নিচের "আবার চেষ্টা করুন" বাটনে চাপ দিন।',
                'Could not complete the task due to a network issue. Please tap Retry below.',
              ),
        );
      } finally {
        setBusyTaskId(null);
      }
    },
    [clearTimer, justClaimedIds, profile, settings, submissionMap, tx],
  );

  // Tick every 500ms while any task timer is active, and refresh immediately on tab focus/visibility return
  const hasRunningTimers = Object.keys(startedTimers).length > 0;
  useEffect(() => {
    if (!hasRunningTimers) return;

    const refreshClock = () => setNowMs(Date.now());
    refreshClock();

    const interval = window.setInterval(refreshClock, 500);
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', refreshClock);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', refreshClock);
    };
  }, [hasRunningTimers]);

  // Auto-complete any task whose 10-second timer has elapsed once user is viewing the page
  useEffect(() => {
    if (!hasRunningTimers) return;

    for (const [taskId, startedAt] of Object.entries(startedTimers)) {
      if (submissionMap.has(taskId) || justClaimedIds.includes(taskId)) continue;
      if (claimingIdsRef.current.has(taskId) || failedTaskIds.includes(taskId)) continue;

      const elapsedSec = (nowMs - startedAt) / 1000;
      if (elapsedSec >= TASK_DURATION_SECONDS) {
        const task = activeTasks.find((t) => t.id === taskId);
        if (task) {
          void executeTaskClaim(task);
        }
      }
    }
  }, [
    activeTasks,
    executeTaskClaim,
    failedTaskIds,
    hasRunningTimers,
    justClaimedIds,
    nowMs,
    startedTimers,
    submissionMap,
  ]);

  const handleStartLinkTask = (e: MouseEvent<HTMLElement>, task: TaskItem) => {
    if (submissionMap.has(task.id) || justClaimedIds.includes(task.id)) return;

    if (profile.status !== 'active') {
      e.preventDefault();
      setErrorMsg(
        tx(
          'আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। প্রোফাইল → ডিপোজিট অপশন থেকে ডিপোজিট করে আইডি অ্যাক্টিভ করুন।',
          'Your account is currently inactive. Please deposit from Profile → Deposit to activate your ID.',
        ),
      );
      return;
    }

    setErrorMsg(null);
    setFeedbackMsg(null);
    setFailedTaskIds((prev) => prev.filter((id) => id !== task.id));

    const startTs = Date.now();
    setNowMs(startTs);
    setStartedTimers((prev) => ({
      ...prev,
      [task.id]: prev[task.id] ?? startTs,
    }));
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1 border-b border-slate-200 pb-4">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Task</h1>
        <p className="text-xs text-slate-600">
          {tx(
            `কাজ শুরু করুন বাটনে চাপ দিয়ে লিংকে প্রবেশ করুন — ${TASK_DURATION_SECONDS} সেকেন্ড পর টাস্ক কমপ্লিট হয়ে ব্যালেন্সে টাকা যোগ হবে।`,
            `Tap Start Task to enter the link — after ${TASK_DURATION_SECONDS} seconds, the task completes and rewards your balance.`,
          )}
        </p>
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
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-xs font-semibold text-[#064E3B]">
          <CheckCircle2 className="w-4 h-4 text-[#064E3B] shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      ) : null}

      {/* Task Cards */}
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
            const isCompleted = Boolean(sub) || justClaimedIds.includes(task.id);
            const safeTaskUrl = task.targetUrl ? sanitizeExternalUrl(task.targetUrl) : '';
            const startedAt = startedTimers[task.id];
            const isRunning = Boolean(startedAt) && !isCompleted;
            const elapsedSeconds = isRunning ? Math.max(0, Math.floor((nowMs - startedAt) / 1000)) : 0;
            const remainingSeconds = isRunning
              ? Math.max(0, TASK_DURATION_SECONDS - elapsedSeconds)
              : TASK_DURATION_SECONDS;
            const progressPct = isRunning
              ? Math.min(100, Math.round((elapsedSeconds / TASK_DURATION_SECONDS) * 100))
              : 0;
            const isBusy = busyTaskId === task.id;
            const isFailed = failedTaskIds.includes(task.id);

            const statusLabel = isCompleted
              ? sub?.status === 'rejected'
                ? 'Rejected'
                : sub?.status === 'pending'
                  ? 'Pending'
                  : tx('কমপ্লিট', 'Completed')
              : isRunning
                ? tx('চলমান', 'In Progress')
                : tx('নতুন', 'New');

            const statusColor = isCompleted
              ? sub?.status === 'rejected'
                ? 'text-red-600'
                : sub?.status === 'pending'
                  ? 'text-amber-600'
                  : 'text-emerald-700'
              : isRunning
                ? 'text-amber-600'
                : 'text-[#064E3B]';

            return (
              <article
                key={task.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug break-words">
                      {task.title}
                    </h2>
                    {task.description ? (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {task.description}
                      </p>
                    ) : null}
                    <div className="font-mono-num text-base font-bold text-[#064E3B]">
                      {formatBDT(task.reward)}
                    </div>
                  </div>

                  {isCompleted ? (
                    <span className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] text-xs font-semibold whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {sub?.status === 'rejected'
                          ? 'Rejected'
                          : sub?.status === 'pending'
                            ? 'Pending'
                            : tx('টাক্স কমপ্লিট', 'Task Complete')}
                      </span>
                    </span>
                  ) : isRunning ? (
                    isFailed ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void executeTaskClaim(task)}
                        className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {tx('আবার চেষ্টা করুন', 'Retry')}
                      </button>
                    ) : safeTaskUrl ? (
                      <a
                        href={safeTaskUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span className="font-mono-num">
                          {isBusy
                            ? tx('যুক্ত হচ্ছে...', 'Saving...')
                            : remainingSeconds > 0
                              ? `${remainingSeconds}s`
                              : tx('কমপ্লিট হচ্ছে...', 'Completing...')}
                        </span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold whitespace-nowrap shrink-0 font-mono-num">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {isBusy
                            ? tx('যুক্ত হচ্ছে...', 'Saving...')
                            : remainingSeconds > 0
                              ? `${remainingSeconds}s`
                              : tx('কমপ্লিট হচ্ছে...', 'Completing...')}
                        </span>
                      </span>
                    )
                  ) : safeTaskUrl ? (
                    <a
                      href={safeTaskUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => handleStartLinkTask(e, task)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <span>{tx('কাজ শুরু করুন', 'Start Task')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleStartLinkTask(e, task)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <span>{tx('কাজ শুরু করুন', 'Start Task')}</span>
                    </button>
                  )}
                </div>

                {isRunning && !isCompleted ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-900">
                      <span>
                        {isBusy
                          ? tx('টাস্ক কমপ্লিট হচ্ছে...', 'Completing task...')
                          : remainingSeconds > 0
                            ? tx(
                                `কাজ চলছে — ${remainingSeconds} সেকেন্ড পর কমপ্লিট হবে`,
                                `In progress — completes in ${remainingSeconds}s`,
                              )
                            : tx('টাস্ক কমপ্লিট হচ্ছে...', 'Completing task...')}
                      </span>
                      <span className="font-mono-num text-[#064E3B]">
                        {Math.min(TASK_DURATION_SECONDS, elapsedSeconds)}/{TASK_DURATION_SECONDS}s
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-amber-200/70 overflow-hidden">
                      <div
                        className="h-full bg-[#064E3B] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {isCompleted ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#064E3B]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {tx(
                        `কমপ্লিট! ${formatBDT(task.reward)} ব্যালেন্সে যোগ হয়েছে।`,
                        `Completed! ${formatBDT(task.reward)} credited to balance.`,
                      )}
                    </span>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
