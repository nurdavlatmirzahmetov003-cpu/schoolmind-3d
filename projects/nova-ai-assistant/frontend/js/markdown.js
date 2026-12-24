// Safe Markdown: escape everything first, then add a known set of elements. Model text can never inject HTML.
import { t } from './i18n.js';

export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function inline(raw) {
  return esc(raw)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![*\w])\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, txt, url) => `<a href="${url}" data-url="${url}" class="md-link">${txt}</a>`);
}

export function markdown(source) {
  const lines = String(source ?? '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let list = '', para = [], table = [];
  const flushP = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const endList = () => { if (list) { out.push(`</${list}>`); list = ''; } };
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r)).map((r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
    const [head, ...body] = rows;
    out.push(`<div class="md-table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${
      body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    table = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*```([\w+#.-]*)\s*$/);
    if (fence) {
      flushP(); endList(); flushTable();
      const code = []; i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { code.push(lines[i]); i++; }
      out.push(`<div class="code-box"><div class="code-bar"><span>${esc((fence[1] || 'code').toUpperCase())}</span><button class="code-copy" type="button">${t('chat.copy')}</button></div><pre><code>${esc(code.join('\n'))}</code></pre></div>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) { flushP(); endList(); table.push(line); continue; }
    flushTable();
    if (!line.trim()) { flushP(); endList(); continue; }
    const h = line.match(/^\s*(#{1,4})\s+(.+)$/);
    if (h) { flushP(); endList(); const lv = Math.min(4, h[1].length + 1); out.push(`<h${lv}>${inline(h[2])}</h${lv}>`); continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { flushP(); endList(); out.push('<hr>'); continue; }
    const q = line.match(/^\s*>\s?(.*)$/);
    if (q) { flushP(); endList(); out.push(`<blockquote>${inline(q[1])}</blockquote>`); continue; }
    const b = line.match(/^\s*[-*+•]\s+(.+)$/), n = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const kind = b ? 'ul' : n ? 'ol' : '';
    if (kind) { flushP(); if (list !== kind) { endList(); out.push(`<${kind}>`); list = kind; } out.push(`<li>${inline((b || n)[1])}</li>`); continue; }
    if (list) endList();
    para.push(line.trim());
  }
  flushP(); endList(); flushTable();
  return out.join('');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.code-copy');
  if (!btn) return;
  const code = btn.closest('.code-box')?.querySelector('code')?.textContent || '';
  navigator.clipboard?.writeText(code).then(() => {
    btn.textContent = t('chat.copied');
    setTimeout(() => { btn.textContent = t('chat.copy'); }, 1500);
  }).catch(() => {});
});
