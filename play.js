import { portrait } from "./portraits.js";
import { ce as React, by } from "./runtime.js";
import { B1, Do, Hu, dn, zl, P1, powers } from "./engine.js";
import { Decks, validDeck } from "./decks.js";
import { ry as Board } from "./board.js";
import { dy as unlock, my as effect } from "./sound.js";
import {
  route,
  chapters,
  dispatches,
  daily,
  campaign,
  settle,
} from "./journey.js";

const {
  createElement: h,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
} = React;
const modes = {
  campaign: "Campaign",
  duel: "Free duel",
  daily: "Daily challenge",
};
const key = "arena-journey-v1";

const pad = (i) => String(i).padStart(2, "0");
const button = (label, onClick, className = "", extra = {}) =>
  h("button", { type: "button", onClick, className, ...extra }, label);
function read() {
  const initial = {
    division: 1,
    pace: "brisk",
    muted: false,
    wins: 0,
    losses: 0,
    history: [],
    stars: {},
    decks: {},
    saves: {},
  };
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (
      data &&
      Array.isArray(data.history) &&
      data.stars &&
      data.saves &&
      data.decks &&
      data.division >= 1 &&
      data.division <= 20
    )
      return data;
    const record = JSON.parse(localStorage.getItem("arena-record-v1"));
    return {
      ...initial,
      wins: Number(record?.wins) || 0,
      losses: Number(record?.losses) || 0,
      pace:
        localStorage.getItem("arena-pace-v1") === "cinema" ? "cinema" : "brisk",
    };
  } catch {
    return initial;
  }
}
function Sheet({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return h(
    "dialog",
    { ref, className: "sheet", onCancel: close, "aria-label": title },
    h("header", null, h("h2", null, title), button("Close", close)),
    children,
  );
}
function select(label, value, options, change) {
  return h(
    "label",
    null,
    label,
    h(
      "select",
      { value, onChange: (e) => change(Number(e.target.value)) },
      options.map(([id, name]) => h("option", { value: id, key: id }, name)),
    ),
  );
}
function App({ catalog }) {
  const [profile, setProfile] = useState(read);
  const [paused, setPaused] = useState(false);
  const [today, setToday] = useState(() => daily());
  useEffect(() => {
    const refresh = () =>
      setToday((old) => (old.day === daily().day ? old : daily()));
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [active, setActive] = useState(null);
  const [warning, warn] = useState("");
  const [sheet, show] = useState("");
  const [install, setInstall] = useState(null);
  const [mode, choose] = useState(
    profile.lastMode in modes ? profile.lastMode : "campaign",
  );
  const [level, setLevel] = useState(1);
  const [rival, setRival] = useState(0);
  const completed = Object.keys(profile.stars).length;
  const [stage, setStage] = useState(Math.min(19, completed));
  const divisions = React.useMemo(() => [null, ...Do(catalog)], [catalog]);
  const options = divisions.slice(1).map((d) => [d.id, d.faction]);
  const saved =
    mode === "daily" && profile.saves.daily?.match.day !== today.day
      ? null
      : profile.saves[mode];
  const match = active?.match,
    game = active?.game;
  const update = (delta) => setProfile((p) => ({ ...p, ...delta }));
  const close = () => show("");
  useLayoutEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(profile));
    } catch {
      warn(
        "Device storage unavailable. Progress will last only while this page stays open.",
      );
    }
  }, [profile]);
  useEffect(() => {
    const capture = (e) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener("beforeinstallprompt", capture);
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, []);
  useEffect(() => {
    if (game?.fx && !profile.muted) effect(game.fx.kind, false);
  }, [game?.fx?.id, match?.seed]);
  function enter(config) {
    setPaused(false);
    const { division, rival, level, mode } = config;
    const you = divisions[division],
      foe = divisions[rival];
    const deck = profile.decks[division];
    const match = {
      ...config,
      seed: config.seed ?? Math.floor(Math.random() * 2147483646) + 1,
      first: config.first ?? (Math.random() < 0.5 ? "you" : "rival"),
    };
    const game = B1({
      catalog,
      yourDivision: division,
      rivalDivision: rival,
      yourName: you.faction,
      rivalName: foe.faction,
      yourFaction: you.faction,
      rivalFaction: foe.faction,
      seed: match.seed,
      first: match.first,
      aiLevel: level,
      yourDeck:
        mode !== "daily" && validDeck(catalog, division, deck)
          ? deck
          : Hu(catalog, division, 1),
    });
    Object.assign(game, { yourDivision: division, rivalDivision: rival });
    const session = { match, game };
    update({ lastMode: mode, saves: { ...profile.saves, [mode]: session } });
    close();
    setActive(session);
  }
  function act(action) {
    if (!action || game.winner) return;
    const next = dn(game, action);
    if (next === game) return;
    const session = { match, game: next };
    if (next.winner) {
      setProfile((p) => settle(p, match, next));
      if (next.winner === "you" && match.mode === "campaign")
        setStage(Math.min(19, match.stage + 1));
    } else update({ saves: { ...profile.saves, [match.mode]: session } });
    setActive(session);
  }
  useEffect(() => {
    if (!game || game.winner || paused) return;
    const auto = !game.pending && ["draw", "standby"].includes(game.phase);
    if (!auto && zl(game) !== "rival") return;
    const timer = setTimeout(
      () => act(auto ? { type: "proceed" } : P1(game)),
      profile.pace === "cinema" ? 930 : auto ? 300 : 460,
    );
    return () => clearTimeout(timer);
  }, [game, profile.pace, paused]);
  const pace = (pace) => update({ pace });
  const mute = () => update({ muted: !profile.muted });
  if (game)
    return h(
      React.Fragment,
      null,
      warning && h("div", { role: "alert" }, warning),
      h(Board, {
        key: match.seed,
        game,
        muted: profile.muted,
        pace: profile.pace,
        opening: false,
        onPause: setPaused,
        finalStage: match.stage === 19,
        resultText:
          game.winner === "you" && match.mode === "campaign"
            ? "Stage " +
              (match.stage + 1) +
              " · " +
              (1 +
                Number(game.players.you.lp >= 4000) +
                Number(game.turnNumber <= 12)) +
              " / 3 stars"
            : "",
        record: profile,
        onPace: pace,
        onAction: act,
        onMute: mute,
        onExit: () => {
          setPaused(false);
          setActive(null);
        },
        onRematch: () =>
          enter(
            match.mode === "daily"
              ? match
              : { ...match, seed: undefined, first: undefined },
          ),
        onNext:
          match.mode === "campaign" && game.winner === "you"
            ? () => {
                if (match.stage === 19) {
                  setActive(null);
                  show("ending");
                } else enter(campaign(match.stage + 1, match.division));
              }
            : undefined,
      }),
    );
  const division = mode === "daily" ? today.division : profile.division;
  const home = divisions[division];
  const enemy =
    divisions[
      mode === "campaign"
        ? route[stage]
        : mode === "daily"
          ? today.rival
          : rival
    ];
  const config = () =>
    mode === "campaign"
      ? campaign(stage, division)
      : mode === "daily"
        ? today
        : {
            mode,
            division,
            rival:
              rival || 1 + ((division + Math.floor(Math.random() * 19)) % 20),
            level,
          };
  const starCount = Object.values(profile.stars).reduce((a, b) => a + b, 0);
  const start = () => enter(config());
  const power = (id) =>
    h(
      "p",
      { className: "power" },
      h("strong", null, powers[id].name + " · "),
      powers[id].text,
    );
  if (sheet === "deck")
    return h(Decks, {
      catalog,
      division,
      deck: profile.decks[division] || null,
      onClose: close,
      onSave: (ids) => {
        update({ decks: { ...profile.decks, [division]: ids } });
        close();
      },
    });
  return h(
    "main",
    { className: "home" },
    h(
      "header",
      { className: "mast" },
      h(
        "div",
        { className: "wordmark" },
        h("img", { src: "/icon-180.png", alt: "" }),
        "Agentic Arena",
      ),
      h(
        "nav",
        null,
        button("Record", () => show("record")),
        button("How to play", () => show("guide")),
        button("Settings", () => show("settings")),
      ),
    ),
    warning && h("p", { role: "alert" }, warning),
    h(
      "div",
      { className: "wrap" },
      h(
        "nav",
        { className: "modes" },
        Object.entries(modes).map(([id, label]) =>
          button(label, () => choose(id), "", {
            key: id,
            "aria-pressed": mode === id,
          }),
        ),
      ),
      h(
        "section",
        { className: "keyart" },
        h(
          "div",
          { className: "scene" },
          h(
            "small",
            null,
            mode === "campaign"
              ? "CHAPTER " +
                  pad(1 + Math.floor(stage / 5)) +
                  "   /   " +
                  chapters[Math.floor(stage / 5)]
              : mode === "daily"
                ? "UTC  /  " + new Date().toISOString().slice(0, 10)
                : "EXHIBITION   /   8,000 LP",
          ),
          h(
            "h1",
            null,
            mode === "campaign"
              ? enemy.arena
              : mode === "daily"
                ? "Daily challenge"
                : "Free duel",
          ),
          h(
            "p",
            null,
            mode === "campaign"
              ? dispatches[stage]
              : mode === "daily"
                ? "One fixed deal for everyone. Command " +
                  home.faction +
                  " against " +
                  enemy.faction +
                  " on Fierce. Resets at midnight UTC."
                : "Pick a rival or take a random matchup. Try a new deck and learn its timing.",
          ),
          h(
            "div",
            { className: "launch" },
            saved &&
              button(
                "Resume · Turn " + saved.game.turnNumber,
                () => setActive(saved),
                "gold",
              ),
            button(
              saved
                ? "New match"
                : mode === "campaign"
                  ? "Fight " + enemy.overseer
                  : mode === "daily" && profile.dailyWin === today.day
                    ? "Play again"
                    : "Start duel",
              () => (saved ? show("replace") : start()),
              saved ? "" : "gold",
            ),
          ),
          saved &&
            h(
              "span",
              null,
              "Saved · " +
                saved.game.players.you.name +
                " vs " +
                saved.game.players.rival.name,
            ),
          mode === "daily" &&
            profile.dailyWin === today.day &&
            h("strong", null, "Challenge cleared"),
        ),
      ),
      mode === "campaign" &&
        h(
          "section",
          { className: "route" },
          h(
            "div",
            null,
            h("strong", null, "Stage " + pad(stage + 1) + " / 20"),
            button(completed === 20 ? "Crown secured" : "Campaign map", () =>
              show(completed === 20 ? "ending" : "map"),
            ),
            h("span", null, starCount + " / 60 ★"),
          ),
          h(
            "div",
            { className: "track" },
            route.map((id, i) =>
              button(
                pad(i + 1),
                () => setStage(i),
                profile.stars[i] ? "cleared" : "",
                {
                  key: id,
                  disabled: i > completed,
                  "aria-pressed": stage === i,
                  "aria-label":
                    "Stage " + (i + 1) + " " + divisions[id].faction,
                  title: divisions[id].arena,
                },
              ),
            ),
          ),
        ),
      h(
        "div",
        { className: "sides" },
        h(
          "section",
          null,
          portrait(division),
          h("small", null, "YOUR DIVISION   /   " + home.overseer),
          mode === "daily"
            ? h("h2", null, home.faction)
            : select("Division", division, options, (id) =>
                update({ division: id }),
              ),
          power(division),
          mode !== "daily" &&
            button(
              (profile.decks[division] ? "Custom" : "Starter") + " deck · Edit",
              () => show("deck"),
            ),
        ),
        h(
          "section",
          null,
          enemy && portrait(enemy.id),
          h("small", null, "RIVAL   /   " + (enemy?.overseer || "UNKNOWN")),
          mode === "duel"
            ? select(
                "Opponent",
                rival,
                [[0, "Random rival"], ...options],
                setRival,
              )
            : h("h2", null, enemy.faction),
          enemy
            ? power(enemy.id)
            : h("p", null, "Draw a rival from the other 19 divisions."),
          mode === "duel"
            ? select(
                "Difficulty",
                level,
                [
                  [1, "Measured"],
                  [2, "Fierce"],
                ],
                setLevel,
              )
            : h(
                "span",
                null,
                config().level === 1 ? "Measured rival" : "Fierce rival",
              ),
        ),
      ),
    ),
    sheet === "replace" &&
      h(
        Sheet,
        { title: "Replace saved match?", close },
        h(
          "p",
          null,
          "Starting over ends the current " +
            modes[mode].toLowerCase() +
            ". Other modes keep their saves.",
        ),
        button("Replace and play", start, "gold"),
      ),
    sheet === "map" &&
      h(
        Sheet,
        { title: "Campaign map", close },
        h(
          "p",
          null,
          "Earn a star for victory, one for finishing with at least 4,000 LP and one for winning by turn 12. Your best result counts.",
        ),
        route.map((id, i) =>
          button(
            pad(i + 1) +
              "   " +
              divisions[id].faction +
              "  " +
              "★".repeat(profile.stars[i] || 0),
            () => {
              setStage(i);
              close();
            },
            "maprow",
            { key: id, disabled: i > completed },
          ),
        ),
      ),
    sheet === "ending" &&
      h(
        Sheet,
        { title: "The council restored", close },
        h(
          "p",
          null,
          "The rings above the core go dark. One by one, twenty independent signals return. The first vote opens the campus gates.",
        ),
        h("h3", null, "Champion · " + starCount + " / 60 stars"),
        button("Revisit stages", () => show("map"), "gold"),
      ),
    sheet === "guide" &&
      h(
        Sheet,
        { title: "How to play", close },
        h("h3", null, "Break their 8,000 Life Points"),
        h(
          "p",
          null,
          "You also win if the rival must draw from an empty deck. The first player skips the first draw and battle.",
        ),
        h("h3", null, "Build a front line"),
        h(
          "p",
          null,
          "Choose a Level 4 or lower monster from your hand. Summon it to attack or set it face down to defend. You get one normal summon or set per turn. Level 5–6 costs one monster, Level 7+ costs two.",
        ),
        h("h3", null, "Set a trap"),
        h(
          "p",
          null,
          "Play spells during your main phases. Set traps before you need them. When a response opens, chain a trap or pass to let the action resolve.",
        ),
        h("h3", null, "Strike"),
        h(
          "p",
          null,
          "Monsters wait a turn before attacking. Beat an attacker’s ATK to destroy it and deal the difference. Beat DEF to destroy a defender without damage. Hit an empty front line directly. End your turn after your second main phase.",
        ),
        button("Campaign scoring", () => show("map")),
      ),
    sheet === "settings" &&
      h(
        Sheet,
        { title: "Settings", close },
        button(profile.muted ? "Sound off" : "Sound on", mute),
        button("Pace · " + profile.pace, () =>
          pace(profile.pace === "brisk" ? "cinema" : "brisk"),
        ),
        h(
          "p",
          null,
          "Decks, progress and one match per mode save on this device. Finish loading online once before playing offline.",
        ),
        install &&
          button("Install game", () => {
            install.prompt();
            setInstall(null);
          }),
      ),
    sheet === "record" &&
      h(
        Sheet,
        { title: "Match record", close },
        h("h3", null, profile.wins + " wins · " + profile.losses + " losses"),
        !profile.history.length &&
          h("p", null, "Your last 20 results will appear here."),
        profile.history.map((m, i) =>
          h(
            "p",
            { key: i },
            h(
              "strong",
              null,
              m.winner === "you"
                ? "Won"
                : m.winner === "rival"
                  ? "Lost"
                  : "Draw",
            ),
            " · " +
              divisions[m.division].faction +
              " vs " +
              divisions[m.rival].faction,
            h("br"),
            modes[m.mode] + " · Turn " + m.turns + " · " + m.reason,
          ),
        ),
      ),
  );
}
const root = by.createRoot(document.getElementById("root"));
window.addEventListener(
  "pointerdown",
  () => {
    try {
      unlock();
    } catch {}
  },
  { once: true },
);
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
fetch("/data/card-art-catalog.json")
  .then((r) => r.json())
  .then((catalog) => {
    if (catalog.length !== 1200) throw Error();
    root.render(h(App, { catalog }));
  })
  .catch(() =>
    root.render(button("Catalog unavailable · Retry", () => location.reload())),
  );
