import { NextRequest, NextResponse } from 'next/server';
import { appOrigin, errorResponse, HttpError, privateResponse, safeReturnPath } from '@/lib/auth/csrf';
import { createAuthClient } from '@/lib/auth/server';

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const cookies = new NextResponse();
  try {
    const code = request.nextUrl.searchParams.get('code');
    if (!code || code.length > 2048) throw new HttpError(400, 'This sign-in link is incomplete. Request a new link.');
    const client = createAuthClient(request, cookies);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw new HttpError(400, 'This link expired or was already used. Return to sign-in and request another.');
    const next = safeReturnPath(request.nextUrl.searchParams.get('next'));
    return privateResponse(NextResponse.redirect(new URL(next, appOrigin()), 303), cookies);
  } catch (error) {
    const failure = errorResponse(error, cookies);
    if (failure.status === 400 && request.headers.get('accept')?.includes('text/html')) {
      try {
        return privateResponse(NextResponse.redirect(new URL('/sign-in?link=invalid', appOrigin()), 303), cookies);
      } catch { return failure; }
    }
    return failure;
  }
}
