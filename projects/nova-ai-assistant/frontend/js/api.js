// Calls Python Bridge methods through the local NOVA server (token-protected, 127.0.0.1 only).
export async function api(method, ...args) {
  // Web/phone version: links open in this browser (a new tab) instead of on a PC.
  if (window.NOVA_CLOUD && method === 'open_link') {
    window.open(String(args[0] || ''), '_blank', 'noopener');
    return { ok: true };
  }
  const res = await fetch(`/api/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Nova-Token': window.NOVA_TOKEN || '' },
    body: JSON.stringify({ args }),
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export const safe = (method, fallback = null, ...args) => api(method, ...args).catch((e) => {
  console.warn(method, e);
  return fallback;
});
