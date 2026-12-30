import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  Scale,
  SearchCheck,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { CENTER_STATUS_META, SiteSettings } from '../../types';
import { formatWhatsAppNumber, sanitizeIndianPhone } from '../../services/firestoreService';

const LAST_UPDATED_HI = '29 दिसंबर 2026';

interface PageBannerProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  onBackHome: () => void;
}

function InfoPageBanner({ eyebrow, title, subtitle, onBackHome }: PageBannerProps) {
  return (
    <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
      />
      <div className="relative max-w-5xl mx-auto">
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
          <span className="text-xs font-bold text-orange-400 tracking-wider">{eyebrow}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      </div>
    </section>
  );
}

interface AboutPageProps {
  settings: SiteSettings;
  onBackHome: () => void;
  onGoServices: () => void;
  onGoContact: () => void;
  onGoTrack: () => void;
}

export function AboutPage({
  settings,
  onBackHome,
  onGoServices,
  onGoContact,
  onGoTrack,
}: AboutPageProps) {
  const [ownerImgFailed, setOwnerImgFailed] = useState(false);

  const highlights = [
    {
      icon: FileCheck2,
      title: 'सरकारी व e-District सेवाएं',
      desc: 'आधार, पैन कार्ड, आय-जाति-निवास प्रमाण पत्र, राशन कार्ड, पासपोर्ट और ड्राइविंग लाइसेंस आवेदन सहायता।',
    },
    {
      icon: ShieldCheck,
      title: 'पारदर्शी शुल्क व पक्की रसीद',
      desc: 'हर सेवा का शुल्क स्पष्ट रूप से प्रदर्शित किया जाता है और प्रत्येक आवेदन के साथ पावती रसीद दी जाती है।',
    },
    {
      icon: SearchCheck,
      title: 'लाइव आवेदन ट्रैकिंग',
      desc: 'आवेदन संख्या या मोबाइल नंबर से ग्राहक घर बैठे अपने कार्य की ताज़ा स्थिति देख सकते हैं।',
    },
    {
      icon: Building2,
      title: 'स्थानीय विश्वसनीय सहायता',
      desc: 'बैंकिंग/AEPS, बिजली बिल भुगतान, बीमा, ऑनलाइन परीक्षा फॉर्म और प्रिंटिंग सेवाएं एक ही छत के नीचे।',
    },
  ];

  return (
    <div>
      <InfoPageBanner
        eyebrow="हमारे बारे में · About Us"
        title={settings.shopName}
        subtitle={settings.regionalLabel || 'डिजिटल नागरिक सेवाएं — पारदर्शी, तेज़ और विश्वसनीय।'}
        onBackHome={onBackHome}
      />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-8">
        <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex flex-col items-center text-center">
            <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border-2 border-orange-500/50 bg-slate-100 shadow-md">
              {!ownerImgFailed ? (
                <img
                  src="/assets/aistudio/unnam_99f40c17.jpg"
                  alt={`${settings.proprietorName} — संचालक`}
                  onError={() => setOwnerImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#0a2240] text-orange-400">
                  <User className="w-16 h-16" />
                </div>
              )}
            </div>
            <h2 className="mt-4 text-lg font-serif font-bold text-[#0a2240]">
              {settings.proprietorName}
            </h2>
            <p className="text-xs font-semibold text-orange-700 mt-0.5">
              संचालक, {settings.shopName}
            </p>
            <p className="text-xs text-slate-500 mt-1">{settings.cityDistrict}</p>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div className="flex items-center gap-2">
              <div className="h-0.5 w-8 bg-orange-500" />
              <span className="text-xs font-bold text-orange-600 tracking-wider">हमारा परिचय</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#0a2240]">
              ग्रामीण और शहरी नागरिकों के लिए डिजिटल सुविधा केंद्र
            </h3>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              {settings.aboutText}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              हमारा उद्देश्य नागरिकों को सरकारी व डिजिटल कार्यों के लिए बार-बार दफ़्तरों के चक्कर लगाने से
              बचाना है। हम हर आवेदन में दस्तावेज़ों की सही जांच, पारदर्शी शुल्क विवरण, आधिकारिक पोर्टल
              आवेदन और समयबद्ध स्थिति अपडेट प्रदान करते हैं।
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onGoServices}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                सभी सेवाएं देखें
              </button>
              <button
                type="button"
                onClick={onGoTrack}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-orange-50 border border-orange-200 rounded-xl hover:bg-orange-100 transition-colors cursor-pointer"
              >
                <SearchCheck className="w-4 h-4 text-orange-600" />
                आवेदन ट्रैक करें
              </button>
              <button
                type="button"
                onClick={onGoContact}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-slate-100 border border-slate-200 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                संपर्क करें
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-[#0a2240]">{item.title}</h4>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6 text-xs sm:text-sm text-slate-600 leading-relaxed">
          <strong className="text-[#0a2240]">महत्वपूर्ण सूचना:</strong> {settings.shopName} एक निजी
          डिजिटल नागरिक सुविधा केंद्र (जन सेवा केंद्र) है जो विभिन्न ऑनलाइन व सरकारी पोर्टल सेवाओं के लिए
          आवेदन सहायता प्रदान करता है। किसी भी प्रमाण पत्र या योजना की अंतिम स्वीकृति संबंधित सरकारी विभाग के
          अधीन होती है।
        </div>
      </section>
    </div>
  );
}

interface ContactPageProps {
  settings: SiteSettings;
  onBackHome: () => void;
  onGoServices: () => void;
  onGoTrack: () => void;
}

export function ContactPage({
  settings,
  onBackHome,
  onGoServices,
  onGoTrack,
}: ContactPageProps) {
  const phoneClean = sanitizeIndianPhone(settings.phone);
  const waDigits = formatWhatsAppNumber(settings.whatsapp || settings.phone);
  const statusMeta = CENTER_STATUS_META[settings.centerStatus] ?? CENTER_STATUS_META.open;
  const statusIcon =
    settings.centerStatus === 'open' ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
    ) : settings.centerStatus === 'break' ? (
      <PauseCircle className="w-4 h-4 text-amber-600 shrink-0" />
    ) : (
      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
    );

  return (
    <div>
      <InfoPageBanner
        eyebrow="संपर्क करें · Contact Us"
        title="हमसे संपर्क करें"
        subtitle="किसी भी सेवा, शुल्क, दस्तावेज़ या भुगतान से जुड़े प्रश्न के लिए सीधे कॉल, व्हाट्सएप या ईमेल करें।"
        onBackHome={onBackHome}
      />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Address & Hours */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-6 sm:p-7 space-y-5">
            <h2 className="text-xl font-serif font-bold text-[#0a2240]">केंद्र का पता व समय</h2>

            <div className="flex items-start gap-3.5 text-sm">
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">पूरा पता (Address)</p>
                <p className="font-bold text-[#0a2240] mt-0.5">{settings.shopName}</p>
                <p className="text-slate-700 mt-0.5">{settings.address}</p>
                <p className="text-slate-600">{settings.cityDistrict}</p>
                {settings.mapUrl && (
                  <a
                    href={settings.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mt-2"
                  >
                    गूगल मैप पर दिशा-निर्देश देखें
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3.5 text-sm pt-4 border-t border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-[#0a2240] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">खुलने का समय (Opening Hours)</p>
                <p className="font-bold text-[#0a2240] mt-0.5">{settings.weekdayHours}</p>
                <p className="text-slate-600 mt-0.5">{settings.sundayHours}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 text-sm pt-4 border-t border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                {statusIcon}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-500">वर्तमान स्थिति</p>
                <p className={`font-bold mt-0.5 ${statusMeta.colorClass}`}>{statusMeta.label}</p>
                {settings.statusNote && (
                  <p className="text-xs text-slate-600 mt-0.5">{settings.statusNote}</p>
                )}
              </div>
            </div>
          </div>

          {/* Direct Phone, WhatsApp, Email */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] rounded-2xl shadow-sm p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <h2 className="text-xl font-serif font-bold text-[#0a2240]">सीधा संपर्क माध्यम</h2>

              <a
                href={`tel:${phoneClean}`}
                className="flex items-center gap-3.5 p-3.5 rounded-xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-500">फ़ोन नंबर (Phone)</p>
                  <p className="text-base font-mono font-bold text-[#0a2240]">
                    +91 {settings.phone}
                  </p>
                </div>
              </a>

              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-800">व्हाट्सएप सहायता (WhatsApp)</p>
                  <p className="text-sm font-bold text-emerald-950">तुरंत चैट करें / दस्तावेज़ भेजें</p>
                </div>
              </a>

              <a
                href={`mailto:${settings.email}`}
                className="flex items-center gap-3.5 p-3.5 rounded-xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-500">ईमेल पता (Email)</p>
                  <p className="text-sm font-mono font-bold text-[#0a2240] break-all">
                    {settings.email}
                  </p>
                </div>
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={onGoServices}
                className="px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
              >
                ऑनलाइन आवेदन करें
              </button>
              <button
                type="button"
                onClick={onGoTrack}
                className="px-4 py-2.5 text-sm font-bold text-[#0a2240] bg-slate-100 border border-slate-200 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
              >
                आवेदन ट्रैक करें
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

interface LegalPageProps {
  settings: SiteSettings;
  onBackHome: () => void;
  onGoContact: () => void;
}

export function PrivacyPolicyPage({ settings, onBackHome, onGoContact }: LegalPageProps) {
  const sections = [
    {
      title: '1. हम कौन सी जानकारी एकत्र करते हैं',
      body: [
        'जब आप हमारे केंद्र की वेबसाइट पर किसी सेवा के लिए अनुरोध या ऑनलाइन आवेदन करते हैं, तो हम केवल आवश्यक जानकारी लेते हैं — जैसे आपका पूरा नाम, मोबाइल नंबर, पता, चुनी गई सेवा का विवरण और उस कार्य के लिए ज़रूरी दस्तावेज़।',
        'आवेदन की स्थिति जांचने (ट्रैकिंग) के लिए आपके आवेदन को एक यूनिक ट्रैकिंग कोड प्रदान किया जाता है।',
      ],
    },
    {
      title: '2. जानकारी का उपयोग किस उद्देश्य से होता है',
      body: [
        'आपके द्वारा दी गई जानकारी का उपयोग केवल आपके अनुरोध को पूरा करने, संबंधित सरकारी/ऑनलाइन पोर्टल पर आवेदन दर्ज करने, पावती रसीद तैयार करने, भुगतान की पुष्टि करने और आपको स्थिति अपडेट देने के लिए किया जाता है।',
        'हम किसी भी ग्राहक की व्यक्तिगत जानकारी को विज्ञापन या मार्केटिंग के लिए किसी तीसरे पक्ष को नहीं बेचते।',
      ],
    },
    {
      title: '3. ऑनलाइन भुगतान एवं सुरक्षा',
      body: [
        'ऑनलाइन भुगतान सुरक्षित भुगतान गेटवे (जैसे Razorpay / UPI) के माध्यम से प्रोसेस किए जाते हैं। आपके डेबिट/क्रेडिट कार्ड नंबर, CVV, नेटबैंकिंग पासवर्ड या UPI PIN हमारे सर्वर या वेबसाइट पर कभी भी संग्रहीत नहीं किए जाते।',
        'प्रत्येक ऑनलाइन भुगतान को सर्वर स्तर पर सत्यापित किया जाता है और सत्यापित भुगतान संदर्भ संख्या (Payment ID / UTR) आपकी रसीद पर दर्ज की जाती है।',
      ],
    },
    {
      title: '4. डेटा सुरक्षा एवं साझाकरण',
      body: [
        'आपकी जानकारी को सुरक्षित क्लाउड डेटाबेस और नियंत्रित एडमिन एक्सेस के माध्यम से सुरक्षित रखा जाता है। सार्वजनिक ट्रैकिंग पेज पर आपकी गोपनीय जानकारी (जैसे पूरा पता या निजी दस्तावेज़) साझा नहीं की जाती।',
        'जानकारी केवल तभी साझा की जाती है जब आपके अनुरोध के लिए संबंधित सरकारी पोर्टल, भुगतान प्रोसेसर या कानूनी आदेश के तहत आवश्यक हो।',
      ],
    },
    {
      title: '5. कुकीज़ एवं स्थानीय ब्राउज़र स्टोरेज',
      body: [
        'वेबसाइट की बेहतर गति और सुविधा के लिए कुछ तकनीकी जानकारी (जैसे हाल की प्राथमिकताएं या ऑफ़लाइन कैश) आपके ब्राउज़र के लोकल स्टोरेज में अस्थायी रूप से सहेजी जा सकती है। आप अपने ब्राउज़र की सेटिंग से इन्हें कभी भी हटा सकते हैं।',
      ],
    },
    {
      title: '6. आपके अधिकार व डेटा हटाने का अनुरोध',
      body: [
        'यदि आप अपने किसी आवेदन रिकॉर्ड या व्यक्तिगत जानकारी को अपडेट या हटवाना चाहते हैं, तो कृपया अपनी ट्रैकिंग संख्या और पंजीकृत मोबाइल नंबर के साथ हमारे संपर्क ईमेल या फ़ोन नंबर पर सूचित करें। सत्यापन के बाद उचित कार्रवाई की जाएगी।',
      ],
    },
  ];

  return (
    <div>
      <InfoPageBanner
        eyebrow="गोपनीयता नीति · Privacy Policy"
        title="गोपनीयता नीति (Privacy Policy)"
        subtitle={`${settings.shopName} आपकी व्यक्तिगत जानकारी और दस्तावेज़ों की सुरक्षा के लिए प्रतिबद्ध है।`}
        onBackHome={onBackHome}
      />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-6 sm:p-10 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a2240]">
              <Lock className="w-4 h-4 text-orange-600" />
              वेबसाइट: www.starcsc.in
            </span>
            <span>अंतिम अपडेट: {LAST_UPDATED_HI}</span>
          </div>

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            यह गोपनीयता नीति बताती है कि <strong>{settings.shopName}</strong> (संचालक:{' '}
            <strong>{settings.proprietorName}</strong>) वेबसाइट और केंद्र सेवाओं के दौरान आपकी जानकारी
            किस प्रकार एकत्र, उपयोग और सुरक्षित रखता है।
          </p>

          <div className="space-y-6">
            {sections.map((sec) => (
              <div key={sec.title} className="space-y-2">
                <h2 className="text-base sm:text-lg font-bold text-[#0a2240]">{sec.title}</h2>
                {sec.body.map((para, idx) => (
                  <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2 text-sm">
            <h3 className="font-bold text-[#0a2240]">गोपनीयता संबंधी संपर्क</h3>
            <p className="text-slate-700">
              {settings.shopName} · {settings.address}, {settings.cityDistrict}
            </p>
            <p className="text-slate-700">
              ईमेल:{' '}
              <a href={`mailto:${settings.email}`} className="font-mono font-semibold text-orange-700 hover:underline">
                {settings.email}
              </a>{' '}
              | फ़ोन:{' '}
              <a href={`tel:${sanitizeIndianPhone(settings.phone)}`} className="font-mono font-semibold text-[#0a2240] hover:underline">
                +91 {settings.phone}
              </a>
            </p>
            <button
              type="button"
              onClick={onGoContact}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0a2240] underline hover:text-orange-600 cursor-pointer"
            >
              पूरा संपर्क पेज देखें
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function TermsPage({ settings, onBackHome, onGoContact }: LegalPageProps) {
  const sections = [
    {
      title: '1. महत्वपूर्ण अस्वीकरण (Disclaimer)',
      body: [
        `${settings.shopName} एक निजी डिजिटल नागरिक सुविधा केंद्र (CSC / जन सेवा केंद्र) है। यह किसी भी राज्य सरकार या केंद्र सरकार की आधिकारिक वेबसाइट नहीं है।`,
        'हम नागरिकों को विभिन्न सरकारी एवं गैर-सरकारी ऑनलाइन पोर्टलों पर आवेदन करने, दस्तावेज़ स्कैन/अपलोड करने और जानकारी प्राप्त करने में सहायता प्रदान करते हैं। किसी भी प्रमाण पत्र, कार्ड या योजना की स्वीकृति, अस्वीकृति या समय-सीमा पूरी तरह संबंधित सरकारी विभाग के अधीन है।',
      ],
    },
    {
      title: '2. सेवा शुल्क एवं सरकारी शुल्क',
      body: [
        settings.footerDisclaimer,
        'ऑनलाइन आवेदन करने से पहले स्क्रीन पर दिखाया गया कुल शुल्क (सरकारी चालान + सेवा शुल्क) स्पष्ट रूप से पढ़ लें। सरकारी शुल्क में समय-समय पर पोर्टल के अनुसार बदलाव संभव है।',
      ],
    },
    {
      title: '3. रद्दीकरण एवं रिफंड नीति (Cancellation & Refund Policy)',
      body: [
        'यदि आपने ऑनलाइन भुगतान किया है और अभी तक आपका आवेदन किसी सरकारी/बाहरी पोर्टल पर प्रोसेस नहीं किया गया है, तो आप उसी दिन हमारे संपर्क नंबर या ईमेल पर रद्दीकरण/रिफंड का अनुरोध कर सकते हैं।',
        'यदि किसी तकनीकी कारण से आपका ऑनलाइन भुगतान असफल हो जाता है और बैंक खाते से राशि कट जाती है, तो वह राशि भुगतान गेटवे/बैंक के मानक नियमों के अनुसार आमतौर पर 5 से 7 कार्य दिवसों में स्वतः आपके मूल भुगतान माध्यम में वापस कर दी जाती है।',
        'एक बार आवेदन सफलतापूर्वक सबमिट हो जाने या सरकारी चालान जमा हो जाने के बाद सरकारी शुल्क एवं पूरा हो चुका सेवा शुल्क वापस (Refund) नहीं किया जाएगा।',
      ],
    },
    {
      title: '4. ग्राहक की ज़िम्मेदारी',
      body: [
        'आवेदक यह सुनिश्चित करें कि फॉर्म में दर्ज नाम, जन्म तिथि, मोबाइल नंबर, पता और अपलोड किए गए सभी दस्तावेज़ पूरी तरह सही और वास्तविक हैं। गलत या अधूरी जानकारी के कारण आवेदन निरस्त होने पर केंद्र उत्तरदायी नहीं होगा।',
        'किसी भी अवैध, जाली या भ्रामक दस्तावेज़ का उपयोग करने पर सेवा तत्काल रद्द की जा सकती है।',
      ],
    },
    {
      title: '5. बाहरी वेबसाइट एवं सरकारी पोर्टल लिंक',
      body: [
        'सुविधा के लिए इस वेबसाइट पर कुछ आधिकारिक सरकारी या बाहरी पोर्टलों के लिंक दिए जा सकते हैं। उन वेबसाइटों की उपलब्धता, तकनीकी त्रुटि, समय-सीमा या नीतियों के लिए हमारा केंद्र ज़िम्मेदार नहीं है।',
      ],
    },
    {
      title: '6. नियमों में परिवर्तन',
      body: [
        'समय और सरकारी/तकनीकी नियमों के अनुसार इन शर्तों में आवश्यक बदलाव किए जा सकते हैं। वेबसाइट का निरंतर उपयोग संशोधित शर्तों की स्वीकृति माना जाएगा।',
      ],
    },
  ];

  return (
    <div>
      <InfoPageBanner
        eyebrow="नियम, शर्तें एवं अस्वीकरण · Terms & Disclaimer"
        title="नियम, शर्तें एवं अस्वीकरण"
        subtitle="वेबसाइट और डिजिटल सेवाओं के उपयोग से पहले कृपया ये शर्तें और रिफंड नीति ध्यानपूर्वक पढ़ें।"
        onBackHome={onBackHome}
      />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-6 sm:p-10 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a2240]">
              <Scale className="w-4 h-4 text-orange-600" />
              वेबसाइट: www.starcsc.in
            </span>
            <span>अंतिम अपडेट: {LAST_UPDATED_HI}</span>
          </div>

          <div className="space-y-6">
            {sections.map((sec) => (
              <div key={sec.title} className="space-y-2">
                <h2 className="text-base sm:text-lg font-bold text-[#0a2240]">{sec.title}</h2>
                {sec.body.map((para, idx) => (
                  <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2 text-sm">
            <h3 className="font-bold text-[#0a2240]">सहायता व शिकायत संपर्क</h3>
            <p className="text-slate-700">
              {settings.shopName} · {settings.address}, {settings.cityDistrict}
            </p>
            <p className="text-slate-700">
              ईमेल:{' '}
              <a href={`mailto:${settings.email}`} className="font-mono font-semibold text-orange-700 hover:underline">
                {settings.email}
              </a>{' '}
              | फ़ोन:{' '}
              <a href={`tel:${sanitizeIndianPhone(settings.phone)}`} className="font-mono font-semibold text-[#0a2240] hover:underline">
                +91 {settings.phone}
              </a>
            </p>
            <button
              type="button"
              onClick={onGoContact}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0a2240] underline hover:text-orange-600 cursor-pointer"
            >
              पूरा संपर्क पेज देखें
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
