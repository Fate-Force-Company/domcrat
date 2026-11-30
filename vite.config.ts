import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_ROOT_ASSETS = new Set<string>([
  'domkrat.glb',
  'Protocol.pdf',
  ...Array.from({ length: 23 }, (_, i) => `${i + 1}.png`),
]);

const MIME_TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
};

function serveRootAssetsPlugin(): Plugin {
  return {
    name: 'serve-root-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next();
        const cleanPath = req.url.split('?')[0].replace(/^\/+/, '');
        if (!ALLOWED_ROOT_ASSETS.has(cleanPath)) return next();

        const filePath = path.resolve(process.cwd(), cleanPath);
        if (!fs.existsSync(filePath)) return next();

        const ext = path.extname(cleanPath);
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), serveRootAssetsPlugin()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    target: 'es2022',
  },
});
