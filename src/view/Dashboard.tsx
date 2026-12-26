/** One screen, one Start. The dashboard, and the page a past question is written from. */
import { useRef, useState } from 'react';
import { PAPERS, PLAN, SIZES, type Size } from '../lib/config';
import { addDays, daysBetween, longDate, mondayOf } from '../lib/days';
import { answersByDay, groups, sizeOf, tasksOf, today, unread, type Deck, type Saved, type Task } from '../lib/day';
import { NAMES, SHORT } from '../lib/memory';
import { count, Four, useKeys } from './bits';

const NOT = 'Not done';
/** A second click this soon after the first belongs to the same double click. */
const DOUBLE_MS = 600;

export interface Actions {
  /** the planned day, or a set from the table */
  start: (name: string, ids: string[]) => void;
  openPaper: (id: string) => void;
  /** back to the page underneath */
  close: () => void;
  size: (size: Size) => void;
  tick: (pyq: number) => void;
  another: (pyq: number) => void;
}

/** Every day up to the exam; a brighter square is a fuller day. */
function Heat({ name, unit, of, steps, day, first }: { name: string; unit: string; of: Record<string, number>; steps: [number, number]; day: string; first: string }) {
  const from = mondayOf(first);
  const weeks = Math.floor(daysBetween(from, PLAN.exam) / 7) + 1;
  const at = (week: number, d: number) => addDays(from, week * 7 + d);
  const done = Object.entries(of).filter(([d, n]) => n > 0 && d >= from && d <= day);
  const total = done.reduce((n, [, k]) => n + k, 0);
  const level = (n: number) => (!n ? '' : n < steps[0] ? 'l1' : n < steps[1] ? 'l2' : 'l3');
  const cols = Array.from({ length: weeks }, (_, i) => i);
  return (
    <section>
      <div className="awh" style={{ margin: 0 }}>
        <h3>{name}</h3>
        <span>{total ? `${total.toLocaleString('en-IN')} on ${done.length} day${done.length === 1 ? '' : 's'}` : 'none yet'}</span>
      </div>
      <div className="hm" style={{ ['--weeks' as string]: weeks }}>
        <span />
        {cols.map((c) => (
          <span key={c} className="m">
            {c && at(c, 6).slice(5, 7) !== at(c, -1).slice(5, 7) ? longDate(at(c, 6)).split(' ')[1].slice(0, 3) : ''}
          </span>
        ))}
        {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((w, i) => [
          <span key={`w${i}`}>{w}</span>,
          ...cols.map((c) => {
            const d = at(c, i);
            const n = of[d] ?? 0;
            if (d > PLAN.exam) return <span key={d} />;
            const title = d === PLAN.exam ? `Exam, ${longDate(d)}` : d > day ? longDate(d) : `${longDate(d)}: ${n} ${unit}${n === 1 ? '' : 's'}`;
            return <i key={d} className={`${d > day ? 'to' : level(n)}${d === PLAN.exam ? ' x' : ''}`} title={title} />;
          }),
        ])}
      </div>
    </section>
  );
}

