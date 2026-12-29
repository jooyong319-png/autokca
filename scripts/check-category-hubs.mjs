// Run after next build. Check the actual HTML before client-side hydration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = '.next/server/app';
const xml = readFileSync(root + '/sitemap.xml.body', 'utf8');
const urls = new Set(
  Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]),
);
const slugs = ['image-tools', 'pdf-tools', 'gif-tools', 'video-tools'];
const locales = ['en', 'ko', 'ja', 'es', 'pt'];
function page(path) {
  const html = readFileSync(root + (path || '/index') + '.html', 'utf8');
  const graph = JSON.parse(
    html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1],
  )['@graph'];
  const doc = graph.find((item) => item['@id'].endsWith('#page'));
  const trail = graph.find(
    (item) => item['@type'] === 'BreadcrumbList',
  )?.itemListElement;
  assert.equal(new URL(doc.url).pathname, path || '/');
  assert(urls.has(doc.url), doc.url);
  assert(html.includes('rel="canonical" href="' + doc.url + '"'));
  return { html, doc, trail };
}
for (const lang of locales) {
  const prefix = lang === 'en' ? '' : '/' + lang;
  const home = page(prefix);
  const tools = new Set();
  const parents = new Map();
  for (const slug of slugs) {
    const path = prefix + '/' + slug;
    assert(home.html.includes('href="' + path + '"'), path);
    const { html, doc, trail } = page(path);
    assert.equal(doc['@type'], 'CollectionPage');
    assert.equal(doc.inLanguage, lang);
    assert.deepEqual(
      trail.map((t) => t.item),
      [home.doc.url, doc.url],
    );
    assert.equal(doc.mainEntity['@type'], 'ItemList');
    const rows = doc.mainEntity.itemListElement;
    const table = html.split('<tbody>')[1].split('</tbody>')[0];
    assert.deepEqual(
      Array.from(table.matchAll(/href="([^"]+)"/g), (m) => m[1]),
      rows.map((t) => new URL(t.url).pathname),
    );
    assert.equal(
      new Set(rows.map((t) => t.url)).size,
      doc.mainEntity.numberOfItems,
    );
    for (const [i, item] of rows.entries()) {
      assert.equal(item.position, i + 1);
      const child = page(new URL(item.url).pathname);
      assert.equal(child.doc.inLanguage, lang);
      assert.equal(child.doc.name, item.name);
      assert.equal(child.doc.mainEntity['@type'], 'WebApplication');
      assert.equal(child.trail.length, 3);
      assert.equal(child.trail[0].item, home.doc.url);
      assert.equal(child.trail[2].item, item.url);
      if (child.trail[1].item === doc.url) {
        assert(child.html.includes('href="' + path + '"'));
        parents.set(item.url, path);
      }
      tools.add(item.url);
    }
  }
  const cards = Array.from(
    home.html.matchAll(/class="card tint\d+" href="([^"]+)"/g),
    (m) => m[1],
  );
  assert(cards.length > 0);
  assert.deepEqual(
    new Set(cards),
    new Set([...tools].map((t) => new URL(t).pathname)),
  );
  assert.equal(parents.size, tools.size);
  console.log(lang, slugs.length, 'hubs,', tools.size, 'tools verified');
}
