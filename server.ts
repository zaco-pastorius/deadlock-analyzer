import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPSTREAM_BASE = 'https://api.deadlock-api.com';
const MAX_CACHE_ENTRIES = 450;

interface CacheEntry {
  status: number;
  contentType: string;
  body: string;
  expiresAt: number;
}

const apiCache = new Map<string, CacheEntry>();

function getCacheTtlMs(upstreamPath: string): number {
  if (upstreamPath.startsWith('/v1/assets/')) return 6 * 60 * 60 * 1000;
  if (upstreamPath.startsWith('/v1/matches/')) return 30 * 60 * 1000;
  if (upstreamPath.startsWith('/v1/analytics/')) return 15 * 60 * 1000;
  if (upstreamPath.startsWith('/v1/players/')) return 2 * 60 * 1000;
  return 60 * 1000;
}

function setBoundedCache(key: string, entry: CacheEntry): void {
  if (apiCache.has(key)) {
    apiCache.delete(key);
  }
  apiCache.set(key, entry);
  while (apiCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey === undefined) break;
    apiCache.delete(oldestKey);
  }
}

function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function applyDynamicShareMeta(html: string, req: Request): string {
  const matchParam = typeof req.query.match === 'string' ? req.query.match.replace(/\D/g, '') : '';
  const accountParam = typeof req.query.account === 'string' ? req.query.account.replace(/\D/g, '') : '';

  if (!matchParam && !accountParam) {
    return html;
  }

  const title = matchParam
    ? `Match ${matchParam} 診断レポート | DLAZ - Deadlock Analyzer`
    : `Player ID ${accountParam} 戦績診断 | DLAZ - Deadlock Analyzer`;
  const desc = matchParam
    ? `Match ID ${matchParam} の全12人スコアボード、時間帯別の構成有利度、ビルド適正度・購入順タイムライン、敵ビルド対策を確認できます。`
    : `Steam Account ID ${accountParam} の直近戦績とロール別パフォーマンス診断、ビルド適正度を自動分析します。`;

  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(desc);

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    );
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Cached reverse-proxy for Deadlock API (/api/deadlock/v1/...)
  app.use('/api/deadlock', async (req: Request, res: Response) => {
    if (req.method !== 'GET') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }
    const subPath = req.url || '/';
    if (!subPath.startsWith('/v1/')) {
      res.status(400).json({ error: 'Invalid Deadlock API path' });
      return;
    }

    const now = Date.now();
    const cached = apiCache.get(subPath);
    if (cached && cached.expiresAt > now) {
      res.setHeader('X-Deadlock-Cache', 'HIT');
      res.setHeader('Content-Type', cached.contentType);
      res.status(cached.status).send(cached.body);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const upstreamRes = await fetch(`${UPSTREAM_BASE}${subPath}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });
      const body = await upstreamRes.text();
      const contentType = upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8';

      if (upstreamRes.status === 200) {
        setBoundedCache(subPath, {
          status: 200,
          contentType,
          body,
          expiresAt: now + getCacheTtlMs(subPath),
        });
      }

      res.setHeader('X-Deadlock-Cache', 'MISS');
      res.setHeader('Content-Type', contentType);
      res.status(upstreamRes.status).send(body);
    } catch (err) {
      if (cached) {
        // Stale-while-error fallback when upstream temporarily fails
        res.setHeader('X-Deadlock-Cache', 'STALE');
        res.setHeader('Content-Type', cached.contentType);
        res.status(cached.status).send(cached.body);
        return;
      }
      const message = err instanceof Error ? err.message : 'Upstream fetch failed';
      res.status(502).json({ error: message });
    } finally {
      clearTimeout(timer);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next: NextFunction) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf-8');
        const transformed = await vite.transformIndexHtml(url, applyDynamicShareMeta(rawHtml, req));
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      const distIndex = path.resolve(distDir, 'index.html');
      if (!fs.existsSync(distIndex)) {
        res.status(404).send('Build output not found. Run npm run build first.');
        return;
      }
      const rawHtml = fs.readFileSync(distIndex, 'utf-8');
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(applyDynamicShareMeta(rawHtml, req));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Deadlock Analyzer server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
