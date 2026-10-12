import { test, expect } from '@playwright/test';
import { forwardApi, routePolicy } from '../src/lib/server/gateway';
import { NextRequest } from 'next/server';

const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; });

test('only explicitly allowed API route and method pairs can be forwarded', () => {
  expect(routePolicy('GET', 'businesses')).toBe('public');
  expect(routePolicy('POST', 'businesses')).toBe('user');
  expect(routePolicy('GET', 'admin/overview')).toBe('admin');
  for (const path of ['https://evil.test', '//evil.test', '../auth/user', 'businesses/../admin/overview', 'businesses%2f1', 'admin/unknown', 'auth/request-otp']) {
    expect(routePolicy('GET', path)).toBeNull();
  }
  expect(routePolicy('DELETE', 'admin/overview')).toBeNull();
});

test('public gateway strips forged authority and preserves binary content privately', async () => {
  process.env.API_URL = 'http://127.0.0.1:18000';
  let headers: Headers | undefined;
  global.fetch = async (url, init) => {
    expect(String(url)).toBe('http://127.0.0.1:18000/api/businesses');
    headers = new Headers(init?.headers);
    return new Response('binary-test', { headers: { 'content-type': 'application/octet-stream', 'set-cookie': 'evil=1', 'access-control-allow-origin': '*' } });
  };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/businesses', { headers: { authorization: 'Bearer forged', 'x-admin-token': 'forged', 'x-session-token': 'forged', cookie: 'foreign=secret' } }), ['businesses']);
  expect(response.status).toBe(200);
  for (const header of ['authorization', 'x-admin-token', 'x-session-token', 'cookie']) expect(headers?.has(header)).toBe(false);
  expect(await response.text()).toBe('binary-test');
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});

test('admin authority can only come from its server cookie', async () => {
  global.fetch = async () => { throw new Error('Forged authority must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/overview', { headers: { 'x-admin-token': 'forged' } }), ['admin', 'overview']);
  expect(response.status).toBe(401);
});

test('cross-origin mutation is rejected before authentication or upstream calls', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  global.fetch = async () => { throw new Error('Cross-origin request must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/businesses', { method: 'POST', headers: { origin: 'https://evil.test' } }), ['businesses']);
  expect(response.status).toBe(403);
});

test('unknown route cannot select an external upstream', async () => {
  global.fetch = async () => { throw new Error('Unknown route must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/x'), ['https:', '', 'evil.test']);
  expect(response.status).toBe(404);
});

test('JSON bodies are bounded even without a trustworthy content-length', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  const csrf = 'a'.repeat(64);
  global.fetch = async () => { throw new Error('Oversize body must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/import', { method: 'POST', headers: { origin: 'https://staract.test', cookie: `staract-admin=isolated; staract-csrf=${csrf}`, 'x-csrf-token': csrf, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(65536) }) }), ['admin', 'import']);
  expect(response.status).toBe(413);
});

test('empty streamed action posts reach upstream without a JSON content type', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  process.env.API_URL = 'http://127.0.0.1:18000';
  const csrf = 'a'.repeat(64);
  global.fetch = async (_url, init) => {
    expect(init?.method).toBe('POST'); expect(init?.body).toBeUndefined();
    return Response.json({job_id: 1});
  };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/import/1/retry', {
    method: 'POST', body: '', headers: {origin:'https://staract.test', cookie:`staract-admin=isolated; staract-csrf=${csrf}`, 'x-csrf-token':csrf},
  }), ['admin','import','1','retry']);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({job_id:1});
});
