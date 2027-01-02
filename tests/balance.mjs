// Seeded self-play through the same deal, Hint, reducer and settlement as the UI.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { availableParallelism } from "node:os";
import { Ma, P1, dn, gb, zl, validDeck } from "../engine.js";
import { campaign, deal, route, settle } from "../journey.js";

const catalog = JSON.parse(
  readFileSync(new URL("../data/card-art-catalog.json", import.meta.url)),
);
const cards = catalog.map(Ma);
const seats = ["you", "rival"];
const full = process.argv.includes("--full");
const samples = 6;

// Exactly 20 home, 12 low-level, one Ultimate. Include guests and traps.
function custom(division) {
  const home = cards.filter((c) => c.division === division);
  const guests = cards.filter((c) => c.division === (division % 20) + 1);
  const low = (c) => c.level > 0 && c.level <= 4;
  const support = (c) => !c.level && c.effect !== "wipe";
  const deck = [
    ...home.filter(low).slice(0, 8),
    home.find((c) => c.effect === "wipe"),
    ...home.filter(support).slice(0, 11),
    ...guests.filter(low).slice(0, 4),
    ...guests.filter((c) => c.level > 4).slice(0, 6),
    ...guests.filter(support).slice(0, 10),
  ].map((c) => c.id);
  assert.ok(validDeck(catalog, division, deck));
  const reject = (index, card) => {
    const bad = deck.with(index, card.id);
    assert.equal(validDeck(catalog, division, bad), false);
  };
  reject(0, home.filter(support)[11]); // 11 low
  reject(9, guests.filter(support)[10]); // 19 home
  reject(
    24,
    guests.find((c) => c.effect === "wipe"),
  );
  reject(24, { id: "unknown" });
  return deck;
}

function play(match, deck) {
  let game = deal(catalog, match, deck);
  for (const side of seats) {
    const p = game.players[side];
    const ids = [...p.deck, ...p.hand];
    assert.ok(validDeck(catalog, p.division, ids));
    if (deck && side === "you") assert.deepEqual(ids.sort(), [...deck].sort());
  }
  while (!game.winner) {
    const action = P1(game, zl(game));
    const error = gb(game, action);
    if (error || game.seq >= 1500)
      assert.fail(JSON.stringify({ match, action, error, seq: game.seq }));
    game = dn(game, action);
  }
  const { winner, turnNumber: turns, seq } = game;
  const lp = game.players.you.lp;
  const win = winner === "you";
  const stars = win ? 1 + Number(lp >= 4000) + Number(turns <= 12) : 0;
  const profile = {
    wins: 0,
    losses: 0,
    history: [],
    stars: {},
    saves: { daily: 1, [match.mode]: 2 },
  };
  const result = settle(profile, match, game);
  assert.equal(
    result.stars[match.stage] ?? 0,
    match.mode === "campaign" ? stars : 0,
  );
  assert.deepEqual(result.saves, { daily: 1 });
  return { ...match, winner, win, stars, lp, turns, actions: seq - 1 };
}

function sample(stage, division) {
  const config = campaign(stage, division);
  const rows = [];
  const run = (n, first, mode, deck) => {
    const seed =
      1 + (((stage * 1000 + division * 40 + n) * 104729) % 2147483646);
    const match = { ...config, seed, first };
    if (mode === "duel") Object.assign(match, { mode, level: 2 });
    const row = play(match, deck);
    rows.push({ ...row, sample: mode });
    return row.stars === 3;
  };
  let mastered = false;
  for (let n = 0; n < 128 && (!mastered || (full && n < samples)); n++) {
    for (const first of seats) {
      if (run(n, first, n < samples ? "fixed" : "search")) mastered = true;
    }
  }
  assert.ok(mastered, JSON.stringify(config));
  if (full) {
    const deck = custom(division);
    for (const first of seats) {
      run(15, first, "custom", deck);
      for (let n = 25; n < 25 + samples; n++) run(n, first, "duel");
    }
  }
  return rows;
}

