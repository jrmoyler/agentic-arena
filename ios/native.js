// Loaded only by the native build, before the game reads its saved profile.
const post = message => window.webkit.messageHandlers.arena.postMessage(message);
const entries = new Map(Object.entries(window.arenaSaved || {}));
delete window.arenaSaved;
const storage = {
  getItem: key => entries.get(key) ?? null,
  setItem(key, value) {
    if (!key.startsWith("arena-")) throw new Error("Unknown game save");
    const text = String(value);
    if (entries.get(key) === text) return;
    post({key, value: text});
    entries.set(key, text);
  },
  removeItem(key) {
    if (entries.has(key)) {
      post({key, remove: true});
      entries.delete(key);
    }
  }
};
const enabled = () => storage.getItem("arena-haptics") !== "off";
const feedback = kind => {
  if (!enabled()) return;
  if (["attack", "destroy", "damage"].includes(kind)) post("impact");
  if (["chain", "set", "summon"].includes(kind)) post("select");
  if (kind === "win" || kind === "loss") post(kind);
};
function pause() {
  if (!document.querySelector("dialog[open]")) document.querySelector(".duel .hud > button")?.click();
}
window.arenaNative = {storage, feedback, pause};
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

function attach(sheet) {
  if (sheet.querySelector("[data-native]")) return;
  const label = sheet.getAttribute("aria-label");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.dataset.native = "";
  if (label === "Settings") {
    const refresh = () => btn.textContent = enabled() ? "Haptics on" : "Haptics off";
    refresh();
    btn.onclick = () => {
      storage.setItem("arena-haptics", enabled() ? "off" : "on");
      refresh();
      feedback("set");
    };
    sheet.append(btn);
  } else if (["You win","You lose","Draw"].includes(label) && !sheet.closest('[data-practice="true"]')) {
    feedback(label === "You win" ? "win" : label === "You lose" ? "loss" : "");
    btn.textContent = "Share result";
    btn.onclick = () => post("share");
    (sheet.firstElementChild || sheet).append(btn);
  }
}
const root = document.getElementById("root");
let ready = false;
new MutationObserver(() => {
  if (!ready && root.querySelector("button") && !root.textContent.includes("Catalog unavailable")) {
    ready = true;
    post("ready");
  }
  root.querySelectorAll("dialog").forEach(attach);
}).observe(root, {childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"]});
