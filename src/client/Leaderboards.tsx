import { useState } from 'react';
import type { BoardData } from '../shared/game';

const MEDALS = ['🥇', '🥈', '🥉'];

const fmt = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

export function Leaderboards({ data, me, compact }: { data: BoardData; me: string; compact?: boolean }) {
  const [tab, setTab] = useState<'daily' | 'all'>('daily');
  const rows = tab === 'daily' ? data.daily : data.allTime;

  return (
    <div className={`boards ${compact ? 'compact' : ''}`}>
      <div className="tabs">
        <button className={tab === 'daily' ? 'tab on' : 'tab'} onClick={() => setTab('daily')}>📅 Today</button>
        <button className={tab === 'all' ? 'tab on' : 'tab'} onClick={() => setTab('all')}>🏆 All-time</button>
      </div>
      {tab === 'daily' && <p className="muted tiny">Daily board resets in {fmt(data.resetInMs)}</p>}

      {rows.length === 0 ? (
        <p className="muted">No scores yet. Be the first!</p>
      ) : (
        <ol className="list">
          {rows.map((r, i) => (
            <li key={r.username} className={r.username === me ? 'me' : ''}>
              <span className="rk">{MEDALS[i] ?? i + 1}</span>
              <span className="nm">u/{r.username}</span>
              <b>{r.score}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}