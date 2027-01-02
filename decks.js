import { portrait } from "./portraits.js";
import { ce as React } from "./runtime.js";
import {
  Ma,
  Hu,
  Do,
  validDeck,
  competitiveDeck,
  competitiveIssue,
} from "./engine.js";
import { renderCardIllustration } from "./assets/card-illustration-core.js";
export { validDeck };

const { createElement: h, useState, useMemo, useRef, useEffect } = React;
const PAGE = 24;
const defaults = { query: "", group: "", kind: "", sort: "", page: 0 };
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

const Art = React.memo(({ raw }) =>
  raw.type === "Overseer"
    ? portrait(raw.division, "dk-art", raw.id)
    : h("div", {
        className: "dk-art",
        "aria-hidden": true,
        dangerouslySetInnerHTML: { __html: renderCardIllustration(raw) },
      }),
);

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
        raw,
        search: [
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
  const scroller = useRef(null);
  const prompt = useRef(null);
  const saved = history.at(-1);
  const ids = saved || starter;
  const current = ids.map((id) => byID.get(id));
  const counts = composition(current, division);
  const { query, kind, group, sort, page } = filter;
  const matches = (mine ? current : cards).filter(
    (c) =>
      (!group ||
        (group === "shared"
          ? c.division == null
          : String(c.division) === group)) &&
      (!kind || (kind === "basic" ? basic(c) : c.kind === kind)) &&
      c.search.includes(query.trim().toLowerCase()),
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
  function browse(next, selection = null) {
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
  useEffect(() => {
    const listener = (e) => {
      if (
        e.key !== "Escape" ||
        discard ||
        e.defaultPrevented ||
        e.target.tagName === "SELECT"
      )
        return;
      e.preventDefault();
      if (query) change({ query: "" });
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
  function tile(c) {
    const inDeck = ids.includes(c.id);
    const incoming = mine ? picked : c;
    const outgoing = mine ? c : picked;
    const overLimit =
      competitive &&
      picked &&
      incoming.kind !== "monster" &&
      current.filter((x) => x !== outgoing && x.effect === incoming.effect)
        .length >= 3;
    const problem =
      !mine && inDeck
        ? "In deck"
        : overLimit
          ? "Effect limit · 3"
          : picked
            ? issue(
                current.map((x) => (x === outgoing ? incoming : x)),
                division,
              )
            : "";
    const action =
      problem ||
      (picked
        ? mine
          ? "Remove this"
          : "Add this"
        : mine
          ? "Replace"
          : "Swap in");
    return h(
      "article",
      { key: c.id, className: "dk-tile", "data-kind": c.kind },
      h(Art, { raw: c.raw }),
      h(
        "div",
        { className: "dk-info" },
        h("small", null, types[c.kind], c.level ? " · Lv " + c.level : ""),
        h("h3", null, c.name),
        h("div", { className: "dk-origin" }, c.faction, " · ", c.rarity),
        c.level > 0 && h("strong", null, "ATK ", c.atk, "  DEF ", c.def),
        h("p", null, c.text),
      ),
      button(
        action,
        () => (picked ? swap(incoming, outgoing) : browse(!mine, c)),
        {
          disabled: !!problem,
          "aria-label": action + " · " + c.name,
          className: picked ? "dk-apply" : "",
        },
      ),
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
              "aria-pressed": mine,
            }),
            button("Catalog", () => browse(false), { "aria-pressed": !mine }),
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
      h(
        "p",
        { className: "dk-rules" },
        "Keep 40 unique cards, including at least 20 from ",
        home,
        " (",
        counts.home,
        ") and 12 monsters at level 4 or below (",
        counts.basic,
        "). Limit one Ultimate.",
        competitive &&
          " Competitive decks allow three cards per spell or trap effect.",
      ),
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
          " cards",
          matches.length ? " · " + (page + 1) + " / " + pages : "",
        ),
        button("Previous", () => change({ page: page - 1 }), {
          disabled: page === 0,
        }),
        button("Next", () => change({ page: page + 1 }), {
          disabled: page >= pages - 1,
        }),
      ),
      matches.length
        ? h(
            "div",
            { className: "dk-grid" },
            matches.slice(page * PAGE, (page + 1) * PAGE).map(tile),
          )
        : h(
            "div",
            { className: "dk-empty" },
            "No matching cards. ",
            button("Clear filters", () => change(defaults)),
          ),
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
