// Division passives adapt the 20-faction identity sheet to classic duel timing.
// Slot zero is neutral. UI and rules use the same 1-based division numbers.
export const powers = [
  null,
  [
    "Orchestrate",
    "Resolve a Spell before summoning to give that monster +350 ATK this turn.",
  ],
  [
    "Strategic Alignment",
    "Two or more face-up allies of the same faction each gain 200 ATK.",
  ],
  [
    "Mastery Track",
    "Survive an attack you declared to gain 150 permanent ATK, up to 450.",
  ],
  ["Signal Cascade", "Resolve your second Spell in a turn to draw a card."],
  [
    "Develop Sector",
    "Each summon develops its zone for +100 ATK and DEF, up to 300.",
  ],
  [
    "Biological Feedback",
    "Gain 450 LP in Standby if you have less LP than your rival.",
  ],
  ["Deploy Stack", "Gain 100 ATK per occupied Spell or Trap zone, up to 300."],
  ["Market Swing", "Odd rounds grant 350 ATK, even rounds grant 450 DEF."],
  [
    "Momentum",
    "Each attack declared this turn gives later attackers +300 ATK.",
  ],
  [
    "Threat Level",
    "Gain 150 DEF per enemy monster and 250 ATK when outnumbered.",
  ],
  [
    "Civic Trust",
    "When your defending monster survives a battle, gain 350 LP.",
  ],
  ["Mesh Link", "A face-up ally in a neighboring zone grants 250 ATK and DEF."],
  [
    "Cultivate",
    "In Standby, recover 150 LP per monster plus 300 LP for an active Field.",
  ],
  ["Route Optimization", "Draw a card when you Tribute Summon a monster."],
  [
    "Embodiment",
    "Resolving a Spell gives all your current face-up monsters +200 DEF, up to 600.",
  ],
  [
    "Injunction",
    "Enemy monsters lose 300 ATK while you control a face-up Defense monster.",
  ],
  [
    "Conversion Chain",
    "The first time you deal battle damage each turn, gain 500 LP.",
  ],
  [
    "Relocate",
    "Change a monster to Attack Position and it can still attack this turn.",
  ],
  [
    "Extend Timeline",
    "From turn 7 onward, your monsters gain 350 ATK and DEF.",
  ],
  [
    "Behavioral Read",
    "When you chain a Trap, inflict 300 damage after it resolves.",
  ],
].map((entry) => entry && { name: entry[0], text: entry[1] });

export function validDeck(catalog, division, ids) {
  if (!Array.isArray(ids) || ids.length !== 40 || new Set(ids).size !== 40)
    return false;
  const selected = new Set(ids);
  const cards = catalog.filter((card) => selected.has(card.id)).map(duelCard);
  return (
    cards.length === 40 &&
    cards.filter((card) => card.level > 0 && card.level <= 4).length >= 12 &&
    cards.filter((card) => card.division === division).length >= 20 &&
    cards.filter((card) => card.effect === "wipe").length <= 1
  );
}

// Constructed is opt-in. Existing campaign decks and game snapshots retain their rules.
export function competitiveIssue(catalog, division, ids) {
  if (!validDeck(catalog, division, ids)) return "Choose a legal 40-card deck.";
  const selected = new Set(ids);
  const counts = new Map();
  for (const raw of catalog) {
    if (!selected.has(raw.id)) continue;
    const card = duelCard(raw);
    if (card.kind === "monster") continue;
    const copies = (counts.get(card.effect) ?? 0) + 1;
    if (copies > 3)
      return (
        "Limit 3 of the same Spell or Trap effect. Check " + card.name + "."
      );
    counts.set(card.effect, copies);
  }
  return "";
}

// Each division has one public, deterministic list, used identically on both sides.
// Prefer home support. Rotating the guest pool keeps ties from always selecting
// the same division's art without looking at the opponent or the match seed.
export function competitiveDeck(catalog, division) {
  const pool = catalog.map(duelCard);
  const home = (c) => c.division === division;
  const offset = Math.floor((pool.length * (division - 1)) / 20);
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  const support = rotated
    .filter((c) => !c.level)
    .sort((a, b) => Number(home(b)) - Number(home(a)));
  const cards = [];
  function select(effect, copies) {
    cards.push(...support.filter((c) => c.effect === effect).slice(0, copies));
  }
  select("wipe", 1);
  select("field", 1);
  for (const effect of ["draw2", "mirror", "hole", "smite"]) select(effect, 3);
  // The two defensive divisions trade flex slots for field recovery and tempo.
  const defensive = [10, 16].includes(division);
  select("recover", defensive ? 3 : 2);
  select("negateSpell", 2);
  select("bounce", defensive ? 3 : 2);
  select("equip", 2);
  const themes = [
    ["pump", "bolt"],
    ["draw1", "mission"],
    ["negateAttack", "barrier"],
    ["draw1", "pump"],
    ["bolt", "negateAttack"],
  ];
  const preferences = {
    11: ["negateAttack", "draw1"],
    19: ["healSpell", "barrier"],
    5: ["mission", "barrier"],
  };
  if (!defensive)
    for (const effect of preferences[division] ??
      themes[(division - 1) % themes.length])
      select(effect, 1);
  const monsters = rotated
    .filter((c) => c.level > 0 && c.level <= 4)
    .sort((a, b) => b.atk - a.atk);
  // Reduce guest ATK density for divisions with strong inherent combat bonuses.
  const need = Math.max(
    { 3: 11, 5: 12, 7: 11, 8: 10, 19: 14 }[division] ?? 6,
    20 - cards.filter(home).length,
  );
  const tributes = { 3: 1, 4: 1, 5: 1, 7: 1, 8: 2, 19: 2 }[division] ?? 0;
  cards.push(
    ...rotated
      .filter((c) => home(c) && c.level > 4)
      .sort((a, b) => b.atk - a.atk)
      .slice(0, tributes),
  );
  cards.push(...monsters.filter(home).slice(0, need - tributes));
  cards.push(...monsters.filter((c) => !home(c)).slice(0, 40 - cards.length));
  return shuffle(
    cards.map((c) => c.id),
    division * 97,
  ).items;
}

function shuffledDeck(ids, defs, seed) {
  const deck = shuffle(ids, seed);
  // Guarantee a playable opener without adding or copying any cards.
  const index = deck.items.findIndex(
    (id) => defs[id].level > 0 && defs[id].level <= 4,
  );
  if (index >= 5) {
    const slot = deck.rng % 5;
    [deck.items[index], deck.items[slot]] = [
      deck.items[slot],
      deck.items[index],
    ];
  }
  return deck;
}

function powerLog(game, side, message) {
  const player = game.players[side];
  recordEvent(
    game,
    player.name + " · " + powers[player.division].name + " · " + message,
    "good",
  );
}

function onSummon(game, side, zone, tributes = 0) {
  const player = game.players[side],
    unit = player.monsters[zone];
  if (player.division === 1 && player.spellCount) {
    unit.atkBoost += 350;
    powerLog(game, side, "+350 ATK this turn.");
  }
  if (player.division === 5) {
    player.sectors[zone] = Math.min(300, player.sectors[zone] + 100);
    powerLog(
      game,
      side,
      "Zone " +
        (zone + 1) +
        " grants +" +
        player.sectors[zone] +
        " ATK and DEF.",
    );
  }
  if (player.division === 14 && tributes) {
    powerLog(game, side, "Tribute bonus.");
    drawCard(game, side, "effect");
  }
}

function onSpell(game, side) {
  const player = game.players[side];
  player.spellCount++;
  if (player.division === 4 && player.spellCount === 2) {
    powerLog(game, side, "Chain bonus.");
    drawCard(game, side, "effect");
  }
  if (player.division === 15) {
    const squad = player.monsters.filter(
      (unit) => unit && !unit.faceDown && (unit.armor || 0) < 600,
    );
    squad.forEach((unit) => (unit.armor = (unit.armor || 0) + 200));
    if (squad.length) powerLog(game, side, "+200 DEF.");
  }
}

function onBattle(game, hit) {
  const side = hit.attackerSide,
    player = game.players[side],
    unit = player.monsters[hit.attackerZone];
  if (player.division === 3 && unit && (unit.xp || 0) < 450) {
    unit.xp = (unit.xp || 0) + 150;
    powerLog(game, side, "+150 ATK.");
  }
  if (hit.amount && hit.amountTo) {
    const dealer = game.players[opponent(hit.amountTo)];
    if (dealer.division === 17 && !dealer.converted) {
      dealer.converted = true;
      heal(game, opponent(hit.amountTo), 500, powers[17].name);
    }
  }
  const defender = game.players[opponent(side)];
  if (defender.division === 11 && defender.monsters[hit.target])
    heal(game, opponent(side), 350, powers[11].name);
}
function hashId(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n += 1)
    ((t ^= e.charCodeAt(n)), (t = Math.imul(t, 16777619)));
  return t >>> 0;
}
function roundStat(e) {
  return Math.max(0, Math.round(e / 50) * 50);
}
var rarityIndex = { Common: 0, Uncommon: 1, Rare: 2, Epic: 3, Legendary: 4 },
  trapEffects = new Set([
    "negateAttack",
    "mirror",
    "hole",
    "barrier",
    "negateSpell",
  ]);
