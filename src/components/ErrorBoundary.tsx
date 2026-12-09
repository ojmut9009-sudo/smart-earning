import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

function isEnglishLang(): boolean {
  try {
    return localStorage.getItem('smart_earning_lang') === 'en';
  } catch {
    return false;
  }
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    const en = isEnglishLang();
    let readable =
      error.message || (en ? 'An unexpected error occurred.' : 'একটি অপ্রত্যাশিত সমস্যা হয়েছে।');
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = en
            ? 'You do not have permission to view or modify this data.'
            : 'এই তথ্য দেখার বা পরিবর্তন করার অনুমতি আপনার নেই।';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      // keep original message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('SMART EARNING ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const en = isEnglishLang();
      return (
        <div className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {en ? 'A temporary error occurred' : 'সাময়িক ত্রুটি দেখা দিয়েছে'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{en ? 'Reload App' : 'পুনরায় লোড করুন'}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
