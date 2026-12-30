import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  createRazorpayOrder,
  isRazorpayConfigured,
  RazorpayServiceError,
  verifyRazorpayPayment,
  verifyRazorpayWebhookSignature,
} from './server/razorpay.ts';

const PORT = Number(process.env.PORT) || 3000;

function sendRazorpayError(res: Response, err: unknown) {
  if (err instanceof RazorpayServiceError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  console.error('Razorpay server error:', err);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'भुगतान सर्वर में अस्थायी समस्या आई है। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).send('ok');
  });

  // Webhook route requires raw body for exact HMAC verification
  app.post(
    '/api/razorpay/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req: Request, res: Response) => {
      const signature = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
        res.status(401).json({ ok: false, error: 'INVALID_WEBHOOK_SIGNATURE' });
        return;
      }
      res.status(200).json({ ok: true });
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/razorpay/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ configured: isRazorpayConfigured() });
  });

  app.post('/api/razorpay/create-order', async (req: Request, res: Response) => {
    try {
      const order = await createRazorpayOrder(req.body || {});
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(order);
    } catch (err) {
      sendRazorpayError(res, err);
    }
  });

  app.post('/api/razorpay/verify-payment', async (req: Request, res: Response) => {
    try {
      const result = await verifyRazorpayPayment(req.body || {});
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(result);
    } catch (err) {
      sendRazorpayError(res, err);
    }
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
