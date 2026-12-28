import { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  CheckCircle2,
  Crop,
  Download,
  FileDown,
  FlipHorizontal2,
  Image as ImageIcon,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  UserSquare2,
} from 'lucide-react';
import {
  applySharpenFilter,
  encodeCanvasSmart,
  formatFileBytes,
  ImageOutputMime,
  loadImageElement,
  SmartEncodeResult,
  triggerBlobDownload,
} from '../../lib/toolsEngine';
import { KbAdjusterPanel } from './KbAdjusterPanel';

export type ImageToolId =
  | 'img-compress'
  | 'img-convert'
  | 'img-resize'
  | 'passport-sheet'
  | 'doc-enhance';

interface ImageToolsPanelProps {
  toolId: ImageToolId;
  initialPassportFile?: File | null;
}

export function ImageToolsPanel({ toolId, initialPassportFile }: ImageToolsPanelProps) {
  if (toolId === 'img-compress') return <ImageCompressTool />;
  if (toolId === 'img-convert') return <ImageConvertTool />;
  if (toolId === 'img-resize') return <ImageResizeRotateTool />;
  if (toolId === 'passport-sheet') {
    return <PassportSheetTool initialFile={initialPassportFile} />;
  }
  return <DocumentEnhanceTool />;
}

function ImageResultCompare({
  originalUrl,
  originalBytes,
  result,
  filename,
}: {
  originalUrl: string;
  originalBytes: number;
  result: SmartEncodeResult;
  filename: string;
}) {
  const [outUrl, setOutUrl] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(result.blob);
    setOutUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result.blob]);

  const diffPct =
    originalBytes > 0 ? Math.round(((originalBytes - result.blob.size) / originalBytes) * 100) : 0;

  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-emerald-950">तैयार है! क्वालिटी जांचें और डाउनलोड करें</p>
            <p className="text-xs text-emerald-800">{result.note}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">
            पहले: {formatFileBytes(originalBytes)}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white">
            अब: {formatFileBytes(result.blob.size)}
          </span>
          {diffPct > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-orange-100 text-orange-800">
              -{diffPct}% कम
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500">ओरिजिनल फोटो</p>
          <div className="h-44 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center">
            <img src={originalUrl} alt="ओरिजिनल" className="max-h-full max-w-full object-contain" />
          </div>
        </div>
        <div className="bg-white border border-emerald-300 rounded-xl p-2.5 text-center space-y-1.5">
          <p className="text-[11px] font-bold text-emerald-800">
            नया आउटपुट ({result.width}×{result.height}px)
          </p>
          <div className="h-44 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center">
            {outUrl && (
              <img src={outUrl} alt="नया आउटपुट" className="max-h-full max-w-full object-contain" />
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => triggerBlobDownload(result.blob, filename)}
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-sm transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4" />
        डाउनलोड करें ({formatFileBytes(result.blob.size)})
      </button>
    </div>
  );
}

