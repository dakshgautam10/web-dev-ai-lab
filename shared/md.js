// Tiny safe Markdown renderer for AI answers (HTML is escaped FIRST, then a few patterns are formatted).
// Supports: headings, **bold**, *italic*, `code`, ``` code blocks ```, lists, tables, > quotes, links.
window.renderMd = function renderMd(src) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const out = []; const lines = String(src || '').split('\n'); let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(esc(lines[i++])); i++; out.push(`<pre><code>${buf.join('\n')}</code></pre>`); continue; }
    if (/^\|.*\|\s*$/.test(line) && /^\|[\s:-]+\|/.test(lines[i + 1] || '')) {
      const row = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(esc(c.trim())));
      const head = row(line); i += 2; const body = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]));
      out.push(`<div class="table-wrap"><table class="data"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)/); if (h) { out.push(`<h${Math.min(h[1].length + 1, 4)}>${inline(esc(h[2]))}</h${Math.min(h[1].length + 1, 4)}>`); i++; continue; }
    if (/^\s*([-*•]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line); const items = [];
      while (i < lines.length && /^\s*([-*•]|\d+\.)\s+/.test(lines[i])) items.push(`<li>${inline(esc(lines[i++].replace(/^\s*([-*•]|\d+\.)\s+/, '')))}</li>`);
      out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
    }
    if (/^>\s?/.test(line)) { out.push(`<blockquote class="muted">${inline(esc(line.replace(/^>\s?/, '')))}</blockquote>`); i++; continue; }
    if (line.trim()) out.push(`<p>${inline(esc(line))}</p>`);
    i++;
  }
  return out.join('');
};
