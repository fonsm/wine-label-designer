// Fails the embedded build if the product page loads more than EMBED_BUDGETS allows: the shop
// script and everything it imports statically (the designer is loaded later, with import()).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { EMBED_BUDGETS, productPageFiles } from './policy.mjs';

const dir = fileURLToPath(new URL('../dist-embed/', import.meta.url));
const files = productPageFiles('wine-label-designer.js', (file) =>
  readFileSync(dir + file, 'utf8'),
);
const total = files.reduce(
  (sum, file) => sum + gzipSync(readFileSync(dir + file), { level: 9 }).length,
  0,
);
const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
console.log(`Product page: ${kB(total)} gzipped (${files.join(', ')}).`);
if (total > EMBED_BUDGETS.productPageJsGzip) {
  console.error(
    `Embed size check failed: the product page loads ${kB(total)} gzipped (limit ${kB(EMBED_BUDGETS.productPageJsGzip)}).`,
  );
  process.exit(1);
}
console.log('Embed size check passed.');
