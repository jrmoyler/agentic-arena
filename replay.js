import { campaign, deal } from "./journey.js";
import { P1, dn, gb, zl } from "./engine.js";

// Keep the original deck and precise inputs. A deck edit must never change a replay.
export function reconstruct(catalog, match) {
  try {
    const { deck, inputs } = match.tape;
    let g = deal(catalog, match, deck);
    const frames = [g];
    for (const input of inputs) {
      if (g.winner || gb(g, input)) return null;
      g = dn(g, input);
      frames.push(g);
    }
    if (
      g.winner !== match.winner ||
      g.turnNumber !== match.turns ||
      g.players.you.lp !== match.tape.lp[0] ||
      g.players.rival.lp !== match.tape.lp[1]
    )
      return null;
    return frames;
  } catch {
    return null;
  }
}

export function decision(g) {
  return (
    !g.winner &&
    zl(g) === "you" &&
    (g.pending || !["draw", "standby"].includes(g.phase))
  );
}

// Each entry selects a reproducible position from docs/mastery.csv.
// Division, zero-based stage, seed, first side, number of legal actions.
export const trials = [
  [19, 10, 1126884041, "you", 46],
  [17, 14, 1537735908, "you", 64],
  [9, 10, 1084992441, "you", 56],
  [6, 4, 444260419, "you", 48],
  [18, 18, 1960631610, "you", 48],
  [12, 17, 1830767650, "rival", 83],
  [11, 3, 360267761, "you", 52],
  [13, 6, 682833081, "you", 82],
  [15, 0, 63151588, "rival", 53],
  [7, 6, 658012308, "you", 48],
  [8, 17, 1813906281, "you", 79],
  [4, 3, 330943641, "you", 48],
  [10, 15, 1614083349, "you", 66],
  [16, 7, 800234290, "rival", 78],
  [1, 11, 1156417619, "you", 64],
  [3, 13, 1374463397, "you", 58],
  [20, 14, 1550093930, "rival", 89],
  [2, 18, 1893709779, "you", 69],
  [14, 13, 1420125241, "you", 52],
  [5, 3, 335237530, "you", 48],
];

export function trialPosition(catalog, index) {
  const [division, stage, seed, first, steps] = trials[index];
  const match = { ...campaign(stage, division), seed, first };
  let game = deal(catalog, match);
  for (let step = 0; step < steps; step++) game = dn(game, P1(game, zl(game)));
  if (!decision(game) || game.phase !== "main1")
    throw Error("Invalid puzzle position");
  return { match, game, practice: game, trial: index };
}
