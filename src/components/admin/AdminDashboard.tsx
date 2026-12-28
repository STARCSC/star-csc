import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  ExternalLink,
  FileText,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AdminUser,
  CENTER_STATUS_META,
  CenterStatus,
  CustomerInquiry,
  FaqItem,
  GENERATED_IMAGES,
  INQUIRY_STATUS_META,
  NoticeItem,
  PRIMARY_ADMIN_EMAIL,
  ServiceItem,
  SiteSettings,
} from '../../types';
import {
  CSC_REPLACED_FLAG,
  hasMigratedToCsc48,
} from '../../data/cscServicesData';
import {
  backfillTrackingCustomerNamesAdmin,
  fetchAllFaqsAdmin,
  fetchAllInquiriesAdmin,
  fetchAllNoticesAdmin,
  fetchAllServicesAdmin,
  listAdmins,
  replaceAllServicesWithCsc48,
  syncAllTrackingByPhoneAdmin,
  updateCenterStatusQuick,
} from '../../services/firestoreService';
import { AdminServicesTab } from './AdminServicesTab';
import { AdminRequestsTab } from './AdminRequestsTab';
import {
  AdminAccessTab,
  AdminFaqsTab,
  AdminNoticesTab,
  AdminSettingsTab,
} from './AdminContentTabs';
import { AdminBackupTab } from './AdminBackupTab';

type AdminTab =
  | 'overview'
  | 'requests'
  | 'services'
  | 'notices'
  | 'faqs'
  | 'settings'
  | 'backup'
  | 'admins';

interface Props {
  userEmail: string;
  settings: SiteSettings;
  onSettingsUpdated: (next: SiteSettings) => void;
  onPublicDataChanged: () => Promise<void>;
  onViewPublicSite: () => void;
  onSignOut: () => Promise<void>;
}

