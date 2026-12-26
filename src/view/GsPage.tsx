/**
 * One GS paper: its total on top, then one row per subject with its number of cards on the left and its broad heads
 * across. Pressing a head offers two things on it: Read opens its page in RemNote, Practice its cards in RemNote's own
 * flashcard window. Start practises the whole subject. A head is highlighted from left to right as its cards are done, like a printed syllabus; only the paper's own total is split into the four answers.
 */
import { useState } from 'react';
import { idsOf, type Deck } from '../lib/day';
import { headOf, rowOf } from '../lib/heads';
import { SHORT } from '../lib/memory';
import type { Topic } from '../lib/model';
import { count, Four } from './bits';

interface Props {
  deck: Deck;
  /** the paper's folder */
  id: string;
  /** opens these in RemNote's flashcard window */
  start: (topics: Topic[]) => void;
  /** opens their page to read */
  read: (topics: Topic[]) => void;
}

/** Groups in the order they first appear, which is the order in RemNote. */
function by(topics: Topic[], key: (t: Topic) => string): Array<[string, Topic[]]> {
  const out = new Map<string, Topic[]>();
  for (const t of topics) out.set(key(t), [...(out.get(key(t)) ?? []), t]);
  return [...out];
}

export function GsPage({ deck, id, start, read }: Props) {
  const [open, setOpen] = useState('');
  const topics = deck.topics.filter((t) => t.paperId === id);
  if (!topics.length) return null;
  const all = topics.flatMap(idsOf);
  const seen = (ids: string[]) => ids.filter((q) => deck.now.has(q)).length;

  const head = (row: string, name: string, mine: Topic[]) => {
    const ids = mine.flatMap(idsOf);
    const did = seen(ids);
    const whole = did === ids.length;
    const me = `${row}/${name}`;
    const pick = (go: (topics: Topic[]) => void) => () => {
      setOpen('');
      go(mine);
    };
    return (
      <div key={name} className="headcell" onKeyDown={(e) => e.key === 'Escape' && setOpen('')}>
        <button
          className={`strip${whole ? ' ok' : did ? ' begun' : ''}`}
          style={{ ['--p' as string]: `${+((did / ids.length) * 100).toFixed(1)}%` }}
          aria-label={`${row}, ${name}, ${did} of ${count(ids.length)} seen`}
          aria-expanded={open === me}
          onClick={() => setOpen(open === me ? '' : me)}
        >
          <span className="nm">{name}</span>
          <span className="k">{whole ? '✓' : did ? `${did}/${ids.length}` : ids.length}</span>
        </button>
        {open === me && (
          <div className="picks">
            <button aria-label={`Read ${name}`} onClick={pick(read)}>
              Read
            </button>
            <button aria-label={`Practice ${name}`} onClick={pick(start)}>
              Practice
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="gs-page">
      <div className="title">
        <h2>
          <span>{topics[0].paper}</span>
        </h2>
        <div className="day">
          <b>
            {seen(all)} of {count(all.length)} seen
          </b>
          <Four of={[0, 1, 2, 3].map((g) => all.filter((q) => deck.now.get(q)?.g === g).length)} n={all.length} />
          <p className="key">
            {SHORT.map((name, k) => (
              <span key={name}>
                <i style={{ background: `var(--g${k})` }} />
                {name}
              </span>
            ))}
          </p>
        </div>
      </div>
      {by(topics, rowOf).map(([name, mine]) => {
        return (
          <section className="sj" key={name}>
            <div className="sjn">
              <h3>{name}</h3>
              <p>
                {count(mine.flatMap(idsOf).length)}
                <button className="act" aria-label={`Start ${name}`} onClick={() => start(mine)}>
                  Start
                </button>
              </p>
            </div>
            <div className="heads">
              {by(mine, (t) => headOf(t).name)
                .sort(([, a], [, b]) => headOf(a[0]).at - headOf(b[0]).at)
                .map(([h, ts]) => head(name, h, ts))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
