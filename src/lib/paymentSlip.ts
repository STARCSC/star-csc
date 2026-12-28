import { INQUIRY_STATUS_META, InquiryStatus, PaymentMode, SiteSettings } from '../types';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PaymentSlipData {
  referenceNumber: string;
  customerName?: string;
  serviceName: string;
  status: InquiryStatus;
  paymentMode: PaymentMode;
  paymentUtr?: string;
  paymentAmount?: number;
  docFee?: number;
  publicNote?: string;
  dateLabel?: string;
}

export function downloadPaymentSlipHtml(settings: SiteSettings, data: PaymentSlipData): void {
  const safeShop = escapeHtml(settings.shopName);
  const safeAddr = escapeHtml(`${settings.address}, ${settings.cityDistrict}`);
  const safePhone = escapeHtml(settings.phone);
  const safeEmail = escapeHtml(settings.email);
  const safeRef = escapeHtml(data.referenceNumber);
  const safeService = escapeHtml(data.serviceName);
  const safeStatus = escapeHtml(INQUIRY_STATUS_META[data.status].label);
  const safeCustomer = data.customerName ? escapeHtml(data.customerName) : '';
  const safeMode =
    data.paymentMode === 'upi'
      ? 'UPI (ऑनलाइन भुगतान)'
      : data.paymentMode === 'cash'
        ? 'नकद (Cash)'
        : 'लागू नहीं';
  const safeUtr = data.paymentUtr ? escapeHtml(data.paymentUtr) : '';
  const hasAmount = typeof data.paymentAmount === 'number' && data.paymentAmount > 0;
  const safeAmount = hasAmount ? `₹${Math.round(data.paymentAmount as number)}` : 'केंद्र शुल्क अनुसार';
  const hasDocFee = typeof data.docFee === 'number' && data.docFee > 0;
  const safeDocFee = hasDocFee ? `₹${Math.round(data.docFee as number)}` : '';
  const safeDate = escapeHtml(
    data.dateLabel ||
      new Date().toLocaleDateString('hi-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
  );
  const safeNote = data.publicNote ? escapeHtml(data.publicNote) : '';

  const html = `<!doctype html>
<html lang="hi">
<head>
<meta charset="UTF-8" />
<title>भुगतान स्लिप - ${safeRef}</title>
<style>
  body { font-family: "Noto Sans Devanagari", Arial, sans-serif; background: #f1f5f9; color: #0f172a; margin: 0; padding: 32px; }
  .receipt { max-width: 680px; margin: 0 auto; background: #ffffff; border: 2px solid #0a2240; border-top: 8px solid #f97316; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(10,34,64,0.08); }
  .header { background: #0a2240; color: #ffffff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .header h1 { margin: 0; font-size: 22px; }
  .header p { margin: 5px 0 0; font-size: 13px; color: #fdba74; }
  .paid-badge { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; padding: 6px 14px; border-radius: 6px; font-weight: bold; font-size: 13px; white-space: nowrap; }
  .body { padding: 26px 28px; }
  .ref-box { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 12px 16px; margin-bottom: 18px; }
  .ref-label { font-size: 11px; font-weight: bold; color: #9a3412; margin: 0 0 4px; }
  .ref-num { font-family: monospace; font-size: 20px; font-weight: bold; color: #0a2240; margin: 0; letter-spacing: 0.5px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  td { padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px; vertical-align: top; }
  td.label { color: #475569; font-weight: bold; width: 44%; }
  td.val { color: #0f172a; font-weight: 600; }
  .mono { font-family: monospace; letter-spacing: 0.4px; }
  .amount-row td { background: #f8fafc; padding: 12px 10px; border-bottom: 2px solid #0a2240; font-size: 16px; }
  .note { margin-top: 18px; padding: 12px 14px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; font-size: 13px; white-space: pre-wrap; word-break: break-word; line-height: 1.6; }
  .sig { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
  .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px 28px; font-size: 12px; color: #475569; text-align: center; line-height: 1.6; }
  @media print { body { background: #fff; padding: 0; } .receipt { box-shadow: none; } }
</style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div>
        <h1>${safeShop}</h1>
        <p>भुगतान पावती रसीद (Payment Receipt Slip)</p>
      </div>
      <div class="paid-badge">✓ भुगतान प्राप्त (PAID)</div>
    </div>
    <div class="body">
      <div class="ref-box">
        <p class="ref-label">आवेदन संख्या / पावती रसीद संख्या / सेवा अनुरोध संख्या</p>
        <p class="ref-num">${safeRef}</p>
      </div>
      <table>
        ${safeCustomer ? `<tr><td class="label">आवेदक का नाम</td><td class="val">${safeCustomer}</td></tr>` : ''}
        <tr><td class="label">सेवा का नाम</td><td class="val">${safeService}</td></tr>
        <tr><td class="label">आवेदन की स्थिति</td><td class="val">${safeStatus}</td></tr>
        <tr><td class="label">भुगतान का माध्यम</td><td class="val">${safeMode}</td></tr>
        ${
          data.paymentMode === 'upi' && safeUtr
            ? `<tr><td class="label">UPI UTR / ट्रांज़ैक्शन नंबर</td><td class="val mono">${safeUtr}</td></tr>`
            : ''
        }
        <tr><td class="label">रसीद दिनांक</td><td class="val">${safeDate}</td></tr>
        ${
          hasDocFee
            ? `<tr><td class="label">दस्तावेज़ / सेवा शुल्क</td><td class="val mono">${safeDocFee}</td></tr>`
            : ''
        }
        <tr class="amount-row">
          <td class="label">कुल भुगतान राशि</td>
          <td class="val mono">${safeAmount}</td>
        </tr>
      </table>
      ${safeNote ? `<div class="note"><strong>केंद्र संदेश:</strong> ${safeNote}</div>` : ''}
      <div class="sig">
        <span>यह कंप्यूटर-जनित भुगतान स्लिप है।</span>
        <span><strong>${safeShop}</strong></span>
      </div>
    </div>
    <div class="footer">
      ${safeAddr}<br/>
      मोबाइल: ${safePhone} | ईमेल: ${safeEmail}<br/>
      प्रिंट करने के लिए Ctrl+P दबाएं।
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${data.referenceNumber}-Payment-Slip.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
