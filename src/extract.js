import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const NOISE = /^(Reprint \d{4}-\d{2}|\d{1,3})$/i;
const bare = line => line.replace(/^\d+\s+|\s+\d+$/g, '');

export async function extractPages(buffer) {
  const doc = await getDocument({ data: new Uint8Array(buffer), verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const mid = page.view[2] / 2;
    const seen = new Set();
    const items = [];
    for (const it of (await page.getTextContent()).items) {
      if (!it.str.trim()) continue;
      const [x, y] = [it.transform[4], it.transform[5]];
      const key = `${it.str}|${Math.round(x / 3)}|${Math.round(y / 3)}`; // overprinted bold
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ s: it.str, x, y, col: x < mid - 20 ? 0 : 1 });
    }
    // left column first, then top to bottom (PDF y grows upwards)
    items.sort((a, b) => a.col - b.col || b.y - a.y);
    const lines = [];
    for (const it of items) {
      const last = lines.at(-1);
      if (last && last.col === it.col && Math.abs(last.y - it.y) < 3) last.parts.push(it);
      else lines.push({ col: it.col, y: it.y, parts: [it] });
    }
    const text = lines
      .map(l => l.parts.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim())
      .filter((l, i, all) => l && !NOISE.test(l) && l !== all[i - 1])
      .join('\n');
    if (text) pages.push({ page: p, text });
  }
  // running headers and footers: short lines that repeat on many pages
  const freq = new Map();
  for (const p of pages)
    for (const l of new Set(p.text.split('\n').map(bare))) freq.set(l, (freq.get(l) || 0) + 1);
  const limit = Math.max(3, pages.length * 0.4);
  for (const p of pages)
    p.text = p.text.split('\n').filter(l => l.length > 60 || freq.get(bare(l)) < limit).join('\n');
  if (pages.reduce((n, p) => n + p.text.length, 0) < 200)
    throw new Error('No extractable text (scanned PDF?). OCR is not supported.');
  return pages;
}
