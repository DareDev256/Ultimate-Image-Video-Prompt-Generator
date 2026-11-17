/**
 * Engine landing page (v2.5.0): server-rendered, so every prompt shown is in
 * the HTML for search engines and AI crawlers. Leads with the explained cards
 * (the phrase that made each image), then prompts by use, then the newest.
 */
import Image from 'next/image';
import Link from 'next/link';
import type { EnginePageData, EnginePrompt } from '@/lib/server/engine-pages';
import type { SwipeCard } from '@/lib/swipe-types';
import { SITE_URL } from '@/lib/site-config';
import { CopyPrompt } from './CopyPrompt';

const EXCERPT = 220;

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= EXCERPT) return flat;
  return flat.slice(0, EXCERPT).replace(/\s\S*$/, '') + '…';
}

function PromptCard({ p }: { p: EnginePrompt }) {
  return (
    <article className="ep-card">
      {p.image && (
        <div className="ep-img">
          <Image
            src={p.image}
            alt={`Image made with this prompt: ${p.title}`}
            fill
            sizes="(max-width: 640px) 100vw, 320px"
            // GitHub attachment links redirect to short-lived signed URLs the optimizer cannot fetch.
            unoptimized={p.image.startsWith('https://github.com/')}
          />
        </div>
      )}
      <div className="ep-body">
        <h4>{p.title}</h4>
        <p className="ep-excerpt">{excerpt(p.text)}</p>
        <details>
          <summary>Full prompt</summary>
          <pre>{p.text}</pre>
        </details>
        <div className="ep-foot">
          <CopyPrompt text={p.text} />
          <a href={p.byUrl} target="_blank" rel="noopener noreferrer">
            {p.by}
          </a>
        </div>
      </div>
    </article>
  );
}

function MoveCard({ c }: { c: SwipeCard }) {
  return (
    <article className="ep-card">
      <div className="ep-img">
        <Image src={c.img} alt={`Image whose prompt turns on "${c.hit}"`} fill sizes="(max-width: 640px) 100vw, 320px" />
      </div>
      <div className="ep-body">
        <p className="ep-snip">
          “{c.pre}
          <mark>{c.hit}</mark>
          {c.post}”
        </p>
        <p className="ep-why">{c.why}</p>
        <details>
          <summary>Full prompt</summary>
          <pre>{c.full}</pre>
        </details>
        <div className="ep-foot">
          <CopyPrompt text={c.full} />
          <a href={c.byUrl} target="_blank" rel="noopener noreferrer">
            {c.by}
          </a>
        </div>
      </div>
    </article>
  );
}

