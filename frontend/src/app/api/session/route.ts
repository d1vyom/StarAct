import { NextRequest, NextResponse } from 'next/server';
import { ensureCsrf, errorResponse, privateResponse } from '@/lib/auth/csrf';
import { browserUser, createAuthClient, verifiedSession } from '@/lib/auth/server';

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const cookies = new NextResponse();
  try {
    const csrfToken = ensureCsrf(request, cookies);
    if (request.nextUrl.searchParams.get('csrf') === '1') return privateResponse(NextResponse.json({ csrfToken }), cookies);
    const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
    const session = configured ? await verifiedSession(createAuthClient(request, cookies)) : null;
    return privateResponse(NextResponse.json({ user: browserUser(session?.user || null), csrfToken, configured }), cookies);
  } catch (error) { return errorResponse(error, cookies); }
}
