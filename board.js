import { portrait } from "./portraits.js";
import { ce as React } from "./runtime.js";
import { renderCardIllustration } from "./assets/card-illustration-core.js";
import {
  xa as tributeCount,
  U1 as typeLabel,
  zl as activeSide,
  Nl as pendingTargets,
  ko as setSpell,
  Jn as handSpell,
  If as ignitions,
  Aa as availableResponses,
  Bu as availableAttacks,
  I1 as phaseName,
  El as openSpellZones,
  Go as canReposition,
  xt as combatStats,
  powers,
  gb as invalidReason,
  P1 as chooseAction,
} from "./engine.js";
const divisionColors = [
  "#41e6d0",
  "#e0b95b",
  "#ffb86b",
  "#ff4fa3",
  "#e4bd62",
  "#43e3a1",
  "#6ba8ff",
  "#f5c65b",
  "#ff9f43",
  "#a57cff",
  "#e6c05c",
  "#55d9ff",
  "#74d65c",
  "#ffb04a",
  "#35d7ff",
  "#d8ae63",
  "#ff5fa2",
  "#4fe0c2",
  "#8ec5ff",
  "#85a8ff",
];
function divisionColor(e) {
  return !e || e < 1
    ? "#9aa8b2"
    : (divisionColors[(e - 1) % divisionColors.length] ?? "#9fd6c8");
}
const { createElement: h, useState, useEffect, useRef, memo } = React;
const button = (label, onClick, cls = "", props = {}) =>
  h("button", { type: "button", className: cls, onClick, ...props }, label);
const phases = ["draw", "standby", "main1", "battle", "main2", "end"];

