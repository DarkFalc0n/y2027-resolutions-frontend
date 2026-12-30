import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOgImageResponse, type OgFont, type OgFontWeight } from '../server/og-image';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readFont(filename: string, weight: OgFontWeight): OgFont {
  const file = readFileSync(join(root, 'public', 'fonts', filename));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
  return { name: 'Libre Franklin', data, weight, style: 'normal' };
}

const response = createOgImageResponse({
  name: '',
  title: '',
  fallback: true,
  fonts: [
    readFont('LibreFranklin-Bold.ttf', 700),
    readFont('LibreFranklin-Black.ttf', 900),
  ],
  cacheControl: 'public, max-age=31536000, immutable',
});

const outputPath = join(root, 'public', 'og-default.png');
writeFileSync(outputPath, Buffer.from(await response.arrayBuffer()));
console.log(`Wrote ${outputPath}`);
