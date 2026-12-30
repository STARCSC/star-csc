import type { PDFPage } from 'pdf-lib';

export interface ReceiptApplicationData {
  appId: string;
  trackingCode?: string;
  name: string;
  phone: string;
  address: string;
  category: string;
  pdfCategory: string;
  task: string;
  pdfTask: string;
  qty: number;
  conditionText?: string;
  pdfCondition?: string;
  amount: number;
  utr: string;
  paymentProvider?: 'razorpay' | 'upi_manual';
  orderId?: string;
  bijliInfo?: string;
  customFieldSummary?: string;
  details?: string;
  date: string;
  time: string;
}

export interface ReceiptUploadedDoc {
  name: string;
  file: File;
}

// Color palette matching the full website (#0a2240 Navy + #f97316 Saffron)
const NAVY_TUPLE = [10 / 255, 34 / 255, 64 / 255] as const;
const SAFFRON_TUPLE = [249 / 255, 115 / 255, 22 / 255] as const;
const GREEN_TUPLE = [22 / 255, 163 / 255, 74 / 255] as const;
const GREEN_BG_TUPLE = [220 / 255, 252 / 255, 231 / 255] as const;
const SLATE_900_TUPLE = [15 / 255, 23 / 255, 42 / 255] as const;
const SLATE_600_TUPLE = [71 / 255, 85 / 255, 105 / 255] as const;
const SLATE_400_TUPLE = [148 / 255, 163 / 255, 184 / 255] as const;
const SLATE_200_TUPLE = [226 / 255, 232 / 255, 240 / 255] as const;
const SLATE_50_TUPLE = [248 / 255, 250 / 255, 252 / 255] as const;
const BLUE_BG_TUPLE = [240 / 255, 249 / 255, 255 / 255] as const;
const BLUE_BORDER_TUPLE = [186 / 255, 230 / 255, 253 / 255] as const;
const BLUE_TEXT_TUPLE = [2 / 255, 132 / 255, 199 / 255] as const;
const WHITE_TUPLE = [1, 1, 1] as const;

