import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, copyFile, mkdir, mkdtemp, rm, appendFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const configuration = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = new Map(configuration.headers.find(({ source }) => source === '/(.*)').headers.map(({ key, value }) => [key.toLowerCase(), value]));
const policy = headers.get('content-security-policy');
const directives = new Map(policy.split(';').map((part) => { const [name, ...values] = part.trim().split(/\s+/); return [name, values]; }));

test('security policy blocks unexpected scripts, embedding and form network submissions', () => {
  assert(!policy.includes("'unsafe-inline'"));
  assert(!policy.includes("'unsafe-eval'"));
  assert(!policy.includes('*'));
  for (const name of ['base-uri', 'object-src', 'frame-src', 'frame-ancestors', 'form-action', 'script-src-attr', 'style-src-attr']) assert.deepEqual(directives.get(name), ["'none'"]);
  assert.deepEqual(directives.get('connect-src'), ["'self'"]);
  assert.deepEqual(directives.get('worker-src'), ["'self'"]);
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('referrer-policy'), 'no-referrer');
  assert.match(headers.get('permissions-policy'), /camera=\(\), microphone=\(\), geolocation=\(\)/);
});

test('all generated inline scripts and styles are authorized by their exact CSP hashes', async () => {
  for (const file of ['index.html', 'privacidade.html']) {
    const html = await readFile(new URL('../dist/' + file, import.meta.url), 'utf8');
    assert.equal((html.match(/<!-- site-security:start -->/g) || []).length, 1);
    assert.match(html, /<meta name="referrer" content="no-referrer">/);
    assert(!/\son[a-z]+\s*=/i.test(html));
    for (const tag of ['script', 'style']) {
      const blocks = [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi'))];
      for (const [, attributes, contents] of blocks) {
        if (/\bsrc\s*=/i.test(attributes)) continue;
        const hash = "'sha256-" + createHash('sha256').update(contents).digest('base64') + "'";
        assert(directives.get(tag + '-src').includes(hash), `${file}: inline ${tag} no longer matches its published CSP`);
      }
    }
  }
});

test('Vercel build refuses stale security headers and accepts a rebuilt policy', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const fixture = await mkdtemp(join(root, '.security-test-'));
  try {
    for (const file of ['scripts/build.mjs', 'src/scroll.js', 'dist/index.html', 'dist/privacidade.html', 'dist/style.css', 'dist/assets/manrope.woff2', 'dist/assets/lenis.min.js', 'vercel.json']) {
      const destination = join(fixture, file);
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(join(root, file), destination);
    }
    await appendFile(join(fixture, 'dist/style.css'), '\n/* Changed content requires an updated policy. */\n');
    const build = (vercel) => spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: fixture, env: { ...process.env, VERCEL: vercel }, encoding: 'utf8' });
    const stale = build('1');
    assert.notEqual(stale.status, 0);
    assert.match(stale.stderr, /Security headers are stale/);
    const updated = build('');
    assert.equal(updated.status, 0, updated.stderr);
    const published = build('1');
    assert.equal(published.status, 0, published.stderr);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
