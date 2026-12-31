/** Plays recorded voice clips one after another, with no gap, through WebAudio. */

/** Decoded clips kept in memory; a second of voice is about 0.2 MB. */
const KEEP = 120;
/** A line that had to wait longer than this for sound to be allowed is stale. */
const WAIT_FOR_SOUND_MS = 1500;
const FADE_S = 0.01;

/** The bank is one folder up when a game is served from its place in the suite. */
export function voiceBaseUrl(pathname = '') {
  return /\/(ttt|jjb|oic|bbb)(\/|$)/.test(pathname) ? '../voice/' : './voice/';
}

/**
 * `getAudio()` gives `{ ctx, out }`, or null where there is no WebAudio.
 * Only one line plays at a time unless it is queued behind the last one.
 */
export function createClipPlayer({ win = globalThis, getAudio = () => null, isOn = () => true } = {}) {
  const buffers = new Map();
  /** Lines playing or about to play: `{ ctx, gain, nodes }`. */
  let lines = [];
  /** Goes up on every stop, so work that was still loading knows it is too late. */
  let turn = 0;
  let freeAt = 0;
  let tail = Promise.resolve();

  async function fetchClip(ctx, id) {
    const response = await win.fetch(`${voiceBaseUrl(win.location?.pathname)}${id}.mp3`);
    if (!response.ok) throw new Error(`no voice clip ${id}`);
    const data = await response.arrayBuffer();
    // Older Safari has only the callback form.
    return new Promise((resolve, reject) => {
      ctx.decodeAudioData(data, resolve, reject)?.catch?.(reject);
    });
  }

  function load(ctx, id) {
    const buffer = buffers.get(id) || fetchClip(ctx, id);
    buffers.delete(id);
    buffers.set(id, buffer);
    buffer.catch(() => {
      if (buffers.get(id) === buffer) buffers.delete(id);
    });
    if (buffers.size > KEEP) buffers.delete(buffers.keys().next().value);
    return buffer;
  }

  /** True once the context runs. Browsers hold it back until the first tap. */
  async function running(ctx) {
    if (ctx.state === 'running' || !ctx.state) return true;
    let timer = 0;
    const tooLate = new Promise((resolve) => {
      timer = setTimeout(resolve, WAIT_FOR_SOUND_MS);
    });
    await Promise.race([Promise.resolve(ctx.resume?.()).catch(() => {}), tooLate]);
    clearTimeout(timer);
    return ctx.state === 'running';
  }

  function schedule({ ctx, out }, clips, onEnd) {
    const gain = ctx.createGain();
    gain.connect(out);
    let at = Math.max(ctx.currentTime + 0.01, freeAt);
    const nodes = clips.map((buffer) => {
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(gain);
      node.start(at);
      at += buffer.duration;
      return node;
    });
    freeAt = at;
    const line = { ctx, gain, nodes };
    lines.push(line);
    nodes[nodes.length - 1].onended = () => {
      gain.disconnect();
      lines = lines.filter((other) => other !== line);
      onEnd?.();
    };
  }

  function stop() {
    turn += 1;
    freeAt = 0;
    tail = Promise.resolve();
    const old = lines;
    lines = [];
    for (const { ctx, gain, nodes } of old) {
      const now = ctx.currentTime;
      // A few milliseconds of fade, because a cut wave clicks.
      gain.gain.setValueAtTime(1, now);
      gain.gain.linearRampToValueAtTime(0, now + FADE_S);
      nodes[nodes.length - 1].onended = null;
      nodes[0].onended = () => gain.disconnect();
      for (const node of nodes) node.stop(now + FADE_S);
    }
  }

  return {
    ready: () => Boolean(win.fetch && getAudio()),
    /**
     * `onEnd` runs when the line was heard to its end, never after a stop.
     * `onFail` runs instead when a clip is missing, before anything is heard.
     */
    play(ids, { queue = false, onEnd, onFail } = {}) {
      if (!queue) stop();
      const mine = turn;
      const audio = getAudio();
      const loading = Promise.all(ids.map((id) => load(audio.ctx, id)));
      loading.catch(() => {});
      tail = tail.then(async () => {
        try {
          const clips = await loading;
          const allowed = await running(audio.ctx);
          if (allowed && mine === turn && isOn()) schedule(audio, clips, onEnd);
        } catch {
          if (mine === turn) onFail?.();
        }
      });
    },
    preload(ids) {
      const audio = getAudio();
      if (audio && win.fetch) for (const id of ids) load(audio.ctx, id).catch(() => {});
    },
    stop,
  };
}
