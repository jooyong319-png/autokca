import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { Input, BlobSource, MP4 } from 'mediabunny';

const { tools } = JSON.parse(readFileSync('lib/image/benchmarks.json', 'utf8'));
const file = (name) => readFileSync('public/benchmarks/' + name);
for (const [slug, source] of Object.entries(tools)) {
  assert.equal(file(source.file).length, source.bytes);
  if (source.file.match(/\.(gif|mp4)$/))
    assert(file(source.file + '.png').length);
  for (const row of source.rows) {
    const bytes = file(row.file);
    assert.equal(bytes.length, row.bytes, row.file);
    assert.equal(row.runs.length, 3);
    assert.equal([...row.runs].sort((a, b) => a - b)[1], row.ms);
    let image = row.file.endsWith('.gif') ? file(row.file + '.png') : bytes;
    if (row.file.endsWith('.mp4')) {
      const input = new Input({
        formats: [MP4],
        source: new BlobSource(new Blob([bytes])),
      });
      const video = await input.getPrimaryVideoTrack();
      assert.equal(await video.getDisplayWidth(), row.width);
      assert.equal(await video.getDisplayHeight(), row.height);
      assert.equal(await video.computeDuration(), row.seconds);
      input.dispose();
      image = file(row.file + '.png');
    }
    const { width, height } = await sharp(image).metadata();
    assert.deepEqual([width, height], [row.width, row.height], row.file);
  }
  if (process.argv.includes('--built')) {
    for (const prefix of ['', 'ko/', 'ja/', 'es/', 'pt/']) {
      const html = readFileSync(
        '.next/server/app/' + prefix + slug + '.html',
        'utf8',
      );
      const section = html.split('id="benchmark"')[1]?.split('</section>')[0];
      assert(section?.includes('/benchmarks/' + source.file), prefix + slug);
      for (const row of source.rows)
        assert(section.includes('>' + row.ms + '<'), row.file);
    }
  }
  console.log(slug, source.rows.length, 'settings OK');
}
