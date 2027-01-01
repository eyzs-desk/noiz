import { NextResponse } from 'next/server';
import { isPostgresConfigured, listFolders, listMeetings } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const [folders, meetings] = await Promise.all([listFolders(), listMeetings()]);
  return NextResponse.json({
    ok: true,
    storage: isPostgresConfigured() ? 'vercel-postgres' : 'memory-seed',
    folders,
    meetings,
  });
}
