import { cp, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
await rm(output, { recursive: true, force: true });
await cp(new URL('app/', root), output, { recursive: true });
await cp(new URL('content/tests/goethe-b1-writing/sets/sets.json', root), new URL('sets.json', output));
await writeFile(new URL('.nojekyll', output), '');