/* ==================== 1. IMAGE / JPG COMPRESS ==================== */
function ImageCompressTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [format, setFormat] = useState<ImageOutputMime>('image/jpeg');
  const [targetKb, setTargetKb] = useState(50);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SmartEncodeResult | null>(null);

  const onPick = (picked: File | null) => {
    if (!picked) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
    setResult(null);
    const suggest = Math.max(20, Math.min(500, Math.round((picked.size / 1024) * 0.45)));
    setTargetKb(suggest);
  };

  const handleCompress = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await loadImageElement(file);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      const res = await encodeCanvasSmart(canvas, format, {
        enforceTargetKb: true,
        targetKb,
        highClarityLock,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  const ext = format === 'image/webp' ? 'webp' : 'jpg';

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <Minimize2 className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? `${file.name} (${formatFileBytes(file.size)})` : 'कंप्रेस करने के लिए फोटो (JPG/PNG/WebP) चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          20 KB, 50 KB, 100 KB या कोई भी सटीक साइज़ सेट करें—फोटो एकदम साफ़ रहेगी
        </p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0] || null)}
        />
      </label>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <label className="block text-xs font-bold text-slate-700 mb-1.5">डाउनलोड फॉर्मेट</label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFormat('image/jpeg')}
            className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
              format === 'image/jpeg' ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            JPG (सभी सरकारी फॉर्म के लिए बेस्ट)
          </button>
          <button
            type="button"
            onClick={() => setFormat('image/webp')}
            className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
              format === 'image/webp' ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            WebP (सबसे ज़्यादा क्लैरिटी)
          </button>
        </div>
      </div>

      <KbAdjusterPanel
        enforceTargetKb={true}
        onToggleEnforce={() => {}}
        targetKb={targetKb}
        onChangeTargetKb={setTargetKb}
        highClarityLock={highClarityLock}
        onToggleClarity={setHighClarityLock}
        label="फोटो का मनचाहा साइज़ (KB) सेट करें"
        presets={[20, 30, 50, 100, 150, 200, 500]}
        maxSliderKb={1500}
      />

      <button
        type="button"
        disabled={busy || !file}
        onClick={() => void handleCompress()}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
      >
        <Minimize2 className="w-4 h-4" />
        {busy ? 'कंप्रेस हो रहा है...' : `${targetKb} KB में कंप्रेस करें`}
      </button>

      {result && file && (
        <ImageResultCompare
          originalUrl={previewUrl}
          originalBytes={file.size}
          result={result}
          filename={`${file.name.replace(/\.[^.]+$/, '')}_${Math.round(result.achievedKb)}KB.${ext}`}
        />
      )}
    </div>
  );
}

