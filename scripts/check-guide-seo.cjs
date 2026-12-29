const fs = require('fs'),
  assert = require('assert'),
  root = '.next/server/app/',
  site = 'https://autokca.com',
  xml = fs.readFileSync(root + 'sitemap.xml.body', 'utf8');
const entries = xml.split('<url>').filter((e) => e.includes('hreflang='));
assert.equal(entries.length, 195);
for (const e of entries) {
  const url = e.match(/<loc>(.*?)<\/loc>/)[1],
    path = url.slice(site.length);
  const html = fs.readFileSync(
    root + (path === '/' ? 'index' : path) + '.html',
    'utf8',
  );
  assert(!html.includes('noindex') && !html.includes('adsbygoogle.js'), url);
  assert(
    html.includes(
      'name="google-adsense-account" content="ca-pub-2847198878846961"',
    ),
  );
  const g = JSON.parse(
    html.split('<script type="application/ld+json">')[1].split('</script>')[0],
  )['@graph'];
  assert.equal(g[2].url, url);
  if (path.includes('/guides/')) {
    assert.equal(g[2].mainEntity['@type'], 'Article');
    assert(html.includes('id="benchmark"'));
    assert(html.includes('property="og:type" content="article"'));
    assert.equal(g[3].itemListElement.length, 3);
  } else if (path.endsWith('-tools') || path.endsWith('/guides')) {
    assert.equal(g[2]['@type'], 'CollectionPage');
    assert.equal(g[2].mainEntity['@type'], 'ItemList');
    assert.equal(g[3].itemListElement.length, 2);
    for (const item of g[2].mainEntity.itemListElement) {
      assert(html.includes('href="' + new URL(item.url).pathname + '"'));
      assert(xml.includes('<loc>' + item.url + '</loc>'));
    }
  } else if (!path.includes('tool-') && path.length > 3)
    assert.equal(g[2].mainEntity['@type'], 'WebApplication');
  assert(html.includes('rel="canonical" href="' + url + '"'), url);
  assert(html.includes('property="og:url" content="' + url + '"'));
  assert.equal((html.match(/hrefLang=/g) || []).length, 6);
  for (const [, lang, href] of e.matchAll(
    /hreflang="([^"]+)" href="([^"]+)"/g,
  )) {
    assert(html.includes('hrefLang="' + lang + '" href="' + href + '"'));
    assert(
      entries.some(
        (row) =>
          row.includes('<loc>' + href + '</loc>') &&
          row.includes('href="' + url + '"'),
      ),
    );
  }
}
console.log('PASS 195 static pages + 1170 reciprocal links');
