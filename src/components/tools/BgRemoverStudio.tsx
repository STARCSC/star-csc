import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  Eye,
  ImagePlus,
  Layers,
  Paintbrush,
  Redo2,
  RotateCcw,
  Shirt,
  Sparkles,
  Undo2,
  Upload,
  UserSquare2,
  Wand2,
} from 'lucide-react';
import {
  applyMagicWandToMask,
  computeAutoPortraitMask,
  computeBorderBgMask,
  DEFAULT_ENHANCE,
  defringeCutoutEdges,
  DSLR_STUDIO_ENHANCE,
  encodeCanvasSmart,
  featherAlphaMask,
  formatFileBytes,
  ImageOutputMime,
  loadImageElement,
  PhotoEnhanceOptions,
  renderEnhancedCanvas,
  triggerBlobDownload,
} from '../../lib/toolsEngine';
import { KbAdjusterPanel } from './KbAdjusterPanel';
import { FORMAL_OUTFITS, outfitSvgToDataUrl } from './FormalOutfits';

type EditMode = 'none' | 'erase' | 'restore' | 'wand';
type BgType = 'transparent' | 'solid' | 'gradient' | 'blur' | 'image';
type SidebarTab = 'bg' | 'outfit' | 'enhance' | 'export';

const SOLID_COLORS = [
  { label: 'सफ़ेद (पासपोर्ट)', value: '#ffffff' },
  { label: 'नीला (पासपोर्ट)', value: '#1d4ed8' },
  { label: 'आसमानी नीला', value: '#bae6fd' },
  { label: 'हल्का ग्रे', value: '#e2e8f0' },
  { label: 'क्रीम', value: '#fef3c7' },
  { label: 'लाल', value: '#dc2626' },
  { label: 'हरा', value: '#15803d' },
  { label: 'गहरा नेवी', value: '#0a2240' },
];

const GRADIENTS = [
  { label: 'स्काई स्टूडियो', c1: '#e0f2fe', c2: '#0284c7' },
  { label: 'रॉयल ब्लू', c1: '#1e3a8a', c2: '#3b82f6' },
  { label: 'सॉफ्ट सिल्वर', c1: '#f8fafc', c2: '#cbd5e1' },
  { label: 'वॉर्म सनसेट', c1: '#ffedd5', c2: '#f97316' },
  { label: 'एमराल्ड', c1: '#d1fae5', c2: '#059669' },
  { label: 'पर्पल ग्लो', c1: '#ede9fe', c2: '#7c3aed' },
];

const CHECKER_STYLE: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  backgroundImage:
    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
};

interface BgRemoverStudioProps {
  onSendToPassportSheet?: (photoFile: File) => void;
}

