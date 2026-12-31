const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

/** Vite plugin: built pages may load nothing from other sites. Not used by the dev server. */
export function productionCsp() {
  return {
    name: 'production-csp',
    transformIndexHtml(_html, ctx) {
      if (ctx.server) return [];
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }];
    },
  };
}
