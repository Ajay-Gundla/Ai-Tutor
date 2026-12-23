// usage: npm run eval -- path/to/Sound.pdf
import { readFileSync } from 'node:fs';
import { extractPages } from '../src/extract.js';
import { chunkPages } from '../src/chunker.js';
import { indexChunks, answer } from '../src/rag.js';
import { pickImage } from '../src/images.js';

const chunks = chunkPages(await extractPages(readFileSync(process.argv[2])));
const vectors = await indexChunks(chunks);
const golden = JSON.parse(readFileSync('tests/golden.json', 'utf8'));
let gate = 0, pics = 0;
for (const g of golden) {
  const r = await answer(g.q, chunks, vectors);
  const id = r.grounded ? (await pickImage(g.q, r.answer))?.id ?? null : null;
  gate += r.grounded === !g.refuse;
  pics += id === g.image;
  console.log(r.topScore.toFixed(2), r.grounded, id, g.q);
}
console.log(`chunks ${chunks.length}, gating ${gate}/${golden.length}, images ${pics}/${golden.length}`);
