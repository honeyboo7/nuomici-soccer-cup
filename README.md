# nuomici-soccer-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/honeyboo7/nuomici-soccer-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/honeyboo7/nuomici-soccer-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**糯米糍杯 · Nuomici Cup** — a five-a-side street soccer match at dusk. A pink
mochi-cat team (Nuomici and friends, pink cheeks and headbands) takes on a
blue-grey dog team (different coloured wristbands) under warm floodlights, with
a flag-waving crowd and one little ghost on the touchline holding a
“糯米糍加油” sign. Two minutes on the clock, first to three goals takes the cup.

**The loop:** chase the ball → dribble, pass or shoot → beat the keeper → hear
the crowd and see the confetti → kick off again. The match ends at 3 goals or
when the clock hits zero, and the result screen names the best player.

**Systems:** an explicit five-phase state machine (kickoff → play → goal
celebration → full time → result); teammate support runs and opponent pressing
with a goalkeeper who dives by ball speed and angle; passing with a lead to a
moving teammate, shooting with lift (the ball's shadow shrinks as it rises);
stamina that drains on sprint and decides whether you can still chase; steals
when a defender stays tight on the carrier; a scoreboard with the score, the
shot count and a countdown clock.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Controls: WASD / arrow keys to move, X to pass, Z to shoot, Shift to sprint,
mouse click to run somewhere (or pass toward the pointer with the ball), P to
pause, R for a rematch, M to mute.

Screenshots in `screenshots/` are staged from real gameplay states via
`?shot=start|play|goal|end` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=rmp6pr0y&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
