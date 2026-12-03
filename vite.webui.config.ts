import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

/**
 * Dedicated production build config that outputs the exact 18-tab React Studio UI
 * into public/local-webui/ (excluding user upload attachments under public/assets/aistudio)
 * so downloadWindowsOfflineStudioZip() bundles the identical preview UI into WebUI/dist/.
 */
export default defineConfig(() => {
  const outDir = path.resolve(import.meta.dirname, 'public/local-webui');

  return {
    publicDir: false as const,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'stub-pwa-register',
        resolveId(id: string) {
          if (id === 'virtual:pwa-register') {
            return '\0virtual:pwa-register';
          }
          return null;
        },
        load(id: string) {
          if (id === '\0virtual:pwa-register') {
            return 'export function registerSW() { return () => Promise.resolve(); }';
          }
          return null;
        },
      },
      {
        name: 'generate-local-webui-manifest',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error || !fs.existsSync(outDir)) return;

          // Copy small standalone PWA/favicon assets into public/local-webui/
          const rootPublic = path.resolve(import.meta.dirname, 'public');
          const iconFiles = [
            'icon.svg',
            'apple-touch-icon.png',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'pwa-maskable-512x512.png',
          ];
          for (const fname of iconFiles) {
            const src = path.join(rootPublic, fname);
            if (fs.existsSync(src)) {
              fs.copyFileSync(src, path.join(outDir, fname));
            }
          }

          // Collect relative paths of all built files for the ZIP packager
          const collected: string[] = [];
          const walk = (dir: string) => {
            for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                walk(full);
              } else if (entry.name !== 'webui-manifest.json') {
                collected.push(path.relative(outDir, full).replace(/\\/g, '/'));
              }
            }
          };
          walk(outDir);

          fs.writeFileSync(
            path.join(outDir, 'webui-manifest.json'),
            JSON.stringify({version: '2.5.2', files: collected.sort()}, null, 2),
            'utf-8'
          );
        },
      },
    ],
    build: {
      outDir,
      emptyOutDir: true,
      chunkSizeWarningLimit: 2500,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
  };
});
