/**
 * Builds src/data/studio-looks.json: the 30 curated looks on /showcase as
 * style presets for the studio (name, picture, the answers that made it, and
 * one phrase that carries the look on its own). Run from web/:
 *   node scripts/build-studio-looks.mjs
 * Reads the list out of the showcase page so there is one source for it.
 */
import fs from 'node:fs';

const src = fs.readFileSync('src/app/showcase/page.tsx', 'utf8');
const start = src.indexOf('[', src.indexOf('=', src.indexOf('const showcaseItems')));
let depth = 0;
let end = -1;
for (let i = start; i < src.length; i++) {
  if (src[i] === '[') depth++;
  if (src[i] === ']' && --depth === 0) { end = i; break; }
}
// The array is a plain object literal with no imports or calls.
const items = new Function(`return (${src.slice(start, end + 1)})`)();

// Same header read as src/lib/studio/image-size.ts (some showcase files are JPEG bytes under a .png name).
function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  let at = 2;
  while (at + 9 < b.length && b[at] === 0xff) {
    const m = b[at + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(at + 7), h: b.readUInt16BE(at + 5) };
    at += 2 + b.readUInt16BE(at + 2);
  }
  throw new Error(`cannot read the size of ${file}`);
}
// Lower the first letter mid-sentence, but leave names and acronyms alone (Kodak, VHS).
const NAMES = new Set(['Kodak', 'VHS']);
const lower = (s) => (NAMES.has(s.split(' ')[0]) || s[1] !== s[1].toLowerCase() ? s : s[0].toLowerCase() + s.slice(1));

const looks = items
  .filter((x) => x.image.startsWith('/showcase/') && x.prompt)
  .map((x) => {
    const p = x.prompt;
    return {
      id: `look-${x.id}`,
      name: x.name,
      kind: x.style,
      image: x.image,
      ...pngSize(`public${x.image}`),
      phrase: [lower(p.lighting.mood), lower(p.film.grain), `in the style of ${p.vibes.reference}`].join(', '),
      answers: {
        'subject.description': p.subject.description,
        'environment.location': p.environment.location,
        'lighting.source': p.lighting.source,
        'camera.lens': p.camera.lens,
        'color.grade': p.color.grade,
      },
    };
  });

fs.writeFileSync('src/data/studio-looks.json', JSON.stringify(looks, null, 2) + '\n');
console.log(`${looks.length} looks`);
