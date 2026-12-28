import React, { useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Cloud, Code2, Copy, Download, ShieldCheck, Upload } from 'lucide-react';
import { CustomerInquiry, FaqItem, NoticeItem, ServiceItem, SiteSettings } from '../../types';
import { BackupPayload, restoreBackupContent } from '../../services/firestoreService';
import { generateStandaloneWebsiteHtml } from '../../lib/htmlExporter';

interface Props {
  settings: SiteSettings;
  services: ServiceItem[];
  notices: NoticeItem[];
  faqs: FaqItem[];
  inquiries: CustomerInquiry[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function AdminBackupTab({
  settings,
  services,
  notices,
  faqs,
  inquiries,
  onRefresh,
  onToast,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [showCodeBox, setShowCodeBox] = useState(true);

  const generatedHtml = useMemo(
    () => generateStandaloneWebsiteHtml(settings, services, notices, faqs),
    [settings, services, notices, faqs]
  );

  const htmlSizeKb = useMemo(
    () => (new Blob([generatedHtml]).size / 1024).toFixed(1),
    [generatedHtml]
  );

  const handleDownloadHtml = () => {
    const blob = new Blob([generatedHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'star-jan-seva-kendra.html';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('वेबसाइट की पूरी HTML फ़ाइल (star-jan-seva-kendra.html) डाउनलोड हो गई!');
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(generatedHtml);
      setCopiedHtml(true);
      onToast('पूरा HTML कोड कॉपी हो गया!');
      window.setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      onToast('कोड कॉपी नहीं हो सका। कृपया बॉक्स से चयन करके कॉपी करें।', 'error');
    }
  };

  const handleDownloadBackup = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        shopName: settings.shopName,
        regionalLabel: settings.regionalLabel,
        proprietorName: settings.proprietorName,
        heroHeadline: settings.heroHeadline,
        heroDescription: settings.heroDescription,
        heroCtaText: settings.heroCtaText,
        heroImageUrl: settings.heroImageUrl,
        aboutText: settings.aboutText,
        centerStatus: settings.centerStatus,
        statusNote: settings.statusNote,
        phone: settings.phone,
        whatsapp: settings.whatsapp,
        email: settings.email,
        address: settings.address,
        cityDistrict: settings.cityDistrict,
        mapUrl: settings.mapUrl,
        weekdayHours: settings.weekdayHours,
        sundayHours: settings.sundayHours,
        footerDisclaimer: settings.footerDisclaimer,
        requireTrackingOtp: settings.requireTrackingOtp,
      },
      services: services.map((s) => ({
        title: s.title,
        subtitle: s.subtitle,
        category: s.category,
        description: s.description,
        fee: s.fee,
        feeNote: s.feeNote,
        processingTime: s.processingTime,
        documents: s.documents,
        featured: s.featured,
        active: s.active,
        sortOrder: s.sortOrder,
      })),
      notices: notices.map((n) => ({
        title: n.title,
        body: n.body,
        dateLabel: n.dateLabel,
        priority: n.priority,
        linkUrl: n.linkUrl,
        active: n.active,
      })),
      faqs: faqs.map((f) => ({
        question: f.question,
        answer: f.answer,
        sortOrder: f.sortOrder,
        active: f.active,
      })),
      inquiries: inquiries.map((i) => ({
        trackingCode: i.trackingCode,
        customerName: i.customerName,
        phone: i.phone,
        serviceId: i.serviceId,
        serviceName: i.serviceName,
        preferredSlot: i.preferredSlot,
        message: i.message,
        status: i.status,
        publicNote: i.publicNote,
        adminNote: i.adminNote,
        downloadUrl: i.downloadUrl || '',
        downloadLabel: i.downloadLabel || '',
      })),
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `star-jan-seva-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('पूरे लाइव डेटा की बैकअप फाइल डाउनलोड हो गई!');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('सही JSON बैकअप फाइल चुनें।');
      }
      const res = await restoreBackupContent(parsed);
      await onRefresh();
      onToast(
        `बैकअप से रीस्टोर पूर्ण: ${res.servicesAdded} नई सेवाएं, ${res.noticesAdded} सूचनाएं, ${res.faqsAdded} सवाल-जवाब जुड़े${res.settingsRestored ? ' व सेटिंग्स अपडेट हुईं' : ''}।`
      );
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'बैकअप फाइल पढ़ने या रीस्टोर करने में समस्या आई।',
        'error'
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#0a2240]">लाइव डेटा सुरक्षा व बैकअप</h2>
        <p className="text-sm text-slate-600">
          आप जो भी डेटा एडमिन पैनल से जोड़ते या बदलते हैं, वह सीधे आपके क्लाउड डेटाबेस में स्थायी रूप से सेव होता है।
        </p>
      </div>

      {/* Cloud Persistence Guarantee Card */}
      <div className="bg-emerald-50 border border-emerald-200 border-l-4 border-l-emerald-600 rounded-2xl p-5 flex items-start gap-3.5">
        <Cloud className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-emerald-950">
            आपका लाइव डेटा हमेशा सुरक्षित है
          </h3>
          <p className="text-xs sm:text-sm text-emerald-900/90 leading-relaxed">
            सभी सेवाएं, सूचनाएं, सवाल-जवाब, दुकान सेटिंग्स और ग्राहक अनुरोध सीधे आपके{' '}
            <strong>Firebase Firestore क्लाउड डेटाबेस</strong> में सेव रहते हैं। वेबसाइट में डिज़ाइन या नया फ़ीचर जुड़वाने पर आपका पुराना लाइव डेटा डिलीट नहीं होता।
          </p>
        </div>
      </div>

      {/* Live Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'सेव सेवाएं', value: services.length },
          { label: 'सेव सूचनाएं', value: notices.length },
          { label: 'सेव सवाल-जवाब', value: faqs.length },
          { label: 'ग्राहक अनुरोध', value: inquiries.length },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] rounded-2xl p-4 shadow-sm"
          >
            <p className="text-xs font-bold text-slate-500">{item.label}</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0a2240] mt-1">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Export / Restore Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#0a2240]">बैकअप डाउनलोड करें</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              एक क्लिक में अपनी सभी सेवाओं, शुल्क, सूचनाओं, सवाल-जवाब, सेटिंग्स और ग्राहक अनुरोधों की सुरक्षित कॉपी अपने फोन या कंप्यूटर में डाउनलोड करें।
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            पूरा बैकअप डाउनलोड करें (.JSON)
          </button>
        </div>

        <div className="bg-white border border-slate-200 border-t-4 border-t-emerald-600 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#0a2240]">बैकअप से रीस्टोर करें</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              पहले से डाउनलोड की गई बैकअप फाइल से गायब सेवाएं, सूचनाएं, सवाल-जवाब और सेटिंग्स सुरक्षित रूप से वापस जोड़ें। मौजूदा ग्राहक अनुरोध डिलीट नहीं होते।
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={restoring}
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-xl hover:bg-emerald-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {restoring ? 'रीस्टोर हो रहा है...' : 'बैकअप फाइल चुनें व रीस्टोर करें'}
            </button>
          </div>
        </div>
      </div>

      {/* Standalone HTML Website Code Viewer & Download */}
      <section className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[#0a2240]">
              <Code2 className="w-5 h-5 text-orange-600 shrink-0" />
              <h3 className="text-base sm:text-lg font-bold">
                वेबसाइट का पूरा HTML कोड (देखें, कॉपी और डाउनलोड करें)
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              इसमें आपकी वर्तमान सेटिंग्स, सभी सेवाएं, सूचनाएं, सवाल-जवाब और संपर्क जानकारी के साथ तैयार{' '}
              <strong>सिंगल-फाइल HTML वेबसाइट ({htmlSizeKb} KB)</strong> मिलती है। इसे सीधे ब्राउज़र में खोल सकते हैं या होस्टिंग (जैसे BigRock) पर अपलोड कर सकते हैं।
            </p>
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 inline-block mt-1">
              नोट: लाइव ट्रैकिंग डेटाबेस और एडमिन पैनल लॉगिन के लिए पूरा React + Firebase प्रोजेक्ट (GitHub / Publish से) आवश्यक होता है।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyHtml()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0a2240] bg-slate-100 border border-slate-300 rounded-xl hover:bg-orange-50 hover:border-orange-300 transition-colors cursor-pointer"
            >
              {copiedHtml ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  कॉपी हो गया
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-orange-600" />
                  कोड कॉपी करें
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              HTML फ़ाइल डाउनलोड करें
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span className="font-mono font-semibold">star-jan-seva-kendra.html · {htmlSizeKb} KB</span>
          <button
            type="button"
            onClick={() => setShowCodeBox((v) => !v)}
            className="font-bold text-orange-600 hover:underline cursor-pointer"
          >
            {showCodeBox ? 'कोड छुपाएं' : 'पूरा कोड दिखाएं'}
          </button>
        </div>

        {showCodeBox && (
          <textarea
            readOnly
            value={generatedHtml}
            aria-label="वेबसाइट का पूरा HTML कोड"
            spellCheck={false}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full h-96 p-4 font-mono text-xs leading-relaxed bg-[#07192f] text-slate-100 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 resize-y"
          />
        )}
      </section>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start gap-3 text-xs text-slate-600">
        <ShieldCheck className="w-4 h-4 text-[#0a2240] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline mr-1 -mt-0.5" />
          सुझाव: महीने में एक बार या बड़े बदलाव करने से पहले यहां से बैकअप डाउनलोड करके अपने सुरक्षित फोल्डर में रख लें। रीस्टोर करते समय पहले से मौजूद रिकॉर्ड कभी ओवरराइट या डिलीट नहीं होते।
        </p>
      </div>
    </div>
  );
}
