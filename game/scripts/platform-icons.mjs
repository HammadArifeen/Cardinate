/** Renders every app icon and splash image from resources/icon.svg. Usage: node scripts/platform-icons.mjs (needs Playwright). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }

const TEAL = '#0B6E6E', TEAL_DARK = '#063B3B', PORCELAIN = '#EAF6EF';
const src = readFileSync(join(root, 'resources/icon.svg'), 'utf8');
const defs = src.match(/<defs>[\s\S]*?<\/defs>/)[0];
const layer = (id) => src.match(new RegExp(`<g id="${id}"[\\s\\S]*?</g>(?=\\s*(?:<g id=|</svg>))`))[0];
const goo = defs.match(/ d="([^"]+)"/)[1];
const art = layer('tile') + layer('goo') + layer('face');

const svg = (inner, size = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
/** the character centred on a square canvas, `scale` = share of the canvas it spans */
const centred = (inner, scale) => `<g transform="translate(512 512) scale(${scale}) translate(-512 -532)">${inner}</g>`;
const disc = ([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const face = [...layer('face').matchAll(/<circle cx="(\d+)" cy="(\d+)" r="(\d+)"/g)].map((m) => m.slice(1).map(Number));
const mouth = layer('face').match(/<path d="([^"]+)"/)[1];
// Single-colour marks: only pupils and mouth are cut out, with the glints left solid.
const flat = goo + face.slice(2, 4).map(([x, y, r]) => disc([x, y, Math.round(r * 1.2)])).join('') + face.slice(4, 6).map(disc).join('') + mouth;
const mono = `<path d="${flat}" fill="#fff" fill-rule="evenodd"/>`;

const full = svg(defs + `<rect width="1024" height="1024" fill="${TEAL}"/>` + art);
const dark = svg(defs + `<rect width="1024" height="1024" fill="${TEAL_DARK}"/>` + art);
const tinted = svg(`<rect width="1024" height="1024" fill="#000"/>` + centred(mono, 0.92));
const foreground = svg(defs + centred(art, 0.57));
const monochrome = svg(centred(mono, 0.55));
const maskable = svg(defs + `<rect width="1024" height="1024" fill="${TEAL}"/>` + centred(art, 0.8));
const badge = svg(defs + centred(art, 0.94));
const rounded = svg(`<defs><clipPath id="r"><rect width="1024" height="1024" rx="230"/></clipPath></defs><g clip-path="url(#r)">${full.replace(/<\/?svg[^>]*>/g, '')}</g>`);
const round = rounded.replace('rx="230"', 'rx="512"').replace(art, centred(art, 0.82));

const font = (f) => readFileSync(join(root, 'node_modules/@fontsource/bagel-fat-one/files', f)).toString('base64');
const feature = () => `<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font('bagel-fat-one-latin-400-normal.woff2')})}
div{position:absolute;font-family:B;color:${PORCELAIN};line-height:1}</style><body style="margin:0;width:1024px;height:500px;background:${TEAL};overflow:hidden;position:relative">
<img src="${uri(badge)}" style="position:absolute;width:560px;left:0;top:-16px"><div style="left:574px;top:150px;font-size:126px">OOZLE</div><div style="left:580px;top:290px;font-size:44px;color:#FF9CC4">Make a mess.</div>`;
const uri = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`;

const RES = 'android/app/src/main/res', IOS = 'ios/App/App/Assets.xcassets';
const jobs = [];
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = `${RES}/mipmap-${d}`;
  jobs.push([rounded, 48 * k, `${dir}/ic_launcher.png`], [round, 48 * k, `${dir}/ic_launcher_round.png`], [foreground, 108 * k, `${dir}/ic_launcher_foreground.png`], [monochrome, 108 * k, `${dir}/ic_launcher_monochrome.png`]);
}
// Android 12+ crops the splash icon to a circle two thirds of its 288dp canvas.
jobs.push([svg(defs + centred(art, 0.56)), 864, `${RES}/drawable-xxhdpi/splash_icon.png`]);
jobs.push([full, 1024, `${IOS}/AppIcon.appiconset/icon.png`, true], [dark, 1024, `${IOS}/AppIcon.appiconset/icon-dark.png`, true], [tinted, 1024, `${IOS}/AppIcon.appiconset/icon-tinted.png`, true]);
for (const k of [1, 2, 3]) jobs.push([badge, 240 * k, `${IOS}/Splash.imageset/splash@${k}x.png`]);
jobs.push([full, 192, 'public/icon-192.png', true], [full, 512, 'public/icon-512.png', true], [maskable, 512, 'public/icon-maskable-512.png', true], [full, 180, 'public/apple-touch-icon.png', true]);
jobs.push([full, 512, 'resources/store/play-icon-512.png', true], [full, 1024, 'resources/store/appstore-icon-1024.png', true]);

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
async function shoot(html, width, height, out, opaque) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(join(root, out)), { recursive: true });
  await page.screenshot({ path: join(root, out), omitBackground: !opaque });
}
for (const [s, size, out, opaque] of jobs) await shoot(`<body style="margin:0"><img src="${uri(s)}" style="display:block;width:${size}px;height:${size}px">`, size, size, out, opaque);
await shoot(feature(), 1024, 500, 'resources/store/play-feature-1024x500.png', true);
await browser.close();

writeFileSync(join(root, 'public/favicon.svg'), rounded);
// Status bar icon: only alpha counts, so the face is punched out of the silhouette.
writeFileSync(join(root, RES, 'drawable/ic_stat_oozle.xml'), `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="1024" android:viewportHeight="1024">
    <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="${flat}" />
</vector>
`);
console.log(`${jobs.length + 1} images`);
