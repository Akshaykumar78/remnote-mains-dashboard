/** The line under a folder's title: start it, go back, how it stands, and its priority. */
import type { ReactNode } from 'react';
import { TIERS, TIER_NAME, type Tier } from '../lib/config';
import { ago } from '../lib/days';
import type { Head } from '../lib/keeper';
import { STYLE } from './style';

interface Props {
  head: Head;
  start: () => void;
  back: () => void;
  /** no tier: back to the default order */
  tier: (tier?: Tier) => void;
}

export function FolderHead({ head, start, back, tier }: Props) {
  const f = head.facts;
  const at = f?.tier ? TIERS.indexOf(f.tier) : -1;
  const up: Tier | undefined = f?.tier ? TIERS[at - 1] : 'must';
  const down: Tier | undefined = f?.tier ? TIERS[at + 1] : 'light';
  const move = (to: Tier | undefined, label: string): ReactNode => (
    <button disabled={!to} aria-label={to ? `Move to ${TIER_NAME[to]}` : label} title={to ? `Move to ${TIER_NAME[to]}` : ''} onClick={() => to && tier(to)}>
      {label}
    </button>
  );
  const facts = f ? [f.pyqs && `${f.pyqs} PYQ${f.pyqs === 1 ? '' : 's'}`, f.each && `seen ${f.each}×`, f.last && `last seen ${ago(f.last, head.day)}`, head.weak && `${head.weak} weak`].filter(Boolean) : [];
  return (
    <div className="md md-head">
      <style>{STYLE}</style>
      <button className="go small" onClick={start}>
        Start
      </button>
      {head.planner && (
        <button className="alt" onClick={back}>
          Dashboard
        </button>
      )}
      <span className="facts">{facts.join(' · ')}</span>
      {/* left of the arrows, so they stay under the pointer when it appears */}
      {f?.chosen && !f.paper && (
        <button className="alt reset" title="Back to the default order" onClick={() => tier()}>
          Reset
        </button>
      )}
      {f && !f.paper && (
        <span className="tier" role="group" aria-label="Priority">
          {move(up, '↑')}
          <span className={f.tier ? `t-${f.tier}` : ''}>{f.tier ? TIER_NAME[f.tier] : 'Mixed'}</span>
          {move(down, '↓')}
        </span>
      )}
    </div>
  );
}
