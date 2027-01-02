# Agentic Arena

![Eight illustrated cards from the collection](docs/collection.jpg)

A single-player tactical card battler for touch and desktop. Pick a division, choose **Fight ATLAS**, then tap a highlighted card. **Hint** explains a legal play and lets you take it. **Menu** pauses the duel, shows both powers and lets you save and exit.

## Ways to play

- **Campaign** follows four chapters through twenty rival arenas. Win to advance. Finish with 4,000 or more LP and win by turn 12 to earn both bonus stars. Replay any cleared stage to improve your best score.
- **Free duel** lets you select a rival, including a mirror match, and play on Measured, Fierce or Competitive. **Competitive** uses a separate deck per division and a three-card cap on each spell or trap effect, including differently named cards. Both sides follow the same rules. All three settings use the Free duel match slot.
- **Daily challenge** gives everyone the same starting divisions and deal for each UTC day. It uses the starter deck.
- **Edit deck** swaps cards from the illustrated 1,200-card catalog. Each division keeps its own custom deck. Keep 40 distinct cards, 20 or more home cards, at least 12 low-level monsters and at most one Ultimate.

Reduce the opposing 8,000 LP to zero or force a draw from an empty deck. Summon or set one monster per turn. Level 5–6 requires one tribute and Level 7+ requires two. Use spells during main phases and set traps before the rival acts. Attack after the summoning turn. A stronger attack destroys a defender but deals no overflow damage against Defense.

## Run

Serve the repository root with `python3 -m http.server 8000` and open http://localhost:8000. No client build or runtime dependencies are needed. The PWA installs on HTTPS or localhost. Allow the first online visit to finish caching before going offline. Each browser stores the three mode saves, decks, settings, stars and last twenty results under `arena-journey-v1`. Clearing site data erases this progress. The original record and pace migrate on first use.

## Source and checks

- `engine.js` contains the reducer, legality checks, division powers, starter construction and AI. `journey.js` owns campaign order, daily pairing and scoring. `play.js` connects these to the board, decks and storage. `runtime.js` retains the bundled React runtime and license notices from the original client.
- Run `npm test` on Node 22+ to extract the original catalog, audit illustrations, simulate campaign progression and exercise all three difficulties across every ordered division matchup. Automated self-play tests termination and rules. It cannot measure human difficulty.
- For touch and offline regression tests, install Python Playwright, run `python -m playwright install chromium`, then run `python tests/browser.py`. Set CHROMIUM to use a local executable. The test uses the on-screen hint controls and accelerates the CPU delays.
- Keep the precache list in `sw.js` synchronized with new runtime assets and change the cache version when shipping updates.

### Campaign balance

Campaign rivals use training, measured, fierce and elite decks across the four chapters. Hints use the same decision policy throughout. Your best **single** victory sets each stage’s stars.

- `npm test` replays [400 recorded victories](docs/mastery.csv) through the game engine and verifies 60 stars on each division’s separate profile.
- `npm run test:balance` runs the full seeded campaign, custom deck and Fierce round robin. See the [balance report](docs/balance.md) for results, limits and screenshots.
- After intentional rules or deck changes, run `npm run test:balance -- --write` to regenerate the replay seeds, inspect the differences and rerun `npm test`.

### Competitive and mobile checks

- `npm run test:competitive` checks every ordered matchup with both starting orders. Add `-- --holdout` for the second seed set.
- `python tests/mobile.py` checks nine touch layouts and runs two complete duels in Chromium emulation. Set `MOBILE_SCREENS` to a directory to capture screenshots. See the [competitive and mobile report](docs/competitive.md).

### Card collection

Open **Starter deck · Edit** and choose **Catalog**. Select the illustration for the full rules. The number in the seal is monster level. The stones show rarity, from one for Common to five for Legendary. Use **Next** or the arrow keys to move through your filtered results. **Test hand** deals five from the current deck without creating a match save.

The first offline install includes roughly 40 MiB of local artwork. Each entry in `plates.js` maps 20 permanent card IDs to one five-column, four-row sheet in reading order. The live renderer reads this mapping independently of deck order. The original procedural renderer is retained for legacy previews.

- Run `python tests/frames.py` for four card sizes, offline pixel fingerprints and panel alignment.
- Run `AUDIT_CATALOG=1 python tests/browser.py` for the narrow gallery sweep plus play and deck editing.

## Endgames and replay

**Puzzles** opens 20 one-turn finishes, one per division. Each position comes from a campaign deal in the mastery fixtures. Play from Main Phase 1 through the last attack. Passing the turn ends the attempt. Hints are disabled and puzzle completions are saved separately from the campaign.

**Record → Replay** reconstructs new completed matches from the starting deck and move history. Drag the timeline, play, step, or jump to your next decision. **Practice** branches at that decision, with unlimited retries and no match score or save changes. Legacy records and matches started before this update have no move history. The viewer rejects a replay if it cannot reproduce legal moves and the recorded winner, turn and final LP.

In the gallery, swipe between prints, use **Artwork** to see the painting, and **Favorite** to save a shortlist. In a duel, hold a card to inspect it or tap the deck count to review remaining cards without revealing draw order.

## iPhone and iPad

The [Xcode project and validation instructions](ios/README.md) cover offline packaging, native storage, haptics and result sharing. [Preview captures](ios/previews) use the bundled game in Chromium. See [release notes](ios/Store.md) for draft listing copy and remaining Apple verification.

Run `node tests/replay.mjs` to check every puzzle and 60 reconstructed games. Run `python tests/gallery.py`, `python tests/duel-polish.py` and `python tests/browser.py` with Chromium for touch and offline paths.
