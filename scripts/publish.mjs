import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, cp, mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const PAGES_REPO_URL = 'https://github.com/yuzubopaw/yuzubopaw.github.io.git';
const LIVE_BASE_URL = 'https://yuzubopaw.github.io/yuzubomath';
const CHROME_MAC =
  process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

function git(args, cwd = root) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim();
}

function runCmd(cmd, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
    child.on('error', reject);
  });
}

async function normalizeFileModes(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await normalizeFileModes(full);
    } else if (entry.isFile()) {
      await chmod(full, 0o644);
    }
  }
}

async function serveDirectory(baseDir) {
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(baseDir, urlPath);
      if (!filePath.startsWith(baseDir)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      let st = await stat(filePath).catch(() => null);
      if (st?.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        st = await stat(filePath).catch(() => null);
      }
      if (!st?.isFile()) {
        res.writeHead(404).end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const body = await readFile(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(body);
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, port };
}

async function extractEntryScript(htmlPath) {
  const html = await readFile(htmlPath, 'utf8');
  const match = html.match(/src="\.\/(assets\/index-[^"]+\.js)"/);
  return match ? match[1] : null;
}

async function verifyLiveDeployment() {
  const checks = [
    { url: `${LIVE_BASE_URL}/`, needle: "Yuzubo's Math World" },
    {
      url: `${LIVE_BASE_URL}/ttt/`,
      needle: await extractEntryScript(path.join(distDir, 'ttt/index.html')),
    },
    {
      url: `${LIVE_BASE_URL}/jjb/`,
      needle: await extractEntryScript(path.join(distDir, 'jjb/index.html')),
    },
    {
      url: `${LIVE_BASE_URL}/oic/`,
      needle: await extractEntryScript(path.join(distDir, 'oic/index.html')),
    },
    {
      url: `${LIVE_BASE_URL}/bbb/`,
      needle: await extractEntryScript(path.join(distDir, 'bbb/index.html')),
    },
  ];

  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    let allReady = true;
    for (const check of checks) {
      if (!check.needle) continue;
      const bustUrl = `${check.url}?t=${Date.now()}`;
      const res = await fetch(bustUrl, {
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      }).catch(() => null);
      if (!res || !res.ok) {
        allReady = false;
        break;
      }
      const text = await res.text();
      if (!text.includes(check.needle)) {
        allReady = false;
        break;
      }
    }
    if (allReady) return true;
    await new Promise((r) => setTimeout(r, 3000));
  }
  return false;
}

async function main() {
  const args = process.argv.slice(2);
  const skipVerifyLive = args.includes('--no-verify-live');
  const allowDirty = args.includes('--allow-dirty');
  const msgArgs = args.filter((a) => !a.startsWith('--'));
  const commitMessage = msgArgs.join(' ').trim();

  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (branch !== 'main') {
    throw new Error(
      `Current branch is '${branch}'. Merge or switch to 'main' before publishing so live releases always match main.`
    );
  }

  const dirty = git(['status', '--porcelain']);
  if (dirty && !commitMessage && !allowDirty) {
    throw new Error(
      `Working tree has uncommitted changes:\n${dirty}\n\nCommit first, or pass a commit summary:\n  sh ./publish.sh "Describe your update"`
    );
  }

  console.log('==> 1/5 Running unit tests, linter, and production build...');
  await runCmd('npm', ['test']);
  await runCmd('npm', ['run', 'lint']);
  await runCmd('npm', ['run', 'build']);

  const tmpBase = await mkdtemp(path.join(os.tmpdir(), 'yuzubomath-publish-'));
  const pagesDir = path.join(tmpBase, 'yuzubopaw.github.io');
  try {
    console.log('==> 2/5 Staging built site into yuzubopaw.github.io/yuzubomath...');
    await runCmd('git', ['clone', '--depth', '1', '--branch', 'main', PAGES_REPO_URL, pagesDir]);
    const targetDir = path.join(pagesDir, 'yuzubomath');
    await rm(targetDir, { recursive: true, force: true });
    await cp(distDir, targetDir, { recursive: true });
    await cp(path.join(targetDir, 'index.html'), path.join(targetDir, '404.html'));
    await normalizeFileModes(targetDir);

    if (existsSync(CHROME_MAC)) {
      console.log('==> 3/5 Running browser smoke test on /yuzubomath/ subpath...');
      const { server, port } = await serveDirectory(pagesDir);
      try {
        await runCmd('node', [
          'scripts/smoke-bundle.mjs',
          `http://127.0.0.1:${port}/yuzubomath/`,
        ]);
      } finally {
        server.close();
      }
    } else {
      console.log('==> 3/5 Skipping local Chrome smoke test (Chrome binary not found).');
    }

    console.log('==> 4/5 Pushing game source to yuzubopaw/toot-toot-twenty (main)...');
    if (dirty && commitMessage) {
      await runCmd('git', ['add', '-A']);
      await runCmd('git', ['commit', '-m', commitMessage]);
    }
    if (!allowDirty) {
      await runCmd('git', ['pull', '--rebase', 'origin', 'main']);
    }
    await runCmd('git', ['push', 'origin', 'main']);
    const headSha = git(['rev-parse', '--short', 'HEAD']);

    console.log('==> 5/5 Publishing yuzubomath/ to yuzubopaw/yuzubopaw.github.io (main)...');
    git(['add', '-A', 'yuzubomath'], pagesDir);
    const pagesDirty = git(['status', '--porcelain', 'yuzubomath'], pagesDir);
    if (pagesDirty) {
      await runCmd(
        'git',
        ['commit', '-m', `Publish yuzubomath from toot-toot-twenty@${headSha}`],
        pagesDir
      );
      await runCmd('git', ['pull', '--rebase', 'origin', 'main'], pagesDir);
      await runCmd('git', ['push', 'origin', 'main'], pagesDir);
    } else {
      console.log('yuzubomath/ bundle already matches live Pages main.');
    }
  } finally {
    await rm(tmpBase, { recursive: true, force: true });
  }

  if (!skipVerifyLive) {
    console.log(`Waiting for GitHub Pages CDN to serve ${LIVE_BASE_URL}/ ...`);
    const ok = await verifyLiveDeployment();
    if (ok) {
      console.log(`LIVE AND VERIFIED: ${LIVE_BASE_URL}/`);
    } else {
      console.log(
        `Pushed successfully. GitHub Pages CDN may take another minute to refresh: ${LIVE_BASE_URL}/`
      );
    }
  }
}

main().catch((err) => {
  console.error(`\nPublish failed: ${err.message || err}`);
  process.exit(1);
});
