# BOOTY INVADER 🍑💩

**The Booty Strikes Back!** A classic Space Invaders reimagined with a bouncy, expressive **booty** that shoots **poop** at waves of bathroom-themed invaders.

**Affiliated with [@theb00tyspace](https://x.com/theb00tyspace)** — dropping soon. The most degen collection on Web3.

The booty hero moons the invaders: every poop shot launches from the cleft / anus exit point at the top of the cheeks.

**Play online:** https://0gbe.github.io/booty-invader/

Or open `index.html` in any modern browser — no build step, no server, no internet, no external libraries, fonts, images or audio files.

## How to play

| Action | Desktop | Mobile / touch |
| --- | --- | --- |
| Move | ← → or A / D | ◀ ▶ buttons, or drag on the playfield |
| Fire | Space, ↑ or Z | FIRE button |
| Pause | P or Esc (or the ❚❚ button) | ❚❚ button |
| Mute | M (or the ♪ button) | ♪ button |
| Start | Enter / Space or ▶ PLAY | ▶ PLAY |

## Invaders & scoring

| Invader | Points |
| --- | --- |
| Golden Toilet UFO (mystery flyby) | ? (50–300) + guaranteed power-up |
| Royal Plunger Captain (top row) | 30 |
| Angry Toilet Paper Roll (row 2) | 20 |
| Stink-Spray Bot (row 3) | 20 |
| Grumpy Bidet Invader (bottom 2 rows) | 10 |

- Classic 5 × 11 formation that marches sideways, drops a row at the edges, and speeds up as fewer invaders remain.
- Invaders shoot back with plungers, soap bubbles and stink-squirt bolts.
- Chain hits to build a combo multiplier up to **x4**.
- Four pixel-destructible **TP Fort** shields erode chunk by chunk from shots on both sides.
- Every 5th wave: the **Porcelain Overlord** boss with a health bar, two destructible TP turrets and sweeping attack patterns (aimed plunger triples, bubble fans, squirt rain).
- Extra booty (life) every 5,000 points. High score and mute setting are saved in your browser.

## Power-ups

Dropped by splatted invaders, the Golden Toilet UFO and destroyed turrets:

- **Rapid Toot** — fast double-stream poop shots.
- **Taco Tuesday** — 3-way spread poop blast.
- **Mega Plop** — piercing golden super-poop that tears through a whole column.
- **TP Shield Repair** — rebuilds the TP Forts and grants a brief bubble shield.

## Tech

- Plain HTML5 Canvas + CSS + JavaScript, rendered at a logical 480×720 and scaled crisply for any screen (desktop and iPhone portrait).
- All art is drawn procedurally in `js/sprites.js`.
- All sound is synthesized with the Web Audio API in `js/audio.js`, including the classic accelerating 4-note marching bassline. Audio unlocks on the first tap/click/key (iOS Safari safe).
- `window.BI` exposes a debug/test hook (`BI.state`, `BI.start()`, `BI.step(frames)`, `BI.setManual(true)`, …) used by the Playwright suite in `tests/`.

## Files

```
index.html
css/style.css
js/audio.js
js/sprites.js
js/game.js
README.md
```


## v2.0

- The booty has no eyes, and the center cleft runs only halfway down from the top exit point.
- Formations cycle: Classic Grid, V-Wedge, Twin Columns, Diamond Phalanx, plus the boss arena every 5th wave.
- Wave 2+: dive-bombers (2x DIVE KILL), armored 2-HP plunger elites, sniper bidets with a laser telegraph.
- Wave 3+: TP splitters that split into mini-rolls unless hit by Mega Plop or a bomb.
- Waves 3 and 8: Twin Plunger Dreadnought mini-boss. Porcelain Overlord enrages below 50% HP.
- FEVER meter triggers 8s DEGEN FEVER at 100%. Mega Fart bomb: X / Shift or the BOMB button.
- Same weapon power-up again upgrades it to LVL 2. Close dodges award +50 GRAZE.
- HIGH SCORES and the @theb00tyspace whitelist (score 15,000+) are in the game. Owner export: `#whitelist`.
- Online LootLocker boards use the dedicated Booty Invader game (`bi_scores` and `bi_whitelist`). Whitelist entries are stored on a separate guest player per Ethereum address so the 0x address never replaces the X handle on the score board. If the online boards cannot be reached, scores and whitelist entries stay on the player's device.
