/** Small pieces both pages use. */
import { useEffect, useRef } from 'react';
import { NAMES } from '../lib/memory';

export const count = (n: number): string => `${n.toLocaleString('en-IN')} card${n === 1 ? '' : 's'}`;

/** Cards by their last answer, easiest first; what is left of the bar is not done. */
export const Four = ({ of, n }: { of: number[]; n: number }) => (
  <span className="bar" role="img" aria-label={NAMES.map((name, k) => `${of[k]} ${name}`).join(', ')}>
    {[3, 2, 1, 0].map((k) => of[k] > 0 && <i key={k} style={{ background: `var(--g${k})`, width: `${(of[k] / n) * 100}%` }} />)}
  </span>
);

/** Keys pressed while this window has the focus. The handler returns true when it used the key. */
export function useKeys(on: (key: string) => boolean | void): void {
  const now = useRef(on);
  now.current = on;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      // Space and Enter on a button belong to the button
      const own = (e.key === ' ' || e.key === 'Enter') && !!(e.target as HTMLElement)?.closest?.('button');
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !own && now.current(e.key)) e.preventDefault();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
}
