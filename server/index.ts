import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { loadConfig, type ServerConfig } from './config.js';
import { GeminiService } from './services/geminiService.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAiRouter } from './routes/aiRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options?: { config?: ServerConfig; geminiService?: GeminiService }) {
  const config = options?.config ?? loadConfig();
  const gemini = options?.geminiService ?? new GeminiService({ config });
  const rateLimiter = createRateLimiter({
    maxRequests: config.aiRateLimitMax,
    windowMs: config.aiRateLimitWindowMs,
  });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(
    cors({
      origin: config.nodeEnv === 'production' ? false : config.corsOrigin,
      methods: ['GET', 'POST'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createAiRouter(gemini, rateLimiter));

  // Unknown API routes return structured JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint API tidak ditemukan.',
      },
    });
  });

  // Serve built Vite frontend in standalone production server (Vercel serves dist/ via CDN)
  if (!process.env.VERCEL) {
    const distPath = path.resolve(__dirname, '..', 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use(errorHandler);
  return app;
}

const isDirectExecution =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  const config = loadConfig();
  const app = createApp({ config });
  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[Lentera Biru Press AI] Server berjalan di http://0.0.0.0:${config.port} | Model: ${config.geminiModel} | Gemini API Key: ${config.geminiApiKey ? 'TERPASANG' : 'BELUM DIKONFIGURASI (.env)'}`,
    );
  });
}