function Sheet({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return h(
    "dialog",
    {
      ref,
      className: "sheet",
      "aria-label": title,
      onCancel: (event) => {
        event.preventDefault();
        close?.();
      },
      onClick: (event) => {
        if (event.target === ref.current) close?.();
      },
    },
    h(
      "div",
      {},
      h("header", {}, h("h2", {}, title), close && button("Close", close)),
      children,
    ),
  );
}

// Definitions are immutable and survive each reducer step. Reuse the art when
// a card moves from hand to field, or when its inspection sheet reopens.
const illustrations = new WeakMap();
const Illustration = memo(function Illustration({ card }) {
  if (card.catalogType === "Overseer")
    return portrait(card.division, "illustration", card.id);
  let markup = illustrations.get(card);
  if (!markup) {
    markup = {
      __html: renderCardIllustration({
        ...card,
        title: card.name,
        type: card.catalogType,
        cardId: card.id,
      }),
    };
    illustrations.set(card, markup);
  }
  return h("span", {
    className: "illustration",
    "aria-hidden": true,
    dangerouslySetInnerHTML: markup,
  });
});

const shortType = {
  continuous: "∞ Spell",
  equip: "Equip",
  field: "Field",
};

const Face = memo(function Face({ card, mode = "inhand", stats, position }) {
  const defense = position === "defense";
  return h(
    "span",
    {
      className: "face " + mode,
      style: { "--tint": divisionColor(card.division) },
    },
    h("strong", {}, card.name),
    h(Illustration, { card }),
    mode === "full" &&
      h(
        "small",
        {},
        card.attribute,
        " · ",
        typeLabel(card),
        card.level ? " · Lv " + card.level : "",
      ),
    mode === "full" && h("p", {}, card.text),
    card.kind === "monster"
      ? mode === "mini"
        ? h("b", {}, defense ? "DEF " + stats.def : "ATK " + stats.atk)
        : h(
            "b",
            {},
            stats?.atk ?? card.atk,
            " / ",
            stats?.def ?? card.def,
            tributeCount(card.level) ? " •T" + tributeCount(card.level) : "",
          )
      : h(
          "b",
          { title: typeLabel(card) },
          mode === "full"
            ? typeLabel(card)
            : (shortType[card.kind] ?? typeLabel(card)),
        ),
  );
});

function Life({ player, fx, side }) {
  return h(
    "div",
    { className: "life " + side },
    portrait(player.division),
    h(
      "div",
      {},
      h("span", {}, (side === "you" ? "You" : "CPU") + " · " + player.name),
      h("strong", {}, Math.max(0, player.lp), " LP"),
    ),
    h("i", {
      style: { width: Math.max(0, Math.min(100, player.lp / 80)) + "%" },
    }),
    fx?.side === side &&
      ["damage", "heal"].includes(fx.kind) &&
      h(
        "em",
        { key: fx.id, className: "pop" },
        (fx.kind === "heal" ? "+" : "−") + fx.amount,
      ),
  );
}

function describe(action, game, advance) {
  const player = game.players.you;
  const name = (id) => game.defs[id]?.name;
  const slot = (action.zone ?? 0) + 1;
  const card = name(player.hand[action.handIndex]);
  const target = action.target;
  const where =
    target?.kind === "gy"
      ? name(target.cardId)
      : target?.side
        ? (target.side === "you" ? "your " : "their ") +
          target.kind +
          (target.zone != null ? " " + (target.zone + 1) : "")
        : "";
  switch (action.type) {
    case "normalSummon":
      return (
        (action.mode === "set" ? "Set " : "Summon ") +
        card +
        " in slot " +
        slot +
        (action.mode === "def" ? " in defense" : "") +
        (action.tributes.length
          ? " by tributing slot " +
            action.tributes.map((i) => i + 1).join(" and ")
          : "")
      );
    case "declareAttack":
      return (
        "Attack " +
        (target === "direct" ? "directly" : "slot " + (target + 1)) +
        " with " +
        name(player.monsters[action.zone]?.cardId)
      );
    case "activateSpell":
      return "Activate " + card + (where ? " on " + where : "");
    case "activateSet":
    case "activateResponse":
      return (
        "Activate " +
        name(player.spells[action.zone]?.cardId) +
        (where ? " on " + where : "")
      );
    case "setSpell":
      return "Set " + card + " in slot " + slot;
    case "ignite":
      return (
        "Use " +
        name(player.monsters[action.zone]?.cardId) +
        (where ? " on " + where : "")
      );
    case "changePosition":
      return "Change stance in slot " + slot;
    case "discard":
      return "Discard " + card;
    case "chooseTarget":
      return "Choose " + where;
    case "pass":
      return "Pass on the chain";
    case "skipOptional":
      return "Skip the effect";
    case "proceed":
      return advance;
  }
}

function DuelBoard({
  game,
  muted,
  pace,
  opening,
  record,
  onPace,
  onAction,
  onMute,
  onExit,
  onRematch,
  onNext,
  onPause,
  resultText,
  finalStage,
}) {
  const {
    players: { you, rival },
    defs,
    phase,
    pending,
    winner,
    turnNumber,
    fx,
  } = game;
  const [choice, select] = useState(null);
  const [panel, open] = useState(null);
  React.useLayoutEffect(() => {
    if (!panel || winner) return;
    onPause?.(true);
    return () => onPause?.(false);
  }, [!!panel, winner, onPause]);
  const [error, warn] = useState("");
  const sel = choice?.seq === game.seq ? choice : null;
  function pick(value) {
    warn("");
    select({ ...value, seq: game.seq });
  }
  function cancel() {
    select(null);
    warn("");
  }
  const active = activeSide(game) === "you" && !opening;
  const main = active && !pending && (phase === "main1" || phase === "main2");
  const battle = active && !pending && phase === "battle";
  const attacks = availableAttacks(game, "you");
  const advance =
    phase === "battle"
      ? "Main 2"
      : phase === "main1" && turnNumber !== 1
        ? "Battle"
        : "End turn";
  const handIndex = sel?.handIndex;
  const card = defs[sel?.id];
  const placing = sel?.mode;
  const needed = placing ? tributeCount(card.level) - sel.tributes.length : 0;
  const targets =
    active && pending?.kind === "target"
      ? pendingTargets(game)
      : sel?.targets || [];
  const recovery = targets.filter((t) => t.kind === "gy");
  const chain = active ? availableResponses(game) : [];
  const resolve = (target) =>
    act({ ...(sel?.action || { type: "chooseTarget" }), target });
  function act(action) {
    const reason = invalidReason(game, action);
    if (reason) {
      warn(reason);
      return;
    }
    open(null);
    cancel();
    onAction(action);
  }
  const close = () => open(null);
  useEffect(() => {
    function key(event) {
      if (event.key === "Escape" && !panel) cancel();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [panel]);
  function cast(action, info) {
    if (!info) return;
    if (!info.needs) return act({ ...action, target: null });
    if (!info.targets.length) return warn("No legal target yet.");
    pick({ ...sel, action, targets: info.targets });
  }
  function inspect(id, stats) {
    open({ id, stats });
  }
  function summonBlock(unit) {
    if (you.normalUsed) return "You already summoned this turn.";
    const count = you.monsters.filter(Boolean).length;
    const tribute = tributeCount(unit.level);
    if (count < tribute)
      return (
        "Requires " +
        tribute +
        " tribute" +
        (tribute === 1 ? "" : "s") +
        " on your field."
      );
    if (!tribute && count === you.monsters.length)
      return "Your monster row is full.";
  }
  function playable(id, index) {
    const unit = defs[id];
    if (!main) return false;
    if (unit.kind === "monster") return !summonBlock(unit);
    const info = handSpell(game, index);
    return (
      (unit.kind !== "field" && openSpellZones(game, "you").length > 0) ||
      !!(info && (!info.needs || info.targets.length))
    );
  }
  function half(side) {
    const mine = side === "you";
    const player = game.players[side];
    function zone(kind, index) {
      const field = kind === "field",
        monster = kind === "monster";
      const piece = field ? player.field : player[kind + "s"][index];
      const hidden = piece?.faceDown && !mine;
      const unit = !hidden && defs[piece?.cardId];
      const stats = monster && unit ? combatStats(game, side, index) : null;
      const hit = targets.find(
        (t) => t.side === side && t.kind === kind && t.zone === index,
      );
      const move =
        !mine &&
        monster &&
        sel?.attack != null &&
        attacks.find((a) => a.zone === sel.attack && a.target === index);
      const ready = mine && monster && attacks.some((a) => a.zone === index);
      const tribute = mine && monster && sel?.tributes?.includes(index);
      const place =
        mine && monster && placing && (needed ? !!piece : !piece || tribute);
      const respond = mine && kind === "spell" && chain.includes(index);
      const hot = hit || move || place || respond;
      const selected = sel?.kind === kind && sel.zone === index && mine;
      function click() {
        if (hit) return resolve(hit);
        if (move)
          return act({ type: "declareAttack", zone: move.zone, target: index });
        if (respond) return act({ type: "activateResponse", zone: index });
        if (place) {
          if (needed)
            return pick({
              ...sel,
              tributes: tribute
                ? sel.tributes.filter((i) => i !== index)
                : [...sel.tributes, index],
            });
          return act({
            type: "normalSummon",
            handIndex,
            mode: placing,
            tributes: sel.tributes,
            zone: index,
          });
        }
        if (!unit) return;
        if (
          !mine ||
          field ||
          pending ||
          placing ||
          targets.length ||
          selected ||
          (!main && !battle)
        )
          return inspect(unit.id, stats);
        pick({
          id: unit.id,
          kind,
          zone: index,
          stats,
          attack: ready ? index : null,
        });
      }
      const label = field
        ? "Field"
        : (monster ? "Monster" : "Spell") + " zone " + (index + 1);
      const title =
        move?.note ||
        [
          mine ? "Your" : "Rival",
          label,
          unit?.name || (hidden ? "Face down" : "Empty"),
          stats
            ? "ATK " + stats.atk + " DEF " + stats.def
            : unit
              ? typeLabel(unit)
              : "",
          hot ? "Available target" : "",
        ].join(" ");
      const clash =
        move &&
        (/You take (\d+)/.exec(move.note)?.[1]
          ? "Risk " + /You take (\d+)/.exec(move.note)[1]
          : move.note.includes("Face-down")
            ? "Hidden"
            : move.note.includes("Both")
              ? "Trade"
              : move.note.includes("equals")
                ? "Hold"
                : "Break");
      return button(
        field
          ? unit?.name || "Field"
          : h(
              React.Fragment,
              {},
              unit
                ? h(Face, {
                    card: unit,
                    stats,
                    mode: "mini",
                    position: piece.position,
                  })
                : hidden
                  ? h("span", { className: "back" })
                  : h(
                      "span",
                      { className: "slot" },
                      hot ? "＋" : monster ? "M" : "S",
                    ),
              (clash ||
                tribute ||
                (piece?.faceDown && mine) ||
                (monster && unit && piece.summonedTurn === turnNumber)) &&
                h(
                  "em",
                  { className: "marker" },
                  clash ||
                    (tribute ? "Tribute" : piece.faceDown ? "Set" : "Wait"),
                ),
            ),
        click,
        [
          field ? "field" : "zone",
          hot ? "is-hot" : "",
          ready ? "is-ready" : "",
          selected ? "chosen" : "",
          monster && fx?.zone === index && fx.side === side ? "impact" : "",
        ].join(" "),
        { key: label, title, "aria-label": title, disabled: !hot && !unit },
      );
    }
    const piles = h(
      "div",
      { className: "stacks" },
      h(
        "span",
        {},
        player.deck.length + " deck · " + player.hand.length + " hand",
      ),
      zone("field"),
      button("GY " + player.gy.length, () => open({ grave: side }), "", {
        "aria-label": player.name + " graveyard",
      }),
    );
    const row = (kind) =>
      h(
        "div",
        {
          className: "slots",
          "aria-label": kind === "monster" ? "Monsters" : "Spells and traps",
        },
        player[kind + "s"].map((_, index) => zone(kind, index)),
      );
    return h(
      "section",
      {
        className: "half " + side,
        "aria-label": mine ? "Your field" : "Rival field",
      },
      !mine && piles,
      row(mine ? "monster" : "spell"),
      row(mine ? "spell" : "monster"),
      mine && piles,
    );
  }
  let prompt = active
    ? "Choose a glowing card to play."
    : rival.name + " is playing.";
  const actions = [];
  function add(label, handler, style = "primary") {
    actions.push(button(label, handler, style, { key: label }));
  }
  if (active) {
    if (pending?.kind === "response") {
      prompt =
        "Respond to " +
        {
          attack: "an attack",
          damage: "battle damage",
          spell: "a spell",
          summon: "a summon",
        }[pending.window] +
        " or pass.";
      add("Pass", () => act({ type: "pass" }), "");
      chain.forEach((zone) =>
        add("Chain " + defs[you.spells[zone].cardId].name, () =>
          act({ type: "activateResponse", zone }),
        ),
      );
    } else if (pending?.kind === "discard")
      prompt = "Choose " + (you.hand.length - 6) + " to discard.";
    else if (targets.length) {
      prompt = recovery.length
        ? pending?.purpose === "special"
          ? "Pick a monster to special summon."
          : "Recover a monster from the graveyard."
        : "Choose a glowing target.";
      if (pending?.optional) add("Skip", () => act({ type: "skipOptional" }));
    } else if (placing) {
      prompt = needed
        ? "Pick " + needed + " more to tribute."
        : "Pick a glowing slot for " + card.name + ".";
    } else if (battle) {
      prompt = attacks.length
        ? "Choose a glowing attacker."
        : "No attacks available. Proceed to Main 2.";
      if (sel?.attack != null) {
        const direct = attacks.find(
          (a) => a.zone === sel.attack && a.target === "direct",
        );
        prompt = direct ? direct.note : "Choose a rival monster to attack.";
        if (direct)
          add("Direct attack", () =>
            act({ type: "declareAttack", zone: sel.attack, target: "direct" }),
          );
      } else if (card) prompt = "Only ready attack units can strike.";
    } else if (main) {
      prompt = you.normalUsed
        ? "Set traps or play a spell."
        : you.hand.some(playable)
          ? "Pick a glowing card to play."
          : "Check your field or advance.";
      if (card) {
        prompt = card.name;
        if (handIndex != null) {
          if (card.kind === "monster") {
            const block = summonBlock(card);
            if (block) prompt = block;
            else
              for (const [mode, label] of [
                ["atk", "Summon"],
                ["def", "Defense"],
                ["set", "Set"],
              ])
                add(
                  label,
                  () => pick({ ...sel, mode, tributes: [] }),
                  mode === "atk" ? "primary" : "",
                );
          } else {
            const info = handSpell(game, handIndex);
            if (
              info &&
              (!info.needs || info.targets.length) &&
              !invalidReason(game, {
                type: "activateSpell",
                handIndex,
                target: info.targets[0],
              })
            )
              add("Activate", () =>
                cast({ type: "activateSpell", handIndex }, info),
              );
            else
              prompt =
                card.kind === "trap"
                  ? "Set now to react next turn."
                  : "No legal target yet.";
            if (card.kind !== "field") {
              const zone = openSpellZones(game, "you")[0];
              if (zone != null)
                add(
                  "Set",
                  () => act({ type: "setSpell", handIndex, zone }),
                  "",
                );
              else if (!actions.length) prompt = "Your spell row is full.";
            }
          }
        } else if (sel.kind === "monster") {
          const zone = sel.zone,
            unit = you.monsters[zone];
          const power = ignitions(game, "you").find((i) => i.zone === zone);
          if (power)
            add(card.effect === "boost" ? "+500 ATK" : "Switch", () =>
              cast(
                { type: "ignite", zone },
                { ...power, needs: power.targets.length > 0 },
              ),
            );
          if (canReposition(game, "you").includes(zone))
            add(
              unit.faceDown
                ? "Flip"
                : unit.position === "attack"
                  ? "To defense"
                  : "To attack",
              () => act({ type: "changePosition", zone }),
              "",
            );
          if (!actions.length)
            prompt = "No stance change or ability available.";
        } else {
          const info = setSpell(game, sel.zone);
          if (info && (!info.needs || info.targets.length))
            add("Activate", () =>
              cast({ type: "activateSet", zone: sel.zone }, info),
            );
          else
            prompt = info
              ? "No legal target yet."
              : card.kind === "trap"
                ? "Wait for the trap prompt."
                : "Already active or just set.";
        }
      }
    } else prompt = phaseName(phase) + " phase";
    if (sel) {
      add("Cancel", cancel, "");
      if (card) add("Read", () => inspect(card.id, sel.stats), "");
    } else if (main || battle) add(advance, () => act({ type: "proceed" }));
    if ((main || battle || pending) && !sel)
      add("Hint", () => open({ hint: chooseAction(game, "you") }), "");
  }
  function power(player) {
    const ability = powers[player.division];
    return h(
      "p",
      {},
      h("b", {}, player.name + " · " + ability.name),
      " ",
      ability.text,
    );
  }
  function overlay() {
    if (winner)
      return h(
        Sheet,
        {
          title:
            winner === "you"
              ? "You win"
              : winner === "draw"
                ? "Draw"
                : "You lose",
        },
        h("p", {}, game.winReason),
        resultText && h("p", { className: "score" }, resultText),
        h(
          "p",
          {},
          "Turn " +
            turnNumber +
            " · Record " +
            record.wins +
            "–" +
            record.losses,
        ),
        winner === "you" &&
          onNext &&
          button(
            finalStage ? "Campaign ending" : "Next division",
            onNext,
            "primary",
          ),
        button("Rematch", onRematch),
        button("Divisions", onExit),
      );
    if (opening)
      return h(
        Sheet,
        {
          title:
            game.firstPlayer === "you"
              ? "You go first"
              : rival.name + " goes first",
        },
        h("p", {}, "No draw or battle on turn one."),
      );
    if (!panel) return null;
    if (panel.id)
      return h(
        Sheet,
        { title: "Card detail", close },
        h(Face, { mode: "full", card: defs[panel.id], stats: panel.stats }),
      );
    if (panel.grave)
      return h(
        Sheet,
        { title: "Graveyard", close },
        game.players[panel.grave].gy.length
          ? game.players[panel.grave].gy.map((id, i) =>
              button(defs[id].name, () => inspect(id), "", { key: i }),
            )
          : "No cards here.",
      );
    if (panel.hint) {
      const label = describe(panel.hint, game, advance);
      return h(
        Sheet,
        { title: "Suggested move", close },
        h("p", {}, label || "Check the highlighted cards."),
        label && button("Play move", () => act(panel.hint), "primary"),
      );
    }
    if (panel === "surrender")
      return h(
        Sheet,
        { title: "Surrender this duel?", close },
        h("p", {}, "This counts as a loss."),
        button("Confirm surrender", () =>
          act({ type: "concede", side: "you" }),
        ),
      );
    if (panel === "log")
      return h(
        Sheet,
        { title: "Duel log", close },
        [...game.log]
          .reverse()
          .map((item) =>
            h("p", { key: item.id, className: item.tone }, item.text),
          ),
      );
    return h(
      Sheet,
      { title: "Duel menu", close },
      button("Save & exit", onExit, "primary"),
      button("Log", () => open("log")),
      button(muted ? "Sound off" : "Sound on", onMute),
      button(pace === "brisk" ? "Brisk" : "Cinema", () =>
        onPace(pace === "brisk" ? "cinema" : "brisk"),
      ),
      button("Surrender", () => open("surrender")),
      h("h3", {}, "Division powers"),
      power(you),
      power(rival),
      h("h3", {}, "How to play"),
      h(
        "p",
        {},
        "Reduce rival LP to zero or make them draw from an empty deck. Tap a card twice to read it. Hint offers a legal play.",
      ),
      h(
        "p",
        {},
        "Summon once per turn to the monster row (M). T1 and T2 cost one or two monsters. Set hides a defender. Set traps in the spell row (S) to interrupt a later play.",
      ),
      h(
        "p",
        {},
        "In Battle choose a ready attacker, then a rival monster. Higher ATK destroys the weaker attacker and costs its owner the difference in LP. Beating DEF destroys a defender without LP damage. A stronger defender costs you the difference. Strike directly when their row is empty.",
      ),
      h(
        "p",
        {},
        "Tap units in either Main phase to change stance or use abilities. GY opens the graveyard.",
      ),
    );
  }
  return h(
    "section",
    { className: "duel arena" },
    h(
      "header",
      { className: "hud" },
      h(Life, { player: rival, side: "rival", fx }),
      button("Menu", () => open("menu")),
      h(Life, { player: you, side: "you", fx }),
    ),
    h(
      "div",
      {
        className: "table-wrap",
        style: {
          "--venue-x": (rival.division - 1) % 5,
          "--venue-y": Math.floor((rival.division - 1) / 5),
        },
      },
      half("rival"),
      h(
        "div",
        { className: "phase-rail" },
        h("b", {}, "T" + turnNumber),
        phases.map((p) =>
          h(
            "span",
            { key: p, className: p === phase ? "is-now" : "" },
            phaseName(p),
          ),
        ),
      ),
      half("you"),
    ),
    h(
      "aside",
      { className: "commands" },
      h(
        "section",
        { className: "intel" },
        card
          ? h(Face, { mode: "full", card, stats: sel.stats })
          : h(React.Fragment, {}, power(rival), power(you)),
      ),
      h("div", { className: "news", role: "status" }, game.log.at(-1)?.text),
      h(
        "div",
        { className: "prompt", "aria-live": "polite" },
        (active ? "You · " : "") + (error || prompt),
      ),
      h(
        "div",
        { className: "orders", key: game.seq + ":" + prompt },
        actions,
        button("Log", () => open("log")),
      ),
    ),
    h(
      "footer",
      { className: "hand", "aria-label": "Your hand" },
      recovery.length
        ? recovery.map((t) =>
            button(
              h(Face, { card: defs[t.cardId] }),
              () => resolve(t),
              "is-live",
              { key: t.cardId },
            ),
          )
        : you.hand.length
          ? you.hand.map((id, index) =>
              button(
                h(Face, { card: defs[id] }),
                () => {
                  if (active && pending?.kind === "discard")
                    return act({ type: "discard", handIndex: index });
                  if (!main || index === handIndex) return inspect(id);
                  pick({ id, handIndex: index });
                },
                index === handIndex
                  ? "chosen"
                  : playable(id, index)
                    ? "is-live"
                    : "",
                { key: id, "aria-label": defs[id].name },
              ),
            )
          : h("p", {}, "Hand empty"),
    ),
    overlay(),
  );
}
export { DuelBoard as ry };
