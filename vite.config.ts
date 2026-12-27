import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

import { gatewayDev } from './server/gateway-dev';

/** Tells the service worker (src/sw.ts) which files make up the site, so all of them are kept for opening it offline. */
function shellList(): Plugin {
  return {
    name: 'shell-list',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const worker = Object.values(bundle).find((file) => file.type === 'chunk' && file.name === 'sw');
      if (worker?.type !== 'chunk') throw new Error('sw.ts was not built');
      const files = Object.keys(bundle).filter((file) => file !== worker.fileName && !file.endsWith('.map') && !file.endsWith('.html'));
      const shell = ['/', ...files.map((file) => `/${file}`), '/theme.js', '/favicon.svg', '/icon-192.png', '/manifest.webmanifest'];
      worker.code = worker.code.replace('__SHELL__', JSON.stringify(shell));
      // The built files are named by their content; the page and what stands beside it are not, so they are counted in here.
      const content = createHash('sha256');
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('index.html was not built before the service worker');
      content.update(page.source);
      for (const file of ['theme.js', 'favicon.svg', 'icon-192.png', 'manifest.webmanifest']) content.update(readFileSync(path.join('public', file)));
      worker.code = worker.code.replace('__CONTENT__', JSON.stringify(content.digest('hex').slice(0, 12)));
    },
  };
}

export default defineConfig({
  plugins: [react(), gatewayDev(), shellList()],
  resolve: { alias: { '@': path.join(import.meta.dirname, 'src') } },
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '') },
  build: {
    target: ['chrome120', 'safari17', 'firefox125'],
    rollupOptions: {
      input: { main: 'index.html', sw: 'src/sw.ts' },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        // The libraries apart from the site's own code, so a new version of the site brings only what changed.
        codeSplitting: { groups: [{ name: 'libraries', test: /node_modules/ }] },
      },
    },
  },
  server: { port: 5180, strictPort: true },
});
