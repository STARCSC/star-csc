import crypto from 'crypto';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';
const REQUEST_TIMEOUT_MS = 12000;

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export interface CreateOrderInput {
  amount?: unknown;
  receipt?: unknown;
  serviceName?: unknown;
  customerName?: unknown;
  phone?: unknown;
}

export interface CreateOrderResult {
  orderId: string;
  amountPaise: number;
  amountRupees: number;
  currency: 'INR';
  keyId: string;
}

export interface VerifyPaymentInput {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
  expectedAmountRupees?: unknown;
}

export interface VerifyPaymentResult {
  verified: true;
  paymentId: string;
  orderId: string;
  amountRupees: number;
  amountPaise: number;
  method: string;
  status: string;
}

export class RazorpayServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (/^(MY_|YOUR_|PLACEHOLDER)/i.test(trimmed)) return '';
  return trimmed;
}

export function getRazorpayCredentials(): RazorpayCredentials | null {
  const keyId = cleanEnvValue(process.env.RAZORPAY_KEY_ID);
  const keySecret = cleanEnvValue(process.env.RAZORPAY_KEY_SECRET);
  if (!keyId || !keySecret) return null;
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) return null;
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayCredentials() !== null;
}

function buildBasicAuthHeader(creds: RazorpayCredentials): string {
  return `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;
}

function safeNoteString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(-10);
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function createRazorpayOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new RazorpayServiceError(
      503,
      'RAZORPAY_NOT_CONFIGURED',
      'Razorpay API कुंजियाँ सर्वर पर सेट नहीं हैं। कृपया एडमिन द्वारा RAZORPAY_KEY_ID और RAZORPAY_KEY_SECRET जोड़ने के बाद पुनः प्रयास करें।'
    );
  }

  const rawAmount = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  if (!Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
    throw new RazorpayServiceError(
      400,
      'INVALID_AMOUNT',
      'अमान्य भुगतान राशि। राशि ₹1 से ₹1,00,000 के बीच होनी चाहिए।'
    );
  }

  const amountRupees = Math.round(rawAmount);
  const amountPaise = amountRupees * 100;

  const rawReceipt = typeof input.receipt === 'string' ? input.receipt.trim() : '';
  const receipt = /^[A-Za-z0-9_-]{3,40}$/.test(rawReceipt)
    ? rawReceipt
    : `STAR-${Date.now().toString(36).toUpperCase()}`;

  const notes: Record<string, string> = {};
  const serviceName = safeNoteString(input.serviceName, 120);
  const customerName = safeNoteString(input.customerName, 80);
  const phone = sanitizePhone(input.phone);
  if (serviceName) notes.service = serviceName;
  if (customerName) notes.customer = customerName;
  if (phone.length === 10) notes.phone = phone;

  const response = await fetchWithTimeout(`${RAZORPAY_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: buildBasicAuthHeader(creds),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      payment_capture: 1,
      notes,
    }),
  });

  if (!response.ok) {
    let detail = 'Razorpay ऑर्डर बनाने में समस्या आई।';
    try {
      const errJson = (await response.json()) as { error?: { description?: string } };
      if (errJson?.error?.description) {
        detail = errJson.error.description;
      }
    } catch {
      // keep default Hindi error message
    }
    throw new RazorpayServiceError(502, 'RAZORPAY_ORDER_FAILED', detail);
  }

  const order = (await response.json()) as {
    id?: string;
    amount?: number;
    currency?: string;
  };

  if (!order.id || typeof order.amount !== 'number' || order.currency !== 'INR') {
    throw new RazorpayServiceError(502, 'RAZORPAY_BAD_RESPONSE', 'Razorpay से अमान्य ऑर्डर उत्तर प्राप्त हुआ।');
  }

  return {
    orderId: order.id,
    amountPaise: order.amount,
    amountRupees: Math.round(order.amount / 100),
    currency: 'INR',
    keyId: creds.keyId,
  };
}

