import { Shell } from '@/components/studio/Shell';
import { HomeWall } from '@/components/studio/HomeWall';
import { loadImagePrompts, loadVideoPrompts } from '@/lib/server/prompt-data';
import { loadStudioFlows, loadStudioJobs } from '@/lib/server/studio-apps';

/**
 * Home (v3.0): a wall of finished work you can run. Featured workflows open
 * the Factory filled in; every other tile opens the workspace filled in.
 * The landing page this replaced lives at /about.
 */
export default function HomePage() {
  // Counted from the bundled data at build time, never typed.
  const images = loadImagePrompts();
  const promptCount = images.length + loadVideoPrompts().length;
  const creators = new Set(images.map((p) => p.source?.name).filter(Boolean)).size;
  return (
    <Shell>
      <HomeWall jobs={loadStudioJobs()} flows={loadStudioFlows()} promptCount={promptCount} creatorCount={creators} />
    </Shell>
  );
}
