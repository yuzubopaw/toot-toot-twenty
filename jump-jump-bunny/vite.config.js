import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { productionCsp } from '../shared/cspPlugin.js';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  base: './',
  server: {
    host: true,
    port: 5174,
    allowedHosts: true,
    // The games import from ../shared.
    fs: { allow: [path.join(root, '..')] },
  },
  plugins: [productionCsp()],
});
