import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import contactHandler from './api/contact.ts';
import consultationHandler from './api/consultation.ts';
import dealerHandler from './api/dealer.ts';
import careersHandler from './api/careers.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON & Urlencoded Body Parsers (multipart/form-data is handled inside api/careers.ts)
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Mount the four Resend API routes
  app.all('/api/contact', (req, res) => contactHandler(req as any, res as any));
  app.all('/api/consultation', (req, res) => consultationHandler(req as any, res as any));
  app.all('/api/dealer', (req, res) => dealerHandler(req as any, res as any));
  app.all('/api/careers', (req, res) => careersHandler(req as any, res as any));

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
