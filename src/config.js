const env = process.env;
export default {
  port: env.PORT || 8000,
  ollama: env.OLLAMA_URL || 'http://localhost:11434',
  chatModel: env.CHAT_MODEL || 'llama3.2:3b',
  embedModel: env.EMBED_MODEL || 'nomic-embed-text',
  topK: Number(env.TOP_K || 4),
  minSim: Number(env.MIN_SIM || 0.60),     // tune with npm run eval
  imgMinSim: Number(env.IMG_MIN_SIM || 0.5),
  maxPdfMb: Number(env.MAX_PDF_MB || 20),
};
