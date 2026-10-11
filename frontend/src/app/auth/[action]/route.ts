import { NextRequest, NextResponse } from 'next/server';
import { appOrigin, authBody, errorResponse, guardMutation, HttpError, privateResponse, safeReturnPath } from '@/lib/auth/csrf';
import { browserUser, createAuthClient, verifiedSession } from '@/lib/auth/server';

export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const cookies = new NextResponse();
  try {
    guardMutation(request);
    const { action } = await context.params;
    const input = await authBody(request);
    const client = createAuthClient(request, cookies);
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const next = safeReturnPath(typeof input.next === 'string' ? input.next : null);
    const callback = `${appOrigin()}/auth/callback?next=${encodeURIComponent(next)}`;
    if (['sign-in', 'sign-up', 'reset-request'].includes(action) && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) throw new HttpError(422, 'Enter a valid email');
    if (['sign-in', 'sign-up', 'reset-confirm'].includes(action) && (password.length < 8 || password.length > 128)) throw new HttpError(422, 'Use a password between 8 and 128 characters');
    let result;
    switch (action) {
      case 'sign-in': result = await client.auth.signInWithPassword({ email, password }); break;
      case 'sign-up': result = await client.auth.signUp({ email, password, options: { emailRedirectTo: callback } }); break;
      case 'google': {
        const oauth = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback, skipBrowserRedirect: true } });
        if (oauth.error || !oauth.data.url) throw new HttpError(503, 'Google sign-in is unavailable. Try email sign-in.');
        return privateResponse(NextResponse.json({ url: oauth.data.url }), cookies);
      }
      case 'reset-request': result = await client.auth.resetPasswordForEmail(email, { redirectTo: `${appOrigin()}/auth/callback?next=/reset-password` }); break;
      case 'reset-confirm': {
        if (!await verifiedSession(client)) throw new HttpError(401, 'Open your password recovery link again');
        result = await client.auth.updateUser({ password }); break;
      }
      case 'refresh': {
        const session = await verifiedSession(client);
        if (!session) throw new HttpError(401, 'Sign in again to continue');
        return privateResponse(NextResponse.json({ user: browserUser(session.user) }), cookies);
      }
      case 'sign-out': {
        result = await client.auth.signOut({ scope: 'local' });
        if (result.error) throw new HttpError(503, 'Could not end the provider session. Retry sign-out.');
        return privateResponse(NextResponse.json({ user: null }), cookies);
      }
      default: throw new HttpError(404, 'Authentication action unavailable');
    }
    if (result.error) {
      const status = result.error.status === 429 ? 429 : result.error.status && result.error.status < 500 ? 400 : 503;
      throw new HttpError(status, action === 'sign-in' ? 'Sign-in failed. Check your email, password and confirmation, then retry.' : 'Request could not be completed. Check your details and retry.');
    }
    // Do not serialize Supabase data: it contains access and refresh credentials.
    return privateResponse(NextResponse.json({ ok: true, next, message: action === 'sign-up' || action === 'reset-request' ? 'Check your email for the next step.' : 'Account updated.' }), cookies);
  } catch (error) { return errorResponse(error, cookies); }
}
