import { ShieldCheck, SlidersHorizontal } from 'lucide-react';

interface KbAdjusterPanelProps {
  enforceTargetKb: boolean;
  onToggleEnforce: (val: boolean) => void;
  targetKb: number;
  onChangeTargetKb: (val: number) => void;
  highClarityLock: boolean;
  onToggleClarity: (val: boolean) => void;
  presets?: number[];
  maxSliderKb?: number;
  label?: string;
}

const DEFAULT_PRESETS = [20, 50, 100, 200, 300, 500, 1024];

export function KbAdjusterPanel({
  enforceTargetKb,
  onToggleEnforce,
  targetKb,
  onChangeTargetKb,
  highClarityLock,
  onToggleClarity,
  presets = DEFAULT_PRESETS,
  maxSliderKb = 2000,
  label = 'डाउनलोड फाइल साइज़ (KB) एडजस्ट करें',
}: KbAdjusterPanelProps) {
  const safeTarget = Math.max(10, Math.min(10240, Number.isFinite(targetKb) ? targetKb : 100));

  return (
    <div className="bg-orange-50/70 border border-orange-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0a2240]">
          <SlidersHorizontal className="w-4 h-4 text-orange-600 shrink-0" />
          <span>{label}</span>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0a2240] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={enforceTargetKb}
            onChange={(e) => onToggleEnforce(e.target.checked)}
            className="w-4 h-4 rounded accent-orange-600 cursor-pointer"
          />
          <span>सटीक KB सेट करें</span>
        </label>
      </div>

      {enforceTargetKb ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="range"
              min={15}
              max={maxSliderKb}
              step={safeTarget < 100 ? 5 : 10}
              value={Math.min(maxSliderKb, safeTarget)}
              onChange={(e) => onChangeTargetKb(parseInt(e.target.value, 10))}
              className="flex-1 accent-orange-600 cursor-pointer"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="number"
                min={10}
                max={10240}
                value={targetKb}
                onChange={(e) => onChangeTargetKb(Math.max(10, parseInt(e.target.value, 10) || 10))}
                className="w-24 px-2.5 py-1.5 text-sm font-mono font-bold text-[#0a2240] bg-white border border-orange-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 text-right"
              />
              <span className="text-xs font-bold text-slate-600">KB</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const active = Math.round(safeTarget) === preset;
              const text = preset >= 1024 ? `${preset / 1024} MB` : `${preset} KB`;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeTargetKb(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0a2240] text-white shadow-xs'
                      : 'bg-white text-[#0a2240] border border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  {text}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={highClarityLock}
              onChange={(e) => onToggleClarity(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
            />
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>हाई क्वालिटी लॉक:</strong> फोटो व टेक्स्ट धुंधला नहीं होगा, साफ़ और शार्प डाउनलोड होगा।
            </span>
          </label>
        </div>
      ) : (
        <p className="text-xs text-slate-600">
          ऑटो बेस्ट क्वालिटी मोड चालू है—फाइल अधिकतम साफ क्वालिटी में डाउनलोड होगी।
        </p>
      )}
    </div>
  );
}