const workers = Math.min(5, availableParallelism());
if (!isMainThread) {
  for (let stage = workerData; stage < 20; stage += workers)
    for (let division = 1; division <= 20; division++)
      parentPort.postMessage(sample(stage, division));
} else {
  const rows = [];
  await Promise.all(
    Array.from(
      { length: workers },
      (_, workerData) =>
        new Promise((resolve, reject) => {
          new Worker(new URL(import.meta.url), {
            workerData,
            argv: process.argv.slice(2),
          })
            .on("message", (batch) => rows.push(...batch))
            .on("error", reject)
            .on("exit", (code) =>
              code ? reject(Error("Worker exited " + code)) : resolve(),
            );
        }),
    ),
  );
  const witnesses = [];
  for (let division = 1; division <= 20; division++) {
    for (let stage = 0; stage < route.length; stage++) {
      const best = rows.find(
        (r) =>
          r.division === division &&
          r.stage === stage &&
          r.mode === "campaign" &&
          r.sample !== "custom" &&
          r.stars === 3,
      );
      assert.ok(best);
      witnesses.push(best);
    }
  }
  assert.equal(witnesses.length, 400);
  console.log("400 starter matchups mastered, 60 stars per division.");
  if (full) report(rows, witnesses);
}
function report(rows, witnesses) {
  const fixed = rows.filter((r) => r.sample === "fixed");
  const duels = rows.filter((r) => r.sample === "duel");
  const custom = rows.filter((r) => r.sample === "custom");
  const rate = (group) =>
    (100 * group.filter((r) => r.win).length) / group.length;
  assert.equal(fixed.length, 4800);
  assert.equal(duels.length, 4800);
  assert.equal(custom.length, 800);
  const chapters = [0, 1, 2, 3].map((i) =>
    rate(fixed.filter((r) => Math.floor(r.stage / 5) === i)),
  );
  const initiative = rate(duels.map((r) => ({ win: r.winner === r.first })));
  const divisions = route.map((_, i) => {
    const scores = duels.flatMap((r) =>
      seats
        .filter((side) => (side === "you" ? r.division : r.rival) === i + 1)
        .map((side) => ({ win: r.winner === side })),
    );
    assert.equal(scores.length, 480);
    return rate(scores);
  });
  const coverage = (group) =>
    new Set(group.map((r) => r.division + "/" + r.stage)).size;
  console.log({
    chapters,
    initiative,
    divisions,
    fixedWins: coverage(fixed.filter((r) => r.win)),
    fixedMastery: coverage(fixed.filter((r) => r.stars === 3)),
    customWins: custom.filter((r) => r.win).length,
    customMastery: custom.filter((r) => r.stars === 3).length,
    actions: rows.reduce((n, r) => n + r.actions, 0),
    matches: rows.length,
    draws: rows.filter((r) => r.winner === "draw").length,
    stages: route.map((_, i) => rate(fixed.filter((r) => r.stage === i))),
  });
  // Broad sentinels for this fixed policy and sample, not human win-rate targets.
  assert.ok(chapters.every((v, i) => !i || v < chapters[i - 1]));
  assert.ok(initiative >= 45 && initiative <= 55);
  assert.ok(divisions.every((v) => v >= 40 && v <= 60));
  assert.equal(coverage(custom), 400);
  assert.ok(coverage(fixed.filter((r) => r.win)) >= 390);
  assert.ok(coverage(fixed.filter((r) => r.stars === 3)) >= 330);
  assert.ok(rate(custom) >= 35 && rate(custom) <= 65);
  if (process.argv.includes("--write")) {
    const lines = witnesses.map((r) =>
      [r.division, r.stage + 1, r.seed, r.first, r.turns, r.lp, r.actions].join(
        ",",
      ),
    );
    writeFileSync(
      new URL("../docs/mastery.csv", import.meta.url),
      ["division,stage,seed,first,turns,lp,actions", ...lines, ""].join("\n"),
    );
  }
}
