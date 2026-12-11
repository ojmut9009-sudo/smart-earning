import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, PauseCircle, PlayCircle, X } from 'lucide-react';
import { AdClaim, AdItem, PlatformSettings, UserProfile } from '../types';
import { formatBDT, formatDateTimeBn, sanitizeExternalUrl } from '../lib/format';
import { getAdTypeLabel, useLanguage } from '../lib/i18n';
import { AD_DURATION_SECONDS, claimAdReward } from '../lib/rewards';
import { MediaThumb } from '../components/MediaThumb';

interface AdsPageProps {
  profile: UserProfile;
  ads: AdItem[];
  adClaims: AdClaim[];
  settings: PlatformSettings;
  initialAdId: string | null;
  onClearInitialAd: () => void;
}

export function AdsPage({
  profile,
  ads,
  adClaims,
  settings,
  initialAdId,
  onClearInitialAd,
}: AdsPageProps) {
  const { lang, tx } = useLanguage();
  const [activeAd, setActiveAd] = useState<AdItem | null>(null);
  const [watchedSeconds, setWatchedSeconds] = useState(0);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const autoClaimedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialAdId) {
      const found = ads.find((a) => a.id === initialAdId);
      if (found) {
        setActiveAd(found);
        setWatchedSeconds(0);
        setErrorMsg(null);
        setSuccessMsg(null);
        autoClaimedIdRef.current = null;
      }
      onClearInitialAd();
    }
  }, [initialAdId, ads, onClearInitialAd]);

  const claimMap = useMemo(() => {
    const map = new Map<string, AdClaim>();
    for (const c of adClaims) {
      map.set(c.adId, c);
    }
    return map;
  }, [adClaims]);

  const filteredAds = useMemo(() => {
    return ads.filter((a) => a.isActive);
  }, [ads]);

  useEffect(() => {
    if (!activeAd) return;
    if (claimMap.has(activeAd.id)) return;

    const handleVisibility = () => {
      setIsTabHidden(document.hidden);
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setWatchedSeconds((prev) => {
          if (prev >= AD_DURATION_SECONDS) return prev;
          return prev + 1;
        });
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeAd, claimMap]);

  const handleOpenAd = (ad: AdItem) => {
    setActiveAd(ad);
    setWatchedSeconds(0);
    setErrorMsg(null);
    setSuccessMsg(null);
    autoClaimedIdRef.current = null;
  };

  const executeAutoClaim = useCallback(
    async (ad: AdItem, secondsWatched: number) => {
      if (claimMap.has(ad.id)) return;
      if (profile.status !== 'active') {
        setErrorMsg(
          tx(
            'আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। প্রোফাইল থেকে ডিপোজিট করে আইডি অ্যাক্টিভ করুন।',
            'Your account is currently inactive. Deposit from Profile to activate your ID.',
          ),
        );
        return;
      }

      setErrorMsg(null);
      setSubmitting(true);
      try {
        await claimAdReward({
          profile,
          ad,
          watchedSeconds: secondsWatched,
          settings,
        });
        setSuccessMsg(
          tx(
            `অভিনন্দন! ${formatBDT(ad.reward)} স্বয়ংক্রিয়ভাবে আপনার ব্যালেন্সে যোগ হয়েছে।`,
            `Congratulations! ${formatBDT(ad.reward)} has been automatically added to your balance.`,
          ),
        );
      } catch (error) {
        autoClaimedIdRef.current = null;
        console.error('Ad claim failed:', error);
        setErrorMsg(
          tx(
            'পুরস্কার যোগ করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে "আবার চেষ্টা করুন" বাটনে চাপ দিন।',
            'Could not credit reward right now. Please tap Retry.',
          ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [claimMap, profile, settings, tx],
  );

  useEffect(() => {
    if (!activeAd) return;
    if (claimMap.has(activeAd.id)) return;
    if (watchedSeconds < AD_DURATION_SECONDS) return;
    if (submitting) return;
    if (autoClaimedIdRef.current === activeAd.id) return;

    autoClaimedIdRef.current = activeAd.id;
    void executeAutoClaim(activeAd, watchedSeconds);
  }, [activeAd, watchedSeconds, claimMap, submitting, executeAutoClaim]);

  const activeClaim = activeAd ? claimMap.get(activeAd.id) : undefined;
  const safeTargetUrl = activeAd?.targetUrl ? sanitizeExternalUrl(activeAd.targetUrl) : '';
  const remainingSeconds = Math.max(0, AD_DURATION_SECONDS - watchedSeconds);
  const timerDone = watchedSeconds >= AD_DURATION_SECONDS;

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
          {tx('Ads — বিজ্ঞাপন', 'Ads — Advertisements')}
        </h1>
        <p className="text-sm text-slate-600">
          {tx(
            'প্রতিটি বিজ্ঞাপন ১৫ সেকেন্ড দেখলেই পুরস্কারের টাকা স্বয়ংক্রিয়ভাবে আপনার ব্যালেন্সে যোগ হবে।',
            'Watch any ad for 15 seconds and the reward will be credited to your balance automatically.',
          )}
        </p>
      </div>

      {profile.status !== 'active' ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900">
          {tx(
            `আপনার আইডি বর্তমানে আনঅ্যাক্টিভ রয়েছে। বিজ্ঞাপন থেকে আয় করতে Profile → ডিপোজিট থেকে কমপক্ষে ${formatBDT(settings.minDeposit ?? 20)} ডিপোজিট করুন।`,
            `Your ID is currently inactive. Deposit at least ${formatBDT(settings.minDeposit ?? 20)} in Profile → Deposit to earn from ads.`,
          )}
        </div>
      ) : null}

      {/* Single 'All Ads' Tab */}
      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#064E3B] text-white">
          {tx('সব বিজ্ঞাপন', 'All Ads')}
        </span>
      </div>

      {/* Ads Grid */}
      {filteredAds.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            {tx('বর্তমানে কোনো বিজ্ঞাপন নেই', 'No ads available right now')}
          </p>
          <p className="text-xs text-slate-500">
            {tx(
              'নতুন বিজ্ঞাপন যুক্ত হলে এখানে দেখতে পাবেন।',
              'New ads will appear here once published.',
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAds.map((ad) => {
            const claim = claimMap.get(ad.id);
            const statusText = !claim
              ? tx('নতুন', 'New')
              : claim.status === 'approved'
                ? tx('সম্পন্ন', 'Completed')
                : claim.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending';
            const statusClass = !claim
              ? 'text-[#064E3B]'
              : claim.status === 'approved'
                ? 'text-emerald-700'
                : claim.status === 'rejected'
                  ? 'text-red-600'
                  : 'text-amber-600';

            return (
              <article
                key={ad.id}
                className="rounded-2xl overflow-hidden bg-white border border-slate-200 flex flex-col justify-between"
              >
                <div>
                  {ad.adType !== 'text_ad' ? (
                    <MediaThumb
                      src={ad.mediaUrl}
                      alt={ad.title}
                      className="w-full h-40"
                      label={getAdTypeLabel(ad.adType, lang)}
                    />
                  ) : (
                    <div className="h-28 bg-emerald-50/70 border-b border-slate-200 p-4 flex flex-col justify-center">
                      <div className="text-[11px] text-[#064E3B] font-semibold">
                        {getAdTypeLabel('text_ad', lang)}
                      </div>
                      <p className="text-xs text-slate-700 line-clamp-2 mt-1">{ad.content}</p>
                    </div>
                  )}

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#064E3B] font-semibold">
                        {getAdTypeLabel(ad.adType, lang)}
                      </span>
                      <span className={`font-semibold ${statusClass}`}>{statusText}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug">{ad.title}</h2>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{ad.content}</p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                      <Clock className="w-3.5 h-3.5 text-[#064E3B]" />
                      <span className="font-mono-num">
                        {tx(`সময়: ${AD_DURATION_SECONDS} সেকেন্ড`, `Duration: ${AD_DURATION_SECONDS}s`)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500">{tx('পুরস্কার', 'Reward')}</div>
                    <div className="font-mono-num text-base font-bold text-[#064E3B]">
                      {formatBDT(ad.reward)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAd(ad)}
                    className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      claim
                        ? 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100'
                        : 'bg-[#064E3B] hover:bg-[#065F46] text-white'
                    }`}
                  >
                    {claim ? tx('বিস্তারিত দেখুন', 'View Details') : tx('বিজ্ঞাপন দেখুন', 'Watch Ad')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive 15-Second Auto-Credit Ad Viewer Modal */}
      {activeAd ? (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ad-modal-title"
        >
          <div className="max-w-xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="text-xs font-semibold text-[#064E3B]">
                {getAdTypeLabel(activeAd.adType, lang)}
              </div>
              <button
                type="button"
                onClick={() => setActiveAd(null)}
                aria-label={tx('বন্ধ করুন', 'Close')}
                className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeAd.adType !== 'text_ad' ? (
              <MediaThumb
                src={activeAd.mediaUrl}
                alt={activeAd.title}
                className="w-full h-52"
                label={activeAd.title}
              />
            ) : null}

            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <h2 id="ad-modal-title" className="text-xl font-bold text-slate-900">
                  {activeAd.title}
                </h2>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-500">{tx('পুরস্কার', 'Reward')}</div>
                  <div className="font-mono-num text-lg font-bold text-[#064E3B]">
                    {formatBDT(activeAd.reward)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {activeAd.content}
                </p>
              </div>

              {activeAd.rules ? (
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="font-semibold text-[#064E3B]">{tx('কাজের নিয়ম:', 'Rules:')}</div>
                  <p className="leading-relaxed whitespace-pre-line">{activeAd.rules}</p>
                </div>
              ) : null}

              {safeTargetUrl ? (
                <a
                  href={safeTargetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold text-[#064E3B] transition-colors"
                >
                  <span>{tx('বিজ্ঞাপনের ওয়েবসাইটে যান', 'Visit Ad Website')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}

              {successMsg ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-xs text-[#064E3B] font-medium">
                  <CheckCircle2 className="w-5 h-5 text-[#064E3B] shrink-0" />
                  <span>{successMsg}</span>
                </div>
              ) : null}

              {errorMsg ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 space-y-2">
                  <p>{errorMsg}</p>
                  {timerDone && !activeClaim ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void executeAutoClaim(activeAd, watchedSeconds)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {tx('আবার চেষ্টা করুন', 'Retry')}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {activeClaim ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{tx('বর্তমান অবস্থা', 'Current Status')}</span>
                    <span
                      className={`font-bold ${
                        activeClaim.status === 'approved'
                          ? 'text-emerald-700'
                          : activeClaim.status === 'rejected'
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {activeClaim.status === 'approved'
                        ? tx('সম্পন্ন ও ব্যালেন্সে যোগ হয়েছে', 'Completed & Credited')
                        : activeClaim.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {tx('দেখার সময়:', 'Watch duration:')}{' '}
                    <span className="font-mono-num">{activeClaim.watchedSeconds}</span>{' '}
                    {tx('সেকেন্ড · সময়:', 'seconds · Completed:')}{' '}
                    {formatDateTimeBn(activeClaim.createdAt, lang)}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                      {isTabHidden ? (
                        <>
                          <PauseCircle className="w-4 h-4 text-amber-600" />
                          <span>
                            {tx(
                              'পেজ পরিবর্তন করায় সময় গণনা থেমে আছে',
                              'Timer paused while tab is inactive',
                            )}
                          </span>
                        </>
                      ) : submitting ? (
                        <span>
                          {tx('ব্যালেন্সে টাকা যোগ হচ্ছে...', 'Adding reward to balance...')}
                        </span>
                      ) : timerDone ? (
                        <span>{tx('১৫ সেকেন্ড সম্পন্ন হয়েছে', '15 seconds completed')}</span>
                      ) : (
                        <>
                          <PlayCircle className="w-4 h-4 text-[#064E3B]" />
                          <span>{tx('বিজ্ঞাপন দেখা চলছে...', 'Watching ad...')}</span>
                        </>
                      )}
                    </span>
                    <span className="font-mono-num font-bold text-[#064E3B]">
                      {timerDone
                        ? tx('সম্পন্ন', 'Done')
                        : tx(`${remainingSeconds} সেকেন্ড বাকি`, `${remainingSeconds}s left`)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#064E3B] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((watchedSeconds / AD_DURATION_SECONDS) * 100),
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {tx(
                      '১৫ সেকেন্ড পূর্ণ হলেই পুরস্কারের টাকা স্বয়ংক্রিয়ভাবে আপনার মূল ব্যালেন্সে যোগ হয়ে যাবে।',
                      'Your reward will be added to your balance automatically as soon as 15 seconds finish.',
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
