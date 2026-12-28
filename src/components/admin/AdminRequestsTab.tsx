import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Layers,
  List,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildDefaultTrackingSteps,
  CustomerInquiry,
  FIELD_LIMITS,
  INQUIRY_STATUS_META,
  InquiryStatus,
  PaymentMode,
  ServiceItem,
  SiteSettings,
  TrackingStepItem,
} from '../../types';
import {
  backfillTrackingCustomerNamesAdmin,
  createInquiryAdmin,
  deleteInquiryAdmin,
  formatWhatsAppNumber,
  generateTrackingCode,
  normalizeDigits,
  PreparedTrackingFile,
  syncAllTrackingByPhoneAdmin,
  updateInquiryAdmin,
  uploadTrackingFileAdmin,
} from '../../services/firestoreService';
import { downloadPaymentSlipHtml } from '../../lib/paymentSlip';
import { TrackingFilesPanel, TrackingFilesQueuePicker } from './TrackingFilesPanel';
import { TrackingStepsEditor } from './TrackingStepsEditor';

interface Props {
  inquiries: CustomerInquiry[];
  services: ServiceItem[];
  settings: SiteSettings;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

const STATUS_OPTIONS: InquiryStatus[] = [
  'pending',
  'in_progress',
  'approved',
  'ready',
  'completed',
  'cancelled',
];

const STATUS_CATEGORY_STYLE: Record<
  InquiryStatus,
  {
    headerBg: string;
    border: string;
    dot: string;
    badge: string;
    cardActive: string;
    countText: string;
  }
> = {
  pending: {
    headerBg: 'bg-amber-50/90',
    border: 'border-amber-200 border-l-4 border-l-amber-500',
    dot: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-900',
    cardActive: 'ring-2 ring-amber-400 border-amber-400 bg-amber-50',
    countText: 'text-amber-700',
  },
  in_progress: {
    headerBg: 'bg-blue-50/90',
    border: 'border-blue-200 border-l-4 border-l-blue-500',
    dot: 'bg-blue-500',
    badge: 'bg-blue-100 text-blue-900',
    cardActive: 'ring-2 ring-blue-400 border-blue-400 bg-blue-50',
    countText: 'text-blue-700',
  },
  approved: {
    headerBg: 'bg-emerald-50/90',
    border: 'border-emerald-200 border-l-4 border-l-emerald-500',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-100 text-emerald-900',
    cardActive: 'ring-2 ring-emerald-400 border-emerald-400 bg-emerald-50',
    countText: 'text-emerald-700',
  },
  ready: {
    headerBg: 'bg-teal-50/90',
    border: 'border-teal-200 border-l-4 border-l-teal-500',
    dot: 'bg-teal-500',
    badge: 'bg-teal-100 text-teal-900',
    cardActive: 'ring-2 ring-teal-400 border-teal-400 bg-teal-50',
    countText: 'text-teal-700',
  },
  completed: {
    headerBg: 'bg-slate-100',
    border: 'border-slate-300 border-l-4 border-l-[#0a2240]',
    dot: 'bg-[#0a2240]',
    badge: 'bg-slate-200 text-[#0a2240]',
    cardActive: 'ring-2 ring-[#0a2240]/40 border-[#0a2240] bg-slate-100',
    countText: 'text-[#0a2240]',
  },
  cancelled: {
    headerBg: 'bg-rose-50/90',
    border: 'border-rose-200 border-l-4 border-l-rose-500',
    dot: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-900',
    cardActive: 'ring-2 ring-rose-400 border-rose-400 bg-rose-50',
    countText: 'text-rose-700',
  },
};

export function AdminRequestsTab({ inquiries, services, settings, onRefresh, onToast }: Props) {
  const shopName = settings.shopName;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');
  const [collapsedGroups, setCollapsedGroups] = useState<Partial<Record<InquiryStatus, boolean>>>({});
  const [active, setActive] = useState<CustomerInquiry | null>(null);
  const [editServiceId, setEditServiceId] = useState('');
  const [editServiceName, setEditServiceName] = useState('');
  const [editStatus, setEditStatus] = useState<InquiryStatus>('pending');
  const [editPublicNote, setEditPublicNote] = useState('');
  const [editAdminNote, setEditAdminNote] = useState('');
  const [editSlot, setEditSlot] = useState('');
  const [editDownloadUrl, setEditDownloadUrl] = useState('');
  const [editDownloadLabel, setEditDownloadLabel] = useState('');
  const [editOfficialTrackUrl, setEditOfficialTrackUrl] = useState('');
  const [editShowTrackUrlToCustomer, setEditShowTrackUrlToCustomer] = useState(false);
  const [editPaymentMode, setEditPaymentMode] = useState<PaymentMode>('');
  const [editPaymentUtr, setEditPaymentUtr] = useState('');
  const [editPaymentAmount, setEditPaymentAmount] = useState<number>(0);
  const [editDocFee, setEditDocFee] = useState<number>(0);
  const [editSteps, setEditSteps] = useState<TrackingStepItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [syncingPhones, setSyncingPhones] = useState(false);

  // Create new tracking record modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newServiceId, setNewServiceId] = useState('');
  const [newServiceName, setNewServiceName] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [newStatus, setNewStatus] = useState<InquiryStatus>('pending');
  const [newPublicNote, setNewPublicNote] = useState('');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [newDownloadUrl, setNewDownloadUrl] = useState('');
  const [newDownloadLabel, setNewDownloadLabel] = useState('');
  const [newOfficialTrackUrl, setNewOfficialTrackUrl] = useState('');
  const [newShowTrackUrlToCustomer, setNewShowTrackUrlToCustomer] = useState(false);
  const [newPaymentMode, setNewPaymentMode] = useState<PaymentMode>('');
  const [newPaymentUtr, setNewPaymentUtr] = useState('');
  const [newPaymentAmount, setNewPaymentAmount] = useState<number>(0);
  const [newDocFee, setNewDocFee] = useState<number>(0);
  const [newSteps, setNewSteps] = useState<TrackingStepItem[]>(buildDefaultTrackingSteps('pending'));
  const [queuedFiles, setQueuedFiles] = useState<PreparedTrackingFile[]>([]);
  const [creating, setCreating] = useState(false);

  const statusCounts = useMemo(() => {
    const counts: Record<InquiryStatus, number> = {
      pending: 0,
      in_progress: 0,
      approved: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const item of inquiries) {
      if (item.status in counts) {
        counts[item.status] += 1;
      }
    }
    return counts;
  }, [inquiries]);

  const searchFiltered = useMemo(() => {
    const q = normalizeDigits(search.trim()).toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (item) =>
        item.customerName.toLowerCase().includes(q) ||
        item.phone.includes(q) ||
        item.trackingCode.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q)
    );
  }, [inquiries, search]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return searchFiltered;
    return searchFiltered.filter((item) => item.status === statusFilter);
  }, [searchFiltered, statusFilter]);

  const groupedByStatus = useMemo(() => {
    const groups: Record<InquiryStatus, CustomerInquiry[]> = {
      pending: [],
      in_progress: [],
      approved: [],
      ready: [],
      completed: [],
      cancelled: [],
    };
    for (const item of filtered) {
      if (item.status in groups) {
        groups[item.status].push(item);
      }
    }
    return groups;
  }, [filtered]);

  const toggleGroupCollapse = (st: InquiryStatus) => {
    setCollapsedGroups((prev) => ({ ...prev, [st]: !prev[st] }));
  };

  const openManage = (inq: CustomerInquiry) => {
    setActive(inq);
    setEditServiceId(inq.serviceId || '');
    setEditServiceName(inq.serviceName);
    setEditStatus(inq.status);
    setEditPublicNote(inq.publicNote);
    setEditAdminNote(inq.adminNote);
    setEditSlot(inq.preferredSlot);
    setEditDownloadUrl(inq.downloadUrl || '');
    setEditDownloadLabel(inq.downloadLabel || '');
    setEditOfficialTrackUrl(inq.officialTrackUrl || '');
    setEditShowTrackUrlToCustomer(Boolean(inq.showTrackUrlToCustomer));
    setEditPaymentMode(inq.paymentMode || '');
    setEditPaymentUtr(inq.paymentUtr || '');
    const matchedSvc = services.find((s) => s.id === inq.serviceId || s.title === inq.serviceName);
    const defaultDocFee =
      typeof inq.docFee === 'number' && inq.docFee > 0
        ? inq.docFee
        : matchedSvc
          ? matchedSvc.fee
          : 0;
    setEditDocFee(defaultDocFee);
    setEditPaymentAmount(
      typeof inq.paymentAmount === 'number' && inq.paymentAmount > 0
        ? inq.paymentAmount
        : defaultDocFee
    );
    setEditSteps(
      inq.trackingSteps && inq.trackingSteps.length > 0
        ? inq.trackingSteps.map((s) => ({ ...s }))
        : buildDefaultTrackingSteps(inq.status)
    );
  };

  const openCreateModal = () => {
    const firstSvc = services[0];
    setNewCode('');
    setNewName('');
    setNewPhone('');
    setNewServiceId(firstSvc ? firstSvc.id : '');
    setNewServiceName(firstSvc ? firstSvc.title : 'अन्य सेवा / सामान्य पूछताछ');
    setNewSlot('सुबह 9:00 – दोपहर 1:00');
    setNewStatus('pending');
    setNewPublicNote('');
    setNewAdminNote('');
    setNewDownloadUrl('');
    setNewDownloadLabel('');
    setNewOfficialTrackUrl('');
    setNewShowTrackUrlToCustomer(false);
    setNewPaymentMode('');
    setNewPaymentUtr('');
    setNewPaymentAmount(firstSvc ? firstSvc.fee : 0);
    setNewDocFee(firstSvc ? firstSvc.fee : 0);
    setNewSteps(buildDefaultTrackingSteps('pending'));
    setQueuedFiles([]);
    setCreateOpen(true);
  };

  const handleCreateTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPaymentMode === 'upi' && newPaymentUtr.trim().length < 4) {
      onToast('कृपया UPI भुगतान के लिए UTR / ट्रांज़ैक्शन नंबर डालें।', 'error');
      return;
    }
    setCreating(true);
    try {
      const created = await createInquiryAdmin({
        trackingCode: newCode,
        customerName: newName,
        phone: newPhone,
        serviceId: newServiceId,
        serviceName: newServiceName || 'अन्य सेवा / सामान्य पूछताछ',
        preferredSlot: newSlot,
        message: 'एडमिन द्वारा जोड़ा गया आवेदन रिकॉर्ड',
        status: newStatus,
        publicNote: newPublicNote,
        adminNote: newAdminNote,
        downloadUrl: newDownloadUrl,
        downloadLabel: newDownloadLabel,
        officialTrackUrl: newOfficialTrackUrl,
        showTrackUrlToCustomer: newShowTrackUrlToCustomer,
        paymentMode: newPaymentMode,
        paymentUtr: newPaymentUtr,
        paymentAmount: newPaymentAmount,
        docFee: newDocFee,
        trackingSteps: newSteps,
      });

      let uploadedCount = 0;
      let failedCount = 0;
      for (const qf of queuedFiles) {
        try {
          await uploadTrackingFileAdmin(created.trackingCode, qf);
          uploadedCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      if (failedCount > 0) {
        onToast(
          `आवेदन संख्या ${created.trackingCode} जुड़ गई (${uploadedCount} फ़ाइल अपलोड हुई, ${failedCount} विफल)। कृपया प्रबंधन खोलकर दोबारा अपलोड करें।`,
          'error'
        );
      } else {
        onToast(
          uploadedCount > 0
            ? `आवेदन संख्या ${created.trackingCode} और ${uploadedCount} दस्तावेज़ सेव हो गए!`
            : `आवेदन संख्या ${created.trackingCode} सेव हो गई!`
        );
      }
      setCreateOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'आवेदन डेटा सेव नहीं हो सका।', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    if (editPaymentMode === 'upi' && editPaymentUtr.trim().length < 4) {
      onToast('कृपया UPI भुगतान के लिए UTR / ट्रांज़ैक्शन नंबर डालें।', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateInquiryAdmin(active, {
        serviceId: editServiceId,
        serviceName: editServiceName,
        status: editStatus,
        publicNote: editPublicNote,
        adminNote: editAdminNote,
        preferredSlot: editSlot,
        downloadUrl: editDownloadUrl,
        downloadLabel: editDownloadLabel,
        officialTrackUrl: editOfficialTrackUrl,
        showTrackUrlToCustomer: editShowTrackUrlToCustomer,
        paymentMode: editPaymentMode,
        paymentUtr: editPaymentUtr,
        paymentAmount: editPaymentAmount,
        docFee: editDocFee,
        trackingSteps: editSteps,
      });
      onToast(
        editStatus === 'approved'
          ? 'आवेदन स्वीकृत हो गया! ग्राहक को अब डाउनलोड व भुगतान स्लिप दिखेगी।'
          : 'आवेदन विवरण व भुगतान स्थिति अपडेट हो गई।'
      );
      setActive(null);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'अपडेट नहीं हो सका।', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (inq: CustomerInquiry) => {
    if (deletingId !== inq.id) {
      setDeletingId(inq.id);
      return;
    }
    try {
      await deleteInquiryAdmin(inq);
      setDeletingId(null);
      if (active?.id === inq.id) setActive(null);
      onToast('अनुरोध हटा दिया गया।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'हटाया नहीं जा सका।', 'error');
    }
  };

  const formatDate = (inq: CustomerInquiry) => {
    if (!inq.createdAt) return 'अभी';
    try {
      return inq.createdAt.toDate().toLocaleDateString('hi-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '—';
    }
  };

  const handleSyncPhones = async () => {
    setSyncingPhones(true);
    try {
      const [res, namesUpdated] = await Promise.all([
        syncAllTrackingByPhoneAdmin(inquiries),
        backfillTrackingCustomerNamesAdmin(inquiries),
      ]);
      onToast(
        `मोबाइल नंबर ट्रैकिंग सिंक पूर्ण: ${res.phonesSynced} नंबर (${res.codesLinked} आवेदन लिंक${namesUpdated > 0 ? `, ${namesUpdated} नाम अपडेट` : ''})।`
      );
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'मोबाइल नंबर ट्रैकिंग सिंक नहीं हो सकी।',
        'error'
      );
    } finally {
      setSyncingPhones(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a2240]">ग्राहक अनुरोध एवं ट्रैकिंग डेटा</h2>
          <p className="text-sm text-slate-600">
            ग्राहक अनुरोध प्रबंधित करें या सीधे नया ट्रैकिंग डेटा जोड़कर प्रमाण पत्र व स्लिप अपलोड करें।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {inquiries.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSyncPhones()}
              disabled={syncingPhones}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#0a2240] bg-white border border-slate-300 rounded-xl hover:bg-orange-50 hover:border-orange-300 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 text-orange-600 ${syncingPhones ? 'animate-spin' : ''}`} />
              {syncingPhones ? 'सिंक हो रहा...' : 'मोबाइल ट्रैकिंग सिंक'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            नया ट्रैकिंग डेटा जोड़ें
          </button>
        </div>
      </div>

      {/* Status Category Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-[#0a2240] text-white border-[#0a2240] shadow-sm'
              : 'bg-white border-slate-200 text-slate-800 hover:border-orange-300'
          }`}
        >
          <p
            className={`text-[11px] font-bold truncate ${
              statusFilter === 'all' ? 'text-orange-300' : 'text-slate-500'
            }`}
          >
            सभी आवेदन
          </p>
          <p className="text-xl font-extrabold font-mono mt-0.5 tabular-nums">
            {inquiries.length}
          </p>
        </button>

        {STATUS_OPTIONS.map((st) => {
          const meta = INQUIRY_STATUS_META[st];
          const style = STATUS_CATEGORY_STYLE[st];
          const isActive = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                isActive
                  ? style.cardActive
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                <p className="text-[11px] font-bold text-slate-700 truncate">
                  {meta.label.replace(/\s*\(Approved\)/i, '')}
                </p>
              </div>
              <p className={`text-xl font-extrabold font-mono mt-0.5 tabular-nums ${style.countText}`}>
                {statusCounts[st]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search, Dropdown Filter & View Switcher */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="नाम, मोबाइल या आवेदन / पावती संख्या खोजें..."
            className="w-full pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | InquiryStatus)}
          aria-label="स्थिति फ़िल्टर करें"
          className="px-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
        >
          <option value="all">सभी स्थितियां ({inquiries.length})</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {INQUIRY_STATUS_META[st].label} ({statusCounts[st]})
            </option>
          ))}
        </select>

        {statusFilter === 'all' && (
          <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 p-1 rounded-xl shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#0a2240] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0a2240]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              स्थिति अनुसार अलग-अलग
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#0a2240] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0a2240]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              एक साथ सूची
            </button>
          </div>
        )}
      </div>

      {(() => {
        const renderTable = (rows: CustomerInquiry[]) => (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-600">
                  <th className="py-2.5 px-4">आवेदन / पावती संख्या</th>
                  <th className="py-2.5 px-4">ग्राहक</th>
                  <th className="py-2.5 px-4">सेवा</th>
                  <th className="py-2.5 px-4">भुगतान</th>
                  <th className="py-2.5 px-4">स्थिति</th>
                  <th className="py-2.5 px-4 text-right">कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rows.map((inq) => {
                  const meta = INQUIRY_STATUS_META[inq.status];
                  return (
                    <tr key={inq.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {inq.trackingCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{inq.customerName}</p>
                        <p className="text-xs font-mono text-slate-500">{inq.phone}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800 max-w-[220px] truncate">{inq.serviceName}</p>
                        <p className="text-xs text-slate-500">{inq.preferredSlot}</p>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {inq.paymentMode === 'upi' ? (
                          <div>
                            <span className="font-bold text-indigo-700">UPI</span>
                            {inq.paymentAmount ? (
                              <span className="font-mono text-slate-700 ml-1">₹{inq.paymentAmount}</span>
                            ) : null}
                            {inq.paymentUtr && (
                              <p className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">
                                UTR: {inq.paymentUtr}
                              </p>
                            )}
                          </div>
                        ) : inq.paymentMode === 'cash' ? (
                          <div>
                            <span className="font-bold text-emerald-700">नकद</span>
                            {inq.paymentAmount ? (
                              <span className="font-mono text-slate-700 ml-1">₹{inq.paymentAmount}</span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-400 tabular-nums">{formatDate(inq)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded border ${meta.bgClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                          {inq.status === 'approved' && (
                            <span
                              title={inq.downloadUrl ? 'कस्टम डाउनलोड लिंक संलग्न' : 'स्वीकृति स्लिप उपलब्ध'}
                              className="inline-flex items-center text-emerald-700"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {inq.officialTrackUrl && /^https?:\/\//i.test(inq.officialTrackUrl.trim()) && (
                            <a
                              href={inq.officialTrackUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100"
                              title="सरकारी पोर्टल पर स्थिति जांचें"
                            >
                              जांचें
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <a
                            href={`tel:${inq.phone}`}
                            className="p-1.5 text-slate-600 hover:text-[#0a2240] hover:bg-slate-100 rounded-md"
                            title="कॉल करें"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                          <a
                            href={`https://wa.me/${formatWhatsAppNumber(inq.phone)}?text=${encodeURIComponent(
                              `नमस्ते ${inq.customerName}, ${shopName} से सूचना: आपके अनुरोध (${inq.trackingCode} - ${inq.serviceName}) की वर्तमान स्थिति "${meta.label}" है।`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                            title="व्हाट्सएप संदेश"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openManage(inq)}
                            className="px-2.5 py-1 text-xs font-bold text-white bg-[#0a2240] rounded-md hover:bg-orange-600 cursor-pointer"
                          >
                            प्रबंधन
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

        if (filtered.length === 0) {
          return (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-10 text-center text-sm text-slate-500">
              अभी इस स्थिति / खोज में कोई आवेदन उपलब्ध नहीं है।
            </div>
          );
        }

        if (statusFilter === 'all' && viewMode === 'grouped') {
          const nonEmptyStatuses = STATUS_OPTIONS.filter((st) => groupedByStatus[st].length > 0);
          return (
            <div className="space-y-4">
              {nonEmptyStatuses.map((st) => {
                const rows = groupedByStatus[st];
                const meta = INQUIRY_STATUS_META[st];
                const style = STATUS_CATEGORY_STYLE[st];
                const isCollapsed = Boolean(collapsedGroups[st]);
                return (
                  <section
                    key={st}
                    className={`bg-white border rounded-2xl shadow-sm overflow-hidden ${style.border}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapse(st)}
                      aria-expanded={!isCollapsed}
                      className={`w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-left transition-colors cursor-pointer ${style.headerBg}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${style.dot}`} />
                        <h3 className="text-sm sm:text-base font-bold text-[#0a2240] truncate">
                          {meta.label}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-xs font-extrabold font-mono rounded-full shrink-0 ${style.badge}`}
                        >
                          {rows.length}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 shrink-0">
                        {isCollapsed ? (
                          <>
                            खोलें
                            <ChevronRight className="w-4 h-4" />
                          </>
                        ) : (
                          <>
                            समेटें
                            <ChevronDown className="w-4 h-4" />
                          </>
                        )}
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div className="border-t border-slate-200/80">{renderTable(rows)}</div>
                    )}
                  </section>
                );
              })}
            </div>
          );
        }

        return (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {renderTable(filtered)}
          </div>
        );
      })()}

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setActive(null)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <p className="text-xs font-mono text-slate-500">{active.trackingCode}</p>
                <h3 className="text-lg font-bold text-[#0a2240]">{active.customerName}</h3>
                <p className="text-xs text-slate-600">
                  {active.serviceName} · <span className="font-mono">{active.phone}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {active.message && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-xs font-bold text-slate-500 mb-1">ग्राहक का संदेश</p>
                  <p className="text-sm text-slate-800">{active.message}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  सेवा चुनें / बदलें (ट्रैकिंग ID के लिए)
                </label>
                <select
                  value={
                    services.some((s) => s.title === editServiceName)
                      ? editServiceName
                      : editServiceName === 'अन्य सेवा / सामान्य पूछताछ'
                        ? 'अन्य सेवा / सामान्य पूछताछ'
                        : editServiceName
                  }
                  onChange={(e) => {
                    const chosenTitle = e.target.value;
                    const found = services.find((s) => s.title === chosenTitle);
                    setEditServiceId(found ? found.id : '');
                    setEditServiceName(chosenTitle);
                    if (found) setEditDocFee(found.fee);
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                >
                  {!services.some((s) => s.title === editServiceName) &&
                    editServiceName &&
                    editServiceName !== 'अन्य सेवा / सामान्य पूछताछ' && (
                      <option value={editServiceName}>{editServiceName}</option>
                    )}
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.title}>
                      {svc.title}
                    </option>
                  ))}
                  <option value="अन्य सेवा / सामान्य पूछताछ">अन्य सेवा / सामान्य पूछताछ</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    अनुरोध की स्थिति
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as InquiryStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {INQUIRY_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    आने का समय
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.preferredSlot.max}
                    value={editSlot}
                    onChange={(e) => setEditSlot(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  />
                </div>
              </div>

              <TrackingStepsEditor
                steps={editSteps}
                currentStatus={editStatus}
                onChange={setEditSteps}
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  सार्वजनिक संदेश (ग्राहक को ट्रैकिंग में दिखेगा)
                </label>
                <textarea
                  rows={4}
                  value={editPublicNote}
                  onChange={(e) => setEditPublicNote(e.target.value)}
                  placeholder="जैसे: आपका प्रमाण पत्र तैयार है, शाम 5 बजे तक ले जाएं। (आप जितना चाहें उतना लंबा संदेश लिख सकते हैं)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500 resize-y leading-relaxed"
                />
              </div>

              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0a2240]">
                      भुगतान विवरण (स्वतः भुगतान स्लिप हेतु)
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      कैश या UPI चुनते ही ग्राहक को ट्रैक पेज पर भुगतान स्लिप अपने-आप मिल जाएगी।
                    </p>
                  </div>
                  {(editPaymentMode === 'cash' || editPaymentMode === 'upi') && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadPaymentSlipHtml(settings, {
                          referenceNumber: active.trackingCode,
                          customerName: active.customerName,
                          serviceName: editServiceName,
                          status: editStatus,
                          paymentMode: editPaymentMode,
                          paymentUtr: editPaymentUtr,
                          paymentAmount: editPaymentAmount,
                          docFee: editDocFee,
                          publicNote: editPublicNote,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      स्लिप डाउनलोड
                    </button>
                  )}
                </div>

                {(() => {
                  const matchedEditSvc = services.find(
                    (s) => s.id === editServiceId || s.title === editServiceName
                  );
                  return (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            भुगतान का माध्यम
                          </label>
                          <select
                            value={editPaymentMode}
                            onChange={(e) => {
                              const mode = e.target.value as PaymentMode;
                              setEditPaymentMode(mode);
                              if (mode !== 'upi') setEditPaymentUtr('');
                            }}
                            className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          >
                            <option value="">अभी दर्ज नहीं</option>
                            <option value="cash">कैश (नकद भुगतान)</option>
                            <option value="upi">UPI (ऑनलाइन भुगतान)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            दस्तावेज़ शुल्क (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={editDocFee}
                            onChange={(e) => setEditDocFee(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            भुगतान राशि (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={editPaymentAmount}
                            onChange={(e) => setEditPaymentAmount(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          />
                        </div>
                      </div>

                      {matchedEditSvc && (
                        <div className="bg-white/90 border border-amber-200 rounded-xl p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-600">
                              <strong className="text-[#0a2240]">सेवा दर:</strong>{' '}
                              {matchedEditSvc.feeNote || `₹${matchedEditSvc.fee}`}
                            </span>
                            {editDocFee !== editPaymentAmount && (
                              <button
                                type="button"
                                onClick={() => setEditPaymentAmount(editDocFee)}
                                className="font-bold text-orange-700 hover:underline cursor-pointer"
                              >
                                भुगतान राशि = ₹{editDocFee} करें
                              </button>
                            )}
                          </div>
                          {matchedEditSvc.conditions && matchedEditSvc.conditions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {matchedEditSvc.conditions.map((cond, ci) => (
                                <button
                                  key={ci}
                                  type="button"
                                  onClick={() => {
                                    setEditDocFee(cond.fee);
                                    setEditPaymentAmount(cond.fee);
                                  }}
                                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                                    editDocFee === cond.fee
                                      ? 'bg-[#0a2240] text-white border-[#0a2240]'
                                      : 'bg-amber-50 text-[#0a2240] border-amber-300 hover:bg-orange-100'
                                  }`}
                                >
                                  {cond.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                {editPaymentMode === 'upi' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      UPI UTR / ट्रांज़ैक्शन नंबर *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.paymentUtr.max}
                      value={editPaymentUtr}
                      onChange={(e) => setEditPaymentUtr(e.target.value)}
                      placeholder="जैसे: 435612987654"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                  </div>
                )}
              </div>

              <TrackingFilesPanel trackingCode={active.trackingCode} onToast={onToast} />

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-emerald-700" />
                      डाउनलोड विकल्प (स्वीकृत / Approved आवेदन हेतु)
                    </p>
                    <p className="text-[11px] text-emerald-800/80 mt-0.5">
                      स्थिति &ldquo;स्वीकृत (Approved)&rdquo; करने पर ग्राहक को ट्रैक पेज पर डाउनलोड बटन दिखेगा। यदि लिंक खाली रहेगा, तो स्वतः स्वीकृति स्लिप डाउनलोड होगी।
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    PDF / Google Drive डाउनलोड लिंक (वैकल्पिक)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.downloadUrl.max}
                      value={editDownloadUrl}
                      onChange={(e) => setEditDownloadUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                    />
                    {editDownloadUrl.trim() && /^https?:\/\//i.test(editDownloadUrl.trim()) && (
                      <a
                        href={editDownloadUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-white border border-emerald-300 rounded-lg text-emerald-700 hover:bg-emerald-100"
                        title="लिंक जांचें"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    डाउनलोड बटन का नाम (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.downloadLabel.max}
                    value={editDownloadLabel}
                    onChange={(e) => setEditDownloadLabel(e.target.value)}
                    placeholder="जैसे: प्रमाण पत्र PDF डाउनलोड करें"
                    className="w-full px-3 py-2 text-sm bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
                <p className="text-xs font-bold text-indigo-950">
                  सरकारी पोर्टल ट्रैकिंग लिंक (वैकल्पिक — एक क्लिक में स्थिति जांचें)
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    maxLength={FIELD_LIMITS.officialTrackUrl.max}
                    value={editOfficialTrackUrl}
                    onChange={(e) => setEditOfficialTrackUrl(e.target.value)}
                    placeholder="https://edistrict.up.gov.in/... या अन्य पोर्टल लिंक"
                    className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                  />
                  {editOfficialTrackUrl.trim() && /^https?:\/\//i.test(editOfficialTrackUrl.trim()) && (
                    <a
                      href={editOfficialTrackUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-indigo-700 text-white rounded-xl hover:bg-indigo-800 shrink-0"
                    >
                      जांचें
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-900 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={editShowTrackUrlToCustomer}
                    onChange={(e) => setEditShowTrackUrlToCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-indigo-300 accent-indigo-700"
                  />
                  ग्राहक को भी यह ट्रैकिंग लिंक ट्रैकिंग पेज पर दिखाएं
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  निजी एडमिन नोट (केवल आपको दिखेगा)
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.adminNote.max}
                  value={editAdminNote}
                  onChange={(e) => setEditAdminNote(e.target.value)}
                  placeholder="आंतरिक टिप्पणी, शुल्क बाकी या टोकन नंबर..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleDelete(active)}
                  onBlur={() => setDeletingId(null)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    deletingId === active.id
                      ? 'bg-rose-600 text-white'
                      : 'text-rose-700 hover:bg-rose-50'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deletingId === active.id ? 'पक्का हटाएं?' : 'अनुरोध हटाएं'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActive(null)}
                    className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? 'अपडेट हो रहा है...' : 'अपडेट व सिंक करें'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-[#0a2240]">नया आवेदन / पावती डेटा जोड़ें</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  आवेदन संख्या / पावती रसीद संख्या मैनुअल लिखें, भुगतान (कैश/UPI) चुनें और प्रमाण पत्र अपलोड करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateTracking}
              className="p-6 space-y-4 max-h-[78vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                      placeholder="मैनुअल संख्या लिखें (जैसे: UP-2026-00123 या ACK-9988)"
                      className="flex-1 px-3 py-2 text-sm font-mono uppercase bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => setNewCode(generateTrackingCode())}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0a2240] bg-slate-100 border border-slate-200 rounded-xl hover:bg-orange-50 cursor-pointer whitespace-nowrap"
                      title="यदि मैनुअल नंबर न हो तो ऑटो नंबर बनाएं"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      ऑटो
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ग्राहक का नाम *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.customerName.max}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="जैसे: राहुल कुमार"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    मोबाइल नंबर (10 अंक) *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={14}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    सेवा चुनें *
                  </label>
                  <select
                    value={newServiceName}
                    onChange={(e) => {
                      const chosenTitle = e.target.value;
                      const found = services.find((s) => s.title === chosenTitle);
                      setNewServiceId(found ? found.id : '');
                      setNewServiceName(chosenTitle);
                      if (found) {
                        setNewDocFee(found.fee);
                        setNewPaymentAmount(found.fee);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  >
                    {services.map((svc) => (
                      <option key={svc.id} value={svc.title}>
                        {svc.title}
                      </option>
                    ))}
                    <option value="अन्य सेवा / सामान्य पूछताछ">अन्य सेवा / सामान्य पूछताछ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    आवेदन की स्थिति
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as InquiryStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {INQUIRY_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    समय / स्लॉट (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.preferredSlot.max}
                    value={newSlot}
                    onChange={(e) => setNewSlot(e.target.value)}
                    placeholder="सुबह 9:00 – दोपहर 1:00"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  />
                </div>
              </div>

              <TrackingStepsEditor
                steps={newSteps}
                currentStatus={newStatus}
                onChange={setNewSteps}
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  सार्वजनिक संदेश (ग्राहक को ट्रैक पेज पर दिखेगा)
                </label>
                <textarea
                  rows={4}
                  value={newPublicNote}
                  onChange={(e) => setNewPublicNote(e.target.value)}
                  placeholder="जैसे: आपका प्रमाण पत्र तैयार है, नीचे से डाउनलोड करें। (आप जितना चाहें उतना लंबा संदेश लिख सकते हैं)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500 resize-y leading-relaxed"
                />
              </div>

              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#0a2240]">
                    भुगतान का माध्यम (कैश या UPI — स्वतः भुगतान स्लिप बनेगी)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    आवेदन की स्थिति जांचते समय ग्राहक को भुगतान स्लिप अपने-आप मिल जाएगी।
                  </p>
                </div>

                {(() => {
                  const matchedNewSvc = services.find(
                    (s) => s.id === newServiceId || s.title === newServiceName
                  );
                  return (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            कैश दिए या UPI?
                          </label>
                          <select
                            value={newPaymentMode}
                            onChange={(e) => {
                              const mode = e.target.value as PaymentMode;
                              setNewPaymentMode(mode);
                              if (mode !== 'upi') setNewPaymentUtr('');
                            }}
                            className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          >
                            <option value="">अभी भुगतान दर्ज नहीं</option>
                            <option value="cash">कैश (नकद)</option>
                            <option value="upi">UPI (ऑनलाइन)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            दस्तावेज़ शुल्क (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={newDocFee}
                            onChange={(e) => setNewDocFee(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            भुगतान राशि (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={newPaymentAmount}
                            onChange={(e) => setNewPaymentAmount(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25"
                          />
                        </div>
                      </div>

                      {matchedNewSvc && (
                        <div className="bg-white/90 border border-amber-200 rounded-xl p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-600">
                              <strong className="text-[#0a2240]">सेवा दर:</strong>{' '}
                              {matchedNewSvc.feeNote || `₹${matchedNewSvc.fee}`}
                            </span>
                            {newDocFee !== newPaymentAmount && (
                              <button
                                type="button"
                                onClick={() => setNewPaymentAmount(newDocFee)}
                                className="font-bold text-orange-700 hover:underline cursor-pointer"
                              >
                                भुगतान राशि = ₹{newDocFee} करें
                              </button>
                            )}
                          </div>
                          {matchedNewSvc.conditions && matchedNewSvc.conditions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {matchedNewSvc.conditions.map((cond, ci) => (
                                <button
                                  key={ci}
                                  type="button"
                                  onClick={() => {
                                    setNewDocFee(cond.fee);
                                    setNewPaymentAmount(cond.fee);
                                  }}
                                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                                    newDocFee === cond.fee
                                      ? 'bg-[#0a2240] text-white border-[#0a2240]'
                                      : 'bg-amber-50 text-[#0a2240] border-amber-300 hover:bg-orange-100'
                                  }`}
                                >
                                  {cond.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                {newPaymentMode === 'upi' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      UPI UTR / ट्रांज़ैक्शन नंबर *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.paymentUtr.max}
                      value={newPaymentUtr}
                      onChange={(e) => setNewPaymentUtr(e.target.value)}
                      placeholder="जैसे: 435612987654"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                  </div>
                )}
              </div>

              <TrackingFilesQueuePicker
                queuedFiles={queuedFiles}
                onChange={setQueuedFiles}
                onToast={onToast}
              />

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <p className="text-xs font-bold text-emerald-900">
                  बड़ी फ़ाइल के लिए Google Drive / PDF लिंक (वैकल्पिक)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.downloadUrl.max}
                    value={newDownloadUrl}
                    onChange={(e) => setNewDownloadUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="px-3 py-2 text-sm font-mono bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
                  />
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.downloadLabel.max}
                    value={newDownloadLabel}
                    onChange={(e) => setNewDownloadLabel(e.target.value)}
                    placeholder="बटन का नाम (जैसे: प्रमाण पत्र PDF)"
                    className="px-3 py-2 text-sm bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
                  />
                </div>
              </div>

              <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
                <p className="text-xs font-bold text-indigo-950">
                  सरकारी पोर्टल ट्रैकिंग लिंक (वैकल्पिक — एक क्लिक में स्थिति जांचें)
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    maxLength={FIELD_LIMITS.officialTrackUrl.max}
                    value={newOfficialTrackUrl}
                    onChange={(e) => setNewOfficialTrackUrl(e.target.value)}
                    placeholder="https://edistrict.up.gov.in/... या अन्य पोर्टल लिंक"
                    className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                  {newOfficialTrackUrl.trim() && /^https?:\/\//i.test(newOfficialTrackUrl.trim()) && (
                    <a
                      href={newOfficialTrackUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-indigo-700 text-white rounded-xl hover:bg-indigo-800 shrink-0"
                    >
                      जांचें
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-900 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newShowTrackUrlToCustomer}
                    onChange={(e) => setNewShowTrackUrlToCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-indigo-300 accent-indigo-700"
                  />
                  ग्राहक को भी यह ट्रैकिंग लिंक ट्रैकिंग पेज पर दिखाएं
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  निजी एडमिन नोट (केवल आपको दिखेगा)
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.adminNote.max}
                  value={newAdminNote}
                  onChange={(e) => setNewAdminNote(e.target.value)}
                  placeholder="आंतरिक टिप्पणी, शुल्क विवरण आदि..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'सेव व अपलोड हो रहा है...' : 'ट्रैकिंग डेटा सेव करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
