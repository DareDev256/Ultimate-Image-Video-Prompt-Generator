'use client';

import { useState } from 'react';

/** Copy one prompt's full text; says "Copied" for 1.5 s, or that the browser blocked it. */
export function CopyPrompt({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'blocked'>('idle');
  return (
    <button
      type="button"
      className="ep-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState('done');
        } catch {
          setState('blocked');
        }
        setTimeout(() => setState('idle'), 1500);
      }}
    >
      {state === 'done' ? 'Copied' : state === 'blocked' ? 'Copy blocked' : 'Copy prompt'}
    </button>
  );
}