export function AdminDashboard({
  userEmail,
  settings,
  onSettingsUpdated,
  onPublicDataChanged,
  onViewPublicSite,
  onSignOut,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [replacingCsc, setReplacingCsc] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const autoReplaceAttemptedRef = useRef(false);
  const phoneSyncAttemptedRef = useRef(false);

  const isPrimaryAdmin = userEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [svc, ntc, fq, inq, adm] = await Promise.all([
        fetchAllServicesAdmin(),
        fetchAllNoticesAdmin(),
        fetchAllFaqsAdmin(),
        fetchAllInquiriesAdmin(),
        listAdmins(),
      ]);
      setServices(svc);
      setNotices(ntc);
      setFaqs(fq);
      setInquiries(inq);
      setAdmins(adm);

      if (inq.length > 0 && !phoneSyncAttemptedRef.current) {
        phoneSyncAttemptedRef.current = true;
        void Promise.all([
          syncAllTrackingByPhoneAdmin(inq, { onlyMissing: true }),
          backfillTrackingCustomerNamesAdmin(inq),
        ])
          .then(([syncRes, namesUpdated]) => {
            if (syncRes.phonesSynced > 0 || namesUpdated > 0) {
              const parts: string[] = [];
              if (syncRes.phonesSynced > 0) {
                parts.push(`${syncRes.phonesSynced} मोबाइल नंबर सिंक`);
              }
              if (namesUpdated > 0) {
                parts.push(`${namesUpdated} आवेदक नाम अपडेट`);
              }
              showToast(`ट्रैकिंग अपने-आप सिंक हुई: ${parts.join(', ')}।`);
            }
          })
          .catch(() => {
            // Silent auto-sync fallback; admin can manually click sync in Requests tab
          });
      }

      const alreadyFlagged =
        typeof window !== 'undefined' && window.localStorage.getItem(CSC_REPLACED_FLAG) === '1';
      if (!alreadyFlagged && !hasMigratedToCsc48(svc) && !autoReplaceAttemptedRef.current) {
        autoReplaceAttemptedRef.current = true;
        setReplacingCsc(true);
        try {
          const res = await replaceAllServicesWithCsc48();
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(CSC_REPLACED_FLAG, '1');
          }
          const freshSvc = await fetchAllServicesAdmin();
          setServices(freshSvc);
          await onPublicDataChanged();
          showToast(
            `पुरानी ${res.deleted} सेवाएं हटा दी गईं और सभी ${res.added} नई CSC सेवाएं वेबसाइट व एडमिन पैनल में सेव हो गईं।`
          );
        } catch (repErr) {
          showToast(
            repErr instanceof Error
              ? repErr.message
              : 'पुरानी सेवाएं बदलकर 48 CSC सेवाएं सेव नहीं हो सकीं। कृपया बटन दबाकर पुनः प्रयास करें।',
            'error'
          );
        } finally {
          setReplacingCsc(false);
        }
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'एडमिन डेटा लोड करने में समस्या आई।',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, onPublicDataChanged]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadAllAdminData(), onPublicDataChanged()]);
  }, [loadAllAdminData, onPublicDataChanged]);

  const handleQuickStatus = async (status: CenterStatus) => {
    setStatusUpdating(true);
    const defaultNotes: Record<CenterStatus, string> = {
      open: 'आज सभी ऑनलाइन और बायोमेट्रिक सेवाएं चालू हैं।',
      break: 'केंद्र अभी थोड़े समय के अवकाश पर है, शीघ्र खुलेगा।',
      closed: 'केंद्र अभी बंद है। कृपया अगले कार्यदिवस में पधारें।',
    };
    try {
      await updateCenterStatusQuick(settings, status, defaultNotes[status]);
      onSettingsUpdated({ ...settings, centerStatus: status, statusNote: defaultNotes[status] });
      showToast(`केंद्र की स्थिति अब "${CENTER_STATUS_META[status].label}" सेट हो गई।`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'स्थिति अपडेट नहीं हो सकी।', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleReplaceAllWithCsc48 = async () => {
    setReplacingCsc(true);
    try {
      const res = await replaceAllServicesWithCsc48();
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(CSC_REPLACED_FLAG, '1');
      }
      await handleRefreshAll();
      showToast(
        `पुरानी ${res.deleted} सेवाएं हटा दी गईं और सभी ${res.added} नई CSC सेवाएं सेव हो गईं।`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '48 CSC सेवाएं लागू नहीं हो सकीं।', 'error');
    } finally {
      setReplacingCsc(false);
    }
  };

  const pendingCount = inquiries.filter((i) => i.status === 'pending').length;
  const approvedOrReadyCount = inquiries.filter(
    (i) => i.status === 'approved' || i.status === 'ready'
  ).length;
  const activeServicesCount = services.filter((s) => s.active).length;

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'डैशबोर्ड', icon: LayoutDashboard },
    { id: 'requests', label: 'ग्राहक अनुरोध', icon: Inbox, count: pendingCount > 0 ? pendingCount : undefined },
    { id: 'services', label: 'सेवाएं व शुल्क', icon: FileText },
    { id: 'notices', label: 'सूचनाएं', icon: Bell },
    { id: 'faqs', label: 'सवाल-जवाब', icon: HelpCircle },
    { id: 'settings', label: 'दुकान सेटिंग्स', icon: Settings },
    { id: 'backup', label: 'डेटा बैकअप', icon: Database },
    { id: 'admins', label: 'एडमिन एक्सेस', icon: ShieldCheck },
  ];

  const activeNavLabel = navItems.find((n) => n.id === tab)?.label || 'डैशबोर्ड';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0a2240] text-slate-200">
      <div className="px-4 h-16 flex items-center gap-2.5 border-b border-orange-500/80 bg-[#07192f]">
        <img
          src={GENERATED_IMAGES.logo}
          alt={`${settings.shopName} लोगो`}
          className="w-10 h-10 rounded-full object-cover bg-white ring-2 ring-orange-500/70 shrink-0"
        />
        <span className="font-serif text-sm font-bold text-white tracking-wide leading-tight truncate">
          {settings.shopName}
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-slate-950 shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.count !== undefined && (
                <span
                  className={`text-xs font-mono font-bold tabular-nums px-1.5 py-0.5 rounded ${
                    active ? 'bg-[#0a2240] text-white' : 'bg-orange-500/20 text-orange-300'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-1.5 bg-[#07192f]">
        <button
          type="button"
          onClick={onViewPublicSite}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-semibold text-orange-300 hover:bg-white/10 rounded-xl cursor-pointer transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          वेबसाइट देखें
        </button>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 rounded-xl cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
          लॉग आउट
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex font-sans">
      <aside className="hidden lg:block w-64 shrink-0 bg-[#0a2240] border-r border-slate-800 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/40"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-64 bg-[#0a2240] h-full border-r border-slate-800 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-2 border-b border-slate-800 bg-[#07192f]">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-[calc(100%-53px)]">{SidebarContent}</div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 border-t-4 border-t-orange-500 shadow-xs px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="मेनू खोलें"
              className="lg:hidden p-2 rounded-lg text-[#0a2240] hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 truncate">
              एडमिन पैनल <span className="mx-1.5 text-slate-300">/</span>{' '}
              <span className="font-bold text-[#0a2240]">{activeNavLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleRefreshAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0a2240] bg-white border border-orange-300 rounded-lg hover:bg-orange-50 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-orange-600 ${loading ? 'animate-spin' : ''}`} />
              रिफ्रेश
            </button>
            <span className="hidden sm:inline text-xs font-mono text-slate-500 truncate max-w-[190px]">
              {userEmail}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {toast && (
            <div
              role="status"
              className={`mb-6 px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${
                toast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {toast.message}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-semibold underline cursor-pointer shrink-0"
              >
                बंद करें
              </button>
            </div>
          )}

          {loading && tab === 'overview' ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {tab === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h1 className="text-2xl font-serif font-bold text-[#0a2240]">
                        स्वागत है, {settings.shopName}
                      </h1>
                      <p className="text-sm text-slate-600 mt-0.5">
                        यहां से आप अपनी पूरी वेबसाइट, शुल्क सूची, सूचनाएं और ग्राहक अनुरोधों को नियंत्रित कर सकते हैं।
                      </p>
                    </div>
                  </div>

                  {(!hasMigratedToCsc48(services) || replacingCsc) && (
                    <div className="bg-[#0a2240] border border-orange-500/60 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm text-white">
                      <div>
                        <h2 className="text-base font-serif font-bold text-white flex items-center gap-2">
                          <Database className="w-4 h-4 text-orange-400" />
                          पुरानी सेवाएं हटाकर सभी 48 नई CSC सेवाएं लागू करें
                        </h2>
                        <p className="text-sm text-slate-200 mt-1 max-w-xl">
                          {replacingCsc
                            ? 'डेटाबेस से पुरानी सेवाएं हटाकर सभी 48 नई सेवाएं सेव की जा रही हैं, कृपया थोड़ी प्रतीक्षा करें...'
                            : `अभी डेटाबेस में पुरानी ${services.length} सेवाएं हैं। बटन दबाते ही वे सभी हट जाएंगी और कोड वाली सभी 48 सेवाएं (6 श्रेणियां, दस्तावेज़ व अपलोड ऑप्शन सहित) जुड़ जाएंगी।`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleReplaceAllWithCsc48()}
                          disabled={replacingCsc}
                          className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-orange-500 rounded-xl hover:bg-orange-400 disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-sm transition-colors"
                        >
                          {replacingCsc ? 'बदल रहा है...' : 'पुरानी हटाकर 48 CSC सेवाएं सेव करें'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab('services')}
                          className="px-4 py-2.5 text-sm font-bold text-white border border-white/30 rounded-xl hover:bg-white/10 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          सेवाएं देखें
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'चालू सेवाएं', value: `${activeServicesCount} / ${services.length}` },
                      { label: 'लंबित अनुरोध', value: String(pendingCount) },
                      { label: 'स्वीकृत / तैयार', value: String(approvedOrReadyCount) },
                      { label: 'कुल अनुरोध', value: String(inquiries.length) },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-5">
                        <p className="text-xs font-bold text-slate-500">{kpi.label}</p>
                        <p className="text-3xl font-extrabold text-[#0a2240] font-mono tabular-nums mt-2">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0a2240]">
                          लाइव दुकान स्थिति (Status)
                        </h2>
                        <p className="text-sm text-slate-600 mt-0.5">
                          बटन दबाते ही वेबसाइट के ऊपर तुरंत दिख जाएगा कि केंद्र अभी खुला है या बंद।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                        {(['open', 'break', 'closed'] as CenterStatus[]).map((st) => {
                          const active = settings.centerStatus === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={statusUpdating}
                              onClick={() => void handleQuickStatus(st)}
                              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#0a2240] text-white shadow-sm'
                                  : 'text-slate-600 hover:text-[#0a2240]'
                              }`}
                            >
                              {CENTER_STATUS_META[st].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0a2240]">हालिया ग्राहक अनुरोध</h2>
                      <button
                        type="button"
                        onClick={() => setTab('requests')}
                        className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        सभी अनुरोध देखें
                      </button>
                    </div>
                    {inquiries.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        अभी कोई ग्राहक अनुरोध नहीं आया है। जैसे ही कोई वेबसाइट फॉर्म भरेगा, यहां दिखेगा।
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {inquiries.slice(0, 5).map((inq) => {
                          const meta = INQUIRY_STATUS_META[inq.status];
                          return (
                            <div
                              key={inq.id}
                              className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                            >
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {inq.customerName}{' '}
                                  <span className="font-mono text-xs text-slate-400 ml-1">
                                    {inq.trackingCode}
                                  </span>
                                </p>
                                <p className="text-xs text-slate-500">
                                  {inq.serviceName} · <span className="font-mono">{inq.phone}</span>
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 text-xs font-semibold rounded border ${meta.bgClass} ${meta.textClass}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'requests' && (
                <AdminRequestsTab
                  inquiries={inquiries}
                  services={services}
                  settings={settings}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}

              {tab === 'services' && (
                <AdminServicesTab
                  services={services}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}

              {tab === 'notices' && (
                <AdminNoticesTab
                  notices={notices}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}

              {tab === 'faqs' && (
                <AdminFaqsTab
                  faqs={faqs}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}

              {tab === 'settings' && (
                <AdminSettingsTab
                  settings={settings}
                  onSaved={(next) => {
                    onSettingsUpdated(next);
                  }}
                  onToast={showToast}
                />
              )}

              {tab === 'backup' && (
                <AdminBackupTab
                  settings={settings}
                  services={services}
                  notices={notices}
                  faqs={faqs}
                  inquiries={inquiries}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}

              {tab === 'admins' && (
                <AdminAccessTab
                  admins={admins}
                  currentEmail={userEmail}
                  isPrimaryAdmin={isPrimaryAdmin}
                  onRefresh={handleRefreshAll}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
