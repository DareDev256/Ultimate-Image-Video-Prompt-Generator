import type { Metadata } from 'next';
import { loadStudioFlows } from '@/lib/server/studio-apps';
import { FactoryPage } from '../FactoryPage';

export const dynamicParams = false;

export function generateStaticParams() {
  return loadStudioFlows().map((f) => ({ flow: f.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ flow: string }> }): Promise<Metadata> {
  const { flow } = await params;
  const f = loadStudioFlows().find((x) => x.id === flow);
  return {
    title: f ? `Factory: ${f.title}` : 'Factory',
    description: f ? `${f.title}. ${f.line}. Five connected steps that write the whole set.` : undefined,
    alternates: { canonical: flow === 'product' ? '/factory' : `/factory/${flow}` },
  };
}

export default async function Page({ params }: { params: Promise<{ flow: string }> }) {
  const { flow } = await params;
  return <FactoryPage flowId={flow} />;
}
