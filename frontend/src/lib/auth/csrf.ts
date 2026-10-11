import 'server-only';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const CSRF_COOKIE = 'staract-csrf';
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function appOrigin(): string {
  const value = process.env.APP_ORIGIN || 'http://localhost:3000';
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new HttpError(503, 'Application origin is not configured');
  }
  return value;
}
export function safeReturnPath(value: string | null): string {
  if (!value || value.length > 2048) return '/workspace';
  try {
    let decoded = value;
    for (let i = 0; i < 4 && decoded.includes('%'); i++) decoded = decodeURIComponent(decoded);
    if (!decoded.startsWith('/') || decoded.startsWith('//') || /[\\\x00-\x20\x7f%]/.test(decoded)) return '/workspace';
    if (new URL(decoded, 'https://local.invalid').origin !== 'https://local.invalid') return '/workspace';
    return value;
  } catch { return '/workspace'; }
}
export function guardMutation(request: Request): void {
  const cookie = request.headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(CSRF_COOKIE + '='))?.slice(CSRF_COOKIE.length + 1);
  const proof = request.headers.get('x-csrf-token');
  if (request.headers.get('origin') !== appOrigin() || !cookie || !proof || !/^[a-f0-9]{64}$/.test(cookie) || !/^[a-f0-9]{64}$/.test(proof) || !timingSafeEqual(Buffer.from(cookie), Buffer.from(proof))) {
    throw new HttpError(403, 'Refresh this page and try again. Request security check failed.');
  }
}
export function ensureCsrf(request: NextRequest, response: NextResponse): string {
  const existing = request.cookies.get(CSRF_COOKIE)?.value;
  const token = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : randomBytes(32).toString('hex');
  response.cookies.set(CSRF_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: appOrigin().startsWith('https:'), path: '/', maxAge: 86400 });
  return token;
}
export async function boundedBody(request: Request, limit: number): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length')) > limit) throw new HttpError(413, 'Request is too large');
  const reader = request.body?.getReader();
  const parts: Uint8Array[] = []; let total = 0;
  if (reader) {
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > limit) { await reader.cancel(); throw new HttpError(413, 'Request is too large'); }
        parts.push(value);
      }
    } finally { reader.releaseLock(); }
  }
  return Buffer.concat(parts, total);
}
export async function authBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Send a JSON request');
  try {
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(request, 16384)));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, 'Invalid request'); }
}
export function privateResponse(response: NextResponse, cookies?: NextResponse): NextResponse {
  if (cookies) for (const cookie of cookies.cookies.getAll()) response.cookies.set(cookie);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Pragma', 'no-cache'); response.headers.set('Expires', '0');
  response.headers.set('Vary', 'Cookie, Origin');
  return response;
}
export function errorResponse(error: unknown, cookies?: NextResponse): NextResponse {
  const status = error instanceof HttpError ? error.status : 503;
  const detail = error instanceof HttpError ? error.message : 'Service unavailable. Retry shortly or sign in again.';
  return privateResponse(NextResponse.json({ detail }, { status }), cookies);
}