function tributeCount(e) {
  return e >= 7 ? 2 : e >= 5 ? 1 : 0;
}
function effectText(e, t) {
  let n = t.attribute;
  switch (e) {
    case "vanilla":
      return "Normal monster. No effect \u2014 a clean body for the Battle Phase.";
    case "shield":
      return "Once per turn, if this card would be destroyed by battle, it is not.";
    case "flipDestroy":
      return "FLIP: Destroy the attacking monster. Damage calculation does not happen.";
    case "flipDraw":
      return "FLIP: Draw 1 card.";
    case "draw":
      return "When this card is Summoned: draw 1 card.";
    case "search":
      return `When this card is Summoned: add 1 ${n} monster from your Deck to your hand, then shuffle.`;
    case "burn":
      return "If this card is destroyed and sent to the Graveyard: inflict 500 damage to your opponent.";
    case "boost":
      return "Once per turn: this card gains 500 ATK until the End Phase.";
    case "destroySpell":
      return "When this card is Summoned: destroy 1 Spell or Trap your opponent controls.";
    case "aura":
      return `While this card is face-up, ${n} monsters you control gain 300 ATK.`;
    case "heal":
      return "When this card is Summoned: gain 700 Life Points.";
    case "special":
      return "When this card is Summoned: you may Special Summon 1 Level 4 or lower monster from your hand.";
    case "position":
      return "Once per turn: change 1 opponent's monster to face-up Defense Position.";
    case "bolt":
      return "Inflict 800 damage to your opponent.";
    case "healSpell":
      return "Gain 1000 Life Points.";
    case "smite":
      return "Destroy 1 monster on the field.";
    case "pump":
      return "Target 1 face-up monster you control: it gains 1000 ATK this turn.";
    case "draw1":
      return "Draw 1 card.";
    case "draw2":
      return "Draw 2 cards.";
    case "bounce":
      return "Return 1 monster on the field to its owner's hand.";
    case "recover":
      return "Special Summon 1 Level 4 or lower monster from your Graveyard.";
    case "equip":
      return "Equip to a face-up monster you control. It gains 700 ATK. If it leaves the field, destroy this card.";
    case "field":
      return `Field Spell. Monsters you control gain 300 ATK. Your ${n} monsters gain 300 more.`;
    case "mission":
      return `Continuous. During your Standby Phase, gain 400 LP. If you control 2 or more ${n} monsters, they gain 200 ATK.`;
    case "synergy":
      return `Continuous. Your ${t.attributes.join(" and ")} monsters gain 400 ATK.`;
    case "wipe":
      return "Destroy all monsters your opponent controls. Inflict 300 damage for each monster destroyed.";
    case "negateAttack":
      return "When an opponent's monster declares an attack: negate that attack.";
    case "mirror":
      return "When an opponent's monster declares an attack: destroy that monster. You take no battle damage from the attack.";
    case "hole":
      return "When your opponent Summons a Level 4 or lower monster: destroy it. Its Summon effect does not resolve.";
    case "barrier":
      return "When you would take battle damage: that damage becomes 0, and you gain 500 LP.";
    case "negateSpell":
      return "When your opponent activates a Spell: pay 800 LP; negate the activation and destroy it.";
    default:
      return t.name;
  }
}
function monsterEffect(e, t, n) {
  if (e.type === "Overseer") return ["aura", "shield", "search", "burn"][t % 4];
  if (e.rarity === "Common" && t % 2 === 0) return "vanilla";
  let a = ({
    Guardian: ["shield", "flipDestroy", "boost"],
    Analyst: ["draw", "search", "flipDraw"],
    Operator: ["burn", "boost", "destroySpell"],
    Architect: ["aura", "boost", "search"],
    Creator: ["heal", "special", "draw"],
    Coordinator: ["position", "special", "aura"],
    Support: ["heal", "draw", "aura"],
  }[e.role] ?? ["boost", "draw", "heal"])[t % 3];
  return (
    e.rarity === "Common" &&
      (a === "search" || a === "special" || a === "flipDestroy") &&
      (a = t % 2 ? "boost" : "heal"),
    e.rarity === "Uncommon" &&
      (a === "search" || a === "special") &&
      (a = "draw"),
    n <= 2 && a === "search" && (a = "draw"),
    a
  );
}
function spellEffect(e, t) {
  return e.type === "Home Arena"
    ? "field"
    : e.type === "Mission Objective"
      ? "mission"
      : e.type === "Synergy Node"
        ? "synergy"
        : e.type === "Ultimate Protocol"
          ? "wipe"
          : e.role === "Reaction"
            ? e.rarity === "Common"
              ? ["negateAttack", "barrier", "hole"][t % 3]
              : e.rarity === "Uncommon"
                ? ["negateAttack", "mirror", "hole", "barrier"][t % 4]
                : ["negateAttack", "mirror", "hole", "barrier", "negateSpell"][
                    t % 5
                  ]
            : t % 11 === 0 && e.type === "Action"
              ? "equip"
              : (e.rarity === "Epic" || e.rarity === "Legendary") && t % 3 === 0
                ? "draw2"
                : e.rarity === "Common"
                  ? ["bolt", "healSpell", "pump", "draw1"][t % 4]
                  : [
                      "bolt",
                      "healSpell",
                      "smite",
                      "pump",
                      "draw1",
                      "bounce",
                      "recover",
                    ][t % 7];
}
function cardKind(e, t) {
  return t
    ? "monster"
    : trapEffects.has(e)
      ? "trap"
      : e === "field"
        ? "field"
        : e === "mission" || e === "synergy"
          ? "continuous"
          : e === "equip"
            ? "equip"
            : "spell";
}
function duelCard(e) {
  let t = hashId(e.id),
    n = e.type === "Specialist Agent" || e.type === "Overseer",
    l = rarityIndex[e.rarity] ?? 0,
    a = 4,
    u = 0,
    i = 0,
    o = "bolt";
  n
    ? (e.type === "Overseer"
        ? ((a = 8), (u = 3e3 + (t % 3) * 100), (i = 2400 + (t % 4) * 100))
        : ((a = [4, 4, 4, 6, 7][l] ?? 4),
          e.rarity === "Common" && (a = t % 2 === 0 ? 4 : 3),
          e.rarity === "Rare" && (a = t % 2 === 0 ? 4 : 5),
          e.rarity === "Epic" && (a = 6),
          e.rarity === "Legendary" && (a = t % 2 === 0 ? 7 : 8),
          (u = a * 280 + 500),
          (i = a * 220 + 400),
          e.role === "Guardian"
            ? ((u -= 350), (i += 800))
            : e.role === "Operator"
              ? (u += 300)
              : e.role === "Analyst"
                ? ((u -= 150), (i += 100))
                : e.role === "Support" && ((u -= 100), (i += 250)),
          e.rarity === "Common" && t % 2 === 0 && ((u += 450), (i += 250)),
          (u = roundStat(u + (t % 5) * 50 - 100)),
          (i = roundStat(i + ((t >>> 3) % 5) * 50 - 100))),
      (u = Math.min(3500, Math.max(0, u))),
      (i = Math.min(3500, Math.max(0, i))),
      (o = monsterEffect(e, t, a)))
    : (o = spellEffect(e, t));
  let c = e.faction.includes("+")
      ? e.faction
          .split("+")
          .map((m) => m.trim())
          .filter(Boolean)
      : [e.faction],
    f = c[0] || "Neutral",
    r = cardKind(o, n),
    g = { name: e.name, attribute: f, attributes: c, atk: u, def: i, level: a };
  return {
    id: e.id,
    name: e.name,
    catalogType: e.type,
    division: e.division,
    faction: e.faction,
    role: e.role,
    rarity: e.rarity,
    kind: r,
    effect: o,
    level: n ? a : 0,
    atk: n ? u : 0,
    def: n ? i : 0,
    attribute: f,
    attributes: c,
    vanilla: o === "vanilla",
    text: effectText(o, g),
  };
}
function typeLabel(e) {
  return e.kind === "monster"
    ? e.vanilla
      ? `${e.role} / Normal`
      : `${e.role} / Effect`
    : e.kind === "trap"
      ? "Trap"
      : e.kind === "field"
        ? "Field Spell"
        : e.kind === "continuous"
          ? "Continuous Spell"
          : e.kind === "equip"
            ? "Equip Spell"
            : "Spell";
}
function xorshift(e) {
  let t = e >>> 0;
  return ((t ^= t << 13), (t >>>= 0), (t ^= t >>> 17), (t ^= t << 5), t >>> 0);
}
function shuffle(e, t) {
  let n = [...e],
    l = t >>> 0 || 1;
  for (let a = n.length - 1; a > 0; a -= 1) {
    l = xorshift(l);
    let u = l % (a + 1),
      i = n[a];
    ((n[a] = n[u]), (n[u] = i));
  }
  return { items: n, rng: l };
}
function divisionList(e) {
  let t = [];
  for (let n = 1; n <= 20; n += 1) {
    let l = e.filter((i) => i.division === n),
      a = l.find((i) => i.type === "Overseer"),
      u = l.find((i) => i.type === "Home Arena");
    t.push({
      id: n,
      faction: a?.faction ?? `Division ${n}`,
      overseer: a?.name ?? "COMMAND",
      arena: u?.name ?? "Arena",
    });
  }
  return t;
}
function tuneStarter(division, basics, spells, tier) {
  function trade(pool, a, b) {
    const i = pool.indexOf(a),
      j = pool.indexOf(b);
    pool[i] = b;
    pool[j] = a;
  }
  // Keep the original slots and shuffle. Trade within the same card pool only.
  const swaps = {
    1: [1, ["smite"]],
    2: [-2, ["pump"]],
    3: [-1, []],
    4: [1, ["bounce", "recover"]],
    5: [-1, []],
    6: [3, ["smite", "equip", "bounce"]],
    9: [1, []],
    10: [3, ["draw2", "equip"]],
    11: [1, ["draw2"]],
    14: [-1, []],
    15: [2, ["smite", "recover"]],
    16: [3, ["draw2", "equip", "bounce"]],
    17: [-1, []],
    18: [1, ["smite"]],
    19: [-3, ["healSpell", "bolt"]],
  };
  // Positive counts raise low-level ATK, negative counts trim it. Eon's
  // elite deck keeps one more heavy hitter than its regular starter.
  const [count, effects] =
    tier === "elite" && division === 19
      ? [-2, ["healSpell"]]
      : (swaps[division] ?? [0, []]);
  const order = (a, b) => Math.sign(count) * (a.duel.atk - b.duel.atk);
  const outgoing = basics.slice(0, 14).sort(order);
  const incoming = basics.slice(14).sort(order).reverse();
  for (let i = 0; i < Math.abs(count); i++) {
    if (order(outgoing[i], incoming[i]) < 0)
      trade(basics, outgoing[i], incoming[i]);
  }
  const replace =
    count < 0
      ? ["recover", "smite", "draw2"]
      : ["healSpell", "bolt", "pump", "draw1"];
  for (const effect of effects) {
    const add = spells.slice(8).find((c) => c.duel.effect === effect);
    const drop = replace
      .map((e) => spells.slice(0, 8).find((c) => c.duel.effect === e))
      .find(Boolean);
    if (add && drop) trade(spells, drop, add);
  }
  if (
    tier === "training" ||
    (tier === "measured" && ![6, 10].includes(division)) ||
    (tier === "elite" && division !== 19)
  ) {
    const sign = tier === "elite" ? -1 : 1;
    const rank = (c) =>
      ["recover", "smite", "draw2", "equip", "bounce"].includes(c.duel.effect)
        ? 1
        : 0;
    // APEX retains its normal front line even with training spells.
    if (tier !== "measured" && division !== 9)
      basics.sort((a, b) => sign * (a.duel.atk - b.duel.atk));
    spells.sort((a, b) => sign * (rank(a) - rank(b)));
  }
}
function starterDeck(e, t, n, tier) {
  let l = e.map((d) => ({ raw: d, duel: duelCard(d) })),
    a = l.filter((d) => d.raw.division === t),
    u = a.filter((d) => d.duel.kind === "monster"),
    i = u.filter((d) => d.duel.level <= 4),
    o = u.filter((d) => d.duel.level >= 5 && d.duel.level <= 6),
    c = u.filter((d) => d.duel.level >= 7),
    f = a.filter(
      (d) =>
        (d.duel.kind === "spell" && d.duel.effect !== "wipe") ||
        d.duel.kind === "equip",
    ),
    r = a.filter((d) => d.duel.kind === "trap"),
    g = l.filter((d) => d.raw.division == null && d.duel.kind === "trap"),
    m = a.find((d) => d.duel.kind === "field"),
    y = a.find((d) => d.duel.effect === "mission"),
    b = a.find((d) => d.duel.effect === "wipe"),
    E = a.find((d) => d.raw.type === "Overseer")?.raw.faction ?? "",
    x = l.find(
      (d) => d.duel.effect === "synergy" && d.duel.attributes.includes(E),
    ),
    p = (d, S, N) => d.slice(N, N + S);
  tuneStarter(t, i, f, tier);
  // Reinforce defensive rosters and the final gate with legal guest monsters.
  const guests =
    t === 16 ? 2 : t === 6 ? 1 : t === 1 && tier === "elite" ? 3 : 0;
  if (guests) {
    const allies = l.filter(
      ({ duel }) =>
        duel.division !== t &&
        duel.kind === "monster" &&
        duel.level <= 4 &&
        duel.atk >= 2300,
    );
    const bench = i.slice(0, 14).sort((a, b) => a.duel.atk - b.duel.atk);
    for (let j = 0; j < guests; j++) i[i.indexOf(bench[j])] = allies[j];
  }
  if (tier === "elite" && t === 1) {
    // AXIS guards the last gate with guest counter-traps.
    r.splice(
      3,
      2,
      ...l
        .filter(
          ({ duel }) =>
            duel.division && duel.division !== t && duel.effect === "mirror",
        )
        .slice(0, 2),
    );
  }
  const s = [
    ...p(i, 14, 0).map((d) => d.duel.id),
    ...p(o, 4, 0).map((d) => d.duel.id),
    ...p(c, 2, 0).map((d) => d.duel.id),
    ...p(f, 8, 0).map((d) => d.duel.id),
    ...p(r, 5, 0).map((d) => d.duel.id),
    ...p(g, 3, (n + t) % 8).map((d) => d.duel.id),
  ];
  (m && s.push(m.duel.id),
    y && s.push(y.duel.id),
    b && s.push(b.duel.id),
    x && !s.includes(x.duel.id) && s.push(x.duel.id));
  let h = new Set(s);
  for (let d of a) {
    if (s.length >= 40) break;
    h.has(d.duel.id) || (s.push(d.duel.id), h.add(d.duel.id));
  }
  for (let d of g) {
    if (s.length >= 40) break;
    h.has(d.duel.id) || (s.push(d.duel.id), h.add(d.duel.id));
  }
  return shuffle(s.slice(0, 40), n + t * 97).items;
}
var zoneCount = 5;
function opponent(e) {
  return e === "you" ? "rival" : "you";
}
function definition(game, t) {
  let n = game.defs[t];
  if (!n) throw new Error(`Missing card ${t}`);
  return n;
}
function recordEvent(game, t, n = "info") {
  game.log = [
    ...game.log,
    { id: game.seq * 100 + game.log.length, text: t, tone: n },
  ].slice(-80);
}
function effectCue(game, t, n, l, a, u) {
  ((game.fxId += 1),
    (game.fx = {
      id: game.fxId,
      kind: t,
      text: n,
      side: l,
      amount: a,
      zone: u?.zone,
      target: u?.target,
    }));
}
function makePlayer(e, t, n, l) {
  return {
    name: e,
    division: t,
    faction: n,
    lp: 8e3,
    deck: l,
    hand: [],
    gy: [],
    monsters: Array.from({ length: zoneCount }, () => null),
    spells: Array.from({ length: zoneCount }, () => null),
    field: null,
    normalUsed: false,
    spellCount: 0,
    converted: false,
    attacks: 0,
    sectors: Array(zoneCount).fill(0),
  };
}
function startDuel(e) {
  if (e.rivalDeck != null) {
    const rivalIssue = competitiveIssue(
      e.catalog,
      e.rivalDivision,
      e.rivalDeck,
    );
    const playerIssue = competitiveIssue(e.catalog, e.yourDivision, e.yourDeck);
    if (rivalIssue)
      throw new Error("Invalid competitive rival deck. " + rivalIssue);
    if (playerIssue)
      throw new Error("Invalid competitive player deck. " + playerIssue);
  } else if (
    e.yourDeck != null &&
    !validDeck(e.catalog, e.yourDivision, e.yourDeck)
  )
    throw new Error("Invalid custom deck");
  // Deck membership is independent, even in mirror matches.
  let t = e.yourDeck ?? starterDeck(e.catalog, e.yourDivision, e.seed),
    l =
      e.rivalDeck ??
      starterDeck(e.catalog, e.rivalDivision, e.seed + 101, e.rivalTier);
  let u = {};
  for (let r of [...t, ...l]) {
    let g = e.catalog.find((m) => m.id === r);
    g && (u[r] = duelCard(g));
  }
  let i = shuffledDeck(t, u, e.seed + 3),
    o = shuffledDeck(l, u, e.seed + 9),
    c = {
      you: makePlayer(e.yourName, e.yourDivision, e.yourFaction, i.items),
      rival: makePlayer(e.rivalName, e.rivalDivision, e.rivalFaction, o.items),
    },
    f = {
      seed: e.seed,
      rng: i.rng ^ o.rng,
      seq: 1,
      fxId: 1,
      fx: { id: 1, kind: "phase", text: "Duel" },
      turn: e.first,
      firstPlayer: e.first,
      turnNumber: 1,
      phase: "draw",
      players: c,
      defs: u,
      pending: null,
      log: [],
      winner: null,
      winReason: "",
      aiLevel: e.aiLevel,
      ...(e.rivalDeck ? { competitive: true } : {}),
      lastAction: "deal",
    };
  for (let r of ["you", "rival"])
    for (let g = 0; g < 5; g += 1) drawCard(f, r, "opening");
  return (
    recordEvent(
      f,
      `${c[e.first].name} takes the first move. No draw, and no Battle Phase, on turn 1.`,
      "phase",
    ),
    (f.fx = { id: f.fxId, kind: "phase", text: "Draw Phase", side: e.first }),
    f
  );
}
function randomStep(game) {
  let t = game.rng >>> 0 || 1;
  return (
    (t ^= t << 13),
    (t >>>= 0),
    (t ^= t >>> 17),
    (t ^= t << 5),
    (game.rng = t >>> 0),
    game.rng
  );
}
function drawCard(game, t, n) {
  if (game.winner && n !== "opening") return false;
  let l = game.players[t];
  if (l.deck.length === 0)
    return (
      (game.winner = opponent(t)),
      (game.winReason = `${l.name} could not draw.`),
      recordEvent(game, `${l.name} has no cards left to draw.`, "bad"),
      false
    );
  let a = l.deck.shift();
  return (
    l.hand.push(a),
    n !== "opening" &&
      (recordEvent(game, `${l.name} draws a card.`, "info"),
      effectCue(game, "draw", "Draw", t)),
    !game.winner
  );
}
function heal(game, t, n, l) {
  n <= 0 ||
    game.winner ||
    ((game.players[t].lp += n),
    recordEvent(game, `${game.players[t].name} gains ${n} LP. ${l}`, "good"),
    effectCue(game, "heal", `+${n}`, t, n));
}
function damage(game, t, n, l) {
  n <= 0 ||
    game.winner ||
    ((game.players[t].lp -= n),
    recordEvent(game, `${game.players[t].name} takes ${n}. ${l}`, "bad"),
    effectCue(game, "damage", `-${n}`, t, n));
}
function checkLife(game) {
  if (game.winner === "draw") return;
  let t = game.players.you.lp <= 0,
    n = game.players.rival.lp <= 0;
  (t && (game.players.you.lp = 0),
    n && (game.players.rival.lp = 0),
    t && n
      ? ((game.winner = "draw"),
        (game.winReason = "Both Life totals reach zero."))
      : t && game.winner !== "rival"
        ? ((game.winner = "rival"),
          (game.winReason = `${game.players.you.name} has no Life Points left.`))
        : n &&
          game.winner !== "you" &&
          ((game.winner = "you"),
          (game.winReason = `${game.players.rival.name} has no Life Points left.`)));
}
function clearOrphanedEquipment(game) {
  for (let t of ["you", "rival"]) {
    let n = game.players[t];
    n.spells.forEach((l, a) => {
      if (!l?.equip) return;
      game.players[l.equip.side].monsters[l.equip.zone] ||
        ((n.spells[a] = null),
        n.gy.push(l.cardId),
        recordEvent(
          game,
          `${definition(game, l.cardId).name} is destroyed.`,
          "info",
        ));
    });
  }
}
function destroyMonster(game, t, n, l) {
  let a = game.players[t].monsters[n];
  if (!a) return;
  let u = definition(game, a.cardId);
  ((game.players[t].monsters[n] = null),
    game.players[t].gy.push(a.cardId),
    clearOrphanedEquipment(game),
    recordEvent(
      game,
      `${u.name} is sent to the Graveyard.`,
      l === "tribute" ? "info" : "bad",
    ),
    effectCue(game, "destroy", u.name, t),
    l !== "tribute" &&
      u.effect === "burn" &&
      !game.winner &&
      (damage(game, opponent(t), 500, `${u.name} burns.`), checkLife(game)));
}
function alliedCount(game, t, n) {
  return game.players[t].monsters.filter(
    (l) => l && !l.faceDown && definition(game, l.cardId).attribute === n,
  ).length;
}
function combatStats(game, t, n) {
  let l = game.players[t].monsters[n];
  if (!l) return { atk: 0, def: 0 };
  let a = definition(game, l.cardId),
    u = a.atk + l.atkBoost,
    i = a.def;
  if (!l.faceDown) {
    for (let c of game.players[t].monsters) {
      if (!c || c.faceDown) continue;
      let f = definition(game, c.cardId);
      f.effect === "aura" && f.attribute === a.attribute && (u += 300);
    }
    let o = game.players[t].field;
    if (o) {
      let c = definition(game, o.cardId);
      c.effect === "field" &&
        ((u += 300), c.attributes.includes(a.attribute) && (u += 300));
    }
    for (let c of game.players[t].spells) {
      if (!c || c.faceDown) continue;
      let f = definition(game, c.cardId);
      (f.effect === "mission" &&
        f.attribute === a.attribute &&
        alliedCount(game, t, a.attribute) >= 2 &&
        (u += 200),
        f.effect === "synergy" &&
          f.attributes.includes(a.attribute) &&
          (u += 400),
        f.effect === "equip" &&
          c.equip?.side === t &&
          c.equip.zone === n &&
          (u += 700));
    }
  }
  if (!l.faceDown) {
    const player = game.players[t],
      enemy = game.players[opponent(t)],
      units = player.monsters;
    switch (player.division) {
      case 2:
        if (alliedCount(game, t, a.attribute) >= 2) u += 200;
        break;
      case 3:
        u += l.xp || 0;
        break;
      case 5:
        u += player.sectors[n];
        i += player.sectors[n];
        break;
      case 7:
        u += Math.min(3, player.spells.filter(Boolean).length) * 100;
        break;
      case 8:
        if (Math.ceil(game.turnNumber / 2) % 2) u += 350;
        else i += 450;
        break;
      case 9:
        if (game.turn === t)
          u += 300 * (l.attacked ? l.momentum : player.attacks);
        break;
      case 10:
        i += 150 * enemy.monsters.filter(Boolean).length;
        if (
          enemy.monsters.filter(Boolean).length > units.filter(Boolean).length
        )
          u += 250;
        break;
      case 12:
        if (
          [units[n - 1], units[n + 1]].some((unit) => unit && !unit.faceDown)
        ) {
          u += 250;
          i += 250;
        }
        break;
      case 15:
        i += l.armor || 0;
        break;
      case 19:
        if (game.turnNumber >= 7) {
          u += 350;
          i += 350;
        }
        break;
    }
    if (
      enemy.division === 16 &&
      enemy.monsters.some(
        (unit) => unit && !unit.faceDown && unit.position === "defense",
      )
    )
      u -= 300;
  }
  return { atk: Math.max(0, u), def: i };
}
function activeSide(game) {
  return game.winner
    ? null
    : game.pending?.kind === "response"
      ? game.pending.responder
      : game.pending?.kind === "target" || game.pending?.kind === "discard"
        ? game.pending.actor
        : game.turn;
}
function actionBlock(game) {
  return game.winner
    ? "The duel is over."
    : game.pending
      ? "Resolve the current prompt first."
      : game.phase === "draw" || game.phase === "standby"
        ? "The phase is still resolving."
        : null;
}
function eligibleTraps(game, t, n, l) {
  if (l.kind !== "response") return [];
  let a = [];
  return (
    game.players[t].spells.forEach((u, i) => {
      if (!u?.faceDown || u.setTurn === game.turnNumber) return;
      let o = definition(game, u.cardId).effect;
      if (
        (n === "attack" &&
          (o === "negateAttack" || o === "mirror") &&
          a.push(i),
        n === "damage" && o === "barrier" && a.push(i),
        n === "summon" && o === "hole" && l.summon)
      ) {
        let c = game.players[l.summon.side].monsters[l.summon.zone];
        c &&
          definition(game, c.cardId).level <= 4 &&
          l.summon.side !== t &&
          a.push(i);
      }
      n === "spell" &&
        o === "negateSpell" &&
        game.players[t].lp >= 800 &&
        l.spell &&
        l.spell.side !== t &&
        a.push(i);
    }),
    a
  );
}
function openResponse(game, t, n, l) {
  let a = { kind: "response", responder: n, window: t, ...l };
  return eligibleTraps(game, n, t, a).length
    ? ((game.pending = a),
      recordEvent(game, `${game.players[n].name} can chain a Trap.`, "phase"),
      effectCue(game, "chain", "Chain", n),
      true)
    : false;
}
function searchDeck(game, t, n) {
  let l = game.players[t].deck,
    a = l.findIndex(
      (o) =>
        definition(game, o).kind === "monster" &&
        definition(game, o).attribute === n,
    );
  if (a < 0) {
    recordEvent(game, `No ${n} monster left in the Deck.`, "info");
    return;
  }
  let [u] = l.splice(a, 1);
  game.players[t].hand.push(u);
  let i = shuffle(l, randomStep(game));
  ((game.players[t].deck = i.items),
    (game.rng = i.rng),
    recordEvent(
      game,
      `${game.players[t].name} adds ${definition(game, u).name} to the hand.`,
      "good",
    ));
}
function monsterTargets(game, t) {
  let n = [];
  for (let l of ["you", "rival"])
    game.players[l].monsters.forEach((a, u) => {
      a && t(l, u, a) && n.push({ kind: "monster", side: l, zone: u });
    });
  return n;
}
function backRowTargets(game, t) {
  let n = opponent(t),
    l = [];
  return (
    game.players[n].spells.forEach((a, u) => {
      a && l.push({ kind: "spell", side: n, zone: u });
    }),
    game.players[n].field && l.push({ kind: "field", side: n }),
    l
  );
}
function promptTarget(game, t, n, l, a, u) {
  if (!a.length) {
    recordEvent(game, "No legal target.", "info");
    return;
  }
  if (a.length === 1 && !u) {
    resolveTarget(game, t, n, a[0]);
    return;
  }
  game.pending = {
    kind: "target",
    actor: t,
    purpose: n,
    sourceId: l,
    optional: u,
  };
}
function resolveTarget(game, t, n, l) {
  if (n === "destroySpell") {
    destroySpell(game, l);
    return;
  }
  if (l.kind === "gy" && n === "recover") {
    revive(game, t, l.cardId);
    return;
  }
  if (l.kind !== "monster") return;
  let a = game.players[l.side].monsters[l.zone];
  if (!a) return;
  let u = definition(game, a.cardId);
  if (n === "smite") {
    (destroyMonster(game, l.side, l.zone, "effect"), checkLife(game));
    return;
  }
  if (n === "bounce") {
    ((game.players[l.side].monsters[l.zone] = null),
      game.players[l.side].hand.push(a.cardId),
      clearOrphanedEquipment(game),
      recordEvent(game, `${u.name} returns to the hand.`, "info"));
    return;
  }
  if (n === "pump") {
    ((a.atkBoost += 1e3),
      recordEvent(game, `${u.name} gains 1000 ATK this turn.`, "good"));
    return;
  }
  if (n === "position") {
    ((a.faceDown = false),
      (a.position = "defense"),
      (a.changedTurn = game.turnNumber),
      recordEvent(game, `${u.name} is switched to Defense Position.`, "info"));
    return;
  }
  if (n === "equip") {
    equip(game, t, l);
    return;
  }
}
function destroySpell(game, t) {
  if (t.kind === "field") {
    let l = game.players[t.side].field;
    if (!l) return;
    ((game.players[t.side].field = null),
      game.players[t.side].gy.push(l.cardId),
      recordEvent(
        game,
        `${definition(game, l.cardId).name} is destroyed.`,
        "bad",
      ));
    return;
  }
  if (t.kind !== "spell") return;
  let n = game.players[t.side].spells[t.zone];
  n &&
    ((game.players[t.side].spells[t.zone] = null),
    game.players[t.side].gy.push(n.cardId),
    recordEvent(
      game,
      `${definition(game, n.cardId).name} is destroyed.`,
      "bad",
    ));
}
function revive(game, t, n) {
  let l = game.players[t].gy,
    a = l.lastIndexOf(n);
  if (a < 0) return;
  let u = definition(game, n);
  if (u.kind !== "monster" || u.level > 4) return;
  let i = game.players[t].monsters.findIndex((o) => !o);
  if (i < 0) {
    recordEvent(game, "No empty monster zone.", "info");
    return;
  }
  (l.splice(a, 1),
    (game.players[t].monsters[i] = {
      cardId: n,
      position: "attack",
      faceDown: false,
      summonedTurn: game.turnNumber,
      changedTurn: 0,
      attacked: false,
      shieldUsed: false,
      atkBoost: 0,
      ignited: false,
    }),
    recordEvent(
      game,
      `${u.name} is Special Summoned from the Graveyard.`,
      "good",
    ),
    onSummon(game, t, i),
    summonWindow(game, t, i));
}
function equip(game, t, n) {
  if (n.kind !== "monster" || n.side !== t) return;
  let l = game.lastAction.startsWith("equip:") ? game.lastAction.slice(6) : "";
  if (!l) return;
  let a = game.players[t].spells.findIndex((u) => !u);
  if (a < 0) {
    (game.players[t].gy.push(l),
      recordEvent(game, "No Spell zone for the Equip.", "info"));
    return;
  }
  ((game.players[t].spells[a] = {
    cardId: l,
    faceDown: false,
    setTurn: game.turnNumber,
    equip: { side: n.side, zone: n.zone },
  }),
    recordEvent(game, `${definition(game, l).name} equips.`, "good"),
    (game.lastAction = "equipped"));
}
function summonWindow(game, t, n) {
  if (game.winner) return;
  let l = game.players[t].monsters[n];
  !l ||
    l.faceDown ||
    openResponse(game, "summon", opponent(t), {
      summon: { side: t, zone: n },
    }) ||
    resolveSummon(game, t, n);
}
function resolveSummon(game, t, n) {
  if (game.winner) return;
  let l = game.players[t].monsters[n];
  if (!l || l.faceDown) return;
  let a = definition(game, l.cardId);
  if (a.effect === "draw") drawCard(game, t, "effect");
  else if (a.effect === "heal") heal(game, t, 700, a.name);
  else if (a.effect === "search") searchDeck(game, t, a.attribute);
  else if (a.effect === "destroySpell")
    promptTarget(game, t, "destroySpell", a.id, backRowTargets(game, t), false);
  else if (a.effect === "special") {
    if (!specialCandidates(game, t).length) return;
    ((game.lastAction = "special-ready"),
      (game.pending = {
        kind: "target",
        actor: t,
        purpose: "special",
        sourceId: a.id,
        optional: true,
      }));
  }
}
function specialCandidates(game, t) {
  return game.players[t].monsters.every(Boolean)
    ? []
    : game.players[t].hand.filter((n) => {
        let l = game.defs[n];
        return l?.kind === "monster" && l.level <= 4;
      });
}
function summonFromHand(game, t, n) {
  let l = game.players[t].hand.indexOf(n),
    a = game.players[t].monsters.findIndex((i) => !i),
    u = game.defs[n];
  l < 0 ||
    a < 0 ||
    !u ||
    u.kind !== "monster" ||
    u.level > 4 ||
    (game.players[t].hand.splice(l, 1),
    (game.players[t].monsters[a] = {
      cardId: n,
      position: "attack",
      faceDown: false,
      summonedTurn: game.turnNumber,
      changedTurn: 0,
      attacked: false,
      shieldUsed: false,
      atkBoost: 0,
      ignited: false,
    }),
    recordEvent(game, `${u.name} is Special Summoned.`, "good"),
    effectCue(game, "summon", u.name, t),
    onSummon(game, t, a),
    summonWindow(game, t, a));
}
function resetMonsters(game, t) {
  for (let n of game.players[t].monsters)
    n &&
      ((n.attacked = false),
      (n.atkBoost = 0),
      (n.shieldUsed = false),
      (n.ignited = false));
}
function nextTurn(game) {
  for (const player of Object.values(game.players)) {
    player.spellCount = 0;
    player.converted = false;
    player.attacks = 0;
    for (const unit of player.monsters) if (unit) unit.shieldUsed = false;
  }
  (resetMonsters(game, game.turn),
    (game.turn = opponent(game.turn)),
    (game.turnNumber += 1),
    (game.players[game.turn].normalUsed = false),
    (game.phase = "draw"),
    (game.pending = null),
    recordEvent(
      game,
      `Draw Phase \u2014 ${game.players[game.turn].name}.`,
      "phase",
    ),
    effectCue(game, "phase", "Draw Phase", game.turn));
}
function standby(game) {
  ((game.phase = "standby"),
    recordEvent(game, "Standby Phase.", "phase"),
    effectCue(game, "phase", "Standby Phase", game.turn));
  const player = game.players[game.turn];
  if (player.division === 6 && player.lp < game.players[opponent(game.turn)].lp)
    heal(game, game.turn, 450, powers[6].name);
  if (player.division === 13)
    heal(
      game,
      game.turn,
      150 * player.monsters.filter(Boolean).length + (player.field ? 300 : 0),
      powers[13].name,
    );
  for (let t of game.players[game.turn].spells) {
    if (!t || t.faceDown) continue;
    let n = definition(game, t.cardId);
    n.effect === "mission" && heal(game, game.turn, 400, n.name);
  }
}
function mainPhase(game, t) {
  ((game.phase = t),
    recordEvent(
      game,
      t === "main1" ? "Main Phase 1." : "Main Phase 2.",
      "phase",
    ),
    effectCue(
      game,
      "phase",
      t === "main1" ? "Main Phase" : "Main Phase 2",
      game.turn,
    ));
}
function battlePhase(game) {
  if (game.turnNumber === 1 && game.turn === game.firstPlayer) {
    (recordEvent(game, "The first turn has no Battle Phase.", "phase"),
      endPhase(game));
    return;
  }
  ((game.phase = "battle"),
    recordEvent(game, "Battle Phase.", "phase"),
    effectCue(game, "phase", "Battle Phase", game.turn));
}
function endPhase(game) {
  if (
    ((game.phase = "end"),
    recordEvent(game, "End Phase.", "phase"),
    effectCue(game, "phase", "End Phase", game.turn),
    game.players[game.turn].hand.length > 6)
  ) {
    ((game.pending = { kind: "discard", actor: game.turn }),
      recordEvent(
        game,
        `${game.players[game.turn].name} must discard to 6.`,
        "phase",
      ));
    return;
  }
  nextTurn(game);
}
function battleForecast(game, t, n, l) {
  let a = game.players[t].monsters[n];
  if (!a || a.faceDown || a.position !== "attack") return null;
  let u = combatStats(game, t, n).atk;
  if (l === "direct")
    return game.players[opponent(t)].monsters.some(Boolean)
      ? null
      : {
          attackerSide: t,
          attackerZone: n,
          target: l,
          amountTo: opponent(t),
          amount: u,
          destroyAttacker: false,
          destroyDefender: false,
          note: `Direct attack for ${u}.`,
        };
  let i = opponent(t),
    o = game.players[i].monsters[l];
  if (!o) return null;
  if (o.faceDown)
    return {
      attackerSide: t,
      attackerZone: n,
      target: l,
      amountTo: null,
      amount: 0,
      destroyAttacker: false,
      destroyDefender: false,
      note: "Face-down defense. It flips before damage.",
    };
  let c = combatStats(game, i, l),
    f = definition(game, o.cardId).name;
  return o.position === "defense"
    ? u > c.def
      ? {
          attackerSide: t,
          attackerZone: n,
          target: l,
          amountTo: null,
          amount: 0,
          destroyAttacker: false,
          destroyDefender: true,
          note: `${u} vs ${f} DEF ${c.def}. Destroyed. No battle damage.`,
        }
      : u < c.def
        ? {
            attackerSide: t,
            attackerZone: n,
            target: l,
            amountTo: t,
            amount: c.def - u,
            destroyAttacker: false,
            destroyDefender: false,
            note: `${u} crashes into DEF ${c.def}. You take ${c.def - u}.`,
          }
        : {
            attackerSide: t,
            attackerZone: n,
            target: l,
            amountTo: null,
            amount: 0,
            destroyAttacker: false,
            destroyDefender: false,
            note: `${u} equals DEF ${c.def}. Nothing is destroyed.`,
          }
    : u > c.atk
      ? {
          attackerSide: t,
          attackerZone: n,
          target: l,
          amountTo: i,
          amount: u - c.atk,
          destroyAttacker: false,
          destroyDefender: true,
          note: `${u} beats ${f} (${c.atk}). Damage ${u - c.atk}.`,
        }
      : u < c.atk
        ? {
            attackerSide: t,
            attackerZone: n,
            target: l,
            amountTo: t,
            amount: c.atk - u,
            destroyAttacker: true,
            destroyDefender: false,
            note: `${f} (${c.atk}) is stronger. You take ${c.atk - u}.`,
          }
        : {
            attackerSide: t,
            attackerZone: n,
            target: l,
            amountTo: null,
            amount: 0,
            destroyAttacker: true,
            destroyDefender: true,
            note: `Both are ${u}. Both monsters are destroyed.`,
          };
}
function hasShield(game, t, n) {
  let l = game.players[t].monsters[n];
  return !l || l.faceDown || l.shieldUsed
    ? false
    : definition(game, l.cardId).effect === "shield";
}
function applyBattle(game, t) {
  if (game.winner) return;
  let n = game.players[t.attackerSide].monsters[t.attackerZone];
  if (!n) return;
  if (
    (t.destroyAttacker &&
      hasShield(game, t.attackerSide, t.attackerZone) &&
      ((n.shieldUsed = true),
      (t.destroyAttacker = false),
      recordEvent(
        game,
        `${definition(game, n.cardId).name} is not destroyed by battle.`,
        "good",
      )),
    typeof t.target == "number")
  ) {
    let a = opponent(t.attackerSide);
    if (t.destroyDefender && hasShield(game, a, t.target)) {
      let u = game.players[a].monsters[t.target];
      (u && (u.shieldUsed = true),
        (t.destroyDefender = false),
        recordEvent(
          game,
          "Shield holds \u2014 not destroyed by battle.",
          "good",
        ));
    }
  }
  (recordEvent(game, t.note, "info"),
    t.amountTo &&
      t.amount > 0 &&
      damage(game, t.amountTo, t.amount, "Battle damage."),
    t.destroyDefender &&
      typeof t.target == "number" &&
      destroyMonster(game, opponent(t.attackerSide), t.target, "battle"),
    t.destroyAttacker &&
      destroyMonster(game, t.attackerSide, t.attackerZone, "battle"));
  checkLife(game);
  if (!game.winner) onBattle(game, t);
  let l =
    t.amount > 0
      ? "damage"
      : t.destroyAttacker || t.destroyDefender
        ? "destroy"
        : "attack";
  (effectCue(game, l, t.note, t.amountTo ?? t.attackerSide, t.amount, {
    zone: t.attackerZone,
    target: t.target,
  }),
    checkLife(game));
}
function resolveAttack(game, t) {
  if (game.winner) return;
  if (typeof t.target == "number") {
    let l = opponent(t.attackerSide),
      a = game.players[l].monsters[t.target];
    if (!a) return;
    if (a.faceDown) {
      a.faceDown = false;
      let u = definition(game, a.cardId);
      if (
        (recordEvent(game, `${u.name} flips face-up.`, "phase"),
        u.effect === "flipDestroy")
      ) {
        (recordEvent(game, `${u.name} destroys the attacker.`, "bad"),
          destroyMonster(game, t.attackerSide, t.attackerZone, "effect"),
          checkLife(game));
        return;
      }
      u.effect === "flipDraw" && drawCard(game, l, "effect");
    }
  }
  if (
    !game.players[t.attackerSide].monsters[t.attackerZone] ||
    (typeof t.target == "number" &&
      !game.players[opponent(t.attackerSide)].monsters[t.target])
  )
    return;
  let n = battleForecast(game, t.attackerSide, t.attackerZone, t.target);
  n &&
    ((n.amountTo &&
      n.amount > 0 &&
      openResponse(game, "damage", n.amountTo, { damage: n, attack: t })) ||
      applyBattle(game, n));
}
function finishSpell(game, t) {
  resolveSpell(game, t);
  if (!game.winner) onSpell(game, t.side);
}
function resolveSpell(game, t) {
  if (game.winner) return;
  let n = definition(game, t.cardId),
    l = t.side;
  if ((recordEvent(game, `${n.name} resolves.`, "good"), n.kind === "field")) {
    let u = game.players[l].field;
    (u &&
      (game.players[l].gy.push(u.cardId),
      recordEvent(
        game,
        `${definition(game, u.cardId).name} is replaced.`,
        "info",
      )),
      (game.players[l].field = {
        cardId: t.cardId,
        faceDown: false,
        setTurn: game.turnNumber,
        equip: null,
      }));
    return;
  }
  if (n.kind === "continuous") {
    let u = game.players[l].spells.findIndex((i) => !i);
    if (u < 0) {
      (game.players[l].gy.push(t.cardId),
        recordEvent(
          game,
          "No room \u2014 the Continuous Spell is sent to the Graveyard.",
          "info",
        ));
      return;
    }
    game.players[l].spells[u] = {
      cardId: t.cardId,
      faceDown: false,
      setTurn: game.turnNumber,
      equip: null,
    };
    return;
  }
  if (n.effect === "equip") {
    ((game.lastAction = `equip:${t.cardId}`),
      t.target ? equip(game, l, t.target) : game.players[l].gy.push(t.cardId));
    return;
  }
  let a = () => game.players[l].gy.push(t.cardId);
  if (n.effect === "bolt") (damage(game, opponent(l), 800, n.name), a());
  else if (n.effect === "healSpell") (heal(game, l, 1e3, n.name), a());
  else if (n.effect === "draw1") (drawCard(game, l, "effect"), a());
  else if (n.effect === "draw2")
    (drawCard(game, l, "effect"),
      game.winner || drawCard(game, l, "effect"),
      a());
  else if (n.effect === "wipe") {
    let u = 0;
    for (let i = 0; i < zoneCount; i += 1)
      game.players[opponent(l)].monsters[i] &&
        (destroyMonster(game, opponent(l), i, "effect"), (u += 1));
    (u && damage(game, opponent(l), u * 300, n.name), a());
  } else t.target ? (a(), resolveTarget(game, l, n.effect, t.target)) : a();
  checkLife(game);
}
function legalTargets(game, t, n) {
  return n === "smite"
    ? monsterTargets(game, () => true)
    : n === "bounce"
      ? monsterTargets(game, () => true)
      : n === "pump" || n === "equip"
        ? monsterTargets(game, (l, a, u) => l === t && !u.faceDown)
        : n === "position"
          ? monsterTargets(
              game,
              (l, a, u) => l !== t && !u.faceDown && u.position === "attack",
            )
          : n === "recover"
            ? game.players[t].monsters.every(Boolean)
              ? []
              : game.players[t].gy
                  .filter(
                    (l) =>
                      definition(game, l).kind === "monster" &&
                      definition(game, l).level <= 4,
                  )
                  .filter((l, a, u) => u.indexOf(l) === a)
                  .map((l) => ({ kind: "gy", side: t, cardId: l }))
            : n === "destroySpell"
              ? backRowTargets(game, t)
              : [];
}
function requiresTarget(e) {
  return [
    "smite",
    "bounce",
    "pump",
    "equip",
    "position",
    "recover",
    "destroySpell",
  ].includes(e);
}
function activateSpell(game, t, n, l, a, u) {
  let i = definition(game, n),
    o = {
      side: t,
      cardId: n,
      effect: i.effect,
      target: u,
      from: l,
      setZone: a,
    };
  (recordEvent(game, `${game.players[t].name} activates ${i.name}.`, "phase"),
    effectCue(game, "chain", i.name, t),
    !(
      i.kind !== "trap" &&
      openResponse(game, "spell", opponent(t), { spell: o })
    ) && finishSpell(game, o));
}
function invalidReason(game, t) {
  if (game.winner) return "The duel is over.";
  if (!t) return "Missing action.";
  if (t.type === "concede")
    return ["you", "rival"].includes(t.side) ? null : "Invalid player.";
  const zoneOk = (zone) =>
    Number.isInteger(zone) && zone >= 0 && zone < zoneCount;
  if (
    [
      "normalSummon",
      "setSpell",
      "activateSet",
      "declareAttack",
      "changePosition",
      "ignite",
    ].includes(t.type) &&
    !zoneOk(t.zone)
  )
    return "Invalid zone.";
  if (t.type === "declareAttack" && t.target !== "direct" && !zoneOk(t.target))
    return "Invalid target zone.";
  if (
    t.type === "normalSummon" &&
    (!Array.isArray(t.tributes) ||
      !t.tributes.every(zoneOk) ||
      !["atk", "def", "set"].includes(t.mode))
  )
    return "Invalid summon.";
  if (
    ["normalSummon", "activateSpell", "setSpell", "discard"].includes(t.type) &&
    !Number.isInteger(t.handIndex)
  )
    return "Invalid hand index.";
  if (t.type === "pass")
    return game.pending?.kind === "response" ? null : "Nothing to pass.";
  if (t.type === "activateResponse")
    return game.pending?.kind !== "response"
      ? "No chain is open."
      : eligibleTraps(
            game,
            game.pending.responder,
            game.pending.window,
            game.pending,
          ).includes(t.zone)
        ? null
        : "That Trap cannot chain.";
  if (t.type === "discard")
    return game.pending?.kind !== "discard"
      ? "No discard required."
      : game.players[game.pending.actor].hand[t.handIndex]
        ? null
        : "No such card.";
  if (t.type === "skipOptional")
    return game.pending?.kind === "target" && game.pending.optional
      ? null
      : "Nothing to skip.";
  if (t.type === "chooseTarget")
    return game.pending?.kind !== "target"
      ? "No target is needed."
      : game.pending.purpose === "special"
        ? t.target?.kind !== "gy" ||
          t.target.side !== game.pending.actor ||
          !specialCandidates(game, game.pending.actor).includes(t.target.cardId)
          ? "Choose a monster in hand."
          : null
        : legalTargets(game, game.pending.actor, game.pending.purpose).some(
              (i) => JSON.stringify(i) === JSON.stringify(t.target),
            )
          ? null
          : "Illegal target.";
  if (t.type === "proceed")
    return game.pending ? "Resolve the prompt first." : null;
  let n = actionBlock(game);
  if (n) return n;
  let l = game.turn;
  if (t.type === "normalSummon") {
    if (game.phase !== "main1" && game.phase !== "main2")
      return "Summon during a Main Phase.";
    if (game.players[l].normalUsed)
      return "You already Normal Summoned this turn.";
    let a = game.players[l].hand[t.handIndex];
    if (!a) return "That card is not in hand.";
    let u = definition(game, a);
    if (u.kind !== "monster") return "Only monsters can be Normal Summoned.";
    let i = u.level >= 7 ? 2 : u.level >= 5 ? 1 : 0;
    if (t.tributes.length !== i)
      return i
        ? `Tribute ${i} monster${i > 1 ? "s" : ""}.`
        : "No tribute needed.";
    if (new Set(t.tributes).size !== t.tributes.length)
      return "Choose different tributes.";
    for (let c of t.tributes)
      if (!game.players[l].monsters[c]) return "Tribute an occupied zone.";
    return game.players[l].monsters[t.zone] && !t.tributes.includes(t.zone)
      ? "That zone is full."
      : t.zone < 0 || t.zone >= zoneCount
        ? "Pick a monster zone."
        : null;
  }
  if (t.type === "setSpell") {
    if (game.phase !== "main1" && game.phase !== "main2")
      return "Set during a Main Phase.";
    let a = game.players[l].hand[t.handIndex];
    if (!a) return "That card is not in hand.";
    let u = definition(game, a);
    return u.kind === "monster" || u.kind === "field"
      ? "That card is not set in a Spell zone."
      : game.players[l].spells[t.zone]
        ? "That Spell zone is full."
        : null;
  }
  if (t.type === "activateSpell" || t.type === "activateSet") {
    if (game.phase !== "main1" && game.phase !== "main2")
      return "Activate Spells in a Main Phase.";
    let a;
    if (t.type === "activateSpell") {
      let u = game.players[l].hand[t.handIndex];
      if (!u) return "That card is not in hand.";
      a = definition(game, u);
    } else {
      let u = game.players[l].spells[t.zone];
      if (!u?.faceDown) return "No set card there.";
      if (u.setTurn === game.turnNumber)
        return "You cannot activate a card the turn it was Set.";
      if (((a = definition(game, u.cardId)), a.kind === "trap"))
        return "Traps activate in response, not on command.";
    }
    if (a.kind === "monster" || a.kind === "trap")
      return "That is not a Spell you can cast now.";
    if (
      t.type === "activateSpell" &&
      (a.kind === "continuous" || a.kind === "equip") &&
      game.players[l].spells.every(Boolean)
    )
      return "No empty Spell & Trap zone.";
    if (requiresTarget(a.effect)) {
      let u = legalTargets(game, l, a.effect);
      if (!u.length) return "No legal target.";
      if (!t.target) return "Choose a target.";
      if (!u.some((i) => JSON.stringify(i) === JSON.stringify(t.target)))
        return "Illegal target.";
    }
    return null;
  }
  if (t.type === "changePosition") {
    if (game.phase !== "main1" && game.phase !== "main2")
      return "Change position in a Main Phase.";
    let a = game.players[l].monsters[t.zone];
    return a
      ? a.summonedTurn === game.turnNumber
        ? "It cannot change position the turn it was Summoned."
        : a.changedTurn === game.turnNumber
          ? "It already changed position this turn."
          : a.attacked
            ? "It already attacked."
            : null
      : "No monster there.";
  }
  if (t.type === "ignite") {
    if (game.phase !== "main1" && game.phase !== "main2")
      return "Use effects in a Main Phase.";
    let a = game.players[l].monsters[t.zone];
    if (!a || a.faceDown) return "Choose a face-up monster.";
    if (a.ignited) return "Already used this turn.";
    let u = definition(game, a.cardId);
    if (u.effect !== "boost" && u.effect !== "position")
      return "No ignition effect.";
    if (u.effect === "position") {
      let i = legalTargets(game, l, "position");
      if (!i.length) return "No attack-position monster to switch.";
      if (
        !t.target ||
        !i.some((o) => JSON.stringify(o) === JSON.stringify(t.target))
      )
        return "Choose a target.";
    }
    return null;
  }
  if (t.type === "declareAttack") {
    if (game.phase !== "battle") return "Attack during the Battle Phase.";
    if (game.turnNumber === 1 && game.turn === game.firstPlayer)
      return "No attacks on the first turn.";
    let a = game.players[l].monsters[t.zone];
    if (!a || a.faceDown || a.position !== "attack")
      return "Only face-up Attack Position monsters can attack.";
    if (a.attacked) return "That monster already attacked.";
    if (a.summonedTurn === game.turnNumber)
      return "A monster cannot attack the turn it was Summoned.";
    if (a.changedTurn === game.turnNumber && game.players[l].division !== 18)
      return "A position change prevents an attack this turn.";
    let u = battleForecast(game, l, t.zone, t.target);
    return u ? null : "Illegal attack.";
  }
  return "Unknown action.";
}
function applyAction(game, t) {
  if (((game.lastAction = t.type), t.type === "proceed")) {
    if (game.phase === "draw") {
      (game.turnNumber === 1 && game.turn === game.firstPlayer
        ? recordEvent(game, "The first player does not draw.", "info")
        : drawCard(game, game.turn, "turn"),
        game.winner || standby(game));
      return;
    }
    if (game.phase === "standby") {
      mainPhase(game, "main1");
      return;
    }
    if (game.phase === "main1") {
      battlePhase(game);
      return;
    }
    if (game.phase === "battle") {
      mainPhase(game, "main2");
      return;
    }
    if (game.phase === "main2" || game.phase === "end") {
      endPhase(game);
      return;
    }
  }
  if (t.type === "pass" && game.pending?.kind === "response") {
    let n = game.pending;
    ((game.pending = null),
      recordEvent(
        game,
        `${game.players[n.responder].name} passes priority.`,
        "info",
      ),
      n.window === "attack" && n.attack
        ? resolveAttack(game, n.attack)
        : n.window === "damage" && n.damage
          ? applyBattle(game, n.damage)
          : n.window === "summon" && n.summon
            ? resolveSummon(game, n.summon.side, n.summon.zone)
            : n.window === "spell" && n.spell && finishSpell(game, n.spell));
    return;
  }
  if (t.type === "activateResponse" && game.pending?.kind === "response") {
    let n = game.pending,
      l = game.players[n.responder].spells[t.zone];
    if (!l) return;
    let a = definition(game, l.cardId);
    if (
      ((game.players[n.responder].spells[t.zone] = null),
      game.players[n.responder].gy.push(l.cardId),
      recordEvent(game, `${a.name} hits the chain.`, "phase"),
      effectCue(game, "chain", a.name, n.responder),
      (game.pending = null),
      a.effect === "negateAttack")
    ) {
      recordEvent(game, "The attack is negated.", "good");
      return;
    }
    if (a.effect === "mirror" && n.attack) {
      (destroyMonster(
        game,
        n.attack.attackerSide,
        n.attack.attackerZone,
        "effect",
      ),
        recordEvent(
          game,
          "The attacker is destroyed. No battle damage.",
          "bad",
        ),
        checkLife(game));
      return;
    }
    if (a.effect === "hole" && n.summon) {
      (destroyMonster(game, n.summon.side, n.summon.zone, "effect"),
        recordEvent(
          game,
          "The Summon is answered. Its effect does not resolve.",
          "bad",
        ),
        checkLife(game));
      return;
    }
    if (a.effect === "barrier" && n.damage) {
      (heal(game, n.responder, 500, a.name),
        (n.damage.amount = 0),
        (n.damage.amountTo = null),
        (n.damage.note = `${n.damage.note} A barrier erases the damage.`),
        applyBattle(game, n.damage));
      return;
    }
    a.effect === "negateSpell" &&
      n.spell &&
      (damage(game, n.responder, 800, "Paid to negate."),
      game.players[n.spell.side].gy.push(n.spell.cardId),
      recordEvent(
        game,
        `${definition(game, n.spell.cardId).name} is negated and destroyed.`,
        "bad",
      ),
      checkLife(game));
    return;
  }
  if (t.type === "discard" && game.pending?.kind === "discard") {
    let n = game.pending.actor,
      [l] = game.players[n].hand.splice(t.handIndex, 1);
    if (
      (l &&
        (game.players[n].gy.push(l),
        recordEvent(
          game,
          `${game.players[n].name} discards ${definition(game, l).name}.`,
          "info",
        )),
      game.players[n].hand.length > 6)
    )
      return;
    ((game.pending = null), nextTurn(game));
    return;
  }
  if (t.type === "skipOptional" && game.pending?.kind === "target") {
    (recordEvent(game, "The optional effect is skipped.", "info"),
      (game.pending = null));
    return;
  }
  if (t.type === "chooseTarget" && game.pending?.kind === "target") {
    let n = game.pending;
    if (((game.pending = null), n.purpose === "special")) {
      summonFromHand(game, n.actor, t.target.cardId);
      return;
    }
    if (n.purpose === "destroySpell") {
      destroySpell(game, t.target);
      return;
    }
    (resolveTarget(game, n.actor, n.purpose, t.target), checkLife(game));
    return;
  }
  if (t.type === "normalSummon") {
    let n = game.turn,
      l = game.players[n].hand[t.handIndex],
      a = definition(game, l),
      u = t.tributes.map((o) => game.players[n].monsters[o].cardId);
    for (let o of [...t.tributes].sort((c, f) => f - c))
      destroyMonster(game, n, o, "tribute");
    (u.length &&
      recordEvent(
        game,
        `Tributed ${u.map((o) => definition(game, o).name).join(" and ")}.`,
        "info",
      ),
      game.players[n].hand.splice(t.handIndex, 1));
    let i = t.mode === "set";
    ((game.players[n].monsters[t.zone] = {
      cardId: l,
      position: i || t.mode === "def" ? "defense" : "attack",
      faceDown: i,
      summonedTurn: game.turnNumber,
      changedTurn: 0,
      attacked: false,
      shieldUsed: false,
      atkBoost: 0,
      ignited: false,
    }),
      (game.players[n].normalUsed = true),
      recordEvent(
        game,
        i
          ? `${game.players[n].name} sets a monster.`
          : `${a.name} is Normal Summoned in ${t.mode === "atk" ? "Attack" : "Defense"} Position.`,
        "good",
      ),
      effectCue(game, i ? "set" : "summon", i ? "Set" : a.name, n, void 0, {
        zone: t.zone,
      }),
      onSummon(game, n, t.zone, u.length),
      i || summonWindow(game, n, t.zone));
    return;
  }
  if (t.type === "setSpell") {
    let n = game.turn,
      [l] = game.players[n].hand.splice(t.handIndex, 1);
    ((game.players[n].spells[t.zone] = {
      cardId: l,
      faceDown: true,
      setTurn: game.turnNumber,
      equip: null,
    }),
      recordEvent(game, `${game.players[n].name} Sets a card.`, "info"),
      effectCue(game, "set", "Set", n));
    return;
  }
  if (t.type === "activateSpell") {
    let n = game.turn,
      [l] = game.players[n].hand.splice(t.handIndex, 1);
    activateSpell(game, n, l, "hand", void 0, t.target);
    return;
  }
  if (t.type === "activateSet") {
    let n = game.turn,
      l = game.players[n].spells[t.zone];
    ((game.players[n].spells[t.zone] = null),
      activateSpell(game, n, l.cardId, "set", t.zone, t.target));
    return;
  }
  if (t.type === "changePosition") {
    let n = game.players[game.turn].monsters[t.zone],
      l = definition(game, n.cardId);
    if (((n.changedTurn = game.turnNumber), n.faceDown)) {
      ((n.faceDown = false),
        (n.position = "attack"),
        recordEvent(game, `${l.name} Flip Summons.`, "good"),
        l.effect === "flipDraw" && drawCard(game, game.turn, "effect"),
        l.effect === "flipDestroy" &&
          recordEvent(
            game,
            "That flip effect only answers an attack.",
            "info",
          ));
      return;
    }
    ((n.position = n.position === "attack" ? "defense" : "attack"),
      recordEvent(
        game,
        `${l.name} changes to ${n.position === "attack" ? "Attack" : "Defense"} Position.`,
        "info",
      ));
    return;
  }
  if (t.type === "ignite") {
    let n = game.players[game.turn].monsters[t.zone],
      l = definition(game, n.cardId);
    if (((n.ignited = true), l.effect === "boost")) {
      ((n.atkBoost += 500),
        recordEvent(game, `${l.name} gains 500 ATK.`, "good"));
      return;
    }
    l.effect === "position" &&
      t.target &&
      resolveTarget(game, game.turn, "position", t.target);
    return;
  }
  if (t.type === "declareAttack") {
    let n = game.turn,
      l = game.players[n].monsters[t.zone];
    l.attacked = true;
    l.momentum = game.players[n].attacks++;
    let a = { attackerSide: n, attackerZone: t.zone, target: t.target };
    if (
      (recordEvent(
        game,
        `${definition(game, l.cardId).name} declares an attack.`,
        "phase",
      ),
      effectCue(game, "attack", definition(game, l.cardId).name, n, void 0, {
        zone: t.zone,
        target: t.target,
      }),
      openResponse(game, "attack", opponent(n), { attack: a }))
    )
      return;
    resolveAttack(game, a);
    return;
  }
  t.type === "concede" &&
    ((game.winner = opponent(t.side)),
    (game.winReason = `${game.players[t.side].name} surrenders.`),
    recordEvent(game, game.winReason, "bad"));
}
function reduceDuel(game, t) {
  if (invalidReason(game, t)) return game;
  // Definitions are immutable, so history snapshots can share the heavy catalog.
  const l = structuredClone({ ...game, defs: null });
  l.defs = game.defs;
  l.seq += 1;
  applyAction(l, structuredClone(t));
  if (
    t.type === "activateResponse" &&
    !l.winner &&
    game.players[game.pending.responder].division === 20
  ) {
    damage(l, opponent(game.pending.responder), 300, powers[20].name);
    checkLife(l);
  }
  return l;
}
function openMonsterZones(game, t, n = []) {
  let l = [];
  for (let a = 0; a < zoneCount; a += 1)
    (!game.players[t].monsters[a] || n.includes(a)) && l.push(a);
  return l;
}
function handSpell(game, t) {
  if (actionBlock(game)) return null;
  let n = game.players[game.turn].hand[t];
  if (!n) return null;
  let l = definition(game, n);
  if (l.kind === "monster" || l.kind === "trap") return null;
  let a = requiresTarget(l.effect)
    ? legalTargets(game, game.turn, l.effect)
    : [];
  return { card: l, targets: a, needs: requiresTarget(l.effect) };
}
function setSpell(game, t) {
  if (game.pending || (game.phase !== "main1" && game.phase !== "main2"))
    return null;
  let n = game.players[game.turn].spells[t];
  if (!n?.faceDown || n.setTurn === game.turnNumber) return null;
  let l = definition(game, n.cardId);
  if (l.kind === "trap" || l.kind === "monster") return null;
  let a = requiresTarget(l.effect)
    ? legalTargets(game, game.turn, l.effect)
    : [];
  return { card: l, targets: a, needs: requiresTarget(l.effect) };
}
function openSpellZones(game, t) {
  let n = [];
  return (
    game.players[t].spells.forEach((l, a) => {
      l || n.push(a);
    }),
    n
  );
}
function usableSetZones(game, t) {
  if (
    game.pending ||
    (game.phase !== "main1" && game.phase !== "main2") ||
    game.turn !== t
  )
    return [];
  let n = [];
  return (
    game.players[t].spells.forEach((l, a) => {
      !l?.faceDown ||
        l.setTurn === game.turnNumber ||
        definition(game, l.cardId).kind === "trap" ||
        n.push(a);
    }),
    n
  );
}
function attacks(game, t) {
  if (game.pending || game.phase !== "battle" || game.turn !== t) return [];
  if (game.turnNumber === 1 && t === game.firstPlayer) return [];
  let n = [];
  return (
    game.players[t].monsters.forEach((l, a) => {
      if (
        !l ||
        l.faceDown ||
        l.position !== "attack" ||
        l.attacked ||
        l.summonedTurn === game.turnNumber ||
        (l.changedTurn === game.turnNumber && game.players[t].division !== 18)
      )
        return;
      let u = game.players[opponent(t)].monsters;
      if (!u.some(Boolean)) {
        let i = battleForecast(game, t, a, "direct");
        i && n.push({ zone: a, target: "direct", note: i.note });
        return;
      }
      u.forEach((i, o) => {
        if (!i) return;
        let c = battleForecast(game, t, a, o);
        c && n.push({ zone: a, target: o, note: c.note });
      });
    }),
    n
  );
}
function canReposition(game, t) {
  if (
    game.pending ||
    game.turn !== t ||
    (game.phase !== "main1" && game.phase !== "main2")
  )
    return [];
  let n = [];
  return (
    game.players[t].monsters.forEach((l, a) => {
      !l ||
        l.summonedTurn === game.turnNumber ||
        l.changedTurn === game.turnNumber ||
        l.attacked ||
        n.push(a);
    }),
    n
  );
}
function ignitions(game, t) {
  if (
    game.pending ||
    game.turn !== t ||
    (game.phase !== "main1" && game.phase !== "main2")
  )
    return [];
  let n = [];
  return (
    game.players[t].monsters.forEach((l, a) => {
      if (!l || l.faceDown || l.ignited) return;
      let u = definition(game, l.cardId);
      if (
        (u.effect === "boost" && n.push({ zone: a, targets: [] }),
        u.effect === "position")
      ) {
        let i = legalTargets(game, t, "position");
        i.length && n.push({ zone: a, targets: i });
      }
    }),
    n
  );
}
function pendingTargets(game) {
  return game.pending?.kind !== "target"
    ? []
    : game.pending.purpose === "special"
      ? specialCandidates(game, game.pending.actor).map((t) => ({
          kind: "gy",
          side:
            game.pending && game.pending.kind === "target"
              ? game.pending.actor
              : "you",
          cardId: t,
        }))
      : legalTargets(game, game.pending.actor, game.pending.purpose);
}
function availableResponses(game) {
  return game.pending?.kind !== "response"
    ? []
    : eligibleTraps(
        game,
        game.pending.responder,
        game.pending.window,
        game.pending,
      );
}
function phaseName(e) {
  switch (e) {
    case "draw":
      return "Draw";
    case "standby":
      return "Standby";
    case "main1":
      return "Main 1";
    case "battle":
      return "Battle";
    case "main2":
      return "Main 2";
    case "end":
      return "End";
    default:
      return e;
  }
}
function retentionScore(e) {
  return e.kind === "monster"
    ? e.atk + e.level * 80 + (e.vanilla ? 0 : 180)
    : e.effect === "wipe" || e.effect === "draw2"
      ? 2200
      : e.kind === "trap"
        ? 900
        : e.kind === "field"
          ? 1100
          : 600;
}
function planDiscard(game, t) {
  let n = 0,
    l = 1 / 0;
  return (
    game.players[t].hand.forEach((a, u) => {
      let i = retentionScore(definition(game, a));
      i < l && ((l = i), (n = u));
    }),
    n
  );
}
function occupiedZones(game, t) {
  let n = [];
  return (
    game.players[t].monsters.forEach((l, a) => {
      l && n.push(a);
    }),
    n
  );
}
function planSummon(game, side) {
  let t = side;
  if (game.players[side].normalUsed) return null;
  let n = null;
  for (let l = 0; l < game.players[side].hand.length; l += 1) {
    let a = game.players[side].hand[l],
      u = definition(game, a);
    if (u.kind !== "monster") continue;
    let i = u.level >= 7 ? 2 : u.level >= 5 ? 1 : 0,
      o = occupiedZones(game, t)
        .map((p) => ({ zone: p, atk: combatStats(game, t, p).atk }))
        .sort((p, s) => p.atk - s.atk);
    if (o.length < i) continue;
    let c = o.slice(0, i),
      f = c.reduce((p, s) => p + s.atk, 0);
    if (
      game.aiLevel === 2 &&
      i > 0 &&
      game.phase === "main1" &&
      c.some((x) => game.players[t].monsters[x.zone].position === "attack")
    )
      continue;
    if (i && u.atk < f + (game.aiLevel === 1 ? 500 : -200)) continue;
    let r = openMonsterZones(
      game,
      t,
      c.map((p) => p.zone),
    );
    if (!r.length) continue;
    let g = r[0];
    if (game.players[t].division === 5)
      g = r.sort(
        (a, b) => game.players[t].sectors[b] - game.players[t].sectors[a],
      )[0];
    if (game.players[t].division === 12)
      g =
        r.find((zone) =>
          [-1, 1].some((offset) => game.players[t].monsters[zone + offset]),
        ) ?? g;
    let m = c.map((p) => p.zone),
      b =
        (u.effect === "flipDestroy" || u.effect === "flipDraw") &&
        game.players[opponent(side)].monsters.some(Boolean)
          ? "set"
          : game.competitive &&
              [10, 16].includes(game.players[t].division) &&
              u.def > u.atk
            ? "def"
            : "atk",
      E = { type: "normalSummon", handIndex: l, mode: b, tributes: m, zone: g },
      x =
        (b === "set" ? 1400 : u.atk) -
        f +
        (game.aiLevel === 2
          ? ({
              special: 650,
              draw: 500,
              search: 450,
              shield: 300,
              heal: 250,
              destroySpell: 300,
            }[u.effect] ?? 0)
          : 0);
    (!n || x > n.score) && (n = { action: E, score: x });
  }
  return n && n.score > 400 ? n.action : null;
}
function targetValue(game, t) {
  if (t.kind === "monster") {
    let n = game.players[t.side].monsters[t.zone];
    return !n ? 0 : n.faceDown ? 1650 : combatStats(game, t.side, t.zone).atk;
  }
  return t.kind === "gy"
    ? definition(game, t.cardId).atk
    : t.kind === "field"
      ? 1e3
      : 700;
}
function planSpell(game, side) {
  let t = occupiedZones(game, opponent(side)).length;
  for (let n = 0; n < game.players[side].hand.length; n += 1) {
    let l = game.players[side].hand[n],
      a = definition(game, l);
    if (a.kind === "monster" || a.kind === "trap") continue;
    let u = handSpell(game, n);
    if (u) {
      if (
        a.effect === "wipe" &&
        (t >= 2 ||
          (game.aiLevel === 2 &&
            t === 1 &&
            (occupiedZones(game, side).length > 0 ||
              game.players[side].lp <= 3000)))
      )
        return { type: "activateSpell", handIndex: n, target: null };
      if (a.effect === "field" && !game.players[side].field)
        return { type: "activateSpell", handIndex: n, target: null };
      if (
        (a.effect === "draw1" || a.effect === "draw2") &&
        game.players[side].hand.length <= 5 &&
        game.players[side].deck.length > 2
      )
        return { type: "activateSpell", handIndex: n, target: null };
      if (
        a.effect === "healSpell" &&
        game.players[side].lp <= (game.aiLevel === 2 ? 7000 : 4500)
      )
        return { type: "activateSpell", handIndex: n, target: null };
      if (
        a.effect === "bolt" &&
        (game.players[opponent(side)].lp <= 800 ||
          (game.aiLevel === 2 && game.players[opponent(side)].lp <= 4500))
      )
        return { type: "activateSpell", handIndex: n, target: null };
      if (a.effect === "smite" || a.effect === "bounce") {
        let o = [
          ...u.targets.filter(
            (c) => c.kind === "monster" && c.side === opponent(side),
          ),
        ].sort((c, f) => targetValue(game, f) - targetValue(game, c))[0];
        if (o && targetValue(game, o) >= (game.aiLevel === 2 ? 1300 : 1800))
          return { type: "activateSpell", handIndex: n, target: o };
      }
      if ((a.effect === "pump" || a.effect === "equip") && u.targets.length) {
        if (a.effect === "equip" && !openSpellZones(game, side).length)
          continue;
        const choices = u.targets.filter((target) => {
          const unit = game.players[side].monsters[target.zone];
          return (
            a.effect === "equip" ||
            (game.phase === "main1" &&
              unit.position === "attack" &&
              unit.summonedTurn !== game.turnNumber &&
              (unit.changedTurn !== game.turnNumber ||
                game.players[side].division === 18))
          );
        });
        if (!choices.length) continue;
        let i = choices.sort(
          (o, c) => targetValue(game, c) - targetValue(game, o),
        )[0];
        return { type: "activateSpell", handIndex: n, target: i };
      }
      if (
        a.effect === "recover" &&
        u.targets.length &&
        game.players[side].monsters.some((i) => !i)
      ) {
        let i = [...u.targets].sort(
          (o, c) => targetValue(game, c) - targetValue(game, o),
        )[0];
        if (targetValue(game, i) >= 1500)
          return { type: "activateSpell", handIndex: n, target: i };
      }
      if (a.kind === "continuous" && game.players[side].spells.some((i) => !i))
        return { type: "activateSpell", handIndex: n, target: null };
    }
  }
  return null;
}
function planTrap(game, side) {
  let t = game.players[side].spells.filter((u) => u?.faceDown).length,
    n = game.aiLevel === 2 ? 3 : 2;
  if (t >= n) return null;
  let l = openSpellZones(game, side)[0];
  if (l === void 0) return null;
  let a = game.players[side].hand.findIndex(
    (u) => definition(game, u).kind === "trap",
  );
  return a < 0 ? null : { type: "setSpell", handIndex: a, zone: l };
}
function attackValue(game, side, t, n) {
  let l = combatStats(game, side, t).atk;
  if (n === "direct") return l >= game.players[opponent(side)].lp ? 5e3 + l : l;
  let a = game.players[opponent(side)].monsters[n];
  if (!a) return -999;
  if (a.faceDown) return l - (game.aiLevel === 1 ? 1350 : 1550);
  let u =
    a.position === "defense"
      ? combatStats(game, opponent(side), n).def
      : combatStats(game, opponent(side), n).atk;
  return a.position === "attack" && !a.faceDown
    ? l > u
      ? l - u + 400 + (l - u >= game.players[opponent(side)].lp ? 4e3 : 0)
      : l === u
        ? 80
        : u - l >= game.players[side].lp
          ? -9999
          : -(u - l)
    : l > u
      ? 220
      : l === u
        ? -20
        : u - l >= game.players[side].lp
          ? -9999
          : -(u - l);
}
function planAttack(e, side) {
  let n = attacks(e, side)
    .map((l) => ({ choice: l, score: attackValue(e, side, l.zone, l.target) }))
    .sort((l, a) => a.score - l.score)[0];
  return !n || n.score < 0
    ? { type: "proceed" }
    : { type: "declareAttack", zone: n.choice.zone, target: n.choice.target };
}
function planResponse(game, side) {
  let t = availableResponses(game),
    n = game.pending;
  if (!n || n.kind !== "response" || !t.length) return { type: "pass" };
  let l = (a) => definition(game, game.players[side].spells[a].cardId).effect;
  if (n.window === "attack" && n.attack) {
    let a = n.attack,
      u = combatStats(game, a.attackerSide, a.attackerZone).atk,
      i = t.find((f) => l(f) === "mirror"),
      o = t.find((f) => l(f) === "negateAttack"),
      c = game.aiLevel === 2 || u >= 1800 || u >= game.players[side].lp;
    return c && i !== void 0
      ? { type: "activateResponse", zone: i }
      : c && o !== void 0
        ? { type: "activateResponse", zone: o }
        : { type: "pass" };
  }
  if (n.window === "summon" && n.summon) {
    let a = game.players[n.summon.side].monsters[n.summon.zone],
      u = t.find((i) => l(i) === "hole");
    return a &&
      u !== void 0 &&
      (definition(game, a.cardId).atk >= 1600 ||
        (game.aiLevel === 2 && !definition(game, a.cardId).vanilla))
      ? { type: "activateResponse", zone: u }
      : { type: "pass" };
  }
  if (n.window === "spell" && n.spell) {
    let a = t.find((i) => l(i) === "negateSpell");
    return ["wipe", "smite", "bounce", "recover", "field", "draw2"].includes(
      n.spell.effect,
    ) &&
      a !== void 0 &&
      game.players[side].lp - 800 > 0
      ? { type: "activateResponse", zone: a }
      : { type: "pass" };
  }
  if (n.window === "damage" && n.damage) {
    let a = t.find((u) => l(u) === "barrier");
    if (
      a !== void 0 &&
      (n.damage.amount >= (game.aiLevel === 2 ? 400 : 1000) ||
        n.damage.amount >= game.players[side].lp)
    )
      return { type: "activateResponse", zone: a };
  }
  return { type: "pass" };
}
function planTarget(game, side) {
  let t = game.pending;
  if (!t || t.kind !== "target") return { type: "pass" };
  if (t.purpose === "special") {
    let o = [...specialCandidates(game, side)].sort(
      (c, f) => definition(game, f).atk - definition(game, c).atk,
    )[0];
    return !o || definition(game, o).atk < 1200
      ? { type: "skipOptional" }
      : {
          type: "chooseTarget",
          target: { kind: "gy", side: side, cardId: o },
        };
  }
  let n = pendingTargets(game);
  if (!n.length) return { type: "skipOptional" };
  let a = ["smite", "bounce", "destroySpell", "position"].includes(t.purpose)
    ? n.filter((i) => i.kind !== "monster" || i.side === opponent(side))
    : n;
  return {
    type: "chooseTarget",
    target: [...(a.length ? a : n)].sort(
      (i, o) => targetValue(game, o) - targetValue(game, i),
    )[0],
  };
}

