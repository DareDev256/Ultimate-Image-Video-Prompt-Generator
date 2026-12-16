import type { Metadata } from 'next';
import { Shell } from '@/components/studio/Shell';
import { Workspace } from '@/components/studio/Workspace';
import { STUDIO_LOOKS, loadStudioApps } from '@/lib/server/studio-apps';
import { toTile } from '@/lib/studio/apps';

export const metadata: Metadata = {
  title: 'Create',
  description:
    'The workspace: write a shot, tap the guided chips, pick an engine, shape and look, see the score, copy the prompt or make the picture.',
  alternates: { canonical: '/studio' },
};

// One starter per job, so the empty workspace shows the range in eight tiles.
const STARTERS = ['gen-097', 'look-28', 'move-09', 'gen-052', 'look-06', 'gen-057', 'gen-039', 'gen-112'];

export default function StudioPage() {
  const apps = loadStudioApps();
  const starters = STARTERS.map((id) => apps.find((a) => a.id === id)).filter((a) => !!a).map(toTile);
  const looks = STUDIO_LOOKS.map(({ id, name, image, phrase }) => ({ id, name, image, phrase }));
  return (
    <Shell>
      <Workspace looks={looks} starters={starters} />
    </Shell>
  );
}
