/** The dashboard on one screen: a pure view of the numbers and the saved choices. Topics live on their folder pages. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PLAN, SIZES, type Size } from '../lib/config';
import { addDays, ago, daysBetween, longDate, mondayOf } from '../lib/days';
import type { Snapshot, Topic } from '../lib/model';
import { doneIn, doneToday, forecast, nextBlock, openIn, planned, pyqsOf, sundayNote, toWrite, weakTopics, type Block, type DayPlan, type Pyq, type Saved } from '../lib/plan';
import { STYLE } from './style';

export interface Actions {
  /** the planned day, from this topic on */
  start(id: string): void;
  /** one topic on its own */
  review(topic: Topic): void;
  /** a folder's page */
  open(id: string): void;
  size(size: Size): void;
  swap(id: string): void;
  wrote(pyq: Pyq): void;
  pass(pyq: Pyq): void;
}
interface Props {
  snap: Snapshot;
  saved: Saved;
  plan: DayPlan;
  act: Actions;
}

const PAPERS = ['GS 1', 'GS 2', 'GS 3', 'GS 4', 'Other'];
/** Rows a list shows before "more"; the rest scrolls inside the list, never the page. */
const ROWS = 5;
const num = (n: number) => n.toLocaleString('en-IN');
const count = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
const what = (b: Block): string => [b.rev && `${b.rev} to revise`, b.fresh && `${b.fresh} new`].filter(Boolean).join(', ');
const place = (t: Topic) => `${t.name}: ${t.subject === t.name ? '' : `${t.subject}, `}${t.paper}`;

function List<T>({ items, row }: { items: T[]; row: (item: T) => ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <div className={all ? 'rows all' : 'rows'}>{(all ? items : items.slice(0, ROWS)).map(row)}</div>
      {items.length > ROWS && (
        <button className="alt more" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `${items.length - ROWS} more`}
        </button>
      )}
    </>
  );
}

/** A past question in four lines; when that cuts it off, a button shows the rest. */
function Question({ pyq, topic }: { pyq: Pyq; topic: string }) {
  const text = useRef<HTMLParagraphElement>(null);
  const [whole, setWhole] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const p = text.current;
    if (!p) return;
    const measure = () => setCut(p.scrollHeight > p.clientHeight + 1);
    measure();
    const seen = new ResizeObserver(measure); // the pane can change its width
    seen.observe(p);
    return () => seen.disconnect();
  }, []);
  return (
    <>
      <p ref={text} className={whole ? 'q whole' : 'q'}>
        {pyq.q}
      </p>
      <p className="src">
        {topic}, {pyq.y}, {pyq.m} marks
        {(cut || whole) && (
          <button className="alt" onClick={() => setWhole(!whole)}>
            {whole ? 'Less' : 'Read all'}
          </button>
        )}
      </p>
    </>
  );
}

