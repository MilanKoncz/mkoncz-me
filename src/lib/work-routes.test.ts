import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dev } from 'astro';
import type { TerminalData } from '../eggs/terminal-data';

test('Work links and exhibit order agree across pages and the terminal', async (t) => {
  const server = await dev({
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0 },
    devToolbar: { enabled: false },
  });
  t.after(() => server.stop());
  const fetchPage = (path: string): Promise<Response> =>
    fetch(`http://127.0.0.1:${server.address.port}${path}`);
  const page = async (path: string): Promise<string> => {
    const response = await fetchPage(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    return html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/g, '');
  };
  const projects = ['/work/apex/', '/work/enactus-website/', '/work/anybloks/'];

  const home = await page('/');
  assert.ok(!/data-exhibit(?=[\s=>])|href="\/?#work"/.test(home));
  assert.ok(/href="\/work\/"[^>]*>.*?See work/s.test(home));

  const work = await page('/work/');
  assert.match(work, /<title>Work · Milan Koncz<\/title>/);
  assert.match(work, /href="\/work\/" aria-current="page"/);
  assert.ok(!/data-strip(?=[\s=>])/.test(work));
  assert.deepEqual(
    Array.from(
      work.matchAll(/<h2\b[^>]*>\s*<a href="(\/work\/[^"]+)"/g),
      ([, href]) => href,
    ),
    projects,
  );

  for (const [index, path] of projects.entries()) {
    const detail = await page(path);
    assert.match(detail, /href="\/work\/" aria-current="page"/);
    assert.ok(!/data-strip(?=[\s=>])/.test(detail));
    const track = detail.match(
      /<nav class="work-track[^"]*"[^>]*>(.*?)<\/nav>/s,
    )?.[1];
    assert.ok(track);
    assert.deepEqual(
      Array.from(track.matchAll(/href="(\/work\/[^"]*)"/g), ([, href]) => href),
      ['/work/', ...projects],
    );
    const current = track.match(
      /<a href="([^"]+)" aria-current="page"[^>]*>(.*?)<\/a>/s,
    );
    assert.equal(current?.[1], path);
    assert.ok(current?.[2]?.includes(`Exhibit ${index + 1} of 3:`));
    const next = projects[index + 1];
    if (next) assert.ok(detail.includes(`href="${next}">Next:`));
    else assert.match(detail, /End of the work track/);
  }

  const terminal = await fetchPage('/terminal.json');
  assert.equal(terminal.status, 200);
  const data = (await terminal.json()) as TerminalData;
  const dir = data.root.children.work;
  assert.ok(dir?.kind === 'dir');
  assert.equal(dir.href, '/work/');
});
