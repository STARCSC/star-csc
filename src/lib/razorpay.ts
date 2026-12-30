export interface RazorpayOrderResponse {
  orderId: string;
  amountPaise: number;
  amountRupees: number;
  currency: 'INR';
  keyId: string;
}

export interface RazorpayVerifyResponse {
  verified: boolean;
  paymentId: string;
  orderId: string;
  amountRupees: number;
  amountPaise: number;
  method: string;
  status: string;
}

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpaySuccessPayload) => void;
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: 'payment.failed',
    cb: (response: { error?: { description?: string; reason?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

const CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptLoaderPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('ब्राउज़र उपलब्ध नहीं है।'));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptLoaderPromise) {
    return scriptLoaderPromise;
  }
  scriptLoaderPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CHECKOUT_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          scriptLoaderPromise = null;
          reject(new Error('Razorpay भुगतान स्क्रीन लोड नहीं हो सकी। इंटरनेट जांचें।'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoaderPromise = null;
      reject(new Error('Razorpay भुगतान स्क्रीन लोड नहीं हो सकी। इंटरनेट जांचें।'));
    };
    document.head.appendChild(script);
  });
  return scriptLoaderPromise;
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const json = (await res.json()) as { message?: string; error?: string };
    if (json?.message) return json.message;
    if (json?.error) return json.error;
  } catch {
    // ignore parse failure
  }
  return fallback;
}

export async function fetchRazorpayStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/razorpay/status', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data?.configured);
  } catch {
    return false;
  }
}

export async function requestRazorpayOrder(params: {
  amount: number;
  receipt: string;
  serviceName: string;
  customerName: string;
  phone: string;
}): Promise<RazorpayOrderResponse> {
  const res = await fetch('/api/razorpay/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(
      await parseApiError(res, 'Razorpay ऑर्डर शुरू नहीं हो सका। कृपया पुनः प्रयास करें।')
    );
  }
  return (await res.json()) as RazorpayOrderResponse;
}

export async function confirmRazorpayPayment(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  expectedAmountRupees: number;
}): Promise<RazorpayVerifyResponse> {
  const res = await fetch('/api/razorpay/verify-payment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(
      await parseApiError(res, 'भुगतान का सर्वर सत्यापन विफल रहा। यदि राशि कट गई है तो संचालक से संपर्क करें।')
    );
  }
  return (await res.json()) as RazorpayVerifyResponse;
}

export async function openRazorpayCheckout(options: {
  order: RazorpayOrderResponse;
  shopName: string;
  description: string;
  customerName: string;
  phone: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onDismiss: () => void;
}): Promise<void> {
  await loadRazorpayCheckoutScript();
  if (!window.Razorpay) {
    throw new Error('Razorpay भुगतान गेटवे तैयार नहीं हो सका।');
  }
  const rzp = new window.Razorpay({
    key: options.order.keyId,
    amount: options.order.amountPaise,
    currency: options.order.currency,
    name: options.shopName,
    description: options.description.slice(0, 120),
    order_id: options.order.orderId,
    prefill: {
      name: options.customerName,
      contact: options.phone,
    },
    theme: {
      color: '#0a2240',
    },
    modal: {
      ondismiss: options.onDismiss,
    },
    handler: options.onSuccess,
  });

  rzp.on('payment.failed', (resp) => {
    options.onFailure(
      resp?.error?.description || 'भुगतान पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।'
    );
  });

  rzp.open();
}
