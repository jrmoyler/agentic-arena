import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import {
  Ma,
  P1,
  dn,
  zl,
  gb,
  validDeck,
  Do,
  competitiveDeck,
  competitiveIssue,
} from "../engine.js";
import { deal } from "../journey.js";

const catalog = JSON.parse(
  readFileSync(new URL("../data/card-art-catalog.json", import.meta.url)),
);
const cards = catalog.map(Ma);
const divisions = Do(catalog);
const decks = [null, ...divisions.map((d) => competitiveDeck(catalog, d.id))];
const seats = ["you", "rival"];

function checkDeck(game, side, ids) {
  const { deck, hand } = game.players[side];
  assert.deepEqual([...deck, ...hand].sort(), [...ids].sort());
}
function simulate(division, rival, seed, first, deck) {
  const match = { mode: "duel", division, rival, level: 3, first, seed };
  let g = deal(catalog, match, deck);
  assert.ok(g.competitive);
  checkDeck(g, "you", deck ?? decks[division]);
  checkDeck(g, "rival", decks[rival]);
  while (!g.winner) {
    const side = zl(g);
    const a = P1(g, side);
    if (g.seq >= 1500 || gb(g, a))
      assert.fail(JSON.stringify({ match, a, seq: g.seq, reason: gb(g, a) }));
    g = dn(g, a);
  }
  return {
    division,
    rival,
    first,
    winner: g.winner,
    actions: g.seq - 1,
    turns: g.turnNumber,
  };
}

if (!isMainThread) {
  const results = [];
  for (const { id: d } of divisions) {
    if ((d - 1) % 4 !== workerData.shard) continue;
    for (const { id: r } of divisions) {
      for (let k = 0; k < 4; k++)
        for (const first of seats) {
          results.push(
            simulate(
              d,
              r,
              workerData.holdout
                ? 13357713 + d * 157531 + k * 372101 + r * 21001
                : 875621 + d * 93563 + k * 741147 + r * 26917,
              first,
            ),
          );
        }
    }
  }
  parentPort.postMessage(results);
} else {
  // Isolate the fourth copy of a mechanically identical effect across different IDs.
  // It must remain playable in normal modes. Competitive must not silently substitute.
  for (const { id } of divisions) {
    const deck = decks[id];
    assert.equal(competitiveIssue(catalog, id, deck), "");
    assert.deepEqual(deck, competitiveDeck(catalog, id));
    const target = deck.findIndex((cid) =>
      cards.some(
        (c) => c.id === cid && c.division !== id && c.effect === "mirror",
      ),
    );
    const extra = cards.find(
      (c) => c.effect === "hole" && !deck.includes(c.id),
    );
    const bad = deck.with(target, extra.id);
    assert.ok(target >= 0);
    assert.ok(validDeck(catalog, id, bad));
    assert.match(competitiveIssue(catalog, id, bad), /Limit 3/);
    const match = {
      mode: "duel",
      division: id,
      rival: 1,
      first: "you",
      seed: 1,
    };
    checkDeck(deal(catalog, { ...match, level: 2 }, bad), "you", bad);
    assert.throws(() => deal(catalog, { ...match, level: 3 }, bad), /Limit 3/);
    const alternate = deck.with(
      target,
      cards.find((c) => !deck.includes(c.id) && c.effect === "healSpell").id,
    );
    assert.equal(competitiveIssue(catalog, id, alternate), "");
    for (const first of seats)
      simulate(id, 1 + (id % 20), 8009 * id, first, alternate);
  }
  const rows = (
    await Promise.all(
      Array.from(
        { length: 4 },
        (_, workerData) =>
          new Promise((resolve, reject) => {
            new Worker(new URL(import.meta.url), {
              workerData: {
                shard: workerData,
                holdout: process.argv.includes("--holdout"),
              },
            })
              .once("message", resolve)
              .once("error", reject);
          }),
      ),
    )
  ).flat();
  assert.equal(rows.length, 3200);
  const firstWins = rows.filter((r) => r.winner === r.first).length;
  const wins = divisions.map(
    ({ id }) =>
      rows.filter((r) =>
        r.winner === "you"
          ? r.division === id
          : r.winner === "rival" && r.rival === id,
      ).length,
  );
  const rates = wins.map((w) => Number(((100 * w) / 320).toFixed(1)));
  console.log("Competitive free duel", {
    matches: rows.length,
    firstWins,
    rates,
    actions: rows.reduce((a, r) => a + r.actions, 0),
    turns: rows.reduce((a, r) => a + r.turns, 0),
  });
  assert.ok(firstWins >= 0.43 * rows.length && firstWins <= 0.57 * rows.length);
  assert.ok(rates.every((r) => r >= 38 && r <= 62));
}
