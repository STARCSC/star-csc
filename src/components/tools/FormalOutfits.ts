export interface FormalOutfitPreset {
  id: string;
  label: string;
  category: string;
  svg: string;
}

function makeSuitSvg(jacket: string, lapel: string, shirt: string, tie: string | null, tieAccent?: string): string {
  const tieSvg = tie
    ? `<polygon points="184,122 216,122 211,148 189,148" fill="${tie}"/>
       <polygon points="189,148 211,148 220,256 200,282 180,256" fill="${tie}"/>
       ${tieAccent ? `<polygon points="191,175 213,164 215,174 189,186" fill="${tieAccent}" opacity="0.55"/>
       <polygon points="188,205 216,192 218,202 186,216" fill="${tieAccent}" opacity="0.55"/>` : ''}`
    : `<circle cx="200" cy="158" r="3.5" fill="#94a3b8"/>
       <circle cx="200" cy="196" r="3.5" fill="#94a3b8"/>
       <circle cx="200" cy="234" r="3.5" fill="#94a3b8"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" width="800" height="560">
    <!-- Outer shoulders & jacket body -->
    <path d="M18,280 L28,158 C34,114 68,88 128,72 L152,64 L200,210 L248,64 L272,72 C332,88 366,114 372,158 L382,280 Z" fill="${jacket}"/>
    <!-- Subtle shoulder lighting -->
    <path d="M28,158 C34,114 68,88 128,72 L145,108 L68,162 Z" fill="#ffffff" opacity="0.06"/>
    <path d="M372,158 C366,114 332,88 272,72 L255,108 L332,162 Z" fill="#000000" opacity="0.14"/>
    <!-- Inner shirt V -->
    <polygon points="148,60 252,60 200,272" fill="${shirt}"/>
    <!-- Neck shadow -->
    <ellipse cx="200" cy="70" rx="48" ry="18" fill="#000000" opacity="0.12"/>
    <!-- Shirt collars -->
    <polygon points="144,58 176,46 200,122 158,128" fill="${shirt}" stroke="#cbd5e1" stroke-width="2"/>
    <polygon points="256,58 224,46 200,122 242,128" fill="${shirt}" stroke="#cbd5e1" stroke-width="2"/>
    ${tieSvg}
    <!-- Left Lapel -->
    <polygon points="150,62 126,118 148,136 132,150 200,276 200,248" fill="${lapel}"/>
    <!-- Right Lapel -->
    <polygon points="250,62 274,118 252,136 268,150 200,276 200,248" fill="${lapel}"/>
    <!-- Lapel edge highlights -->
    <polyline points="150,62 126,118 148,136 132,150 200,276" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2"/>
    <polyline points="250,62 274,118 252,136 268,150 200,276" fill="none" stroke="#000000" stroke-opacity="0.22" stroke-width="2"/>
    <!-- Pocket square hint -->
    <polygon points="264,198 318,198 318,208 264,208" fill="#000000" opacity="0.25"/>
    <polygon points="274,198 290,184 304,198" fill="#f8fafc" opacity="0.9"/>
  </svg>`;
}

