// Builds the PNG images used in emails (email programs can't show SVG) from the brand
// vectors in public/brand. Run: node scripts/email-assets.mjs
// Output: public/brand/email/*.png (2x resolution for sharp phone screens)
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';

const C = { charcoal: '#1C1C1C', olive: '#3B3418', ivory: '#F4EEE6', gold: '#BFA355' };
const out = 'public/brand/email';
mkdirSync(out, { recursive: true });

const svgParts = (file) => {
  const s = readFileSync(`public/brand/${file}.svg`, 'utf8');
  return { viewBox: s.match(/viewBox="([^"]+)"/)[1], paths: [...s.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]) };
};

// Logo: first path in abba-logo.svg is the wordmark, the second the mark (see BrandLogo.jsx)
const logo = svgParts('abba-logo');
const [wordmark, mark] = logo.paths.length === 2 ? logo.paths : [logo.paths[0], logo.paths[1]];
const markOnly = svgParts('abba-icon');
const patternMark = svgParts('pattern-mark');
const patternBloom = svgParts('pattern-bloom');

// <pattern> fill (fine for the bloom band)
const pattern = (id, p, w, h, color, opacity) => `
  <pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}" viewBox="${p.viewBox}">
    ${p.paths.map((d) => `<path d="${d}" fill="${color}" fill-opacity="${opacity}"/>`).join('')}
  </pattern>`;

// Repeats a pattern tile by placing copies (more reliable than <pattern> in the renderer)
function tiled(p, tileW, tileH, width, height, color, opacity) {
  let out = '';
  for (let y = 0; y < height; y += tileH) {
    for (let x = 0; x < width; x += tileW) {
      out += `<svg x="${x}" y="${y}" width="${tileW}" height="${tileH}" viewBox="${p.viewBox}">${p.paths
        .map((d) => `<path d="${d}" fill="${color}" fill-opacity="${opacity}"/>`)
        .join('')}</svg>`;
    }
  }
  return out;
}

async function png(name, width, height, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(`${out}/${name}.png`);
  console.log(`${out}/${name}.png  ${width}x${height}`);
}

// Header: charcoal with the faint ABBA mark pattern, gold mark + ivory wordmark (shown 600x150)
{
  const W = 1200, H = 300, logoW = 500, logoH = Math.round(logoW * (175.35 / 474.7));
  await png('header', W, H, `
    <rect width="${W}" height="${H}" fill="${C.charcoal}"/>
    ${tiled(patternMark, 82, 102, W, H, C.gold, 0.06)}
    <defs><radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.charcoal}" stop-opacity="1"/>
      <stop offset="0.55" stop-color="${C.charcoal}" stop-opacity="0.92"/>
      <stop offset="1" stop-color="${C.charcoal}" stop-opacity="0"/>
    </radialGradient></defs>
    <ellipse cx="${W / 2}" cy="${H / 2}" rx="${logoW * 0.78}" ry="${H * 0.62}" fill="url(#glow)"/>
    <svg x="${(W - logoW) / 2}" y="${(H - logoH) / 2}" width="${logoW}" height="${logoH}" viewBox="${logo.viewBox}">
      <path d="${mark}" fill="${C.gold}"/>
      <path d="${wordmark}" fill="${C.ivory}"/>
    </svg>`);
}

// Footer band: olive with the bloom pattern in gold (shown 600x36)
await png('band', 1200, 72, `
  <defs>${pattern('b', patternBloom, 71, 71, C.gold, 0.22)}</defs>
  <rect width="1200" height="72" fill="${C.olive}"/>
  <rect width="1200" height="72" fill="url(#b)"/>`);

// Gold mark for the footer (shown 28x37)
{
  const [vx, vy, vw, vh] = markOnly.viewBox.split(/\s+/).map(Number);
  const h = 74, w = Math.round(h * (vw / vh));
  await png('mark-gold', w, h, `
    <svg width="${w}" height="${h}" viewBox="${markOnly.viewBox}">
      ${markOnly.paths.map((d) => `<path d="${d}" fill="${C.gold}"/>`).join('')}
    </svg>`);
}
