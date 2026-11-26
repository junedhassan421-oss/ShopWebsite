import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from '../server.ts';

export default function handler(
  req: IncomingMessage & { url?: string; originalUrl?: string },
  res: ServerResponse
) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const vercelPath = parsed.searchParams.get('__vercel_path');

  if (vercelPath !== null) {
    parsed.searchParams.delete('__vercel_path');
    const cleanPath = vercelPath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    const normalizedUrl = `/api${cleanPath ? `/${cleanPath}` : ''}${qs ? `?${qs}` : ''}`;
    req.url = normalizedUrl;
    req.originalUrl = normalizedUrl;
  } else if (rawUrl.startsWith('/api/index')) {
    const trimmed = rawUrl.replace(/^\/api\/index/, '/api') || '/api';
    req.url = trimmed;
    req.originalUrl = trimmed;
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
