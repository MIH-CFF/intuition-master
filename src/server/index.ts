import { Hono, type Context } from 'hono';
import { serve } from '@hono/node-server';
import { context, createServer, getServerPort, reddit, redis } from '@devvit/web/server';
import {
  BASE_POINTS, DAY_OFFSET_HOURS, HL_MAX, HL_MIN, REVEAL_MS, ROUNDS, ROUND_MS,
  SPEED_BONUS_MAX, STREAK_BONUS_CAP, STREAK_BONUS_STEP,
  type BoardData, type Finish, type InitResponse, type LeaderRow, type RunView,
} from '../shared/game';

const app = new Hono();
const api = new Hono();

// ---------- helpers ----------
const HOUR = 3_600_000;
const DAY = 86_400_000;
const rnd = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const dayOf = () => new Date(Date.now() + DAY_OFFSET_HOURS * HOUR).toISOString().slice(0, 10);
const msUntilReset = () => {
  const shifted = Date.now() + DAY_OFFSET_HOURS * HOUR;
  return (Math.floor(shifted / DAY) + 1) * DAY - shifted;
};

const runKey = (userId: string) => `run:${userId}`;
const dailyKey = (day: string) => `lb:daily:${day}`;
const ALL_KEY = 'lb:all';

async function who() {
  const { userId } = context;
  const username = await reddit.getCurrentUsername();
  if (!userId || !username) throw new Error('Please log in to play.');
  return { userId, username };
}

// Keeps each player's BEST score. Equal scores keep the earlier one (earlier = bigger fraction).
async function submitBest(key: string, username: string, score: number) {
  const prev = await redis.zScore(key, username);
  const hadPrev = prev !== undefined;
  if (hadPrev && Math.floor(prev) >= score) return { improved: false, hadPrev };
  const composite = score + (1 - Math.floor(Date.now() / 1000) / 1e10);
  await redis.zAdd(key, { member: username, score: composite });
  return { improved: true, hadPrev };
}

async function topScores(key: string): Promise<LeaderRow[]> {
  const rows = await redis.zRange(key, 0, 9, { by: 'rank', reverse: true });
  return rows.map((r) => ({ username: r.member, score: Math.floor(r.score) }));
}

async function rankOf(key: string, username: string): Promise<number | undefined> {
  const [r, n] = await Promise.all([redis.zRank(key, username), redis.zCard(key)]);
  return r === undefined ? undefined : n - r; // 1 = best
}

async function boards(): Promise<BoardData> {
  const [daily, allTime] = await Promise.all([topScores(dailyKey(dayOf())), topScores(ALL_KEY)]);
  return { daily, allTime, resetInMs: msUntilReset() };
}

async function bestOf(key: string, username: string) {
  const s = await redis.zScore(key, username);
  return s === undefined ? 0 : Math.floor(s);
}

// ---------- run state ----------
interface Run {
  round: number; current: number; next: number; roundStartedAt: number;
  score: number; correct: number; streak: number; bestStreak: number;
  basePts: number; speedPts: number; streakPts: number;
  totalMs: number; done: boolean;
}

// Defaults fill in fields that older saved runs don't have.
const loadRun = (raw: string): Run => ({
  streak: 0, bestStreak: 0, basePts: 0, speedPts: 0, streakPts: 0, totalMs: 0,
  ...JSON.parse(raw),
});

const toView = (s: Run): RunView => ({
  round: s.round, current: s.current, score: s.score, correct: s.correct,
  streak: s.streak, bestStreak: s.bestStreak,
  basePts: s.basePts, speedPts: s.speedPts, streakPts: s.streakPts,
  totalMs: s.totalMs, done: s.done,
  elapsedMs: Math.max(0, Date.now() - s.roundStartedAt),
});

function pickNext(current: number) {
  let n = current;
  while (n === current) n = rnd(HL_MIN, HL_MAX); // never equal, so there is always a right answer
  return n;
}