// Both the computer and the optional player coach use public board information.
function planMain(game, side) {
  const player = game.players[side],
    enemy = game.players[opponent(side)];
  const lethal = player.hand.findIndex(
    (id) => definition(game, id).effect === "bolt" && enemy.lp <= 800,
  );
  if (lethal >= 0) return { type: "activateSpell", handIndex: lethal };
  for (const plan of [planSpell, planTrap, planSummon]) {
    const action = plan(game, side);
    if (action && !invalidReason(game, action)) return action;
  }
  if (game.phase === "main1") {
    for (const { zone, targets } of ignitions(game, side)) {
      if (!targets.length) return { type: "ignite", zone };
      const target = targets.find((t) => {
        const stats = combatStats(game, t.side, t.zone);
        return (
          stats.atk > stats.def &&
          stats.atk >= combatStats(game, side, zone).atk
        );
      });
      if (target) return { type: "ignite", zone, target };
    }
    const strongest = Math.max(
      0,
      ...enemy.monsters.map((unit, z) =>
        unit && !unit.faceDown && unit.position === "attack"
          ? combatStats(game, opponent(side), z).atk
          : 0,
      ),
    );
    for (const zone of canReposition(game, side)) {
      const unit = player.monsters[zone],
        stats = combatStats(game, side, zone);
      if (
        unit.position === "defense" &&
        (stats.atk >= strongest ||
          (unit.faceDown &&
            definition(game, unit.cardId).effect === "flipDraw"))
      )
        return { type: "changePosition", zone };
      if (
        game.aiLevel === 2 &&
        unit.position === "attack" &&
        stats.atk < strongest &&
        stats.def >= stats.atk &&
        !attacks({ ...game, phase: "battle" }, side).some(
          (a) => a.zone === zone && attackValue(game, side, zone, a.target) > 0,
        )
      )
        return { type: "changePosition", zone };
    }
  }
  return { type: "proceed" };
}

