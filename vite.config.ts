import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const PRODUCTION_CSP =
  "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; object-src 'none'; base-uri 'self'; form-action 'none';";

export default defineConfig(() => {
  return {
    base: './',
    publicDir: false as const,
    plugins: [
      react(),
      tailwindcss(),
      // Inject strict Content-Security-Policy strictly into production dist/index.html
      // so local Vite dev server preview remains unaffected.
      {
        name: 'inject-production-csp',
        apply: 'build' as const,
        transformIndexHtml(html: string) {
          return html.replace(
            '<head>',
            `<head>\n    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`,
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Copies root-level static files in public/ (e.g., Google Search Console
      // verification HTML, robots.txt, sitemap.xml, manifest.json, afsw-logo.webp)
      // into dist/ and serves them in dev mode while keeping publicDir: false
      // so subdirectories under public/assets/ are excluded.
      {
        name: 'copy-public-root-files',
        configureServer(server) {
          const publicRoot = path.resolve(__dirname, 'public');
          const mimeTypes: Record<string, string> = {
            '.js': 'application/javascript; charset=utf-8',
            '.json': 'application/manifest+json; charset=utf-8',
            '.png': 'image/png',
            '.webp': 'image/webp',
            '.txt': 'text/plain; charset=utf-8',
            '.xml': 'application/xml; charset=utf-8',
            '.html': 'text/html; charset=utf-8',
          };
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url ?? '').split('?')[0];
            if (!urlPath || urlPath === '/' || urlPath.slice(1).includes('/')) {
              return next();
            }
            const fileName = path.basename(urlPath);
            const fullPath = path.join(publicRoot, fileName);
            if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
              const ext = path.extname(fileName).toLowerCase();
              res.setHeader(
                'Content-Type',
                mimeTypes[ext] ?? 'application/octet-stream',
              );
              res.end(fs.readFileSync(fullPath));
              return;
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const publicRoot = path.resolve(__dirname, 'public');
          if (fs.existsSync(distDir) && fs.existsSync(publicRoot)) {
            for (const entry of fs.readdirSync(publicRoot, {withFileTypes: true})) {
              if (entry.isFile()) {
                fs.copyFileSync(
                  path.join(publicRoot, entry.name),
                  path.join(distDir, entry.name),
                );
              }
            }
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 3000,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
