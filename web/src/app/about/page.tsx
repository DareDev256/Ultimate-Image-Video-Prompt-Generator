import { MENU, joinNames } from '@/lib/registry';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HeroShowreel } from '@/components/hero/HeroShowreel';
import { LandingSections } from '@/components/landing/LandingSections';
import { loadImagePrompts, loadVideoPrompts } from '@/lib/server/prompt-data';

export const metadata: Metadata = {
  title: 'About',
  description: 'What the Ultimate Image and Video Prompt Generator is: nine engines, a library of prompts with credited creators, a scorer and a guided wizard.',
  alternates: { canonical: '/about' },
};

/**
 * The landing page that was the home until v3.0, kept whole: the studio took
 * its place at /, and this is where the explanation lives now.
 */
export default function AboutPage() {
  const promptCount = loadImagePrompts().length + loadVideoPrompts().length;
  return (
    <main className="relative min-h-screen">
      <HeroShowreel
        variant="landing"
        eyebrow={`Nine engines · ${promptCount.toLocaleString('en-US')} prompts · zero blank boxes`}
        headline={['Make the shot,', 'skip the blank box.']}
        highlightIndex={1}
        subhead={`${MENU.length} current engines side by side: ${joinNames(MENU.slice(0, 6).map((m) => m.label))} and more. Wizard, feed, sources, anatomy of a prompt. No fluff.`}
      >
        {/* Primary CTA — locked copy. */}
        <Link href="/studio" className="btn btn-primary" style={{ paddingInline: '1.75rem' }}>
          <span>Prompt</span>
          <ArrowRight size={16} />
        </Link>
        <Link href="/" className="btn btn-ghost">
          The studio
        </Link>
        <Link href="/swipe" className="btn btn-ghost">
          Swipe and learn
        </Link>
        <Link href="/feed" className="btn btn-ghost">
          The feed
        </Link>
        <Link href="/anatomy" className="btn btn-ghost">
          Anatomy of a prompt
        </Link>
      </HeroShowreel>
      <LandingSections />
    </main>
  );
}
