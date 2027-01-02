// WKWebView file origins cannot reliably fetch JSON or module graphs.
// Bundle them as classic JS and make arena assets relative to index.html.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const ios = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(ios, "..");
const out = join(ios, "Game");
const read = file => readFileSync(join(root, file), "utf8");
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const catalog = JSON.parse(read("data/card-art-catalog.json"));
assert.equal(catalog.length, 1200);
const assets = [];
function copy(dir) {
  mkdirSync(join(out, dir), {recursive: true});
  for (const file of readdirSync(join(root, dir))) {
    if (!/\.(png|webp|jpe?g|woff2?|mp3|m4a|wav|ogg|avif)$/i.test(file)) continue;
    const path = join(dir, file);
    copyFileSync(join(root, path), join(out, path));
    assets.push(path);
  }
}
for (const dir of ["", "assets", "art"]) copy(dir);
for (let i = 0; i < 57; ++i) assert(assets.includes("art/" + i + ".webp"));
const relative = s => s.replace(/url\((["']?)\//g, "url($1")
  .replace(/(["'])\/(?=[\w.-]+\.(?:png|webp|jpe?g|wav|m4a|mp3|woff2?)["'])/g, "$1");
const source = read("index.html");
const modules = [...source.matchAll(/<script type="module" src="\/([^"]+)"/g)].map(m => m[1]);
assert(modules.includes("play.js"));
let css = "";
for (const [, file] of source.matchAll(/<link rel="stylesheet" href="\/([^"]+)"/g)) {
  css += relative(read(file)) + "\n";
}
assert(css.includes(".duel"));
writeFileSync(join(out, "arena.css"), css);
let html = source.replace(/\s*<link [^>]*>/g, "").replace(/\s*<script [^>]*><\/script>/g, "")
  .replace("</head>", `  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src file: 'unsafe-inline'; img-src file: data: blob:; script-src file:; font-src file:; media-src file: blob:; base-uri 'none'; form-action 'none'">
    <link rel="stylesheet" href="arena.css">
    <script defer src="arena.js"></script>
  </head>`);
writeFileSync(join(out, "index.html"), html);
await build({
  absWorkingDir: root, bundle: true, format: "iife", target: "safari17",
  stdin: { contents: ["ios/native.js", ...modules].map(p => 'import "./' + p + '";').join("\n"), resolveDir: root },
  outfile: join(out, "arena.js"),
  define: {localStorage: "window.arenaNative.storage"},
  plugins: [{
    name: "offline-arena",
    setup(builder) {
      builder.onLoad({filter: /\.js$/}, ({path}) => {
        let contents = relative(readFileSync(path, "utf8"));
        if (path === join(root, "play.js")) {
          const fetchCatalog = 'fetch("/data/card-art-catalog.json")';
          assert(contents.includes(fetchCatalog), "Review catalog loader for native build");
          contents = contents.replace(fetchCatalog, () => "Promise.resolve({json: () => " + JSON.stringify(catalog) + "})")
            .replace(/if \("serviceWorker" in navigator\)\s+navigator\.serviceWorker\.register[^;]+;/, "")
            .replace("Finish loading online once before playing offline.", "All cards and duels are available offline.");
          assert(!contents.includes("serviceWorker.register"));
        }
        return {contents, loader:"js"};
      });
    }
  }]
});
console.log("Packaged", assets.length, "local assets and", catalog.length, "cards.");
