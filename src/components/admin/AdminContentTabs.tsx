import React, { useEffect, useState } from 'react';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { Edit2, Eye, EyeOff, KeyRound, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { adminCreateAuth } from '../../lib/firebase';
import {
  AdminUser,
  CenterStatus,
  FaqInput,
  FaqItem,
  FIELD_LIMITS,
  GENERATED_IMAGES,
  NoticeInput,
  NoticeItem,
  NoticePriority,
  PRIMARY_ADMIN_EMAIL,
  PRIORITY_LABELS_HI,
  SiteSettings,
} from '../../types';
import {
  addAdminUser,
  createFaq,
  createNotice,
  deleteFaq,
  deleteNotice,
  removeAdminUser,
  saveSiteSettings,
  updateFaq,
  updateNotice,
} from '../../services/firestoreService';

// =============================================================================
// 1. सूचनाएं टैब
// =============================================================================
export function AdminNoticesTab({
  notices,
  onRefresh,
  onToast,
}: {
  notices: NoticeItem[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NoticeItem | null>(null);
  const [form, setForm] = useState<NoticeInput>({
    title: '',
    body: '',
    dateLabel: 'आज का अपडेट',
    priority: 'important',
    linkUrl: '',
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      body: '',
      dateLabel: new Date().toLocaleDateString('hi-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      priority: 'important',
      linkUrl: '',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (n: NoticeItem) => {
    setEditing(n);
    setForm({
      title: n.title,
      body: n.body,
      dateLabel: n.dateLabel,
      priority: n.priority,
      linkUrl: n.linkUrl,
      active: n.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      onToast('सूचना का शीर्षक लिखें।', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateNotice(editing.id, form);
        onToast('सूचना अपडेट हो गई।');
      } else {
        await createNotice(form);
        onToast('नई सूचना प्रकाशित हो गई।');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'सेव नहीं हो सका।', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (n: NoticeItem) => {
    try {
      await updateNotice(n.id, {
        title: n.title,
        body: n.body,
        dateLabel: n.dateLabel,
        priority: n.priority,
        linkUrl: n.linkUrl,
        active: !n.active,
      });
      onToast(n.active ? 'सूचना छुपा दी गई।' : 'सूचना वेबसाइट पर लाइव हो गई।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'बदलाव नहीं हो सका।', 'error');
    }
  };

  const handleDelete = async (n: NoticeItem) => {
    if (deletingId !== n.id) {
      setDeletingId(n.id);
      return;
    }
    try {
      await deleteNotice(n.id);
      setDeletingId(null);
      onToast('सूचना हटा दी गई।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'हटाया नहीं जा सका।', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a2240]">सूचनाएं एवं घोषणाएं</h2>
          <p className="text-sm text-slate-600">
            सरकारी अंतिम तिथि, अवकाश या ज़रूरी अपडेट्स यहां से वेबसाइट पर लगाएं।
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          नई सूचना जोड़ें
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm divide-y divide-slate-100">
        {notices.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            अभी कोई सूचना नहीं है। &ldquo;नई सूचना जोड़ें&rdquo; पर क्लिक करें।
          </div>
        ) : (
          notices.map((n) => (
            <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs text-slate-500">
                  <span
                    className={`font-bold ${
                      n.priority === 'urgent'
                        ? 'text-rose-700'
                        : n.priority === 'important'
                          ? 'text-orange-600'
                          : 'text-slate-600'
                    }`}
                  >
                    {PRIORITY_LABELS_HI[n.priority]}
                  </span>
                  <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                  <span>{n.dateLabel}</span>
                </p>
                <p className="font-semibold text-slate-900">{n.title}</p>
                {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(n)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                    n.active
                      ? 'text-emerald-700 border-emerald-200 bg-emerald-50'
                      : 'text-slate-600 border-slate-200 bg-slate-50'
                  }`}
                >
                  {n.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {n.active ? 'लाइव' : 'छुपी हुई'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(n)}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(n)}
                  onBlur={() => setDeletingId(null)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    deletingId === n.id ? 'bg-rose-600 text-white' : 'text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  {deletingId === n.id ? 'पक्का?' : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#0a2240]">
                {editing ? 'सूचना संपादित करें' : 'नई सूचना जोड़ें'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">शीर्षक *</label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.noticeTitle.max}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">विवरण</label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.noticeBody.max}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">तारीख / लेबल</label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.noticeDateLabel.max}
                    value={form.dateLabel}
                    onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">प्राथमिकता</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as NoticePriority })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                  >
                    <option value="normal">सामान्य सूचना</option>
                    <option value="important">महत्वपूर्ण</option>
                    <option value="urgent">अति आवश्यक</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">सरकारी पोर्टल लिंक (वैकल्पिक)</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.noticeLinkUrl.max}
                  value={form.linkUrl}
                  onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                वेबसाइट पर दिखाएं
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-semibold bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer">
                  रद्द करें
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer">
                  {saving ? 'सेव हो रहा है...' : 'सूचना सेव करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 2. सवाल-जवाब (FAQ) टैब
// =============================================================================
export function AdminFaqsTab({
  faqs,
  onRefresh,
  onToast,
}: {
  faqs: FaqItem[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FaqItem | null>(null);
  const [form, setForm] = useState<FaqInput>({
    question: '',
    answer: '',
    sortOrder: 1,
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm({ question: '', answer: '', sortOrder: faqs.length + 1, active: true });
    setModalOpen(true);
  };

  const openEdit = (f: FaqItem) => {
    setEditing(f);
    setForm({
      question: f.question,
      answer: f.answer,
      sortOrder: f.sortOrder,
      active: f.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.question.trim().length < 4 || form.answer.trim().length < 4) {
      onToast('सवाल और जवाब कम से कम 4 अक्षर के हों।', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateFaq(editing.id, form);
        onToast('सवाल-जवाब अपडेट हो गया।');
      } else {
        await createFaq(form);
        onToast('नया सवाल-जवाब जुड़ गया।');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'सेव नहीं हो सका।', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f: FaqItem) => {
    if (deletingId !== f.id) {
      setDeletingId(f.id);
      return;
    }
    try {
      await deleteFaq(f.id);
      setDeletingId(null);
      onToast('सवाल-जवाब हटा दिया गया।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'हटाया नहीं जा सका।', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a2240]">अक्सर पूछे जाने वाले सवाल</h2>
          <p className="text-sm text-slate-600">ग्राहकों के सामान्य सवाल और उनके उत्तर यहां प्रबंधित करें।</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          नया सवाल जोड़ें
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm divide-y divide-slate-100">
        {faqs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">अभी कोई सवाल-जवाब नहीं है।</div>
        ) : (
          faqs.map((f) => (
            <div key={f.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="max-w-2xl">
                <p className="font-semibold text-slate-900">
                  <span className="font-mono text-xs text-slate-400 mr-2">#{f.sortOrder}</span>
                  {f.question}
                </p>
                <p className="text-sm text-slate-600 mt-1">{f.answer}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-xs font-semibold ${f.active ? 'text-emerald-700' : 'text-slate-400'}`}>
                  {f.active ? 'दिखाएं' : 'छुपा'}
                </span>
                <button type="button" onClick={() => openEdit(f)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(f)}
                  onBlur={() => setDeletingId(null)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    deletingId === f.id ? 'bg-rose-600 text-white' : 'text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  {deletingId === f.id ? 'पक्का?' : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setModalOpen(false)}>
          <div className="w-full max-w-lg bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#0a2240]">{editing ? 'सवाल संपादित करें' : 'नया सवाल जोड़ें'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">सवाल *</label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.faqQuestion.max}
                  value={form.question}
                  onChange={(e) => setForm({ ...form, question: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">जवाब *</label>
                <textarea
                  rows={3}
                  required
                  maxLength={FIELD_LIMITS.faqAnswer.max}
                  value={form.answer}
                  onChange={(e) => setForm({ ...form, answer: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="w-32">
                  <label className="block text-xs font-bold text-slate-700 mb-1">क्रम संख्या</label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  />
                  वेबसाइट पर दिखाएं
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-semibold bg-slate-100 rounded-xl cursor-pointer">रद्द करें</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 cursor-pointer">
                  {saving ? 'सेव हो रहा है...' : 'सेव करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// 3. दुकान सेटिंग्स टैब
// =============================================================================
export function AdminSettingsTab({
  settings,
  onSaved,
  onToast,
}: {
  settings: SiteSettings;
  onSaved: (next: SiteSettings) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.shopName.trim().length < 2) {
      onToast('दुकान का नाम कम से कम 2 अक्षर का होना चाहिए।', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveSiteSettings(form);
      onSaved(form);
      onToast('दुकान की सभी सेटिंग्स सेव हो गईं और वेबसाइट पर लाइव हो गईं!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'सेटिंग्स सेव नहीं हो सकीं।', 'error');
    } finally {
      setSaving(false);
    }
  };

  const heroPresets = [
    { label: 'सेवा केंद्र हॉल', url: GENERATED_IMAGES.heroCenter },
    { label: 'पहचान व दस्तावेज़ डेस्क', url: GENERATED_IMAGES.identityDocs },
    { label: 'डिजिटल बैंकिंग काउंटर', url: GENERATED_IMAGES.bankingDigital },
    { label: 'फॉर्म व प्रिंट डेस्क', url: GENERATED_IMAGES.certificatesForms },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0a2240]">दुकान की सेटिंग्स व ब्रांडिंग</h2>
          <p className="text-sm text-slate-600">
            अपनी दुकान का नाम, मोबाइल, व्हाट्सएप, पता, समय और मुख्य बैनर यहां से बदलें।
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          {saving ? 'सेव हो रहा है...' : 'सभी सेटिंग्स सेव करें'}
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0a2240]">ब्रांडिंग एवं केंद्र स्थिति</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">दुकान / केंद्र का नाम *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.shopName.max}
              value={form.shopName}
              onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">संचालक का नाम</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.proprietorName.max}
              value={form.proprietorName}
              onChange={(e) => setForm({ ...form, proprietorName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">उपशीर्षक (मुख्य शीर्षक के ऊपर)</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.regionalLabel.max}
              value={form.regionalLabel}
              onChange={(e) => setForm({ ...form, regionalLabel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">लाइव स्थिति</label>
            <select
              value={form.centerStatus}
              onChange={(e) => setForm({ ...form, centerStatus: e.target.value as CenterStatus })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            >
              <option value="open">अभी खुला है</option>
              <option value="break">छोटा अवकाश</option>
              <option value="closed">बंद है</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">स्थिति संदेश</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.statusNote.max}
              value={form.statusNote}
              onChange={(e) => setForm({ ...form, statusNote: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0a2240]">होमपेज बैनर</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">मुख्य शीर्षक *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.heroHeadline.max}
              value={form.heroHeadline}
              onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">विवरण</label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.heroDescription.max}
              value={form.heroDescription}
              onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">मुख्य बटन का टेक्स्ट</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.heroCtaText.max}
                value={form.heroCtaText}
                onChange={(e) => setForm({ ...form, heroCtaText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">बैनर फोटो चुनें</label>
              <select
                value={
                  heroPresets.some((p) => p.url === form.heroImageUrl) ? form.heroImageUrl : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    setForm({ ...form, heroImageUrl: e.target.value });
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              >
                {heroPresets.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">कस्टम इमेज URL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">बैनर इमेज URL / पथ</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.heroImageUrl.max}
              value={form.heroImageUrl}
              onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0a2240]">संपर्क, पता एवं समय</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">मोबाइल नंबर</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.phone.max}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">व्हाट्सएप नंबर (91 सहित)</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.whatsapp.max}
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="919557054388"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ईमेल आईडी</label>
            <input
              type="email"
              maxLength={FIELD_LIMITS.email.max}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">शहर / ज़िला</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.cityDistrict.max}
              value={form.cityDistrict}
              onChange={(e) => setForm({ ...form, cityDistrict: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">पूरा पता</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.address.max}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">गूगल मैप लिंक</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.mapUrl.max}
              value={form.mapUrl}
              onChange={(e) => setForm({ ...form, mapUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">सोमवार – शनिवार समय</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.weekdayHours.max}
              value={form.weekdayHours}
              onChange={(e) => setForm({ ...form, weekdayHours: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">रविवार समय</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.sundayHours.max}
              value={form.sundayHours}
              onChange={(e) => setForm({ ...form, sundayHours: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">केंद्र के बारे में</label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.aboutText.max}
              value={form.aboutText}
              onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">फ़ुटर सूचना</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.footerDisclaimer.max}
              value={form.footerDisclaimer}
              onChange={(e) => setForm({ ...form, footerDisclaimer: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 border-t-4 border-t-emerald-600 rounded-2xl shadow-sm p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#0a2240]">
              आवेदन ट्रैकिंग &ldquo;मैं रोबोट नहीं हूँ&rdquo; कैप्चा सुरक्षा
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed max-w-2xl">
              OTP सिस्टम बंद कर दिया गया है। अब यह विकल्प चालू होने पर आवेदन स्थिति देखने से पहले ग्राहक को आसान <strong>“मैं रोबोट नहीं हूँ” (I am not a robot)</strong> कैप्चा सत्यापन पूरा करना होगा — यह बिल्कुल मुफ़्त और तुरंत काम करता है।
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={form.requireTrackingOtp !== false}
              onChange={(e) => setForm({ ...form, requireTrackingOtp: e.target.checked })}
              className="w-4 h-4 accent-[#0a2240]"
            />
            <span className="text-xs font-bold text-[#0a2240] whitespace-nowrap">
              {form.requireTrackingOtp !== false ? 'कैप्चा चालू है' : 'कैप्चा बंद है'}
            </span>
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'सेव हो रहा है...' : 'सभी सेटिंग्स सेव करें'}
        </button>
      </div>
    </form>
  );
}

// =============================================================================
// 4. एडमिन एक्सेस टैब
// =============================================================================
export function AdminAccessTab({
  admins,
  currentEmail,
  isPrimaryAdmin,
  onRefresh,
  onToast,
}: {
  admins: AdminUser[];
  currentEmail: string;
  isPrimaryAdmin: boolean;
  onRefresh: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}) {
  const [customId, setCustomId] = useState('9557054388');
  const [customPassword, setCustomPassword] = useState('');
  const [customName, setCustomName] = useState('मुख्य एडमिन');
  const [showCustomPass, setShowCustomPass] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [adding, setAdding] = useState(false);

  const handleCreateCustomAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = customId.trim();
    if (!rawId) {
      onToast('कृपया कस्टम मोबाइल नंबर या ईमेल आईडी लिखें।', 'error');
      return;
    }
    if (customPassword.length < 6) {
      onToast('पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।', 'error');
      return;
    }
    const digitsOnly = rawId.replace(/\D/g, '');
    const isIndianMobile =
      !rawId.includes('@') &&
      (digitsOnly.length === 10 || (digitsOnly.length === 12 && digitsOnly.startsWith('91')));
    const authEmail = isIndianMobile ? `${digitsOnly.slice(-10)}@starcsc.in` : rawId;

    setCreatingCustom(true);
    try {
      const cred = await createUserWithEmailAndPassword(adminCreateAuth, authEmail, customPassword);
      const newUid = cred.user.uid;
      await signOut(adminCreateAuth).catch(() => {});
      await addAdminUser(newUid, authEmail, customName.trim() || 'एडमिन');
      setCustomPassword('');
      onToast(
        `कस्टम एडमिन लॉगिन तैयार! अब आप "${isIndianMobile ? digitsOnly.slice(-10) : authEmail}" और अपने नए पासवर्ड से लॉगिन कर सकते हैं।`
      );
      await onRefresh();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code.includes('email-already-in-use')) {
        onToast(
          `खाता "${authEmail}" पहले से मौजूद है। कृपया कोई नया आईडी चुनें या Firebase Console → Users से इसका UID नीचे जोड़ें।`,
          'error'
        );
      } else if (code.includes('operation-not-allowed')) {
        onToast(
          'कृपया पहले Firebase Console → Authentication → Sign-in method में Email/Password चालू करें।',
          'error'
        );
      } else if (code.includes('weak-password')) {
        onToast('कृपया थोड़ा मज़बूत पासवर्ड चुनें (कम से कम 6 अक्षर)।', 'error');
      } else if (code.includes('invalid-email')) {
        onToast('कृपया 10 अंकों का सही मोबाइल नंबर या वैध ईमेल लिखें।', 'error');
      } else {
        onToast(err instanceof Error ? err.message : 'कस्टम लॉगिन बनाने में समस्या आई।', 'error');
      }
    } finally {
      setCreatingCustom(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      await addAdminUser(uid, email, displayName);
      setUid('');
      setEmail('');
      setDisplayName('');
      onToast('नया स्टाफ एडमिन जुड़ गया।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'एडमिन जोड़ने में समस्या आई।', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await removeAdminUser(id);
      onToast('एडमिन एक्सेस हटा दिया गया।');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'हटाया नहीं जा सका।', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[#0a2240]">एडमिन लॉगिन एक्सेस</h2>
        <p className="text-sm text-slate-600">
          मुख्य संचालक खाता हमेशा सुरक्षित रहता है और सत्यापित गूगल लॉगिन से खुलता है। यहीं से आप अपनी कस्टम मोबाइल आईडी व पासवर्ड भी बना सकते हैं।
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-3">
        <p className="text-xs font-bold text-slate-500">मुख्य संचालक (स्थायी)</p>
        <p className="text-sm font-mono font-semibold text-[#0a2240]">{PRIMARY_ADMIN_EMAIL}</p>
        <p className="text-xs text-slate-500">
          वर्तमान लॉगिन ईमेल: <span className="font-mono text-slate-800">{currentEmail}</span>
        </p>
      </div>

      {isPrimaryAdmin && (
        <form
          onSubmit={(e) => void handleCreateCustomAdmin(e)}
          className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-[#0a2240] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-orange-600" />
              कस्टम लॉगिन आईडी और पासवर्ड बनाएं
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              यहां से एक क्लिक में अपनी मोबाइल आईडी (जैसे <span className="font-mono font-semibold text-[#0a2240]">9557054388</span>) और नया पासवर्ड बनाएं—यह सीधे सुरक्षित रूप से Firebase Auth में सेव होता है और तुरंत एडमिन पैनल एक्सेस मिल जाता है।
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                कस्टम आईडी (मोबाइल / ईमेल) *
              </label>
              <input
                type="text"
                required
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                placeholder="9557054388"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                नया पासवर्ड (कम से कम 6 अक्षर) *
              </label>
              <div className="relative">
                <input
                  type={showCustomPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="अपना नया पासवर्ड लिखें"
                  className="w-full pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={() => setShowCustomPass((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0a2240] cursor-pointer"
                >
                  {showCustomPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">नाम</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="मुख्य एडमिन"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingCustom}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            {creatingCustom ? 'बन रहा है...' : 'कस्टम आईडी बनाएं व चालू करें'}
          </button>
        </form>
      )}

      {isPrimaryAdmin && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0a2240] flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-orange-600" />
            पहले से बने खाते को UID से जोड़ें (वैकल्पिक)
          </h3>
          <p className="text-xs text-slate-600">
            यदि कोई खाता पहले से Firebase Console में बना हुआ है तो उसका Firebase UID यहां जोड़कर एडमिन अनुमति दें।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="Firebase UID"
              className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="9557054388@starcsc.in"
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="स्टाफ का नाम"
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="px-4 py-2 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {adding ? 'जुड़ रहा है...' : 'एडमिन अनुमति दें'}
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm divide-y divide-slate-100">
        {admins.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            कोई अतिरिक्त एडमिन खाता नहीं है। अभी केवल मुख्य गूगल खाता ही लॉगिन कर सकता है।
          </div>
        ) : (
          admins.map((a) => (
            <div key={a.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{a.displayName || a.email}</p>
                <p className="text-xs font-mono text-slate-500">{a.email} · {a.id}</p>
              </div>
              {isPrimaryAdmin && (
                <button
                  type="button"
                  onClick={() => handleRemove(a.id)}
                  className="text-xs font-semibold text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  हटाएं
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
