import { Face } from "./board.js";
import { deal } from "./journey.js";
import { ce as React } from "./runtime.js";
import {
  Ma,
  Hu,
  Do,
  validDeck,
  competitiveDeck,
  competitiveIssue,
} from "./engine.js";

export { validDeck };

const { createElement: h, useState, useMemo, useRef, useEffect } = React;
const PAGE = 24;
const defaults = {
  query: "",
  group: "",
  kind: "",
  sort: "",
  rarity: "",
  available: false,
  page: 0,
};
const types = {
  monster: "Monster",
  trap: "Trap",
  field: "Field spell",
  continuous: "Continuous spell",
  equip: "Equip spell",
  spell: "Spell",
};
const basic = (card) => card.kind === "monster" && card.level <= 4;
const ultimate = (card) => card.effect === "wipe";

function composition(cards, division) {
  return {
    basic: cards.filter(basic).length,
    home: cards.filter((c) => c.division === division).length,
    ultimate: cards.filter(ultimate).length,
    monsters: cards.filter((c) => c.kind === "monster").length,
    traps: cards.filter((c) => c.kind === "trap").length,
  };
}

function issue(cards, division) {
  const counts = composition(cards, division);
  if (counts.ultimate > 1) return "Limit 1 Ultimate";
  if (counts.basic < 12) return "Keep 12 low levels";
  if (counts.home < 20) return "Keep 20 home cards";
  return "";
}

function button(label, onClick, props = {}) {
  return h("button", { type: "button", onClick, ...props }, label);
}

