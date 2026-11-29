import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo ejecuta las funciones de /api igual que Vercel (sin necesidad de `vercel dev`).
function apiDev() {
  return {
    name: 'api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next();
        const name = req.url.slice(5).split('?')[0].replace(/\/$/, '');
        if (!/^[a-z]+$/.test(name) || !fs.existsSync(path.resolve('api', `${name}.js`))) {
          res.statusCode = 404;
          return res.end(JSON.stringify({ error: 'No encontrado' }));
        }
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          await mod.default(req, res);
        } catch (e) {
          console.error(e);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), apiDev()],
    build: { chunkSizeWarningLimit: 1500 },
  };
});
