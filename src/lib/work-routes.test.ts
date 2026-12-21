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
  const indexOf = (html: string): string => {
    const nav = html.match(
      /<nav\b[^>]*\bdata-work-index(?=[\s=>])[^>]*>(.*?)<\/nav>/s,
    )?.[1];
    assert.ok(nav);
    assert.doesNotMatch(html, /class="work-track"/);
    assert.match(nav, /<button\b[^>]*aria-controls="project-index"/);
    assert.match(nav, /id="project-index"/);
    const future = nav.split('class="project future"')[1];
    assert.ok(future);
    assert.match(future, />\s*04\s*<.*?Next project.*?Not started yet/s);
    assert.doesNotMatch(future, /<a\b/);
    return nav;
  };
  const checkNav = (html: string, base: string): void => {
    const nav = html.match(
      /<nav\b[^>]*\bdata-nav(?=[\s=>])[^>]*>(.*?)<\/nav>/s,
    )?.[1];
    assert.ok(nav);
    assert.deepEqual(
      Array.from(nav.matchAll(/href="([^"]+)"/g), ([, href]) => href),
      [`${base}#route`, '/work/', `${base}#contact`],
    );
  };

  const home = await page('/');
  checkNav(home, '');
  assert.ok(!/data-exhibit(?=[\s=>])|href="\/?#work"/.test(home));
  assert.ok(/href="\/work\/"[^>]*>.*?See work/s.test(home));
  assert.ok(!home.includes('data-mark="contact"'));
  assert.ok(home.includes('data-mark="next"'));
  assert.ok(home.includes('id="contact"'));

  const work = await page('/work/');
  checkNav(work, '/');
  assert.match(work, /<title>Work · Milan Koncz<\/title>/);
  assert.match(work, /href="\/work\/" aria-current="page"/);
  assert.ok(!/data-strip(?=[\s=>])/.test(work));
  const indexLinks = indexOf(work);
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
    checkNav(detail, '/');
    assert.match(detail, /href="\/work\/" aria-current="page"/);
    assert.ok(!/data-strip(?=[\s=>])/.test(detail));
    const detailIndex = indexOf(detail);
    const position = `Exhibit ${index + 1} of ${projects.length}`;
    assert.ok(detailIndex.split('</button>')[0]?.includes(position));
    assert.ok(
      detailIndex.split('<ol')[0]?.split('</button>')[1]?.includes(position),
    );
    assert.deepEqual(
      Array.from(
        detailIndex
          .slice(detailIndex.indexOf('<ol'))
          .matchAll(/Exhibit (\d+) of (\d+)/g),
        ([, n, total]) => [Number(n), Number(total)],
      ),
      projects.map((_, i) => [i + 1, projects.length]),
    );
    assert.deepEqual(
      Array.from(
        detailIndex.matchAll(/href="(\/work\/[^"]*)"/g),
        ([, href]) => href,
      ),
      ['/work/', ...projects.filter((url) => url !== path)],
    );
    const current = detailIndex.match(
      /<span class="project" aria-current="page"[^>]*>.*?<span class="value"[^>]*>\s*(\d+)\s*<\/span>/s,
    );
    assert.equal(current?.[1], String(index + 1).padStart(2, '0'));
    const targets = Array.from(
      detailIndex.matchAll(/href="#([^"]+)"/g),
      ([, id]) => id,
    );
    assert.deepEqual(targets, [
      'exhibit',
      'problem',
      ...(path === '/work/anybloks/' ? ['contribution'] : []),
      'decisions',
      'outcome',
      'onward',
    ]);
    assert.match(detailIndex, /href="#onward" data-index-target="onward"/);
    for (const id of targets) assert.ok(detail.includes(`id="${id}"`));
    assert.doesNotMatch(detail, /data-seg(?=[\s=>])|data-stop-mark(?=[\s=>])/);
    const onward = detail.match(/<nav id="onward"[^>]*>(.*?)<\/nav>/s)?.[1];
    assert.ok(onward);
    assert.match(onward, /All work.*Next project →/s);
    const next = (index + 1) % projects.length;
    assert.ok(onward.includes(`Exhibit ${next + 1} of ${projects.length}`));
    if (next === 0) {
      assert.match(onward, /End of the work track/);
      assert.doesNotMatch(onward, /class="preview"/);
    } else {
      const summary = exhibits[next]?.match(
        /<p class="summary"[^>]*>(.*?)<\/p>/s,
      )?.[1];
      assert.ok(summary);
      assert.equal(
        onward.match(/<p class="preview"[^>]*>(.*?)<\/p>/s)?.[1],
        summary,
      );
      assert.doesNotMatch(onward, /End of the work track/);
    }
    assert.deepEqual(
      Array.from(onward.matchAll(/href="([^"]+)"/g), ([, href]) => href),
      ['/work/', ...(index ? [projects[index - 1]] : []), projects[next]],
    );
  }

  const terminal = await fetchPage('/terminal.json');
  assert.equal(terminal.status, 200);
  const data = (await terminal.json()) as TerminalData;
  const dir = data.root.children.work;
  assert.ok(dir?.kind === 'dir');
  assert.equal(dir.href, '/work/');
});
