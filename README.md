# 🧠 Intuition Master

**A fast higher-or-lower game that runs right inside a Reddit post.** A number from 5 to 95 appears. Will the next one be higher or lower? Trust your gut, answer quickly and chain correct answers to build a streak. Play as often as you like and climb the **daily** and **all-time** leaderboards.

Built with Reddit's Developer Platform (Devvit Web). The game runs inline in the feed, with no extra screen to open.

## Links

| | |
|---|---|
| App listing | https://developers.reddit.com/apps/intuition-master |
| Test subreddit |https://www.reddit.com/r/intuition_master_dev/ |
| Demo post | https://www.reddit.com/r/intuition_master_dev/s/DTPuoWMgbq |
| Demo video | _add the video link here_ |

## How to play

1. Open the post and press **Start** on the front card.
2. A **CURRENT** number is shown. Decide whether the **NEXT** number will be higher or lower.
3. Tap **⬆️ Higher** (left button) or **⬇️ Lower** (right button). On a keyboard, use the **←** and **→** keys.
4. The next number is revealed. If you were right you earn points. If you were wrong, a 🐸 pops up and your streak resets.
5. Play **10 rounds**. Then see your score breakdown and where you rank.
6. Tap **Play again** as many times as you like. Your best run counts.

## Scoring

Every correct answer earns three kinds of points:

| Part | Points |
|---|---|
| ✅ **Correct** | 100 |
| ⚡ **Speed** | up to 100, fading to 0 over 10 seconds |
| 🔥 **Streak** | +20 for each correct answer in a row after the first (maximum +100) |

A wrong answer earns 0 points and resets your streak. The maximum score for a run is **2,700**.

Example: your 4th correct answer in a row, answered in 3 seconds → 100 + 70 + 60 = **230** points.

If two players have the same score, the one who reached it first ranks higher.

## Features

- **Plays inline:** the game runs inside the post, in the feed.
- **Start card:** a front page with a short rules summary and your best scores. The game does not begin until you press Start.
- **Arcade-style buttons:** large Higher (left) and Lower (right) buttons with keyboard support.
- **Live feedback:** a draining speed bar, round progress dots, a streak counter and a score that counts up.
- **Daily and all-time leaderboards:** top 10 for each. The daily board resets at 00:00 UTC.
- **Result screen:** total score, the ✅ ⚡ 🔥 breakdown, accuracy, average speed, best streak, your ranks, a "new personal best" badge and confetti.
- **Unlimited replays:** only your best score is kept on the boards.
- **Resume:** if you leave in the middle of a run, you can continue it.
- **Light and dark mode:** follows the viewer's theme.

## How it works

| Part | What it does |
|---|---|
| **Client (React)** | The front card, the game screen, the result screen and the leaderboards. |
| **Server (Hono)** | Picks the numbers, checks answers, keeps the clock, calculates scores and updates the boards. |
| **Redis (Devvit)** | Stores each player's current run and the leaderboards (sorted sets). |

Anti-cheat: the next number is kept on the server until the answer is submitted, and the speed timer also runs on the server. The next round's timer starts after the reveal animation, so the animation never costs you speed points.

## Tech stack

[Devvit Web](https://developers.reddit.com/) · [React](https://react.dev/) · [Vite](https://vite.dev/) · [Hono](https://hono.dev/) · [TypeScript](https://www.typescriptlang.org/) · Redis from Devvit · plain CSS

## Project structure

```
devvit.json              App config: inline entry point and menu item
src/
  client/
    game.html/.tsx       Inline game entry
    App.tsx              Loads game state
    IntuitionMaster.tsx  Front card, game, result and leaderboard screens
    Leaderboards.tsx     Daily / all-time tabs
    Celebrate.tsx        Confetti and animated numbers
    api.ts               Calls the server
    style.css            Styles
  server/
    index.ts             API: start, guess, boards and post creation
  shared/
    game.ts              Constants and types
```

## Configuration

Everything you may want to tune is in `src/shared/game.ts`:

| Constant | Meaning |
|---|---|
| `HL_MIN` / `HL_MAX` | Number range (default 5–95) |
| `ROUNDS` | Rounds per run (default 10) |
| `ROUND_MS` | Time for the full speed bonus to fade (default 10 s) |
| `BASE_POINTS`, `SPEED_BONUS_MAX` | Points for a correct answer and the maximum speed bonus |
| `STREAK_BONUS_STEP`, `STREAK_BONUS_CAP` | Streak bonus per answer in a row and its limit |
| `DAY_OFFSET_HOURS` | Shifts the daily reset from 00:00 UTC |

## Moderator setup

1. Install the app on your subreddit.
2. Use the subreddit menu **⋯ → Create Intuition Master post**.
3. The leaderboards are shared by the whole app, so every Intuition Master post shows the same boards.

## Development

> Requires Node 22.

```bash
npm install
npm run dev          # live playtest on your test subreddit
npm run build        # build client and server
npm run type-check   # type check, lint and format
npm run deploy       # upload a new version
npm run launch       # publish the app for review
```
