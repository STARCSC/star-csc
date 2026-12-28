import { CheckSquare, Clock, IndianRupee, MessageCircle, Upload, X } from 'lucide-react';
import { getEffectiveDocSpecs } from '../data/cscServicesData';
import { CATEGORY_LABELS_HI, ServiceItem } from '../types';

interface Props {
  service: ServiceItem | null;
  whatsappNumber: string;
  onClose: () => void;
  onRequest: (service: ServiceItem) => void;
}

export function ServiceDetailModal({ service, whatsappNumber, onClose, onRequest }: Props) {
  if (!service) return null;

  const waText = encodeURIComponent(
    `*नमस्ते (स्टार जन सेवा केंद्र),*\n\nमुझे *${service.title}* सेवा के बारे में जानकारी चाहिए।\nशुल्क: ${service.feeNote || `₹${service.fee}`}`
  );
  const waHref = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${waText}` : '#contact';

  const hasConditions = Boolean(service.conditions && service.conditions.length > 0);
  const docsToShow = hasConditions && service.conditions
    ? service.conditions[0].docs.map((d) => ({
        name: d.name,
        mandatory: d.mandatory,
        allowUpload: service.allowUpload !== false && d.allowUpload !== false,
      }))
    : getEffectiveDocSpecs(service);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 border-t-4 border-t-orange-500 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-gradient-to-r from-[#0a2240] via-[#12396b] to-[#0a2240] text-white border-b-2 border-orange-500">
          <div>
            <p className="text-xs font-semibold text-orange-300 mb-1">
              {CATEGORY_LABELS_HI[service.category] || service.category}
              <span aria-hidden="true" className="mx-1.5 text-slate-400">
                ·
              </span>
              <span className="text-slate-200">{service.processingTime || 'केंद्र पर पूछें'}</span>
            </p>
            <h3
              id="service-modal-title"
              className="text-xl font-serif font-bold tracking-wide text-white leading-snug"
            >
              {service.title}
            </h3>
            {service.subtitle && (
              <p className="text-sm text-slate-200 mt-0.5">{service.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="विवरण बंद करें"
            className="p-2 rounded-lg text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {service.description && (
            <p className="text-sm leading-relaxed text-slate-700">{service.description}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-orange-200 bg-orange-50/50 rounded-xl px-4">
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-orange-600" />
                केंद्र सेवा शुल्क
              </p>
              <p className="text-2xl font-extrabold text-[#0a2240] font-mono tabular-nums">
                ₹{service.fee}
              </p>
              {service.feeNote && (
                <p className="text-xs text-slate-600 mt-0.5 font-medium">{service.feeNote}</p>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-orange-600" />
                अनुमानित समय
              </p>
              <p className="text-lg font-extrabold text-[#0a2240]">
                {service.processingTime || 'उसी दिन'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">सरकारी पोर्टल स्वीकृति अनुसार</p>
            </div>
          </div>

          {hasConditions && service.conditions && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#0a2240]">उपलब्ध विकल्प / दरें</h4>
              <div className="space-y-1.5">
                {service.conditions.map((c, idx) => (
                  <div
                    key={`${c.label}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{c.label}</span>
                    <span className="font-mono font-bold text-[#0a2240] shrink-0">₹{c.fee}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="text-sm font-bold text-[#0a2240] mb-3 flex items-center justify-between gap-2">
              <span>ज़रूरी दस्तावेज़ (आवश्यक सूची)</span>
              {service.allowUpload !== false && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <Upload className="w-3 h-3" />
                  ऑनलाइन अपलोड उपलब्ध
                </span>
              )}
            </h4>
            {docsToShow.length > 0 ? (
              <ul className="space-y-2">
                {docsToShow.map((docItem, idx) => (
                  <li
                    key={`${docItem.name}-${idx}`}
                    className="flex items-start justify-between gap-2.5 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                  >
                    <span className="flex items-start gap-2">
                      <CheckSquare className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span>{docItem.name}</span>
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        docItem.mandatory
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-orange-50 text-orange-700 border border-orange-200'
                      }`}
                    >
                      {docItem.mandatory ? 'अनिवार्य' : 'वैकल्पिक'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : service.isBijliBill ? (
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                10-अंकों का उपभोक्ता खाता संख्या या पुराने बिजली बिल की फोटो + बिल राशि।
              </p>
            ) : (
              <p className="text-sm text-slate-500">
                केंद्र पर आकर या व्हाट्सएप पर दस्तावेज़ों की सूची पूछें।
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              onRequest(service);
              onClose();
            }}
            className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            ऑनलाइन आवेदन करें
          </button>
          <a
            href={waHref}
            target={whatsappNumber ? '_blank' : undefined}
            rel={whatsappNumber ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[#0a2240] bg-white border border-orange-300 rounded-xl hover:bg-orange-50 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 text-emerald-700" />
            व्हाट्सएप पर पूछें
          </a>
        </div>
      </div>
    </div>
  );
}