export function Dashboard({ snap, saved, plan, act }: Props) {
  const byId = new Map(snap.topics.map((t) => [t.id, t]));
  const next = nextBlock(snap, plan);
  const lead = next && byId.get(next.id);
  const done = doneToday(snap);
  const blocks = plan.blocks.filter((b) => byId.has(b.id));
  const finished = blocks.filter((b) => openIn(b, byId.get(b.id)) === 0 && doneIn(b, byId.get(b.id)) > 0);
  const ahead = blocks.filter((b) => openIn(b, byId.get(b.id)) > 0);
  const left = ahead.reduce((n, b) => n + openIn(b, byId.get(b.id)), 0);
  const minutes = Math.max(1, Math.round((left * (snap.pace ?? 60)) / 60));
  const started = done > 0;
  const f = forecast(snap, saved);
  const weak = weakTopics(snap, saved);
  const write = toWrite(snap, saved);
  const note = sundayNote(snap, saved);

  const monday = addDays(mondayOf(snap.day), -49);
  const studied = Array.from({ length: 56 }, (_, i) => addDays(monday, i)).filter((d) => d <= snap.day);
  const reviews = studied.reduce((n, d) => n + (snap.calendar[d] ?? 0), 0);
  const level = (n: number) => (n === 0 ? 'l0' : n < 10 ? 'l1' : n < 25 ? 'l2' : 'l3');

  return (
    <div className="md md-page">
      <style>{STYLE}</style>
      <main>
        <div className="top">
          <h1>Mains</h1>
          <span className="left">
            {count(Math.max(0, daysBetween(snap.day, PLAN.exam)), 'day')} to {longDate(PLAN.exam, true)}
          </span>
        </div>

        <div className="focus">
          {next && lead ? (
            <div>
              <p className="why">{plan.easy && !started ? 'Welcome back. Half a day today, starting with' : started ? 'Carry on with' : 'Start with'}</p>
              <h2>
                <span>{lead.name}</span>
              </h2>
              <p className="facts">
                {lead.subject}, {lead.paper}. {lead.seen} of {count(lead.n, 'card')} seen{lead.last ? `, last opened ${ago(lead.last, snap.day)}` : ''}.
                {pyqsOf(lead).length ? ` Asked in ${count(pyqsOf(lead).length, 'PYQ')}.` : ''}
              </p>
              <button className="go" onClick={() => act.start(next.id)}>
                Start {count(left, 'card')}
              </button>
              <button className="alt" onClick={() => act.swap(next.id)}>
                Swap this
              </button>
            </div>
          ) : (
            <div>
              <p className="why">{snap.topics.length ? 'Done for today' : 'No cards yet'}</p>
              <h2>
                <span>{count(done, 'card')}</span>
              </h2>
              <p className="facts">Tomorrow starts fresh. Nothing carries over.</p>
              {plan.size !== 'long' && snap.topics.length > 0 && (
                <button className="alt" onClick={() => act.size(plan.size === 'short' ? 'normal' : 'long')}>
                  Keep going
                </button>
              )}
            </div>
          )}
          <div className="day">
            <b>
              {num(done)} of {num(plan.goal)} cards today
            </b>
            <span className="bar">
              <i className="st" style={{ width: `${Math.min(100, (done / Math.max(plan.goal, 1)) * 100)}%` }} />
            </span>
            <p>{left > 0 ? `About ${count(minutes, 'minute')} left.` : 'Nothing left for today.'}</p>
            <div className="seg" role="group" aria-label="Length of today">
              {(Object.keys(SIZES) as Size[]).map((s) => (
                <button key={s} aria-pressed={plan.size === s && !plan.easy} onClick={() => act.size(s)}>
                  {s === 'short' ? 'Short' : s === 'normal' ? 'Normal' : 'Long'} {SIZES[s]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="three">
          <section className="today">
            <h3>Today</h3>
            {finished.length > 0 && (
              <div className="row off">
                <span className="nm" title={finished.map((b) => byId.get(b.id)?.name).join(', ')}>
                  ✓ {finished.map((b) => byId.get(b.id)?.name).join(', ')}
                </span>
                <span className="r">{count(finished.reduce((n, b) => n + doneIn(b, byId.get(b.id)), 0), 'card')} done</span>
                <span />
              </div>
            )}
            <List
              items={ahead}
              row={(b) => {
                const t = byId.get(b.id) as Topic;
                const so = doneIn(b, t);
                return (
                  <div className="row" key={b.id}>
                    <button className="nm open" title={place(t)} onClick={() => act.open(t.id)}>
                      {t.name}
                    </button>
                    <span className="r">{so ? `${so} of ${planned(b)} done` : what(b)}</span>
                    <button className="act quiet" aria-label={`Swap ${t.name}`} onClick={() => act.swap(b.id)}>
                      Swap
                    </button>
                  </div>
                );
              }}
            />
          </section>

          <section className="weak">
            <h3>Weak portions</h3>
            {weak.length ? (
              <List
                items={weak}
                row={(t) => (
                  <div className="row" key={t.id}>
                    <button className="nm open" title={place(t)} onClick={() => act.open(t.id)}>
                      {t.name}
                    </button>
                    <span className="r">
                      {t.weak} of {t.n}
                    </span>
                    <button className="act" aria-label={`Start ${t.name}`} onClick={() => act.review(t)}>
                      Start
                    </button>
                  </div>
                )}
              />
            ) : (
              <p className="none">None. A card comes here after Forgot or Hard, and leaves after two Goods on different days.</p>
            )}
          </section>

          <section className="write">
            <h3>Write one answer</h3>
            {write ? (
              <>
                <Question key={write.pyq.i} pyq={write.pyq} topic={write.topic.name} />
                <button className="go small" onClick={() => act.wrote(write.pyq)}>
                  I wrote it
                </button>
                <button className="alt" onClick={() => act.pass(write.pyq)}>
                  Another
                </button>
              </>
            ) : (
              <p className="none">Finish a topic and one of its past questions comes here.</p>
            )}
          </section>
        </div>

        <div className="three">
          <section className="papers">
            <h3>
              {num(f.cards - f.unseen)} of {num(f.cards)} cards seen
            </h3>
            {PAPERS.map((p) => {
              const list = snap.topics.filter((t) => t.paper === p);
              if (!list.length) return null;
              const sum = (key: 'n' | 'seen' | 'strong') => list.reduce((n, t) => n + t[key], 0);
              const [n, seen, strong] = [sum('n'), sum('seen'), sum('strong')];
              return (
                <button className="row" key={p} title={`${strong} strong · ${seen - strong} seen, not strong yet · ${n - seen} not seen`} onClick={() => act.open(list[0].paperId)}>
                  <b>{p}</b>
                  <span className="bar">
                    {strong > 0 && <i className="st" style={{ width: `${(strong / n) * 100}%` }} />}
                    {seen > strong && <i className="se" style={{ width: `${((seen - strong) / n) * 100}%` }} />}
                  </span>
                  <span className="r">
                    {num(seen)} of {num(n)}
                  </span>
                </button>
              );
            })}
            <div className="leg">
              <span>
                <i className="l3" />
                Strong
              </span>
              <span>
                <i style={{ background: 'var(--seen)' }} />
                Seen
              </span>
              <span>
                <i className="l0" />
                Not seen
              </span>
            </div>
          </section>

          <section className="road">
            {note ? (
              <>
                <h3>This week</h3>
                {note.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </>
            ) : (
              <>
                <h3>The way to {longDate(PLAN.exam)}</h3>
                <p>
                  {f.toMake ? `All ${num(PLAN.target)} cards` : 'Every card'} seen once by about <b>{longDate(f.allSeen)}</b>, at {+f.rate.toFixed(1)} days a week.{f.fits ? '' : ' That is too late.'}
                </p>
                {f.waiting.length > 0 && (
                  <p title={f.waiting.map((id) => byId.get(id)?.name).join(', ')}>
                    {count(f.waiting.length, 'topic')} moved to the end of the queue.
                  </p>
                )}
                {f.toMake > 0 && f.runsOut && (
                  <p>
                    New cards here last until about <b>{longDate(f.runsOut)}</b>.
                  </p>
                )}
                {f.toMake > 0 && f.build.length > 0 && (
                  <p>
                    Build next: <b>{f.build[0].name}</b>, {f.build[0].cards ? count(f.build[0].cards, 'card') : 'no cards yet'} for {f.build[0].marks} marks a year.
                  </p>
                )}
              </>
            )}
          </section>

          <section>
            <h3>Last 8 weeks</h3>
            <div className="cal">
              {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((w, r) => [
                <span key={`w${r}`}>{w}</span>,
                ...Array.from({ length: 8 }, (_, c) => {
                  const day = addDays(monday, c * 7 + r);
                  if (day > snap.day) return <span key={day} />;
                  const n = snap.calendar[day] ?? 0;
                  return <span key={day} className={`c ${level(n)}`} title={`${longDate(day)}: ${count(n, 'review')}`} />;
                }),
              ])}
              <p>
                {count(reviews, 'review')}
                <br />
                on {count(studied.filter((d) => snap.calendar[d]).length, 'day')}
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
