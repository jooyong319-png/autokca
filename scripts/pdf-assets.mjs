import { cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
const root = dirname(
  createRequire(import.meta.url).resolve('pdfjs-dist/package.json'),
);
const dest = 'public/pdfjs';
mkdirSync(dest, { recursive: true });
for (const path of [
  'build/pdf.worker.min.mjs',
  'cmaps',
  'standard_fonts',
  'wasm',
  'iccs',
  'LICENSE',
]) {
  cpSync(root + '/' + path, dest + '/' + path, { recursive: true });
}
