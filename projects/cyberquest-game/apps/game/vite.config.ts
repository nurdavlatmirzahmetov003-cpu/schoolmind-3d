import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
import type { Plugin } from 'vite';

/** dev only: POST /__dev/shot {name, data: dataURL} saves a game frame to docs/<name>.jpg (reliable screenshots for reports) */
const devShots = (): Plugin => ({
  name: 'cq-dev-shots', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__dev/shot', (req, res) => {
      let body = ''; req.on('data', c => (body += c)); req.on('end', () => {
        try {
          const { name, data } = JSON.parse(body);
          if (!/^[a-z0-9][a-z0-9/_-]{0,80}$/i.test(name) || name.includes('..')) throw new Error('bad name');
          const file = resolve(__dirname, '../../docs', name + (String(data).startsWith('data:image/png') ? '.png' : '.jpg'));
          fs.mkdirSync(resolve(file, '..'), { recursive: true });
          fs.writeFileSync(file, Buffer.from(String(data).split(',')[1], 'base64'));
          res.end(JSON.stringify({ ok: true, file }));
        } catch (e) { res.statusCode = 400; res.end(String(e)); }
      });
    });
  },
});

// Runtime assets live in the repository-level /public so tools and the server share them.
export default defineConfig({
  base: './',
  publicDir: '../../public',
  plugins: [react(), tailwindcss(), devShots()],
  resolve: { alias: { '@content': resolve(__dirname, '../../content') } },
  server: {
    host: '127.0.0.1', port: 5180, fs: { allow: ['../..'] },
    proxy: {
      '/api': { target: 'http://127.0.0.1:5190', changeOrigin: false },
      // v55: the shared world lives on the site server (tools/serve-site.mjs, port 8787); /__site/* reaches its API so a
      // dev tab can sign in with a site account (the cookie then belongs to this dev origin and opens /world)
      '/world': { target: 'ws://127.0.0.1:8787', ws: true, changeOrigin: false },
      '/__site': { target: 'http://127.0.0.1:8787', changeOrigin: false, rewrite: p => p.replace(/^\/__site/, '') },
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
    copyPublicDir: false, // models are served from /public in dev; packaging of assets is handled in M12
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), animLab: resolve(__dirname, 'anim-lab.html') } },
  },
});
