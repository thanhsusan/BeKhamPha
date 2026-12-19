import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const versionPath = resolve(__dirname, '../version.json');
const meta = JSON.parse(readFileSync(versionPath, 'utf-8')) as {
  appVersionCode: number;
  appVersionName: string;
  webPatchVersion: number;
  repo: string;
};

export default defineConfig({
  plugins: [viteSingleFile()],
  define: {
    __APP_VERSION_CODE__: JSON.stringify(meta.appVersionCode),
    __APP_VERSION_NAME__: JSON.stringify(meta.appVersionName),
    __WEB_PATCH_VERSION__: JSON.stringify(meta.webPatchVersion),
    __GITHUB_REPO__: JSON.stringify(meta.repo),
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 10000,
    cssCodeSplit: false,
    outDir: 'dist',
    emptyOutDir: true,
  },
});
