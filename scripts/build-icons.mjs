// lucide-static (ISC) və @phosphor-icons/core (MIT) paketlərindən ikon məlumatını yaradır.
// Nəticə: src/library/icons.json (lazy yüklənir) və src/ui/icons.json (interfeys).
import { readFileSync, writeFileSync } from 'node:fs';
import { ICONS, SHAPES, UI_ICONS } from './icon-list.mjs';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const num = (a, k) => Number(a[k] ?? 0);
const ellipse = (cx, cy, rx, ry) => `M${cx} ${cy - ry}A${rx} ${ry} 0 1 1 ${cx} ${cy + ry}A${rx} ${ry} 0 1 1 ${cx} ${cy - ry}Z`;

const TO_PATH = {
  path: (a) => a.d,
  line: (a) => `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`,
  polyline: (a) => `M${a.points}`,
  polygon: (a) => `M${a.points}Z`,
  circle: (a) => ellipse(num(a, 'cx'), num(a, 'cy'), num(a, 'r'), num(a, 'r')),
  ellipse: (a) => ellipse(num(a, 'cx'), num(a, 'cy'), num(a, 'rx'), num(a, 'ry')),
  rect: (a) => {
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => num(a, k));
    const r = Math.min(num(a, 'rx') || num(a, 'ry'), w / 2, h / 2);
    if (!r) return `M${x} ${y}h${w}v${h}h${-w}Z`;
    const arc = (dx, dy) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    return `M${x + r} ${y}h${w - 2 * r}${arc(r, r)}v${h - 2 * r}${arc(-r, r)}h${2 * r - w}${arc(-r, -r)}v${2 * r - h}${arc(r, -r)}Z`;
  },
};

function toPath(file) {
  const parts = [];
  for (const [, tag, attrs] of read(file).matchAll(/<(path|line|polyline|polygon|circle|ellipse|rect)\s([^>]*?)\/?>/g)) {
    const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    if (a.fill === 'none' && tag === 'rect') continue; // Phosphor-un boş çərçivəsi
    // Birləşən path-ların ilk «m» əmri mütləq olmalıdır, ondan sonrakı əmrsiz cütlər isə nisbi qalır.
    const n = '\\s*,?\\s*(-?(?:\\d+\\.?\\d*|\\.\\d+))';
    parts.push(TO_PATH[tag](a).replace(new RegExp(`^m${n}${n}(?=\\s*[-.\\d,])`), 'M$1 $2l').replace(/^m/, 'M'));
  }
  if (!parts.length) throw new Error(`Boş ikon: ${file}`);
  return parts.join('');
}

const lucide = (name) => toPath(`node_modules/lucide-static/icons/${name}.svg`);
const phosphor = (name) => toPath(`node_modules/@phosphor-icons/core/assets/fill/${name}-fill.svg`);

const library = [
  ...ICONS.map(([id, name, category, line, solid]) => ({ id, name, category, line: lucide(line), solid: phosphor(solid), solidSize: 256 })),
  ...SHAPES.map(([id, name, solid]) => ({ id, name, category: 'shapes', line: null, solid, solidSize: 24 })),
];
writeFileSync(new URL('src/library/icons.json', root), '[\n' + library.map((i) => JSON.stringify(i)).join(',\n') + '\n]\n');
writeFileSync(
  new URL('src/ui/icons.json', root),
  JSON.stringify(Object.fromEntries(Object.entries(UI_ICONS).map(([k, name]) => [k, lucide(name)])), null, 1) + '\n',
);
console.log(`${library.length} kitabxana ikonu, ${Object.keys(UI_ICONS).length} interfeys ikonu`);
