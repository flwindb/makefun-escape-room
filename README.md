[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/flwindb/makefun-escape-room/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/flwindb/makefun-escape-room/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

# PROJECT 017 — Wake Protocol

[Bounty on make.fun](https://make.fun/bounty/best-escape-room-game-20261221-1600)

You wake in a dark dormitory room that is not quite yours. The
main power is out; only the backup circuit and the security
camera are still online. On the desk, a terminal flickers awake
on its own — and something on the other side of the screen has
been waiting for you:

> "…You finally woke up."

That is 017-A, the room's resident intelligence. It gives
directions, answers when called, and may or may not be telling
you everything. Your first job is simple to say and harder to
do: follow 017-A's guidance and find the emergency power supply
— in a room where every locked drawer, dead terminal, and
watching camera is a clue hidden in plain sight.

![The lights come back on in Room 017](screenshots/1-lights.jpg)

## The room

One room, one frame, a chain of locks. The bunk, the desk with
its glowing terminal, the locker, the emergency distribution
box, and the heavy door are all examinable. Clues you discover
are recorded in the clue log; items you find land in the
inventory panel on the right, next to your current objective.
017-A tracks your progress through the session — SESSION 012,
local only, offline — and the room changes as power, terminals,
and locks come back to life.

## How to play

- **Move:** `WASD` or the arrow keys walk your character
  around the room. You can also click a hotspot to investigate
  it directly.
- **Investigate:** press `E` next to furniture, terminals, and
  the distribution box to examine, take, and use things.
- **Talk:** `SPACE` advances 017-A's dialogue. The buttons on
  the right open your discovered clues, call 017-A for guidance,
  and toggle investigation-point hints when you are stuck.
- **Back out:** `ESC` closes panels and returns from an
  investigation. The game starts in English; the top bar
  switches language (中文 / EN), toggles sound, and restarts
  the session.

The game is static files with no build step and no network
requests: `game/index.html` holds the scene, synthesized sound,
dialogue, and puzzle logic, and `game/assets/room.png` is the
pixel-art room. It runs fully offline in a desktop browser.

## Run it

Open `game/index.html` in a desktop browser, or serve the
folder:

```sh
cd game && python3 -m http.server 8080
# then visit localhost:8080
```

## Layout

- `game/index.html` — the game itself (scene, movement,
  investigation hotspots, inventory, clue log, 017-A dialogue,
  sound)
- `game/assets/room.png` — the pixel-art room artwork
- `screenshots/` — captures of the game running: the lights
  restored, a clue on the shelf, the backup-mount decision,
  and one of the chapter endings
- `main.ts` — copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` for the bounty judge
- `vendor/makefun-game.ts` — the make.fun kit library, vendored
  unmodified

MIT licensed. An original room, original art, original sounds,
and an AI roommate who insists it has your best interests at
heart.
