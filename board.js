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
  wo as battleForecast,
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
  const outside = useRef(false);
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
        if (outside.current && event.target === ref.current) close?.();
        outside.current = false;
      },
      onPointerDown: (event) => {
        // Ignore the synthetic click after a long press that opened this dialog.
        outside.current = event.target === ref.current;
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

const rank = { Common: 1, Uncommon: 2, Rare: 3, Epic: 4, Legendary: 5 };

export const Face = memo(function Face({
  card,
  mode = "inhand",
  stats,
  position,
}) {
  const defense = position === "defense";
  const monster = card.kind === "monster";
  const mini = mode === "mini";
  const full = mode === "full";
  const tributes = monster ? tributeCount(card.level) : 0;
  const label = typeLabel(card);
  const stat = (key) =>
    h(
      "span",
      { className: "value", key },
      h("span", {}, key.toUpperCase()),
      stats?.[key] ?? card[key],
    );
  return h(
    "span",
    {
      className: "face etched " + mode,
      style: { "--tint": divisionColor(card.division) },
      "data-kind": card.kind,
      "data-grade": card.rarity,
    },
    !mini &&
      h(
        "strong",
        {
          title: card.name,
          className: card.name.length > 24 ? "long-name" : undefined,
        },
        card.name,
      ),
    h(
      "span",
      { className: "window" },
      h(Illustration, { card }),
      !mini &&
        monster &&
        h(
          "span",
          {
            className: "seal",
            title: "Level " + card.level,
            "aria-label": "Level " + card.level,
          },
          card.level,
        ),
      !mini && h("span", { className: "cut", "aria-hidden": true }),
      !mini &&
        h(
          "span",
          { className: "stones", title: card.rarity, "aria-hidden": true },
          Array.from({ length: rank[card.rarity] }, (_, i) =>
            h("i", { key: i }),
          ),
        ),
    ),
    full &&
      h(
        "span",
        { className: "rules" },
        h(
          "small",
          {},
          card.attribute,
          " · ",
          monster ? label : card.catalogType,
          monster ? " · Lv " + card.level : "",
        ),
        h("p", {}, card.text),
      ),
    mini
      ? h(
          "b",
          {},
          monster
            ? defense
              ? "DEF " + stats.def
              : "ATK " + stats.atk
            : (shortType[card.kind] ?? label),
        )
      : h(
          "b",
          { className: "plate" },
          monster
            ? [
                stat("atk"),
                tributes > 0 &&
                  h(
                    "span",
                    {
                      key: "tribute",
                      className: "tributes",
                      title: "Tributes required",
                      "aria-label": "Tributes required: " + tributes,
                    },
                    full
                      ? tributes + (tributes === 1 ? " tribute" : " tributes")
                      : "T" + tributes,
                  ),
                stat("def"),
              ]
            : full
              ? label
              : (shortType[card.kind] ?? label),
        ),
    full &&
      h(
        "span",
        { className: "edition" },
        card.rarity,
        card.division ? " · DIV " : " · ",
        card.division
          ? String(card.division).padStart(2, "0")
          : card.catalogType,
      ),
  );
});

// Compare resolved board states. A single action may summon, trigger a power,
// then change LP, overwriting the engine's last audiovisual cue.
function useTableEffects(game) {
  const mat = useRef(null);
  const last = useRef(game);
  React.useLayoutEffect(() => {
    const before = last.current;
    last.current = game;
    const table = mat.current;
    if (
      before === game ||
      !table.animate ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const hand = table.parentNode.querySelector(".hand");
    const drawn = game.players.you.hand.findIndex(
      (id) => !before.players.you.hand.includes(id),
    );
    if (drawn >= 0 && !game.winner && game.pending?.kind !== "target") {
      const card = hand.children[drawn];
      // Keep the new card reachable when the hand is wider than the viewport.
      if (card) {
        if (
          card.offsetLeft + card.offsetWidth >
          hand.scrollLeft + hand.clientWidth
        )
          hand.scrollLeft = hand.scrollWidth;
        card.animate(
          [
            { transform: "translate(35%,-18%) rotate(11deg)", opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 340, easing: "ease-out" },
        );
      }
    }
    const zone = (side, kind, i) =>
      table.querySelector(`.${side} [data-slot="${kind}${i}"]`);
    function impact(cell, color, delay = 0) {
      // Keep the effect local to the affected zone. Only animate compositor properties.
      const flare = document.createElement("i");
      flare.className = "duel-flare";
      flare.setAttribute("aria-hidden", "true");
      flare.style.color = color;
      cell.append(flare);
      const animation = flare.animate(
        [
          { transform: "scale(.15) rotate(-12deg)", opacity: 0 },
          { transform: "scale(.65)", opacity: 0.95, offset: 0.25 },
          { transform: "scale(1.55) rotate(28deg)", opacity: 0 },
        ],
        { duration: 425, delay, easing: "ease-out" },
      );
      animation.onfinish = animation.oncancel = () => flare.remove();
    }
    for (const side of ["you", "rival"]) {
      for (const kind of ["monster", "spell"]) {
        const row = kind + "s";
        game.players[side][row].forEach((piece, i) => {
          const old = before.players[side][row][i];
          if (
            piece?.cardId === old?.cardId &&
            piece?.faceDown === old?.faceDown
          )
            return;
          const cell = zone(side, kind, i);
          if (piece) {
            if (kind === "monster" && !piece.faceDown)
              impact(cell, "var(--gold)", 110);
            cell.querySelector(".face, .back").animate(
              [
                {
                  transform: "perspective(320px) rotateY(76deg) scale(.75)",
                  opacity: 0.15,
                },
                {
                  transform: "perspective(320px) rotateY(-5deg) scale(1.07)",
                  offset: 0.7,
                },
                { transform: "none", opacity: 1 },
              ],
              { duration: 330, easing: "ease-out" },
            );
          } else {
            impact(cell, "var(--danger)");
            cell.animate(
              [
                { filter: "brightness(3.5)", transform: "scale(.88)" },
                { filter: "brightness(1)", transform: "none" },
              ],
              { duration: 300, easing: "ease-out" },
            );
          }
        });
      }
    }
    // In a resolved blow fx.side is the recipient of LP damage, which
    // need not be the attacking side. Follow the actual source and target.
    const { fx, pending, turn } = game;
    if (before.pending?.attack || before.fx?.id === fx?.id) return;
    const source = pending?.attack?.attackerZone ?? fx?.zone;
    const target = pending?.attack?.target ?? fx?.target;
    if (source == null || target == null) return;
    const other = turn === "you" ? "rival" : "you";
    const start = zone(turn, "monster", source);
    const end =
      target === "direct"
        ? table.querySelector("." + other + " .stacks")
        : zone(other, "monster", target);
    if (!start || !end) return;
    if (!pending?.attack && target === "direct")
      impact(end, "var(--danger)", 90);
    start.animate(
      [
        { transform: "none" },
        {
          transform:
            "translateY(" + (turn === "you" ? "-12%" : "12%") + ") scale(1.06)",
          offset: 0.38,
        },
        { transform: "none" },
      ],
      { duration: 285, easing: "ease-out" },
    );
    const bounds = table.getBoundingClientRect();
    const a = start.getBoundingClientRect();
    const b = end.getBoundingClientRect();
    const x = a.x + a.width / 2,
      y = a.y + a.height / 2;
    const dx = b.x + b.width / 2 - x,
      dy = b.y + b.height / 2 - y;
    const line = table.querySelector(".strike");
    Object.assign(line.style, {
      left: x - bounds.x + "px",
      top: y - bounds.y + "px",
      width: Math.hypot(dx, dy) + "px",
      rotate: Math.atan2(dy, dx) + "rad",
      color: turn === "you" ? "var(--ice)" : "var(--danger)",
    });
    line.animate(
      [
        { transform: "scaleX(.06)", opacity: 0.5 },
        { transform: "scaleX(1)", opacity: 1, offset: 0.37 },
        { transform: "scaleX(1) scaleY(.1)", opacity: 0 },
      ],
      { duration: 420, easing: "ease-out" },
    );
  }, [game]);
  return mat;
}

function Life({ player, side, turn }) {
  const previous = useRef(player.lp);
  const [change, notify] = useState(null);
  React.useLayoutEffect(() => {
    const amount = player.lp - previous.current;
    previous.current = player.lp;
    if (amount) notify((old) => ({ id: (old?.id ?? 0) + 1, amount }));
  }, [player.lp]);
  return h(
    "div",
    { className: "life " + side + (turn === side ? " has-turn" : "") },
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
    change &&
      h(
        "em",
        {
          key: change.id,
          className: "pop " + (change.amount > 0 ? "gain" : "loss"),
          "aria-hidden": true,
        },
        (change.amount > 0 ? "+" : "−") + Math.abs(change.amount),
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
  practice = false,
  puzzle = false,
}) {
  const {
    players: { you, rival },
    defs,
    phase,
    pending,
    winner,
    turnNumber,
    turn,
  } = game;
  const table = useTableEffects(game);
  const [hover, preview] = useState(null);
  // A stationary press inspects a card, even during target selection.
  // Cancel on scroll, game progress, and interruptions such as backgrounding.
  const press = useRef({});
  function release() {
    clearTimeout(press.current.timer);
    press.current = {};
  }
  React.useLayoutEffect(() => {
    window.addEventListener("blur", release);
    return () => {
      release();
      window.removeEventListener("blur", release);
    };
  }, [game]);
  function glance(unit, stats) {
    if (!unit) return {};
    const show = () => {
      if (
        matchMedia(
          "(min-width: 801px) and (min-height: 551px) and (orientation: landscape), (min-width: 1025px) and (min-height: 551px)",
        ).matches
      )
        preview({ unit, stats, seq: game.seq });
    };
    return {
      onPointerDown: (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        release();
        const { clientX, clientY, pointerId } = event;
        press.current = {
          clientX,
          clientY,
          pointerId,
          timer: setTimeout(() => inspect(unit.id, stats), 420),
        };
      },
      onPointerMove: ({ pointerId, clientX, clientY }) => {
        const start = press.current;
        if (
          pointerId === start.pointerId &&
          Math.hypot(clientX - start.clientX, clientY - start.clientY) > 10
        )
          release();
      },
      onPointerUp: release,
      onPointerCancel: release,
      onContextMenu: (event) => event.preventDefault(),
      onPointerEnter: (event) => event.pointerType === "mouse" && show(),
      onPointerLeave: () => {
        release();
        preview(null);
      },
      onFocus: (event) =>
        event.currentTarget.matches(":focus-visible") && show(),
      onBlur: () => preview(null),
    };
  }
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
  const abilities = ignitions(game, "you");
  const spellReady = you.spells.map((piece, zone) => {
    const cast = main && piece && setSpell(game, zone);
    return cast && (!cast.needs || cast.targets.length > 0);
  });
  const advance =
    phase === "battle"
      ? "Main 2"
      : phase === "main1" && turnNumber !== 1
        ? "Battle"
        : "End turn";
  const handIndex = sel?.handIndex;
  const card = defs[sel?.id];
  const focus =
    hover?.seq === game.seq ? hover : { unit: card, stats: sel?.stats };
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
      !!(
        info &&
        (!info.needs || info.targets.length) &&
        !invalidReason(game, {
          type: "activateSpell",
          handIndex: index,
          target: info.targets[0],
        })
      )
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
      const usable =
        mine &&
        main &&
        !sel &&
        !field &&
        (monster
          ? abilities.some((ability) => ability.zone === index)
          : spellReady[index]);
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
          hot
            ? "Available target"
            : ready
              ? "Can attack"
              : usable
                ? "Can activate"
                : "",
        ].join(" ");
      const forecast = move && battleForecast(game, "you", sel.attack, index);
      const clash =
        forecast &&
        (hidden
          ? "Hidden"
          : forecast.amountTo === "you"
            ? "Risk " + forecast.amount
            : forecast.amountTo === "rival"
              ? "Hit " + forecast.amount
              : forecast.destroyAttacker
                ? "Trade"
                : forecast.destroyDefender
                  ? "Break"
                  : "Hold");
      const incoming =
        monster &&
        pending?.attack &&
        (pending.attack.attackerSide === side
          ? pending.attack.attackerZone === index
          : pending.attack.target === index);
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
                      { className: "slot", "aria-hidden": true },
                      hot
                        ? "＋"
                        : h("i", { className: monster ? "blade" : "orbit" }),
                      !hot &&
                        h("small", {}, (monster ? "M" : "S") + (index + 1)),
                    ),
              (clash ||
                tribute ||
                (piece?.faceDown && mine) ||
                (monster && unit && piece.summonedTurn === turnNumber)) &&
                h(
                  "em",
                  {
                    className:
                      "marker" + (forecast?.amountTo === "you" ? " risky" : ""),
                  },
                  clash ||
                    (tribute ? "Tribute" : piece.faceDown ? "Set" : "Wait"),
                ),
            ),
        click,
        [
          field ? "field" : "zone",
          hot ? "is-hot" : "",
          (ready && !sel) || usable ? "is-ready" : "",
          selected ? "chosen" : "",
          incoming ? "in-clash" : "",
        ].join(" "),
        {
          key: label,
          title,
          "aria-label": title,
          "data-slot": kind + index,
          "data-boosted":
            (stats && (stats.atk > unit.atk || stats.def > unit.def)) ||
            undefined,
          "data-stance": stats ? piece.position : undefined,
          disabled: !hot && !unit,
          ...glance(unit, stats),
        },
      );
    }
    const piles = h(
      "div",
      { className: "stacks" },
      h(
        mine ? "button" : "span",
        mine
          ? {
              type: "button",
              className: "draw-pile",
              onClick: () => open({ deck: true }),
              "aria-label":
                "Your remaining deck, " + player.deck.length + " cards",
            }
          : {},
        h("b", {}, player.deck.length),
        " deck  ",
        h("b", {}, player.hand.length),
        " hand",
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
      const { window, spell, summon, attack, damage } = pending;
      const triggerId =
        spell?.cardId ??
        (summon
          ? game.players[summon.side].monsters[summon.zone]?.cardId
          : game.players[attack.attackerSide].monsters[attack.attackerZone]
              ?.cardId);
      const threat = defs[triggerId];
      prompt =
        window === "damage"
          ? "Block " + damage.amount + " damage or pass."
          : window === "attack"
            ? attack.target === "direct"
              ? "Stop the direct attack or pass."
              : "Defend M" + (attack.target + 1) + " or pass."
            : "Respond to " + threat.name + " or pass.";
      add("Review", () => open({ reaction: threat }), "");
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
      prompt =
        abilities.length || spellReady.some(Boolean)
          ? "Use a glowing field card or play from hand."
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
          const power = abilities.find((i) => i.zone === zone);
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
    if (!puzzle && (main || battle || pending) && !sel)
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
        h(
          "div",
          { className: "final-duel", "data-winner": winner },
          ...[you, rival].map((player, i) =>
            h(
              "div",
              { key: i },
              portrait(player.division),
              h("span", {}, (i ? "CPU" : "You") + " · " + player.name),
              h("strong", {}, player.lp + " LP"),
            ),
          ),
        ),
        h("p", {}, game.winReason),
        resultText && h("p", { className: "score" }, resultText),
        h(
          "p",
          {},
          "Turn " +
            turnNumber +
            (practice
              ? " · Practice"
              : " · Record " + record.wins + "–" + record.losses),
        ),
        winner === "you" &&
          onNext &&
          button(
            finalStage ? "Campaign ending" : "Next division",
            onNext,
            "primary",
          ),
        button(
          puzzle ? "Retry puzzle" : practice ? "Retry position" : "Rematch",
          onRematch,
          !onNext ? "primary" : "",
        ),

        button(
          puzzle ? "Puzzles" : practice ? "Exit practice" : "Divisions",
          onExit,
        ),
        h(
          "details",
          { className: "last-plays" },
          h("summary", {}, "Closing plays"),
          game.log
            .slice(-10)
            .map((item, i) =>
              h("p", { key: i, className: item.tone }, item.text),
            ),
        ),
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
        {
          title: "Card detail",
          close: panel.back ? () => open(panel.back) : close,
        },
        h(Face, { mode: "full", card: defs[panel.id], stats: panel.stats }),
        panel.stats &&
          ["atk", "def"].map((key) => {
            const base = defs[panel.id][key];
            const delta = panel.stats[key] - base;
            if (!delta) return null;
            return h(
              "div",
              { key, className: "stat-breakdown" },
              key.toUpperCase() + " · " + base + " base ",
              h("b", {}, (delta > 0 ? "+" : "−") + Math.abs(delta)),
              " = " + panel.stats[key],
            );
          }),
      );
    if (panel.reaction)
      return h(
        Sheet,
        { title: "Chain window", close },
        h(
          "section",
          { className: "chain-trigger" },
          h(Illustration, { card: panel.reaction }),
          h(
            "div",
            {},
            h("b", {}, panel.reaction.name),
            h("p", {}, panel.reaction.text),
          ),
        ),
        h("h3", {}, "Your responses"),
        chain.map((zone) => {
          const trap = defs[you.spells[zone].cardId];
          return h(
            "section",
            { key: zone, className: "response" },
            h(
              "div",
              { className: "chain-option" },
              h(Illustration, { card: trap }),
              h(
                "div",
                {},
                h("b", {}, "S" + (zone + 1) + " · " + trap.name),
                h("p", {}, trap.text),
              ),
            ),
            button(
              "Chain " + trap.name,
              () => act({ type: "activateResponse", zone }),
              "primary",
            ),
          );
        }),
        button("Pass", () => act({ type: "pass" })),
      );
    if (panel.deck || panel.grave) {
      // Reveal only your own remaining cards. Sort by name and ID to avoid
      // disclosing draw order, even when different cards share a title.
      const list = panel.deck
        ? [...you.deck].sort(
            (a, b) =>
              defs[a].name.localeCompare(defs[b].name) ||
              String(a).localeCompare(String(b)),
          )
        : [...game.players[panel.grave].gy].reverse();
      const count = list.filter((id) => defs[id].kind === "monster").length;
      return h(
        Sheet,
        { title: panel.deck ? "Your remaining deck" : "Graveyard", close },
        panel.deck &&
          list.length > 0 &&
          h(
            "p",
            {},
            count +
              " monsters · " +
              (list.length - count) +
              " spells & traps · Alphabetical",
          ),
        list.length
          ? list.map((id, i) => {
              const lost = defs[id];
              return button(
                h(
                  React.Fragment,
                  {},
                  h(Illustration, { card: lost }),
                  h(
                    "span",
                    {},
                    lost.name,
                    h(
                      "small",
                      {},
                      typeLabel(lost),
                      lost.kind === "monster"
                        ? " · " + lost.atk + " / " + lost.def
                        : "",
                    ),
                  ),
                ),
                () => open({ id, back: panel }),
                "grave-entry",
                { key: i },
              );
            })
          : "No cards here.",
      );
    }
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
        h(
          "p",
          {},
          practice
            ? "This ends practice without changing your record."
            : "This counts as a loss.",
        ),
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
          .map((item, i) =>
            h("p", { key: i, className: item.tone }, item.text),
          ),
      );
    return h(
      Sheet,
      {
        title: puzzle
          ? "Win this turn"
          : practice
            ? "Practice menu"
            : "Duel menu",
        close,
      },
      button(
        puzzle ? "Puzzles" : practice ? "Exit practice" : "Save & exit",
        onExit,
        "primary",
      ),
      puzzle && button("Retry puzzle", onRematch),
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
        "Reduce rival LP to zero or make them draw from an empty deck. Hold a card to read it. Tap your deck count for the remaining cards. " +
          (puzzle ? "Win before the next turn." : "Hint offers a legal play."),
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
    { className: "duel arena", "data-practice": practice },
    h(
      "header",
      { className: "hud" },
      h(Life, { player: rival, side: "rival", turn }),
      button(
        puzzle ? "Menu · Win now" : practice ? "Menu · Practice" : "Menu",
        () => open("menu"),
      ),
      h(Life, { player: you, side: "you", turn }),
    ),
    h(
      "div",
      {
        ref: table,
        className: "table-wrap",
        "data-turn": turn,
        style: {
          "--venue-x": (rival.division - 1) % 5,
          "--venue-y": Math.floor((rival.division - 1) / 5),
        },
      },
      h("span", { className: "strike", "aria-hidden": true }),
      h("span", { className: "astrolabe", "aria-hidden": true }),
      half("rival"),
      h(
        "div",
        { className: "phase-rail" },
        h("b", {}, "T" + turnNumber),
        phases.map((p) =>
          h(
            "span",
            {
              key: p,
              className: p === phase ? "is-now" : "",
              "aria-current": p === phase ? "step" : undefined,
            },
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
        focus.unit
          ? h(Face, {
              key: focus.unit.id,
              mode: "full",
              card: focus.unit,
              stats: focus.stats,
            })
          : h(
              React.Fragment,
              {},
              h("h3", {}, "Division powers"),
              power(rival),
              power(you),
              h("h3", {}, "Recent plays"),
              game.log
                .slice(-4, -1)
                .reverse()
                .map((entry) =>
                  h(
                    "div",
                    { key: entry.id, className: "record " + entry.tone },
                    entry.text,
                  ),
                ),
            ),
      ),
      h(
        "div",
        { className: "news", role: "status", title: game.log.at(-1)?.text },
        game.log.at(-1)?.text,
      ),
      h(
        "div",
        {
          className:
            "prompt" +
            (active && pending?.kind === "response" ? " counter" : ""),
          "aria-live": "polite",
        },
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
              { key: t.cardId, ...glance(defs[t.cardId]) },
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
                { key: id, "aria-label": defs[id].name, ...glance(defs[id]) },
              ),
            )
          : h("p", {}, "Hand empty"),
    ),
    overlay(),
  );
}
export { DuelBoard as ry };
