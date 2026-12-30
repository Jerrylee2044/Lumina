function sanitizeTerminalText(input) {
  let text = String(input || '').replace(/\r\n/g, '\n');
  text = text.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '');
  text = text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
  text = text.replace(/\x1b[()][A-Za-z0-9]/g, '');
  text = text.replace(/\x1b[@-Z\\-_]/g, '');
  text = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
  text = text
    .split('\n')
    .map((line) => {
      const visible = line.includes('\r') ? (line.split('\r').filter(Boolean).pop() || '') : line;
      return visible.replace(/[ \t]+$/, '');
    })
    .join('\n');
  text = text.replace(/\n{4,}/g, '\n\n\n');
  return text.replace(/^\n+/, '').replace(/\s+$/, '');
}

function terminalDelta(prevText, nextText) {
  const prev = String(prevText || '');
  const next = String(nextText || '');
  if (!next) return '';
  if (!prev) return next;
  if (next === prev) return '';
  if (next.startsWith(prev)) return next.slice(prev.length);
  if (prev.startsWith(next)) return '';
  const anchor = prev.slice(-800);
  if (anchor) {
    const idx = next.indexOf(anchor);
    if (idx >= 0) return next.slice(idx + anchor.length);
  }
  for (let len = Math.min(prev.length, 600); len >= 40; len -= 40) {
    const probe = prev.slice(-len);
    const pos = next.lastIndexOf(probe);
    if (pos >= 0) return next.slice(pos + len);
  }
  return next;
}

function looksLikeShellPrompt(text) {
  const lines = String(text || '')
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .filter((line) => line.trim());
  if (!lines.length) return false;
  const last = lines[lines.length - 1].trim();
  if (!last || last.length > 160) return false;
  return /[$#%>❯➜λ]\s*$/.test(last);
}

module.exports = { sanitizeTerminalText, terminalDelta, looksLikeShellPrompt };
