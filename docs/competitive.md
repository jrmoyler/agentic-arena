# Competitive duels and mobile play

Choose **Free duel → Difficulty → Competitive**. Edit the competitive list from your division panel. Campaign and ordinary exhibition decks stay separate. Competitive shares the Free duel save slot, so starting a replacement requires the same confirmation as any other free duel.

## Why a separate format

In exploratory automated play against Fierce starters, stacking 8 Mirror, 6 Hole and 6 Smite cards won 157 of 160 games. These cards had distinct IDs but repeated the same removal effects. Competitive caps each non-monster effect at three cards, even across factions, and keeps the existing single Ultimate limit. The deck editor and engine enforce the cap. Standard play still accepts the original builds.

Both sides get the same preset for a given division. The CPU never selects its deck based on the player's hand or list. Obsidian Arc and Juris Guard consider face-up defense for high-DEF units. All other modes retain their existing rules.

## Results

Each sample plays all 400 ordered pairs on four seeds in both starting orders. The simulator calls the client deal function, verifies both deck lists, and checks legality before every reducer action. Starting-order wins are measured across all games. Each division appears in 320 seats per sample, including mirrors.

| Sample | Duels | First mover wins | Division win range | Actions |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 3,200 | 1,509 (47.2%) | 42.5–58.8% | 395,246 |
| Independent seeds | 3,200 | 1,542 (48.2%) | 44.4–57.2% | 387,028 |

`npm run test:competitive` and `npm run test:competitive -- --holdout` reproduce the two seed schedules. The suite also plays 40 games with one alternate deck per division and verifies fourth-copy rejection for all 20 divisions. These are computer opponents. The sample does not establish human win rates or rule out stronger custom strategies.

## Art and interaction

The [card collection](card-art-system.md) now assigns 1,200 distinct paintings. On the table, select a legal attacker to preview visible damage or a trade. Hidden defenders stay concealed. Review a chain before choosing a trap, or inspect a card in the Graveyard.

| Campaign map | Card inspection |
| --- | --- |
| ![Unlocked campus and remaining gates](campaign-map.jpg) | ![ZenFlow specialist](card-detail.jpg) |

## Touch checks

All 20 battle zones and the hand, commands and HUD fit in each tested viewport. The previous 568 × 320 layout exposed only five zones. The narrowest tested landscape layout now has a 39 px minimum zone dimension. Horizontal hand and action strips remain scrollable. The checks use automated taps, live cards, inspection, Hint and Play move. The CPU delay is shortened. Browser frame timing is unchanged.

| Phone portrait | Tablet portrait |
| --- | --- |
| ![Campaign on turn six](mastery-board.jpg) | ![Competitive duel against Eon Core](competitive-tablet.jpg) |

![Compact landscape on the first turn](competitive-landscape.jpg)

Test sizes in CSS pixels were 320 × 568, 360 × 640, 390 × 844, 568 × 320, 667 × 375, 844 × 390, 768 × 1024, 820 × 1180 and 1024 × 768. The browser test also edits independent decks and resumes an offline Competitive game after a reload.

## Timing

Run `CHROMIUM=/path/to/chromium python tests/mobile.py` from the repository root. The final pass used Chromium 158.0.8127.0 in touch emulation, device scale factor 2, with screenshot capture off. Each duel had 76 sampled clicks. The campaign replay earned three stars on turn 11, and ZenFlow defeated Eon Core in Competitive on turn 14.

| Viewport | Frame interval p95 | Gaps over 50 ms | Click to second frame callback p95 | Longest task |
| --- | ---: | ---: | ---: | ---: |
| 390 × 844 campaign | 33.3 ms | 15 of 761 | 51.6 ms | 139 ms |
| 768 × 1024 Competitive | 16.8 ms | 11 of 676 | 38.7 ms | 94 ms |

The intervals come from requestAnimationFrame callbacks. Click measurements include two callbacks and do not measure hardware input latency. The longer gaps indicate occasional stalls. With screenshot capture and concurrent testing, the tablet p95 reached 50 ms. These are host-dependent browser samples. No physical Android, iPhone or iPad was connected.
