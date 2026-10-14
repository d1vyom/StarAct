import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { boundedBody, errorResponse, guardMutation, HttpError, privateResponse } from '../auth/csrf';
import { createAuthClient, verifiedSession } from '../auth/server';

export const ADMIN_COOKIE = 'staract-admin';
type Policy = 'public' | 'optional' | 'user' | 'admin';
const routes: [RegExp, Partial<Record<string, Policy>>][] = [
  [/^(health|categories|transport\/vehicle-types)$/, { GET: 'public' }],
  [/^businesses$/, { GET: 'public', POST: 'user' }],
  [/^businesses\/\d+$/, { GET: 'public', PATCH: 'user' }],
  [/^businesses\/\d+\/verify$/, { POST: 'admin' }],
  [/^transport-partners$/, { GET: 'public', POST: 'user' }],
  [/^transport-partners\/\d+$/, { PATCH: 'user' }],
  [/^rfq$/, { POST: 'user' }],
  [/^rfq\/\d+(\/matches)?$/, { GET: 'user' }],
  [/^orders$/, { GET: 'admin', POST: 'user' }],
  [/^orders\/from-supply$/, { POST: 'user' }],
  [/^orders\/\d+$/, { GET: 'user' }],
  [/^orders\/\d+\/(accept|decline|cancel)$/, { POST: 'user' }],
  [/^bookings$/, { POST: 'user' }],
  [/^bookings\/quote$/, { POST: 'user' }],
  [/^bookings\/\d+$/, { GET: 'user' }],
  [/^bookings\/\d+\/(accept|decline|pickup|deliver|cancel)$/, { POST: 'user' }],
  [/^transport\/quote$/, { POST: 'user' }],
  [/^workspace\/(overview|businesses|vehicles|posts|inquiries|orders|jobs)$/, { GET: 'user' }],
  [/^posts$/, { GET: 'public', POST: 'user' }],
  [/^posts\/\d+$/, { GET: 'optional', PATCH: 'user' }],
  [/^posts\/\d+\/photo$/, { GET: 'optional', POST: 'user', DELETE: 'user' }],
  [/^posts\/\d+\/matches$/, { GET: 'user' }],
  [/^posts\/\d+\/rematch$/, { POST: 'user' }],
  [/^inquiries$/, { GET: 'user', POST: 'user' }],
  [/^inquiries\/\d+$/, { GET: 'user' }],
  [/^inquiries\/\d+\/(messages|orders)$/, { GET: 'user', POST: 'user' }],
  [/^admin\/(overview|require-token|transport-partners|legacy|audit)$/, { GET: 'admin' }],
  [/^admin\/inquiries\/\d+(\/messages)?$/, { GET: 'admin' }],
  [/^admin\/import\/template$/, { GET: 'admin' }],
  [/^admin\/import$/, { POST: 'admin' }],
  [/^admin\/import\/\d+$/, { GET: 'admin' }],
  [/^admin\/import\/\d+\/retry$/, { POST: 'admin' }],
  [/^admin\/(businesses|transport-partners)\/\d+\/(verify|owner)$/, { POST: 'admin' }],
  [/^admin\/legacy\/(orders|bookings)\/\d+$/, { POST: 'admin' }],
];
export function routePolicy(method: string, path: string): Policy | null {
  if (!/^[a-z0-9/-]+$/.test(path) || path.includes('//') || path.startsWith('/')) return null;
  return routes.find(([pattern]) => pattern.test(path))?.[1][method] || null;
}
export function upstreamUrl(path: string, search = ''): string {
  const base = process.env.API_URL || 'http://127.0.0.1:8000';
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new HttpError(503, 'API origin is not configured');
  return `${url.origin}/api/${path}${search}`;
}
export async function forwardApi(request: NextRequest, path: string[]): Promise<NextResponse> {
  const cookies = new NextResponse();
  try {
    const route = path.join('/');
    let policy = routePolicy(request.method, route);
    if (!policy) throw new HttpError(404, 'API route unavailable');
    if (request.method !== 'GET') guardMutation(request);
    if (route === 'businesses' && request.nextUrl.searchParams.get('view') === 'admin') policy = 'admin';
    // Construct headers from scratch: browser authority, cookies and host are never forwarded.
    const headers = new Headers({ Accept: request.headers.get('accept') || 'application/json' });
    const photoRoute = /^posts\/\d+\/photo$/.test(route);
    if (photoRoute && ['POST', 'DELETE'].includes(request.method)) {
      const version = request.headers.get('if-match');
      if (version) headers.set('If-Match', version);
    }
    if (policy === 'admin') {
      const token = request.cookies.get(ADMIN_COOKIE)?.value;
      if (!token) throw new HttpError(401, 'Team sign-in required');
      headers.set('X-Admin-Token', token);
    } else if (policy === 'user' || (policy === 'optional' && request.cookies.getAll().some(cookie => cookie.name.startsWith('staract-auth')))) {
      const session = await verifiedSession(createAuthClient(request, cookies));
      if (!session && policy === 'user') throw new HttpError(401, 'Sign in to continue');
      if (session) headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    let body: Uint8Array | undefined;
    if (!['GET', 'HEAD'].includes(request.method)) {
      const contentType = request.headers.get('content-type') || '';
      const multipart = ((route === 'admin/import' && request.method === 'POST') || (photoRoute && request.method === 'POST')) && contentType.startsWith('multipart/form-data;');
      body = await boundedBody(request, multipart ? 5 * 1024 * 1024 + 65536 : 65536);
      if (body.length && !multipart && !contentType.startsWith('application/json')) throw new HttpError(415, 'Send a JSON request');
      if (body.length) headers.set('Content-Type', contentType);
    }
    const upstream = await fetch(upstreamUrl(route, request.nextUrl.search), {
      method: request.method, headers, body: body?.length ? Buffer.from(body) : undefined,
      cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15000),
    });
    if (upstream.status >= 300 && upstream.status < 400) throw new HttpError(502, 'Unexpected API redirect');
    const safeHeaders = new Headers();
    for (const name of ['content-type', 'content-disposition', 'retry-after', 'x-content-type-options']) {
      const value = upstream.headers.get(name); if (value) safeHeaders.set(name, value);
    }
    return privateResponse(new NextResponse(upstream.body, { status: upstream.status, headers: safeHeaders }), cookies);
  } catch (error) { return errorResponse(error, cookies); }
}
