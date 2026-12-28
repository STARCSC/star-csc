import { ArrowDown, ArrowUp, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  buildDefaultTrackingSteps,
  InquiryStatus,
  TrackingStepItem,
  TrackingStepStatus,
} from '../../types';

interface Props {
  steps: TrackingStepItem[];
  currentStatus: InquiryStatus;
  onChange: (next: TrackingStepItem[]) => void;
}

const STEP_STATUS_STYLES: Record<TrackingStepStatus, string> = {
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  pending: 'bg-blue-50 text-blue-800 border-blue-300',
  rejected: 'bg-rose-50 text-rose-800 border-rose-300',
};

export function TrackingStepsEditor({ steps, currentStatus, onChange }: Props) {
  const updateStep = (idx: number, patch: Partial<TrackingStepItem>) => {
    onChange(steps.map((st, i) => (i === idx ? { ...st, ...patch } : st)));
  };

  const addStep = () => {
    if (steps.length >= 10) return;
    onChange([...steps, { label: 'नया स्टेप', status: 'pending' }]);
  };

  const removeStep = (idx: number) => {
    if (steps.length <= 1) return;
    onChange(steps.filter((_, i) => i !== idx));
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#0a2240]">
            ट्रैकिंग स्टेप्स (एडिट करें) — अधिकतम 10 स्टेप
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              हरा: पूर्ण
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              नीला: लंबित
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              लाल: अस्वीकृत / रद्द
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange(buildDefaultTrackingSteps(currentStatus))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#0a2240] bg-white border border-slate-300 rounded-lg hover:bg-orange-50 cursor-pointer"
            title="चुनी हुई स्थिति के अनुसार ऑटो-सेट करें"
          >
            <RefreshCw className="w-3 h-3" />
            ऑटो-सेट
          </button>
          <button
            type="button"
            disabled={steps.length >= 10}
            onClick={addStep}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            स्टेप जोड़ें
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {steps.map((st, idx) => (
          <div
            key={idx}
            className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-slate-200 rounded-xl p-2"
          >
            <span className="text-[11px] font-mono font-bold text-slate-400 w-5 text-center shrink-0">
              {idx + 1}
            </span>
            <input
              type="text"
              maxLength={50}
              value={st.label}
              onChange={(e) => updateStep(idx, { label: e.target.value })}
              placeholder="स्टेप का नाम (जैसे: सत्यापन)"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={st.status}
                onChange={(e) =>
                  updateStep(idx, { status: e.target.value as TrackingStepStatus })
                }
                aria-label={`स्टेप ${idx + 1} की स्थिति`}
                className={`px-2 py-1.5 text-[11px] font-bold border rounded-lg focus:outline-none cursor-pointer ${STEP_STATUS_STYLES[st.status]}`}
              >
                <option value="completed">हरा — पूर्ण</option>
                <option value="pending">नीला — लंबित</option>
                <option value="rejected">लाल — अस्वीकृत</option>
              </select>
              <button
                type="button"
                onClick={() => moveStep(idx, -1)}
                disabled={idx === 0}
                className="p-1 text-slate-500 hover:text-[#0a2240] disabled:opacity-30 cursor-pointer"
                title="ऊपर ले जाएं"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveStep(idx, 1)}
                disabled={idx === steps.length - 1}
                className="p-1 text-slate-500 hover:text-[#0a2240] disabled:opacity-30 cursor-pointer"
                title="नीचे ले जाएं"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeStep(idx)}
                disabled={steps.length <= 1}
                className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30 cursor-pointer"
                title="हटाएं"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
