import { notFound } from 'next/navigation';
import { Shell } from '@/components/studio/Shell';
import { Factory } from '@/components/studio/Factory';
import { STUDIO_LOOKS, loadStudioFlows } from '@/lib/server/studio-apps';

/** Shared by /factory (the product flow) and /factory/[flow]. */
export function FactoryPage({ flowId }: { flowId: string }) {
  const flows = loadStudioFlows();
  const flow = flows.find((f) => f.id === flowId);
  if (!flow) notFound();
  const looks = STUDIO_LOOKS.map(({ id, name, image, phrase }) => ({ id, name, image, phrase }));
  return (
    <Shell>
      {/* The key resets the cards when you move between workflows. */}
      <Factory key={flow.id} flow={flow} flows={flows.map(({ id, title }) => ({ id, title }))} looks={looks} />
    </Shell>
  );
}