export function BgRemoverStudio({ onSendToPassportSheet }: BgRemoverStudioProps) {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [hasRemovedOnce, setHasRemovedOnce] = useState(false);

  // Offscreen buffers
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImgDataRef = useRef<ImageData | null>(null);
  const maskRef = useRef<Uint8ClampedArray | null>(null);
  const undoStackRef = useRef<Uint8ClampedArray[]>([]);
  const redoStackRef = useRef<Uint8ClampedArray[]>([]);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const customBgImgRef = useRef<HTMLImageElement | null>(null);
  const outfitImgRef = useRef<HTMLImageElement | null>(null);

  const [maskVersion, setMaskVersion] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  // Processing state
  const [busyMsg, setBusyMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Auto options ON by default (remove.bg + DSLR Studio feel right after upload)
  const [autoDslrEnhance, setAutoDslrEnhance] = useState(true);

  // Tool mode & settings
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('bg');
  const [editMode, setEditMode] = useState<EditMode>('none');
  const [brushSize, setBrushSize] = useState(34);
  const [borderTolerance, setBorderTolerance] = useState(34);
  const [wandTolerance, setWandTolerance] = useState(32);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [edgeFeather, setEdgeFeather] = useState(1);

  // Background control
  const [bgType, setBgType] = useState<BgType>('transparent');
  const [bgColor, setBgColor] = useState('#1d4ed8');
  const [bgGradIdx, setBgGradIdx] = useState(0);
  const [bgBlurPx, setBgBlurPx] = useState(12);
  const [bgCustomName, setBgCustomName] = useState('');
  const [subjectScale, setSubjectScale] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [dropShadow, setDropShadow] = useState(false);

  // Formal outfit overlay (free client-side)
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [outfitScale, setOutfitScale] = useState(1.0);
  const [outfitOffsetX, setOutfitOffsetX] = useState(0);
  const [outfitOffsetY, setOutfitOffsetY] = useState(26);

  // Photo enhance control
  const [enhance, setEnhance] = useState<PhotoEnhanceOptions>(DSLR_STUDIO_ENHANCE);

  // Export settings
  const [exportFormat, setExportFormat] = useState<ImageOutputMime>('image/png');
  const [exportSizePreset, setExportSizePreset] = useState<'original' | 'passport' | 'square' | 'pan'>('original');
  const [enforceTargetKb, setEnforceTargetKb] = useState(false);
  const [targetKb, setTargetKb] = useState(100);
  const [highClarityLock, setHighClarityLock] = useState(true);
  const [lastDownloadInfo, setLastDownloadInfo] = useState('');

  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const syncHistoryFlags = () => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  };

  const pushUndo = (prevMask: Uint8ClampedArray) => {
    undoStackRef.current.push(new Uint8ClampedArray(prevMask));
    if (undoStackRef.current.length > 15) undoStackRef.current.shift();
    redoStackRef.current = [];
    syncHistoryFlags();
  };

  const composeToCanvas = useCallback(
    (targetCanvas: HTMLCanvasElement, forExport = false, exportW?: number, exportH?: number, forceWhiteIfTransparent = false) => {
      const srcCanvas = sourceCanvasRef.current;
      const rawMask = maskRef.current;
      if (!srcCanvas || !rawMask) return;

      const outW = exportW ?? srcCanvas.width;
      const outH = exportH ?? srcCanvas.height;
      if (targetCanvas.width !== outW) targetCanvas.width = outW;
      if (targetCanvas.height !== outH) targetCanvas.height = outH;

      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, outW, outH);

      if (showOriginal && !forExport) {
        ctx.drawImage(srcCanvas, 0, 0, outW, outH);
        return;
      }

      // 1. Draw Background Layer
      const effectiveBg: BgType =
        forExport && (exportFormat === 'image/jpeg' || forceWhiteIfTransparent) && bgType === 'transparent'
          ? 'solid'
          : bgType;

      if (effectiveBg === 'solid') {
        ctx.fillStyle = bgType === 'transparent' ? '#ffffff' : bgColor;
        ctx.fillRect(0, 0, outW, outH);
      } else if (effectiveBg === 'gradient') {
        const g = GRADIENTS[bgGradIdx] ?? GRADIENTS[0];
        const grad = ctx.createLinearGradient(0, 0, 0, outH);
        grad.addColorStop(0, g.c1);
        grad.addColorStop(1, g.c2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, outW, outH);
      } else if (effectiveBg === 'blur') {
        ctx.save();
        ctx.filter = `blur(${Math.max(1, Math.round(bgBlurPx * (outW / srcCanvas.width)))}px)`;
        const pad = 1.08;
        ctx.drawImage(
          srcCanvas,
          (outW - outW * pad) / 2,
          (outH - outH * pad) / 2,
          outW * pad,
          outH * pad
        );
        ctx.restore();
      } else if (effectiveBg === 'image' && customBgImgRef.current) {
        const bgImg = customBgImgRef.current;
        const ratio = Math.max(outW / bgImg.naturalWidth, outH / bgImg.naturalHeight);
        const sw = outW / ratio;
        const sh = outH / ratio;
        ctx.drawImage(
          bgImg,
          (bgImg.naturalWidth - sw) / 2,
          (bgImg.naturalHeight - sh) / 2,
          sw,
          sh,
          0,
          0,
          outW,
          outH
        );
      }

      // 2. Apply DSLR Studio Photo Enhance on Subject Layer
      const enhancedSrc = renderEnhancedCanvas(srcCanvas, enhance);
      const eCtx = enhancedSrc.getContext('2d');
      if (!eCtx) return;

      const finalMask =
        edgeFeather > 0 ? featherAlphaMask(rawMask, srcCanvas.width, srcCanvas.height, edgeFeather) : rawMask;

      const subData = eCtx.getImageData(0, 0, enhancedSrc.width, enhancedSrc.height);
      // Remove color halo along semi-transparent hair/shoulder edges (remove.bg-style clean edge)
      if (hasRemovedOnce) {
        defringeCutoutEdges(subData, finalMask);
      }
      const sd = subData.data;
      for (let i = 0; i < finalMask.length; i++) {
        sd[i * 4 + 3] = finalMask[i];
      }
      eCtx.putImageData(subData, 0, 0);

      // 3. Draw Cutout Subject with Scale, Offset & Optional Studio Shadow
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (dropShadow && effectiveBg !== 'transparent') {
        ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
        ctx.shadowBlur = Math.max(12, Math.round(outW * 0.03));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(outH * 0.015);
      }

      const fitRatio = Math.min(outW / enhancedSrc.width, outH / enhancedSrc.height);
      const drawW = enhancedSrc.width * fitRatio * subjectScale;
      const drawH = enhancedSrc.height * fitRatio * subjectScale;
      const drawX = (outW - drawW) / 2 + (offsetX / 100) * outW;
      const drawY = (outH - drawH) / 2 + (offsetY / 100) * outH;
      ctx.drawImage(enhancedSrc, drawX, drawY, drawW, drawH);
      ctx.restore();

      // 4. Optional Formal Outfit Overlay (coat/blazer/shirt/jacket)
      if (outfitId && outfitImgRef.current) {
        const oImg = outfitImgRef.current;
        const oDrawW = outW * outfitScale;
        const oDrawH = oDrawW * (oImg.naturalHeight / Math.max(1, oImg.naturalWidth));
        const ox = (outW - oDrawW) / 2 + (outfitOffsetX / 100) * outW;
        const oy = outH - oDrawH + (outfitOffsetY / 100) * outH;
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(oImg, ox, oy, oDrawW, oDrawH);
        ctx.restore();
      }
    },
    [
      bgBlurPx,
      bgColor,
      bgGradIdx,
      bgType,
      dropShadow,
      edgeFeather,
      enhance,
      exportFormat,
      hasRemovedOnce,
      offsetX,
      offsetY,
      outfitId,
      outfitOffsetX,
      outfitOffsetY,
      outfitScale,
      showOriginal,
      subjectScale,
    ]
  );

  // Load SVG outfit image when selection changes
  useEffect(() => {
    if (!outfitId) {
      outfitImgRef.current = null;
      setMaskVersion((v) => v + 1);
      return;
    }
    const preset = FORMAL_OUTFITS.find((o) => o.id === outfitId);
    if (!preset) return;
    let cancelled = false;
    void loadImageElement(outfitSvgToDataUrl(preset.svg)).then((img) => {
      if (cancelled) return;
      outfitImgRef.current = img;
      setMaskVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [outfitId]);

  // Repaint live display canvas whenever state changes
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas || !sourceCanvasRef.current || !maskRef.current) return;
    composeToCanvas(canvas, false);
  }, [composeToCanvas, maskVersion, imgSize]);

  const runAutomaticRemoval = async (canvas: HTMLCanvasElement, imgData: ImageData) => {
    setErrorMsg('');
    setBusyMsg('बैकग्राउंड ऑटोमैटिक हटाया जा रहा है और DSLR स्टूडियो क्वालिटी दी जा रही है...');
    try {
      const nextMask = await computeAutoPortraitMask(canvas);
      maskRef.current = nextMask;
      setHasRemovedOnce(true);
      setEdgeFeather(1);
      if (autoDslrEnhance) {
        setEnhance(DSLR_STUDIO_ENHANCE);
      }
      setMaskVersion((v) => v + 1);
      setStatusMsg('बैकग्राउंड अपने-आप हट गया और DSLR स्टूडियो क्वालिटी लागू हो गई! आप नीचे से रंग, कपड़े/कोट या ब्रश से एडिट कर सकते हैं।');
    } catch {
      // Fallback seamlessly to smart border color auto-cut so upload always produces an immediate cutout
      try {
        maskRef.current = computeBorderBgMask(imgData, borderTolerance);
        setHasRemovedOnce(true);
        setEdgeFeather(1);
        if (autoDslrEnhance) {
          setEnhance(DSLR_STUDIO_ENHANCE);
        }
        setMaskVersion((v) => v + 1);
        setStatusMsg('स्मार्ट बॉर्डर ऑटो-कट लागू हो गया और DSLR क्वालिटी बढ़ गई। जरूरत हो तो ब्रश या मैजिक वांड से फिनिश करें।');
      } catch {
        setErrorMsg('ऑटो बैकग्राउंड रिमूवल में समस्या आई। कृपया ब्रश या मैजिक वांड उपयोग करें।');
      }
    } finally {
      setBusyMsg('');
    }
  };

  const loadSourcePhoto = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');
    setLastDownloadInfo('');
    try {
      const img = await loadImageElement(file);
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(64, Math.round(img.naturalWidth * scale));
      const h = Math.max(64, Math.round(img.naturalHeight * scale));

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);

      const data = ctx.getImageData(0, 0, w, h);
      sourceCanvasRef.current = off;
      sourceImgDataRef.current = data;

      const initialMask = new Uint8ClampedArray(w * h);
      initialMask.fill(255);
      maskRef.current = initialMask;
      undoStackRef.current = [];
      redoStackRef.current = [];
      syncHistoryFlags();

      setSourceFile(file);
      setImgSize({ w, h });
      setHasRemovedOnce(false);
      setShowOriginal(false);
      setEditMode('none');
      setEnhance(autoDslrEnhance ? DSLR_STUDIO_ENHANCE : DEFAULT_ENHANCE);
      setSubjectScale(1);
      setOffsetX(0);
      setOffsetY(0);
      setOutfitId(null);
      setMaskVersion((v) => v + 1);

      // Immediately remove background automatically (remove.bg-style!)
      await runAutomaticRemoval(off, data);
    } catch {
      setErrorMsg('यह फोटो लोड नहीं हो सकी। कृपया सही JPG/PNG/WebP फोटो चुनें।');
    }
  };

  const handleManualAiRemove = async () => {
    if (!sourceCanvasRef.current || !sourceImgDataRef.current || !maskRef.current) return;
    pushUndo(maskRef.current);
    await runAutomaticRemoval(sourceCanvasRef.current, sourceImgDataRef.current);
  };

  const handleBorderAutoCut = () => {
    if (!sourceImgDataRef.current || !maskRef.current) return;
    setErrorMsg('');
    pushUndo(maskRef.current);
    maskRef.current = computeBorderBgMask(sourceImgDataRef.current, borderTolerance);
    setHasRemovedOnce(true);
    setMaskVersion((v) => v + 1);
    setStatusMsg('किनारों का बैकग्राउंड हटा दिया गया। जरूरत हो तो टॉलरेंस बदलें या ब्रश से फिनिश करें।');
  };

  const handleDslrAutoEnhance = () => {
    setEnhance(DSLR_STUDIO_ENHANCE);
    setStatusMsg('DSLR स्टूडियो क्वालिटी लागू हो गई (साफ़ लाइट, कॉन्ट्रास्ट, स्किन टोन और शार्पनेस)।');
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0 || !maskRef.current) return;
    redoStackRef.current.push(new Uint8ClampedArray(maskRef.current));
    maskRef.current = undoStackRef.current.pop()!;
    syncHistoryFlags();
    setMaskVersion((v) => v + 1);
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0 || !maskRef.current) return;
    undoStackRef.current.push(new Uint8ClampedArray(maskRef.current));
    maskRef.current = redoStackRef.current.pop()!;
    syncHistoryFlags();
    setMaskVersion((v) => v + 1);
  };

  const handleResetMask = () => {
    if (!maskRef.current || !sourceCanvasRef.current) return;
    pushUndo(maskRef.current);
    const full = new Uint8ClampedArray(sourceCanvasRef.current.width * sourceCanvasRef.current.height);
    full.fill(255);
    maskRef.current = full;
    setHasRemovedOnce(false);
    setMaskVersion((v) => v + 1);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const paintBrushDot = (cx: number, cy: number, value: 0 | 255) => {
    const mask = maskRef.current;
    const src = sourceCanvasRef.current;
    if (!mask || !src) return;
    const w = src.width;
    const h = src.height;
    const r = Math.max(4, Math.round(brushSize * (w / 600)));
    const rSq = r * r;
    const minX = Math.max(0, Math.floor(cx - r));
    const maxX = Math.min(w - 1, Math.ceil(cx + r));
    const minY = Math.max(0, Math.floor(cy - r));
    const maxY = Math.min(h - 1, Math.ceil(cy + r));

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const row = y * w;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dSq = dx * dx + dy * dy;
        if (dSq <= rSq) {
          const dist = Math.sqrt(dSq) / r;
          const strength = dist < 0.65 ? 1 : (1 - dist) / 0.35;
          const idx = row + x;
          const nextVal = mask[idx] + (value - mask[idx]) * strength;
          mask[idx] = nextVal < 0 ? 0 : nextVal > 255 ? 255 : Math.round(nextVal);
        }
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editMode === 'none' || !maskRef.current || !sourceImgDataRef.current) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;

    if (editMode === 'wand') {
      pushUndo(maskRef.current);
      maskRef.current = applyMagicWandToMask(
        sourceImgDataRef.current,
        maskRef.current,
        pt.x,
        pt.y,
        wandTolerance,
        wandContiguous
      );
      setHasRemovedOnce(true);
      setMaskVersion((v) => v + 1);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo(maskRef.current);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    paintBrushDot(pt.x, pt.y, editMode === 'erase' ? 0 : 255);
    setMaskVersion((v) => v + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || (editMode !== 'erase' && editMode !== 'restore')) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const prev = lastPointRef.current || pt;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    const steps = Math.max(1, Math.ceil(dist / 6));
    const val: 0 | 255 = editMode === 'erase' ? 0 : 255;
    for (let s = 1; s <= steps; s++) {
      const ix = prev.x + ((pt.x - prev.x) * s) / steps;
      const iy = prev.y + ((pt.y - prev.y) * s) / steps;
      paintBrushDot(ix, iy, val);
    }
    lastPointRef.current = pt;
    if (displayCanvasRef.current) {
      composeToCanvas(displayCanvasRef.current, false);
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleCustomBgUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const img = await loadImageElement(file);
      customBgImgRef.current = img;
      setBgCustomName(file.name);
      setBgType('image');
      setMaskVersion((v) => v + 1);
    } catch {
      setErrorMsg('कस्टम बैकग्राउंड फोटो लोड नहीं हो सकी।');
    }
  };

  const handleDownload = async () => {
    if (!sourceCanvasRef.current || !maskRef.current) return;
    setBusyMsg('DSLR HD फोटो तैयार हो रही है...');
    try {
      const src = sourceCanvasRef.current;
      let outW = src.width;
      let outH = src.height;
      if (exportSizePreset === 'passport') {
        outW = 413;
        outH = 531;
      } else if (exportSizePreset === 'square') {
        outW = 1000;
        outH = 1000;
      } else if (exportSizePreset === 'pan') {
        outW = 213;
        outH = 213;
      }

      const outCanvas = document.createElement('canvas');
      composeToCanvas(outCanvas, true, outW, outH);

      const enc = await encodeCanvasSmart(outCanvas, exportFormat, {
        enforceTargetKb: exportFormat !== 'image/png' && enforceTargetKb,
        targetKb,
        highClarityLock,
      });

      const ext = exportFormat === 'image/png' ? 'png' : exportFormat === 'image/webp' ? 'webp' : 'jpg';
      const baseName = sourceFile?.name.replace(/\.[^.]+$/, '') || 'Photo';
      const filename = `${baseName}_studio.${ext}`;
      triggerBlobDownload(enc.blob, filename);
      setLastDownloadInfo(
        `डाउनलोड हो गया: ${filename} (${formatFileBytes(enc.blob.size)} • ${enc.width}×${enc.height}px)`
      );
    } finally {
      setBusyMsg('');
    }
  };

  const handleSendToPassport = async () => {
    if (!onSendToPassportSheet || !sourceCanvasRef.current || !maskRef.current) return;
    setBusyMsg('फोटो को पासपोर्ट शीट (210×297 mm) में भेजा जा रहा है...');
    try {
      const outCanvas = document.createElement('canvas');
      // High-res passport portrait ready for crisp 300 DPI A4 sheet
      composeToCanvas(outCanvas, true, 614, 804, true);
      const blob = await new Promise<Blob>((resolve) =>
        outCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.96)
      );
      const pFile = new File([blob], `${sourceFile?.name.replace(/\.[^.]+$/, '') || 'Passport'}_Ready.jpg`, {
        type: 'image/jpeg',
      });
      onSendToPassportSheet(pFile);
    } finally {
      setBusyMsg('');
    }
  };

  if (!sourceFile) {
    return (
      <div className="space-y-5">
        <label className="block border-2 border-dashed border-orange-300 hover:border-orange-500 bg-orange-50/40 hover:bg-orange-50 rounded-2xl p-10 sm:p-14 text-center cursor-pointer transition-colors">
          <div className="w-16 h-16 rounded-2xl bg-[#0a2240] text-orange-400 flex items-center justify-center mx-auto mb-4 shadow-md">
            <Wand2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg sm:text-xl font-serif font-bold text-[#0a2240]">
            फोटो अपलोड करें — बैकग्राउंड अपने-आप हट जाएगा!
          </h3>
          <p className="text-sm text-slate-600 mt-2 max-w-xl mx-auto">
            फोटो चुनते ही <strong>remove.bg जैसा ऑटोमैटिक कटआउट</strong> और <strong>DSLR स्टूडियो क्वालिटी</strong> लागू हो जाएगी। उसके बाद ब्रश से एडिट, कोट/शर्ट/ब्लेज़र बदलना, नया बैकग्राउंड लगाना या सीधे 210×297mm पासपोर्ट शीट में भेजना—सब कुछ एक जगह।
          </p>
          <span className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0a2240] text-white text-sm font-bold shadow-sm">
            <Upload className="w-4 h-4" />
            फोटो चुनें (ऑटो रिमूव + DSLR एन्हांस)
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void loadSourcePhoto(e.target.files?.[0] || null)}
          />
        </label>

        <div className="flex justify-center">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0a2240] bg-white border border-slate-200 px-4 py-2 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={autoDslrEnhance}
              onChange={(e) => setAutoDslrEnhance(e.target.checked)}
              className="w-4 h-4 accent-orange-600"
            />
            अपलोड करते ही ऑटो DSLR स्टूडियो क्वालिटी चालू रखें
          </label>
        </div>

        {errorMsg && <p className="text-sm font-semibold text-red-700">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Action Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(busyMsg)}
            onClick={() => void handleManualAiRemove()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl shadow-xs disabled:opacity-60 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            दोबारा ऑटो रिमूव
          </button>
          <button
            type="button"
            disabled={Boolean(busyMsg)}
            onClick={handleBorderAutoCut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0a2240] bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-orange-600" />
            प्लेन बॉर्डर कट
          </button>
          <button
            type="button"
            onClick={handleDslrAutoEnhance}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-xl cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
            DSLR स्टूडियो लुक
          </button>
          {onSendToPassportSheet && (
            <button
              type="button"
              disabled={Boolean(busyMsg)}
              onClick={() => void handleSendToPassport()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-blue-900 rounded-xl cursor-pointer"
            >
              <UserSquare2 className="w-3.5 h-3.5 text-orange-400" />
              पासपोर्ट शीट में भेजें (2.6×3.4cm)
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            title="पूर्ववत (Undo)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
            title="दोबारा (Redo)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowOriginal((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
              showOriginal
                ? 'bg-[#0a2240] text-white border-[#0a2240]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {showOriginal ? 'एडिट देखें' : 'ओरिजिनल'}
          </button>
          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#0a2240] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            नई फोटो
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void loadSourcePhoto(e.target.files?.[0] || null)}
            />
          </label>
        </div>
      </div>

      {busyMsg && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs font-bold text-[#0a2240] flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-[#0a2240] border-t-orange-500 rounded-full animate-spin shrink-0" />
          {busyMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}
      {statusMsg && !errorMsg && !busyMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Canvas + Manual Cutout Brush Bar */}
        <div className="lg:col-span-7 space-y-3">
          <div
            className="rounded-2xl border border-slate-300 shadow-inner p-3 sm:p-4 flex items-center justify-center overflow-hidden min-h-[360px]"
            style={CHECKER_STYLE}
          >
            <canvas
              ref={displayCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`max-w-full max-h-[540px] object-contain rounded-lg shadow-sm touch-none ${
                editMode === 'erase' || editMode === 'restore'
                  ? 'cursor-crosshair'
                  : editMode === 'wand'
                    ? 'cursor-cell'
                    : 'cursor-default'
              }`}
            />
          </div>

          {/* Interactive Brush & Edge Edit Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0a2240]">
                बैकग्राउंड हटाने के बाद एडिट / फिनिशिंग टूल
              </p>
              <button
                type="button"
                onClick={handleResetMask}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-red-600 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                मास्क रीसेट करें
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEditMode(editMode === 'erase' ? 'none' : 'erase')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl cursor-pointer ${
                  editMode === 'erase'
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                मिटाएं (Erase)
              </button>
              <button
                type="button"
                onClick={() => setEditMode(editMode === 'restore' ? 'none' : 'restore')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl cursor-pointer ${
                  editMode === 'restore'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                वापस लाएं (Restore)
              </button>
              <button
                type="button"
                onClick={() => setEditMode(editMode === 'wand' ? 'none' : 'wand')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl cursor-pointer ${
                  editMode === 'wand'
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                मैजिक वांड (क्लिक कर हटाएं)
              </button>
            </div>

            {(editMode === 'erase' || editMode === 'restore') && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-bold text-slate-600 shrink-0">ब्रश साइज़: {brushSize}</span>
                <input
                  type="range"
                  min={8}
                  max={90}
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
                  className="flex-1 accent-orange-600"
                />
              </div>
            )}

            {editMode === 'wand' && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold text-orange-700">
                  फोटो पर जिस रंग का बैकग्राउंड हटाना है, उस पर क्लिक करें।
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <span className="text-xs font-bold text-slate-600 shrink-0">
                      टॉलरेंस: {wandTolerance}
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={wandTolerance}
                      onChange={(e) => setWandTolerance(parseInt(e.target.value, 10))}
                      className="flex-1 accent-orange-600"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wandContiguous}
                      onChange={(e) => setWandContiguous(e.target.checked)}
                      className="accent-orange-600"
                    />
                    सिर्फ जुड़ा हिस्सा
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 shrink-0">
                  बॉर्डर कट क्षमता: {borderTolerance}
                </span>
                <input
                  type="range"
                  min={10}
                  max={85}
                  value={borderTolerance}
                  onChange={(e) => setBorderTolerance(parseInt(e.target.value, 10))}
                  className="flex-1 accent-[#0a2240]"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 shrink-0">
                  किनारे स्मूथ (Feather): {edgeFeather}
                </span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={edgeFeather}
                  onChange={(e) => setEdgeFeather(parseInt(e.target.value, 10))}
                  className="flex-1 accent-[#0a2240]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Tabbed Background / Outfit / Enhance / Export Controls */}
        <div className="lg:col-span-5 bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-sm overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-[11px] sm:text-xs font-bold">
            {(
              [
                ['bg', 'बैकग्राउंड'],
                ['outfit', 'कपड़े/कोट'],
                ['enhance', 'DSLR'],
                ['export', 'डाउनलोड'],
              ] as [SidebarTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSidebarTab(id)}
                className={`py-3 text-center transition-colors cursor-pointer ${
                  sidebarTab === id
                    ? 'bg-white text-[#0a2240] border-b-2 border-orange-500'
                    : 'text-slate-500 hover:text-[#0a2240]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-4">
            {sidebarTab === 'bg' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['transparent', 'पारदर्शी PNG'],
                      ['solid', 'सॉलिड रंग'],
                      ['gradient', 'ग्रेडिएंट'],
                      ['blur', 'बैकग्राउंड ब्लर'],
                      ['image', 'फोटो लगाएं'],
                    ] as [BgType, string][]
                  ).map(([t, label]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setBgType(t);
                        if (t !== 'transparent' && exportFormat === 'image/png') {
                          setExportFormat('image/jpeg');
                        }
                      }}
                      className={`px-2.5 py-2 text-xs font-bold rounded-xl border cursor-pointer transition-colors ${
                        bgType === t
                          ? 'bg-[#0a2240] text-white border-[#0a2240]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {bgType === 'solid' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-slate-700">स्टूडियो बैकग्राउंड रंग चुनें</p>
                    <div className="grid grid-cols-4 gap-2">
                      {SOLID_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setBgColor(c.value)}
                          title={c.label}
                          className={`h-9 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                            bgColor === c.value ? 'border-orange-500 scale-105' : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: c.value }}
                        >
                          {bgColor === c.value && (
                            <Check
                              className={`w-4 h-4 ${
                                c.value === '#ffffff' || c.value === '#bae6fd' || c.value === '#e2e8f0' || c.value === '#fef3c7'
                                  ? 'text-[#0a2240]'
                                  : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-xs font-semibold text-slate-600">कस्टम रंग:</span>
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="w-10 h-8 rounded border border-slate-300 cursor-pointer"
                      />
                      <span className="text-xs font-mono text-slate-600">{bgColor}</span>
                    </div>
                  </div>
                )}

                {bgType === 'gradient' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {GRADIENTS.map((g, idx) => (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => setBgGradIdx(idx)}
                        className={`h-12 rounded-xl border-2 px-2 text-[11px] font-bold text-white shadow-xs cursor-pointer ${
                          bgGradIdx === idx ? 'border-orange-500 scale-[1.02]' : 'border-transparent'
                        }`}
                        style={{
                          background: `linear-gradient(180deg, ${g.c1}, ${g.c2})`,
                          textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                        }}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                )}

                {bgType === 'blur' && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">
                      बैकग्राउंड ब्लर (DSLR Bokeh): {bgBlurPx}px
                    </p>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={bgBlurPx}
                      onChange={(e) => setBgBlurPx(parseInt(e.target.value, 10))}
                      className="w-full accent-orange-600"
                    />
                  </div>
                )}

                {bgType === 'image' && (
                  <div className="space-y-2">
                    <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-orange-500 rounded-xl p-4 text-xs font-bold text-[#0a2240] cursor-pointer bg-slate-50">
                      <ImagePlus className="w-4 h-4 text-orange-600" />
                      {bgCustomName || 'नया बैकग्राउंड फोटो अपलोड करें'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleCustomBgUpload(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                )}

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <p className="text-xs font-bold text-[#0a2240]">फोटो पोजीशन और साइज़ कंट्रोल</p>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">ज़ूम: {Math.round(subjectScale * 100)}%</span>
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={Math.round(subjectScale * 100)}
                        onChange={(e) => setSubjectScale(parseInt(e.target.value, 10) / 100)}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">बाएं / दाएं: {offsetX}%</span>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={offsetX}
                        onChange={(e) => setOffsetX(parseInt(e.target.value, 10))}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">ऊपर / नीचे: {offsetY}%</span>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={offsetY}
                        onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0a2240] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dropShadow}
                      onChange={(e) => setDropShadow(e.target.checked)}
                      className="w-4 h-4 accent-orange-600"
                    />
                    नेचुरल ड्रॉप शैडो लगाएं
                  </label>
                </div>
              </>
            )}

            {sidebarTab === 'outfit' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0a2240] flex items-center gap-1.5">
                    <Shirt className="w-4 h-4 text-orange-600" />
                    पासपोर्ट कोट / शर्ट / जैकेट ओवरले (फ्री)
                  </p>
                  {outfitId && (
                    <button
                      type="button"
                      onClick={() => setOutfitId(null)}
                      className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      हटाएं
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {FORMAL_OUTFITS.map((preset) => {
                    const active = outfitId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setOutfitId(active ? null : preset.id)}
                        className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-orange-500 bg-orange-50'
                            : 'border-slate-200 bg-slate-50 hover:border-orange-300'
                        }`}
                      >
                        <div className="h-14 flex items-center justify-center bg-white rounded-lg mb-1.5 overflow-hidden">
                          <img
                            src={outfitSvgToDataUrl(preset.svg)}
                            alt={preset.label}
                            className="h-full w-auto object-contain"
                          />
                        </div>
                        <p className="text-[11px] font-bold text-[#0a2240] leading-tight">
                          {preset.label}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {outfitId && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-100 text-xs">
                    <p className="font-bold text-[#0a2240]">कपड़ों को कंधों पर सेट करें</p>
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">साइज़: {Math.round(outfitScale * 100)}%</span>
                      <input
                        type="range"
                        min={55}
                        max={165}
                        value={Math.round(outfitScale * 100)}
                        onChange={(e) => setOutfitScale(parseInt(e.target.value, 10) / 100)}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">बाएं / दाएं: {outfitOffsetX}%</span>
                      <input
                        type="range"
                        min={-35}
                        max={35}
                        value={outfitOffsetX}
                        onChange={(e) => setOutfitOffsetX(parseInt(e.target.value, 10))}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-24 font-semibold text-slate-600">ऊपर / नीचे: {outfitOffsetY}%</span>
                      <input
                        type="range"
                        min={-15}
                        max={50}
                        value={outfitOffsetY}
                        onChange={(e) => setOutfitOffsetY(parseInt(e.target.value, 10))}
                        className="flex-1 accent-orange-600"
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed">
                  नोट: प्रॉम्प्ट लिखकर असली AI से कपड़े बदलने की सुविधा के लिए पेड API Key आवश्यक होती है। अभी यह फ्री कोट/शर्ट/जैकेट ओवरले चालू है जिससे आप तुरंत पासपोर्ट फोटो तैयार कर सकते हैं।
                </p>
              </div>
            )}

            {sidebarTab === 'enhance' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleDslrAutoEnhance}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    ऑटो DSLR स्टूडियो लुक
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnhance(DEFAULT_ENHANCE)}
                    className="text-xs font-bold text-slate-600 hover:text-red-600 cursor-pointer"
                  >
                    ओरिजिनल
                  </button>
                </div>

                {(
                  [
                    ['brightness', 'चमक (Brightness)', -50, 50],
                    ['contrast', 'कॉन्ट्रास्ट (Contrast)', -50, 50],
                    ['saturation', 'रंग (Saturation)', -50, 100],
                    ['warmth', 'पीलापन घटाएं / बढ़ाएं (Cool ↔ Warm)', -40, 40],
                    ['sharpness', 'DSLR शार्पनेस', 0, 100],
                  ] as [keyof PhotoEnhanceOptions, string, number, number][]
                ).map(([key, label, min, max]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700">{label}</span>
                      <span className="font-mono font-bold text-[#0a2240]">{enhance[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={enhance[key]}
                      onChange={(e) =>
                        setEnhance((prev) => ({
                          ...prev,
                          [key]: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-orange-600"
                    />
                  </div>
                ))}
              </div>
            )}

            {sidebarTab === 'export' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">आउटपुट फॉर्मेट</label>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as ImageOutputMime)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl"
                  >
                    <option value="image/png">PNG (पारदर्शी बैकग्राउंड + अल्ट्रा HD)</option>
                    <option value="image/jpeg">JPG (सरकारी फॉर्म व पासपोर्ट के लिए बेस्ट)</option>
                    <option value="image/webp">WebP (छोटा साइज़ + शार्प क्वालिटी)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">फोटो साइज़ प्रीसेट</label>
                  <select
                    value={exportSizePreset}
                    onChange={(e) =>
                      setExportSizePreset(e.target.value as 'original' | 'passport' | 'square' | 'pan')
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl"
                  >
                    <option value="original">ओरिजिनल साइज़ ({imgSize.w}×{imgSize.h}px)</option>
                    <option value="passport">पासपोर्ट फोटो (413×531px)</option>
                    <option value="square">स्क्वायर DP (1000×1000px)</option>
                    <option value="pan">पैन कार्ड फोटो (213×213px)</option>
                  </select>
                </div>

                {exportFormat !== 'image/png' && (
                  <KbAdjusterPanel
                    enforceTargetKb={enforceTargetKb}
                    onToggleEnforce={setEnforceTargetKb}
                    targetKb={targetKb}
                    onChangeTargetKb={setTargetKb}
                    highClarityLock={highClarityLock}
                    onToggleClarity={setHighClarityLock}
                    label="डाउनलोड फोटो का साइज़ (KB)"
                    presets={[20, 30, 50, 100, 200, 500]}
                    maxSliderKb={1500}
                  />
                )}

                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={() => void handleDownload()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0a2240] hover:bg-orange-600 rounded-xl shadow-md disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  HD फोटो डाउनलोड करें
                </button>

                {onSendToPassportSheet && (
                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={() => void handleSendToPassport()}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-orange-50 border border-orange-300 hover:bg-orange-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <UserSquare2 className="w-4 h-4 text-orange-600" />
                    पासपोर्ट शीट बनाएं (210×297 mm, 6/लाइन)
                  </button>
                )}

                {lastDownloadInfo && (
                  <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                    {lastDownloadInfo}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
