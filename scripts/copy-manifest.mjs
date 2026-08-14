import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const root = resolve(process.cwd());
const src = resolve(root, 'public', 'manifest.json');
const dist = resolve(root, 'dist', 'manifest.json');

await mkdir(dirname(dist), { recursive: true });
await copyFile(src, dist);
