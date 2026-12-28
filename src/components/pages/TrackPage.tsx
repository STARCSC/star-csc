import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Phone,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildDefaultTrackingSteps,
  FIELD_LIMITS,
  INQUIRY_STATUS_META,
  ServiceItem,
  SiteSettings,
  TrackingFileItem,
  TrackingStatus,
} from '../../types';
import {
  fetchTrackingFiles,
  formatFileSize,
  lookupTrackingByPhone,
  lookupTrackingStatus,
  normalizeDigits,
  normalizeReferenceNumber,
  sanitizeIndianPhone,
} from '../../services/firestoreService';
import { downloadPaymentSlipHtml } from '../../lib/paymentSlip';
import { RobotCaptcha } from '../RobotCaptcha';



function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function isSafeDataUrl(url?: string): url is string {
  return Boolean(
    url && /^data:(application\/pdf|image\/jpeg|image\/png|image\/webp);base64,/i.test(url)
  );
}

interface TrackPageProps {
  settings: SiteSettings;
  services: ServiceItem[];
  initialCode?: string;
  onBackHome: () => void;
  onGoToContact: () => void;
}

export function TrackPage({
  settings,
  services,
  initialCode = '',
  onBackHome,
  onGoToContact,
}: TrackPageProps) {
  const captchaRequired = settings.requireTrackingOtp !== false;

  const [trackMode, setTrackMode] = useState<'code' | 'phone'>('code');
  const [trackInput, setTrackInput] = useState(initialCode);
  const [phoneInput, setPhoneInput] = useState('');
  const [selectedService, setSelectedService] = useState('');
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0);

  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<TrackingStatus | null | undefined>(undefined);
  const [phoneResults, setPhoneResults] = useState<TrackingStatus[] | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<TrackingFileItem[]>([]);
  const [previewFile, setPreviewFile] = useState<TrackingFileItem | null>(null);

  useEffect(() => {
    if (initialCode) {
      setTrackMode('code');
      setTrackInput(initialCode);
    }
  }, [initialCode]);

  const switchMode = (nextMode: 'code' | 'phone') => {
    if (nextMode === trackMode) return;
    setTrackMode(nextMode);
    setTrackError('');
    setTrackResult(undefined);
    setPhoneResults(null);
    setUploadedFiles([]);
    setPreviewFile(null);
  };

  const selectPhoneResult = async (item: TrackingStatus) => {
    setTrackResult(item);
    setPreviewFile(null);
    setUploadedFiles([]);
    const files = await fetchTrackingFiles(item.trackingCode);
    setUploadedFiles(files);
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(undefined);
    setPhoneResults(null);
    setUploadedFiles([]);
    setPreviewFile(null);

    if (trackMode === 'phone') {
      const cleanPhone = sanitizeIndianPhone(phoneInput);
      if (!FIELD_LIMITS.customerPhoneRegex.test(cleanPhone)) {
        setTrackError('कृपया 10 अंकों का सही मोबाइल नंबर डालें।');
        return;
      }

      if (captchaRequired && !captchaVerified) {
        setTrackError('कृपया आगे बढ़ने से पहले "मैं रोबोट नहीं हूँ" (Captcha) सत्यापन पूरा करें।');
        return;
      }

      setTrackLoading(true);
      try {
        const list = await lookupTrackingByPhone(cleanPhone);
        const filtered = selectedService.trim()
          ? list.filter(
              (item) =>
                item.serviceName.trim().toLowerCase() === selectedService.trim().toLowerCase()
            )
          : list;

        setPhoneResults(filtered);
        if (filtered.length > 0) {
          setTrackResult(filtered[0]);
          const files = await fetchTrackingFiles(filtered[0].trackingCode);
          setUploadedFiles(files);
        } else {
          setTrackResult(null);
        }

        if (captchaRequired) {
          setCaptchaVerified(false);
          setCaptchaResetSignal((n) => n + 1);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('offline') || msg.includes('network')) {
          setTrackError('इंटरनेट कनेक्शन कमजोर या बंद है। कृपया नेटवर्क जांचकर दोबारा प्रयास करें।');
        } else {
          setTrackError('मोबाइल नंबर से स्थिति खोजने में समस्या आई। कृपया पुनः प्रयास करें।');
        }
      } finally {
        setTrackLoading(false);
      }
      return;
    }

    const normalized = normalizeReferenceNumber(trackInput);
    if (!normalized || !FIELD_LIMITS.trackingCodeRegex.test(normalized)) {
      setTrackError(
        'कृपया सही आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या डालें (कम से कम 3 अक्षर/अंक)।'
      );
      return;
    }

    if (captchaRequired && !captchaVerified) {
      setTrackError('कृपया आगे बढ़ने से पहले "मैं रोबोट नहीं हूँ" (Captcha) सत्यापन पूरा करें।');
      return;
    }

    setTrackLoading(true);
    try {
      const result = await lookupTrackingStatus(normalized);
      if (result && selectedService.trim()) {
        const expected = selectedService.trim().toLowerCase();
        const actual = result.serviceName.trim().toLowerCase();
        if (expected !== actual) {
          setTrackResult(undefined);
          setTrackError(
            `यह संख्या चुनी हुई सेवा ("${selectedService}") से मेल नहीं खाती। कृपया सही सेवा चुनें या "सभी सेवाएं" विकल्प चुनें।`
          );
          return;
        }
      }
      setTrackResult(result);
      if (result) {
        const files = await fetchTrackingFiles(result.trackingCode);
        setUploadedFiles(files);
      }
      if (captchaRequired) {
        setCaptchaVerified(false);
        setCaptchaResetSignal((n) => n + 1);
      }
    } catch {
      setTrackError(
        'सही आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या डालें (कम से कम 3 अक्षर/अंक)।'
      );
    } finally {
      setTrackLoading(false);
    }
  };

  const handleDownloadApprovalSlip = (item: TrackingStatus) => {
    const safeShop = escapeHtml(settings.shopName);
    const safeAddr = escapeHtml(`${settings.address}, ${settings.cityDistrict}`);
    const safePhone = escapeHtml(settings.phone);
    const safeEmail = escapeHtml(settings.email);
    const safeCode = escapeHtml(item.trackingCode);
    const safeApplicant = item.customerName ? escapeHtml(item.customerName) : '';
    const safeService = escapeHtml(item.serviceName);
    const safeStatus = escapeHtml(INQUIRY_STATUS_META[item.status].label);
    const safeNote = escapeHtml(item.publicNote || 'आपका आवेदन केंद्र द्वारा स्वीकृत कर दिया गया है।');
    const safeDate = escapeHtml(
      new Date().toLocaleDateString('hi-IN', { day: '2-digit', month: 'long', year: 'numeric' })
    );

    const html = `<!doctype html>
<html lang="hi">
<head>
<meta charset="UTF-8" />
<title>स्वीकृति स्लिप - ${safeCode}</title>
<style>
  body { font-family: "Noto Sans Devanagari", Arial, sans-serif; background: #f1f5f9; color: #0f172a; margin: 0; padding: 32px; }
  .card { max-width: 680px; margin: 0 auto; background: #ffffff; border: 2px solid #0a2240; border-top: 8px solid #f97316; border-radius: 12px; overflow: hidden; }
  .header { background: #0a2240; color: #ffffff; padding: 24px 28px; }
  .header h1 { margin: 0; font-size: 24px; }
  .header p { margin: 6px 0 0; font-size: 13px; color: #fdba74; }
  .body { padding: 28px; }
  .badge { display: inline-block; background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; padding: 6px 14px; border-radius: 6px; font-weight: bold; font-size: 14px; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  td { padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
  td.label { color: #475569; font-weight: bold; width: 42%; }
  .note { margin-top: 20px; padding: 14px 16px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; font-size: 14px; }
  .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 28px; font-size: 12px; color: #475569; text-align: center; }
  @media print { body { background: #fff; padding: 0; } }
</style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>${safeShop}</h1>
      <p>आवेदन स्वीकृति स्लिप (Application Approval Slip)</p>
    </div>
    <div class="body">
      <div class="badge">स्थिति: ${safeStatus}</div>
      <table>
        <tr><td class="label">आवेदन / पावती / सेवा अनुरोध संख्या</td><td><strong>${safeCode}</strong></td></tr>
        ${safeApplicant ? `<tr><td class="label">आवेदक का नाम</td><td><strong>${safeApplicant}</strong></td></tr>` : ''}
        <tr><td class="label">सेवा का नाम</td><td>${safeService}</td></tr>
        <tr><td class="label">जारी दिनांक</td><td>${safeDate}</td></tr>
      </table>
      <div class="note">
        <strong>केंद्र संदेश:</strong><br/>${safeNote}
      </div>
    </div>
    <div class="footer">
      ${safeAddr} | मोबाइल: ${safePhone} | ईमेल: ${safeEmail}<br/>
      यह डिजिटल स्वीकृति स्लिप आपके आवेदन के ऑनलाइन सत्यापन के लिए जारी की गई है। प्रिंट करने के लिए Ctrl+P दबाएं।
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${item.trackingCode}-Approval-Slip.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };



  return (
    <div>
      {/* Page Banner */}
      <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
        />
        <div className="relative max-w-7xl mx-auto">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-300 hover:text-orange-200 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            होम पेज पर वापस जाएं
          </button>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-0.5 w-10 bg-orange-500" />
            <span className="text-xs font-bold text-orange-400 tracking-wider">लाइव स्टेटस</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white">
            आवेदन की स्थिति ट्रैक करें
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
            अपनी आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या या रजिस्टर्ड मोबाइल नंबर डालकर तुरंत स्टेटस, भुगतान स्लिप और प्रमाण पत्र देखें।
          </p>
        </div>
      </section>

      {/* Tracking Form + Process Steps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 bg-white text-slate-900 rounded-2xl shadow-lg border border-slate-200 border-t-4 border-t-orange-500 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0a2240]">
                {trackMode === 'code'
                  ? 'आवेदन / पावती / सेवा अनुरोध संख्या से खोजें'
                  : 'मोबाइल नंबर से आवेदन खोजें'}
              </h2>
              {captchaRequired && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  कैप्चा सुरक्षा
                </span>
              )}
            </div>

            {/* Dual Tracking Mode Switcher */}
            <div
              role="tablist"
              aria-label="ट्रैकिंग का तरीका चुनें"
              className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200 mb-5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={trackMode === 'code'}
                onClick={() => switchMode('code')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                  trackMode === 'code'
                    ? 'bg-[#0a2240] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70 hover:text-[#0a2240]'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>आवेदन संख्या से</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={trackMode === 'phone'}
                onClick={() => switchMode('phone')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                  trackMode === 'phone'
                    ? 'bg-[#0a2240] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70 hover:text-[#0a2240]'
                }`}
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>मोबाइल नंबर से</span>
              </button>
            </div>

            <p className="text-sm text-slate-600 mb-5">
              {trackMode === 'code' ? (
                <>
                  अपनी पावती रसीद या सेवा अनुरोध पर लिखी संख्या डालें (उदाहरण:{' '}
                  <span className="font-mono font-semibold text-[#0a2240]">UP-2026-00123</span> या{' '}
                  <span className="font-mono font-semibold text-[#0a2240]">JSK-AB12CD</span>)।
                </>
              ) : (
                <>
                  आवेदन कराते समय दिया गया अपना <strong className="text-[#0a2240]">10 अंकों का मोबाइल नंबर</strong> डालें — उस नंबर से जुड़े सभी आवेदनों की स्थिति दिख जाएगी।
                </>
              )}
            </p>

            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label
                  htmlFor="track-service-select"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  सेवा चुनें (वैकल्पिक)
                </label>
                  <select
                    id="track-service-select"
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
                    className="w-full px-4 py-3 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
                  >
                  <option value="">सभी सेवाएं (स्वचालित पहचान)</option>
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.title}>
                      {svc.title}
                    </option>
                  ))}
                  <option value="अन्य सेवा / सामान्य पूछताछ">अन्य सेवा / सामान्य पूछताछ</option>
                </select>
              </div>

              {trackMode === 'code' ? (
                <div>
                  <label
                    htmlFor="track-reference-input"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या *
                  </label>
                  <input
                    id="track-reference-input"
                    type="text"
                    required
                    enterKeyHint="search"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value.toUpperCase())}
                    placeholder="आवेदन / पावती / सेवा अनुरोध संख्या डालें"
                    maxLength={40}
                    className="w-full px-4 py-3 text-base sm:text-sm font-mono uppercase bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="track-phone-input"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    मोबाइल नंबर (10 अंक) *
                  </label>
                  <input
                    id="track-phone-input"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="search"
                    required
                    value={phoneInput}
                    onChange={(e) =>
                      setPhoneInput(normalizeDigits(e.target.value).replace(/[^0-9+\s-]/g, ''))
                    }
                    placeholder="जैसे: 9876543210"
                    maxLength={16}
                    className="w-full px-4 py-3 text-base sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
                  />
                </div>
              )}

              {captchaRequired && (
                <RobotCaptcha
                  verified={captchaVerified}
                  onChange={(ok) => {
                    setCaptchaVerified(ok);
                    if (ok && trackError) setTrackError('');
                  }}
                  resetSignal={captchaResetSignal}
                />
              )}

              <button
                type="submit"
                disabled={trackLoading}
                className="w-full sm:w-auto px-7 py-3 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {trackLoading
                  ? 'जांच जारी...'
                  : trackMode === 'phone'
                    ? 'मोबाइल नंबर से स्टेटस देखें'
                    : 'स्टेटस देखें'}
              </button>
            </form>

            {trackError && (
              <p
                className="mt-4 text-xs sm:text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5"
                role="alert"
              >
                {trackError}
              </p>
            )}

            {trackResult === null && (
              <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-600">
                {trackMode === 'phone' ? (
                  <p>
                    इस मोबाइल नंबर से कोई आवेदन रिकॉर्ड नहीं मिला। कृपया सही 10 अंकों का नंबर जांचें या ऊपर{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('code')}
                      className="font-bold text-orange-600 hover:underline cursor-pointer"
                    >
                      &ldquo;आवेदन संख्या से&rdquo;
                    </button>{' '}
                    खोजकर देखें।
                  </p>
                ) : (
                  <p>
                    इस आवेदन / पावती / सेवा अनुरोध संख्या से कोई रिकॉर्ड नहीं मिला। कृपया संख्या दोबारा जांचें या{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('phone')}
                      className="font-bold text-orange-600 hover:underline cursor-pointer"
                    >
                      &ldquo;मोबाइल नंबर से&rdquo;
                    </button>{' '}
                    खोजें।
                  </p>
                )}
              </div>
            )}

            {/* Multiple applications selector when tracking by mobile number */}
            {trackMode === 'phone' && phoneResults && phoneResults.length > 1 && (
              <div className="mt-6 space-y-2.5">
                <p className="text-xs font-bold text-[#0a2240]">
                  इस मोबाइल नंबर से कुल {phoneResults.length} आवेदन मिले — किसी भी आवेदन पर क्लिक करके पूरा विवरण देखें:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {phoneResults.map((item) => {
                    const isSelected = trackResult?.trackingCode === item.trackingCode;
                    const meta = INQUIRY_STATUS_META[item.status];
                    return (
                      <button
                        key={item.trackingCode}
                        type="button"
                        onClick={() => void selectPhoneResult(item)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-orange-50 border-orange-500 ring-2 ring-orange-200 shadow-xs'
                            : 'bg-slate-50 border-slate-200 hover:border-orange-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-orange-700 truncate">
                            {item.trackingCode}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded border shrink-0 ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#0a2240] mt-1 truncate">
                          {item.serviceName}
                        </p>
                        {item.customerName && (
                          <p className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 mt-1 truncate max-w-full">
                            <User className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                            <span className="truncate">आवेदक: {item.customerName}</span>
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {trackResult && (
              <div className="mt-6 bg-orange-50/40 border border-orange-200 rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-orange-700">
                      {trackResult.trackingCode}
                    </p>
                    <h3 className="text-base font-bold text-[#0a2240] mt-0.5">
                      {trackResult.serviceName}
                    </h3>
                    {trackResult.customerName && (
                      <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 bg-white border border-orange-200 rounded-lg px-2.5 py-1 mt-2">
                        <User className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>
                          आवेदक का नाम:{' '}
                          <span className="text-[#0a2240]">{trackResult.customerName}</span>
                        </span>
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${INQUIRY_STATUS_META[trackResult.status].bgClass} ${INQUIRY_STATUS_META[trackResult.status].textClass}`}
                  >
                    {INQUIRY_STATUS_META[trackResult.status].label}
                  </span>
                </div>

                {(() => {
                  const stepsToShow =
                    trackResult.trackingSteps && trackResult.trackingSteps.length > 0
                      ? trackResult.trackingSteps
                      : buildDefaultTrackingSteps(trackResult.status);
                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {stepsToShow.map((st, idx) => {
                          const isDone = st.status === 'completed';
                          const isRejected = st.status === 'rejected';
                          const barClass = isDone
                            ? 'bg-emerald-500'
                            : isRejected
                              ? 'bg-rose-600'
                              : 'bg-blue-500';
                          const boxClass = isDone
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : isRejected
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-blue-50 border-blue-200 text-blue-800';
                          return (
                            <div
                              key={`${st.label}-${idx}`}
                              className={`rounded-lg border p-2 space-y-1.5 ${boxClass}`}
                            >
                              <div className={`h-2 rounded-full ${barClass}`} />
                              <div className="flex items-start gap-1">
                                {isDone ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                ) : isRejected ? (
                                  <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                                )}
                                <p className="text-[11px] font-bold leading-tight break-words">
                                  {st.label}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 text-emerald-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          पूर्ण (हरा)
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-blue-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                          लंबित (नीला)
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-rose-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                          अस्वीकृत / रद्द (लाल)
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Auto-generated Payment Slip Card */}
                {(trackResult.paymentMode === 'cash' || trackResult.paymentMode === 'upi') && (
                  <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-amber-800">
                          ✓ भुगतान प्राप्त (Payment Receipt Slip)
                        </p>
                        <h4 className="text-sm sm:text-base font-bold text-[#0a2240] mt-0.5">
                          माध्यम:{' '}
                          {trackResult.paymentMode === 'upi'
                            ? 'UPI (ऑनलाइन भुगतान)'
                            : 'कैश (नकद भुगतान)'}
                        </h4>
                        {trackResult.paymentMode === 'upi' && trackResult.paymentUtr && (
                          <p className="text-xs font-mono font-bold text-indigo-800 mt-1">
                            UTR नंबर: {trackResult.paymentUtr}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {typeof trackResult.docFee === 'number' && trackResult.docFee > 0 && (
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-right">
                            <p className="text-[10px] font-bold text-slate-500">दस्तावेज़ शुल्क</p>
                            <p className="text-base font-extrabold font-mono text-slate-700 leading-none">
                              ₹{trackResult.docFee}
                            </p>
                          </div>
                        )}
                        {typeof trackResult.paymentAmount === 'number' &&
                          trackResult.paymentAmount > 0 && (
                            <div className="bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-right">
                              <p className="text-[10px] font-bold text-slate-500">भुगतान राशि</p>
                              <p className="text-lg font-extrabold font-mono text-[#0a2240] leading-none">
                                ₹{trackResult.paymentAmount}
                              </p>
                            </div>
                          )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPaymentSlipHtml(settings, {
                          referenceNumber: trackResult.trackingCode,
                          customerName: trackResult.customerName,
                          serviceName: trackResult.serviceName,
                          status: trackResult.status,
                          paymentMode: trackResult.paymentMode!,
                          paymentUtr: trackResult.paymentUtr,
                          paymentAmount: trackResult.paymentAmount,
                          docFee: trackResult.docFee,
                          publicNote: trackResult.publicNote,
                        })
                      }
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-sm transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      भुगतान स्लिप डाउनलोड करें
                    </button>
                  </div>
                )}

                {/* Uploaded Certificates & Slips */}
                {uploadedFiles.length > 0 && (
                  <div className="p-4 bg-sky-50 border-2 border-sky-200 rounded-xl space-y-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#0a2240]">
                        अपलोड किए गए प्रमाण पत्र एवं स्लिप ({uploadedFiles.length})
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        अपनी फ़ाइल सीधे देखने या डाउनलोड करने के लिए नीचे बटन दबाएं।
                      </p>
                    </div>
                    <ul className="space-y-2">
                      {uploadedFiles.map((file) => {
                        const isPdf = file.mimeType === 'application/pdf';
                        const isExternal = isSafeHttpUrl(file.downloadUrl);
                        const safeUrl = isExternal
                          ? (file.downloadUrl as string)
                          : isSafeDataUrl(file.dataUrl)
                            ? (file.dataUrl as string)
                            : '';
                        if (!safeUrl) return null;
                        return (
                          <li
                            key={file.id}
                            className="flex flex-wrap items-center justify-between gap-2 bg-white border border-sky-200 rounded-xl px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isPdf ? (
                                <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                              ) : (
                                <ImageIcon className="w-5 h-5 text-sky-600 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-[#0a2240] truncate">
                                  {file.label}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {file.fileName} · {formatFileSize(file.sizeBytes)}
                                </p>
                              </div>
                            </div>
                            <div className="inline-flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewFile(file)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#0a2240] bg-slate-100 rounded-lg hover:bg-orange-100 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                देखें
                              </button>
                              <a
                                href={safeUrl}
                                download={isExternal ? undefined : file.fileName}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                डाउनलोड
                              </a>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Download Option when Approved */}
                {trackResult.status === 'approved' && (
                  <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-xl space-y-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-emerald-950">
                          आपका आवेदन स्वीकृत (Approved) हो चुका है!
                        </h4>
                        <p className="text-xs text-emerald-900/80 mt-0.5">
                          {isSafeHttpUrl(trackResult.downloadUrl)
                            ? 'नीचे दिए गए बटन से अपना दस्तावेज़ / प्रमाण पत्र डाउनलोड करें।'
                            : 'नीचे दिए गए बटन से अपनी डिजिटल स्वीकृति स्लिप डाउनलोड करें।'}
                        </p>
                      </div>
                    </div>

                    {isSafeHttpUrl(trackResult.downloadUrl) ? (
                      <a
                        href={trackResult.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        {trackResult.downloadLabel || 'दस्तावेज़ / प्रमाण पत्र डाउनलोड करें'}
                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDownloadApprovalSlip(trackResult)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 shadow-sm transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        {trackResult.downloadLabel || 'स्वीकृति स्लिप डाउनलोड करें'}
                      </button>
                    )}
                  </div>
                )}

                {trackResult.showTrackUrlToCustomer && isSafeHttpUrl(trackResult.officialTrackUrl) && (
                  <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-indigo-950">
                        आधिकारिक सरकारी पोर्टल लिंक
                      </h4>
                      <p className="text-xs text-indigo-900/80 mt-0.5">
                        सीधे सरकारी वेबसाइट पर अपने आवेदन की स्थिति जांचें।
                      </p>
                    </div>
                    <a
                      href={trackResult.officialTrackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-indigo-700 rounded-xl hover:bg-indigo-800 shadow-xs transition-colors shrink-0"
                    >
                      सरकारी पोर्टल पर जांचें
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {trackResult.publicNote && (
                  <div className="p-3.5 bg-white border border-orange-200 rounded-xl">
                    <p className="text-xs font-bold text-orange-700 mb-1">
                      {settings.shopName} की ओर से संदेश
                    </p>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                      {trackResult.publicNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span>क्या आपके पास आवेदन / पावती संख्या नहीं है?</span>
              <button
                type="button"
                onClick={onGoToContact}
                className="font-bold text-orange-600 hover:underline cursor-pointer"
              >
                नया सेवा अनुरोध भेजें →
              </button>
            </div>
          </div>

          <aside className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-[#0a2240] text-white rounded-2xl shadow-lg border border-slate-800 border-t-4 border-t-orange-500 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-0.5 w-8 bg-orange-500" />
              <span className="text-xs font-bold text-orange-400 tracking-wider">सरल प्रक्रिया</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-white mb-2">
              काम कैसे होता है
            </h2>
            <p className="text-sm text-slate-300 mb-6">
              आपकी सुविधा और समय की बचत के लिए 3 आसान चरण।
            </p>

            <ol className="space-y-5">
              {[
                {
                  num: '01.',
                  title: 'सेवा और दस्तावेज़ देखें',
                  desc: 'सेवाएं पेज पर जाकर अपनी आवश्यकता की सेवा चुनें और ज़रूरी दस्तावेज़ों की जांच करें।',
                },
                {
                  num: '02.',
                  title: 'अनुरोध भेजें व संख्या पाएं',
                  desc: 'आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या प्राप्त करें या सीधे केंद्र पर आएं।',
                },
                {
                  num: '03.',
                  title: 'स्टेटस, भुगतान स्लिप व डाउनलोड',
                  desc: 'संख्या डालें, "मैं रोबोट नहीं हूँ" सत्यापित करें और भुगतान स्लिप व प्रमाण पत्र तुरंत डाउनलोड करें।',
                },
              ].map((step) => (
                <li key={step.num} className="flex items-start gap-3.5">
                  <span className="font-mono text-sm font-bold text-orange-400 pt-0.5 tabular-nums shrink-0">
                    {step.num}
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      {previewFile && (() => {
        const isExternal = isSafeHttpUrl(previewFile.downloadUrl);
        const previewSrc = isExternal
          ? (previewFile.downloadUrl as string)
          : isSafeDataUrl(previewFile.dataUrl)
            ? (previewFile.dataUrl as string)
            : '';
        if (!previewSrc) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewFile(null)}
          >
            <div
              className="w-full max-w-3xl bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0a2240] text-white">
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{previewFile.label}</p>
                  <p className="text-[11px] text-orange-200 truncate">
                    {previewFile.fileName} · {formatFileSize(previewFile.sizeBytes)}
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 shrink-0">
                  <a
                    href={previewSrc}
                    download={isExternal ? undefined : previewFile.fileName}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    डाउनलोड करें
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewFile(null)}
                    className="p-1.5 text-slate-200 hover:bg-white/10 rounded-lg cursor-pointer"
                    aria-label="बंद करें"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[300px]">
                {previewFile.mimeType === 'application/pdf' ? (
                  <iframe
                    title={previewFile.label}
                    src={previewSrc}
                    className="w-full h-[70vh] rounded-lg border border-slate-300 bg-white"
                  />
                ) : (
                  <img
                    src={previewSrc}
                    alt={previewFile.label}
                    className="max-w-full max-h-[72vh] rounded-lg shadow border border-slate-200 bg-white object-contain"
                  />
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
