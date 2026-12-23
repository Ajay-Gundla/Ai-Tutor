import C from './config.js';

export class ModelError extends Error {}

async function call(path, body) {
  try {
    const r = await fetch(C.ollama + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(180000),
    });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return await r.json();
  } catch (e) {
    throw new ModelError(`Model unavailable: ${e.message}`);
  }
}

// unit-length vectors, so dot product = cosine similarity
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

export async function embed(texts) {
  const out = [];
  for (let i = 0; i < texts.length; i += 16) {
    const j = await call('/api/embed', { model: C.embedModel, input: texts.slice(i, i + 16) });
    out.push(...j.embeddings.map(unit));
  }
  return out;
}

export async function chat(system, user) {
  const j = await call('/api/chat', {
    model: C.chatModel, stream: false, options: { temperature: 0.2, num_ctx: 4096 },
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  });
  return j.message.content.trim();
}
