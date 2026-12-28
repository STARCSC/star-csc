import { ArrowLeft, ArrowUpRight, Bell } from 'lucide-react';
import { NoticeItem, PRIORITY_LABELS_HI } from '../../types';

interface NoticesPageProps {
  notices: NoticeItem[];
  isLoading: boolean;
  isAdmin: boolean;
  onBackHome: () => void;
  onOpenAdmin: () => void;
}

export function NoticesPage({
  notices,
  isLoading,
  isAdmin,
  onBackHome,
  onOpenAdmin,
}: NoticesPageProps) {
  return (
    <div>
      {/* Page Banner */}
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
            <span className="text-xs font-bold text-orange-400 tracking-wider">सूचना पट्ट</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white">
            महत्वपूर्ण सूचनाएं
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
            सरकारी योजनाओं के ज़रूरी अपडेट्स, अंतिम तिथि और केंद्र की ताज़ा घोषणाएं।
          </p>
        </div>
      </section>

      {/* Notices List */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-28 bg-white border border-slate-200 rounded-2xl p-6 animate-pulse"
              />
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
            <Bell className="w-8 h-8 text-orange-500 mx-auto mb-3" />
            <h2 className="text-base font-bold text-[#0a2240]">अभी कोई नई सूचना नहीं है</h2>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              नई सरकारी घोषणाएं और अंतिम तिथि की जानकारी यहां प्रकाशित की जाती है।
            </p>
            <button
              type="button"
              onClick={isAdmin ? onOpenAdmin : onBackHome}
              className="mt-5 px-5 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
            >
              {isAdmin ? 'सूचना जोड़ें' : 'होम पेज पर जाएं'}
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm divide-y divide-slate-100 overflow-hidden">
            {notices.map((notice) => {
              const priorityLabel = PRIORITY_LABELS_HI[notice.priority] || 'सूचना';
              const priorityColor =
                notice.priority === 'urgent'
                  ? 'text-red-700 font-bold'
                  : notice.priority === 'important'
                    ? 'text-orange-600 font-bold'
                    : 'text-[#0a2240] font-semibold';
              return (
                <article
                  key={notice.id}
                  className="p-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-orange-50/40 transition-colors"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <p className="text-xs text-slate-500">
                      <span className={priorityColor}>{priorityLabel}</span>
                      {notice.dateLabel && (
                        <>
                          <span aria-hidden="true" className="mx-2 text-slate-300">
                            ·
                          </span>
                          <span>{notice.dateLabel}</span>
                        </>
                      )}
                    </p>
                    <h2 className="text-base sm:text-lg font-bold text-[#0a2240]">
                      {notice.title}
                    </h2>
                    {notice.body && (
                      <p className="text-sm text-slate-600 leading-relaxed">{notice.body}</p>
                    )}
                  </div>
                  {notice.linkUrl && (
                    <a
                      href={notice.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold text-[#0a2240] bg-white border border-orange-300 hover:bg-orange-50 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                    >
                      लिंक खोलें
                      <ArrowUpRight className="w-3.5 h-3.5 text-orange-600" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
