# AI Tutor (RAG + images), Node.js

## Run
1. Install Node 20+ and Ollama, then `ollama pull llama3.2:3b` and `ollama pull nomic-embed-text`.
2. Copy the six PNGs into `images/`.
3. `npm install && npm start`, open http://localhost:8000 and upload Sound.pdf.

## RAG pipeline
Ingest: PDF → two-column text cleanup → ~140-word chunks (30 overlap) → embeddings → `data/<topicId>/index.json`.
Chat: embed question → cosine similarity → top 4 → refuse below `MIN_SIM` → LLM answers from those chunks.

## Image retrieval
Each image's title, keywords and description are embedded. Score = 0.6 × question + 0.4 × answer similarity,
plus 0.03 per keyword match. Below `IMG_MIN_SIM`, or on refusal, no image is returned.

## Prompts
System prompt: see `SYSTEM` in `src/rag.js`. User: `CONTEXT: <chunks> QUESTION: <question> ANSWER:`

## API
`POST /upload` (field `file`), `POST /chat` `{topicId, question}`, `GET /images/:topicId`.
Errors: 400, 404, 413, 422, 503.

## Evaluation
`npm run eval -- Sound.pdf`. Record results before and after tuning here.

## Limitations
No follow-up memory, OCR or rate limiting. English only. Each upload gets a new topicId.
