# makefun-best-flight-game-20261219-1200-v6

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lightxa/makefun-best-flight-game-20261219-1200-v6/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lightxa/makefun-best-flight-game-20261219-1200-v6/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

## Aurelia Ring Run

An original browser flight game. Pilot the Aurelia Kestrel over a coastal
valley with farmland, a lit-window town, pine slopes, snow ridges and the sea,
thread the numbered gold gates in order, manage fuel, hull and stall speed,
then lower the gear and land on runway 36 for a graded touchdown.

Three missions: Ring Run (8 gates), Canyon Dash (10 tight gates, crosswind,
less fuel) and Rescue Circuit (6 wide low gates). Chase and cockpit views,
the cockpit with lit speed, altitude and heading gauges, warning lamps and a
throttle quadrant. HUD shows altitude, speed, heading compass tape, artificial
horizon, throttle, fuel, hull, score, gates, timer and a valley minimap.
WebAudio engine hum, gate chimes and stall warnings, no audio files.

## How to play

- W/S or mouse up/down: pitch. A/D or mouse left/right: bank and turn.
- Shift/Ctrl: throttle. Space: afterburner (burns fuel fast).
- G: landing gear. C: chase/cockpit view. P: pause. M: mute. R: restart.
- 1/2/3 in the menu pick the mission, Enter or click takes off.
- Fly through each gold ring in order, then land slow, level and gear-down
  on runway 36. Centre hits, spare fuel and beating par time add score.

## Run

The game is static files under `game/` with no build step and no network
requests. Serve that folder with any static HTTP server and open
`index.html` in desktop Chrome, for example:

    cd game && python3 -m http.server 8080

Hand-in program (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` there.
