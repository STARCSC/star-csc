import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Database,
  Edit2,
  Eye,
  EyeOff,
  FileCheck2,
  ListChecks,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CSC_REPLACED_FLAG, getEffectiveDocSpecs } from '../../data/cscServicesData';
import {
  createService,
  deleteService,
  replaceAllServicesWithCsc48,
  updateService,
} from '../../services/firestoreService';
import {
  CATEGORY_LABELS_HI,
  FIELD_LIMITS,
  SERVICE_CATEGORIES,
  ServiceCategory,
  ServiceCondition,
  ServiceCustomField,
  ServiceCustomFieldType,
  ServiceDocSpec,
  ServiceInput,
  ServiceItem,
} from '../../types';

interface Props {
  services: ServiceItem[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type EditorTab = 'basic' | 'docs' | 'conditions' | 'fields';

const OTHER_CATEGORY_VALUE = '__other__';

function isBuiltInCategory(cat: string): boolean {
  return (SERVICE_CATEGORIES as readonly string[]).includes(cat);
}

const EMPTY_FORM: ServiceInput = {
  title: '',
  subtitle: '',
  category: 'सरकारी सेवाएं',
  pdfCategory: '',
  description: '',
  fee: 50,
  feeNote: 'सरकारी शुल्क + सेवा शुल्क',
  processingTime: 'उसी दिन',
  documents: ['आधार कार्ड'],
  docSpecs: [{ name: 'आधार कार्ड', mandatory: true, allowUpload: true }],
  allowUpload: true,
  allowQty: false,
  qtyLabel: 'प्रतियों / यूनिट की संख्या',
  defaultQty: 1,
  isBijliBill: false,
  isRationCardService: false,
  conditions: [],
  customFields: [],
  featured: false,
  active: true,
  sortOrder: 10,
};

export function AdminServicesTab({ services, onRefresh, onToast }: Props) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('basic');
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [form, setForm] = useState<ServiceInput>(EMPTY_FORM);
  const [docSpecs, setDocSpecs] = useState<ServiceDocSpec[]>([]);
  const [conditions, setConditions] = useState<ServiceCondition[]>([]);
  const [customFields, setCustomFields] = useState<ServiceCustomField[]>([]);
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const customSet = new Set<string>();
    for (const s of services) {
      if (s.category && !isBuiltInCategory(s.category)) {
        customSet.add(s.category);
      }
    }
    return [...SERVICE_CATEGORIES, ...Array.from(customSet)];
  }, [services]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        (s.feeNote || '').toLowerCase().includes(q) ||
        (CATEGORY_LABELS_HI[s.category] || s.category).toLowerCase().includes(q)
      );
    });
  }, [services, search, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setEditorTab('basic');
    setForm({ ...EMPTY_FORM, sortOrder: services.length + 1 });
    setDocSpecs([
      { name: 'आधार कार्ड', mandatory: true, allowUpload: true },
      { name: 'पासपोर्ट साइज फोटो', mandatory: true, allowUpload: true },
    ]);
    setConditions([]);
    setCustomFields([]);
    setIsCustomCategory(false);
    setCustomCategory('');
    setModalOpen(true);
  };

  const openEdit = (svc: ServiceItem) => {
    const custom = !isBuiltInCategory(svc.category);
    setEditing(svc);
    setEditorTab('basic');
    setForm({
      title: svc.title,
      subtitle: svc.subtitle,
      category: custom ? 'सरकारी सेवाएं' : svc.category,
      pdfCategory: svc.pdfCategory || '',
      description: svc.description,
      fee: svc.fee,
      feeNote: svc.feeNote,
      processingTime: svc.processingTime,
      documents: svc.documents,
      allowUpload: svc.allowUpload !== false,
      allowQty: Boolean(svc.allowQty),
      qtyLabel: svc.qtyLabel || 'प्रतियों / यूनिट की संख्या',
      defaultQty: svc.defaultQty || 1,
      isBijliBill: Boolean(svc.isBijliBill),
      isRationCardService: Boolean(svc.isRationCardService),
      featured: svc.featured,
      active: svc.active,
      sortOrder: svc.sortOrder,
    });
    setDocSpecs(getEffectiveDocSpecs(svc));
    setConditions(
      (svc.conditions || []).map((c) => ({
        label: c.label,
        fee: c.fee,
        feeText: c.feeText,
        pdfCondition: c.pdfCondition || '',
        docs: (c.docs || []).map((d) => ({
          name: d.name,
          mandatory: d.mandatory !== false,
          allowUpload: d.allowUpload !== false,
        })),
      }))
    );
    setCustomFields(
      (svc.customFields || []).map((f) => ({
        id: f.id,
        label: f.label,
        type: f.type,
        required: Boolean(f.required),
        placeholder: f.placeholder || '',
        options: f.options || [],
      }))
    );
    setIsCustomCategory(custom);
    setCustomCategory(custom ? svc.category : '');
    setModalOpen(true);
  };

  const handleImport48 = async () => {
    if (services.length > 0 && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setConfirmReplace(false);
    setImporting(true);
    try {
      const res = await replaceAllServicesWithCsc48();
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(CSC_REPLACED_FLAG, '1');
      }
      await onRefresh();
      onToast(
        `पुरानी ${res.deleted} सेवाएं हटा दी गईं और सभी ${res.added} नई CSC सेवाएं जुड़ गईं।`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : '48 CSC सेवाएं लोड नहीं हो सकीं।', 'error');
    } finally {
      setImporting(false);
    }
  };

  // Document list helpers
  const addDocRow = () => {
    if (docSpecs.length >= FIELD_LIMITS.serviceDocCount) return;
    setDocSpecs([...docSpecs, { name: '', mandatory: true, allowUpload: true }]);
  };
  const updateDocRow = (idx: number, patch: Partial<ServiceDocSpec>) => {
    setDocSpecs((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };
  const removeDocRow = (idx: number) => {
    setDocSpecs((prev) => prev.filter((_, i) => i !== idx));
  };
  const moveDocRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= docSpecs.length) return;
    setDocSpecs((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  // Conditions helpers
  const addCondition = () => {
    if (conditions.length >= FIELD_LIMITS.serviceConditionCount) return;
    setConditions([
      ...conditions,
      {
        label: '',
        fee: form.fee || 100,
        feeText: `${form.fee || 100} रुपये`,
        pdfCondition: '',
        docs: [{ name: 'आधार कार्ड', mandatory: true, allowUpload: true }],
      },
    ]);
  };
  const updateCondition = (idx: number, patch: Partial<ServiceCondition>) => {
    setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };
  const removeCondition = (idx: number) => {
    setConditions((prev) => prev.filter((_, i) => i !== idx));
  };
  const addConditionDoc = (cIdx: number) => {
    setConditions((prev) =>
      prev.map((c, i) =>
        i === cIdx && c.docs.length < FIELD_LIMITS.serviceDocCount
          ? { ...c, docs: [...c.docs, { name: '', mandatory: true, allowUpload: true }] }
          : c
      )
    );
  };
  const updateConditionDoc = (cIdx: number, dIdx: number, patch: Partial<ServiceDocSpec>) => {
    setConditions((prev) =>
      prev.map((c, i) =>
        i === cIdx
          ? { ...c, docs: c.docs.map((d, j) => (j === dIdx ? { ...d, ...patch } : d)) }
          : c
      )
    );
  };
  const removeConditionDoc = (cIdx: number, dIdx: number) => {
    setConditions((prev) =>
      prev.map((c, i) =>
        i === cIdx ? { ...c, docs: c.docs.filter((_, j) => j !== dIdx) } : c
      )
    );
  };

  // Custom form fields helpers
  const addCustomField = () => {
    if (customFields.length >= FIELD_LIMITS.serviceCustomFieldCount) return;
    setCustomFields([
      ...customFields,
      {
        id: `cf_${Date.now().toString(36)}`,
        label: '',
        type: 'text',
        required: false,
        placeholder: '',
        options: [],
      },
    ]);
  };
  const updateCustomField = (idx: number, patch: Partial<ServiceCustomField>) => {
    setCustomFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };
  const removeCustomField = (idx: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < FIELD_LIMITS.serviceTitle.min) {
      setEditorTab('basic');
      onToast('सेवा का नाम कम से कम 2 अक्षर का होना चाहिए।', 'error');
      return;
    }
    const finalCategory = isCustomCategory ? customCategory.trim() : form.category;
    if (finalCategory.length < FIELD_LIMITS.serviceCategory.min) {
      setEditorTab('basic');
      onToast('कृपया कस्टम श्रेणी का नाम (कम से कम 2 अक्षर) लिखें।', 'error');
      return;
    }

    const cleanSpecs = docSpecs
      .map((d) => ({
        name: d.name.trim().slice(0, FIELD_LIMITS.serviceDocLength),
        mandatory: d.mandatory,
        allowUpload: d.allowUpload,
      }))
      .filter((d) => d.name.length > 0);

    const cleanConditions = conditions
      .map((c) => ({
        label: c.label.trim().slice(0, 160),
        fee: Math.max(0, Number(c.fee) || 0),
        feeText: (c.feeText || `${c.fee} रुपये`).trim().slice(0, 100),
        pdfCondition: (c.pdfCondition || '').trim().slice(0, 120),
        docs: c.docs
          .map((d) => ({
            name: d.name.trim().slice(0, FIELD_LIMITS.serviceDocLength),
            mandatory: d.mandatory,
            allowUpload: d.allowUpload,
          }))
          .filter((d) => d.name.length > 0),
      }))
      .filter((c) => c.label.length > 0);

    const cleanCustomFields = customFields
      .map((f, i) => ({
        id: f.id || `cf_${i + 1}`,
        label: f.label.trim().slice(0, 100),
        type: f.type,
        required: f.required,
        placeholder: (f.placeholder || '').trim().slice(0, 120),
        options: (f.options || []).map((o) => o.trim()).filter(Boolean),
      }))
      .filter((f) => f.label.length > 0);

    setSaving(true);
    try {
      const payload: ServiceInput = {
        ...form,
        category: finalCategory,
        documents: cleanSpecs.map((d) => d.name),
        docSpecs: cleanSpecs,
        conditions: cleanConditions,
        customFields: cleanCustomFields,
      };
      if (editing) {
        await updateService(editing.id, payload);
        onToast('सेवा और उसके सभी फ़ील्ड अपडेट हो गए।');
      } else {
        await createService(payload);
        onToast('नई सेवा जुड़ गई।');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'सेवा सेव नहीं हो सकी।', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (svc: ServiceItem) => {
    try {
      await updateService(svc.id, {
        ...svc,
        documents: svc.documents,
        docSpecs: getEffectiveDocSpecs(svc),
        active: !svc.active,
      });
      onToast(svc.active ? 'सेवा छुपा दी गई है।' : 'सेवा वेबसाइट पर चालू हो गई है।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'स्थिति अपडेट नहीं हो सकी।', 'error');
    }
  };

  const handleDelete = async (svc: ServiceItem) => {
    if (deletingId !== svc.id) {
      setDeletingId(svc.id);
      return;
    }
    try {
      await deleteService(svc.id);
      setDeletingId(null);
      onToast('सेवा हटा दी गई।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'हटाया नहीं जा सका।', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a2240]">सेवाएं एवं शुल्क प्रबंधन</h2>
          <p className="text-sm text-slate-600">
            किसी भी सेवा में शुल्क, दस्तावेज़ सूची, अपलोड विकल्प, शर्तें/दरें और कस्टम फ़ील्ड जोड़ें, बदलें या हटाएं।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={importing}
            onClick={() => void handleImport48()}
            onBlur={() => setConfirmReplace(false)}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold border rounded-xl disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap ${
              confirmReplace
                ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                : 'text-[#0a2240] bg-orange-50 border-orange-300 hover:bg-orange-100'
            }`}
          >
            <Database className={`w-4 h-4 ${confirmReplace ? 'text-white' : 'text-orange-600'}`} />
            {importing
              ? 'बदल रहा है...'
              : confirmReplace
                ? `पक्का? पुरानी ${services.length} हटेंगी`
                : 'पुरानी हटाकर 48 CSC सेवाएं लागू करें'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            नई सेवा जोड़ें
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="सेवा खोजें..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | ServiceCategory)}
          aria-label="श्रेणी फ़िल्टर करें"
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
        >
          <option value="All">सभी श्रेणियां ({services.length})</option>
          {availableCategories.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS_HI[c] || c}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 space-y-2">
            <p>कोई सेवा नहीं मिली।</p>
            <p className="text-xs">
              ऊपर &ldquo;48 CSC सेवाएं लोड करें&rdquo; या &ldquo;नई सेवा जोड़ें&rdquo; पर क्लिक करें।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <th className="py-3 px-4">सेवा एवं फ़ील्ड</th>
                  <th className="py-3 px-4">श्रेणी</th>
                  <th className="py-3 px-4 text-right">शुल्क</th>
                  <th className="py-3 px-4">अपलोड</th>
                  <th className="py-3 px-4">स्थिति</th>
                  <th className="py-3 px-4 text-right">कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0a2240]">{svc.title}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[300px]">
                        {svc.documents.length} दस्तावेज़
                        {svc.conditions && svc.conditions.length > 0
                          ? ` · ${svc.conditions.length} शर्तें/दरें`
                          : ''}
                        {svc.customFields && svc.customFields.length > 0
                          ? ` · ${svc.customFields.length} कस्टम फ़ील्ड`
                          : ''}
                        {svc.allowQty ? ' · Qty' : ''}
                        {svc.isBijliBill ? ' · बिजली बिल' : ''}
                        {svc.isRationCardService ? ' · राशन यूनिट' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap text-xs font-medium">
                      {CATEGORY_LABELS_HI[svc.category] || svc.category}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#0a2240] tabular-nums whitespace-nowrap">
                      ₹{svc.fee}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold">
                      <span
                        className={
                          svc.allowUpload !== false ? 'text-emerald-700' : 'text-slate-400'
                        }
                      >
                        {svc.allowUpload !== false ? 'चालू' : 'बंद'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(svc)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                          svc.active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {svc.active ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            चालू
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            छुपी हुई
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(svc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#0a2240] bg-slate-100 hover:bg-orange-50 hover:text-orange-700 rounded-lg cursor-pointer transition-colors"
                          title="सेवा और फ़ील्ड संपादित करें"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          एडिट
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(svc)}
                          onBlur={() => setDeletingId(null)}
                          className={`px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            deletingId === svc.id
                              ? 'bg-rose-600 text-white'
                              : 'text-rose-600 hover:bg-rose-50'
                          }`}
                          title="सेवा हटाएं"
                        >
                          {deletingId === svc.id ? 'पक्का?' : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full Dynamic Service & Field Editor Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[#0a2240] text-white border-b-2 border-orange-500">
              <div>
                <h3 className="text-lg font-serif font-bold">
                  {editing ? 'सेवा एवं फ़ील्ड संपादित करें' : 'नई सेवा जोड़ें'}
                </h3>
                <p className="text-xs text-orange-300 mt-0.5">
                  कोई भी दस्तावेज़, अपलोड ऑप्शन, दर/शर्त या नया फ़ील्ड जोड़ें, बदलें या हटाएं।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Editor Sub-Tabs */}
            <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 bg-slate-50 border-b border-slate-200 overflow-x-auto">
              {[
                { id: 'basic' as EditorTab, label: 'मूल जानकारी', icon: Edit2 },
                { id: 'docs' as EditorTab, label: `दस्तावेज़ व अपलोड (${docSpecs.length})`, icon: Upload },
                { id: 'conditions' as EditorTab, label: `शर्तें / विकल्प (${conditions.length})`, icon: ListChecks },
                { id: 'fields' as EditorTab, label: `विशेष व कस्टम फ़ील्ड (${customFields.length})`, icon: Settings2 },
              ].map((t) => {
                const Icon = t.icon;
                const active = editorTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEditorTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-orange-500 text-[#0a2240] bg-white rounded-t-lg'
                        : 'border-transparent text-slate-500 hover:text-[#0a2240]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* TAB 1: BASIC INFO */}
              {editorTab === 'basic' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      सेवा का नाम *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.serviceTitle.max}
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="जैसे: नया पैन कार्ड (New PAN)"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">श्रेणी *</label>
                    <select
                      value={isCustomCategory ? OTHER_CATEGORY_VALUE : form.category}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === OTHER_CATEGORY_VALUE) {
                          setIsCustomCategory(true);
                        } else {
                          setIsCustomCategory(false);
                          setCustomCategory('');
                          setForm({ ...form, category: val as ServiceCategory });
                        }
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    >
                      {SERVICE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS_HI[c]}
                        </option>
                      ))}
                      <option value={OTHER_CATEGORY_VALUE}>अन्य (कस्टम श्रेणी लिखें)</option>
                    </select>
                    {isCustomCategory && (
                      <input
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.serviceCategory.max}
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        placeholder="कस्टम श्रेणी का नाम लिखें"
                        className="mt-2 w-full px-3 py-2 text-sm bg-orange-50/50 border border-orange-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      अंग्रेजी / PDF नाम (उपशीर्षक)
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.serviceSubtitle.max}
                      value={form.subtitle}
                      onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                      placeholder="जैसे: New PAN Card Application"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      मूल शुल्क (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={form.fee}
                      onChange={(e) => setForm({ ...form, fee: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      शुल्क विवरण (Fee Text)
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.serviceFeeNote.max}
                      value={form.feeNote}
                      onChange={(e) => setForm({ ...form, feeNote: e.target.value })}
                      placeholder="जैसे: DOB प्रमाण होने पर ₹250 | केवल आधार पर ₹400"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      अनुमानित समय
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.serviceProcessingTime.max}
                      value={form.processingTime}
                      onChange={(e) => setForm({ ...form, processingTime: e.target.value })}
                      placeholder="जैसे: उसी दिन / 7–15 दिन"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">क्रम संख्या</label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={form.sortOrder}
                      onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">विवरण</label>
                    <textarea
                      rows={2}
                      maxLength={FIELD_LIMITS.serviceDesc.max}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>

                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(e) => setForm({ ...form, active: e.target.checked })}
                        className="rounded border-slate-300 text-orange-600"
                      />
                      वेबसाइट पर दिखाएं
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowUpload !== false}
                        onChange={(e) => setForm({ ...form, allowUpload: e.target.checked })}
                        className="rounded border-slate-300 text-orange-600"
                      />
                      ऑनलाइन अपलोड चालू
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.featured}
                        onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                        className="rounded border-slate-300 text-orange-600"
                      />
                      प्रमुख सेवा (Featured)
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 2: DOCUMENTS & PER-DOC UPLOAD CONTROL */}
              {editorTab === 'docs' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-orange-50/60 border border-orange-200 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-[#0a2240]">
                        दस्तावेज़ सूची और अपलोड नियंत्रण (अधिकतम {FIELD_LIMITS.serviceDocCount})
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        हर दस्तावेज़ को अलग से अनिवार्य/वैकल्पिक सेट करें और ऑनलाइन फ़ाइल अपलोड बॉक्स चालू/बंद करें।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addDocRow}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      दस्तावेज़ जोड़ें
                    </button>
                  </div>

                  {docSpecs.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6 border border-dashed border-slate-300 rounded-xl">
                      अभी कोई दस्तावेज़ नहीं है। ऊपर &ldquo;दस्तावेज़ जोड़ें&rdquo; पर क्लिक करें।
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {docSpecs.map((spec, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3"
                        >
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.serviceDocLength}
                            value={spec.name}
                            onChange={(e) => updateDocRow(idx, { name: e.target.value })}
                            placeholder="जैसे: आधार कार्ड / बैंक पासबुक"
                            className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                          />
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-2 py-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={spec.mandatory}
                                onChange={(e) => updateDocRow(idx, { mandatory: e.target.checked })}
                              />
                              अनिवार्य
                            </label>
                            <label className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-white border border-slate-200 rounded-lg px-2 py-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={spec.allowUpload}
                                onChange={(e) => updateDocRow(idx, { allowUpload: e.target.checked })}
                              />
                              अपलोड बॉक्स
                            </label>
                            <button
                              type="button"
                              onClick={() => moveDocRow(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 text-slate-500 hover:text-[#0a2240] disabled:opacity-30 cursor-pointer"
                              title="ऊपर ले जाएं"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveDocRow(idx, 1)}
                              disabled={idx === docSpecs.length - 1}
                              className="p-1 text-slate-500 hover:text-[#0a2240] disabled:opacity-30 cursor-pointer"
                              title="नीचे ले जाएं"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeDocRow(idx)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              title="हटाएं"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: CONDITIONS / PRICING TIERS */}
              {editorTab === 'conditions' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-orange-50/60 border border-orange-200 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-[#0a2240]">
                        शर्तें / विकल्प अनुसार अलग शुल्क व दस्तावेज़
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        उदा. पैन कार्ड (DOB प्रमाण ₹250 vs आधार ₹400), लेबर कार्ड (1/2/3 वर्ष), फोटो शीट (6/12)।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addCondition}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      नई शर्त जोड़ें
                    </button>
                  </div>

                  {conditions.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6 border border-dashed border-slate-300 rounded-xl">
                      कोई शर्त नहीं जुड़ी है — इस सेवा के लिए सामान्य मूल शुल्क और &ldquo;दस्तावेज़ व अपलोड&rdquo; टैब की सूची उपयोग होगी।
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {conditions.map((cond, cIdx) => (
                        <div
                          key={cIdx}
                          className="bg-slate-50 border border-slate-300 rounded-xl p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#0a2240]">
                              विकल्प #{cIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeCondition(cIdx)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              हटाएं
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-3">
                              <input
                                type="text"
                                value={cond.label}
                                onChange={(e) => updateCondition(cIdx, { label: e.target.value })}
                                placeholder="विकल्प का नाम (जैसे: जन्म तिथि प्रमाण होने पर - ₹250)"
                                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                            </div>
                            <div>
                              <input
                                type="number"
                                min={0}
                                max={100000}
                                value={cond.fee}
                                onChange={(e) => updateCondition(cIdx, { fee: Number(e.target.value) })}
                                placeholder="शुल्क ₹"
                                className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                            </div>
                            <div>
                              <input
                                type="text"
                                value={cond.feeText}
                                onChange={(e) => updateCondition(cIdx, { feeText: e.target.value })}
                                placeholder="शुल्क टेक्स्ट (जैसे: 250 रुपये)"
                                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                            </div>
                            <div>
                              <input
                                type="text"
                                value={cond.pdfCondition || ''}
                                onChange={(e) =>
                                  updateCondition(cIdx, { pdfCondition: e.target.value })
                                }
                                placeholder="PDF नोट (English, वैकल्पिक)"
                                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                              />
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-200">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                                <FileCheck2 className="w-3.5 h-3.5 text-orange-600" />
                                इस विकल्प के दस्तावेज़ ({cond.docs.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => addConditionDoc(cIdx)}
                                className="text-[11px] font-bold text-[#0a2240] hover:text-orange-600 cursor-pointer"
                              >
                                + दस्तावेज़ जोड़ें
                              </button>
                            </div>
                            {cond.docs.map((d, dIdx) => (
                              <div key={dIdx} className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={d.name}
                                  onChange={(e) =>
                                    updateConditionDoc(cIdx, dIdx, { name: e.target.value })
                                  }
                                  placeholder="दस्तावेज़ का नाम"
                                  className="flex-1 min-w-[160px] px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-lg"
                                />
                                <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={d.mandatory}
                                    onChange={(e) =>
                                      updateConditionDoc(cIdx, dIdx, {
                                        mandatory: e.target.checked,
                                      })
                                    }
                                  />
                                  अनिवार्य
                                </label>
                                <label className="inline-flex items-center gap-1 text-[11px] text-emerald-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={d.allowUpload}
                                    onChange={(e) =>
                                      updateConditionDoc(cIdx, dIdx, {
                                        allowUpload: e.target.checked,
                                      })
                                    }
                                  />
                                  अपलोड
                                </label>
                                <button
                                  type="button"
                                  onClick={() => removeConditionDoc(cIdx, dIdx)}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: SPECIAL MODES & CUSTOM FORM FIELDS */}
              {editorTab === 'fields' && (
                <div className="space-y-5">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-bold text-[#0a2240]">विशेष गणना / फॉर्म मोड</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(form.allowQty)}
                          onChange={(e) => setForm({ ...form, allowQty: e.target.checked })}
                        />
                        संख्या / Quantity इनपुट
                      </label>
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isRationCardService)}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              isRationCardService: e.target.checked,
                              allowQty: e.target.checked ? true : form.allowQty,
                            })
                          }
                        />
                        राशन कार्ड यूनिट मोड
                      </label>
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isBijliBill)}
                          onChange={(e) => setForm({ ...form, isBijliBill: e.target.checked })}
                        />
                        बिजली बिल स्लैब मोड
                      </label>
                    </div>

                    {form.allowQty && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Quantity बॉक्स का नाम (Label)
                          </label>
                          <input
                            type="text"
                            value={form.qtyLabel || ''}
                            onChange={(e) => setForm({ ...form, qtyLabel: e.target.value })}
                            placeholder="जैसे: प्रतियों / सदस्यों / पेजों की संख्या"
                            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            डिफ़ॉल्ट संख्या
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={form.defaultQty || 1}
                            onChange={(e) =>
                              setForm({ ...form, defaultQty: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Custom Form Fields Builder */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-orange-50/60 border border-orange-200 rounded-xl px-4 py-3">
                      <div>
                        <p className="text-xs font-bold text-[#0a2240]">
                          अतिरिक्त कस्टम फ़ील्ड्स (Add / Edit / Remove)
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          फॉर्म में कोई भी नया इनपुट बॉक्स जोड़ें (जैसे: पिता का नाम, गाड़ी नंबर, रोल नंबर, ड्रॉपडाउन)।
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addCustomField}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#0a2240] rounded-lg hover:bg-orange-600 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        नया फ़ील्ड जोड़ें
                      </button>
                    </div>

                    {customFields.length === 0 ? (
                      <p className="text-sm text-slate-500 text-center py-5 border border-dashed border-slate-300 rounded-xl">
                        कोई अतिरिक्त कस्टम फ़ील्ड नहीं है।
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {customFields.map((cf, idx) => (
                          <div
                            key={cf.id}
                            className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                              <input
                                type="text"
                                value={cf.label}
                                onChange={(e) => updateCustomField(idx, { label: e.target.value })}
                                placeholder="फ़ील्ड का नाम (जैसे: रोल नंबर)"
                                className="sm:col-span-5 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                              />
                              <select
                                value={cf.type}
                                onChange={(e) =>
                                  updateCustomField(idx, {
                                    type: e.target.value as ServiceCustomFieldType,
                                  })
                                }
                                className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="text">टेक्स्ट बॉक्स</option>
                                <option value="number">संख्या (Number)</option>
                                <option value="tel">मोबाइल / फोन</option>
                                <option value="textarea">बड़ा नोट बॉक्स</option>
                                <option value="select">ड्रॉपडाउन सूची</option>
                              </select>
                              <label className="sm:col-span-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cf.required}
                                  onChange={(e) =>
                                    updateCustomField(idx, { required: e.target.checked })
                                  }
                                />
                                अनिवार्य
                              </label>
                              <button
                                type="button"
                                onClick={() => removeCustomField(idx)}
                                className="sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer justify-self-end"
                                title="हटाएं"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={cf.placeholder || ''}
                                onChange={(e) =>
                                  updateCustomField(idx, { placeholder: e.target.value })
                                }
                                placeholder="प्लेसहोल्डर (जैसे: यहाँ लिखें...)"
                                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                              />
                              {cf.type === 'select' && (
                                <input
                                  type="text"
                                  value={(cf.options || []).join(', ')}
                                  onChange={(e) =>
                                    updateCustomField(idx, {
                                      options: e.target.value.split(',').map((s) => s.trim()),
                                    })
                                  }
                                  placeholder="विकल्प कॉमा से अलग लिखें (उदा: पुरुष, महिला)"
                                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Save Footer */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 sticky bottom-0 bg-white">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'सेव हो रहा है...' : editing ? 'सभी बदलाव सेव करें' : 'सेवा जोड़ें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
