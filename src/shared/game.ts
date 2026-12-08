export const HL_MIN = 5;
export const HL_MAX = 95;
export const ROUNDS = 10;
export const ROUND_MS = 10_000;       // speed bonus fades to 0 over 10 seconds
export const REVEAL_MS = 1200;        // reveal animation; next round's clock starts after it
export const BASE_POINTS = 100;       // for a correct answer
export const SPEED_BONUS_MAX = 100;   // for answering fast
export const STREAK_BONUS_STEP = 20;  // per correct answer in a row after the first
export const STREAK_BONUS_CAP = 5;    // streak bonus stops growing after this many steps
export const DAY_OFFSET_HOURS = 0;    // daily board resets at 00:00 UTC + this offset

// Best possible score for one run (used for the result title)
export const MAX_SCORE = Array.from(
  { length: ROUNDS },
  (_, i) => BASE_POINTS + SPEED_BONUS_MAX + Math.min(i, STREAK_BONUS_CAP) * STREAK_BONUS_STEP
).reduce((a, b) => a + b, 0);

export interface LeaderRow { username: string; score: number }

export interface BoardData { daily: LeaderRow[]; allTime: LeaderRow[]; resetInMs: number }

export interface RunView {
  round: number; current: number; score: number; correct: number;
  streak: number; bestStreak: number;
  basePts: number; speedPts: number; streakPts: number;
  totalMs: number; done: boolean; elapsedMs: number;
}

export interface Finish extends BoardData {
  dailyRank?: number; allTimeRank?: number; newBest: boolean;
}

export interface GuessResult {
  correct: boolean; points: number; revealed: number;
  breakdown: { base: number; speed: number; streak: number };
  view: RunView; finish?: Finish;
}

export interface InitResponse extends BoardData {
  username: string;
  view: RunView | null;                       // unfinished run, if any
  best: { daily: number; allTime: number };   // 0 = no score yet
}