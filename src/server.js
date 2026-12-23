import express from 'express';
import multer from 'multer';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import C from './config.js';
import { ModelError } from './llm.js';
import { extractPages } from './extract.js';
import { chunkPages } from './chunker.js';
import { indexChunks, answer } from './rag.js';
import { images, pickImage } from './images.js';

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use('/images-files', express.static('images'));
const upload = multer({ limits: { fileSize: C.maxPdfMb * 1024 * 1024 } });

const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = fn => (req, res, next) => fn(req, res).catch(next);

const info = (topicId, { name, pages, chunks }) => ({
  topicId, name, pages, chunks: chunks.length,
  // sample questions come from the document's own section headings
  suggestions: [...new Set(chunks.map(c => c.section))].filter(t => t !== 'Introduction')
    .slice(0, 3).map(t => 'Explain ' + t.replace(/^[\d.]+\s+/, '')),
});

async function load(id) {
  if (!/^[a-f0-9]{12}$/.test(id ?? '')) throw fail(400, 'Invalid topicId'); // blocks ../ paths
  try { return JSON.parse(await readFile(`data/${id}/index.json`, 'utf8')); }
  catch { throw fail(404, 'Unknown topicId. Upload a PDF first.'); }
}

app.post('/upload', upload.single('file'), wrap(async (req, res) => {
  const file = req.file;
  if (!file || file.buffer.subarray(0, 4).toString() !== '%PDF') throw fail(400, 'Upload a real PDF file');
  const pages = await extractPages(file.buffer).catch(e => { throw fail(422, e.message); });
  const chunks = chunkPages(pages);
  if (!chunks.length) throw fail(422, 'No usable text found');
  const vectors = await indexChunks(chunks);
  const topicId = randomBytes(6).toString('hex');
  await mkdir(`data/${topicId}`, { recursive: true });
  await writeFile(`data/${topicId}/index.json`, JSON.stringify({ name: file.originalname, pages: pages.length, chunks, vectors }));
  res.json(info(topicId, { name: file.originalname, pages: pages.length, chunks }));
}));

app.get('/topic/:topicId', wrap(async (req, res) => {
  res.json(info(req.params.topicId, await load(req.params.topicId)));
}));

app.post('/chat', wrap(async (req, res) => {
  const { topicId, question } = req.body ?? {};
  const q = typeof question === 'string' ? question.trim() : '';
  if (q.length < 2 || q.length > 500) throw fail(422, 'Question must be 2 to 500 characters');
  const { chunks, vectors } = await load(topicId);
  const { topScore, grounded, ...result } = await answer(q, chunks, vectors);
  console.log(`question "${q}" score ${topScore.toFixed(2)} answered ${grounded}`);
  const image = grounded ? await pickImage(q, result.answer) : null;
  res.json({ ...result, image, debug: { topScore: +topScore.toFixed(3) } });
}));

app.get('/images/:topicId', wrap(async (req, res) => {
  await load(req.params.topicId);
  res.json(images);
}));

app.use((err, req, res, next) => {
  const status = err instanceof ModelError ? 503 : err.code === 'LIMIT_FILE_SIZE' ? 413 : err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});
app.listen(C.port, () => console.log(`http://localhost:${C.port}`));
