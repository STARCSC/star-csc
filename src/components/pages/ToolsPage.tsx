import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  FileArchive,
  FileImage,
  FilePlus2,
  Files,
  Minimize2,
  RefreshCw,
  Scissors,
  Sparkles,
  UserSquare2,
  Wand2,
  Wrench,
} from 'lucide-react';
import { PdfToolId, PdfToolsPanel } from '../tools/PdfToolsPanel';
import { ImageToolId, ImageToolsPanel } from '../tools/ImageToolsPanel';
import { BgRemoverStudio } from '../tools/BgRemoverStudio';

type ToolId = PdfToolId | ImageToolId | 'bg-remover';
type ToolCategory = 'all' | 'pdf' | 'image' | 'photo';

interface ToolMeta {
  id: ToolId;
  category: Exclude<ToolCategory, 'all'>;
  title: string;
  tag: string;
  description: string;
  icon: typeof Files;
}

const TOOLS_LIST: ToolMeta[] = [
  {
    id: 'bg-remover',
    category: 'photo',
    title: 'ऑटो बैकग्राउंड रिमूवर व DSLR स्टूडियो',
    tag: 'ऑटो कट + DSLR',
    description:
      'फोटो अपलोड करते ही बैकग्राउंड अपने-आप हटेगा व DSLR स्टूडियो क्वालिटी लागू होगी। ब्रश एडिट, कोट/शर्ट ओवरले और नया बैकग्राउंड लगाएं।',
    icon: Wand2,
  },
  {
    id: 'pdf-compress',
    category: 'pdf',
    title: 'PDF कंप्रेस (KB सेट करें)',
    tag: 'Exact KB',
    description:
      'कंप्रेस करने से पहले अपना मनचाहा साइज़ (KB) चुनें—टेक्स्ट व फोटो एकदम साफ़ और शार्प डाउनलोड होंगे।',
    icon: FileArchive,
  },
  {
    id: 'img-compress',
    category: 'image',
    title: 'JPG / इमेज कंप्रेस (KB सेट करें)',
    tag: 'Exact KB',
    description:
      '20 KB, 50 KB, 100 KB या कोई भी सटीक साइज़ सेट करें—फोटो धुंधली नहीं होगी, ओरिजिनल जैसा रिज़ल्ट।',
    icon: Minimize2,
  },
  {
    id: 'pdf-merge',
    category: 'pdf',
    title: 'PDF मर्जर (PDF जोड़ें)',
    tag: 'Lossless',
    description: 'कई PDF फाइलों को अपने पसंद के क्रम में बिना क्वालिटी घटाए एक PDF में जोड़ें।',
    icon: Files,
  },
  {
    id: 'jpg-to-pdf',
    category: 'pdf',
    title: 'JPG / PNG से PDF बनाएं',
    tag: 'KB कंट्रोल',
    description: 'एक या अधिक फोटो से A4 या ओरिजिनल साइज़ PDF बनाएं और पहले ही KB साइज़ एडजस्ट करें।',
    icon: FilePlus2,
  },
  {
    id: 'pdf-to-jpg',
    category: 'pdf',
    title: 'PDF से JPG / PNG निकालें',
    tag: 'HD + ZIP',
    description: 'PDF के हर पेज को 150–300 DPI HD इमेज में बदलें (KB कंट्रोल + ZIP डाउनलोड)।',
    icon: FileImage,
  },
  {
    id: 'pdf-split',
    category: 'pdf',
    title: 'PDF स्प्लिट / पेज निकालें',
    tag: 'पेज रेंज',
    description: 'PDF से चुने हुए पेज निकालें (जैसे 1-3, 5) या सभी पेज अलग-अलग ZIP में डाउनलोड करें।',
    icon: Scissors,
  },
  {
    id: 'img-convert',
    category: 'image',
    title: 'इमेज फॉर्मेट कन्वर्टर',
    tag: 'JPG / PNG / WebP',
    description: 'JPG, PNG और WebP के बीच बदलें और डाउनलोड से पहले KB साइज़ एडजस्ट करें।',
    icon: RefreshCw,
  },
  {
    id: 'img-resize',
    category: 'image',
    title: 'फोटो रिसाइज़, रोटेट व पैन साइन',
    tag: 'CSC प्रीसेट',
    description: 'पासपोर्ट, पैन फोटो (213×213), पैन साइन (400×200) व सटीक पिक्सेल/KB में तैयार करें।',
    icon: Crop,
  },
  {
    id: 'passport-sheet',
    category: 'photo',
    title: 'पासपोर्ट फोटो शीट (210×297mm)',
    tag: '6/लाइन • 2.6×3.4cm',
    description:
      'सटीक A4 पेज (210×297 mm) पर हर लाइन में 6 फोटो (2.6×3.4 cm)। 1 लाइन (+6 फोटो) जोड़ें/हटाएं और प्रिंट A4 PDF डाउनलोड करें।',
    icon: UserSquare2,
  },
  {
    id: 'doc-enhance',
    category: 'image',
    title: 'डॉक्यूमेंट क्लीनर / स्कैनर',
    tag: 'व्हाइटनर + शार्प',
    description: 'मोबाइल से खींची गई अंधेरी/परछाई वाली डॉक्यूमेंट फोटो को साफ़, सफ़ेद व प्रिंट-रेडी बनाएं।',
    icon: Sparkles,
  },
];

