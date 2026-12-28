import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, ShieldCheck } from 'lucide-react';

interface RobotCaptchaProps {
  verified: boolean;
  onChange: (verified: boolean) => void;
  resetSignal?: number;
}

export function RobotCaptcha({ verified, onChange, resetSignal = 0 }: RobotCaptchaProps) {
  const [stage, setStage] = useState<'idle' | 'checking' | 'done'>(
    verified ? 'done' : 'idle'
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!verified) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setStage('idle');
    } else {
      setStage('done');
    }
  }, [resetSignal, verified]);

  const handleCheckboxClick = () => {
    if (stage === 'done' || stage === 'checking') return;
    setStage('checking');
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setStage('done');
      onChange(true);
    }, 550);
  };

  return (
    <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 max-w-sm shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleCheckboxClick}
          disabled={stage === 'checking' || stage === 'done'}
          aria-pressed={stage === 'done'}
          className="flex items-center gap-3 text-left cursor-pointer disabled:cursor-default focus:outline-none group"
        >
          <span
            className={`w-7 h-7 rounded-md border-2 flex items-center justify-center transition-all shrink-0 ${
              stage === 'done'
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : stage === 'checking'
                  ? 'bg-white border-[#0a2240]/40'
                  : 'bg-white border-slate-400 group-hover:border-[#0a2240]'
            }`}
          >
            {stage === 'checking' && <Loader2 className="w-4 h-4 text-[#0a2240] animate-spin" />}
            {stage === 'done' && <Check className="w-4 h-4 stroke-[3]" />}
          </span>
          <div>
            <span className="block text-sm font-bold text-slate-900 leading-tight">
              {stage === 'done'
                ? 'मैं रोबोट नहीं हूँ (सत्यापित)'
                : stage === 'checking'
                  ? 'सत्यापन हो रहा है...'
                  : 'मैं रोबोट नहीं हूँ'}
            </span>
            <span className="block text-[10px] text-slate-500 leading-tight mt-0.5">
              रोबोट सुरक्षा सत्यापन
            </span>
          </div>
        </button>

        <div className="flex flex-col items-center shrink-0 pl-2 border-l border-slate-200">
          <ShieldCheck
            className={`w-6 h-6 ${stage === 'done' ? 'text-emerald-600' : 'text-[#0a2240]'}`}
          />
          <span className="text-[9px] font-bold text-slate-500 mt-0.5 tracking-wide">
            सुरक्षा जांच
          </span>
        </div>
      </div>
    </div>
  );
}
