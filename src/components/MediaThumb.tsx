import { useState } from 'react';
import { Layers, Send } from 'lucide-react';
import { sanitizeExternalUrl } from '../lib/format';

interface MediaThumbProps {
  src?: string;
  alt: string;
  className?: string;
  label?: string;
  withScrim?: boolean;
  variant?: 'default' | 'telegram';
}

export function MediaThumb({
  src,
  alt,
  className = 'w-full h-44',
  label,
  withScrim = false,
  variant = 'default',
}: MediaThumbProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = src ? sanitizeExternalUrl(src) : '';

  if (!safeSrc || failed) {
    if (variant === 'telegram') {
      return (
        <div
          className={`${className} relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-emerald-50 border-b border-slate-200 flex flex-col items-center justify-center gap-2.5 p-4 text-center`}
        >
          <div className="w-14 h-14 rounded-2xl bg-[#0088cc] text-white shadow-sm flex items-center justify-center">
            <Send className="w-6 h-6 -translate-x-0.5 translate-y-0.5" />
          </div>
          {label ? (
            <span className="text-xs font-semibold text-[#064E3B] line-clamp-1 px-3 py-1 rounded-lg bg-white/90 border border-emerald-200">
              {label}
            </span>
          ) : null}
        </div>
      );
    }

    return (
      <div
        className={`${className} relative overflow-hidden bg-slate-50 border-b border-slate-200 flex flex-col items-center justify-center gap-2 p-4 text-center`}
      >
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064E3B]">
          <Layers className="w-5 h-5" />
        </div>
        {label ? <span className="text-xs text-slate-600 line-clamp-1">{label}</span> : null}
      </div>
    );
  }

  return (
    <div className={`${className} relative overflow-hidden bg-slate-100`}>
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
      {withScrim ? (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
      ) : null}
    </div>
  );
}
