import { NextRequest, NextResponse } from 'next/server';
import { appOrigin, authBody, errorResponse, guardMutation, HttpError, privateResponse, safeReturnPath } from '@/lib/auth/csrf';
import { browserUser, createAuthClient, verifiedSession } from '@/lib/auth/server';
import { emailDelivery } from '@/lib/auth/email-delivery';

export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const cookies = new NextResponse();
  try {
    guardMutation(request);
    const { action } = await context.params;
    const input = await authBody(request);
    if (action === 'google') throw new HttpError(410, 'Use email and password to access StarAct.');
    const client = createAuthClient(request, cookies);
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const next = safeReturnPath(typeof input.next === 'string' ? input.next : null);
    const callback = `${appOrigin()}/auth/callback?next=${encodeURIComponent(next)}`;
    if (['sign-in', 'sign-up', 'reset-request', 'resend-confirmation'].includes(action) && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) throw new HttpError(422, 'Enter a valid email');
    if (['sign-in', 'sign-up', 'reset-confirm'].includes(action) && (password.length < 8 || password.length > 128)) throw new HttpError(422, 'Use a password between 8 and 128 characters');
    let result;
    switch (action) {
      case 'sign-in': result = await client.auth.signInWithPassword({ email, password }); break;
      case 'sign-up': result = await client.auth.signUp({ email, password, options: { emailRedirectTo: callback } }); break;
      case 'resend-confirmation': result = await client.auth.resend({type:'signup',email,options:{emailRedirectTo:callback}}); break;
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
      if(status===429)throw new HttpError(429,'Too many account requests. Wait a minute and try again.');
      throw new HttpError(status, action === 'sign-in' ? 'Sign-in failed. Check your email and password, or reset your password. If your email is unconfirmed, request a confirmation link.' : 'Request could not be completed. Check your details and retry.');
    }
    // Do not serialize Supabase data: it contains access and refresh credentials.
    const delivery=['sign-up','reset-request','resend-confirmation'].includes(action)?emailDelivery():{};
    return privateResponse(NextResponse.json({ ok: true, next, ...delivery, message: action === 'sign-up' || action === 'reset-request' || action === 'resend-confirmation' ? 'Check your email for the next step.' : 'Account updated.' }), cookies);
  } catch (error) { return errorResponse(error, cookies); }
}
