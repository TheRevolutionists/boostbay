import { cp, mkdir } from 'node:fs/promises';

await mkdir('dist/.openai', { recursive: true });
await mkdir('dist/server', { recursive: true });
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
await cp('index.js', 'dist/server/index.js');
