import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

function updateServiceWorker() {
  const assetUrls = readdirSync('dist/assets').map((filename) => '/assets/' + filename);
  const serializedAssets = assetUrls.map((url) => JSON.stringify(url)).join(',');
  const serviceWorkerPath = 'dist/sw.js';
  const serviceWorkerSource = readFileSync(serviceWorkerPath, 'utf8');
  const cacheName = "'trainings-" + Date.now() + "'";
  const updatedSource = serviceWorkerSource
    .replace("'trainings-v1'", cacheName)
    .replace("'/icon.svg'", "'/icon.svg'," + serializedAssets);
  writeFileSync(serviceWorkerPath, updatedSource);
}

export default defineConfig({
  server: { host: '0.0.0.0', proxy: { '/api': 'http://127.0.0.1:8000' } },
  plugins: [
    {
      name: 'precache',
      closeBundle: updateServiceWorker,
    },
  ],
});
