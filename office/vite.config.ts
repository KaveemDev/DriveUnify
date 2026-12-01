import fs from 'node:fs';
import path, { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { workspaceSourceAliases } from './bin/workspace-aliases.mjs';

const __filename = fileURLToPath(import.meta.url);

const __dirname = path.dirname(__filename);

// Resolve clean URLs (/editor, /history) to their .html files in `pnpm dev`
// and `vite preview` exactly like on Cloudflare Pages in production, where
// extensionless URLs auto-resolve and /dir 308-redirects to /dir/.
const cleanUrls = (publicDirName: string): Plugin => {
  const middlewareFor = (root: string) => {
    return (
      req: import('node:http').IncomingMessage,
      res: import('node:http').ServerResponse,
      next: () => void,
    ): void => {
      const [pathname, query] = (req.url ?? '/').split('?');
      // /docx/editor/<id>, /docx/present/<id>: the editor shell, id stays in the URL.
      if (/^\/(docx|xlsx|pptx|pdf)\/(editor|present)\/[^/]+\/?$/.test(pathname)) {
        req.url = `/editor.html${query ? `?${query}` : ''}`;
        return next();
      }
      if (pathname === '/' || pathname.includes('.')) return next();
      // Vite HTML entries at the project root (/editor -> editor.html) resolve
      // like the static pages under public/ do; Cloudflare Pages does the same.
      if (fs.existsSync(path.join(__dirname, `${pathname}.html`))) {
        req.url = `${pathname}.html${query ? `?${query}` : ''}`;
        return next();
      }
      if (!pathname.endsWith('/') && fs.existsSync(path.join(root, pathname, 'index.html'))) {
        // directory URL without slash: redirect like Cloudflare Pages does
        res.writeHead(308, { Location: `${pathname}/${query ? `?${query}` : ''}` });
        res.end();
        return;
      }
      const candidate = pathname.endsWith('/') ? `${pathname}index.html` : `${pathname}.html`;
      if (fs.existsSync(path.join(root, candidate))) req.url = candidate + (query ? `?${query}` : '');
      next();
    };
  };
  return {
    name: 'clean-urls',
    configureServer(server) {
      server.middlewares.use(middlewareFor(path.join(__dirname, publicDirName)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(middlewareFor(path.join(__dirname, path.basename(server.config.build.outDir))));
    },
  };
};

// Vite's static handler returns 304 before applying configured headers.
// Set isolation policy before that handler so revalidated Worker responses
// retain the same policy as their initial 200 response (required by WebKit).
const localIsolationHeaders = (): Plugin => {
  const middleware = (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void,
  ): void => {
    if ((req.url ?? '').split('?')[0] === '/build-identity.json') res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    next();
  };
  return {
    name: 'local-isolation-headers',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
};

// The x2t WASM is stored as brotli bytes under its plain `.wasm` name, so the
// browser decodes it at the network layer and `instantiateStreaming` can
// compile it straight off the response (see public/_headers for why). Vite
// serves public/ and dist/ as plain files and would hand over the compressed
// bytes unlabelled, so dev and preview need the same declaration Cloudflare
// Pages and static-web-server get from their own config.
const BROTLI_ASSETS = ['/sdkjs/common/wasm/x2t/x2t.wasm.br'];

const precompressedAssets = (): Plugin => {
  const middleware = (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void,
  ): void => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (BROTLI_ASSETS.includes(pathname)) {
      // Content-Encoding only: the loader labels the response
      // application/wasm itself, and a compressible Content-Type is exactly
      // what makes wrangler re-compress the file (see public/_headers).
      res.setHeader('Content-Encoding', 'br');
    }
    next();
  };
  return {
    name: 'precompressed-assets',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
};

// The same legal notices must be available in dev and static hosting.
const legalNotices = (): Plugin => {
  const run = () => {
    for (const name of ['LICENSE', 'NOTICE']) {
      fs.copyFileSync(path.join(__dirname, name), path.join(__dirname, 'public', name));
    }
  };
  return { name: 'legal-notices', buildStart: run, configureServer: run };
};

export default defineConfig(({ command }) => {
  const publicDirName = 'public';

  return {
    base: '/office-engine/',
    publicDir: publicDirName,
    server: {
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    },
    preview: {
      headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    },
    build: {
      outDir: '../dashboard/public/office-engine',
      emptyOutDir: true,
      manifest: true,
      // Three HTML entries: / (static home page, no editor bundle), /editor (the
      // app) and /history (the local library, which reads IndexedDB metadata
      // and never loads the editor stack).
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          editor: resolve(__dirname, 'editor.html'),
          history: resolve(__dirname, 'history.html'),
        },
      },
    },
    plugins: [localIsolationHeaders(), legalNotices(), precompressedAssets(), cleanUrls(publicDirName)],
    resolve: {
      // One wildcard, matching tsconfig's `"@/*": ["./*"]`, so `@/lib/x`
      // resolves the same way for tsc and for the bundler. The five
      // directory-specific aliases that used to live here pointed at
      // `store/` and `assets/`, which do not exist in this repo.
      alias: [{ find: '@', replacement: __dirname }, ...(command === 'serve' ? workspaceSourceAliases(__dirname) : [])],
      extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json'],
    },
  };
});
