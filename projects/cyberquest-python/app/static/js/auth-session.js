const updates = 'BroadcastChannel' in window ? new BroadcastChannel('cyberquest-auth') : null;
updates?.addEventListener('message', () => location.replace('/'));

function goToLogin() {
  const {pathname, search, hash} = location;
  const next = pathname.startsWith('/labs/') ? '?' + new URLSearchParams({next: pathname + search + hash}) : '';
  location.replace('/login' + next);
}

export const sessionReady = fetch('/api/auth/status', {cache: 'no-store'})
  .then(response => response.json())
  .then(data => {
    if (!data.authenticated) goToLogin();
    return data.identity;
  });

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

export async function signOut() {
  const response = await fetch('/api/auth/logout', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'
  });
  if (!response.ok) throw new Error('Шығу мүмкін болмады. Қайта көріңіз.');
  try { localStorage.removeItem('cyberquest-preferences-v2'); } catch {}
  updates?.postMessage('changed');
  location.replace('/login');
}

export function requireSession(response) {
  if (response.status === 401) {
    goToLogin();
    throw new Error('Сеанс аяқталды. Қайта кіріңіз.');
  }
}
