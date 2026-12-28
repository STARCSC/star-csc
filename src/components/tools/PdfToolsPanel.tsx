import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileArchive,
  FileImage,
  FilePlus2,
  Files,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  encodeCanvasSmart,
  formatFileBytes,
  ImageOutputMime,
  loadImageElement,
  openPdfDocument,
  parsePageRanges,
  triggerBlobDownload,
} from '../../lib/toolsEngine';
import { KbAdjusterPanel } from './KbAdjusterPanel';

export type PdfToolId =
  | 'pdf-merge'
  | 'pdf-split'
  | 'jpg-to-pdf'
  | 'pdf-to-jpg'
  | 'pdf-compress';

interface PdfToolsPanelProps {
  toolId: PdfToolId;
}

interface PdfResultInfo {
  blob: Blob;
  filename: string;
  originalBytes: number;
  note: string;
}

export function PdfToolsPanel({ toolId }: PdfToolsPanelProps) {
  if (toolId === 'pdf-merge') return <PdfMergeTool />;
  if (toolId === 'pdf-split') return <PdfSplitTool />;
  if (toolId === 'jpg-to-pdf') return <JpgToPdfTool />;
  if (toolId === 'pdf-to-jpg') return <PdfToJpgTool />;
  return <PdfCompressTool />;
}