export function Decks({
  catalog,
  division,
  competitive,
  deck,
  onSave,
  onClose,
}) {
  const { starter, divisions, byID, cards } = useMemo(() => {
    const cards = catalog.map((raw) => {
      const c = Ma(raw);
      return {
        ...c,
        search: [
          c.id,
          c.name,
          c.faction,
          c.role,
          c.catalogType,
          c.rarity,
          c.text,
          c.effect,
        ]
          .join(" ")
          .toLowerCase(),
      };
    });
    return {
      starter: competitive
        ? competitiveDeck(catalog, division)
        : Hu(catalog, division, 1),
      divisions: Do(catalog),
      byID: new Map(cards.map((c) => [c.id, c])),
      cards,
    };
  }, [catalog, division, competitive]);
  const home = divisions[division - 1].faction;
  const [history, setHistory] = useState(() => [
    validDeck(catalog, division, deck) &&
    (!competitive || !competitiveIssue(catalog, division, deck))
      ? deck
      : null,
  ]);
  const [mine, setMine] = useState(true);
  const [picked, pick] = useState(null);
  const [filter, setFilter] = useState(defaults);
  const [message, say] = useState("");
  const [discard, setDiscard] = useState(false);
  const [preview, inspect] = useState(null);
  const [hand, setHand] = useState(null);
  const gallery = useRef(null);
  const scroller = useRef(null);
  const prompt = useRef(null);
  const saved = history.at(-1);
  const ids = saved || starter;
  const current = ids.map((id) => byID.get(id));
  const counts = composition(current, division);
  const { query, kind, group, sort, rarity, available, page } = filter;
  const terms = query.trim().toLowerCase().split(/\s+/);
  function blocked(c) {
    if (!mine && ids.includes(c.id)) return "In deck";
    if (!picked) return "";
    const incoming = mine ? picked : c;
    const outgoing = mine ? c : picked;
    if (
      competitive &&
      incoming.kind !== "monster" &&
      current.filter(
        (x) =>
          x !== outgoing &&
          x.kind !== "monster" &&
          x.effect === incoming.effect,
      ).length >= 3
    )
      return "Effect limit · 3";
    return issue(
      current.map((x) => (x === outgoing ? incoming : x)),
      division,
    );
  }
  const matches = (mine ? current : cards).filter(
    (c) =>
      (!group ||
        (group === "shared"
          ? c.division == null
          : String(c.division) === group)) &&
      (!kind || (kind === "basic" ? basic(c) : c.kind === kind)) &&
      (!rarity || c.rarity === rarity) &&
      terms.every((term) => c.search.includes(term)) &&
      (!available || !blocked(c)),
  );
  if (sort === "name") matches.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort) matches.sort((a, b) => b[sort] - a[sort]);
  else
    matches.sort(
      (a, b) =>
        Number(b.division === division) - Number(a.division === division) ||
        b.level - a.level,
    );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE));
  function change(next) {
    setFilter({ ...filter, page: 0, ...next });
    scroller.current.scrollTop = 0;
  }
  function draw() {
    const seed = 1 + Math.floor(Math.random() * 2147483646);
    const game = deal(
      catalog,
      {
        mode: "duel",
        first: "you",
        level: competitive ? 3 : 1,
        division,
        rival: division,
        seed,
      },
      ids,
    );
    browse(true);
    setHand(game.players.you.hand.map((id) => byID.get(id)));
  }
  function browse(next, selection = null) {
    setHand(null);
    inspect(null);
    pick(selection);
    setMine(next);
    change(defaults);
    say("");
  }
  function commit(next, text) {
    setHistory([...history, next]);
    browse(true);
    say(text);
  }
  function swap(incoming, outgoing) {
    const updated = ids.map((id) => (id === outgoing.id ? incoming.id : id));
    if (competitive) {
      const reason = competitiveIssue(catalog, division, updated);
      if (reason) return say(reason);
    }
    if (!validDeck(catalog, division, updated))
      return say("This exchange is unavailable. Check the deck limits.");
    commit(updated, incoming.name + " replaced " + outgoing.name + ".");
  }
  function close() {
    if (history.length === 1) return onClose();
    setDiscard(true);
  }
  useEffect(() => {
    if (discard) prompt.current.showModal();
  }, [discard]);
  const results = hand || matches;
  const viewed = results[preview];
  useEffect(() => {
    if (viewed) {
      if (!gallery.current.open) gallery.current.showModal();
      gallery.current.scrollTop = 0;
    }
  }, [viewed]);
  useEffect(() => {
    const listener = (e) => {
      if (viewed) {
        if (e.key === "ArrowLeft" && preview > 0) inspect(preview - 1);
        if (e.key === "ArrowRight" && preview < results.length - 1)
          inspect(preview + 1);
        return;
      }
      if (
        e.key !== "Escape" ||
        discard ||
        e.defaultPrevented ||
        e.target.tagName === "SELECT"
      )
        return;
      e.preventDefault();
      if (hand) browse(true);
      else if (query) change({ query: "" });
      else if (picked) browse(!mine);
      else close();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  function select(field, title, values) {
    return h(
      "select",
      {
        "aria-label": title,
        value: filter[field],
        onChange: (e) => change({ [field]: e.target.value }),
      },
      h("option", { value: "" }, title),
      Object.entries(values).map(([value, label]) =>
        h("option", { key: value, value }, label),
      ),
    );
  }
  function swapButton(c) {
    const problem = blocked(c);
    const action =
      problem ||
      (picked
        ? mine
          ? "Remove this"
          : "Add this"
        : mine
          ? "Replace"
          : "Swap in");
    return button(
      action,
      () => {
        if (!picked) browse(!mine, c);
        else if (mine) swap(picked, c);
        else swap(c, picked);
      },
      {
        disabled: !!problem,
        "aria-label": action + " · " + c.name,
        className: "dk-swap" + (picked ? " dk-apply" : ""),
      },
    );
  }
  function tile(c, index) {
    return h(
      "article",
      { key: c.id, className: "dk-tile" },
      button(
        h(Face, { card: c, mode: "inhand" }),
        () => inspect(page * PAGE + index),
        {
          className: "dk-view",
          "aria-label": "Inspect " + c.name,
          "aria-haspopup": "dialog",
        },
      ),
      hand && h("p", null, c.text),
      swapButton(c),
    );
  }
  function comparison(candidate) {
    const adding = mine ? picked : candidate;
    const removing = mine ? candidate : picked;
    const changes = [];
    function delta(name, before, after) {
      const difference = after - before;
      if (difference)
        changes.push(name + (difference > 0 ? " +" : " ") + difference);
    }
    if (adding.kind === "monster" && removing.kind === "monster") {
      delta("ATK", removing.atk, adding.atk);
      delta("DEF", removing.def, adding.def);
    }
    delta("Low level", Number(basic(removing)), Number(basic(adding)));
    delta(
      "Home",
      Number(removing.division === division),
      Number(adding.division === division),
    );
    return h(
      "div",
      { className: "dk-meta" },
      h("b", null, mine ? "Adding " : "Removing ", picked.name),
      changes.length > 0 && h("div", null, changes.join(" · ")),
      h(
        "details",
        { key: candidate.id },
        h("summary", null, "Compare effects"),
        h("p", null, h("strong", null, removing.name, " · "), removing.text),
        h("p", null, h("strong", null, adding.name, " · "), adding.text),
      ),
    );
  }
  function dismiss() {
    const next = Math.floor(preview / PAGE);
    inspect(null);
    if (next !== page) change({ page: next });
    requestAnimationFrame(() =>
      scroller.current?.querySelectorAll(".dk-view")[preview % PAGE]?.focus(),
    );
  }
  return h(
    "main",
    { className: "dk" },
    h(
      "header",
      null,
      button("Back", close),
      h(
        "h1",
        null,
        home,
        " ",
        h(
          "span",
          null,
          "/ ",
          competitive ? "Competitive" : saved ? "Custom" : "Starter",
        ),
      ),
      button("Save deck", () => onSave(saved), {
        className: "dk-apply",
        disabled: !!picked,
      }),
    ),
    h(
      "div",
      { className: "dk-tray" },
      picked
        ? h(
            "div",
            { className: "dk-choice" },
            h(
              "div",
              { role: "status" },
              h("b", null, picked.name),
              mine ? " · Choose a card to remove" : " · Choose a replacement",
            ),
            button("Cancel", () => browse(!mine)),
          )
        : h(
            "div",
            { className: "dk-tabs" },
            button("Deck · " + ids.length, () => browse(true), {
              "aria-pressed": mine && !hand,
            }),
            button("Catalog", () => browse(false), { "aria-pressed": !mine }),
            button("Test hand", draw, { "aria-pressed": !!hand }),
            button(
              "Undo",
              () => {
                setHistory(history.slice(0, -1));
                browse(true);
                say("Last edit undone.");
              },
              { disabled: history.length < 2 },
            ),
            button(
              "Starter",
              () => commit(null, "Starter restored. Save to use it."),
              { disabled: !saved },
            ),
          ),
      h(
        "div",
        { className: "dk-counts" },
        counts.monsters,
        " monsters · ",
        40 - counts.monsters - counts.traps,
        " spells · ",
        counts.traps,
        " traps",
        h(
          "details",
          null,
          h("summary", { "aria-label": "Deck rules" }, "Rules"),
          h(
            "div",
            null,
            "40 unique cards · At least 20 from ",
            home,
            " (",
            counts.home,
            ") · 12+ monsters at level 4 or below (",
            counts.basic,
            ") · One Ultimate max (",
            counts.ultimate,
            ")",
            competitive && " · Limit three per spell or trap effect",
          ),
        ),
      ),
      h("div", { className: "dk-feedback", role: "status" }, message),
    ),
    h(
      "section",
      {
        className: "dk-list",
        tabIndex: -1,
        ref: scroller,
        "aria-label": "Card results",
      },
      hand
        ? h(
            "div",
            { className: "dk-sample" },
            h(
              "span",
              { role: "status" },
              h("b", null, "Opening hand"),
              " · ",
              hand.filter(basic).length,
              " ready to summon without tribute",
            ),
            button("Deal again", draw, { className: "dk-apply" }),
          )
        : h(
            React.Fragment,
            null,
            h(
              "div",
              { className: "dk-filters" },
              h("input", {
                type: "search",
                "aria-label": "Search cards",
                placeholder: "Search names, effects, roles…",
                value: query,
                onChange: (e) => change({ query: e.target.value }),
              }),
              select("group", "Division", {
                ...Object.fromEntries(divisions.map((d) => [d.id, d.faction])),
                shared: "Shared cards",
              }),
              select("kind", "Type", { basic: "Level 4 or below", ...types }),
              select(
                "rarity",
                "Rarity",
                Object.fromEntries(
                  ["Legendary", "Epic", "Rare", "Uncommon", "Common"].map(
                    (r) => [r, r],
                  ),
                ),
              ),
              select("sort", "Sort", {
                name: "Name",
                atk: "Highest ATK",
                def: "Highest DEF",
                level: "Highest level",
              }),
            ),
            h(
              "div",
              { className: "dk-pages" },
              h(
                "span",
                { role: "status" },
                matches.length.toLocaleString(),
                matches.length === 1 ? " card" : " cards",
                matches.length
                  ? h("span", null, "Page " + (page + 1) + " / " + pages)
                  : "",
              ),
              (!mine || picked) &&
                button(
                  picked ? "Legal only" : "Not in deck",
                  () => change({ available: !available }),
                  { "aria-pressed": available },
                ),
              button("Prev", () => change({ page: page - 1 }), {
                "aria-label": "Previous",
                disabled: page === 0,
              }),
              button("Next", () => change({ page: page + 1 }), {
                disabled: page >= pages - 1,
              }),
            ),
          ),
      results.length
        ? h(
            "div",
            { className: "dk-grid" },
            results.slice(page * PAGE, (page + 1) * PAGE).map(tile),
          )
        : h(
            "div",
            { className: "dk-empty" },
            "No matching cards. ",
            button("Clear filters", () => change(defaults)),
          ),
      !hand &&
        page < pages - 1 &&
        button(
          "Next page",
          () => {
            change({ page: page + 1 });
            scroller.current.focus();
          },
          { className: "dk-next" },
        ),
    ),
    viewed &&
      h(
        "dialog",
        {
          ref: gallery,
          className: "dk-gallery",
          "aria-label": "Inspect card",
          onCancel: (e) => {
            e.preventDefault();
            dismiss();
          },
          onClick: (e) => {
            if (e.target === gallery.current) dismiss();
          },
        },
        h(
          "div",
          null,
          h(
            "nav",
            null,
            button("Close", dismiss),
            h(
              "span",
              { "aria-live": "polite" },
              preview + 1,
              " / ",
              results.length,
            ),
            button("Prev", () => inspect(preview - 1), {
              disabled: preview === 0,
            }),
            button("Next", () => inspect(preview + 1), {
              disabled: preview === results.length - 1,
            }),
          ),
          h(
            "div",
            { "aria-live": "polite", "aria-atomic": true },
            h(Face, { card: viewed, mode: "full" }),
          ),
          picked
            ? comparison(viewed)
            : h(
                "div",
                { className: "dk-meta" },
                viewed.role,
                " · ",
                viewed.catalogType,
              ),
          swapButton(viewed),
        ),
      ),
    discard &&
      h(
        "dialog",
        {
          ref: prompt,
          onCancel: () => setDiscard(false),
          "aria-label": "Discard changes?",
        },
        h("h2", null, "Discard deck changes?"),
        button("Keep editing", () => setDiscard(false)),
        button("Discard", onClose),
      ),
  );
}
