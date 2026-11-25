import serverless from 'serverless-http';
import { app } from '../../server.ts';

const serverlessApp = serverless(app, {
  binary: ['image/*', 'video/*', 'application/octet-stream'],
  request: (req: { url?: string }) => {
    if (typeof req.url === 'string' && req.url.startsWith('/.netlify/functions/api')) {
      req.url = req.url.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
    }
  },
});

export const handler = async (event: Record<string, unknown>, context: Record<string, unknown>) => {
  const normalizedEvent = { ...event };
  if (
    typeof normalizedEvent.path === 'string' &&
    normalizedEvent.path.startsWith('/.netlify/functions/api')
  ) {
    normalizedEvent.path =
      normalizedEvent.path.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
  }
  if (typeof normalizedEvent.rawUrl === 'string') {
    normalizedEvent.rawUrl = normalizedEvent.rawUrl.replace(
      '/.netlify/functions/api',
      '/api'
    );
  }
  return serverlessApp(normalizedEvent, context);
};