/* ==================== 2. FORMAT CONVERTER ==================== */
function ImageConvertTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [format, setFormat] = useState<ImageOutputMime>('image/jpeg');
  const [enforceTargetKb, setEnforceTargetKb] = useState(true);
  const [targetKb, setTargetKb] = useState(150);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SmartEncodeResult | null>(null);

  const onPick = (picked: File | null) => {
    if (!picked) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
    setResult(null);
  };

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await loadImageElement(file);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      const res = await encodeCanvasSmart(canvas, format, {
        enforceTargetKb: format !== 'image/png' && enforceTargetKb,
        targetKb,
        highClarityLock,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <RefreshCw className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? `${file.name} (${formatFileBytes(file.size)})` : 'कन्वर्ट करने के लिए इमेज चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">JPG ↔ PNG ↔ WebP कन्वर्ट करें व KB साइज़ नियंत्रित करें</p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0] || null)}
        />
      </label>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-2">
        {(
          [
            ['image/jpeg', 'JPG में बदलें'],
            ['image/png', 'PNG में बदलें (HD)'],
            ['image/webp', 'WebP में बदलें'],
          ] as [ImageOutputMime, string][]
        ).map(([mime, label]) => (
          <button
            key={mime}
            type="button"
            onClick={() => {
              setFormat(mime);
              setResult(null);
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
              format === mime ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {format !== 'image/png' && (
        <KbAdjusterPanel
          enforceTargetKb={enforceTargetKb}
          onToggleEnforce={setEnforceTargetKb}
          targetKb={targetKb}
          onChangeTargetKb={setTargetKb}
          highClarityLock={highClarityLock}
          onToggleClarity={setHighClarityLock}
          label="कन्वर्ट होने वाली फाइल का साइज़ (KB) सेट करें"
        />
      )}

      <button
        type="button"
        disabled={busy || !file}
        onClick={() => void handleConvert()}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
      >
        <RefreshCw className="w-4 h-4" />
        {busy ? 'कन्वर्ट हो रहा है...' : `${ext.toUpperCase()} में कन्वर्ट करें`}
      </button>

      {result && file && (
        <ImageResultCompare
          originalUrl={previewUrl}
          originalBytes={file.size}
          result={result}
          filename={`${file.name.replace(/\.[^.]+$/, '')}.${ext}`}
        />
      )}
    </div>
  );
}

/* ==================== 3. RESIZE, ROTATE & FLIP ==================== */
function ImageResizeRotateTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  const [width, setWidth] = useState(413);
  const [height, setHeight] = useState(531);
  const [lockRatio, setLockRatio] = useState(true);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [enforceTargetKb, setEnforceTargetKb] = useState(true);
  const [targetKb, setTargetKb] = useState(50);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SmartEncodeResult | null>(null);

  const onPick = async (picked: File | null) => {
    if (!picked) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(picked);
    const img = await loadImageElement(picked);
    setFile(picked);
    setPreviewUrl(url);
    setOrigW(img.naturalWidth);
    setOrigH(img.naturalHeight);
    setWidth(img.naturalWidth);
    setHeight(img.naturalHeight);
    setRotateDeg(0);
    setFlipH(false);
    setResult(null);
  };

  const applyPreset = (w: number, h: number, kb: number) => {
    setLockRatio(false);
    setWidth(w);
    setHeight(h);
    setTargetKb(kb);
    setEnforceTargetKb(true);
    setResult(null);
  };

  const handleApply = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await loadImageElement(file);
      const w = Math.max(40, Math.round(width));
      const h = Math.max(40, Math.round(height));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((rotateDeg * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, 1);
      const swap = rotateDeg % 180 !== 0;
      const drawW = swap ? h : w;
      const drawH = swap ? w : h;
      // Cover crop neatly so photo never looks squished
      const ratio = Math.max(drawW / img.naturalWidth, drawH / img.naturalHeight);
      const sw = drawW / ratio;
      const sh = drawH / ratio;
      ctx.drawImage(
        img,
        (img.naturalWidth - sw) / 2,
        (img.naturalHeight - sh) / 2,
        sw,
        sh,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );
      ctx.restore();

      const res = await encodeCanvasSmart(canvas, 'image/jpeg', {
        enforceTargetKb,
        targetKb,
        highClarityLock,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <Crop className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? `${file.name} (${origW}×${origH}px)` : 'रिसाइज़ या रोटेट करने के लिए फोटो चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          पासपोर्ट, पैन कार्ड फोटो/साइन और सरकारी एग्जाम प्रीसेट के साथ
        </p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onPick(e.target.files?.[0] || null)}
        />
      </label>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset(413, 531, 50)}
            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-orange-100 text-[#0a2240] rounded-lg cursor-pointer"
          >
            पासपोर्ट (413×531 • 50 KB)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(213, 213, 29)}
            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-orange-100 text-[#0a2240] rounded-lg cursor-pointer"
          >
            पैन फोटो (213×213 • 29 KB)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(400, 200, 29)}
            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-orange-100 text-[#0a2240] rounded-lg cursor-pointer"
          >
            पैन हस्ताक्षर (400×200 • 29 KB)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(350, 450, 40)}
            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-orange-100 text-[#0a2240] rounded-lg cursor-pointer"
          >
            एग्जाम फोटो (350×450 • 40 KB)
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">चौड़ाई (px)</label>
            <input
              type="number"
              value={width}
              onChange={(e) => {
                const v = Math.max(40, parseInt(e.target.value, 10) || 40);
                setWidth(v);
                if (lockRatio && origW > 0) {
                  setHeight(Math.max(40, Math.round((v * origH) / origW)));
                }
              }}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">ऊंचाई (px)</label>
            <input
              type="number"
              value={height}
              onChange={(e) => {
                const v = Math.max(40, parseInt(e.target.value, 10) || 40);
                setHeight(v);
                if (lockRatio && origH > 0) {
                  setWidth(Math.max(40, Math.round((v * origW) / origH)));
                }
              }}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div className="col-span-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRotateDeg((d) => (d + 270) % 360)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              बाएं घुमाएं
            </button>
            <button
              type="button"
              onClick={() => setRotateDeg((d) => (d + 90) % 360)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              दाएं घुमाएं
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl cursor-pointer ${
                flipH ? 'bg-[#0a2240] text-white' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              फ्लिप
            </button>
          </div>
        </div>
      </div>

      <KbAdjusterPanel
        enforceTargetKb={enforceTargetKb}
        onToggleEnforce={setEnforceTargetKb}
        targetKb={targetKb}
        onChangeTargetKb={setTargetKb}
        highClarityLock={highClarityLock}
        onToggleClarity={setHighClarityLock}
        label="डाउनलोड फोटो का साइज़ (KB) एडजस्ट करें"
        presets={[20, 29, 40, 50, 100, 200, 500]}
      />

      <button
        type="button"
        disabled={busy || !file}
        onClick={() => void handleApply()}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
      >
        <Crop className="w-4 h-4" />
        {busy ? 'तैयार हो रहा है...' : 'रिसाइज़ करें व प्रीव्यू देखें'}
      </button>

      {result && file && (
        <ImageResultCompare
          originalUrl={previewUrl}
          originalBytes={file.size}
          result={result}
          filename={`${file.name.replace(/\.[^.]+$/, '')}_${width}x${height}.jpg`}
        />
      )}
    </div>
  );
}

/* ==================== 4. PASSPORT PHOTO SHEET (EXACT 210x297mm, 6/ROW, 1.5mm SIDE MARGIN) ==================== */
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const FIXED_PHOTO_WIDTH_MM = 26; // 2.6 cm
const FIXED_PHOTO_HEIGHT_MM = 34; // 3.4 cm
const PHOTO_ASPECT_H_OVER_W = FIXED_PHOTO_HEIGHT_MM / FIXED_PHOTO_WIDTH_MM;
const PHOTOS_PER_ROW = 6;
const SIDE_MARGIN_MM = 1.5; // Tight 1.5 mm left & right margin only
const TOP_MARGIN_MM = 2;
const SHEET_DPI = 300;
const PX_PER_MM = SHEET_DPI / 25.4;

type SheetFitMode = 'full-width' | 'fixed-size';

function PassportSheetTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [fitMode, setFitMode] = useState<SheetFitMode>('full-width');
  const [rows, setRows] = useState<number>(2); // 2 lines = 12 photos by default
  const [gapMm, setGapMm] = useState<number>(2);
  const [addBorder, setAddBorder] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');
  const [sheetBlob, setSheetBlob] = useState<Blob | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (initialFile) {
      setFile(initialFile);
    }
  }, [initialFile]);

  // Compute exact physical photo dimensions based on mode
  const computedPhotoWMm =
    fitMode === 'full-width'
      ? (A4_WIDTH_MM - SIDE_MARGIN_MM * 2 - gapMm * (PHOTOS_PER_ROW - 1)) / PHOTOS_PER_ROW
      : FIXED_PHOTO_WIDTH_MM;
  const computedPhotoHMm =
    fitMode === 'full-width'
      ? computedPhotoWMm * PHOTO_ASPECT_H_OVER_W
      : FIXED_PHOTO_HEIGHT_MM;

  const computedGapXMm =
    fitMode === 'full-width'
      ? gapMm
      : (A4_WIDTH_MM - SIDE_MARGIN_MM * 2 - PHOTOS_PER_ROW * FIXED_PHOTO_WIDTH_MM) /
        (PHOTOS_PER_ROW - 1);

  const maxRowsForMode = Math.max(
    1,
    Math.floor((A4_HEIGHT_MM - TOP_MARGIN_MM * 2 + gapMm) / (computedPhotoHMm + gapMm))
  );

  // Clamp rows safely if user switches mode or increases gap
  useEffect(() => {
    if (rows > maxRowsForMode) {
      setRows(maxRowsForMode);
    }
  }, [maxRowsForMode, rows]);

  const totalPhotos = rows * PHOTOS_PER_ROW;

  const buildSheet = async (
    pickedFile: File,
    rowCount: number,
    gap: number,
    border: boolean,
    mode: SheetFitMode
  ) => {
    setBusy(true);
    try {
      const img = await loadImageElement(pickedFile);
      const canvasW = Math.round(A4_WIDTH_MM * PX_PER_MM); // 2480 px
      const canvasH = Math.round(A4_HEIGHT_MM * PX_PER_MM); // 3508 px

      const sidePx = Math.round(SIDE_MARGIN_MM * PX_PER_MM);
      const topPx = Math.round(TOP_MARGIN_MM * PX_PER_MM);

      const photoWMm =
        mode === 'full-width'
          ? (A4_WIDTH_MM - SIDE_MARGIN_MM * 2 - gap * (PHOTOS_PER_ROW - 1)) / PHOTOS_PER_ROW
          : FIXED_PHOTO_WIDTH_MM;
      const photoHMm =
        mode === 'full-width' ? photoWMm * PHOTO_ASPECT_H_OVER_W : FIXED_PHOTO_HEIGHT_MM;

      const photoW = Math.round(photoWMm * PX_PER_MM);
      const photoH = Math.round(photoHMm * PX_PER_MM);

      // Horizontal gap spans EXACTLY from left 1.5mm to right 1.5mm edge
      const usableW = canvasW - sidePx * 2;
      const gapX = (usableW - PHOTOS_PER_ROW * photoW) / (PHOTOS_PER_ROW - 1);
      const gapY = Math.round(gap * PX_PER_MM);

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < PHOTOS_PER_ROW; c++) {
          const x = Math.round(sidePx + c * (photoW + gapX));
          const y = Math.round(topPx + r * (photoH + gapY));
          if (y + photoH > canvasH - 1) continue;

          // Cover crop centered slightly higher so head/face is always nicely framed
          const ratio = Math.max(photoW / img.naturalWidth, photoH / img.naturalHeight);
          const sw = photoW / ratio;
          const sh = photoH / ratio;
          const sx = (img.naturalWidth - sw) / 2;
          const sy = Math.max(0, (img.naturalHeight - sh) * 0.22);

          ctx.drawImage(img, sx, sy, sw, sh, x, y, photoW, photoH);
          if (border) {
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x, y, photoW, photoH);
          }
        }
      }

      const jpgBlob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.96)
      );

      // Build exact physical A4 PDF (210mm x 297mm = 595.28 x 841.89 pt)
      const ptPerMm = 72 / 25.4;
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([A4_WIDTH_MM * ptPerMm, A4_HEIGHT_MM * ptPerMm]);
      const embedded = await pdfDoc.embedJpg(await jpgBlob.arrayBuffer());
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: A4_WIDTH_MM * ptPerMm,
        height: A4_HEIGHT_MM * ptPerMm,
      });
      const pdfBytes = await pdfDoc.save();
      const outPdfBlob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });

      setSheetUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(jpgBlob);
      });
      setSheetBlob(jpgBlob);
      setPdfBlob(outPdfBlob);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!file) return;
    const safeRows = Math.min(rows, maxRowsForMode);
    void buildSheet(file, safeRows, gapMm, addBorder, fitMode);
  }, [file, rows, gapMm, addBorder, fitMode, maxRowsForMode]);

  const quickRowOptions = Array.from({ length: maxRowsForMode }, (_, i) => i + 1).filter(
    (r) => r <= 4 || r === 6 || r === maxRowsForMode
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-orange-50/70 border border-orange-200 rounded-2xl p-4 text-center">
        <div>
          <p className="text-[11px] font-semibold text-slate-600">पेज साइज़ (A4)</p>
          <p className="text-sm font-mono font-bold text-[#0a2240]">210 × 297 mm</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-600">हर फोटो का साइज़</p>
          <p className="text-sm font-mono font-bold text-[#0a2240]">
            {(computedPhotoWMm / 10).toFixed(2)} × {(computedPhotoHMm / 10).toFixed(2)} cm
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-600">साइड मार्जिन</p>
          <p className="text-sm font-mono font-bold text-orange-700">1.5 mm (दोनों तरफ)</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-600">कुल फोटो (6/लाइन)</p>
          <p className="text-sm font-mono font-bold text-emerald-800">
            {rows} लाइन = {totalPhotos} फोटो
          </p>
        </div>
      </div>

      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-7 text-center cursor-pointer transition-colors">
        <UserSquare2 className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? file.name : 'पासपोर्ट फोटो अपलोड करें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          साइड में सिर्फ 1.5 mm जगह • पूरी 210×297 mm A4 चौड़ाई पर 6 फोटो प्रति लाइन
        </p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </label>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        {/* Fit mode toggle */}
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-700 mr-1">फिट मोड:</span>
          <button
            type="button"
            onClick={() => setFitMode('full-width')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
              fitMode === 'full-width'
                ? 'bg-[#0a2240] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-orange-100'
            }`}
          >
            फुल चौड़ाई (साइड में 1.5mm, फोटो ~{(
              ((A4_WIDTH_MM - SIDE_MARGIN_MM * 2 - gapMm * (PHOTOS_PER_ROW - 1)) /
                PHOTOS_PER_ROW) /
              10
            ).toFixed(2)} cm)
          </button>
          <button
            type="button"
            onClick={() => setFitMode('fixed-size')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
              fitMode === 'fixed-size'
                ? 'bg-[#0a2240] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-orange-100'
            }`}
          >
            फिक्स 2.6 × 3.4 cm (साइड में 1.5mm)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#0a2240]">
              लाइन जोड़ें या हटाएं (1 लाइन = 6 फोटो • अधिकतम {maxRowsForMode} लाइन)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={rows <= 1}
                onClick={() => setRows((r) => Math.max(1, r - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-[#0a2240] rounded-xl disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
                1 लाइन हटाएं
              </button>
              <span className="px-4 py-2 text-sm font-mono font-bold bg-[#0a2240] text-white rounded-xl">
                {rows} लाइन ({totalPhotos} फोटो)
              </span>
              <button
                type="button"
                disabled={rows >= maxRowsForMode}
                onClick={() => setRows((r) => Math.min(maxRowsForMode, r + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-xl disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                1 लाइन जोड़ें (+6 फोटो)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickRowOptions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRows(r)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                  rows === r
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-orange-100'
                }`}
              >
                {r * 6} फोटो
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-700">
              {fitMode === 'full-width' ? 'फोटो के बीच गैप:' : 'लाइन के बीच गैप:'}
            </span>
            {[1, 2, 3].map((mm) => (
              <button
                key={mm}
                type="button"
                onClick={() => setGapMm(mm)}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  gapMm === mm ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {mm} mm
              </button>
            ))}
            {fitMode === 'fixed-size' && (
              <span className="text-[11px] text-slate-500 ml-1">
                (साइड गैप ऑटो: {computedGapXMm.toFixed(1)} mm)
              </span>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0a2240] cursor-pointer">
            <input
              type="checkbox"
              checked={addBorder}
              onChange={(e) => setAddBorder(e.target.checked)}
              className="w-4 h-4 accent-orange-600"
            />
            कटिंग बॉर्डर लगाएं
          </label>
        </div>
      </div>

      {busy && (
        <div className="text-xs font-bold text-[#0a2240] flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-[#0a2240] border-t-orange-500 rounded-full animate-spin" />
          210×297 mm A4 शीट तैयार हो रही है...
        </div>
      )}

      {sheetBlob && sheetUrl && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-emerald-950">
              A4 प्रिंट शीट तैयार: {rows} लाइन × 6 = {totalPhotos} फोटो (साइड में सिर्फ 1.5 mm जगह)
            </p>
            <span className="text-[11px] font-bold text-emerald-800">
              प्रिंट करते समय &ldquo;Actual Size / 100%&rdquo; चुनें
            </span>
          </div>

          <div className="bg-slate-200/70 border border-slate-300 rounded-xl p-4 flex justify-center">
            <img
              src={sheetUrl}
              alt="210x297mm पासपोर्ट फोटो शीट"
              className="max-h-[540px] w-auto bg-white shadow-lg rounded-sm border border-slate-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {pdfBlob && (
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(
                    pdfBlob,
                    `Passport_A4_210x297mm_${totalPhotos}Photos.pdf`
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-sm cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                प्रिंट A4 PDF डाउनलोड करें ({formatFileBytes(pdfBlob.size)})
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(
                  sheetBlob,
                  `Passport_A4_210x297mm_${totalPhotos}Photos_300DPI.jpg`
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-white border border-slate-300 hover:bg-orange-50 rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4 text-orange-600" />
              HD JPG डाउनलोड करें ({formatFileBytes(sheetBlob.size)})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 5. DOCUMENT CLEANER / ENHANCER ==================== */
function DocumentEnhanceTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [mode, setMode] = useState<'bw' | 'color' | 'white'>('white');
  const [enforceTargetKb, setEnforceTargetKb] = useState(true);
  const [targetKb, setTargetKb] = useState(180);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SmartEncodeResult | null>(null);

  const onPick = (picked: File | null) => {
    if (!picked) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
    setResult(null);
  };

  const handleEnhance = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await loadImageElement(file);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      if (mode === 'bw') {
        ctx.filter = 'grayscale(100%) contrast(170%) brightness(118%)';
      } else if (mode === 'white') {
        ctx.filter = 'contrast(145%) brightness(115%) saturate(110%)';
      } else {
        ctx.filter = 'contrast(125%) brightness(108%) saturate(125%)';
      }
      ctx.drawImage(img, 0, 0);
      ctx.filter = 'none';
      if (canvas.width * canvas.height <= 4_500_000) {
        applySharpenFilter(ctx, canvas.width, canvas.height, 0.35);
      }
      const res = await encodeCanvasSmart(canvas, 'image/jpeg', {
        enforceTargetKb,
        targetKb,
        highClarityLock,
      });
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <Sparkles className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? file.name : 'मोबाइल से खींची गई डॉक्यूमेंट फोटो चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          अंधेरी/परछाई वाली फोटो को एकदम सफ़ेद, साफ़ व प्रिंट-रेडी बनाएं
        </p>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0] || null)}
        />
      </label>

      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-4">
        <button
          type="button"
          onClick={() => setMode('white')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
            mode === 'white' ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          सफ़ेद व साफ़ डॉक्यूमेंट
        </button>
        <button
          type="button"
          onClick={() => setMode('bw')}
          className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
            mode === 'bw' ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          ब्लैक एंड व्हाइट ज़ेरॉक्स
        </button>
        <button
          type="button"
          onClick={() => setMode('color')}
          className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${
            mode === 'color' ? 'bg-[#0a2240] text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          रंगीन शार्प बूस्ट
        </button>
      </div>

      <KbAdjusterPanel
        enforceTargetKb={enforceTargetKb}
        onToggleEnforce={setEnforceTargetKb}
        targetKb={targetKb}
        onChangeTargetKb={setTargetKb}
        highClarityLock={highClarityLock}
        onToggleClarity={setHighClarityLock}
        label="साफ़ डॉक्यूमेंट का साइज़ (KB) एडजस्ट करें"
      />

      <button
        type="button"
        disabled={busy || !file}
        onClick={() => void handleEnhance()}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
      >
        <Sparkles className="w-4 h-4" />
        {busy ? 'साफ़ हो रहा है...' : 'डॉक्यूमेंट साफ़ करें'}
      </button>

      {result && file && (
        <ImageResultCompare
          originalUrl={previewUrl}
          originalBytes={file.size}
          result={result}
          filename={`${file.name.replace(/\.[^.]+$/, '')}_clean.jpg`}
        />
      )}
    </div>
  );
}
