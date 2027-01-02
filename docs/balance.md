# Campaign and competitive balance

All 20 divisions earned all 60 stars with their starter decks. Each [replay](mastery.csv) records a legal win with at least 4,000 LP by turn 12. The 400 matches use the same deal, Hint policy, action validation, reducer and settlement as the client. The test reloads JSON state during each run and checks turns, final LP and action count.

## What changed

The old campaign got easier in chapter two. The opener now uses lighter decks, the second chapter restores stronger units, the third switches to Fierce decisions and the fourth adds elite deck choices. Eon keeps a smaller early attack advantage because its passive already improves both stats from turn seven. AXIS adds guest attackers and counter-traps. Starter changes swap actual catalog cards within legal limits. No bonus LP, forced draws, modified card stats or hidden combat multipliers were added.

| Chapter | PR #4 player wins | Revised player wins |
| --- | ---: | ---: |
| First contact | 52.3% | 70.8% |
| The breach | 55.3% | 57.8% |
| The resistance | 49.3% | 48.0% |
| The last command | 47.6% | 41.9% |

Each chapter has 1,200 fixed games. Difficulty rises on average. Individual encounters still vary. Stage 19 is the toughest at 37.1% versus 39.2% for AXIS.

## Sampling and limits

- The comparison uses the engine from merge `1db528f` and the revised engine, with the same Fierce player policy throughout. The old client tied Hint quality to rival difficulty. Holding it fixed isolates the rival and deck changes.
- For each of the 400 cells, play both starting orders on six seeds. The seed is `1 + ((1000 * zeroBasedStage + 40 * division + n) * 104729) % 2147483646`. Use n from 0 through 5 for the campaign, 15 for custom decks and 25 through 30 for Fierce free duels.
- The 4,800 fixed campaign games yielded at least one win in 393 cells (previously 394) and three stars in 356 (previously 348). For the other 44 mastery results, search additional paired deals until success, capped at n = 127. Those 292 extra games are excluded from all win rates. PR #4 also permitted 400 clears with extra searches. The weakness was uneven difficulty and missing validation.
- The 800 custom games cover all cells in both starting orders using one mixed deck per division at exactly 20 home cards, 12 low monsters and one Ultimate. They yielded 389 wins and 193 three-star victories. Tests reject illegal substitutions and verify the dealt IDs. This samples deck construction at the limits and cannot cover every legal combination.
- The 4,800 Fierce games include all ordered pairs and mirrors. Each division has 480 seat appearances. First movers won 51.5%. The division range narrowed from 25.4–65.0% to 43.1–57.9%. These results describe deterministic AI self-play on the tested seeds. Human skill, novel builds and physical-device performance remain unmeasured.
- The revised run includes 10,692 duels, 1,161,577 actions and one draw. The regression bounds in [the runner](../tests/balance.mjs) flag large deviations. They are engineering checks for this sample.

## Division and stage results

The two halves of the table are independent. Division numbers follow the catalog. Stages follow the campaign route. Each stage column measures player wins against that rival over 240 games.

| Division | Fierce before | Fierce after | Stage | Rival | Campaign before | Campaign after |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| ZenFlow | 47.5% | 51.5% | 1 | ATLAS | 46.3% | 65.8% |
| The Collective | 65.0% | 55.6% | 2 | NEXUS | 69.6% | 74.2% |
| Hybrid Living | 62.7% | 56.0% | 3 | TERRA | 47.1% | 66.3% |
| Nexus Labs | 36.7% | 43.1% | 4 | APEX | 52.5% | 70.8% |
| Terra Axis | 55.8% | 51.9% | 5 | CONSULT | 45.8% | 77.1% |
| Vital Helix | 25.4% | 43.5% | 6 | HELIX | 72.9% | 51.3% |
| Binary Loom | 47.1% | 43.5% | 7 | LOOM | 50.4% | 62.9% |
| Quantum Ledger | 57.5% | 54.6% | 8 | LEDGER | 46.3% | 60.4% |
| Kinetic Edge | 51.7% | 49.8% | 9 | MESH | 42.5% | 54.6% |
| Obsidian Arc | 35.8% | 47.9% | 10 | SENTINEL | 64.6% | 60.0% |
| Civic Core | 39.2% | 46.5% | 11 | COMMONS | 55.4% | 50.0% |
| Aether Link | 62.5% | 57.9% | 12 | GAIA | 40.0% | 43.8% |
| Gaia Synthesis | 50.0% | 44.0% | 13 | VECTOR | 39.6% | 43.3% |
| Vector Shift | 58.1% | 52.1% | 14 | NOMAD | 55.8% | 52.1% |
| Animus Prime | 45.4% | 51.3% | 15 | PRIME | 55.8% | 50.8% |
| Juris Guard | 32.7% | 46.3% | 16 | JURIS | 65.4% | 41.3% |
| Signal Velocity | 55.6% | 50.4% | 17 | SIGNAL | 48.8% | 47.1% |
| Nomad Nexus | 45.2% | 51.5% | 18 | EON | 29.6% | 45.0% |
| Eon Core | 65.0% | 45.4% | 19 | COGNARA | 40.8% | 37.1% |
| Cognara Mind | 61.0% | 57.1% | 20 | AXIS | 53.3% | 39.2% |

## Browser evidence

Chromium with a 390 × 844 touch viewport, after saving and resuming offline. For the first replay, ZenFlow moved first on seed 4293890. On-screen Hint and Play move controls produced the recorded three-star victory in 11 turns with 8,400 LP. A separate run of `tests/browser.py` edited and saved a custom deck, finished a resumed campaign match and checked independent Daily and Free duel saves. A compatibility check also replayed 20 serialized PR #4 games from sequence 17 to identical final states using their original actions.

| Turn 6 response | Turn 11 victory |
| --- | --- |
| ![ZenFlow may respond with Memory Shard Alpha](mastery-board.jpg) | ![Three-star victory against Hybrid Living](mastery-victory.jpg) |
