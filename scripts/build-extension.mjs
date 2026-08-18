import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const dist = resolve(root, 'dist');
const manifestSrc = resolve(root, 'public', 'manifest.json');
const manifestDist = resolve(dist, 'manifest.json');
const iconsDir = resolve(dist, 'icons');

await mkdir(dist, { recursive: true });
await mkdir(iconsDir, { recursive: true });
await copyFile(manifestSrc, manifestDist);

const svg = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">
  <rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="#FFFDF9"/>
  <rect x="${Math.round(size * 0.12)}" y="${Math.round(size * 0.12)}" width="${Math.round(size * 0.76)}" height="${Math.round(size * 0.76)}" rx="${Math.round(size * 0.16)}" fill="#E9F6F3" stroke="#D8D0C4"/>
  <path d="M${Math.round(size * 0.28)} ${Math.round(size * 0.38)}H${Math.round(size * 0.72)}M${Math.round(size * 0.28)} ${Math.round(size * 0.5)}H${Math.round(size * 0.62)}M${Math.round(size * 0.28)} ${Math.round(size * 0.62)}H${Math.round(size * 0.68)}" stroke="#0F8B7B" stroke-width="${Math.max(2, Math.round(size * 0.06))}" stroke-linecap="round"/>
</svg>`;

await writeFile(resolve(iconsDir, 'icon16.svg'), svg(16));
await writeFile(resolve(iconsDir, 'icon48.svg'), svg(48));
await writeFile(resolve(iconsDir, 'icon128.svg'), svg(128));


// Fix HTML output to remove crossorigin and ensure relative paths
const htmlFiles = ['dist/extension.html', 'dist/options.html', 'dist/index.html'];
for (const file of htmlFiles) {
  try {
    let html = await fs.promises.readFile(file, 'utf8');
    html = html.replace(/ crossorigin/g, '');
    await fs.promises.writeFile(file, html);
    console.log('Fixed HTML paths in', file);
  } catch (e) {}
}