// ---------- routes ----------
api.get('/init', async (c) => {
  const { userId, username } = await who();
  const raw = await redis.get(runKey(userId));
  const run = raw ? loadRun(raw) : null;
  const body: InitResponse = {
    ...(await boards()),
    username,
    view: run && !run.done ? toView(run) : null,
    best: {
      daily: await bestOf(dailyKey(dayOf()), username),
      allTime: await bestOf(ALL_KEY, username),
    },
  };
  return c.json(body);
});

api.get('/boards', async (c) => {
  await who();
  return c.json(await boards());
});

api.post('/start', async (c) => {
  const { userId } = await who();
  const current = rnd(HL_MIN, HL_MAX);
  const s: Run = {
    round: 1, current, next: pickNext(current), roundStartedAt: Date.now(),
    score: 0, correct: 0, streak: 0, bestStreak: 0,
    basePts: 0, speedPts: 0, streakPts: 0, totalMs: 0, done: false,
  };
  await redis.set(runKey(userId), JSON.stringify(s));
  return c.json({ view: toView(s) });
});

api.post('/guess', async (c) => {
  const { userId, username } = await who();
  const { choice } = await c.req.json<{ choice: string }>();
  if (choice !== 'higher' && choice !== 'lower') throw new Error('Invalid choice');

  const raw = await redis.get(runKey(userId));
  if (!raw) throw new Error('Press Start first.');
  const s = loadRun(raw);
  if (s.done) throw new Error('This run is finished. Start a new one.');

  const elapsed = Math.max(0, Date.now() - s.roundStartedAt);
  s.totalMs += Math.min(elapsed, 60_000);
  const correct = choice === 'higher' ? s.next > s.current : s.next < s.current;

  // Score = correct + speed + streak
  let base = 0, speed = 0, streakBonus = 0;
  if (correct) {
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    base = BASE_POINTS;
    speed = Math.round(SPEED_BONUS_MAX * Math.max(0, 1 - elapsed / ROUND_MS));
    streakBonus = Math.min(s.streak - 1, STREAK_BONUS_CAP) * STREAK_BONUS_STEP;
    s.basePts += base;
    s.speedPts += speed;
    s.streakPts += streakBonus;
    s.score += base + speed + streakBonus;
    s.correct += 1;
  } else {
    s.streak = 0;
  }
  const points = base + speed + streakBonus;
  const revealed = s.next;

  let finish: Finish | undefined;
  if (s.round >= ROUNDS) {
    s.done = true;
    const day = dayOf();
    let newBest = false;
    if (s.score > 0) {
      await submitBest(dailyKey(day), username, s.score);
      await redis.expire(dailyKey(day), 3 * 86_400); // old daily boards clean themselves up
      const all = await submitBest(ALL_KEY, username, s.score);
      newBest = all.improved && all.hadPrev;
    }
    finish = {
      ...(await boards()),
      dailyRank: await rankOf(dailyKey(day), username),
      allTimeRank: await rankOf(ALL_KEY, username),
      newBest,
    };
  } else {
    s.round += 1;
    s.current = revealed;
    s.next = pickNext(revealed);
    s.roundStartedAt = Date.now() + REVEAL_MS; // clock starts after the reveal animation
  }
  await redis.set(runKey(userId), JSON.stringify(s));
  return c.json({
    correct, points, revealed,
    breakdown: { base, speed, streak: streakBonus },
    view: toView(s), finish,
  });
});

// ---------- menu: create the post ----------
app.post('/internal/menu/post-create', async (c: Context) => {
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName!,
    title: 'Intuition Master: higher or lower? Trust your gut 🧠',
  });
  return c.json({ showToast: 'Intuition Master post created!', navigateTo: post });
});

app.route('/api', api);
app.onError((err, c) => c.json({ error: err.message }, 400));

serve({ fetch: app.fetch, createServer, port: getServerPort() });