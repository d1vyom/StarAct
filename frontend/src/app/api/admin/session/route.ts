import { NextRequest, NextResponse } from 'next/server';
import { authBody, errorResponse, guardMutation, HttpError, privateResponse } from '@/lib/auth/csrf';
import { sessionCookieOptions } from '@/lib/auth/server';
import { ADMIN_COOKIE, upstreamUrl } from '@/lib/server/gateway';

export const dynamic = 'force-dynamic';
async function validate(token: string) {
  const response = await fetch(upstreamUrl('admin/require-token'), { headers: { 'X-Admin-Token': token }, cache: 'no-store', signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (!response.ok) throw new HttpError(response.status === 401 ? 401 : 503, response.status === 401 ? 'Team token rejected' : 'Team service unavailable');
}
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(ADMIN_COOKIE)?.value;
    if (!token) return privateResponse(NextResponse.json({ authenticated: false }));
    await validate(token);
    return privateResponse(NextResponse.json({ authenticated: true }));
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: NextRequest) {
  try {
    guardMutation(request);
    const input = await authBody(request);
    if (typeof input.token !== 'string' || !input.token || input.token.length > 512) throw new HttpError(422, 'Enter your team token');
    await validate(input.token);
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(ADMIN_COOKIE, input.token, { ...sessionCookieOptions(), maxAge: 28800 });
    return privateResponse(response);
  } catch (error) { return errorResponse(error); }
}
export async function DELETE(request: NextRequest) {
  try {
    guardMutation(request);
    const response = NextResponse.json({ authenticated: false });
    response.cookies.set(ADMIN_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
    return privateResponse(response);
  } catch (error) { return errorResponse(error); }
}
