import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  IdCard,
  Landmark,
  LayoutGrid,
  List,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Wheat,
} from 'lucide-react';
import {
  CATEGORY_LABELS_HI,
  SERVICE_CATEGORIES,
  ServiceCategory,
  ServiceItem,
  SiteSettings,
} from '../../types';
import { CscApplyForm } from '../CscApplyForm';

interface ServicesPageProps {
  services: ServiceItem[];
  settings: SiteSettings;
  isLoading: boolean;
  isAdmin: boolean;
  selectedCategory: 'All' | ServiceCategory;
  preselectedApplyService: ServiceItem | null;
  onSelectCategory: (cat: 'All' | ServiceCategory) => void;
  onClearPreselectedApply: () => void;
  onBackHome: () => void;
  onOpenAdmin: () => void;
  onViewDocuments: (svc: ServiceItem) => void;
  onApplyService: (svc: ServiceItem) => void;
  onGoToTrack: (code: string) => void;
}

function getCategoryIcon(cat: string) {
  if (cat.includes('सरकारी') || cat === 'Identity & KYC') return IdCard;
  if (cat.includes('e-District') || cat === 'Certificates') return ShieldCheck;
  if (cat.includes('बैंकिंग') || cat === 'Banking & Bills') return Landmark;
  if (cat.includes('कृषि')) return Wheat;
  if (cat.includes('शिक्षा') || cat === 'Online Forms') return GraduationCap;
  if (cat.includes('प्रिंटिंग') || cat === 'Print & Photo') return Printer;
  return FileText;
}

