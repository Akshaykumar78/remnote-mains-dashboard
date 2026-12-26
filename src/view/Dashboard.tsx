/** The dashboard itself: a pure view of the numbers and the saved choices. Everything it can do is in `Actions`. */
import { useState } from 'react';
import { PLAN, SIZES, TIERS, TIER_NAME, type Size, type Tier } from '../lib/config';
import { addDays, daysBetween, longDate, mondayOf } from '../lib/days';
import type { Snapshot, Topic } from '../lib/model';
import { doneIn, doneToday, forecast, nextBlock, openIn, planned, pyqsOf, sundayNote, tierOf, toWrite, weakTopics, type Block, type DayPlan, type Pyq, type Saved } from '../lib/plan';
import { STYLE } from './style';

export interface Actions {
  /** the planned day, from this topic on */
  start(id: string): void;
  /** one topic on its own */
  review(topic: Topic): void;
  open(id: string): void;
  size(size: Size): void;
  swap(id: string): void;
  tier(ids: { topic?: string; subject?: { id: string; topics: string[] } }, tier: Tier): void;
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
const FEW = 5;
const MANY = 14;
const ROWS = 6;
const num = (n: number) => n.toLocaleString('en-IN');
const count = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
const ago = (day: string, today: string) => {
  if (!day) return '';
  const n = daysBetween(day, today);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
};
interface Sum {
  n: number;
  seen: number;
  strong: number;
  reviews: number;
}
const add = (list: Topic[]): Sum & { last: string } =>
  list.reduce(
    (a, t) => ({ n: a.n + t.n, seen: a.seen + t.seen, strong: a.strong + t.strong, reviews: a.reviews + t.reviews, last: t.last > a.last ? t.last : a.last }),
    { n: 0, seen: 0, strong: 0, reviews: 0, last: '' }
  );

function Bar({ n, seen, strong }: Pick<Sum, 'n' | 'seen' | 'strong'>) {
  return (
    <span className="bar" title={`${strong} strong · ${seen - strong} seen, not strong yet · ${n - seen} not seen`}>
      {strong > 0 && <i className="st" style={{ width: `${(strong / n) * 100}%` }} />}
      {seen > strong && <i className="se" style={{ width: `${((seen - strong) / n) * 100}%` }} />}
    </span>
  );
}

function Priority({ name, tier, set }: { name: string; tier: Tier | null; set: (t: Tier) => void }) {
  const at = tier ? TIERS.indexOf(tier) : -1;
  const up: Tier | undefined = tier ? TIERS[at - 1] : 'must';
  const down: Tier | undefined = tier ? TIERS[at + 1] : 'light';
  return (
    <span className="tier">
      <button disabled={!up} aria-label={up ? `Move ${name} up to ${TIER_NAME[up]}` : `${name} is at the top`} onClick={() => up && set(up)}>
        ↑
      </button>
      <span className={tier ? `t-${tier}` : ''}>{tier ? TIER_NAME[tier] : 'Mixed'}</span>
      <button disabled={!down} aria-label={down ? `Move ${name} down to ${TIER_NAME[down]}` : `${name} is at the bottom`} onClick={() => down && set(down)}>
        ↓
      </button>
    </span>
  );
}

const what = (b: Block): string => [b.rev && `${b.rev} to revise`, b.fresh && `${b.fresh} new`].filter(Boolean).join(', ');

export function Dashboard({ snap, saved, plan, act }: Props) {
  const byId = new Map(snap.topics.map((t) => [t.id, t]));
  const next = nextBlock(snap, plan);
  const lead = next && byId.get(next.id);
  const [paper, setPaper] = useState(lead?.paper ?? 'GS 2');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [allWeak, setAllWeak] = useState(false);
  const [allToday, setAllToday] = useState(false);
  const [allTopics, setAllTopics] = useState<Set<string>>(new Set());
  const flip = (set: Set<string>, id: string) => {
    const now = new Set(set);
    if (!now.delete(id)) now.add(id);
    return now;
  };

  const done = doneToday(snap);
  const blocks = plan.blocks.filter((b) => byId.has(b.id));
  const finished = blocks.filter((b) => openIn(b, byId.get(b.id)) === 0 && doneIn(b, byId.get(b.id)) > 0);
  const ahead = blocks.filter((b) => openIn(b, byId.get(b.id)) > 0);
  const left = blocks.reduce((n, b) => n + openIn(b, byId.get(b.id)), 0);
  const goal = Math.max(plan.goal, 1);
  const minutes = Math.max(1, Math.round((left * (snap.pace ?? 60)) / 60));
  const f = forecast(snap, saved);
  const weak = weakTopics(snap, saved);
  const write = toWrite(snap, saved);
  const note = sundayNote(snap, saved);
  const papers = PAPERS.filter((p) => snap.topics.some((t) => t.paper === p));
  const started = done > 0 || blocks.some((b) => doneIn(b, byId.get(b.id)) > 0);

  const names = new Map<string, number>();
  for (const t of snap.topics) names.set(`${t.subject}/${t.name}`, (names.get(`${t.subject}/${t.name}`) ?? 0) + 1);
  const subjects = [...new Set(snap.topics.filter((t) => t.paper === paper).map((t) => t.subjectId))]
    .map((id) => {
      const topics = snap.topics.filter((t) => t.subjectId === id);
      const tiers = new Set(topics.map((t) => tierOf(t, saved)));
      return { id, name: topics[0].subject, topics, ...add(topics), pyqs: topics.reduce((n, t) => n + pyqsOf(t).length, 0), tier: tiers.size === 1 ? [...tiers][0] : null };
    })
    .sort((a, b) => b.pyqs - a.pyqs);
  const shown = open.size ? open : new Set([lead && lead.paper === paper ? lead.subjectId : subjects[0]?.id]);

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
                {lead.subject === 'Ethics' ? 'Ethics' : lead.subject}, {lead.paper}. {lead.seen} of {count(lead.n, 'card')} seen
                {lead.last ? `, last opened ${ago(lead.last, snap.day)}` : ''}.{pyqsOf(lead).length ? ` Asked in ${count(pyqsOf(lead).length, 'PYQ')}.` : ''}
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
              <i className="st" style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
            </span>
            {left > 0 && <p>About {count(minutes, 'minute')} left.</p>}
            <div className="seg" role="group" aria-label="Length of today">
              {(Object.keys(SIZES) as Size[]).map((s) => (
                <button key={s} aria-pressed={plan.size === s && !plan.easy} onClick={() => act.size(s)}>
                  {s === 'short' ? 'Short' : s === 'normal' ? 'Normal' : 'Long'} {SIZES[s]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {note && (
          <section className="week">
            <h3>This week</h3>
            {note.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        )}

        {finished.length + ahead.length > 0 && (
          <section className="list">
            <h3>Today</h3>
            {finished.length > 0 && (
              <div className="row off">
                <span className="m">✓</span>
                <span>{finished.map((b) => byId.get(b.id)?.name).join(', ')}</span>
                <span className="r">{count(finished.reduce((n, b) => n + doneIn(b, byId.get(b.id)), 0), 'card')} done</span>
                <span />
              </div>
            )}
            {(allToday ? ahead : ahead.slice(0, ROWS)).map((b) => {
              const t = byId.get(b.id) as Topic;
              const so = doneIn(b, t);
              return (
                <div className="row" key={b.id}>
                  <span className="m">{t.paper}</span>
                  <span>
                    <b>{t.name}</b> <span className="m">{t.subject === t.name ? '' : t.subject}</span>
                  </span>
                  <span className="r">{so ? `${so} of ${planned(b)} done` : what(b)}</span>
                  <button className="act quiet" aria-label={`Swap ${t.name}`} onClick={() => act.swap(b.id)}>
                    Swap
                  </button>
                </div>
              );
            })}
            {ahead.length > ROWS && (
              <button className="alt more" onClick={() => setAllToday(!allToday)}>
                {allToday ? 'Show fewer' : `${ahead.length - ROWS} more`}
              </button>
            )}
          </section>
        )}

        {write && (
          <section className="write">
            <h3>Write one answer</h3>
            <p>{write.pyq.q}</p>
            <p className="src">
              {write.topic.name}, {write.pyq.y}, {write.pyq.m} marks
            </p>
            <button className="go small" onClick={() => act.wrote(write.pyq)}>
              Done, I wrote it
            </button>
            <button className="alt" onClick={() => act.pass(write.pyq)}>
              Another question
            </button>
          </section>
        )}

        <section className="list">
          <h3>Weak portions</h3>
          {weak.length ? (
            (allWeak ? weak : weak.slice(0, FEW)).map((t) => (
              <div className="row" key={t.id}>
                <span className="m">{t.paper}</span>
                <span>
                  <b>{t.name}</b> <span className="m">{t.subject === t.name ? '' : t.subject}</span>
                </span>
                <span className="r">
                  {t.weak} weak of {t.n}
                </span>
                <button className="act" aria-label={`Start ${t.name}`} onClick={() => act.review(t)}>
                  Start
                </button>
              </div>
            ))
          ) : (
            <p className="none">None. A card comes here when you answer Forgot or Hard, and leaves after two Goods on different days.</p>
          )}
          {weak.length > FEW && (
            <button className="alt more" onClick={() => setAllWeak(!allWeak)}>
              {allWeak ? 'Show fewer' : `Show all ${weak.length}`}
            </button>
          )}
        </section>

        <section className="papers">
          <h3>
            {num(f.cards - f.unseen)} of {num(f.cards)} cards seen
          </h3>
          {papers.map((p) => {
            const list = snap.topics.filter((t) => t.paper === p);
            const s = add(list);
            return (
              <button className="row" key={p} aria-pressed={p === paper} onClick={() => (setPaper(p), setOpen(new Set()))}>
                <b>{p}</b>
                <Bar {...s} />
                <span className="r">
                  {num(s.seen)} of {num(s.n)} seen
                </span>
                <span className="r h">{list.reduce((n, t) => n + pyqsOf(t).length, 0)} PYQs</span>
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

        <section className="cols">
          <h3>{paper} topics</h3>
          <div className="row hd">
            <span>Topic</span>
            <span className="r h">PYQs</span>
            <span>Cards seen</span>
            <span className="r h">Revised</span>
            <span className="r h">Last seen</span>
            <span style={{ textAlign: 'center' }}>Priority</span>
          </div>
          {subjects.map((s) => {
            const isOpen = shown.has(s.id);
            const ranked = [...s.topics].sort((a, b) => TIERS.indexOf(tierOf(a, saved)) - TIERS.indexOf(tierOf(b, saved)) || pyqsOf(b).length - pyqsOf(a).length || a.name.localeCompare(b.name));
            const list = allTopics.has(s.id) ? ranked : ranked.slice(0, MANY);
            return (
              <div className="sub" key={s.id}>
                <div className="row">
                  <button className="nm fold" aria-expanded={isOpen} onClick={() => setOpen(flip(open.size ? open : (shown as Set<string>), s.id))}>
                    <b>{s.name}</b>
                  </button>
                  <Cells sum={s} pyqs={s.pyqs} />
                  <span className="h" />
                  <Priority name={s.name} tier={s.tier} set={(tier) => act.tier({ subject: { id: s.id, topics: s.topics.map((t) => t.id) } }, tier)} />
                </div>
                {isOpen && (
                  <div className="tp">
                    {list.map((t) => (
                      <div className="row" key={t.id}>
                        <button className="nm open" onClick={() => act.open(t.id)}>
                          {t.name}
                        </button>
                        <Cells sum={t} pyqs={pyqsOf(t).length} />
                        <span className="r h">{ago(t.last, snap.day)}</span>
                        <Priority name={t.name} tier={tierOf(t, saved)} set={(tier) => act.tier({ topic: t.id }, tier)} />
                      </div>
                    ))}
                    {ranked.length > MANY && (
                      <button className="alt more" style={{ marginLeft: 22 }} onClick={() => setAllTopics(flip(allTopics, s.id))}>
                        {allTopics.has(s.id) ? 'Show fewer' : `Show all ${ranked.length}`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="two">
          <div className="road">
            <h3>The way to {longDate(PLAN.exam)}</h3>
            <p>
              At {+f.rate.toFixed(1)} days a week, {f.toMake ? `all ${num(PLAN.target)} cards are` : 'every card is'} seen once by about <b>{longDate(f.allSeen)}</b>.
              {f.fits ? '' : ' That is too late.'}
            </p>
            {f.waiting.length > 0 && (
              <p>
                At the end of the queue: {f.waiting.slice(0, 3).map((id) => byId.get(id)?.name).join(', ')}
                {f.waiting.length > 3 ? ` and ${f.waiting.length - 3} more` : ''}.
              </p>
            )}
            {f.toMake > 0 && f.runsOut && (
              <p>
                The {num(f.unseen)} new cards here last until about <b>{longDate(f.runsOut)}</b>.
              </p>
            )}
            {f.toMake > 0 && f.build.length > 0 && (
              <p>
                Build next: <b>{f.build[0].name}</b>, {f.build[0].cards ? count(f.build[0].cards, 'card') : 'no cards yet'} for {f.build[0].marks} marks a year.
                {f.build.length > 1 && ` Then ${f.build.slice(1, 3).map((b) => b.name).join(' and ')}.`}
              </p>
            )}
          </div>
          <div>
            <h3>Last 8 weeks</h3>
            <p className="none" style={{ marginBottom: 12 }}>
              {count(reviews, 'review')} on {count(studied.filter((d) => snap.calendar[d]).length, 'day')}
            </p>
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
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function Cells({ sum, pyqs }: { sum: Sum; pyqs: number }) {
  return (
    <>
      <span className="r h">{pyqs || ''}</span>
      <span className="cs">
        <Bar {...sum} />
        <span className="r">
          {num(sum.seen)}/{num(sum.n)}
        </span>
      </span>
      <span className="r h">{sum.seen ? `${+(sum.reviews / sum.seen).toFixed(1)}×` : ''}</span>
    </>
  );
}
