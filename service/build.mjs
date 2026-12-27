import { cp, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const frontend = resolve(process.argv[2] || '../dist');
await mkdir('dist/.openai', { recursive: true });
await mkdir('dist/server', { recursive: true });
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
for (const filename of ['index.js', 'stripe.js', 'consigliere.js', 'curriculum.js']) {
  await cp(filename, 'dist/server/' + filename);
}
await cp(frontend, 'dist/client', { recursive: true });
await writeFile('dist/server/wrangler.json', JSON.stringify({
  main: 'index.js',
  compatibility_date: '2026-12-19',
  assets: { directory: '../client', binding: 'ASSETS' },
}, null, 2) + '\n');
