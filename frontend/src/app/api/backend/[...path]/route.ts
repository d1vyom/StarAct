import { NextRequest } from 'next/server';
import { forwardApi } from '@/lib/server/gateway';

export const dynamic = 'force-dynamic';
async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return forwardApi(request, (await context.params).path);
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
