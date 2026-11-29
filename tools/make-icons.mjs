// Lager appikoner fra logoen i js/brand.js. Kjør: node tools/make-icons.mjs (krever Playwright).
import { writeFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { markSVG } = await import(new URL('../js/brand.js', import.meta.url));
const NAVY = '#16324f';
const inner = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const square = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${NAVY}"/><g transform="translate(${256 - 256 * scale} ${256 - 256 * scale}) scale(${scale})">${inner(markSVG({ tile: false }))}</g></svg>`;
writeFileSync(new URL('../icons/favicon.svg', import.meta.url), markSVG({ tile: true }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
const jobs = [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78], ['apple-touch-icon.png', 180, 1], ['favicon-32.png', 32, 1]];
const b = await chromium.launch();
for (const [name, size, scale] of jobs) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0">${square(scale).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await p.screenshot({ path: new URL(`../icons/${name}`, import.meta.url).pathname, omitBackground: false });
  await p.close();
}
await b.close();
console.log('ikoner laget');
