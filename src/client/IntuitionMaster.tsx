import { useEffect, useState } from 'react';
import { api } from './api';
import { MAX_SCORE, REVEAL_MS, ROUNDS, ROUND_MS } from '../shared/game';
import type { BoardData, Finish, InitResponse, RunView } from '../shared/game';
import { Leaderboards } from './Leaderboards';
import { AnimatedNumber, Confetti, CountUp } from './Celebrate';

type Screen = 'menu' | 'play' | 'result' | 'board';
type Choice = 'higher' | 'lower';
type Feedback = {
  correct: boolean; points: number; revealed: number;
  base: number; speed: number; streakBonus: number;
};

const FLOATERS = [
  { n: 7, x: '6%', y: '9%', d: '0s' },
  { n: 42, x: '78%', y: '7%', d: '1.2s' },
  { n: 88, x: '9%', y: '78%', d: '.6s' },
  { n: 23, x: '82%', y: '72%', d: '1.8s' },
  { n: 65, x: '44%', y: '1%', d: '2.4s' },
];

const titleFor = (score: number) => {
  const r = score / MAX_SCORE;
  return r >= 0.75 ? 'Intuition Master! 🧠' :
         r >= 0.5 ? 'Sharp instincts! ⚡' :
         r >= 0.25 ? 'Not bad! 👍' : 'Keep training 🐸';
};

const ArrowUp = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor"
    strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 19V5" /><path d="M5 12l7-7 7 7" />
  </svg>
);
const ArrowDown = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor"
    strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 5v14" /><path d="M19 12l-7 7-7-7" />
  </svg>
);

