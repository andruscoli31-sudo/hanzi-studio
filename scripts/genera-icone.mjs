// Genera le icone PWA (192, 512, maskable) da un SVG semplice. Uso: node scripts/genera-icone.mjs
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const accento = '#0f766e';

// Simbolo geometrico: un quadrato con croce (richiama il carattere 田), senza testo, così non dipende dai font.
function svg(margine) {
  const s = 512;
  const m = margine; // margine di sicurezza attorno al simbolo
  const lato = s - 2 * m;
  const spessore = 28;
  const x = m;
  const c = s / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${accento}"/>
  <g fill="none" stroke="#ffffff" stroke-width="${spessore}" stroke-linecap="round" stroke-linejoin="round">
    <rect x="${x}" y="${x}" width="${lato}" height="${lato}" rx="24"/>
    <line x1="${c}" y1="${x}" x2="${c}" y2="${s - x}"/>
    <line x1="${x}" y1="${c}" x2="${s - x}" y2="${c}"/>
  </g>
</svg>`;
}

const normale = svg(110);
const maskable = svg(150);
writeFileSync('public/icons/icon.svg', normale);
await sharp(Buffer.from(normale))
  .resize(192, 192)
  .png()
  .toFile('public/icons/icon-192.png');
await sharp(Buffer.from(normale))
  .resize(512, 512)
  .png()
  .toFile('public/icons/icon-512.png');
await sharp(Buffer.from(maskable))
  .resize(512, 512)
  .png()
  .toFile('public/icons/icon-maskable-512.png');
console.log('Icone generate in public/icons');
