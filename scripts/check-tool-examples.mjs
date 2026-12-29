// Run after next build. Verify the crawler-visible markup without hydration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const { examples, labels } = JSON.parse(
  read('lib/image/messages/examples.json'),
);
const root = '.next/server/app';
const xml = read(root + '/sitemap.xml.body');
const paths = new Set(
  [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname),
);
const languages = ['en', 'ko', 'ja', 'es', 'pt'];
const escape = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll("'", '&#x27;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
let total = 0;
for (const lang of languages) {
  const prefix = lang === 'en' ? '' : '/' + lang;
  const titles = new Set();
  for (const path of paths) {
    if (
      !path.startsWith(prefix + '/') ||
      path.slice(prefix.length + 1).includes('/') ||
      path === '/'
    )
      continue;
    const html = read(root + path + '.html');
    if (!html.includes('"@type":"WebApplication"')) continue;
    const slug = path.slice(prefix.length + 1);
    const row = examples[slug];
    assert(row, path);
    const block = html
      .split('<section class="worked-example"')[1]
      ?.split('</section>')[0];
    assert(block, path);
    assert.equal(row[lang].length, 3, path);
    for (const text of [...labels[lang], ...row[lang]])
      assert(text.trim() && block.includes(escape(text)), path + ' ' + text);
    const target = prefix + '/' + row.related;
    assert(
      paths.has(target) &&
        target !== path &&
        block.includes('href="' + target + '"'),
      path,
    );
    titles.add(row[lang][0]);
    total++;
  }
  assert.equal(titles.size, Object.keys(examples).length, lang);
}
assert(total > 0);
console.log(total, 'localized examples and related links verified');