export function EnginePromptsPage({ data, fetched }: { data: EnginePageData; fetched: string }) {
  const { config, count, creators, cards, cardGroups, uses, newest, sources } = data;
  const n = count.toLocaleString('en-US');
  const url = `${SITE_URL}/${config.slug}`;
  const licence = sources.map((s) => s.label).join(' and ');

  const faq: [string, React.ReactNode, string][] = [
    [
      `Are these ${config.engine} prompts free to use?`,
      <>
        Yes. Every prompt here comes from an open collection:{' '}
        {sources.map((s, i) => (
          <span key={s.repo}>
            {i > 0 && '; '}
            <a href={s.repoUrl} target="_blank" rel="noopener noreferrer">
              {s.repo}
            </a>
            {s.url ? (
              <>
                , under <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>
              </>
            ) : null}
          </span>
        ))}
        . Copy and change them freely, and credit the creator named on each card. The sample images are the creators’ own outputs.
      </>,
      `Yes. Every prompt here comes from an open collection under ${licence}. Copy and change them freely, and credit the creator named on each card. The sample images are the creators’ own outputs.`,
    ],
    [
      'Can I make an image without paying?',
      config.wizard === 'nano-banana' ? (
        <>
          Yes. <Link href={`/create/${config.wizard}`}>The prompt builder</Link> runs Nano Banana Pro on this site&apos;s key, a few images a day.
          For more, add your own Gemini key in <Link href="/settings">Settings</Link>.
        </>
      ) : (
        <>
          Copy a prompt into ChatGPT, or add your own OpenAI key in <Link href="/settings">Settings</Link> to generate here.{' '}
          <Link href="/create/nano-banana">Nano Banana Pro</Link> is free to try on this site.
        </>
      ),
      config.wizard === 'nano-banana'
        ? 'Yes. The prompt builder runs Nano Banana Pro on this site’s key, a few images a day. For more, add your own Gemini key in Settings.'
        : 'Copy a prompt into ChatGPT, or add your own OpenAI key in Settings to generate here. Nano Banana Pro is free to try on this site.',
    ],
    [
      'How do I write my own?',
      <>
        Name five things: who is in the shot, where they are, where the light comes from, the lens, and the colour.{' '}
        <Link href={`/create/${config.wizard}`}>The builder</Link> asks those five as taps and shows the prompt as it grows.
      </>,
      'Name five things: who is in the shot, where they are, where the light comes from, the lens, and the colour. The builder asks those five as taps and shows the prompt as it grows.',
    ],
    [
      'Why are some prompts missing?',
      <>
        This page carries only prompts whose licence allows reuse, written in English, that work without uploading your own photo. Prompts
        whose sample image shows a real, recognisable person or suggestive framing are left out. The full library is in{' '}
        <Link href="/feed">the feed</Link>.
      </>,
      'This page carries only prompts whose licence allows reuse, written in English, that work without uploading your own photo. Prompts whose sample image shows a real, recognisable person or suggestive framing are left out.',
    ],
  ];

  const listed = [...cards.map((c) => ({ name: c.ing + ': ' + c.hit, image: c.img, by: c.by, byUrl: c.byUrl })),
    ...newest.map((p) => ({ name: p.title, image: p.image, by: p.by, byUrl: p.byUrl }))].slice(0, 30);
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${config.engine} prompts`,
      url,
      description: `${n} ${config.engine} prompts with the image each one made, credited to ${creators} creators.`,
      dateModified: fetched,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: listed.length,
        itemListElement: listed.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'CreativeWork',
            name: it.name,
            ...(it.image ? { image: it.image.startsWith('/') ? SITE_URL + it.image : it.image } : {}),
            author: { '@type': 'Person', name: it.by, url: it.byUrl },
          },
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(([q, , plain]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain } })),
    },
  ];

  return (
    <main className="ep-root">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav className="ep-top" aria-label="Site">
        <Link href="/">← Home</Link>
        <Link href="/feed">Every prompt</Link>
        <Link href={`/create/${config.wizard}`} className="is-accent">
          Make one
        </Link>
      </nav>

      <header className="ep-head">
        <span className="ep-readout">
          {n} prompts · {creators} creators · library fetched {fetched}
        </span>
        <h1>
          {/* A hyphenated name ("GPT-Image-2") stays on one line instead of breaking after the hyphen. */}
          {config.engine.split(' ').map((w, i) => (
            <span key={i} className={w.includes('-') ? 'ep-nowrap' : undefined}>
              {i > 0 ? ' ' : ''}
              {w}
            </span>
          ))}{' '}
          prompts
        </h1>
        <p className="ep-lede">
          {cards.length > 0
            ? `Real prompts with the image each one made, credited to the person who wrote it. Start with the ${cards.length} we took apart: each shows the one phrase that did the work, and why.`
            : 'Real prompts with the image each one made, credited to the person who wrote it, grouped by what you are making.'}
        </p>
        <div className="ep-ctas">
          <Link href={`/create/${config.wizard}`} className="ep-btn">
            Make one in five taps{config.wizard === 'nano-banana' ? ', free' : ''}
          </Link>
          {cards.length > 0 && (
            <Link href="/swipe" className="ep-btn is-ghost">
              Swipe through them
            </Link>
          )}
        </div>
      </header>

      {cardGroups.length > 0 && (
        <section className="ep-sec" aria-labelledby="ep-moves">
          <h2 id="ep-moves">The phrase that made it</h2>
          <p className="ep-intro">
            Each image below is a real {config.engine} output. The highlighted words are the part of the prompt that made the shot; the line
            under them says why.
          </p>
          {cardGroups.map((g) => (
            <div key={g.ing} className="ep-group">
              <h3>
                {g.ing} <span>{g.cards.length}</span>
              </h3>
              <div className="ep-grid">
                {g.cards.map((c) => (
                  <MoveCard key={c.id} c={c} />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {uses.length > 0 && (
        <section className="ep-sec" aria-labelledby="ep-uses">
          <h2 id="ep-uses">{config.engine} prompts by use</h2>
          {uses.map((u) => (
            <div key={u.id} className="ep-group">
              <h3>
                {u.label} <span>{u.count}</span>
              </h3>
              <div className="ep-grid">
                {u.examples.map((p) => (
                  <PromptCard key={p.id} p={p} />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {newest.length > 0 && (
        <section className="ep-sec" aria-labelledby="ep-new">
          <h2 id="ep-new">Newest in the library</h2>
          <div className="ep-grid">
            {newest.map((p) => (
              <PromptCard key={p.id} p={p} />
            ))}
          </div>
          <Link href="/feed" className="ep-btn is-ghost ep-more">
            Browse all {n} in the library
          </Link>
        </section>
      )}

      <section className="ep-sec ep-faq" aria-labelledby="ep-faq">
        <h2 id="ep-faq">Questions</h2>
        {faq.map(([q, a]) => (
          <div key={q}>
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>

      <p className="ep-source">
        Counted from the site&apos;s library, fetched {fetched}: {n} {config.engine} prompts pass this page&apos;s rules (a licence that
        allows reuse, English, no photo upload needed, no real person or suggestive sample image), from{' '}
        {sources.map((s) => `${s.repo} (${s.label}, ${s.count.toLocaleString('en-US')})`).join(', ')}. Credit and licences for every source are on{' '}
        <Link href="/sources">Sources</Link>.
      </p>
    </main>
  );
}
