import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

const VOICE_BANK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'voice-bank');

/** Dev server only: `/voice/<id>.mp3` comes straight from `shared/voice-bank/`. */
export async function serveVoiceClip(req, res, next) {
  const [, clip] = /^\/voice\/([^?#]*)/.exec(req.url || '') || [];
  if (clip === undefined) {
    next();
    return;
  }
  try {
    if (!/^[a-z0-9_]+\.mp3$/.test(clip)) throw new Error('not a clip name');
    const body = await readFile(path.join(VOICE_BANK, clip));
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', body.length);
    res.end(body);
  } catch {
    // A plain 404; otherwise Vite would answer with the game's page.
    res.statusCode = 404;
    res.end();
  }
}

/**
 * Vite plugin: built pages may load nothing from other sites. The dev server
 * has no such rule, but serves the recorded voice, which a build finds in `voice/`.
 */
export function productionCsp() {
  return {
    name: 'production-csp',
    configureServer(server) {
      server.middlewares.use(serveVoiceClip);
    },
    transformIndexHtml(_html, ctx) {
      if (ctx.server) return [];
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }];
    },
  };
}
