import type { Metadata } from 'next';
import { EnginePromptsPage } from '@/components/engine/EnginePromptsPage';
import { engineMetadata, libraryFetched, loadEnginePage } from '@/lib/server/engine-pages';

// Named for the phrase people type (Google autocomplete, 2026-11-16). Built at
// deploy time from the bundled library; nothing here is typed by hand.
export const dynamic = 'force-static';

const SLUG = 'nano-banana-pro-prompts';

export function generateMetadata(): Metadata {
  return engineMetadata(SLUG);
}

export default function Page() {
  return <EnginePromptsPage data={loadEnginePage(SLUG)} fetched={libraryFetched()} />;
}
