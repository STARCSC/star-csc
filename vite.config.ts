import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

// Convert CSS oklch(L C H / A) tokens into sRGB rgb()/rgba() fallbacks so older
// browsers like Windows 7 Chrome 109 / Edge 109 / older Android WebView render
// Tailwind v4 colors properly instead of dropping declarations.
function oklchToRgba(raw: string): string | null {
  const m = raw.match(
    /^oklch\(\s*([0-9.]+%?)\s+([0-9.]+)\s+([0-9.]+)(?:deg)?(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i
  );
  if (!m) return null;
  const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
  const C = parseFloat(m[2]);
  const H = (parseFloat(m[3]) * Math.PI) / 180;
  const A = m[4]
    ? m[4].endsWith('%')
      ? parseFloat(m[4]) / 100
      : parseFloat(m[4])
    : 1;

  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const mm = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const linToSrgb = (c: number) => {
    const clamped = Math.max(0, Math.min(1, c));
    return clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };

  const r = Math.round(linToSrgb(+4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s) * 255);
  const g = Math.round(linToSrgb(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s) * 255);
  const bl = Math.round(linToSrgb(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s) * 255);

  if (A < 1) {
    return `rgba(${r}, ${g}, ${bl}, ${Number(A.toFixed(3))})`;
  }
  return `rgb(${r}, ${g}, ${bl})`;
}

function addOklchFallbacks(css: string): string {
  // Replace oklch(...) directly with exact sRGB rgb()/rgba() so CSS custom properties
  // (--color-slate-100, etc.) work identically on Windows 7 Chrome 109 / Edge 109 /
  // older Android WebViews where Chrome stores any value inside --vars and drops oklch at use time.
  return css.replace(/oklch\([^)]+\)/gi, (tok) => oklchToRgba(tok) ?? tok);
}

interface EstreeNode {
  type?: string;
  start?: number;
  end?: number;
  bigint?: string;
  [key: string]: unknown;
}

// Convert numeric BigInt literals (e.g. 0n, 1000000000n) into BigInt("...") calls
// using Vite/Rollup's built-in AST parser. Vite 8 leaves raw 0n literals in @firebase/firestore,
// which causes a fatal parse-time SyntaxError on Safari < 14, iOS 13, and older Android WebViews.
function replaceBigIntNodes(code: string, ast: EstreeNode): string {
  const replacements: Array<{ start: number; end: number; value: string }> = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) visit(node[i]);
      return;
    }
    const obj = node as EstreeNode;
    if (
      obj.type === 'Literal' &&
      typeof obj.bigint === 'string' &&
      typeof obj.start === 'number' &&
      typeof obj.end === 'number'
    ) {
      replacements.push({ start: obj.start, end: obj.end, value: obj.bigint });
      return;
    }
    for (const key of Object.keys(obj)) {
      if (key === 'loc' || key === 'range' || key === 'start' || key === 'end') continue;
      visit(obj[key]);
    }
  };
  visit(ast);
  if (replacements.length === 0) return code;
  replacements.sort((a, b) => b.start - a.start);
  let out = code;
  for (let i = 0; i < replacements.length; i += 1) {
    const r = replacements[i];
    out = out.slice(0, r.start) + `BigInt("${r.value}")` + out.slice(r.end);
  }
  return out;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'firestore-bigint-literal-compat',
        enforce: 'pre',
        transform(code, id) {
          if (id.includes('@firebase/firestore') && id.endsWith('.js') && /[0-9]n\b/.test(code)) {
            const ast = this.parse(code) as unknown as EstreeNode;
            const next = replaceBigIntNodes(code, ast);
            if (next !== code) {
              return { code: next, map: null };
            }
          }
          return null;
        },
      },
      {
        name: 'legacy-css-oklch-fallback',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const fileName of Object.keys(bundle)) {
            if (fileName.endsWith('.css')) {
              const asset = bundle[fileName];
              if (asset.type === 'asset' && typeof asset.source === 'string') {
                asset.source = addOklchFallbacks(asset.source);
              }
            }
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      target: ['es2019', 'chrome80', 'edge80', 'firefox78', 'safari13'],
      cssTarget: 'chrome80',
    },
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
