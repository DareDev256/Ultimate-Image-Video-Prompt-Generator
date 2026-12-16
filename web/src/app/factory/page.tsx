import type { Metadata } from 'next';
import { FactoryPage } from './FactoryPage';

export const metadata: Metadata = {
  title: 'Factory',
  description: 'Five connected steps (subject, look, shot, variations, set) that write a batch of prompts. Each step shows its result on its card.',
  alternates: { canonical: '/factory' },
};

export default function Page() {
  return <FactoryPage flowId="product" />;
}
