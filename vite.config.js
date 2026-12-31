import { defineConfig } from 'vite';
import { productionCsp } from './shared/cspPlugin.js';

export default defineConfig({
  base: './',
  server: {
    host: true,
    allowedHosts: true,
  },
  plugins: [productionCsp()],
});