const CATEGORY_TABS: { id: ToolCategory; label: string }[] = [
  { id: 'all', label: 'सभी टूल्स' },
  { id: 'pdf', label: 'PDF टूल्स' },
  { id: 'image', label: 'इमेज एवं KB टूल्स' },
  { id: 'photo', label: 'बैकग्राउंड व पासपोर्ट' },
];

interface ToolsPageProps {
  onBackHome: () => void;
}

export function ToolsPage({ onBackHome }: ToolsPageProps) {
  const [category, setCategory] = useState<ToolCategory>('all');
  const [activeToolId, setActiveToolId] = useState<ToolId | null>(null);
  const [passportHandoffFile, setPassportHandoffFile] = useState<File | null>(null);

  const activeTool = TOOLS_LIST.find((t) => t.id === activeToolId) || null;
  const visibleTools =
    category === 'all' ? TOOLS_LIST : TOOLS_LIST.filter((t) => t.category === category);

  const isPdfTool = (id: ToolId): id is PdfToolId =>
    id === 'pdf-merge' ||
    id === 'pdf-split' ||
    id === 'jpg-to-pdf' ||
    id === 'pdf-to-jpg' ||
    id === 'pdf-compress';

  return (
    <div>
      {/* Page Banner */}
      <section className="relative bg-gradient-to-br from-[#06182e] via-[#0a2240] to-[#10325b] text-white py-10 sm:py-12 px-4 sm:px-6 border-b-4 border-b-orange-500 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl"
        />
        <div className="relative max-w-7xl mx-auto">
          <button
            type="button"
            onClick={activeTool ? () => setActiveToolId(null) : onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-300 hover:text-orange-200 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {activeTool ? 'सभी टूल्स पर वापस जाएं' : 'होम पेज पर वापस जाएं'}
          </button>

          <div className="flex items-center gap-3 mb-2">
            <div className="h-0.5 w-10 bg-orange-500" />
            <span className="text-xs font-bold text-orange-400 tracking-wider">
              फ्री ऑनलाइन PDF व फोटो टूल्स
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-wide text-white flex items-center gap-3">
            <Wrench className="w-7 h-7 sm:w-8 sm:h-8 text-orange-400 shrink-0" />
            {activeTool ? activeTool.title : 'डिजिटल टूल्स (Tools)'}
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl">
            {activeTool
              ? activeTool.description
              : 'PDF मर्ज/कंप्रेस, JPG ↔ PDF, इमेज रिसाइज़ (सटीक KB कंट्रोल और हाई क्वालिटी लॉक के साथ) और AI बैकग्राउंड रिमूवर व फोटो एडिटर। आपकी फाइल पूरी तरह आपके ब्राउज़र में सुरक्षित प्रोसेस होती है।'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        {!activeTool ? (
          <div className="space-y-6">
            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0a2240] text-white shadow-sm'
                        : 'bg-white text-[#0a2240] border border-slate-200 hover:bg-orange-50 hover:border-orange-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tools Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleTools.map((tool) => {
                const Icon = tool.icon;
                const isFeatured = tool.id === 'bg-remover' || tool.id === 'pdf-compress' || tool.id === 'img-compress';
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveToolId(tool.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`group text-left bg-white border border-slate-200 border-t-4 ${
                      isFeatured ? 'border-t-orange-500' : 'border-t-[#0a2240] hover:border-t-orange-500'
                    } rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between cursor-pointer`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-4">
                        <div className="w-11 h-11 rounded-xl bg-[#0a2240] text-orange-400 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200">
                          {tool.tag}
                        </span>
                      </div>
                      <h2 className="text-lg font-serif font-bold text-[#0a2240] group-hover:text-orange-600 transition-colors">
                        {tool.title}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600">
                      टूल खोलें
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Quick Tool Switcher Strip */}
            <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setActiveToolId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 text-[#0a2240] hover:bg-slate-50 rounded-xl cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                सभी टूल्स
              </button>
              {TOOLS_LIST.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveToolId(t.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                    t.id === activeTool.id
                      ? 'bg-[#0a2240] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-orange-300 hover:text-[#0a2240]'
                  }`}
                >
                  {t.title.split(' (')[0]}
                </button>
              ))}
            </div>

            {/* Active Tool Workspace */}
            <div className="bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl p-5 sm:p-7 shadow-sm">
              {activeTool.id === 'bg-remover' ? (
                <BgRemoverStudio
                  onSendToPassportSheet={(photoFile) => {
                    setPassportHandoffFile(photoFile);
                    setActiveToolId('passport-sheet');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              ) : isPdfTool(activeTool.id) ? (
                <PdfToolsPanel toolId={activeTool.id} />
              ) : (
                <ImageToolsPanel
                  toolId={activeTool.id}
                  initialPassportFile={passportHandoffFile}
                />
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
