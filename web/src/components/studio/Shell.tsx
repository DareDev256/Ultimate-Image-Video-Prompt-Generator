import type { ReactNode } from 'react';

/** The black stage every studio page stands on. The rail itself is mounted once, in the root layout. */
export function Shell({ children }: { children: ReactNode }) {
  return <div className="st">{children}</div>;
}
