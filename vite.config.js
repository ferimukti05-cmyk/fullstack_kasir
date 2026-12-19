import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

function enhanceResponse(res) {
  if (!res.status) {
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
  }
  if (!res.json) {
    res.json = (data) => {
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(data));
      return res;
    };
  }
  if (!res.send) {
    res.send = (data) => {
      if (typeof data === 'object' && data !== null && !Buffer.isBuffer(data)) {
        return res.json(data);
      }
      res.end(data);
      return res;
    };
  }
  return res;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function resolveApiFile(apiRoot, pathname) {
  const cleanPath = pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const segments = cleanPath ? cleanPath.split('/').filter(Boolean) : [];

  const exactCandidates = [
    path.join(apiRoot, ...segments) + '.js',
    path.join(apiRoot, ...segments, 'index.js'),
  ];
  for (const file of exactCandidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      return { file, params: {} };
    }
  }

  // Match dynamic [param].js segments
  if (segments.length >= 2) {
    const lastSegment = segments[segments.length - 1];
    const dir = path.join(apiRoot, ...segments.slice(0, -1));
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      const files = fs.readdirSync(dir);
      const dynamicFile = files.find((f) => /^\[.+\]\.js$/.test(f));
      if (dynamicFile) {
        const paramName = dynamicFile.slice(1, -4);
        return {
          file: path.join(dir, dynamicFile),
          params: { [paramName]: decodeURIComponent(lastSegment) },
        };
      }
    }
  }

  return null;
}

function vercelApiDevPlugin() {
  return {
    name: 'vercel-api-dev',
    configureServer(server) {
      const apiRoot = path.resolve(process.cwd(), 'api');
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const match = resolveApiFile(apiRoot, urlObj.pathname);
        if (!match) {
          enhanceResponse(res);
          return res.status(404).json({ error: 'API route tidak ditemukan.' });
        }

        try {
          enhanceResponse(res);

          const query = Object.fromEntries(urlObj.searchParams.entries());
          req.query = { ...query, ...match.params };

          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '')) {
            const raw = await readRawBody(req);
            const contentType = req.headers['content-type'] || '';
            if (contentType.includes('application/json') && raw.length > 0) {
              try {
                req.body = JSON.parse(raw.toString('utf-8'));
              } catch {
                return res.status(400).json({ error: 'Format JSON tidak valid.' });
              }
            } else {
              req.body = raw.length > 0 ? raw.toString('utf-8') : {};
            }
          } else {
            req.body = {};
          }

          // Cache-busting query so edits to /api take effect immediately in dev
          const fileUrl = `${pathToFileURL(match.file).href}?t=${Date.now()}`;
          const mod = await import(fileUrl);
          if (typeof mod.default !== 'function') {
            return res.status(500).json({ error: 'Handler API tidak valid.' });
          }

          await mod.default(req, res);
        } catch (err) {
          console.error('[API Dev Error]', err);
          if (!res.headersSent) {
            res.status(500).json({ error: err?.message || 'Internal Server Error' });
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelApiDevPlugin()],
  server: {
    port: 5173,
  },
});
