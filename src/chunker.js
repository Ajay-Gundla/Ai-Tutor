const HEADING = /^\d{1,2}\.\d(\.\d)?\s+[A-Za-z].{2,80}$/;
const count = s => s.split(/\s+/).length;

export function chunkPages(pages, target = 140, overlap = 30) {
  const chunks = [];
  let section = 'Introduction', buf = [], fresh = false;

  const flush = keepTail => {
    const text = buf.map(b => b.s).join(' ');
    if (fresh && count(text) >= 15)
      chunks.push({ text, section, pages: [...new Set(buf.map(b => b.page))] });
    const tail = [];
    for (let i = buf.length - 1, n = 0; keepTail && i >= 0 && n < overlap; i--) {
      tail.unshift(buf[i]);
      n += count(buf[i].s);
    }
    buf = tail;
    fresh = false;
  };

  for (const { page, text } of pages) {
    // headings become their own block; other hard-wrapped lines are joined
    const blocks = text.split('\n').reduce((out, line) => {
      if (HEADING.test(line)) out.push({ heading: line }, { body: '' });
      else out.at(-1).body += ' ' + line;
      return out;
    }, [{ body: '' }]);

    for (const block of blocks) {
      if (block.heading) { flush(false); section = block.heading; continue; }
      for (const sentence of block.body.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9(])/)) {
        const words = sentence.split(/\s+/).filter(Boolean);
        for (let i = 0; i < words.length; i += target) {
          buf.push({ s: words.slice(i, i + target).join(' '), page });
          fresh = true;
          if (count(buf.map(b => b.s).join(' ')) >= target) flush(true);
        }
      }
    }
  }
  flush(false);
  return chunks;
}