export function ServicesPage({
  services,
  settings,
  isLoading,
  isAdmin,
  selectedCategory,
  preselectedApplyService,
  onSelectCategory,
  onClearPreselectedApply,
  onBackHome,
  onOpenAdmin,
  onViewDocuments,
  onApplyService,
  onGoToTrack,
}: ServicesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grouped' | 'cards'>('grouped');

  const availableCategories = useMemo(() => {
    const builtInSet = new Set<string>(SERVICE_CATEGORIES);
    const ordered: string[] = [];
    for (const c of SERVICE_CATEGORIES) {
      if (services.some((s) => s.category === c)) ordered.push(c);
    }
    for (const svc of services) {
      if (svc.category && !builtInSet.has(svc.category) && !ordered.includes(svc.category)) {
        ordered.push(svc.category);
      }
    }
    return ['All', ...ordered] as ('All' | ServiceCategory)[];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((svc) => {
      const catMatch = selectedCategory === 'All' || svc.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const catLabel = (CATEGORY_LABELS_HI[svc.category] || svc.category).toLowerCase();
      return (
        svc.title.toLowerCase().includes(q) ||
        svc.subtitle.toLowerCase().includes(q) ||
        svc.category.toLowerCase().includes(q) ||
        catLabel.includes(q) ||
        svc.description.toLowerCase().includes(q) ||
        (svc.feeNote || '').toLowerCase().includes(q) ||
        svc.documents.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [services, selectedCategory, searchQuery]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, ServiceItem[]>();
    for (const svc of filteredServices) {
      const key = svc.category || 'सरकारी सेवाएं';
      const list = map.get(key) || [];
      list.push(svc);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filteredServices]);

  const scrollToApply = () => {
    document.getElementById('csc-apply-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* Page Banner — matching website navy & saffron theme */}
      <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
        />
        <div className="relative max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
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
                अधिकृत सूची · कुल {services.length} सेवाएं
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white">
              सेवाएं, शुल्क एवं ऑनलाइन आवेदन
            </h1>
            <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
              किसी भी सेवा पर क्लिक करें—आवश्यक दस्तावेज़ और शुल्क देखकर सीधे ऑनलाइन आवेदन व डिजिटल पावती रसीद प्राप्त करें।
            </p>
          </div>
          <button
            type="button"
            onClick={scrollToApply}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 bg-orange-500 rounded-xl hover:bg-orange-400 shadow-md transition-colors cursor-pointer shrink-0 self-start lg:self-auto"
          >
            <QrCode className="w-4 h-4" />
            सीधे ऑनलाइन आवेदन फॉर्म खोलें
          </button>
        </div>
      </section>

      {/* Catalog Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        {/* Tip Banner */}
        <div className="bg-orange-50 border border-orange-200 border-l-4 border-l-orange-500 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold text-[#0a2240]">
          टिप: किसी भी सेवा पर क्लिक करके ज़रूरी दस्तावेज़ व शुल्क की पूरी सूची देखें और एक क्लिक में ऑनलाइन फॉर्म भरें।
        </div>

        {/* Filters + Search + View Switch */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-2 lg:pb-0"
            role="tablist"
            aria-label="सेवा श्रेणी चुनें"
          >
            {availableCategories.map((cat) => {
              const active = selectedCategory === cat;
              const label = cat === 'All' ? 'सभी सेवाएं' : CATEGORY_LABELS_HI[cat] || cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0a2240] text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-orange-300 hover:bg-orange-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="खोजें: पैन, आधार, आय, बिजली..."
                aria-label="सेवा खोजें"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                aria-label="श्रेणीवार सूची"
                title="श्रेणीवार सूची"
                className={`p-2 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'grouped'
                    ? 'bg-[#0a2240] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="कार्ड दृश्य"
                title="कार्ड दृश्य"
                className={`p-2 rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-[#0a2240] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Service Listings */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-56 rounded-2xl bg-white border border-slate-200 p-6 animate-pulse flex flex-col justify-between shadow-sm"
              >
                <div className="space-y-3">
                  <div className="h-3 w-28 bg-slate-100 rounded" />
                  <div className="h-5 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                </div>
                <div className="h-9 w-full bg-slate-100 rounded-xl" />
              </div>
            ))}
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
            <FileText className="w-8 h-8 text-orange-500 mx-auto mb-3" />
            <h2 className="text-base font-bold text-[#0a2240]">
              {services.length === 0 ? 'अभी कोई सेवा जोड़ी नहीं गई है' : 'इस खोज से कोई सेवा नहीं मिली'}
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              {services.length === 0
                ? 'एडमिन लॉगिन करके "सेवाएं व शुल्क" में "48 CSC सेवाएं लोड करें" बटन से तुरंत सभी सेवाएं जोड़ें।'
                : 'दूसरा शब्द खोजें या "सभी सेवाएं" चुनें।'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {services.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onSelectCategory('All');
                  }}
                  className="px-4 py-2 text-sm font-bold text-[#0a2240] bg-orange-50 border border-orange-300 rounded-xl hover:bg-orange-100 transition-colors cursor-pointer"
                >
                  फ़िल्टर हटाएं
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
                >
                  {isAdmin ? 'एडमिन पैनल खोलें' : 'एडमिन लॉगिन'}
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'grouped' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {groupedByCategory.map(([cat, items]) => {
              const Icon = getCategoryIcon(cat);
              return (
                <article
                  key={cat}
                  className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-5 shadow-sm flex flex-col transition-colors"
                >
                  <div className="flex items-center gap-3 pb-3.5 mb-3.5 border-b border-slate-100">
                    <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-serif font-bold text-[#0a2240] leading-snug truncate">
                        {CATEGORY_LABELS_HI[cat] || cat}
                      </h2>
                      <p className="text-xs text-slate-500 font-semibold">{items.length} सेवाएं उपलब्ध</p>
                    </div>
                  </div>

                  <div className="space-y-2 flex-1">
                    {items.map((svc) => (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => onViewDocuments(svc)}
                        className="w-full text-left flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-orange-50 hover:border-orange-300 transition-all cursor-pointer group"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-orange-500 shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-[#0a2240] group-hover:text-orange-700 truncate">
                            {svc.title}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-lg shrink-0 group-hover:border-orange-300 group-hover:text-orange-700">
                          दस्तावेज़ व फीस
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((svc) => (
              <article
                key={svc.id}
                className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-6 shadow-sm flex flex-col justify-between transition-all"
              >
                <div>
                  <p className="text-xs text-slate-500 mb-2">
                    <span className="font-bold text-orange-600">
                      {CATEGORY_LABELS_HI[svc.category] || svc.category}
                    </span>
                    {svc.processingTime && (
                      <>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        <span className="font-medium">{svc.processingTime}</span>
                      </>
                    )}
                  </p>
                  <h2 className="text-lg font-bold text-[#0a2240] leading-snug">{svc.title}</h2>
                  {svc.subtitle && (
                    <p className="text-xs font-medium text-slate-500 mt-1">{svc.subtitle}</p>
                  )}
                  <p className="text-sm text-slate-600 leading-relaxed mt-3 line-clamp-2">
                    {svc.description}
                  </p>

                  {svc.documents.length > 0 && (
                    <p className="text-xs text-slate-500 mt-4">
                      <span className="font-bold text-[#0a2240]">दस्तावेज़:</span>{' '}
                      {svc.documents.slice(0, 2).join(', ')}
                      {svc.documents.length > 2 ? ` +${svc.documents.length - 2} और` : ''}
                    </p>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-2xl font-extrabold text-[#0a2240] font-mono tabular-nums leading-none">
                      ₹{svc.fee}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 truncate max-w-[140px]">
                      {svc.feeNote || 'केंद्र शुल्क'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDocuments(svc)}
                      className="px-3 py-2 text-xs font-bold text-[#0a2240] bg-white border border-orange-300 rounded-lg hover:bg-orange-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      कागज़ात
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyService(svc)}
                      className="px-3.5 py-2 text-xs font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      आवेदन करें
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Integrated Online Application, Pincode Lookup, Document Upload & BharatPe UPI Receipt Form */}
        <div className="pt-4">
          <CscApplyForm
            services={services}
            settings={settings}
            preselectedService={preselectedApplyService}
            onClearPreselected={onClearPreselectedApply}
            onGoToTrack={onGoToTrack}
          />
        </div>
      </section>
    </div>
  );
}

