import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  B1,
  Do,
  Ma,
  Hu,
  validDeck,
  dn,
  zl,
  P1,
  gb,
  powers,
  xt,
  Tl,
  Nl,
} from "../engine.js";
const catalog = JSON.parse(
  readFileSync(new URL("../data/card-art-catalog.json", import.meta.url)),
);
const divisions = Do(catalog);
function start(division, rival, seed = 1, first = "you", level = 2, yourDeck) {
  const a = divisions[division - 1],
    b = divisions[rival - 1];
  return B1({
    catalog,
    yourDivision: a.id,
    rivalDivision: b.id,
    yourName: a.faction,
    yourFaction: a.faction,
    rivalName: b.faction,
    rivalFaction: b.faction,
    seed,
    first,
    aiLevel: level,
    yourDeck,
  });
}
function step(game, action) {
  assert.equal(
    gb(game, action),
    null,
    JSON.stringify({
      action,
      pending: game.pending,
      seed: game.seed,
      seq: game.seq,
    }),
  );
  const next = dn(game, action);
  assert.equal(next.seq, game.seq + 1);
  return next;
}
function count(game, side) {
  const p = game.players[side];
  const all = [
    ...p.deck,
    ...p.hand,
    ...p.gy,
    ...[...p.monsters, ...p.spells, p.field]
      .filter(Boolean)
      .map((slot) => slot.cardId),
  ];
  if (game.pending?.spell?.side === side) all.push(game.pending.spell.cardId);
  assert.equal(all.length, 40);
  assert.equal(new Set(all).size, 40);
  assert.ok(all.every((id) => game.defs[id]));
  return all.sort();
}
const invalid = Hu(catalog, 1, 19);
invalid[0] = invalid[1];
assert.throws(() => start(1, 2, 19, "you", 2, invalid), /Invalid custom deck/);
for (let division = 1; division <= 20; division++) {
  const deck = Hu(catalog, division, 17);
  assert.ok(validDeck(catalog, division, deck));
  const g = start(division, division, 27, "you", 2, deck);
  assert.deepEqual(count(g, "you"), deck.slice().sort());
  assert.deepEqual(g, start(division, division, 27, "you", 2, deck));
  for (const p of Object.values(g.players))
    assert.ok(
      p.hand.some((id) => g.defs[id].level >= 1 && g.defs[id].level <= 4),
    );
}
const defs = catalog.map(Ma);
function id(effect) {
  return defs.find((card) => card.effect === effect).id;
}
function unit(effect = "vanilla", position = "attack") {
  return {
    cardId: id(effect),
    position,
    faceDown: false,
    summonedTurn: 1,
    changedTurn: 0,
    attacked: false,
    shieldUsed: false,
    atkBoost: 0,
    ignited: false,
  };
}
function field(division, rival = 1) {
  const g = start(division, rival);
  g.phase = "main1";
  g.turnNumber = 3;
  g.defs = Object.fromEntries(defs.map((c) => [c.id, c]));
  g.players.you.monsters[0] = unit();
  g.players.you.hand = ["bolt", "healSpell", "vanilla", "wipe"].map(id);
  return g;
}
const spell = { type: "activateSpell", handIndex: 0 };
const summon = {
  type: "normalSummon",
  handIndex: 2,
  mode: "atk",
  zone: 1,
  tributes: [],
};
const attack = { type: "declareAttack", zone: 0, target: "direct" };
function battle(g) {
  return step(g, { type: "proceed" });
}
const base = xt(field(1), "you", 0);
const stats = (g) => xt(g, "you", 0);
assert.equal(new Set(powers.slice(1).map((p) => p.name)).size, 20);
// All twenty division passives have observable, mechanical consequences.
{
  const g = step(step(field(1), spell), { ...summon, handIndex: 1 });
  assert.equal(xt(g, "you", 1).atk, base.atk + 350);
}
assert.equal(stats(step(field(2), summon)).atk, base.atk + 200);
assert.equal(stats(step(battle(field(3)), attack)).atk, base.atk + 150);
assert.equal(step(step(field(4), spell), spell).players.you.hand.length, 3);
assert.equal(xt(step(field(5), summon), "you", 1).def, base.def + 100);
{
  const g = field(6);
  g.phase = "draw";
  g.players.you.lp = 5000;
  assert.equal(step(g, { type: "proceed" }).players.you.lp, 5450);
}
assert.equal(
  stats(step(field(7), { type: "setSpell", zone: 0, handIndex: 0 })).atk,
  base.atk + 100,
);
assert.equal(stats(field(8)).def, base.def + 450);
{
  const g = field(9);
  g.players.you.monsters[1] = unit();
  assert.equal(xt(step(battle(g), attack), "you", 1).atk, base.atk + 300);
}
{
  const g = field(10);
  g.players.rival.monsters[0] = unit();
  assert.equal(stats(g).def, base.def + 150);
}
{
  const g = field(1, 11);
  g.players.rival.monsters[0] = unit("shield", "defense");
  assert.equal(
    step(battle(g), { ...attack, target: 0 }).players.rival.lp,
    8350,
  );
}
assert.equal(stats(step(field(12), summon)).atk, base.atk + 250);
{
  const g = field(13);
  g.phase = "draw";
  assert.equal(step(g, { type: "proceed" }).players.you.lp, 8150);
}
{
  const g = field(14);
  g.players.you.hand[2] = defs.find((card) => card.level === 6).id;
  assert.equal(
    step(g, { ...summon, tributes: [0] }).players.you.hand.length,
    4,
  );
}
assert.equal(stats(step(field(15), spell)).def, base.def + 200);
{
  const g = field(1, 16);
  g.players.rival.monsters[0] = unit("vanilla", "defense");
  assert.equal(stats(g).atk, base.atk - 300);
}
assert.equal(step(battle(field(17)), attack).players.you.lp, 8500);
for (const division of [18, 1]) {
  const g = field(division);
  g.players.you.monsters[0].position = "defense";
  const b = battle(step(g, { type: "changePosition", zone: 0 }));
  assert.equal(!gb(b, attack), division === 18);
}
assert.equal(stats({ ...field(19), turnNumber: 7 }).atk, base.atk + 350);
{
  const g = field(1, 20);
  g.players.rival.spells[0] = {
    faceDown: true,
    setTurn: 1,
    cardId: id("mirror"),
  };
  const result = step(step(battle(g), attack), {
    type: "activateResponse",
    zone: 0,
  });
  assert.equal(result.players.you.lp, 7700);
  assert.equal(result.players.you.monsters[0], null);
}
{
  const g = field(1);
  for (const action of [
    { ...summon, zone: null },
    { ...summon, zone: 99 },
    { ...summon, mode: "bad" },
    { type: "setSpell", handIndex: 0, zone: 5 },
    attack,
    { type: "concede", side: "other" },
  ])
    assert.equal(dn(g, action), g);
  g.players.you.spells = Array.from({ length: 5 }, () => ({
    faceDown: true,
    cardId: id("equip"),
    setTurn: 1,
  }));
  const equipped = step(g, {
    type: "activateSet",
    zone: 0,
    target: { kind: "monster", side: "you", zone: 0 },
  });
  assert.equal(stats(equipped).atk, base.atk + 700);
  g.players.you.monsters = Array.from({ length: 5 }, () => unit());
  g.players.you.gy.push(id("vanilla"));
  assert.deepEqual(Tl(g, "you", "recover"), []);
}
{
  const g = field(1);
  g.phase = "draw";
  g.players.you.deck = [];
  const lost = step(g, { type: "proceed" });
  assert.equal(lost.winner, "rival");
  assert.equal(dn(lost, { type: "concede", side: "rival" }), lost);
}
{
  const g = field(1);
  g.pending = {
    kind: "target",
    actor: "you",
    purpose: "special",
    sourceId: id("special"),
    optional: true,
  };
  assert.equal(
    dn(g, {
      type: "chooseTarget",
      target: { kind: "gy", side: "you", cardId: id("wipe") },
    }),
    g,
  );
  assert.equal(
    step(g, { type: "chooseTarget", target: Nl(g)[0] }).players.you.monsters[1]
      .cardId,
    id("vanilla"),
  );
}
// Play every ordered pairing to completion through the same reducer as the UI.
const statsByLevel = {};
for (const level of [1, 2]) {
  const results = { you: 0, rival: 0, draw: 0, maxTurns: 0, actions: 0 };
  for (let i = 0; i < 400; i++) {
    let g = start(
      (i % 20) + 1,
      Math.floor(i / 20) + 1,
      i + 1,
      i % 2 ? "you" : "rival",
      level,
    );
    const decks = { you: count(g, "you"), rival: count(g, "rival") };
    while (!g.winner) {
      assert.ok(g.seq < 1500, "No deadlock");
      const side = zl(g);
      assert.equal(P1(g, side === "you" ? "rival" : "you"), null);
      const move = P1(g, side);
      if (g.seq === 17) {
        g = JSON.parse(JSON.stringify(g));
        assert.deepEqual(P1(g, side), move);
      }
      g = step(g, move);
      results.actions++;
      if (g.seq % 10 === 0) {
        count(g, "you");
        count(g, "rival");
      }
    }
    for (const side of ["you", "rival"])
      assert.deepEqual(count(g, side), decks[side]);
    assert.ok(["you", "rival", "draw"].includes(g.winner));
    assert.ok(g.winReason);
    results[g.winner]++;
    results.maxTurns = Math.max(results.maxTurns, g.turnNumber);
  }
  statsByLevel[level] = results;
}
console.log(
  "Duel engine · 20 powers and 800 automated matches passed",
  statsByLevel,
);
