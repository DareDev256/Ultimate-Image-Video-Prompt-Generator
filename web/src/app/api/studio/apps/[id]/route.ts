import { NextResponse } from 'next/server';
import { loadStudioApps } from '@/lib/server/studio-apps';

/**
 * One studio app (prompt, engine, shape, answers, credit) by id. Built once
 * per id at build time and served as a static file, so pressing a tile costs
 * one cached fetch and the home page does not ship 73 full prompts.
 */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return loadStudioApps().map((app) => ({ id: app.id }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const app = loadStudioApps().find((a) => a.id === id);
  if (!app) return NextResponse.json({ error: 'No such app' }, { status: 404 });
  return NextResponse.json(app);
}
