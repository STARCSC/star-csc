import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { FIELD_LIMITS, TrackingFileItem } from '../../types';
import {
  deleteTrackingFileAdmin,
  fetchTrackingFiles,
  formatFileSize,
  PreparedTrackingFile,
  prepareTrackingFile,
  uploadTrackingFileAdmin,
} from '../../services/firestoreService';

const LABEL_PRESETS = [
  'प्रमाण पत्र',
  'स्वीकृति स्लिप',
  'आवेदन रसीद',
  'भुगतान स्लिप',
  'अन्य दस्तावेज़',
];

function isSafeDataUrl(url?: string): url is string {
  return Boolean(url && /^data:(application\/pdf|image\/jpeg|image\/png|image\/webp);base64,/i.test(url));
}

function isSafeHttpsUrl(url?: string): url is string {
  return Boolean(url && /^https:\/\//i.test(url.trim()));
}

function getSafeFileHref(item: TrackingFileItem): { href: string; isExternal: boolean } {
  if (isSafeHttpsUrl(item.downloadUrl)) {
    return { href: item.downloadUrl, isExternal: true };
  }
  if (isSafeDataUrl(item.dataUrl)) {
    return { href: item.dataUrl, isExternal: false };
  }
  return { href: '', isExternal: false };
}

interface ManageProps {
  trackingCode: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function TrackingFilesPanel({ trackingCode, onToast }: ManageProps) {
  const [files, setFiles] = useState<TrackingFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [stageText, setStageText] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [labelPreset, setLabelPreset] = useState(LABEL_PRESETS[0]);
  const [customLabel, setCustomLabel] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchTrackingFiles(trackingCode);
      setFiles(list);
    } finally {
      setLoading(false);
    }
  }, [trackingCode]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (files.length >= FIELD_LIMITS.trackingFileMaxCount) {
      onToast(`अधिकतम ${FIELD_LIMITS.trackingFileMaxCount} फ़ाइलें ही अपलोड की जा सकती हैं।`, 'error');
      return;
    }

    const chosenLabel =
      labelPreset === 'अन्य दस्तावेज़'
        ? customLabel.trim() || 'अन्य दस्तावेज़'
        : labelPreset;

    setUploading(true);
    setUploadProgress(null);
    setStageText('फ़ाइल तैयार हो रही है...');
    try {
      const prepared = await prepareTrackingFile(file, chosenLabel, (pct, stage) => {
        setUploadProgress(pct);
        setStageText(stage);
      });
      setStageText(prepared.useStorage ? 'अपलोड हो रहा है...' : 'सीधे सेव हो रहा है...');
      if (prepared.useStorage) setUploadProgress(0);
      const uploaded = await uploadTrackingFileAdmin(trackingCode, prepared, (pct) => {
        setUploadProgress(pct);
        setStageText(`अपलोड हो रहा है... ${pct}%`);
      });
      setFiles((prev) => [...prev, uploaded]);
      setCustomLabel('');
      if (prepared.wasCompressed && prepared.originalSizeBytes) {
        onToast(
          `"${uploaded.label}" अपलोड हो गया (${formatFileSize(prepared.originalSizeBytes)} → ${formatFileSize(uploaded.sizeBytes)} में ऑटो-कंप्रेस हुआ)!`
        );
      } else {
        onToast(`"${uploaded.label}" अपलोड हो गया और ग्राहक के ट्रैक पेज पर उपलब्ध है।`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'फ़ाइल अपलोड नहीं हो सकी।', 'error');
    } finally {
      setUploading(false);
      setUploadProgress(null);
      setStageText('');
    }
  };

  const handleDelete = async (fileId: string) => {
    if (deletingId !== fileId) {
      setDeletingId(fileId);
      return;
    }
    try {
      await deleteTrackingFileAdmin(trackingCode, fileId);
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
      setDeletingId(null);
      onToast('फ़ाइल हटा दी गई।');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'फ़ाइल हटाई नहीं जा सकी।', 'error');
    }
  };

  return (
    <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#0a2240] flex items-center gap-1.5">
            <UploadCloud className="w-4 h-4 text-sky-700" />
            प्रमाण पत्र / स्लिप / दस्तावेज़ अपलोड करें ({files.length}/{FIELD_LIMITS.trackingFileMaxCount})
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            PDF (70 MB तक) या JPG/PNG/WEBP चुनें — बड़ी फ़ाइल अपने-आप ~500 KB में कंप्रेस होकर सीधे अपलोड हो जाएगी।
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={labelPreset}
          onChange={(e) => setLabelPreset(e.target.value)}
          aria-label="दस्तावेज़ का प्रकार"
          className="px-3 py-2 text-xs font-semibold bg-white border border-sky-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25"
        >
          {LABEL_PRESETS.map((lbl) => (
            <option key={lbl} value={lbl}>
              {lbl}
            </option>
          ))}
        </select>

        {labelPreset === 'अन्य दस्तावेज़' && (
          <input
            type="text"
            maxLength={FIELD_LIMITS.trackingFileLabelMax}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="दस्तावेज़ का नाम लिखें"
            className="px-3 py-2 text-xs bg-white border border-sky-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25"
          />
        )}

        <div className={labelPreset === 'अन्य दस्तावेज़' ? 'sm:col-span-2' : ''}>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={handlePickFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || files.length >= FIELD_LIMITS.trackingFileMaxCount}
            onClick={() => inputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-white bg-sky-700 rounded-lg hover:bg-[#0a2240] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {stageText || (uploadProgress !== null ? `प्रोसेसिंग... ${uploadProgress}%` : 'अपलोड हो रहा है...')}
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                फ़ाइल चुनें व अपलोड करें
              </>
            )}
          </button>
        </div>
      </div>

      {uploading && uploadProgress !== null && (
        <div className="space-y-1">
          <div className="w-full h-2 bg-sky-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-700 transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="text-[11px] font-semibold text-sky-800 text-right font-mono">
            {uploadProgress}% पूर्ण
          </p>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          अपलोड की गई फ़ाइलें लोड हो रही हैं...
        </p>
      ) : files.length === 0 ? (
        <p className="text-xs text-slate-500">अभी कोई प्रमाण पत्र या स्लिप अपलोड नहीं की गई है।</p>
      ) : (
        <ul className="space-y-2">
          {files.map((item) => {
            const isPdf = item.mimeType === 'application/pdf';
            const { href: safeUrl, isExternal } = getSafeFileHref(item);
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 bg-white border border-sky-200 rounded-lg px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isPdf ? (
                    <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0a2240] truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {item.fileName} · {formatFileSize(item.sizeBytes)}
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 shrink-0">
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      download={isExternal ? undefined : item.fileName}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                      title="डाउनलोड करें"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    onBlur={() => setDeletingId(null)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                      deletingId === item.id
                        ? 'bg-rose-600 text-white'
                        : 'text-rose-600 hover:bg-rose-50'
                    }`}
                    title="फ़ाइल हटाएं"
                  >
                    {deletingId === item.id ? 'पक्का?' : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface QueueProps {
  queuedFiles: PreparedTrackingFile[];
  onChange: (next: PreparedTrackingFile[]) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function TrackingFilesQueuePicker({ queuedFiles, onChange, onToast }: QueueProps) {
  const [labelPreset, setLabelPreset] = useState(LABEL_PRESETS[0]);
  const [customLabel, setCustomLabel] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [prepProgress, setPrepProgress] = useState<number | null>(null);
  const [prepStage, setPrepStage] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (queuedFiles.length >= FIELD_LIMITS.trackingFileMaxCount) {
      onToast(`अधिकतम ${FIELD_LIMITS.trackingFileMaxCount} फ़ाइलें ही जोड़ी जा सकती हैं।`, 'error');
      return;
    }

    const chosenLabel =
      labelPreset === 'अन्य दस्तावेज़'
        ? customLabel.trim() || 'अन्य दस्तावेज़'
        : labelPreset;

    setPreparing(true);
    setPrepProgress(null);
    setPrepStage('फ़ाइल तैयार हो रही है...');
    try {
      const prepared = await prepareTrackingFile(file, chosenLabel, (pct, stage) => {
        setPrepProgress(pct);
        setPrepStage(stage);
      });
      onChange([...queuedFiles, prepared]);
      setCustomLabel('');
      if (prepared.wasCompressed && prepared.originalSizeBytes) {
        onToast(
          `फ़ाइल तैयार: ${formatFileSize(prepared.originalSizeBytes)} → ${formatFileSize(prepared.sizeBytes)} में ऑटो-कंप्रेस हो गई!`
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'फ़ाइल जोड़ी नहीं जा सकी।', 'error');
    } finally {
      setPreparing(false);
      setPrepProgress(null);
      setPrepStage('');
    }
  };

  return (
    <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl space-y-3">
      <div>
        <p className="text-xs font-bold text-[#0a2240] flex items-center gap-1.5">
          <UploadCloud className="w-4 h-4 text-sky-700" />
          प्रमाण पत्र / स्लिप अपलोड करें (वैकल्पिक, {queuedFiles.length}/{FIELD_LIMITS.trackingFileMaxCount})
        </p>
        <p className="text-[11px] text-slate-600 mt-0.5">
          PDF (70 MB तक) या JPG/PNG/WEBP जोड़ें — बड़ी फ़ाइल अपने-आप ~500 KB में कंप्रेस होकर सीधे सेव हो जाएगी।
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={labelPreset}
          onChange={(e) => setLabelPreset(e.target.value)}
          aria-label="दस्तावेज़ का प्रकार"
          className="px-3 py-2 text-xs font-semibold bg-white border border-sky-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25"
        >
          {LABEL_PRESETS.map((lbl) => (
            <option key={lbl} value={lbl}>
              {lbl}
            </option>
          ))}
        </select>

        {labelPreset === 'अन्य दस्तावेज़' && (
          <input
            type="text"
            maxLength={FIELD_LIMITS.trackingFileLabelMax}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="दस्तावेज़ का नाम लिखें"
            className="px-3 py-2 text-xs bg-white border border-sky-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/25"
          />
        )}

        <div className={labelPreset === 'अन्य दस्तावेज़' ? 'sm:col-span-2' : ''}>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={handlePickFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={preparing || queuedFiles.length >= FIELD_LIMITS.trackingFileMaxCount}
            onClick={() => inputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-white bg-sky-700 rounded-lg hover:bg-[#0a2240] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {preparing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {prepStage || 'तैयार हो रही है...'}
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                प्रमाण पत्र / स्लिप चुनें
              </>
            )}
          </button>
        </div>
      </div>

      {preparing && prepProgress !== null && (
        <div className="space-y-1">
          <div className="w-full h-2 bg-sky-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-700 transition-all duration-200"
              style={{ width: `${prepProgress}%` }}
            />
          </div>
          <p className="text-[11px] font-semibold text-sky-800 text-right font-mono">
            {prepProgress}% पूर्ण
          </p>
        </div>
      )}

      {queuedFiles.length > 0 && (
        <ul className="space-y-1.5">
          {queuedFiles.map((item, idx) => (
            <li
              key={`${item.fileName}-${idx}`}
              className="flex items-center justify-between gap-2 bg-white border border-sky-200 rounded-lg px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.mimeType === 'application/pdf' ? (
                  <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0a2240] truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {item.fileName} · {formatFileSize(item.sizeBytes)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(queuedFiles.filter((_, i) => i !== idx))}
                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                title="सूची से हटाएं"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