function ResultBanner({
  result,
  onReset,
}: {
  result: PdfResultInfo;
  onReset: () => void;
}) {
  const savedPct =
    result.originalBytes > 0
      ? Math.round(((result.originalBytes - result.blob.size) / result.originalBytes) * 100)
      : 0;

  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm sm:text-base font-bold text-emerald-950">
              फाइल सफलतापूर्वक तैयार है!
            </h4>
            <p className="text-xs text-emerald-800 mt-0.5">{result.note}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold">
          {result.originalBytes > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">
              पहले: {formatFileBytes(result.originalBytes)}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white">
            अब: {formatFileBytes(result.blob.size)}
          </span>
          {savedPct > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-orange-100 text-orange-800">
              -{savedPct}% कम
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => triggerBlobDownload(result.blob, result.filename)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-sm transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          डाउनलोड करें ({formatFileBytes(result.blob.size)})
        </button>
        <button
          type="button"
          onClick={onReset}
          className="px-4 py-2.5 text-xs font-bold text-[#0a2240] bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
        >
          दूसरी फाइल चुनें
        </button>
      </div>
    </div>
  );
}

/* ==================== 1. PDF MERGER ==================== */
function PdfMergeTool() {
  const [files, setFiles] = useState<{ id: string; file: File; pages: number | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PdfResultInfo | null>(null);

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setResult(null);
    const added: { id: string; file: File; pages: number | null }[] = [];
    for (const f of Array.from(fileList)) {
      if (!f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf') continue;
      let pages: number | null = null;
      try {
        const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        pages = doc.getPageCount();
      } catch {
        pages = null;
      }
      added.push({ id: `${f.name}-${Date.now()}-${Math.random()}`, file: f, pages });
    }
    if (added.length === 0) {
      setError('कृपया केवल सही PDF फाइल चुनें।');
      return;
    }
    setFiles((prev) => [...prev, ...added]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError('मर्ज करने के लिए कम से कम 2 PDF फाइल जोड़ें।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const merged = await PDFDocument.create();
      let totalSize = 0;
      for (const item of files) {
        totalSize += item.file.size;
        const src = await PDFDocument.load(await item.file.arrayBuffer(), {
          ignoreEncryption: true,
        });
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const filename = `Merged_${files.length}_PDFs.pdf`;
      setResult({
        blob,
        filename,
        originalBytes: totalSize,
        note: `${files.length} PDF फाइलें बिना क्वालिटी घटाए (लॉसलेस) जोड़ दी गई हैं (${merged.getPageCount()} पेज)।`,
      });
    } catch {
      setError('PDF मर्ज करने में समस्या आई। कृपया जांचें कि कोई फाइल पासवर्ड लॉक तो नहीं है।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <Files className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          मर्ज करने के लिए एक या अधिक PDF फाइल चुनें
        </p>
        <p className="text-xs text-slate-500 mt-1">
          क्रम बदलने के लिए नीचे ऊपर/नीचे तीर बटन का उपयोग करें • 100% ओरिजिनल क्वालिटी
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleAddFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#0a2240] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0a2240] truncate">{item.file.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatFileBytes(item.file.size)}
                    {item.pages ? ` · ${item.pages} पेज` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="ऊपर ले जाएं"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === files.length - 1}
                  onClick={() => move(idx, 1)}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="नीचे ले जाएं"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiles((prev) => prev.filter((x) => x.id !== item.id));
                    setResult(null);
                  }}
                  className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  title="हटाएं"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      {result ? (
        <ResultBanner
          result={result}
          onReset={() => {
            setFiles([]);
            setResult(null);
          }}
        />
      ) : (
        <button
          type="button"
          disabled={busy || files.length < 2}
          onClick={() => void handleMerge()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Files className="w-4 h-4" />
          {busy ? 'PDF मर्ज हो रहा है...' : `${files.length || ''} PDF मर्ज करें व डाउनलोड करें`}
        </button>
      )}
    </div>
  );
}

/* ==================== 2. PDF SPLIT ==================== */
function PdfSplitTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<'range' | 'all'>('range');
  const [rangeText, setRangeText] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PdfResultInfo | null>(null);

  const handleSelect = async (picked: File | null) => {
    if (!picked) return;
    setError('');
    setResult(null);
    try {
      const doc = await PDFDocument.load(await picked.arrayBuffer(), { ignoreEncryption: true });
      const count = doc.getPageCount();
      setFile(picked);
      setPageCount(count);
      setRangeText(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setError('यह PDF फाइल खुल नहीं पाई। कृपया सही PDF चुनें।');
    }
  };

  const handleSplit = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const baseName = file.name.replace(/\.pdf$/i, '');

      if (mode === 'all') {
        const zip = new JSZip();
        for (let i = 0; i < src.getPageCount(); i++) {
          const single = await PDFDocument.create();
          const [page] = await single.copyPages(src, [i]);
          single.addPage(page);
          zip.file(`${baseName}_Page_${i + 1}.pdf`, await single.save());
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        setResult({
          blob,
          filename: `${baseName}_All_Pages.zip`,
          originalBytes: file.size,
          note: `सभी ${src.getPageCount()} पेज अलग-अलग PDF बनाकर ZIP में तैयार कर दिए गए हैं।`,
        });
      } else {
        const pages = parsePageRanges(rangeText, src.getPageCount());
        if (pages.length === 0) {
          setError(`कृपया 1 से ${src.getPageCount()} के बीच सही पेज नंबर लिखें (जैसे: 1-2, 4)।`);
          setBusy(false);
          return;
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(
          src,
          pages.map((p) => p - 1)
        );
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        setResult({
          blob,
          filename: `${baseName}_Extracted.pdf`,
          originalBytes: file.size,
          note: `चुने गए पेज (${pages.join(', ')}) बिना क्वालिटी घटाए अलग कर लिए गए हैं।`,
        });
      }
    } catch {
      setError('PDF अलग करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <Scissors className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? `${file.name} (${pageCount} पेज • ${formatFileBytes(file.size)})` : 'PDF फाइल चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          चुने हुए पेज निकालें या हर पेज की अलग PDF (ZIP) बनाएं
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => void handleSelect(e.target.files?.[0] || null)}
        />
      </label>

      {file && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('range')}
              className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                mode === 'range'
                  ? 'bg-[#0a2240] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              चुने हुए पेज निकालें (जैसे 1-3, 5)
            </button>
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                mode === 'all'
                  ? 'bg-[#0a2240] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              सभी {pageCount} पेज अलग-अलग (.ZIP)
            </button>
          </div>

          {mode === 'range' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                पेज नंबर लिखें (कुल {pageCount} पेज)
              </label>
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="जैसे: 1-2, 4"
                className="w-full sm:max-w-xs px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      {result ? (
        <ResultBanner
          result={result}
          onReset={() => {
            setFile(null);
            setResult(null);
          }}
        />
      ) : (
        <button
          type="button"
          disabled={busy || !file}
          onClick={() => void handleSplit()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Scissors className="w-4 h-4" />
          {busy ? 'तैयार हो रहा है...' : 'PDF स्प्लिट करें'}
        </button>
      )}
    </div>
  );
}

/* ==================== 3. JPG/PNG TO PDF (WITH KB ADJUSTER) ==================== */
function JpgToPdfTool() {
  const [images, setImages] = useState<{ id: string; file: File; preview: string }[]>([]);
  const [pageLayout, setPageLayout] = useState<'a4' | 'fit'>('a4');
  const [enforceTargetKb, setEnforceTargetKb] = useState(true);
  const [targetKb, setTargetKb] = useState(300);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<PdfResultInfo | null>(null);

  const handleAdd = (list: FileList | null) => {
    if (!list) return;
    setError('');
    setResult(null);
    const items = Array.from(list)
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
      }));
    if (items.length === 0) {
      setError('कृपया सही इमेज फाइल (JPG/PNG/WebP) चुनें।');
      return;
    }
    setImages((prev) => [...prev, ...items]);
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((x) => x.id !== id);
    });
    setResult(null);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  };

  const handleConvert = async () => {
    if (images.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const pdfDoc = await PDFDocument.create();
      const totalOriginal = images.reduce((s, x) => s + x.file.size, 0);
      // Reserve slight PDF container overhead (~4 KB + 1 KB/page)
      const perPageTargetKb = enforceTargetKb
        ? Math.max(12, (targetKb - 4 - images.length) / images.length)
        : 0;

      for (let i = 0; i < images.length; i++) {
        setProgress(`पेज ${i + 1} / ${images.length} तैयार हो रहा है...`);
        const imgEl = await loadImageElement(images[i].file);
        const canvas = document.createElement('canvas');
        canvas.width = imgEl.naturalWidth;
        canvas.height = imgEl.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(imgEl, 0, 0);

        const encoded = await encodeCanvasSmart(canvas, 'image/jpeg', {
          enforceTargetKb,
          targetKb: perPageTargetKb,
          highClarityLock,
        });
        const jpgBytes = await encoded.blob.arrayBuffer();
        const embedded = await pdfDoc.embedJpg(jpgBytes);

        if (pageLayout === 'a4') {
          const isLandscape = embedded.width > embedded.height;
          const pageW = isLandscape ? 841.89 : 595.28;
          const pageH = isLandscape ? 595.28 : 841.89;
          const margin = 18;
          const maxW = pageW - margin * 2;
          const maxH = pageH - margin * 2;
          const ratio = Math.min(maxW / embedded.width, maxH / embedded.height);
          const drawW = embedded.width * ratio;
          const drawH = embedded.height * ratio;
          const page = pdfDoc.addPage([pageW, pageH]);
          page.drawImage(embedded, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        } else {
          const page = pdfDoc.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width: embedded.width,
            height: embedded.height,
          });
        }
      }

      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      setResult({
        blob,
        filename: images.length === 1 ? `${images[0].file.name.replace(/\.[^.]+$/, '')}.pdf` : `Images_To_PDF_${images.length}.pdf`,
        originalBytes: totalOriginal,
        note: `${images.length} फोटो से हाई-क्लैरिटी ${pageLayout === 'a4' ? 'A4' : 'ओरिजिनल साइज़'} PDF तैयार है।`,
      });
    } catch {
      setError('PDF बनाते समय समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <FilePlus2 className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          JPG, PNG या WebP फोटो चुनें (एक या अनेक)
        </p>
        <p className="text-xs text-slate-500 mt-1">
          कन्वर्ट करने से पहले नीचे से PDF का साइज़ (KB) अपने हिसाब से एडजस्ट करें
        </p>
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleAdd(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div key={img.id} className="bg-white border border-slate-200 rounded-xl p-2 space-y-2">
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100">
                <img src={img.preview} alt={img.file.name} className="w-full h-full object-cover" />
              </div>
              <p className="text-[11px] font-bold text-[#0a2240] truncate">
                {idx + 1}. {img.file.name}
              </p>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono text-slate-500">
                  {formatFileBytes(img.file.size)}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, -1)}
                    className="p-1 rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, 1)}
                    className="p-1 rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    className="p-1 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPageLayout('a4')}
          className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
            pageLayout === 'a4'
              ? 'bg-[#0a2240] text-white'
              : 'bg-white border border-slate-300 text-slate-700'
          }`}
        >
          A4 प्रिंट पेज (ऑटो पोर्ट्रेट/लैंडस्केप)
        </button>
        <button
          type="button"
          onClick={() => setPageLayout('fit')}
          className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
            pageLayout === 'fit'
              ? 'bg-[#0a2240] text-white'
              : 'bg-white border border-slate-300 text-slate-700'
          }`}
        >
          फोटो के ओरिजिनल साइज़ में
        </button>
      </div>

      <KbAdjusterPanel
        enforceTargetKb={enforceTargetKb}
        onToggleEnforce={setEnforceTargetKb}
        targetKb={targetKb}
        onChangeTargetKb={setTargetKb}
        highClarityLock={highClarityLock}
        onToggleClarity={setHighClarityLock}
        label="कन्वर्ट होने वाली कुल PDF का साइज़ (KB) एडजस्ट करें"
        presets={[50, 100, 200, 300, 500, 1024, 2048]}
        maxSliderKb={3000}
      />

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      {result ? (
        <ResultBanner
          result={result}
          onReset={() => {
            images.forEach((i) => URL.revokeObjectURL(i.preview));
            setImages([]);
            setResult(null);
          }}
        />
      ) : (
        <button
          type="button"
          disabled={busy || images.length === 0}
          onClick={() => void handleConvert()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          {busy ? progress || 'PDF बन रहा है...' : 'PDF बनाएं व डाउनलोड करें'}
        </button>
      )}
    </div>
  );
}