function makeShirtSvg(shirt: string, shade: string, collarStroke: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" width="800" height="560">
    <path d="M18,280 L30,152 C38,108 72,84 134,68 L154,58 L200,118 L246,58 L266,68 C328,84 362,108 370,152 L382,280 Z" fill="${shirt}"/>
    <!-- Placket -->
    <rect x="190" y="110" width="20" height="170" fill="${shade}" opacity="0.35"/>
    <!-- Buttons -->
    <circle cx="200" cy="140" r="4" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
    <circle cx="200" cy="178" r="4" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
    <circle cx="200" cy="216" r="4" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
    <circle cx="200" cy="254" r="4" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
    <!-- Collar -->
    <polygon points="146,56 172,44 200,116 154,126" fill="${shirt}" stroke="${collarStroke}" stroke-width="2.5"/>
    <polygon points="254,56 228,44 200,116 246,126" fill="${shirt}" stroke="${collarStroke}" stroke-width="2.5"/>
    <!-- Pocket -->
    <path d="M254,178 L314,178 L314,226 C314,234 254,234 254,226 Z" fill="${shade}" opacity="0.22" stroke="${collarStroke}" stroke-width="1.5"/>
  </svg>`;
}

function makeNehruJacketSvg(jacket: string, collar: string, kurta: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" width="800" height="560">
    <path d="M20,280 L30,154 C38,110 74,84 134,68 L156,56 C172,82 228,82 244,56 L266,68 C326,84 362,110 370,154 L380,280 Z" fill="${jacket}"/>
    <!-- Bandhgala collar -->
    <path d="M148,58 C166,86 234,86 252,58 L252,82 C230,110 170,110 148,82 Z" fill="${collar}"/>
    <path d="M160,64 C178,86 222,86 240,64 L240,74 C222,94 178,94 160,74 Z" fill="${kurta}"/>
    <!-- Center button seam -->
    <line x1="200" y1="100" x2="200" y2="280" stroke="#000000" stroke-opacity="0.25" stroke-width="3"/>
    <circle cx="200" cy="126" r="5" fill="#d4af37"/>
    <circle cx="200" cy="164" r="5" fill="#d4af37"/>
    <circle cx="200" cy="202" r="5" fill="#d4af37"/>
    <circle cx="200" cy="240" r="5" fill="#d4af37"/>
    <!-- Pocket square -->
    <rect x="262" y="182" width="52" height="9" rx="2" fill="#000000" opacity="0.25"/>
    <polygon points="274,182 288,166 302,182" fill="#f8fafc"/>
  </svg>`;
}

export const FORMAL_OUTFITS: FormalOutfitPreset[] = [
  {
    id: 'black-suit-red-tie',
    label: 'काला कोट + लाल टाई',
    category: 'कोट-पैंट',
    svg: makeSuitSvg('#111827', '#1f2937', '#ffffff', '#b91c1c', '#fca5a5'),
  },
  {
    id: 'navy-suit-blue-tie',
    label: 'नेवी ब्लेज़र + नीली टाई',
    category: 'कोट-पैंट',
    svg: makeSuitSvg('#0f2547', '#173866', '#ffffff', '#1d4ed8', '#93c5fd'),
  },
  {
    id: 'grey-suit-dark-tie',
    label: 'ग्रे सूट + डार्क टाई',
    category: 'कोट-पैंट',
    svg: makeSuitSvg('#334155', '#475569', '#f8fafc', '#0f172a', '#64748b'),
  },
  {
    id: 'black-blazer-open',
    label: 'काला कोट (बिना टाई)',
    category: 'ब्लेज़र',
    svg: makeSuitSvg('#18181b', '#27272a', '#ffffff', null),
  },
  {
    id: 'white-shirt',
    label: 'सफ़ेद फॉर्मल शर्ट',
    category: 'शर्ट',
    svg: makeShirtSvg('#f8fafc', '#e2e8f0', '#cbd5e1'),
  },
  {
    id: 'sky-blue-shirt',
    label: 'आसमानी फॉर्मल शर्ट',
    category: 'शर्ट',
    svg: makeShirtSvg('#bae6fd', '#7dd3fc', '#38bdf8'),
  },
  {
    id: 'nehru-navy',
    label: 'नेवी मोदी जैकेट / बंदगला',
    category: 'जैकेट',
    svg: makeNehruJacketSvg('#0f294a', '#163864', '#f8fafc'),
  },
  {
    id: 'nehru-maroon',
    label: 'मैरून जैकेट / बंदगला',
    category: 'जैकेट',
    svg: makeNehruJacketSvg('#6b1d2e', '#7f2438', '#fef3c7'),
  },
];

export function outfitSvgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