export function IntuitionMaster({ init }: { init: InitResponse }) {
  const [screen, setScreen] = useState<Screen>('menu');
  const [from, setFrom] = useState<Screen>('menu');
  const [view, setView] = useState<RunView | null>(init.view);
  const [boards, setBoards] = useState<BoardData>({
    daily: init.daily, allTime: init.allTime, resetInMs: init.resetInMs,
  });
  const [best, setBest] = useState(init.best);
  const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [streak, setStreak] = useState(init.view?.streak ?? 0);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [error, setError] = useState('');

  const inProgress = !!view && !view.done;

  async function start() {
    if (busy) return;
    if (inProgress) { setScreen('play'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.start();
      setView(r.view); setFb(null); setStreak(0); setFinish(null);
      setScreen('play');
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  async function openBoard() {
    setFrom(screen);
    setScreen('board');
    try { setBoards(await api.boards()); } catch { /* keep the old boards */ }
  }

  async function guess(choice: Choice) {
    if (busy || screen !== 'play' || !view) return;
    setBusy(true); setError('');
    try {
      const r = await api.guess(choice);
      setFb({
        correct: r.correct, points: r.points, revealed: r.revealed,
        base: r.breakdown.base, speed: r.breakdown.speed, streakBonus: r.breakdown.streak,
      });
      setStreak(r.view.streak);
      window.setTimeout(() => {
        setView(r.view);
        setFb(null);
        if (r.finish) {
          setFinish(r.finish);
          setBoards({ daily: r.finish.daily, allTime: r.finish.allTime, resetInMs: r.finish.resetInMs });
          setBest((b) => ({
            daily: Math.max(b.daily, r.view.score),
            allTime: Math.max(b.allTime, r.view.score),
          }));
          setScreen('result');
        }
        setBusy(false);
      }, REVEAL_MS);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  // Keyboard: ← Higher, → Lower
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') void guess('higher');
      if (e.key === 'ArrowRight') void guess('lower');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---------- MENU (start pop-up) ----------
  if (screen === 'menu') {
    return (
      <div className="screen center menu-bg">
        <div className="floaters" aria-hidden>
          {FLOATERS.map((f) => (
            <span key={f.n} style={{ left: f.x, top: f.y, animationDelay: f.d }}>{f.n}</span>
          ))}
        </div>

        <div className="menu-card">
          <div className="logo">🧠</div>
          <h1 className="brand">Intuition Master</h1>
          <p className="tagline">Higher or lower? Trust your gut.</p>

          <div className="how">
            <div><span>🎯</span><b>Pick</b><small>higher or lower</small></div>
            <div><span>⚡</span><b>Be fast</b><small>speed = points</small></div>
            <div><span>🔥</span><b>Chain</b><small>streaks = bonus</small></div>
          </div>

          {(best.daily > 0 || best.allTime > 0) && (
            <div className="bests">
              <div><b>{best.daily}</b><span>best today</span></div>
              <div><b>{best.allTime}</b><span>best all-time</span></div>
            </div>
          )}

          <button className="primary cta" disabled={busy} onClick={start}>
            {inProgress ? '▶  Continue' : '▶  Start'}
          </button>
          <button className="ghost" onClick={openBoard}>🏆 Leaderboards</button>
          <p className="tiny-note">{ROUNDS} rounds · play as often as you like</p>
          {error && <p className="err">{error}</p>}
        </div>
      </div>
    );
  }

  // ---------- LEADERBOARDS ----------
  if (screen === 'board') {
    return (
      <div className="screen">
        <div className="top">
          <button className="ghost small" onClick={() => setScreen(from === 'board' ? 'menu' : from)}>← Back</button>
          <h2 className="h2">Leaderboards</h2>
          <span style={{ width: 64 }} />
        </div>
        <Leaderboards data={boards} me={init.username} />
      </div>
    );
  }

  if (!view) return null;

  // ---------- RESULT ----------
  if (screen === 'result' && finish) {
    const avg = (view.totalMs / ROUNDS / 1000).toFixed(1);
    return (
      <div className="screen win">
        <Confetti />
        <h1 className="win-title">{titleFor(view.score)}</h1>
        {finish.newBest && <div className="badge">🔥 New personal best!</div>}

        <div className="score-card">
          <span className="score-label">TOTAL SCORE</span>
          <div className="score"><CountUp to={view.score} ms={1200} /></div>
        </div>

        <div className="stats3">
          <div className="stat" style={{ animationDelay: '.3s' }}>
            <b>+<CountUp to={view.basePts} ms={1000} /></b><span>✅ correct</span>
          </div>
          <div className="stat" style={{ animationDelay: '.4s' }}>
            <b>+<CountUp to={view.speedPts} ms={1000} /></b><span>⚡ speed</span>
          </div>
          <div className="stat" style={{ animationDelay: '.5s' }}>
            <b>+<CountUp to={view.streakPts} ms={1000} /></b><span>🔥 streak</span>
          </div>
        </div>
        <p className="muted tiny">
          {view.correct}/{ROUNDS} correct · {avg}s avg · best streak x{view.bestStreak}
          {finish.dailyRank ? ` · Today #${finish.dailyRank}` : ''}
          {finish.allTimeRank ? ` · All-time #${finish.allTimeRank}` : ''}
        </p>

        <Leaderboards data={boards} me={init.username} compact />

        <div className="row">
          <button className="primary" disabled={busy} onClick={start}>▶  Play again</button>
        </div>
        {error && <p className="err">{error}</p>}
      </div>
    );
  }

  // ---------- PLAY ----------
  const liveScore = view.score + (fb && fb.correct ? fb.points : 0);

  return (
    <div className="screen">
      {fb && !fb.correct && <div className="frog">🐸</div>}

      <div className="hud">
        <div className="chip-round">Round <b>{view.round}</b>/{ROUNDS}</div>
        <div className={`streak-chip ${streak >= 2 ? 'on' : ''}`}>🔥 x{streak}</div>
        <div className="chip-score">⭐ <b><AnimatedNumber value={liveScore} /></b></div>
      </div>

      <div className="dots" aria-hidden>
        {Array.from({ length: ROUNDS }, (_, i) => (
          <i key={i} className={i < view.round - 1 ? 'done' : i === view.round - 1 ? 'now' : ''} />
        ))}
      </div>

      <div className="timer">
        <span>⚡</span>
        <div className="bar">
          <div
            key={view.round}
            className="fill"
            style={{
              ['--ms' as string]: `${ROUND_MS}ms`,
              animationDelay: `-${view.elapsedMs}ms`,
              animationPlayState: busy ? 'paused' : 'running',
            }}
          />
        </div>
      </div>

      <div className="cards">
        <div className="card cur">
          <small>CURRENT</small>
          <b>{view.current}</b>
          <span className="dir">&nbsp;</span>
        </div>
        <div className="vs">VS</div>
        <div className={`card nxt ${fb ? (fb.correct ? 'ok' : 'bad') : 'q'}`}>
          <small>NEXT</small>
          <b>{fb ? fb.revealed : '?'}</b>
          <span className="dir">
            {fb ? (fb.revealed > view.current ? '▲ higher' : '▼ lower') : '\u00a0'}
          </span>
        </div>
      </div>

      <div className="fbline">
        {fb && fb.correct && (
          <>
            ✅ +{fb.points}{' '}
            <small>
              ({fb.base} + {fb.speed}⚡{fb.streakBonus > 0 ? ` + ${fb.streakBonus}🔥` : ''})
            </small>
          </>
        )}
      </div>

      <div className="choices">
        <button className="choice hi" disabled={busy} onClick={() => guess('higher')}>
          <kbd>←</kbd>
          <span className="ico"><ArrowUp /></span>
          <span className="lbl">Higher</span>
        </button>
        <button className="choice lo" disabled={busy} onClick={() => guess('lower')}>
          <kbd>→</kbd>
          <span className="ico"><ArrowDown /></span>
          <span className="lbl">Lower</span>
        </button>
      </div>
      {error && <p className="err">{error}</p>}
    </div>
  );
}