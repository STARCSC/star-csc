import type { IncomingMessage, ServerResponse } from 'http';
import { RazorpayServiceError, verifyRazorpayPayment } from '../../server/razorpay';

interface ReqWithBody extends IncomingMessage {
  body?: unknown;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function parseJsonBody(req: ReqWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 64 * 1024) {
      throw new RazorpayServiceError(413, 'PAYLOAD_TOO_LARGE', 'अनुरोध डेटा बहुत बड़ा है।');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

export default async function handler(req: ReqWithBody, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }
  try {
    const body = await parseJsonBody(req);
    const result = await verifyRazorpayPayment(body);
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof RazorpayServiceError) {
      sendJson(res, err.statusCode, { error: err.code, message: err.message });
      return;
    }
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'INVALID_JSON', message: 'अमान्य JSON अनुरोध।' });
      return;
    }
    console.error('Razorpay verify-payment error:', err);
    sendJson(res, 500, {
      error: 'INTERNAL_ERROR',
      message: 'भुगतान सत्यापन में अस्थायी समस्या आई। कृपया पुनः प्रयास करें।',
    });
  }
}
