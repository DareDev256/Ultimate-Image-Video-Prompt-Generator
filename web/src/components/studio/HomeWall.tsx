import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { StudioJob, StudioTile } from '@/lib/studio/apps';
import type { StudioFlow } from '@/lib/server/studio-apps';
import { VARY_LABELS } from '@/lib/studio/factory';
import { PressOrigin } from './PressOrigin';
import { defaultModel } from '@/lib/registry';

/** The CSS move a camera-move tile performs, by the wizard's own option text. */
const MOVE_CLASS: Record<string, string> = {
  'Slow push in toward subject': 'push',
  'Pull back to reveal scene': 'pull',
  'Pan left to right': 'pan',
  'Orbit around subject': 'orbit',
  'Drone rise and reveal': 'rise',
  'Tracking shot following movement': 'track',
  'Handheld, subtle shake': 'handheld',
};

function Tile({ tile, eager }: { tile: StudioTile; eager?: boolean }) {
  const ratio = tile.w / tile.h;
  return (
    <Link
      href={`/studio?app=${tile.id}`}
      className="st-tile"
      style={{ '--r': ratio.toFixed(3) } as CSSProperties}
      data-move={tile.move ? MOVE_CLASS[tile.move] : undefined}
      aria-label={`${tile.title}${tile.by ? `, prompt by ${tile.by}` : ''}. Open in the workspace, filled in.`}
    >
      <Image
        src={tile.image}
        alt=""
        width={tile.w}
        height={tile.h}
        sizes={`(max-width: 767px) ${Math.round(176 * ratio)}px, ${Math.round(250 * ratio)}px`}
        loading={eager ? 'eager' : 'lazy'}
      />
      {tile.move && <span className="st-tile-move">{tile.move}</span>}
      <span className="st-tile-cap">
        <span className="st-tile-name">
          {tile.title}
          {tile.by && <small>{tile.by}</small>}
        </span>
        <span className="st-tile-go" aria-hidden="true">
          Use
        </span>
      </span>
    </Link>
  );
}

function FlowTile({ flow, first }: { flow: StudioFlow; first: boolean }) {
  return (
    <Link
      href={flow.id === 'product' ? '/factory' : `/factory/${flow.id}`}
      className="st-tile"
      aria-label={`${flow.title}: ${flow.line}. Open in the Factory, filled in.`}
    >
      <Image
        src={flow.image}
        alt=""
        width={flow.w}
        height={flow.h}
        sizes="(max-width: 767px) 78vw, 40vw"
        priority={first}
      />
      <span className="st-flow-steps" aria-hidden="true">
        <span>Subject</span>
        <i />
        <span>Look</span>
        <i />
        <span>Shot</span>
        <i />
        <span className="is-x">
          {VARY_LABELS[flow.vary]} ×{flow.count}
        </span>
      </span>
      <span className="st-tile-cap">
        <span className="st-tile-name">
          {flow.title}
          <small>{flow.line}</small>
        </span>
        <span className="st-tile-go" aria-hidden="true">
          Run
        </span>
      </span>
    </Link>
  );
}

export function HomeWall({
  jobs,
  flows,
  promptCount,
  creatorCount,
}: {
  jobs: StudioJob[];
  flows: StudioFlow[];
  promptCount: number;
  creatorCount: number;
}) {
  return (
    <div className="st-home">
      <PressOrigin />
      <header className="st-top">
        <span className="st-word">
          Ultimate Prompt Generator <span>image and video</span>
        </span>
        <span className="st-top-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M2 9V2h7M17 2h7v7M24 17v7h-7M9 24H2v-7" />
            <rect x="10" y="10" width="6" height="6" fill="var(--accent)" stroke="none" />
          </svg>
        </span>
        <form className="st-start" action="/studio" role="search" aria-label="Start a prompt">
          <input name="p" placeholder="Describe a shot and press Enter" aria-label="Describe a shot" maxLength={1000} />
          <button type="submit">Create</button>
        </form>
        <span className="st-top-meta">
          9 engines · {promptCount.toLocaleString('en-US')} prompts · {creatorCount} credited creators
        </span>
      </header>

      <h1 className="st-vh">Ultimate Image and Video Prompt Generator: studio home</h1>

      <section aria-labelledby="st-flows">
        <div className="st-sec-head" style={{ marginTop: 0 }}>
          <h2 id="st-flows">Workflows</h2>
          <p>A chain of steps that writes a whole set. Opens in the Factory, filled in.</p>
        </div>
        <div className="st-flows">
          {flows.map((flow, i) => (
            <FlowTile key={flow.id} flow={flow} first={i === 0} />
          ))}
        </div>
      </section>

      {jobs.map((job, j) => (
        <section key={job.id} className="st-sec" aria-labelledby={`st-job-${job.id}`}>
          <div className="st-sec-head">
            <h2 id={`st-job-${job.id}`}>{job.label}</h2>
            <p>{job.line}</p>
            {job.id === 'look' && <Link href="/showcase">All looks</Link>}
            {job.id === 'photo' && <Link href="/feed">All {promptCount.toLocaleString('en-US')} prompts</Link>}
          </div>
          <div className="st-wall">
            {job.tiles.map((tile) => (
              <Tile key={tile.id} tile={tile} eager={j === 0} />
            ))}
          </div>
        </section>
      ))}

      <nav className="st-foot" aria-label="More">
        <Link href="/feed">Library of {promptCount.toLocaleString('en-US')} prompts</Link>
        <Link href={`/create/${defaultModel('image').id}`}>Guided taps, one question a screen</Link>
        <Link href="/swipe">Swipe and learn</Link>
        <Link href="/anatomy">Anatomy of a prompt</Link>
        <Link href="/sources">Sources and credits</Link>
        <Link href="/blur-face-in-photo">Blur a face in a photo</Link>
        <Link href="/blog">Blog</Link>
        <Link href="/about">About</Link>
        <Link href="/settings">Keys and defaults</Link>
      </nav>
    </div>
  );
}
