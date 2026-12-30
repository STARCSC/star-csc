import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Landmark,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  PauseCircle,
  Phone,
  SearchCheck,
  ShieldCheck,
  User,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  CENTER_STATUS_META,
  FaqItem,
  GENERATED_IMAGES,
  NoticeItem,
  ServiceCategory,
  ServiceItem,
  SiteSettings,
} from '../types';
import {
  formatWhatsAppNumber,
  sanitizeIndianPhone,
} from '../services/firestoreService';
import { ServiceDetailModal } from './ServiceDetailModal';
import { ServicesPage } from './pages/ServicesPage';
import { NoticesPage } from './pages/NoticesPage';
import { TrackPage } from './pages/TrackPage';
import { GuidesPage } from './pages/GuidesPage';
import { GUIDE_ARTICLES } from '../data/articlesData';
import {
  AboutPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/InfoPages';

const ToolsPage = lazy(() =>
  import('./pages/ToolsPage').then((mod) => ({ default: mod.ToolsPage }))
);

export type PublicPage =
  | 'home'
  | 'services'
  | 'guides'
  | 'notices'
  | 'track'
  | 'tools'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms';

function readRouteFromHash(): { page: PublicPage; guideId: string | null } {
  const clean = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  const parts = clean.split('/').filter(Boolean);
  const first = (parts[0] || '').toLowerCase();
  if (first === 'services') return { page: 'services', guideId: null };
  if (first === 'guides' || first === 'articles' || first === 'blog') {
    return { page: 'guides', guideId: parts[1] ? decodeURIComponent(parts[1]) : null };
  }
  if (first === 'notices') return { page: 'notices', guideId: null };
  if (first === 'track') return { page: 'track', guideId: null };
  if (first === 'tools') return { page: 'tools', guideId: null };
  if (first === 'about' || first === 'about-us') return { page: 'about', guideId: null };
  if (first === 'contact' || first === 'contact-us') return { page: 'contact', guideId: null };
  if (first === 'privacy' || first === 'privacy-policy') return { page: 'privacy', guideId: null };
  if (first === 'terms' || first === 'terms-and-conditions' || first === 'disclaimer') {
    return { page: 'terms', guideId: null };
  }
  return { page: 'home', guideId: null };
}

interface PublicPortalProps {
  settings: SiteSettings;
  services: ServiceItem[];
  notices: NoticeItem[];
  faqs: FaqItem[];
  isLoading: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  onOpenAdmin: () => void;
}

export function PublicPortal({
  settings,
  services,
  notices,
  faqs,
  isLoading,
  isAdmin,
  onOpenAdmin,
}: PublicPortalProps) {
  const [activePage, setActivePage] = useState<PublicPage>(() => readRouteFromHash().page);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(() => readRouteFromHash().guideId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoMenuOpen, setInfoMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'All' | ServiceCategory>('All');
  const [activeServiceModal, setActiveServiceModal] = useState<ServiceItem | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [ownerImgFailed, setOwnerImgFailed] = useState(false);
  const [catImgFailed, setCatImgFailed] = useState<Record<string, boolean>>({});
  const [trackPrefill, setTrackPrefill] = useState('');
  const [preselectedApplyService, setPreselectedApplyService] = useState<ServiceItem | null>(null);

  const waDigits = formatWhatsAppNumber(settings.whatsapp || settings.phone);
  const statusMeta = CENTER_STATUS_META[settings.centerStatus] ?? CENTER_STATUS_META.open;

  useEffect(() => {
    const onHashChange = () => {
      const next = readRouteFromHash();
      setActivePage(next.page);
      setActiveGuideId(next.guideId);
      setInfoMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (
    page: PublicPage,
    options?: {
      category?: 'All' | ServiceCategory;
      scrollToContact?: boolean;
      guideId?: string | null;
    }
  ) => {
    setMobileMenuOpen(false);
    setInfoMenuOpen(false);
    if (options?.category) {
      setSelectedCategory(options.category);
    }
    const nextGuideId = page === 'guides' ? (options?.guideId ?? null) : null;
    setActiveGuideId(nextGuideId);

    const nextHash =
      page === 'home'
        ? '#/'
        : page === 'guides' && nextGuideId
          ? `#/guides/${encodeURIComponent(nextGuideId)}`
          : `#/${page}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    setActivePage(page);

    if (options?.scrollToContact && page === 'home') {
      requestAnimationFrame(() => {
        setTimeout(() => {
          document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
        }, 50);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRequestService = (svc: ServiceItem) => {
    setPreselectedApplyService(svc);
    navigateTo('services');
    requestAnimationFrame(() => {
      setTimeout(() => {
        document.getElementById('csc-apply-form')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    });
  };

  const handleApplyServiceByTitle = (serviceTitle: string) => {
    const target = serviceTitle.trim().toLowerCase();
    const matched =
      services.find((s) => s.title.trim().toLowerCase() === target) ||
      services.find((s) => s.title.toLowerCase().includes(target)) ||
      services.find((s) => target.includes(s.title.toLowerCase()));
    if (matched) {
      handleRequestService(matched);
      return;
    }
    navigateTo('services', { category: 'All' });
    requestAnimationFrame(() => {
      setTimeout(() => {
        document.getElementById('csc-apply-form')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    });
  };

  const categoryHighlights = [
    {
      title: 'सरकारी सेवाएं व पहचान',
      subtitle: 'पैन कार्ड, वोटर आईडी, पासपोर्ट, ड्राइविंग लाइसेंस, आयुष्मान व लेबर कार्ड',
      category: 'सरकारी सेवाएं' as ServiceCategory,
      image: GENERATED_IMAGES.identityDocs,
      icon: FileText,
    },
    {
      title: 'बैंकिंग, बीमा व बिल',
      subtitle: 'AEPS नकद निकासी, मनी ट्रांसफर, वाहन बीमा व बिजली बिल भुगतान',
      category: 'बैंकिंग व बीमा' as ServiceCategory,
      image: GENERATED_IMAGES.bankingDigital,
      icon: Landmark,
    },
    {
      title: 'e-District व लाइसेंस',
      subtitle: 'आय, जाति, निवास, राशन कार्ड, EWS, हैसियत व अन्य प्रमाण पत्र',
      category: 'e-District व लाइसेंस' as ServiceCategory,
      image: GENERATED_IMAGES.certificatesForms,
      icon: ShieldCheck,
    },
  ];

  const navLinks: { id: PublicPage; label: string }[] = [
    { id: 'home', label: 'होम' },
    { id: 'services', label: 'सेवाएं' },
    { id: 'guides', label: 'गाइड / लेख' },
    { id: 'notices', label: 'सूचनाएं' },
    { id: 'track', label: 'ट्रैक करें' },
    { id: 'tools', label: 'टूल्स' },
  ];

  const infoLinks: { id: PublicPage; label: string }[] = [
    { id: 'about', label: 'हमारे बारे में (About Us)' },
    { id: 'contact', label: 'संपर्क करें (Contact Us)' },
    { id: 'privacy', label: 'गोपनीयता नीति (Privacy Policy)' },
    { id: 'terms', label: 'नियम व शर्तें (Terms & Disclaimer)' },
  ];

  const isInfoPageActive =
    activePage === 'about' ||
    activePage === 'contact' ||
    activePage === 'privacy' ||
    activePage === 'terms';

  const statusIcon =
    settings.centerStatus === 'open' ? (
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
    ) : settings.centerStatus === 'break' ? (
      <PauseCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
    ) : (
      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
    );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans flex flex-col">
      {/* Slim Official Top Contact Ribbon */}
      <div className="bg-[#07192f] text-slate-200 text-xs py-2 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {statusIcon}
              <span className="text-orange-300 font-semibold">{statusMeta.label}</span>
            </span>
            <span className="hidden sm:inline text-slate-500" aria-hidden="true">
              |
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              {settings.weekdayHours}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={`tel:${sanitizeIndianPhone(settings.phone)}`}
              className="inline-flex items-center gap-1.5 font-mono font-semibold text-white hover:text-orange-400 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-orange-400" />
              {settings.phone}
            </a>
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              व्हाट्सएप
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm border-t-4 border-t-orange-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 sm:gap-3 font-serif font-bold text-base sm:text-lg tracking-wide text-[#0a2240] whitespace-nowrap shrink-0 min-w-0 max-w-[260px] sm:max-w-none cursor-pointer text-left"
          >
            <img
              src={GENERATED_IMAGES.logo}
              alt={`${settings.shopName} लोगो`}
              className="w-11 h-11 rounded-full object-cover bg-white ring-2 ring-orange-500/40 shadow-xs shrink-0"
            />
            <span className="truncate">{settings.shopName}</span>
          </button>

          <nav className="hidden md:flex items-center gap-1 lg:gap-2 text-sm font-semibold text-slate-700">
            {navLinks.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-orange-50 text-orange-700 font-bold border-b-2 border-orange-500'
                      : 'hover:text-orange-600 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="relative">
              <button
                type="button"
                aria-expanded={infoMenuOpen}
                onClick={() => setInfoMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isInfoPageActive
                    ? 'bg-orange-50 text-orange-700 font-bold border-b-2 border-orange-500'
                    : 'hover:text-orange-600 hover:bg-slate-50'
                }`}
              >
                जानकारी
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${infoMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {infoMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setInfoMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-200 border-t-2 border-t-orange-500 rounded-xl shadow-xl py-1.5 z-40">
                    {infoLinks.map((item) => {
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateTo(item.id)}
                          className={`w-full text-left px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-orange-50 text-orange-700 font-bold'
                              : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAdmin ? 'एडमिन पैनल' : 'एडमिन लॉगिन'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="मेनू खोलें"
              className="md:hidden p-2 rounded-lg text-[#0a2240] hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-slate-100 bg-white px-4 py-3 flex flex-col gap-1">
            {navLinks.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`text-left px-3 py-2.5 text-sm rounded-lg cursor-pointer ${
                    isActive
                      ? 'bg-orange-50 text-orange-700 font-bold'
                      : 'font-semibold text-[#0a2240] hover:bg-orange-50 hover:text-orange-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="my-1.5 border-t border-slate-100" />
            <p className="px-3 pt-1 pb-0.5 text-[11px] font-bold text-slate-400">
              जानकारी एवं नीतियाँ
            </p>
            {infoLinks.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`text-left px-3 py-2 text-sm rounded-lg cursor-pointer ${
                    isActive
                      ? 'bg-orange-50 text-orange-700 font-bold'
                      : 'font-semibold text-slate-700 hover:bg-orange-50 hover:text-orange-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1">
        {activePage === 'services' && (
          <ServicesPage
            services={services}
            settings={settings}
            isLoading={isLoading}
            isAdmin={isAdmin}
            selectedCategory={selectedCategory}
            preselectedApplyService={preselectedApplyService}
            onSelectCategory={setSelectedCategory}
            onClearPreselectedApply={() => setPreselectedApplyService(null)}
            onBackHome={() => navigateTo('home')}
            onOpenAdmin={onOpenAdmin}
            onViewDocuments={setActiveServiceModal}
            onApplyService={handleRequestService}
            onGoToTrack={(code) => {
              setTrackPrefill(code);
              navigateTo('track');
            }}
          />
        )}

        {activePage === 'guides' && (
          <GuidesPage
            services={services}
            settings={settings}
            activeArticleId={activeGuideId}
            onSelectArticle={(id) => navigateTo('guides', { guideId: id })}
            onBackHome={() => navigateTo('home')}
            onApplyServiceByTitle={handleApplyServiceByTitle}
            onGoTrack={() => navigateTo('track')}
          />
        )}

        {activePage === 'notices' && (
          <NoticesPage
            notices={notices}
            isLoading={isLoading}
            isAdmin={isAdmin}
            onBackHome={() => navigateTo('home')}
            onOpenAdmin={onOpenAdmin}
          />
        )}

        {activePage === 'track' && (
          <TrackPage
            settings={settings}
            services={services}
            initialCode={trackPrefill}
            onBackHome={() => navigateTo('home')}
            onGoToContact={() => navigateTo('home', { scrollToContact: true })}
          />
        )}

        {activePage === 'tools' && (
          <Suspense
            fallback={
              <div className="min-h-[50vh] flex items-center justify-center p-8">
                <div className="text-center space-y-2.5">
                  <div className="w-8 h-8 border-2 border-[#0a2240] border-t-orange-500 rounded-full animate-spin mx-auto" />
                  <p className="text-sm font-semibold text-[#0a2240]">टूल्स लोड हो रहे हैं...</p>
                </div>
              </div>
            }
          >
            <ToolsPage onBackHome={() => navigateTo('home')} />
          </Suspense>
        )}

        {activePage === 'about' && (
          <AboutPage
            settings={settings}
            onBackHome={() => navigateTo('home')}
            onGoServices={() => navigateTo('services', { category: 'All' })}
            onGoContact={() => navigateTo('contact')}
            onGoTrack={() => navigateTo('track')}
          />
        )}

        {activePage === 'contact' && (
          <ContactPage
            settings={settings}
            onBackHome={() => navigateTo('home')}
            onGoServices={() => navigateTo('services', { category: 'All' })}
            onGoTrack={() => navigateTo('track')}
          />
        )}

        {activePage === 'privacy' && (
          <PrivacyPolicyPage
            settings={settings}
            onBackHome={() => navigateTo('home')}
            onGoContact={() => navigateTo('contact')}
          />
        )}

        {activePage === 'terms' && (
          <TermsPage
            settings={settings}
            onBackHome={() => navigateTo('home')}
            onGoContact={() => navigateTo('contact')}
          />
        )}

        {activePage === 'home' && (
          <>
            {/* Hero Section */}
            <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-14 sm:py-20 px-4 sm:px-6 overflow-hidden border-b-4 border-b-orange-500">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-orange-500/10 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-blue-400/10 blur-3xl"
              />

              <div className="relative max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center">
                    <div className="flex items-center gap-4 mb-5">
                      <img
                        src={GENERATED_IMAGES.logo}
                        alt={`${settings.shopName} आधिकारिक प्रतीक`}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover bg-white ring-2 ring-orange-400 shadow-xl shrink-0"
                      />
                      {settings.regionalLabel && (
                        <p className="text-xs sm:text-sm font-bold text-orange-400 tracking-wide leading-snug">
                          {settings.regionalLabel}
                        </p>
                      )}
                    </div>
                    <h1
                      className="font-serif font-bold tracking-wide text-white leading-[1.2] mb-5"
                      style={{
                        fontSize: 'clamp(1.95rem, 3.6vw, 3rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {settings.heroHeadline}
                    </h1>
                    <div className="h-1 w-20 bg-orange-500 rounded-full mb-5" />
                    <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl mb-8">
                      {settings.heroDescription}
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => navigateTo('services', { category: 'All' })}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-slate-950 bg-orange-500 rounded-xl hover:bg-orange-400 shadow-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        सेवाएं व शुल्क देखें
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('track')}
                        className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        आवेदन ट्रैक करें
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6 flex">
                    <div className="relative w-full aspect-[16/9] lg:aspect-auto lg:min-h-[360px] rounded-2xl overflow-hidden border-2 border-orange-500/60 shadow-2xl bg-[#07192f]">
                      {!heroImgFailed && settings.heroImageUrl ? (
                        <img
                          src={settings.heroImageUrl}
                          alt={`${settings.shopName} सेवा केंद्र`}
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#07192f] to-[#12396b] flex flex-col items-center justify-center p-8 text-white text-center">
                          <Building2 className="w-12 h-12 mb-3 text-orange-400" />
                          <p className="text-xl font-serif font-bold">{settings.shopName}</p>
                          <p className="text-sm text-slate-300 mt-1">{settings.cityDistrict}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4-column info strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12 pt-8 border-t border-white/15">
                  <div>
                    <p className="text-xs font-semibold text-orange-300 mb-1">केंद्र की स्थिति</p>
                    <p className="text-sm font-bold text-white flex items-center gap-1.5">
                      {statusIcon}
                      {statusMeta.label}
                    </p>
                    {settings.statusNote && (
                      <p className="text-xs text-slate-300 mt-1">{settings.statusNote}</p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-orange-300 mb-1">खुलने का समय</p>
                    <p className="text-sm font-bold text-white">{settings.weekdayHours}</p>
                    <p className="text-xs text-slate-300 mt-1">{settings.sundayHours}</p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-orange-300 mb-1">संपर्क नंबर</p>
                    <a
                      href={`tel:${sanitizeIndianPhone(settings.phone)}`}
                      className="text-sm font-bold text-white hover:text-orange-400 font-mono tabular-nums inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-orange-400" />
                      {settings.phone}
                    </a>
                    <p className="text-xs text-slate-300 mt-1">{settings.cityDistrict}</p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-orange-300 mb-1">व्हाट्सएप सहायता</p>
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-bold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      दस्तावेज़ भेजें / चैट करें
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                    <p className="text-xs text-slate-300 mt-1">PDF प्रिंट व तुरंत जानकारी</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Page Navigation Cards (Separate Pages Entry Points) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <button
                  type="button"
                  onClick={() => navigateTo('services', { category: 'All' })}
                  className="group text-left bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center mb-4">
                      <FileText className="w-5 h-5" />
                    </div>
                    <h2 className="text-xl font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors">
                      सेवाएं एवं शुल्क
                    </h2>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      सभी सरकारी व डिजिटल सेवाओं की सूची, शुल्क और ज़रूरी कागज़ात अलग पेज पर देखें।
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600">
                    सेवाएं पेज खोलें
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('notices')}
                  className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center mb-4">
                      <Bell className="w-5 h-5" />
                    </div>
                    <h2 className="text-xl font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors">
                      महत्वपूर्ण सूचनाएं
                    </h2>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      ताज़ा सरकारी अपडेट्स, अंतिम तिथि और केंद्र की घोषणाएं सूचना पेज पर पढ़ें।
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600">
                    सूचनाएं पेज खोलें
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('track')}
                  className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center mb-4">
                      <SearchCheck className="w-5 h-5" />
                    </div>
                    <h2 className="text-xl font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors">
                      आवेदन ट्रैक करें
                    </h2>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      अपनी आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या डालकर स्थिति व भुगतान स्लिप देखें।
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600">
                    ट्रैक पेज खोलें
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('tools')}
                  className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center mb-4">
                      <Wrench className="w-5 h-5" />
                    </div>
                    <h2 className="text-xl font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors">
                      डिजिटल टूल्स
                    </h2>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      PDF मर्ज/कंप्रेस, JPG ↔ PDF (KB कंट्रोल), और AI बैकग्राउंड रिमूवर व फोटो एडिटर।
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600">
                    टूल्स पेज खोलें
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              </div>
            </section>

            {/* Featured Visual Categories -> open Services Page filtered */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="h-0.5 w-10 bg-orange-500" />
                  <span className="text-xs font-bold text-orange-600 tracking-wider">
                    प्रमुख क्षेत्र
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-wide text-[#0a2240]">
                  हमारी प्रमुख सुविधाएं
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {categoryHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => navigateTo('services', { category: item.category })}
                      className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl shadow-sm overflow-hidden transition-all cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        {!catImgFailed[item.category] ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setCatImgFailed((prev) => ({ ...prev, [item.category]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                            <Icon className="w-10 h-10" />
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="text-lg font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors flex items-center justify-between gap-2">
                          {item.title}
                          <ArrowRight className="w-4 h-4 text-orange-500 shrink-0" />
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Owner Details & Contact Section */}
            <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Owner Details Card */}
                <div className="lg:col-span-7 bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-md p-6 sm:p-8 flex flex-col justify-center">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 sm:gap-8 items-center">
                    <div className="sm:col-span-5 flex justify-center">
                      <div className="relative w-full max-w-[240px] sm:max-w-none aspect-[4/5] rounded-2xl overflow-hidden border-2 border-orange-500/70 ring-4 ring-orange-50 shadow-lg bg-[#07192f]">
                        {!ownerImgFailed ? (
                          <img
                            src="/assets/aistudio/unnam_99f40c17.jpg"
                            alt={`${settings.proprietorName || settings.shopName} - केंद्र संचालक`}
                            onError={() => setOwnerImgFailed(true)}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#07192f] to-[#12396b] text-white p-6 text-center">
                            <User className="w-16 h-16 text-orange-400 mb-3" />
                            <p className="font-serif font-bold text-lg">
                              {settings.proprietorName || settings.shopName}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-7 space-y-4">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <div className="h-0.5 w-8 bg-orange-500" />
                          <span className="text-xs font-bold text-orange-600 tracking-wider">
                            केंद्र संचालक / ऑनर विवरण
                          </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-wide text-[#0a2240]">
                          {settings.proprietorName || settings.shopName}
                        </h2>
                        <p className="text-sm font-semibold text-slate-600 mt-1 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
                          अधिकृत CSC / जन सेवा केंद्र संचालक · {settings.shopName}
                        </p>
                      </div>

                      {settings.aboutText && (
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {settings.aboutText}
                        </p>
                      )}

                      <div className="space-y-2.5 pt-3 border-t border-slate-100 text-sm">
                        <a
                          href={`tel:${sanitizeIndianPhone(settings.phone)}`}
                          className="flex items-center gap-2.5 font-mono font-bold text-[#0a2240] hover:text-orange-600 transition-colors"
                        >
                          <Phone className="w-4 h-4 text-orange-600 shrink-0" />
                          {settings.phone}
                        </a>
                        {settings.email && (
                          <a
                            href={`mailto:${settings.email}`}
                            className="flex items-center gap-2.5 text-slate-700 hover:text-orange-600 transition-colors break-all"
                          >
                            <Mail className="w-4 h-4 text-orange-600 shrink-0" />
                            <span>{settings.email}</span>
                          </a>
                        )}
                        {settings.cityDistrict && (
                          <p className="flex items-center gap-2.5 text-slate-700">
                            <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
                            <span>{settings.cityDistrict}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <a
                          href={`tel:${sanitizeIndianPhone(settings.phone)}`}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-sm transition-colors whitespace-nowrap"
                        >
                          <Phone className="w-4 h-4" />
                          सीधे कॉल करें
                        </a>
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                            `नमस्ते ${settings.proprietorName || settings.shopName}, मुझे जन सेवा केंद्र की सेवा के बारे में जानकारी चाहिए।`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 shadow-sm transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4" />
                          व्हाट्सएप चैट
                        </a>
                        <button
                          type="button"
                          onClick={() => navigateTo('services', { category: 'All' })}
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-orange-600 hover:text-orange-700 px-2 py-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          सेवाएं देखें
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Center Info */}
                <aside className="lg:col-span-5 flex">
                  <div className="w-full bg-white border border-slate-200 border-t-4 border-t-[#0a2240] rounded-2xl shadow-sm p-6 sm:p-8 flex flex-col justify-between space-y-5">
                    <div className="space-y-5">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <div className="h-0.5 w-8 bg-[#0a2240]" />
                          <span className="text-xs font-bold text-slate-500 tracking-wider">
                            केंद्र का पता व समय
                          </span>
                        </div>
                        <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#0a2240]">
                          हमारे केंद्र पर पधारें
                        </h3>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-slate-100 text-sm">
                        <div className="flex items-start gap-3">
                          <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
                          <div>
                            <p className="font-bold text-[#0a2240]">{settings.address}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{settings.cityDistrict}</p>
                            {settings.mapUrl && (
                              <a
                                href={settings.mapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline mt-1.5"
                              >
                                गूगल मैप पर देखें
                                <ArrowUpRight className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <Clock className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
                          <div>
                            <p className="font-bold text-[#0a2240]">{settings.weekdayHours}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{settings.sundayHours}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <span className="mt-0.5">{statusIcon}</span>
                          <div>
                            <p className="font-bold text-[#0a2240]">{statusMeta.label}</p>
                            {settings.statusNote && (
                              <p className="text-xs text-slate-500 mt-0.5">{settings.statusNote}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => navigateTo('services', { category: 'All' })}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-slate-100 border border-slate-200 rounded-xl hover:bg-orange-50 hover:border-orange-300 hover:text-orange-700 transition-colors cursor-pointer"
                      >
                        <FileText className="w-4 h-4" />
                        ऑनलाइन सेवा आवेदन शुरू करें
                      </button>
                    </div>
                  </div>
                </aside>
              </div>
            </section>

            {/* Featured Service Guides & Articles */}
            <section id="guides" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="h-0.5 w-10 bg-orange-500" />
                    <span className="text-xs font-bold text-orange-600 tracking-wider">
                      उपयोगी गाइड व लेख
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-wide text-[#0a2240]">
                    कैसे बनाएं और क्या कागज़ात लगेंगे?
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    पैन कार्ड, UP फैमिली आईडी, आयुष्मान, आय/जाति/निवास व अन्य सेवाओं की {GUIDE_ARTICLES.length} आसान गाइड पढ़ें और सीधे आवेदन करें।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('guides', { guideId: null })}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-sm transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  सभी {GUIDE_ARTICLES.length} गाइड देखें
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {GUIDE_ARTICLES.filter((a) => a.featured)
                  .slice(0, 4)
                  .map((art) => (
                    <article
                      key={art.id}
                      className="bg-white border border-slate-200 border-t-4 border-t-[#0a2240] hover:border-t-orange-500 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <span className="text-xs font-bold text-orange-700">{art.category}</span>
                        <h3 className="text-sm sm:text-base font-bold text-[#0a2240] leading-snug">
                          {art.title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {art.summary}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => navigateTo('guides', { guideId: art.id })}
                          className="flex-1 text-center px-3 py-2 text-xs font-bold text-[#0a2240] bg-slate-100 hover:bg-orange-50 hover:text-orange-700 rounded-lg transition cursor-pointer"
                        >
                          गाइड पढ़ें
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyServiceByTitle(art.serviceTitleMatch)}
                          className="px-3 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-lg transition cursor-pointer"
                        >
                          आवेदन करें
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            </section>

            {/* FAQs */}
            {faqs.length > 0 && (
              <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 pb-20">
                <div className="text-center mb-8">
                  <div className="flex items-center justify-center gap-3 mb-2">
                    <div className="h-0.5 w-10 bg-orange-500" />
                    <span className="text-xs font-bold text-orange-600 tracking-wider">
                      सहायता केंद्र
                    </span>
                    <div className="h-0.5 w-10 bg-orange-500" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-wide text-[#0a2240]">
                    अक्सर पूछे जाने वाले सवाल
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">आपकी शंकाओं के तुरंत उत्तर</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm divide-y divide-slate-100 overflow-hidden">
                  {faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-orange-50/40 transition-colors cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-bold text-[#0a2240]">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-orange-600 shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Official Footer */}
      <footer className="bg-[#07192f] text-slate-300 text-xs border-t-4 border-t-orange-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 flex items-start gap-4">
            <img
              src={GENERATED_IMAGES.logo}
              alt={`${settings.shopName} लोगो`}
              className="w-14 h-14 rounded-full object-cover bg-white ring-2 ring-orange-500/60 shadow-md shrink-0 mt-0.5"
            />
            <div className="space-y-1.5">
              <p className="text-lg font-serif font-bold tracking-wide text-white">
                {settings.shopName}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {settings.footerDisclaimer}
              </p>
              <p className="text-xs text-slate-400 pt-1">
                {settings.address}, {settings.cityDistrict}
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-bold text-orange-400 tracking-wider">मुख्य लिंक</h3>
            <div className="flex flex-col items-start gap-2 text-sm font-semibold text-slate-200">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                होम
              </button>
              <button
                type="button"
                onClick={() => navigateTo('services', { category: 'All' })}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                सेवाएं
              </button>
              <button
                type="button"
                onClick={() => navigateTo('guides', { guideId: null })}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                गाइड / लेख ({GUIDE_ARTICLES.length})
              </button>
              <button
                type="button"
                onClick={() => navigateTo('notices')}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                सूचनाएं
              </button>
              <button
                type="button"
                onClick={() => navigateTo('track')}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                ट्रैक करें
              </button>
              <button
                type="button"
                onClick={() => navigateTo('tools')}
                className="hover:text-orange-400 transition-colors cursor-pointer"
              >
                टूल्स
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-orange-400 hover:text-orange-300 font-bold cursor-pointer"
              >
                {isAdmin ? 'एडमिन पैनल' : 'एडमिन लॉगिन'}
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-bold text-orange-400 tracking-wider">
              जानकारी एवं नीतियाँ
            </h3>
            <div className="flex flex-col items-start gap-2 text-sm font-semibold text-slate-200">
              <button
                type="button"
                onClick={() => navigateTo('about')}
                className="hover:text-orange-400 transition-colors cursor-pointer text-left"
              >
                हमारे बारे में (About Us)
              </button>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className="hover:text-orange-400 transition-colors cursor-pointer text-left"
              >
                संपर्क करें (Contact Us)
              </button>
              <button
                type="button"
                onClick={() => navigateTo('privacy')}
                className="hover:text-orange-400 transition-colors cursor-pointer text-left"
              >
                गोपनीयता नीति (Privacy Policy)
              </button>
              <button
                type="button"
                onClick={() => navigateTo('terms')}
                className="hover:text-orange-400 transition-colors cursor-pointer text-left"
              >
                नियम, शर्तें व अस्वीकरण (Terms & Disclaimer)
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800/90">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} {settings.shopName}. सर्वाधिकार सुरक्षित।</p>
            <p className="font-mono">
              {settings.email} · +91 {settings.phone}
            </p>
          </div>
        </div>
      </footer>

      <ServiceDetailModal
        service={activeServiceModal}
        whatsappNumber={waDigits}
        onClose={() => setActiveServiceModal(null)}
        onRequest={handleRequestService}
      />
    </div>
  );
}
