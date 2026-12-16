'use client';

/**
 * The studio rail: a bar that never moves. Left edge on desktop, bottom edge
 * on phones (five tabs a thumb can reach).
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, GalleryVerticalEnd, House, Images, Settings, SquarePen, Workflow } from 'lucide-react';

const ITEMS = [
  { href: '/', label: 'Home', icon: House, match: (p: string) => p === '/' },
  { href: '/studio', label: 'Create', icon: SquarePen, match: (p: string) => p.startsWith('/studio') },
  { href: '/factory', label: 'Factory', icon: Workflow, match: (p: string) => p.startsWith('/factory') },
  { href: '/swipe', label: 'Swipe', icon: GalleryVerticalEnd, match: (p: string) => p.startsWith('/swipe') },
  { href: '/feed', label: 'Library', icon: Images, match: (p: string) => p.startsWith('/feed') || p.startsWith('/showcase') || p.startsWith('/gallery') || p.startsWith('/sources') },
];
const DESK = [
  { href: '/anatomy', label: 'Learn', icon: BookOpen },
];

/**
 * Pages that stand on the rail. The swipe feed, the tap wizard and the photo
 * editor are full-screen tools with their own chrome and stay without it.
 */
const RAILED = ['/studio', '/factory', '/feed', '/showcase', '/anatomy', '/sources', '/settings', '/blog', '/gallery'];
export function hasRail(path: string): boolean {
  return path === '/' || RAILED.some((p) => path === p || path.startsWith(`${p}/`));
}

export function Rail() {
  const path = usePathname() ?? '/';
  if (!hasRail(path)) return null;
  return (
    <nav className="st-rail" aria-label="Studio">
      <Link href="/" className="st-rail-mark" aria-label="Ultimate Image and Video Prompt Generator, home">
        {/* Viewfinder corners: the frame you are about to fill. */}
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M2 9V2h7M17 2h7v7M24 17v7h-7M9 24H2v-7" />
          <rect x="10" y="10" width="6" height="6" fill="var(--accent)" stroke="none" />
        </svg>
      </Link>
      {ITEMS.map(({ href, label, icon: Icon, match }) => (
        <Link key={href} href={href} className="st-rail-item" aria-current={match(path) ? 'page' : undefined}>
          <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
          {label}
        </Link>
      ))}
      {DESK.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="st-rail-item is-desk" aria-current={path.startsWith(href) ? 'page' : undefined}>
          <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
          {label}
        </Link>
      ))}
      <span className="st-rail-gap" />
      <Link href="/settings" className="st-rail-item is-desk" aria-current={path.startsWith('/settings') ? 'page' : undefined}>
        <Settings size={20} strokeWidth={1.8} aria-hidden="true" />
        Keys
      </Link>
    </nav>
  );
}