/** One question on the whole window; after "I wrote it" the next one comes by itself. */
function Write({ list, at, tick, another, move, stop }: { list: Task[]; at: number; tick: (i: number) => void; another: (i: number) => void; move: (at: number) => void; stop: () => void }) {
  const x = list[at];
  useKeys((k) => (k === 'Escape' ? (stop(), true) : false));
  const wroteAt = useRef(-Infinity);
  const wrote = () => {
    if (Date.now() - wroteAt.current < DOUBLE_MS) return; // the next question's button stands in the same place
    wroteAt.current = Date.now();
    tick(x.pyq.i);
    const next = list.map((_, k) => (at + 1 + k) % list.length).find((k) => k !== at && !list[k].done);
    if (next === undefined) stop();
    else move(next);
  };
  return (
    <>
      <div className="line">
        <i style={{ width: `${(list.filter((t) => t.done).length / list.length) * 100}%` }} />
      </div>
      <div className="ptop">
        <b>Write</b>
        <span className="on">
          {x.topic.name}, {x.topic.paper}
        </span>
        <span className="ct">
          {at + 1} of {list.length}
        </span>
        <button className="alt" onClick={stop}>
          Stop
        </button>
      </div>
      <div className="body">
        <div className="in">
          <h2>{x.pyq.q}</h2>
          <p className="src">
            {x.pyq.y}, {x.pyq.m} marks{x.again ? ', written once before' : ''}
          </p>
          <div className="one">
            {x.done ? (
              <>
                <span>Written ✓</span>
                <button className="alt" onClick={() => tick(x.pyq.i)}>
                  Undo
                </button>
              </>
            ) : (
              <>
                <button className="go" onClick={wrote}>
                  I wrote it
                </button>
                <button className="alt" onClick={() => another(x.pyq.i)}>
                  Another question
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function Dashboard({ deck, saved, act }: { deck: Deck; saved: Saved; act: Actions }) {
  const { day } = deck;
  const [writing, setWriting] = useState<number>();
  const size = sizeOf(saved, day);
  const { goal, did, left, revise } = today(deck, size);
  const tasks = tasksOf(deck, saved);
  const go = () => act.start(did ? 'Carry on' : 'Today', left);
  const open = writing !== undefined && writing < tasks.length;
  useKeys((k) => {
    if (open) return false;
    if (k === 'Escape') return act.close(), true;
    return left.length > 0 && (k === ' ' || k === 'Enter') && (go(), true);
  });

  if (open) return <Write list={tasks} at={writing} tick={act.tick} another={act.another} move={setWriting} stop={() => setWriting(undefined)} />;

  const fresh = left.slice(revise).map((q) => deck.topicOf.get(q));
  const lead = fresh[0];
  const papers = [...new Set(fresh.map((t) => t?.paper))];
  const from = papers.length > 1 ? `${papers.slice(0, -1).join(', ')} and ${papers[papers.length - 1]}` : papers[0];
  const written = tasks.filter((t) => t.done).length;
  const todo = tasks.findIndex((t) => !t.done);
  const first = [PLAN.writeFrom, ...Object.keys(deck.calendar)].sort()[0];
  const heatFrom = first > PLAN.start ? first : PLAN.start; // an older practice day must not squeeze the squares
  return (
    <main className="home">
      <div className="top">
        <h1>Mains</h1>
        <span className="left">
          {daysBetween(day, PLAN.exam)} days to {longDate(PLAN.exam, true)}
        </span>
      </div>
      <div className="focus">
        {left.length ? (
          <div>
            <p className="why">{did ? 'Carry on with' : 'Start with'}</p>
            <h2>
              <span>{revise ? `${count(revise)} to revise` : lead?.name}</span>
            </h2>
            <p className="facts">
              {revise
                ? from
                  ? `Then ${left.length - revise} new from ${from}.`
                  : 'The ones you are most likely to have forgotten.'
                : lead && `${lead.subject}, ${lead.paper}. ${lead.cards.filter(([q]) => deck.now.has(q)).length} of ${count(lead.cards.length)} seen.`}
            </p>
            <button className="go" onClick={go}>
              Start {count(left.length)}
            </button>
          </div>
        ) : (
          <div>
            <p className="why">Done for today</p>
            <h2>
              <span>{count(did)}</span>
            </h2>
            <p className="facts">Tomorrow starts fresh. Nothing carries over.</p>
          </div>
        )}
        <div className="day">
          <b>
            {did} of {Math.max(goal, did)} cards today
          </b>
          <span className="bar">
            <i style={{ width: `${goal ? Math.min(100, (did / goal) * 100) : 0}%` }} />
          </span>
          <p>{left.length ? `About ${Math.max(1, Math.round((left.length * deck.pace) / 60))} minutes left.` : 'Nothing left for today.'}</p>
          <div className="seg" role="group" aria-label="Length of today">
            {(Object.keys(SIZES) as Size[]).map((s) => (
              <button key={s} aria-pressed={s === size} onClick={() => act.size(s)}>
                {s} {SIZES[s]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="five">
        <h3>
          {deck.now.size.toLocaleString('en-IN')} of {count(deck.topicOf.size)} seen
        </h3>
        {[...SHORT, NOT].map((n, k) => (
          <span key={n} className={k ? 'hd' : 'hd f'} style={{ ['--c' as string]: k < 4 ? `var(--g${k})` : 'var(--track)' }}>
            <i />
            {n}
          </span>
        ))}
        {PAPERS.map((p) => {
          const mine = deck.topics.filter((t) => t.paper === p);
          const g = groups(deck, mine);
          const n = g.reduce((sum, l) => sum + l.length, 0);
          return [
            <button key={p} className="gs" disabled={!mine.length} onClick={() => act.openPaper(mine[0].paperId)}>
              {p}
            </button>,
            <Four key={`${p}b`} of={g.map((l) => l.length)} n={n || 1} />,
            ...g.map((l, k) => {
              const name = k < 4 ? NAMES[k] : NOT;
              if (!l.length) return <span key={p + k} className="cell">0</span>;
              return (
                <button key={p + k} className="cell" title={`Start ${count(l.length)}`} aria-label={`Start ${p}, ${name}, ${count(l.length)}`} onClick={() => act.start(`${p}, ${name}`, k < 4 ? l : unread(deck, p))}>
                  {l.length}
                </button>
              );
            }),
          ];
        })}
      </div>
      <section className="aw">
        <div className="awh">
          <h3>Write {tasks.length || PLAN.answers} answers</h3>
          <span>{tasks.length ? `${written} of ${tasks.length} written` : day < PLAN.writeFrom ? `from ${longDate(PLAN.writeFrom)}` : 'after the first topic you read'}</span>
          {todo >= 0 && (
            <button className="act" onClick={() => setWriting(todo)}>
              {written ? 'Carry on' : 'Start'}
            </button>
          )}
        </div>
        {tasks.length > 0 && (
          <div className="ten">
            {tasks.map((x, n) => (
              <button key={x.pyq.i} className={x.done ? 'ok' : ''} title={x.pyq.q} onClick={() => setWriting(n)}>
                <span className="no">{x.done ? '✓' : n + 1}</span>
                <span className="qq">{x.pyq.q}</span>
                <span className="pm">
                  {x.topic.paper}, {x.pyq.m}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      <div className="heat">
        <Heat name="Cards" unit="card" steps={[20, 40]} day={day} first={heatFrom} of={deck.calendar} />
        <Heat name="Answers" unit="answer" steps={[4, 8]} day={day} first={heatFrom} of={answersByDay(saved)} />
      </div>
    </main>
  );
}
