import type { IncomingMessage, ServerResponse } from 'http';
import { verifyRazorpayWebhookSignature } from '../../server/razorpay';

export const config = {
  api: {
    bodyParser: false,
  },
};

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 256 * 1024) {
      sendJson(res, 413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
      return;
    }
    chunks.push(buf);
  }
  const rawBody = Buffer.concat(chunks);
  const sigHeader = String(req.headers['x-razorpay-signature'] || '');
  if (!verifyRazorpayWebhookSignature(rawBody, sigHeader)) {
    sendJson(res, 401, { ok: false, error: 'INVALID_WEBHOOK_SIGNATURE' });
    return;
  }
  sendJson(res, 200, { ok: true });
}