/* ==================== 4. PDF TO JPG / PNG / WEBP (WITH KB ADJUSTER) ==================== */
function PdfToJpgTool() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<ImageOutputMime>('image/jpeg');
  const [dpiScale, setDpiScale] = useState<number>(2.5);
  const [enforceTargetKb, setEnforceTargetKb] = useState(false);
  const [targetKb, setTargetKb] = useState(200);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [pagesOut, setPagesOut] = useState<{ pageNum: number; blob: Blob; url: string; name: string }[]>([]);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);

  const clearPreviews = () => {
    pagesOut.forEach((p) => URL.revokeObjectURL(p.url));
    setPagesOut([]);
    setZipBlob(null);
  };

  const handleConvert = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    clearPreviews();
    try {
      const pdf = await openPdfDocument(await file.arrayBuffer());
      const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
      const base = file.name.replace(/\.pdf$/i, '');
      const zip = new JSZip();
      const list: { pageNum: number; blob: Blob; url: string; name: string }[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(`पेज ${i} / ${pdf.numPages} रेंडर हो रहा है...`);
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: dpiScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

        const enc = await encodeCanvasSmart(canvas, format, {
          enforceTargetKb: format !== 'image/png' && enforceTargetKb,
          targetKb,
          highClarityLock,
        });
        const name = `${base}_Page_${i}.${ext}`;
        zip.file(name, enc.blob);
        list.push({
          pageNum: i,
          blob: enc.blob,
          url: URL.createObjectURL(enc.blob),
          name,
        });
      }

      setPagesOut(list);
      if (list.length > 1) {
        setZipBlob(await zip.generateAsync({ type: 'blob' }));
      }
    } catch {
      setError('PDF से इमेज बनाते समय समस्या आई। कृपया जांचें कि फाइल पासवर्ड लॉक तो नहीं है।');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <FileImage className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file ? `${file.name} (${formatFileBytes(file.size)})` : 'इमेज में बदलने के लिए PDF चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          अल्ट्रा-शार्प HD JPG / PNG / WebP • अलग-अलग पेज या पूरा ZIP डाउनलोड करें
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            clearPreviews();
            setFile(e.target.files?.[0] || null);
          }}
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-slate-200 rounded-2xl p-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">आउटपुट फॉर्मेट</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ImageOutputMime)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl"
          >
            <option value="image/jpeg">JPG (सटीक KB कंट्रोल के साथ बेस्ट)</option>
            <option value="image/webp">WebP (छोटा साइज़ + शार्प क्वालिटी)</option>
            <option value="image/png">PNG (लॉसलेस सुपर शार्प)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">क्लैरिटी / DPI स्तर</label>
          <select
            value={dpiScale}
            onChange={(e) => setDpiScale(parseFloat(e.target.value))}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl"
          >
            <option value={1.75}>स्टैंडर्ड (150 DPI)</option>
            <option value={2.5}>हाई क्वालिटी (220 DPI — अनुशंसित)</option>
            <option value={3.2}>अल्ट्रा HD (300 DPI प्रिंट रेडी)</option>
          </select>
        </div>
      </div>

      {format !== 'image/png' && (
        <KbAdjusterPanel
          enforceTargetKb={enforceTargetKb}
          onToggleEnforce={setEnforceTargetKb}
          targetKb={targetKb}
          onChangeTargetKb={setTargetKb}
          highClarityLock={highClarityLock}
          onToggleClarity={setHighClarityLock}
          label="हर पेज की इमेज का साइज़ (KB) एडजस्ट करें"
          presets={[50, 100, 150, 200, 300, 500, 1024]}
        />
      )}

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      <button
        type="button"
        disabled={busy || !file}
        onClick={() => void handleConvert()}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
      >
        <Upload className="w-4 h-4" />
        {busy ? progress || 'कन्वर्ट हो रहा है...' : 'PDF को इमेज में बदलें'}
      </button>

      {pagesOut.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
            <p className="text-sm font-bold text-emerald-950">
              {pagesOut.length} पेज HD इमेज में बदल दिए गए हैं!
            </p>
            {zipBlob && (
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(
                    zipBlob,
                    `${file?.name.replace(/\.pdf$/i, '') || 'PDF'}_Images.zip`
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl cursor-pointer"
              >
                <Download className="w-4 h-4" />
                सभी पेज डाउनलोड (.ZIP • {formatFileBytes(zipBlob.size)})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pagesOut.map((p) => (
              <div key={p.pageNum} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                  <img src={p.url} alt={`पेज ${p.pageNum}`} className="w-full h-full object-contain" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0a2240]">
                    पेज {p.pageNum}{' '}
                    <span className="font-mono text-slate-500">({formatFileBytes(p.blob.size)})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(p.blob, p.name)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    डाउनलोड
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 5. PDF COMPRESS (EXACT TARGET KB + HIGH CLARITY) ==================== */
function PdfCompressTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [targetKb, setTargetKb] = useState(200);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<PdfResultInfo | null>(null);

  const handleSelect = async (picked: File | null) => {
    if (!picked) return;
    setError('');
    setResult(null);
    setFile(picked);
    try {
      const pdf = await openPdfDocument(await picked.arrayBuffer());
      setPageCount(pdf.numPages);
      const suggested = Math.max(50, Math.min(1000, Math.round((picked.size / 1024) * 0.45)));
      setTargetKb(suggested);
    } catch {
      setPageCount(0);
      setError('PDF फाइल पढ़ने में समस्या आई।');
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const pdf = await openPdfDocument(await file.arrayBuffer());
      const outDoc = await PDFDocument.create();
      const totalPages = pdf.numPages;
      // Reserve ~4 KB PDF overhead + ~1.5 KB per page for xref/dictionary metadata
      const availableKb = Math.max(12 * totalPages, targetKb - 4 - totalPages * 1.5);
      const perPageKb = availableKb / totalPages;
      const renderScale = perPageKb < 45 ? 1.5 : perPageKb < 110 ? 2.0 : 2.4;

      for (let i = 1; i <= totalPages; i++) {
        setProgress(`पेज ${i} / ${totalPages} को साफ़ क्वालिटी में कंप्रेस किया जा रहा है...`);
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

        const enc = await encodeCanvasSmart(canvas, 'image/jpeg', {
          enforceTargetKb: true,
          targetKb: perPageKb,
          highClarityLock,
        });

        const embedded = await outDoc.embedJpg(await enc.blob.arrayBuffer());
        const baseVp = page.getViewport({ scale: 1 });
        const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: baseVp.width,
          height: baseVp.height,
        });
      }

      const bytes = await outDoc.save({ useObjectStreams: true });
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const outName = file.name.replace(/\.pdf$/i, '') + `_compressed_${Math.round(blob.size / 1024)}KB.pdf`;
      setResult({
        blob,
        filename: outName,
        originalBytes: file.size,
        note: `टारगेट: ${targetKb} KB • प्राप्त साइज़: ${formatFileBytes(blob.size)} (${totalPages} पेज • हाई-क्लैरिटी मोड)।`,
      });
    } catch {
      setError('PDF कंप्रेस करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div className="space-y-5">
      <label className="block border-2 border-dashed border-slate-300 hover:border-orange-500 bg-slate-50 hover:bg-orange-50/40 rounded-2xl p-8 text-center cursor-pointer transition-colors">
        <FileArchive className="w-10 h-10 text-orange-600 mx-auto mb-2.5" />
        <p className="text-sm sm:text-base font-bold text-[#0a2240]">
          {file
            ? `${file.name} (${formatFileBytes(file.size)}${pageCount ? ` • ${pageCount} पेज` : ''})`
            : 'कंप्रेस करने के लिए PDF फाइल चुनें'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          कंप्रेस करने से पहले अपना मनचाहा साइज़ (KB) चुनें—टेक्स्ट एकदम साफ़ रहेगा
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => void handleSelect(e.target.files?.[0] || null)}
        />
      </label>

      <KbAdjusterPanel
        enforceTargetKb={true}
        onToggleEnforce={() => {}}
        targetKb={targetKb}
        onChangeTargetKb={setTargetKb}
        highClarityLock={highClarityLock}
        onToggleClarity={setHighClarityLock}
        label="कंप्रेस होने के बाद PDF का साइज़ (KB) सेट करें"
        presets={[50, 100, 150, 200, 300, 500, 1024]}
        maxSliderKb={2500}
      />

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      {result ? (
        <ResultBanner
          result={result}
          onReset={() => {
            setFile(null);
            setPageCount(0);
            setResult(null);
          }}
        />
      ) : (
        <button
          type="button"
          disabled={busy || !file}
          onClick={() => void handleCompress()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-50 transition-colors cursor-pointer"
        >
          <FileArchive className="w-4 h-4" />
          {busy ? progress || 'कंप्रेस हो रहा है...' : `${targetKb} KB में PDF कंप्रेस करें`}
        </button>
      )}
    </div>
  );
}
