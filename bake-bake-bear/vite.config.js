import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { productionCsp } from '../shared/cspPlugin.js';

const root = path.dirname(fileURLToPath(import.meta.url));

/** The shared plugin, without a second copy of the rule that index.html already has. */
function csp() {
  const plugin = productionCsp();
  const addRule = plugin.transformIndexHtml;
  return {
    ...plugin,
    transformIndexHtml: (html, ctx) => (html.includes('Content-Security-Policy') ? [] : addRule(html, ctx)),
  };
}

/** `--outDir dist/bbb` means the suite's `dist`, from wherever Vite counts paths. */
function outDirFromSuite() {
  return {
    name: 'out-dir-from-suite',
    config: ({ build }) => (build?.outDir ? { build: { outDir: path.resolve(root, '..', build.outDir) } } : undefined),
  };
}

export default defineConfig({
  root,
  base: './',
  server: {
    host: true,
    port: 5176,
    allowedHosts: true,
    // The games import from ../shared.
    fs: { allow: [path.join(root, '..')] },
  },
  plugins: [csp(), outDirFromSuite()],
});
