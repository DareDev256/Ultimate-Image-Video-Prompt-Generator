import { MENU, joinNames } from '@/lib/registry';
import type { Metadata } from 'next';
import { FeedClient } from '@/components/feed/FeedClient';
import { loadImagePrompts, loadVideoPrompts } from '@/lib/server/prompt-data';

// Counted from the bundled data at build time (it was typed as "1,300+").
const total = (loadImagePrompts().length + loadVideoPrompts().length).toLocaleString('en-US');

export const metadata: Metadata = {
  title: 'The Feed — Ultimate Image & Video Prompt Generator',
  description:
    `A scrolling timeline of ${total} AI prompts curated from open-source repos and X. ${joinNames(MENU.slice(0, 5).map((m) => m.label))} and more. Credit kept, prompts copyable, one-click remixable.`,
  openGraph: {
    title: 'The Feed — prompts that actually work',
    description: 'Editorial timeline of working AI prompts. 5 modern models. 5 sources. Credit kept.',
    type: 'website',
  },
};

export default function FeedPage() {
  return <FeedClient />;
}
