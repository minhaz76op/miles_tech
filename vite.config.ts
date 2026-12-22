import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

function bdProductFetcherDevPlugin(): Plugin {
  return {
    name: 'miles-tech-bd-product-fetcher-dev',
    configureServer(server) {
      server.middlewares.use('/api/fetch-bd-product', async (req, res) => {
        try {
          const reqUrl = new URL(req.url || '/', 'http://localhost');
          let targetUrl = reqUrl.searchParams.get('url') || '';

          if (req.method === 'POST') {
            const chunks: Buffer[] = [];
            for await (const chunk of req) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            try {
              const parsedBody = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                url?: string;
              };
              targetUrl = parsedBody.url || targetUrl;
            } catch {
              // Ignore malformed JSON
            }
          }

          const { fetchBdProductMetadata } = await import(
            './api/fetch-bd-product.js'
          );
          const result = await fetchBdProductMetadata(targetUrl);
          res.statusCode = result.status || (result.ok ? 200 : 400);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : 'Unexpected dev proxy error while fetching URL.',
            })
          );
        }
      });

      server.middlewares.use('/api/fetch-qcy-earbuds', async (_req, res) => {
        try {
          const { fetchOfficialQcyEarbuds } = await import(
            './api/fetch-qcy-earbuds.js'
          );
          const result = await fetchOfficialQcyEarbuds();
          res.statusCode = result.status || (result.ok ? 200 : 500);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : 'Unexpected dev proxy error while syncing QCY earbuds.',
            })
          );
        }
      });

      server.middlewares.use('/api/image-proxy', async (req, res) => {
        try {
          const reqUrl = new URL(req.url || '/', 'http://localhost');
          const targetUrl = reqUrl.searchParams.get('url') || '';
          const { fetchProxiedProductImage } = await import('./api/image-proxy.js');
          const result = await fetchProxiedProductImage(targetUrl);
          if (!result.ok || !result.buffer) {
            res.statusCode = result.status || 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: result.error }));
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', result.contentType || 'image/webp');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(result.buffer);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : 'Unexpected dev image proxy error.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), bdProductFetcherDevPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          icons: ['lucide-react'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
        },
      },
    },
  },
});
