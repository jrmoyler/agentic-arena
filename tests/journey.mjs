import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  campaign,
  daily,
  deal,
  settle,
  route,
  dispatches,
} from "../journey.js";
import { P1, Hu, gb, dn, zl, Ma } from "../engine.js";
const catalog = JSON.parse(
  readFileSync(new URL("../data/card-art-catalog.json", import.meta.url)),
);
assert.equal(new Set(route).size, 20);
assert.equal(dispatches.length, 20);
for (const card of catalog) {
  const def = Ma(card);
  assert.equal(def.id, card.id);
  assert.ok(def.kind && def.text);
}
const fixtures = readFileSync(
  new URL("../docs/mastery.csv", import.meta.url),
  "utf8",
)
  .trim()
  .split("\n")
  .slice(1);
assert.equal(fixtures.length, 400);
const fresh = () => ({
  stars: {},
  history: [],
  wins: 0,
  losses: 0,
  saves: { daily: 1, duel: 2, campaign: 3 },
});
for (let division = 1; division <= 20; division++) {
  let profile = fresh();
  for (let stage = 0; stage < 20; stage++) {
    const line = fixtures[(division - 1) * 20 + stage];
    const [d, number, seed, first, turns, lp, actions] = line.split(",");
    assert.equal(+d, division);
    assert.equal(+number, stage + 1);
    assert.ok(["you", "rival"].includes(first));
    const match = { ...campaign(stage, division), seed: +seed, first };
    let game = deal(catalog, match);
    while (!game.winner) {
      assert.ok(game.seq < 1500, line);
      if (game.seq === 17) game = JSON.parse(JSON.stringify(game));
      const action = P1(game, zl(game));
      assert.equal(gb(game, action), null, line);
      game = dn(game, action);
    }
    assert.equal(game.winner, "you", line);
    assert.ok(game.turnNumber <= 12 && game.players.you.lp >= 4000, line);
    assert.deepEqual(
      [game.turnNumber, game.players.you.lp, game.seq - 1],
      [+turns, +lp, +actions],
      line,
    );
    profile = settle(profile, match, game);
    assert.equal(profile.stars[stage], 3, line);
    assert.deepEqual(profile.saves, { daily: 1, duel: 2 });
  }
  assert.equal(profile.wins, 20);
  assert.equal(profile.history.length, 20);
  assert.equal(
    Object.values(profile.stars).reduce((a, b) => a + b),
    60,
  );
}

// Boundary fixtures exercise scoring only. Both bonuses must be earned together.
for (let stage = 0; stage < 20; stage++) {
  const match = campaign(stage, 1);
  const score = (lp, turnNumber, winner = "you", profile = fresh()) =>
    settle(profile, match, { winner, turnNumber, players: { you: { lp } } });
  assert.equal(score(3999, 13).stars[stage], 1);
  const slow = score(4000, 13);
  assert.equal(slow.stars[stage], 2);
  assert.equal(score(3999, 12).stars[stage], 2);
  assert.equal(score(3999, 12, "you", slow).stars[stage], 2);
  const best = score(4000, 12);
  assert.equal(best.stars[stage], 3);
  assert.equal(score(3999, 13, "you", best).stars[stage], 3);
  for (const winner of ["rival", "draw"]) {
    assert.deepEqual(score(8000, 1, winner).stars, {});
    assert.equal(score(8000, 1, winner, best).stars[stage], 3);
  }
}
const challenge = daily(86400000);
const alternate = Hu(catalog, challenge.division, 23);
assert.deepEqual(deal(catalog, challenge, alternate), deal(catalog, challenge));
const match = { ...campaign(0, 1), seed: 123, first: "you" };
assert.deepEqual(deal(catalog, match, ["bad"]), deal(catalog, match));
for (let i = 1; i < 381; i++) {
  const start = i * 86400000;
  assert.deepEqual(daily(start), daily(start + 86399999));
  assert.notEqual(daily(start).rival, daily(start).division);
}
console.log(
  "Replayed all 400 three-star victories, scoring boundaries and daily rotation.",
);
