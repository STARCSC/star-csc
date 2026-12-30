import type { IncomingMessage, ServerResponse } from 'http';
import { isRazorpayConfigured } from '../../server/razorpay';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }
  sendJson(res, 200, { configured: isRazorpayConfigured() });
}
