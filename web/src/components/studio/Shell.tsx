import type { ReactNode } from 'react';
import { Rail } from './Rail';

/** Rail plus the black stage every studio page stands on. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <Rail />
      <div className="st">{children}</div>
    </>
  );
}
