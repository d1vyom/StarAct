import 'server-only';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { appOrigin, HttpError, privateResponse } from './csrf';

export function sessionCookieOptions() {
  return { httpOnly: true, secure: appOrigin().startsWith('https:'), sameSite: 'lax' as const, path: '/' };
}
export function createAuthClient(request: NextRequest, response: NextResponse): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith('sb_secret_')) throw new HttpError(503, 'Managed authentication is not configured');
  return createServerClient(url, key, {
    auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false },
    cookieOptions: { name: 'staract-auth', ...sessionCookieOptions() },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) }) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, headers) => {
        for (const { name, value, options } of cookies) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, { ...options, ...sessionCookieOptions(), domain: undefined });
        }
        for (const [name, value] of Object.entries(headers || {})) response.headers.set(name, value);
        privateResponse(response);
      },
    },
  });
}
export function browserUser(user: User | null) {
  return user ? { id: user.id, email: user.email || null } : null;
}
export async function verifiedSession(client: SupabaseClient) {
  // getSession alone is not authority: provider validation must succeed first.
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (!error.status || error.status >= 500) throw new HttpError(503, 'Identity provider unavailable. Retry shortly.');
    return null;
  }
  if (!data.user || data.user.is_anonymous || !(data.user.email_confirmed_at || data.user.phone_confirmed_at)) return null;
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError || !sessionData.session || sessionData.session.user.id !== data.user.id) return null;
  return { user: data.user, accessToken: sessionData.session.access_token };
}
