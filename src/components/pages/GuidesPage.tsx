import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  MessageCircle,
  Search,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  GUIDE_ARTICLES,
  GUIDE_CATEGORIES,
  GuideArticle,
  GuideCategory,
} from '../../data/articlesData';
import { ServiceItem, SiteSettings } from '../../types';
import { formatWhatsAppNumber } from '../../services/firestoreService';

interface GuidesPageProps {
  services: ServiceItem[];
  settings: SiteSettings;
  activeArticleId: string | null;
  onSelectArticle: (id: string | null) => void;
  onBackHome: () => void;
  onApplyServiceByTitle: (serviceTitle: string) => void;
  onGoTrack: () => void;
}

function findMatchingService(services: ServiceItem[], matchTitle: string): ServiceItem | undefined {
  const target = matchTitle.trim().toLowerCase();
  return (
    services.find((s) => s.title.trim().toLowerCase() === target) ||
    services.find((s) => s.title.toLowerCase().includes(target)) ||
    services.find((s) => target.includes(s.title.toLowerCase()))
  );
}

export function GuidesPage({
  services,
  settings,
  activeArticleId,
  onSelectArticle,
  onBackHome,
  onApplyServiceByTitle,
  onGoTrack,
}: GuidesPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | GuideCategory>('All');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const selectedArticle: GuideArticle | undefined = useMemo(
    () => (activeArticleId ? GUIDE_ARTICLES.find((a) => a.id === activeArticleId) : undefined),
    [activeArticleId]
  );

  useEffect(() => {
    if (selectedArticle) {
      document.title = `${selectedArticle.title} — ${settings.shopName}`;
      setOpenFaqIdx(0);
    } else {
      document.title = `उपयोगी गाइड व लेख — ${settings.shopName}`;
    }
    return () => {
      document.title = `${settings.shopName} — डिजिटल नागरिक सेवाएं`;
    };
  }, [selectedArticle, settings.shopName]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GUIDE_ARTICLES.filter((art) => {
      const catOk = category === 'All' || art.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.category.toLowerCase().includes(q) ||
        art.documents.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [search, category]);

  const waDigits = formatWhatsAppNumber(settings.whatsapp || settings.phone);

  // Article detail view
  if (selectedArticle) {
    const matchedSvc = findMatchingService(services, selectedArticle.serviceTitleMatch);
    const related = GUIDE_ARTICLES.filter(
      (a) => a.id !== selectedArticle.id && a.category === selectedArticle.category
    )
      .concat(
        GUIDE_ARTICLES.filter(
          (a) => a.id !== selectedArticle.id && a.category !== selectedArticle.category
        )
      )
      .slice(0, 3);

    const waText = encodeURIComponent(
      `नमस्ते! मैंने आपकी वेबसाइट पर "${selectedArticle.title}" गाइड पढ़ी है। मुझे आवेदन करने में सहायता चाहिए।`
    );

    return (
      <div>
        {/* Article Banner */}
        <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
          />
          <div className="relative max-w-5xl mx-auto">
            <button
              type="button"
              onClick={() => onSelectArticle(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-300 hover:text-orange-200 mb-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              सभी गाइड व लेख देखें
            </button>
            <div className="flex flex-wrap items-center gap-3 mb-2 text-xs text-slate-300">
              <span className="font-bold text-orange-400">{selectedArticle.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-orange-400" />
                पढ़ने का समय: {selectedArticle.readTime}
              </span>
              <span aria-hidden="true">·</span>
              <span>अपडेट: {selectedArticle.updatedDate}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white leading-snug">
              {selectedArticle.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-3xl leading-relaxed">
              {selectedArticle.summary}
            </p>
          </div>
        </section>

        {/* Article Body + Sticky Apply Card */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 space-y-7">
            {/* Intro */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-4">
              {selectedArticle.intro.map((para, i) => (
                <p key={i} className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {para}
                </p>
              ))}
            </div>

            {/* Key Benefits */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs">
              <h2 className="text-lg sm:text-xl font-serif font-bold text-[#0a2240] flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-orange-600 shrink-0" />
                मुख्य फायदे और उपयोगिता
              </h2>
              <ul className="space-y-2.5">
                {selectedArticle.benefits.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Required Documents */}
            <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl p-6 sm:p-7 shadow-xs">
              <h2 className="text-lg sm:text-xl font-serif font-bold text-[#0a2240] flex items-center gap-2 mb-4">
                <FileCheck2 className="w-5 h-5 text-orange-600 shrink-0" />
                ज़रूरी दस्तावेज़ (Documents Checklist)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedArticle.documents.map((doc, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-800"
                  >
                    <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <span>{doc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step-by-Step How to Apply on This Website */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
              <div>
                <h2 className="text-lg sm:text-xl font-serif font-bold text-[#0a2240]">
                  हमारी वेबसाइट से आवेदन करने के आसान स्टेप
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  बिना कहीं भटके नीचे दिए चरण अपनाएं और तुरंत सुरक्षित पावती रसीद पाएं।
                </p>
              </div>
              <ol className="space-y-4">
                {selectedArticle.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-4">
                    <span className="w-8 h-8 rounded-full bg-[#0a2240] text-orange-400 font-mono font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#0a2240]">
                        {step.title}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onApplyServiceByTitle(selectedArticle.serviceTitleMatch)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-slate-950 bg-orange-500 rounded-xl hover:bg-orange-400 shadow-md transition-colors cursor-pointer"
                >
                  {selectedArticle.applyButtonLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Common Mistakes */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <h2 className="text-base sm:text-lg font-bold text-amber-950 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                आवेदन करते समय इन गलतियों से बचें
              </h2>
              <ul className="space-y-2 text-sm text-amber-950/90">
                {selectedArticle.commonMistakes.map((m, i) => (
                  <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="font-bold text-amber-700 mt-0.5">•</span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Processing Time */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6 flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#0a2240] shrink-0 mt-0.5" />
              <div className="text-sm text-slate-700 leading-relaxed">
                <p className="font-bold text-[#0a2240] mb-1">संभावित समय एवं महत्वपूर्ण सूचना</p>
                <p>{selectedArticle.processingInfo}</p>
              </div>
            </div>

            {/* FAQs */}
            {selectedArticle.faqs.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#0a2240]">
                    अक्सर पूछे जाने वाले सवाल
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {selectedArticle.faqs.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-orange-50/40 cursor-pointer"
                        >
                          <span className="text-sm font-bold text-[#0a2240]">{faq.question}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-orange-600 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-4 text-sm text-slate-600 leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </article>

          {/* Sticky Sidebar CTA */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="bg-[#0a2240] text-white border-t-4 border-t-orange-500 rounded-2xl p-6 shadow-lg space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
                <ShieldCheck className="w-4 h-4" />
                सीधा और सुरक्षित आवेदन
              </div>
              <h3 className="text-xl font-serif font-bold text-white leading-snug">
                {matchedSvc ? matchedSvc.title : selectedArticle.serviceTitleMatch}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                स्टार जन सेवा केंद्र की इस वेबसाइट से सीधे आवेदन करें — दस्तावेज़ जांच, पक्की रसीद और लाइव
                स्टेटस ट्रैकिंग एक ही जगह।
              </p>

              {matchedSvc && (
                <div className="bg-white/10 border border-white/15 rounded-xl p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300">अनुमानित शुल्क:</span>
                    <span className="font-mono font-bold text-orange-300 text-sm">
                      {matchedSvc.fee > 0 ? `₹${matchedSvc.fee}` : 'विवरण देखें'}
                    </span>
                  </div>
                  {matchedSvc.processingTime && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-300">अनुमानित समय:</span>
                      <span className="font-semibold text-white">{matchedSvc.processingTime}</span>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => onApplyServiceByTitle(selectedArticle.serviceTitleMatch)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 bg-orange-500 rounded-xl hover:bg-orange-400 shadow-md transition-colors cursor-pointer"
              >
                {selectedArticle.applyButtonLabel}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onGoTrack}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 transition-colors cursor-pointer"
              >
                <SearchCheck className="w-4 h-4 text-orange-300" />
                पहले से किए आवेदन ट्रैक करें
              </button>

              <a
                href={`https://wa.me/${waDigits}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-500 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                व्हाट्सएप पर सहायता लें
              </a>
            </div>
          </aside>
        </section>

        {/* Related Guides */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
          <h2 className="text-xl font-serif font-bold text-[#0a2240] mb-5">अन्य उपयोगी गाइड</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onSelectArticle(art.id)}
                className="text-left bg-white border border-slate-200 hover:border-orange-400 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div>
                  <span className="text-xs font-bold text-orange-600">{art.category}</span>
                  <h3 className="text-sm font-bold text-[#0a2240] mt-1.5 leading-snug">
                    {art.title}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0a2240]">
                  पूरी गाइड पढ़ें
                  <ArrowRight className="w-3.5 h-3.5 text-orange-600" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Guides listing view
  return (
    <div>
      <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
        />
        <div className="relative max-w-6xl mx-auto">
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
            <span className="text-xs font-bold text-orange-400 tracking-wider">
              सहायता गाइड एवं लेख · {GUIDE_ARTICLES.length} संपूर्ण गाइड
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white">
            सरकारी सेवाओं की आसान गाइड व लेख
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl leading-relaxed">
            पैन कार्ड, UP फैमिली आईडी, आयुष्मान कार्ड, आय/जाति/निवास, राशन कार्ड, वोटर आईडी, ड्राइविंग
            लाइसेंस और स्कॉलरशिप के जरूरी कागज़ात, सही तरीका और सीधे आवेदन करने की पूरी जानकारी।
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
        {/* Search & Category Filter */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="गाइड या दस्तावेज़ खोजें (उदा. पैन कार्ड, फैमिली आईडी, आयुष्मान, आय प्रमाण)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory('All')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                category === 'All'
                  ? 'bg-[#0a2240] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-orange-50 hover:text-orange-700'
              }`}
            >
              सभी गाइड ({GUIDE_ARTICLES.length})
            </button>
            {GUIDE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  category === cat
                    ? 'bg-[#0a2240] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-orange-50 hover:text-orange-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Articles Grid */}
        {filteredArticles.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-orange-500 mx-auto" />
            <p className="text-base font-bold text-[#0a2240]">कोई गाइड नहीं मिली</p>
            <p className="text-sm text-slate-600">कृपया दूसरा शब्द या श्रेणी चुनकर दोबारा खोजें।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((art) => (
              <article
                key={art.id}
                className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-6 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-orange-700">{art.category}</span>
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {art.readTime}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#0a2240] leading-snug">
                    {art.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{art.summary}</p>
                  <p className="text-xs text-slate-500 pt-1">
                    {art.documents.length} मुख्य दस्तावेज़ · {art.steps.length} आसान स्टेप
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onSelectArticle(art.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0a2240] bg-slate-100 hover:bg-orange-50 hover:text-orange-700 rounded-xl transition cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    पूरी गाइड पढ़ें
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyServiceByTitle(art.serviceTitleMatch)}
                    className="inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl transition cursor-pointer"
                  >
                    आवेदन करें
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