function timingSafeHexEquals(expectedHex: string, receivedHex: string): boolean {
  try {
    const a = Buffer.from(expectedHex.toLowerCase(), 'hex');
    const b = Buffer.from(receivedHex.toLowerCase(), 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function verifyRazorpayPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new RazorpayServiceError(
      503,
      'RAZORPAY_NOT_CONFIGURED',
      'Razorpay API कुंजियाँ सर्वर पर सेट नहीं हैं।'
    );
  }

  const orderId = typeof input.razorpay_order_id === 'string' ? input.razorpay_order_id.trim() : '';
  const paymentId = typeof input.razorpay_payment_id === 'string' ? input.razorpay_payment_id.trim() : '';
  const signature = typeof input.razorpay_signature === 'string' ? input.razorpay_signature.trim() : '';

  if (!/^order_[A-Za-z0-9]{6,40}$/.test(orderId)) {
    throw new RazorpayServiceError(400, 'INVALID_ORDER_ID', 'अमान्य Razorpay Order ID।');
  }
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(paymentId)) {
    throw new RazorpayServiceError(400, 'INVALID_PAYMENT_ID', 'अमान्य Razorpay Payment ID।');
  }
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
    throw new RazorpayServiceError(400, 'INVALID_SIGNATURE', 'अमान्य भुगतान हस्ताक्षर (Signature)।');
  }

  // 1. Constant-time HMAC-SHA256 signature verification
  const expectedSignature = crypto
    .createHmac('sha256', creds.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  if (!timingSafeHexEquals(expectedSignature, signature)) {
    throw new RazorpayServiceError(
      400,
      'SIGNATURE_MISMATCH',
      'भुगतान सुरक्षा हस्ताक्षर मेल नहीं खाया। यह भुगतान सत्यापित नहीं हो सका।'
    );
  }

  // 2. Cross-verify real payment status, order binding, currency, and amount directly with Razorpay
  const response = await fetchWithTimeout(`${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: {
      Authorization: buildBasicAuthHeader(creds),
    },
  });

  if (!response.ok) {
    throw new RazorpayServiceError(
      502,
      'RAZORPAY_FETCH_FAILED',
      'Razorpay सर्वर से भुगतान की स्थिति सत्यापित नहीं हो सकी। कृपया कुछ देर बाद जांचें।'
    );
  }

  const payment = (await response.json()) as {
    id?: string;
    order_id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    method?: string;
  };

  if (payment.id !== paymentId || payment.order_id !== orderId) {
    throw new RazorpayServiceError(
      400,
      'ORDER_PAYMENT_MISMATCH',
      'भुगतान आईडी और ऑर्डर आईडी आपस में मेल नहीं खाते।'
    );
  }

  if (payment.currency !== 'INR' || typeof payment.amount !== 'number' || payment.amount < 100) {
    throw new RazorpayServiceError(400, 'INVALID_PAYMENT_CURRENCY', 'अमान्य भुगतान मुद्रा या राशि।');
  }

  if (payment.status !== 'captured' && payment.status !== 'authorized') {
    throw new RazorpayServiceError(
      400,
      'PAYMENT_NOT_COMPLETED',
      `यह भुगतान अभी पूरा नहीं हुआ है (स्थिति: ${payment.status || 'unknown'})।`
    );
  }

  const expectedRaw =
    input.expectedAmountRupees === undefined
      ? NaN
      : Number(input.expectedAmountRupees);
  if (Number.isFinite(expectedRaw) && expectedRaw > 0) {
    const expectedPaise = Math.round(expectedRaw) * 100;
    if (payment.amount !== expectedPaise) {
      throw new RazorpayServiceError(
        400,
        'AMOUNT_MISMATCH',
        'भुगतान की गई राशि सेवा शुल्क से मेल नहीं खा रही है।'
      );
    }
  }

  return {
    verified: true,
    paymentId,
    orderId,
    amountPaise: payment.amount,
    amountRupees: Math.round(payment.amount / 100),
    method: safeNoteString(payment.method, 32) || 'online',
    status: payment.status,
  };
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signatureHeader: string): boolean {
  const webhookSecret = cleanEnvValue(process.env.RAZORPAY_WEBHOOK_SECRET);
  if (!webhookSecret || !signatureHeader || !/^[a-fA-F0-9]{64}$/.test(signatureHeader.trim())) {
    return false;
  }
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return timingSafeHexEquals(expected, signatureHeader.trim());
}
