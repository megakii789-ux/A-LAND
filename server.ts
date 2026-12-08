import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';

export function createApiApp() {
  const app = express();

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      mode: 'local-first',
      remoteRelayEnabled: false,
      cloudSyncEnabled: false,
      timestamp: new Date().toISOString(),
    });
  });

  app.all('/api/*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({
      success: false,
      error: 'API_NOT_FOUND',
      mode: 'local-first',
      remoteRelayEnabled: false,
      cloudSyncEnabled: false,
      message: '晴雨小岛为纯本地优先应用，未提供该云端接口。',
      data: null,
    });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const PORT = Number(process.env.PORT) || 3000;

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
    console.log(`Server running in local-first mode on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
