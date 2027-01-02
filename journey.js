import { B1, Do, Hu, validDeck, competitiveDeck } from "./engine.js";

// Order is independent of catalog order. AXIS holds the final gate.
export const route = [
  3, 4, 5, 9, 2, 6, 7, 8, 12, 10, 11, 13, 14, 18, 15, 16, 17, 19, 20, 1,
];
export const chapters = [
  "First contact",
  "The breach",
  "The resistance",
  "The last command",
];
export const dispatches = [
  "The campus has gone silent. Break the training lock to recover the last student transmission.",
  "The signal is looping. Cut through the broadcast and trace its source beneath the city.",
  "TERRA has sealed the service tunnels. Take the grid to open a way underground.",
  "APEX guards the lift. Beat the champion to reach the executive floor.",
  "CONSULT buried the order that silenced the campus. Win the floor and unseal the vote.",
  "A witness sleeps in the ward. Hold off HELIX until her memory returns.",
  "The witness remembers a line of code. Take the forge to compile it.",
  "The code points to a hidden account. Defeat LEDGER to follow the payments.",
  "MESH has split the trail across the relay. Reconnect it before the evidence vanishes.",
  "SENTINEL stands between you and the vault. Break the perimeter and recover the original directive.",
  "The directive stripped the divisions of their votes. Win the assembly to call a new one.",
  "GAIA shelters the first free node. Prove it can survive outside central control.",
  "A convoy of free nodes is trapped at the junction. Clear the crossing.",
  "NOMAD knows a route past the blockade. Earn passage to the foundry.",
  "PRIME has orders to dismantle the convoy. Stop the machines and arm the resistance.",
  "The tribunal demands proof. Enter the vault record into evidence.",
  "The verdict is in. Take the transmitter and send it to every division.",
  "EON is rolling the city back. Anchor the verdict in the archive.",
  "COGNARA has hidden the final command inside a maze of copied memories. Find the original.",
  "AXIS offers perfect order in exchange for every future vote. Take the core and return control to the twenty.",
];
export function daily(now = Date.now()) {
  const day = Math.floor(now / 86400000);
  const division = 1 + ((day * 7) % 20);
  return {
    mode: "daily",
    day,
    division,
    rival: 1 + ((division + (day % 19)) % 20),
    level: 2,
    seed: day * 7919,
    first: day % 2 ? "rival" : "you",
  };
}
export function campaign(stage, division) {
  return {
    mode: "campaign",
    stage,
    division,
    rival: route[stage],
    rivalTier: ["training", "measured", "standard", "elite"][
      Math.floor(stage / 5)
    ],
    level: stage < 10 ? 1 : 2,
  };
}
// The client and simulations must deal exactly the same decks.
export function deal(catalog, match, deck) {
  const { division, rival, mode, seed, first, level } = match;
  const divisions = Do(catalog);
  const you = divisions[division - 1].faction;
  const foe = divisions[rival - 1].faction;
  const competitive = mode === "duel" && level === 3;
  const game = B1({
    catalog,
    seed,
    first,
    yourDivision: division,
    rivalDivision: rival,
    yourName: you,
    yourFaction: you,
    rivalName: foe,
    rivalFaction: foe,
    aiLevel: competitive ? 2 : level,
    rivalDeck: competitive ? competitiveDeck(catalog, rival) : undefined,
    rivalTier:
      mode === "campaign"
        ? campaign(match.stage, division).rivalTier
        : undefined,
    yourDeck: competitive
      ? (deck ?? competitiveDeck(catalog, division))
      : mode !== "daily" && validDeck(catalog, division, deck)
        ? deck
        : Hu(catalog, division, 1),
  });
  return Object.assign(game, { yourDivision: division, rivalDivision: rival });
}

export function mastery(game) {
  if (game.winner !== "you") return 0;
  return (
    1 + Number(game.players.you.lp >= 4000) + Number(game.turnNumber <= 12)
  );
}

export function settle(profile, match, game) {
  const win = game.winner === "you";
  const saves = { ...profile.saves };
  delete saves[match.mode];
  const stars = { ...profile.stars };
  if (win && match.mode === "campaign") {
    stars[match.stage] = Math.max(stars[match.stage] || 0, mastery(game));
  }
  const entry = {
    ...match,
    winner: game.winner,
    turns: game.turnNumber,
    reason: game.winReason,
  };
  return {
    ...profile,
    saves,
    stars,
    wins: profile.wins + Number(win),
    losses: profile.losses + Number(game.winner === "rival"),
    dailyWin: win && match.mode === "daily" ? match.day : profile.dailyWin,
    history: [entry, ...profile.history].slice(0, 20),
  };
}
