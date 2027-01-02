import assert from "node:assert/strict";
import { gb, P1, dn, zl, competitiveDeck } from "../engine.js";
import { campaign, daily, deal } from "../journey.js";
import { reconstruct, decision, trials, trialPosition } from "../replay.js";
import catalog from "../data/card-art-catalog.json" with { type: "json" };

let count = 0;
for (let d = 1; d <= 20; d++) {
  for (const match of [
    { ...campaign(d - 1, d), seed: 2761 + d, first: "you" },
    { ...daily(86400000 * (20000 + d)) },
    {
      mode: "duel",
      division: d,
      rival: (d % 20) + 1,
      first: "rival",
      level: 3,
      seed: 610 + d,
    },
  ]) {
    const deck =
      match.mode === "duel" ? competitiveDeck(catalog, d) : undefined;
    const tape = { inputs: [], deck };
    let g = deal(catalog, match, deck);
    while (!g.winner) {
      assert(g.seq < 2000);
      const a = P1(g, zl(g));
      tape.inputs.push(a);
      g = dn(g, a);
    }
    tape.lp = [g.players.you.lp, g.players.rival.lp];
    const record = JSON.parse(
      JSON.stringify({ ...match, tape, winner: g.winner, turns: g.turnNumber }),
    );
    const frames = reconstruct(catalog, record);
    assert(frames);
    assert.deepEqual(frames.at(-1), g);
    assert(frames.some(decision));
    record.tape.lp[0]++;
    assert.equal(reconstruct(catalog, record), null);
    count++;
  }
}
console.log(
  count,
  "complete campaign, daily and competitive replays reconstructed.",
);

assert.equal(new Set(trials.map((t) => t[0])).size, 20);
for (let i = 0; i < trials.length; i++) {
  let { game } = trialPosition(catalog, i);
  const turn = game.turnNumber;
  while (!game.winner) {
    assert.equal(turn, game.turnNumber);
    const action = P1(game, zl(game));
    assert.equal(gb(game, action), null);
    game = dn(game, action);
  }
  assert.equal(game.winner, "you");
  assert.equal(game.turnNumber, turn);
}
console.log("20 one-turn puzzles solved using legal actions.");
