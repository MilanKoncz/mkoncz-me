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
  assert.ok(!home.includes('data-mark="contact"'));
  assert.ok(home.includes('data-mark="next"'));
  assert.ok(home.includes('id="contact"'));

  const work = await page('/work/');
  assert.match(work, /<title>Work · Milan Koncz<\/title>/);
  assert.match(work, /href="\/work\/" aria-current="page"/);
  assert.ok(!/data-strip(?=[\s=>])/.test(work));
  const indexLinks = work.match(
    /<nav\b[^>]*\bdata-work-index(?=[\s=>])[^>]*>(.*?)<\/nav>/s,
  )?.[1];
  assert.ok(indexLinks);
  assert.deepEqual(
    Array.from(indexLinks.matchAll(/href="#([^"]+)"/g), ([, id]) => id),
    ['apex', 'enactus-website', 'anybloks'],
  );
  assert.deepEqual(
    Array.from(
      work.matchAll(/<h2\b[^>]*>\s*<a href="(\/work\/[^"]+)"/g),
      ([, href]) => href,
    ),
    projects,
  );
  const exhibits = Array.from(
    work.matchAll(
      /<article\b[^>]*\bdata-exhibit(?=[\s=>])[^>]*>(.*?)<\/article>/gs,
    ),
    ([, exhibit]) => exhibit ?? '',
  );
  assert.equal(exhibits.length, projects.length);
  for (const [index, exhibit] of exhibits.entries()) {
    assert.match(
      exhibit,
      /<figure\b.*?<h2\b.*?Read the case →.*?<dl\b[^>]*>\s*<div\b[^>]*>\s*<dt\b[^>]*>Year<\/dt>/s,
    );
    const readCase = exhibit.match(
      /<a class="case" href="([^"]+)"[^>]*>Read the case →<\/a>/,
    );
    assert.equal(readCase?.[1], projects[index]);
    assert.ok(!exhibit.includes('legend-data'));
  }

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
    const detailIndex = detail.match(
      /<nav\b[^>]*\bdata-work-index(?=[\s=>])[^>]*>(.*?)<\/nav>/s,
    )?.[1];
    assert.ok(detailIndex);
    assert.match(detailIndex, /href="\/work\/"/);
    assert.match(detailIndex, /aria-current="true"/);
    const targets = Array.from(
      detailIndex.matchAll(/href="#([^"]+)"/g),
      ([, id]) => id,
    );
    assert.ok(targets.includes('exhibit') && targets.includes('outcome'));
    for (const id of targets) assert.ok(detail.includes(`id="${id}"`));
    assert.ok(
      !/data-seg(?=[\s=>])|data-stop-mark(?=[\s=>])|id="onward"/.test(detail),
    );
    const content = detail.split('</nav>').at(-1);
    assert.ok(!/<a\b[^>]*href="\/work\//.test(content ?? ''));
  }

  const terminal = await fetchPage('/terminal.json');
  assert.equal(terminal.status, 200);
  const data = (await terminal.json()) as TerminalData;
  const dir = data.root.children.work;
  assert.ok(dir?.kind === 'dir');
  assert.equal(dir.href, '/work/');
});
