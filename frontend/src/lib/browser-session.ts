/** Coordinate cookie refresh across tabs using the browser's native lock manager. */
export async function sessionFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const send = () => fetch(input, { ...init, credentials: 'same-origin', cache: 'no-store' });
  if (typeof navigator !== 'undefined' && navigator.locks) return await navigator.locks.request('staract-session', send);
  return send();
}

export interface BrowserSession {
  user: { id: string; email: string | null } | null;
  csrfToken: string;
  configured: boolean;
}

export async function browserSession(): Promise<BrowserSession> {
  const response = await sessionFetch('/api/session');
  if (!response.ok) throw new Error('Account service unavailable. Retry shortly.');
  return response.json();
}

export async function browserMutation(path: string, body?: unknown, method = 'POST'): Promise<Response> {
  return sessionFetch(path, { method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': await browserCsrf() }, body: JSON.stringify(body || {}) });
}

export async function browserCsrf(): Promise<string> {
  const response = await sessionFetch('/api/session?csrf=1');
  if (!response.ok) throw new Error('Request security service unavailable. Retry shortly.');
  return (await response.json()).csrfToken;
}
