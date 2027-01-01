import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campaign, daily, settle, route, dispatches } from "../journey.js";
import { B1, Do, P1, Hu, gb, dn, zl, Ma } from "../engine.js";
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
const divisions = Do(catalog);
let p = { stars: {}, history: [], wins: 0, losses: 0, saves: { daily: 1 } };
let seed = 0;
for (let i = 0; i < 20; i++) {
  const m = campaign(i, 1);
  const rival = divisions[m.rival - 1];
  for (let n = 0; n < 60 && !p.stars[i]; n++) {
    let game = B1({
      catalog,
      seed: ++seed,
      first: n % 2 ? "rival" : "you",
      yourDivision: 1,
      rivalDivision: m.rival,
      yourName: "ZenFlow",
      yourFaction: "ZenFlow",
      rivalName: rival.faction,
      rivalFaction: rival.faction,
      aiLevel: m.level,
      yourDeck: Hu(catalog, 1, 1),
    });
    while (!game.winner) {
      assert.ok(game.seq < 1500);
      const action = P1(game, zl(game));
      assert.equal(gb(game, action), null);
      game = dn(game, action);
    }
    p = settle(p, m, game);
    assert.equal(p.saves.daily, 1);
  }
  assert.ok(p.stars[i] > 0, "Stage " + i);
}
assert.equal(p.wins, 20);
assert.equal(p.history.length, 20);
for (let i = 1; i < 381; i++) {
  const start = i * 86400000;
  assert.deepEqual(daily(start), daily(start + 86399999));
  assert.notEqual(daily(start).rival, daily(start).division);
}
console.log(
  "20-stage campaign cleared by automated play in " +
    seed +
    " matches. Daily rotation verified.",
);
