import { readFileSync, existsSync } from 'node:fs';
import C from './config.js';
import { embed, dot } from './llm.js';

export const images = JSON.parse(readFileSync('data/images.json', 'utf8'))
  .map(i => ({ ...i, url: `/images-files/${i.filename}` }));
for (const i of images)
  if (!existsSync(`images/${i.filename}`)) console.warn(`Missing images/${i.filename}`);

let vectors;
export async function pickImage(question, reply) {
  vectors ??= await embed(images.map(i => `search_document: ${i.title}. ${i.keywords.join(', ')}. ${i.description}`));
  const [q, a] = await embed([question, reply.slice(0, 500)].map(t => 'search_query: ' + t));
  const text = `${question} ${reply}`.toLowerCase();
  const best = images
    .map((img, j) => ({
      ...img,
      score: 0.6 * dot(vectors[j], q) + 0.4 * dot(vectors[j], a)
        + 0.03 * img.keywords.filter(k => text.includes(k)).length,
    }))
    .filter(i => existsSync(`images/${i.filename}`))
    .sort((x, y) => y.score - x.score)[0];
  return best && best.score >= C.imgMinSim ? best : null; // no picture beats a wrong one
}