function chooseAction(game, side = "rival") {
  if (activeSide(game) !== side || game.winner) return null;
  // Hint quality stays constant when the rival difficulty changes.
  if (side === "you" && game.aiLevel === 1) game = { ...game, aiLevel: 2 };
  switch (game.pending?.kind) {
    case "response":
      return planResponse(game, side);
    case "discard":
      return { type: "discard", handIndex: planDiscard(game, side) };
    case "target":
      return planTarget(game, side);
  }
  if (game.phase === "battle") return planAttack(game, side);
  if (game.phase === "main1" || game.phase === "main2")
    return planMain(game, side);
  return { type: "proceed" };
}

// Preserve client imports while keeping domain names in the rules.
export {
  startDuel as B1,
  divisionList as Do,
  duelCard as Ma,
  starterDeck as Hu,
  reduceDuel as dn,
  activeSide as zl,
  chooseAction as P1,
  invalidReason as gb,
  combatStats as xt,
  tributeCount as xa,
  battleForecast as wo,
  pendingTargets as Nl,
  canReposition as Go,
  ignitions as If,
  attacks as Bu,
  availableResponses as Aa,
  openSpellZones as El,
  typeLabel as U1,
  phaseName as I1,
  openMonsterZones as qu,
  handSpell as Jn,
  setSpell as ko,
  usableSetZones as J1,
  legalTargets as Tl,
  opponent as me,
  definition as A,
};