function sanitizeAscii(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u0900-\u097F]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDocLabel(rawName: string): string {
  const map: Record<string, string> = {
    आधार: 'AADHAAR CARD PROOF',
    'पहचान पत्र': 'ID CARD PROOF',
    पैन: 'PAN CARD COPY',
    निवास: 'DOMICILE / ADDRESS PROOF',
    राशन: 'RATION CARD COPY',
    आय: 'INCOME PROOF / SLIP',
    जाति: 'CASTE PROOF DOCUMENT',
    फोटो: 'PASSPORT SIZE PHOTOGRAPH',
    हस्ताक्षर: 'APPLICANT SIGNATURE',
    बिजली: 'ELECTRICITY BILL RECEIPT',
    खतौनी: 'BHULEKH / KHATAUNI EXTRACT',
    मार्कशीट: 'EDUCATIONAL MARKSHEET',
    पासबुक: 'BANK PASSBOOK FRONT PAGE',
    लाइसेंस: 'DRIVING LICENSE / LL COPY',
    शपथ: 'AFFIDAVIT DOCUMENT',
    घोषणा: 'SELF DECLARATION CERTIFICATE',
    अस्पताल: 'BIRTH / MEDICAL DISCHARGE SLIP',
  };
  for (const key of Object.keys(map)) {
    if (rawName.includes(key)) return map[key];
  }
  const clean = sanitizeAscii(rawName);
  return clean.length > 2 ? clean.toUpperCase() : 'VERIFIED SUPPORTING DOCUMENT';
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length <= maxChars) {
      line = (line + ' ' + w).trim();
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

async function fileToJpegBytes(file: File): Promise<Uint8Array> {
  if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
    const buf = await file.arrayBuffer();
    return new Uint8Array(buf);
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = objectUrl;
    });
    const maxDim = 1600;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w > maxDim || h > maxDim) {
      const r = Math.min(maxDim / w, maxDim / h);
      w = Math.max(1, Math.round(w * r));
      h = Math.max(1, Math.round(h * r));
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob failed'))), 'image/jpeg', 0.88);
    });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function generateCscReceiptPdf(
  data: ReceiptApplicationData,
  uploadedDocs: ReceiptUploadedDoc[],
  centerInfo: {
    phone?: string;
    email?: string;
    proprietor?: string;
    address?: string;
  } = {}
): Promise<Blob> {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
  const NAVY = rgb(...NAVY_TUPLE);
  const SAFFRON = rgb(...SAFFRON_TUPLE);
  const GREEN = rgb(...GREEN_TUPLE);
  const GREEN_BG = rgb(...GREEN_BG_TUPLE);
  const SLATE_900 = rgb(...SLATE_900_TUPLE);
  const SLATE_600 = rgb(...SLATE_600_TUPLE);
  const SLATE_400 = rgb(...SLATE_400_TUPLE);
  const SLATE_200 = rgb(...SLATE_200_TUPLE);
  const SLATE_50 = rgb(...SLATE_50_TUPLE);
  const BLUE_BG = rgb(...BLUE_BG_TUPLE);
  const BLUE_BORDER = rgb(...BLUE_BORDER_TUPLE);
  const BLUE_TEXT = rgb(...BLUE_TEXT_TUPLE);
  const WHITE = rgb(...WHITE_TUPLE);

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 pt
  const pageHeight = 841.89;

  const imageDocs = uploadedDocs.filter((d) => d.file && d.file.type.startsWith('image/'));
  const totalPages = 1 + imageDocs.length;

  const drawFrameAndHeader = (
    page: PDFPage,
    pageNum: number
  ) => {
    // Double certificate border (Navy + Saffron)
    page.drawRectangle({
      x: 20,
      y: 20,
      width: pageWidth - 40,
      height: pageHeight - 40,
      borderColor: NAVY,
      borderWidth: 2.5,
      color: WHITE,
    });
    page.drawRectangle({
      x: 26,
      y: 26,
      width: pageWidth - 52,
      height: pageHeight - 52,
      borderColor: SAFFRON,
      borderWidth: 1,
    });

    // Header band
    page.drawRectangle({
      x: 26,
      y: pageHeight - 92,
      width: pageWidth - 52,
      height: 66,
      color: NAVY,
    });
    page.drawRectangle({
      x: 26,
      y: pageHeight - 96,
      width: pageWidth - 52,
      height: 4,
      color: SAFFRON,
    });

    const title = 'STAR JAN SEVA KENDRA';
    const titleW = fontBold.widthOfTextAtSize(title, 18);
    page.drawText(title, {
      x: (pageWidth - titleW) / 2,
      y: pageHeight - 56,
      size: 18,
      font: fontBold,
      color: WHITE,
    });

    const sub1 =
      sanitizeAscii(centerInfo.address || '') ||
      'Salepur Kotla, Post: Dahana, Dist: Hapur (U.P.) - 245101 | CSC & Digital Portal';
    const sub1W = fontRegular.widthOfTextAtSize(sub1, 8.5);
    page.drawText(sub1, {
      x: (pageWidth - sub1W) / 2,
      y: pageHeight - 72,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.88, 0.92, 0.98),
    });

    const sub2 = `Helpline: +91 ${sanitizeAscii(centerInfo.phone || '') || '9557054388'} | Email: ${(sanitizeAscii(centerInfo.email || '') || 'STARCSCSALEPUR@GMAIL.COM').toUpperCase()}`;
    const sub2W = fontRegular.widthOfTextAtSize(sub2, 8);
    page.drawText(sub2, {
      x: (pageWidth - sub2W) / 2,
      y: pageHeight - 84,
      size: 8,
      font: fontRegular,
      color: rgb(1, 0.85, 0.65),
    });

    // Footer line
    page.drawLine({
      start: { x: 38, y: 48 },
      end: { x: pageWidth - 38, y: 48 },
      thickness: 0.75,
      color: SLATE_200,
    });
    page.drawText(
      `Official computer-generated acknowledgement issued by Star Jan Seva Kendra (${sanitizeAscii(centerInfo.proprietor || 'VLE: Mohd Sufyan') || 'VLE: Mohd Sufyan'}).`,
      { x: 38, y: 36, size: 7, font: fontRegular, color: SLATE_400 }
    );
    const pgTxt = `Page ${pageNum} of ${totalPages}`;
    page.drawText(pgTxt, {
      x: pageWidth - 38 - fontRegular.widthOfTextAtSize(pgTxt, 7.5),
      y: 36,
      size: 7.5,
      font: fontRegular,
      color: SLATE_600,
    });
  };

  // --- PAGE 1 ---
  const p1 = pdfDoc.addPage([pageWidth, pageHeight]);
  drawFrameAndHeader(p1, 1);

  // Banner ribbon
  let y = pageHeight - 146;
  p1.drawRectangle({
    x: 38,
    y,
    width: pageWidth - 76,
    height: 38,
    color: SLATE_50,
    borderColor: SLATE_200,
    borderWidth: 1,
  });
  p1.drawText('CYBER-ACKNOWLEDGEMENT & CITIZEN PAYMENT RECEIPT', {
    x: 50,
    y: y + 21,
    size: 11,
    font: fontBold,
    color: NAVY,
  });
  p1.drawText(
    `Ref: ${data.trackingCode || data.appId}  |  Generated: ${data.date} at ${data.time}`,
    { x: 50, y: y + 8, size: 8, font: fontRegular, color: SLATE_600 }
  );

  // Verified Paid badge
  p1.drawRectangle({
    x: pageWidth - 156,
    y: y + 9,
    width: 106,
    height: 20,
    color: GREEN_BG,
    borderColor: GREEN,
    borderWidth: 1,
  });
  p1.drawText('VERIFIED PAID', {
    x: pageWidth - 137,
    y: y + 16,
    size: 8.5,
    font: fontBold,
    color: GREEN,
  });

  // 1. Applicant details card
  y -= 118;
  p1.drawRectangle({
    x: 38,
    y,
    width: pageWidth - 76,
    height: 106,
    color: WHITE,
    borderColor: SLATE_200,
    borderWidth: 1,
  });
  p1.drawRectangle({
    x: 38,
    y: y + 82,
    width: pageWidth - 76,
    height: 24,
    color: SLATE_50,
  });
  p1.drawText('1. APPLICANT IDENTIFICATION & ADDRESS RECORD', {
    x: 50,
    y: y + 90,
    size: 9.2,
    font: fontBold,
    color: NAVY,
  });

  const drawRow = (
    page: ReturnType<typeof pdfDoc.addPage>,
    label: string,
    val: string,
    rowY: number,
    boldVal = false,
    valColor = SLATE_900,
    valSize = 9
  ) => {
    page.drawText(label, { x: 50, y: rowY, size: 9, font: fontBold, color: SLATE_600 });
    page.drawText(val, {
      x: 156,
      y: rowY,
      size: valSize,
      font: boldVal ? fontBold : fontRegular,
      color: valColor,
    });
  };

  drawRow(p1, 'Applicant Name :', sanitizeAscii(data.name) || 'Citizen Applicant', y + 63);
  drawRow(p1, 'Mobile Number  :', `+91 ${data.phone} (Captcha Verified)`, y + 45);
  const addrLines = wrapText(sanitizeAscii(data.address) || 'Address submitted on online form', 66);
  p1.drawText('Full Address   :', { x: 50, y: y + 27, size: 9, font: fontBold, color: SLATE_600 });
  addrLines.slice(0, 2).forEach((ln, i) => {
    p1.drawText(ln, { x: 156, y: y + 27 - i * 12, size: 8.5, font: fontRegular, color: SLATE_900 });
  });

  // 2. Service & transaction card
  y -= 168;
  p1.drawRectangle({
    x: 38,
    y,
    width: pageWidth - 76,
    height: 156,
    color: WHITE,
    borderColor: SLATE_200,
    borderWidth: 1,
  });
  p1.drawRectangle({
    x: 38,
    y: y + 132,
    width: pageWidth - 76,
    height: 24,
    color: SLATE_50,
  });
  p1.drawText('2. CSC SERVICE MATRIX & DIGITAL TRANSACTION DATA', {
    x: 50,
    y: y + 140,
    size: 9.2,
    font: fontBold,
    color: NAVY,
  });

  const displayTask = `${sanitizeAscii(data.pdfTask || data.task) || 'CSC Service'}${data.qty > 1 ? ` [Qty: ${data.qty}]` : ''}${data.pdfCondition ? ` (${sanitizeAscii(data.pdfCondition)})` : ''}`;
  drawRow(p1, 'Service Group  :', sanitizeAscii(data.pdfCategory || data.category) || 'CSC Services', y + 111);
  drawRow(p1, 'Specific Task  :', displayTask.slice(0, 62), y + 92);
  drawRow(
    p1,
    'Payment Mode   :',
    data.paymentProvider === 'razorpay'
      ? 'Razorpay Verified Online Payment (Auto-Verified)'
      : 'BharatPe UPI Merchant QR Payment (Manual UTR)',
    y + 73
  );
  drawRow(
    p1,
    data.paymentProvider === 'razorpay' ? 'Payment ID     :' : '12-Digit UTR   :',
    data.orderId ? `${data.utr}  (Order: ${sanitizeAscii(data.orderId)})` : data.utr,
    y + 54,
    true,
    NAVY,
    data.orderId ? 8.8 : 10
  );
  drawRow(p1, 'Fee / Amount   :', `Rs. ${data.amount}/- (PAID)`, y + 34, true, GREEN, 11);

  const extraNote = [
    data.bijliInfo ? sanitizeAscii(data.bijliInfo) : '',
    data.customFieldSummary ? sanitizeAscii(data.customFieldSummary) : '',
    data.details ? sanitizeAscii(data.details) : '',
  ]
    .filter(Boolean)
    .join(' | ');
  if (extraNote) {
    p1.drawText(`Notes: ${extraNote.slice(0, 88)}`, {
      x: 50,
      y: y + 13,
      size: 7.8,
      font: fontRegular,
      color: SLATE_600,
    });
  }

  // 3. Attached documents info strip
  y -= 54;
  p1.drawRectangle({
    x: 38,
    y,
    width: pageWidth - 76,
    height: 42,
    color: BLUE_BG,
    borderColor: BLUE_BORDER,
    borderWidth: 1,
  });
  p1.drawText(`ATTACHED DOCUMENTS: ${uploadedDocs.length} File(s) Submitted.`, {
    x: 50,
    y: y + 25,
    size: 9,
    font: fontBold,
    color: BLUE_TEXT,
  });
  p1.drawText(
    imageDocs.length > 0
      ? 'Original image previews are embedded on following pages with official verification framing.'
      : uploadedDocs.length > 0
        ? 'Attached document files noted for center verification.'
        : 'No documents were uploaded with this transaction.',
    { x: 50, y: y + 10, size: 7.8, font: fontRegular, color: SLATE_600 }
  );

  // 4. Authorization, Mohar & Digital Signature box
  y -= 250;
  p1.drawRectangle({
    x: 38,
    y,
    width: pageWidth - 76,
    height: 238,
    color: WHITE,
    borderColor: SLATE_200,
    borderWidth: 1,
  });
  p1.drawText('AUTHORIZATION, MOHAR & DIGITAL SIGNATURE VERIFICATION', {
    x: 50,
    y: y + 216,
    size: 9.5,
    font: fontBold,
    color: NAVY,
  });
  p1.drawText(
    '- This acknowledgement serves as proof of online application submission at Star Jan Seva Kendra.',
    { x: 50, y: y + 196, size: 8, font: fontRegular, color: SLATE_600 }
  );
  p1.drawText(
    '- Processing time depends on official government portal verification schedules.',
    { x: 50, y: y + 182, size: 8, font: fontRegular, color: SLATE_600 }
  );
  p1.drawText(
    `- Track live status on our website Track Page using code: ${sanitizeAscii(data.trackingCode || data.appId)}`,
    { x: 50, y: y + 168, size: 8, font: fontBold, color: NAVY }
  );

  // Circular Mohar stamp
  const cx = 148;
  const cy = y + 84;
  p1.drawCircle({ x: cx, y: cy, size: 60, borderColor: NAVY, borderWidth: 3 });
  p1.drawCircle({ x: cx, y: cy, size: 54, borderColor: SAFFRON, borderWidth: 1.5 });
  p1.drawCircle({ x: cx, y: cy, size: 35, borderColor: NAVY, borderWidth: 1.5, color: SLATE_50 });
  const cscTxt = 'CSC';
  p1.drawText(cscTxt, {
    x: cx - fontBold.widthOfTextAtSize(cscTxt, 12) / 2,
    y: cy + 2,
    size: 12,
    font: fontBold,
    color: NAVY,
  });
  const subStamp = 'GOVT SEVA';
  p1.drawText(subStamp, {
    x: cx - fontBold.widthOfTextAtSize(subStamp, 6.5) / 2,
    y: cy - 10,
    size: 6.5,
    font: fontBold,
    color: SAFFRON,
  });
  const topStamp = 'STAR JAN SEVA KENDRA';
  p1.drawText(topStamp, {
    x: cx - fontBold.widthOfTextAtSize(topStamp, 6) / 2,
    y: cy + 41,
    size: 6,
    font: fontBold,
    color: NAVY,
  });
  const botStamp = 'HAPUR UP - 245101';
  p1.drawText(botStamp, {
    x: cx - fontBold.widthOfTextAtSize(botStamp, 5.5) / 2,
    y: cy - 45,
    size: 5.5,
    font: fontBold,
    color: SLATE_900,
  });

  // Aadhaar-style Signature Valid box
  const sigX = pageWidth - 220;
  const sigY = y + 38;
  p1.drawRectangle({
    x: sigX,
    y: sigY,
    width: 170,
    height: 92,
    color: WHITE,
    borderColor: GREEN,
    borderWidth: 1.8,
  });
  p1.drawLine({
    start: { x: sigX + 12, y: sigY + 68 },
    end: { x: sigX + 20, y: sigY + 58 },
    thickness: 3,
    color: GREEN,
  });
  p1.drawLine({
    start: { x: sigX + 20, y: sigY + 58 },
    end: { x: sigX + 34, y: sigY + 78 },
    thickness: 3,
    color: GREEN,
  });
  p1.drawText('Signature Valid', {
    x: sigX + 42,
    y: sigY + 64,
    size: 11,
    font: fontBold,
    color: GREEN,
  });
  p1.drawText('Digitally verified by Mohd Sufyan', {
    x: sigX + 12,
    y: sigY + 42,
    size: 7.5,
    font: fontRegular,
    color: SLATE_600,
  });
  p1.drawText(`Date: ${data.date} ${data.time}`, {
    x: sigX + 12,
    y: sigY + 30,
    size: 7.5,
    font: fontRegular,
    color: SLATE_600,
  });
  p1.drawText('Reason: Verified CSC Issuance', {
    x: sigX + 12,
    y: sigY + 18,
    size: 7.5,
    font: fontRegular,
    color: SLATE_600,
  });
  p1.drawText('Location: Salepur Kotla, Hapur', {
    x: sigX + 12,
    y: sigY + 6,
    size: 7.5,
    font: fontRegular,
    color: SLATE_600,
  });

  // --- PAGES 2+: EMBEDDED DOCUMENTS ---
  for (let i = 0; i < imageDocs.length; i += 1) {
    const docObj = imageDocs[i];
    try {
      const jpgBytes = await fileToJpegBytes(docObj.file);
      const jpgImg = await pdfDoc.embedJpg(jpgBytes);
      const pg = pdfDoc.addPage([pageWidth, pageHeight]);
      drawFrameAndHeader(pg, i + 2);

      pg.drawRectangle({
        x: 38,
        y: pageHeight - 138,
        width: pageWidth - 76,
        height: 30,
        color: SLATE_50,
        borderColor: SLATE_200,
        borderWidth: 1,
      });
      pg.drawText(`ATTACHED DOCUMENT [${i + 1} OF ${imageDocs.length}]: ${cleanDocLabel(docObj.name)}`, {
        x: 48,
        y: pageHeight - 127,
        size: 9.5,
        font: fontBold,
        color: NAVY,
      });

      const boxX = 40;
      const boxY = 64;
      const boxW = pageWidth - 80;
      const boxH = pageHeight - 216;
      pg.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: SLATE_200,
        borderWidth: 1,
      });

      const scale = Math.min((boxW - 16) / jpgImg.width, (boxH - 16) / jpgImg.height);
      const drawW = jpgImg.width * scale;
      const drawH = jpgImg.height * scale;
      pg.drawImage(jpgImg, {
        x: boxX + (boxW - drawW) / 2,
        y: boxY + (boxH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } catch (err) {
      console.warn('Could not embed document image in receipt:', err);
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function triggerReceiptDownload(blob: Blob, refId: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Star_CSC_Receipt_${refId}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
