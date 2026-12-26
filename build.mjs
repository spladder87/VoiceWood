import { build } from "esbuild";
import {
  writeFileSync as write,
  readFileSync as read,
  copyFileSync as copy,
  mkdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
mkdirSync("docs/q", { recursive: true });
mkdirSync("docs/grid", { recursive: true });
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  format: "esm",
  external: ["node:module"],
  target: "es2021",
  outfile: "docs/app.js",
  minify: true,
  legalComments: "inline",
});
copy("src/style.css", "docs/style.css");
write("docs/.nojekyll", "");
const pages = ["index.html", "grid/index.html", "q/index.html", "q/maker.html"];
for (const path of pages) {
  const root = path.includes("/") ? "../" : "./";
  write(
    "docs/" + path,
    `<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src blob:; media-src blob:; worker-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>VoiceWood · Swecraft</title><link rel="stylesheet" href="${root}style.css"><body><noscript>VoiceWood requires JavaScript.</noscript><script type="module" src="${root}app.js"></script></body></html>`,
  );
}
const files = ["app.js", "style.css", ...pages];
const hash = createHash("sha256");
for (const file of files) hash.update(read("docs/" + file));
write(
  "docs/sw.js",
  `const name='voicewood-${hash.digest("hex").slice(0, 16)}'
const paths=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(paths)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('voicewood-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return
 const path=u.pathname.slice(new URL(self.registration.scope).pathname.length)+(u.pathname.endsWith('/')?'index.html':'')
 if(paths.includes(path))e.respondWith(caches.open(name).then(c=>c.match(path)).then(r=>r||fetch(e.request)))
}`,
);
let licenses =
  "qrcode-generator 2.0.4 · Copyright (c) 2009 Kazuhiko Arase\n" +
  read("LICENSE", "utf8").split("\n").slice(3).join("\n");
for (const f of [
  "libopus-wasm/LICENSE",
  "libopus-wasm/THIRD_PARTY_NOTICES.md",
  "../src/opus-LICENSE",
  "jsqr/LICENSE",
  "@zxing/library/LICENSE",
])
  licenses += "\n\n" + f + "\n" + read("node_modules/" + f, "utf8");
write("docs/licenses.txt", licenses);
