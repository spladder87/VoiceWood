import { pack, unpack, join, grid, symbol, parse, sizes } from "./codec.js";
import { readGrid } from "./read.js";
import jsQR from "jsqr";
const $ = (id) => document.getElementById(id);
const en = (
    localStorage.getItem("vw-language") || navigator.language
  ).startsWith("en"),
  t = (sv, english) => (en ? english : sv);
const base = new URL("./", import.meta.url),
  route = location.pathname.slice(base.pathname.length);
const isGrid = route.startsWith("grid"),
  linked = location.hash.length > 1;
document.documentElement.lang = t("sv", "en");
const link = (path, label, active) =>
  '<a class="' +
  (active ? "active" : "") +
  '" href="' +
  new URL(path, base) +
  '">' +
  label +
  "</a>";
const wave = Array.from(
  { length: 85 },
  (_, i) =>
    '<i style="height:' +
    Math.round(
      6 +
        82 *
          Math.sin(i * 0.26) ** 2 *
          Math.sin(i * 0.038) ** 2 *
          (0.4 + 0.6 * Math.cos(i * 0.72) ** 2),
    ) +
    '%"></i>',
).join("");
document.body.innerHTML = `
<header><a class="brand" href="${base}"><b>≋</b> VoiceWood</a><button id="lang">${t("English", "Svenska")}</button></header>
<main>
<section class="hero"><small>SWECRAFT &nbsp; / &nbsp; VOICEWOOD 0.4</small>
<h1>${linked ? t("En röst till dig", "A voice for you") : t("En röst i trä", "A voice in wood")}</h1>
<p>${t("Hela ljudet finns i mönstret. Din enhet sköter all bearbetning.", "The pattern holds the entire recording. Your device does all the processing.")}</p>
<div aria-hidden="true" class="wave">${wave}</div></section>
<nav>${link("q/maker.html", "QR · 75 × 75 mm", !isGrid)}${link("grid/", "Grid · 180 × 60 mm", isGrid)}</nav>
<article id="player" hidden><h2>${t("Lyssna", "Listen")}</h2><audio controls id="audio"></audio><p id="details"></p><a id="wav" download="VoiceWood.wav">↓ WAV</a></article>
<p id="message" role="status"></p>
<div class="cols"><article><small>01 &nbsp; / &nbsp; ${isGrid ? "WG3" : "VW2"}</small><h2>${t("Skapa gravyr", "Create engraving")}</h2>
<p>${t("Välj en ljudfil eller spela in en kort hälsning.", "Choose an audio file or record a short greeting.")}</p>
<div class="row"><label class="btn">${t("Välj ljud", "Open audio")}<input type="file" id="sound" accept="audio/*"></label><button id="record">${t("Spela in", "Record")}</button></div>
<p id="info"></p>
<label>${t("Ljudkvalitet", "Audio quality")}<select id="rate">${[6, 8, 12, 16].map((k) => "<option " + (k === 8 ? "selected" : "") + ' value="' + k + '">' + k + " kbit/s</option>").join("")}</select></label>
<label>${isGrid ? t("Cellstorlek", "Cell pitch") : t("Kodning", "Encoding")}<select id="mode">${isGrid ? sizes.map((s, i) => '<option value="' + i + '">' + (1 / (i + 4)).toFixed(3) + " mm · " + 11 * s + " B</option>").join("") : '<option value="0">VW2 · Base64url</option><option value="1">VW2N · Numeric</option>'}</select></label>
<p id="limit"></p><button class="primary" id="make" disabled>${t("Skapa mönster", "Create pattern")}</button>
<button id="demo">${t("Prova med en testton", "Try a test tone")}</button>
</article><article><small>02 &nbsp; / &nbsp; ${t("LÄSARE", "READER")}</small><h2>${t("Läs en gravyr", "Read engraving")}</h2>
<p>${isGrid ? t("Håll kameran parallellt med träet. Ta närbilder som visar fyra hörnmarkörer per fält. 11 av 12 fält räcker.", "Hold the camera parallel to the wood. Include four corner markers per tile. Recover 11 of 12 tiles.") : t("Skanna med mobilkameran eller välj en bild här om länken är för lång.", "Scan with your phone camera or select an image here if the link is too long.")}</p>
<div class="row"><button id="camera">${t("Starta kamera", "Start camera")}</button><label class="btn">${t("Välj bild", "Open image")}<input type="file" id="photo" accept="image/*,.svg" multiple></label></div>
<video id="video" muted autoplay playsinline hidden></video><p id="progress" role="status"></p>
${isGrid ? '<div id="tiles"></div><button id="reset">' + t("Nollställ", "Reset") + "</button>" : ""}
<hr><p>${t("Alla som har koden eller hela länken kan höra ljudet. Webbhistorik och synk kan spara länken.", "Anyone with the code or full link can listen. Browser history and sync may retain links.")}</p>
<p id="offline"></p></article></div>
<article id="output" hidden><h2>${t("Gravyrfil", "Engraving file")}</h2><img id="preview" alt="VoiceWood"><div class="row"><a class="btn" id="svg">↓ SVG</a><a class="btn" id="png">↓ PNG</a></div><p>${t("Gravera svart med fyllning. Behåll storlek och marginaler. Testa på spillträ först.", "Engrave black fills at original size with margins. Test on scrap wood first.")}</p></article>
<footer>${link("samples/", t("Gravyrprov", "Samples"), false)} · <a href="https://github.com/spladder87/VoiceWood">GitHub</a> · ${link("licenses.txt", t("Licenser", "Licenses"))}<p>${t("Experimentell version. Spara alltid originalet. Äldre VW1 och WG2 stöds ännu inte.", "Experimental version. Keep originals. Legacy VW1 and WG2 are not yet supported.")}</p></footer></main>`;
$("lang").onclick = () => {
  localStorage.setItem("vw-language", t("en", "sv"));
  location.reload();
};
const msg = (s) => ($("message").textContent = s);
function error(e) {
  console.warn(e.name);
  msg(
    t(
      "Kunde inte läsa innehållet. Kontrollera format och behörigheter.",
      "Could not read input. Check format and permissions.",
    ),
  );
}
function action(id, fn, event = "onclick") {
  $(id)[event] = async () => {
    try {
      msg("");
      await fn();
    } catch (e) {
      error(e);
    }
  };
}
let samples, media, recorder, context, timer;
const fields = new Map();
function capacity() {
  const k = +$("rate").value,
    p = +$("mode").value;
  const max = isGrid ? 11 * sizes[p] : p ? 2780 : 2170;
  return Math.floor((max - 12) / (k * 7.5)) * 960 - 104;
}
function refresh() {
  $("limit").textContent =
    t("Maxlängd ", "Maximum ") + Math.floor(capacity() / 160) / 100 + " s";
  $("info").textContent = samples
    ? (samples.length / 16000).toFixed(2) +
      " s" +
      (samples.length > capacity()
        ? t(
            " · För långt. Välj kortare ljud eller lägre bitrate.",
            " · Too long. Shorten audio or reduce bitrate.",
          )
        : "")
    : "";
  $("make").disabled = !samples || samples.length > capacity();
  $("output").hidden = true;
}
$("rate").onchange = $("mode").onchange = refresh;
refresh();
function wav(s) {
  const b = new ArrayBuffer(44 + s.length * 2),
    v = new DataView(b);
  for (const [i, str] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let j = 0; j < str.length; j++) v.setUint8(i + j, str.charCodeAt(j));
  for (const [i, n] of [
    [4, b.byteLength - 8],
    [16, 16],
    [24, 16000],
    [28, 32000],
    [40, s.length * 2],
  ])
    v.setUint32(i, n, true);
  for (const [i, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(i, n, true);
  s.forEach((v0, i) =>
    v.setInt16(44 + 2 * i, Math.max(-32768, Math.min(32767, 32767 * v0)), true),
  );
  return new Blob([b], { type: "audio/wav" });
}
function file(id, blob, name) {
  const a = $(id);
  if (a.href) URL.revokeObjectURL(a.href);
  a.href = URL.createObjectURL(blob);
  a.download = "VoiceWood-" + name;
  return a.href;
}
async function play(a) {
  const s = await unpack(a);
  $("audio").src = file("wav", wav(s), "decoded.wav");
  $("details").textContent =
    (s.length / 16000).toFixed(2) +
    " s · Opus " +
    a[3] +
    " kbit/s · " +
    a.length +
    " B";
  $("message").before($("player"));
  $("player").hidden = false;
}
async function audio(blob) {
  samples = null;
  refresh();
  if (blob.size > 32000000) throw Error();
  context ??= new AudioContext();
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  if (decoded.duration > 61) throw Error();
  const offline = new OfflineAudioContext(
    1,
    Math.round(decoded.duration * 16000),
    16000,
  );
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  samples = (await offline.startRendering()).getChannelData(0);
  refresh();
}
action("sound", () => audio($("sound").files[0]), "onchange");
const stopStream = () => {
  clearTimeout(timer);
  media?.getTracks().forEach((track) => track.stop());
  media = null;
  $("video").hidden = true;
  $("camera").textContent = t("Starta kamera", "Start camera");
};
function stop() {
  if (recorder?.state === "recording") recorder.stop();
  stopStream();
  $("record").textContent = t("Spela in", "Record");
}
window.addEventListener("pagehide", stop);
action("record", async () => {
  if (recorder?.state === "recording") return stop();
  stop();
  media = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const chunks = [];
    const r = (recorder = new MediaRecorder(media));
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => audio(new Blob(chunks, { type: r.mimeType })).catch(error);
    r.start();
    $("record").textContent = t("Stoppa", "Stop");
    timer = setTimeout(stop, Math.max(500, capacity() / 16 - 180));
  } catch (e) {
    stop();
    throw e;
  }
});
async function raster(src, width, height) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d", { willReadFrequently: true });
  c.width = width;
  c.height = height;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return c;
}
async function make() {
  const p = +$("mode").value,
    a = await pack(samples, +$("rate").value);
  const code = isGrid ? grid(a, p) : symbol(a, p);
  const name = isGrid ? "WG3-" + (4 + p) : p ? "VW2N" : "VW2";
  const url = file(
    "svg",
    new Blob([code.svg], { type: "image/svg+xml" }),
    name + ".svg",
  );
  const c = await raster(url, code.width, code.height);
  $("preview").src = file(
    "png",
    await new Promise((r) => c.toBlob(r)),
    name + ".png",
  );
  await play(a);
  $("output").hidden = false;
  $("output").before($("player"));
  $("player").scrollIntoView();
}
action("make", make);
action("demo", async () => {
  samples = Float32Array.from(
    { length: 16000 },
    (_, i) =>
      0.18 *
      Math.sin(i * (0.11 + i * 0.000005)) *
      Math.sin((Math.PI * i) / 16000) ** 2,
  );
  refresh();
  await make();
});
function tiles() {
  if (isGrid)
    $("tiles").innerHTML = Array.from(
      { length: 12 },
      (_, i) =>
        '<span class="' +
        (fields.has(i) ? "ok" : "") +
        '">' +
        (i + 1) +
        "</span>",
    ).join("");
}
tiles();
if (isGrid)
  $("reset").onclick = () => {
    fields.clear();
    tiles();
    $("progress").textContent = "";
    $("audio").pause();
    $("player").hidden = true;
  };
async function scan(img, w, h) {
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d", { willReadFrequently: true });
  const ratio = Math.min(1, 5400 / w, 5400 / h, Math.sqrt(10000000 / (w * h)));
  c.width = Math.floor(w * ratio);
  c.height = Math.floor(h * ratio);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const image = ctx.getImageData(0, 0, c.width, c.height);
  c.width = 1;
  if (isGrid) {
    if (fields.size >= 11) fields.clear();
    for (const f of readGrid(image)) {
      const first = fields.values().next().value;
      if (
        first &&
        (first.id !== f.id || first.p !== f.p || first.length !== f.length)
      )
        continue;
      fields.set(f.index, f);
    }
    tiles();
    $("progress").textContent =
      fields.size +
      "/12 · " +
      t("Nollställ före ny kod", "Reset before a new code");
    if (fields.size < 11) return false;
    await play(join(fields));
  } else {
    const result = jsQR(image.data, image.width, image.height);
    if (!result) return false;
    await play(parse(result.data));
  }
  $("progress").textContent = t("Ljudet är återställt", "Audio recovered");
  $("player").scrollIntoView();
  return true;
}
action(
  "photo",
  async () => {
    const input = $("photo"),
      files = [...input.files];
    input.value = "";
    for (const f of files) {
      const url = URL.createObjectURL(f);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const svg = f.type === "image/svg+xml" || f.name.endsWith(".svg");
        if (
          await scan(
            img,
            svg ? (isGrid ? 5040 : 1600) : img.width,
            svg ? (isGrid ? 1680 : 1600) : img.height,
          )
        )
          return;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (!isGrid)
      $("progress").textContent = t("Ingen QR hittades", "No QR found");
  },
  "onchange",
);
action("camera", async () => {
  const v = $("video");
  if (!v.hidden) return stop();
  stop();
  const stream = (media = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 3840 },
      height: { ideal: 2160 },
    },
  }));
  try {
    v.srcObject = stream;
    v.hidden = false;
    await v.play();
    $("camera").textContent = t("Stoppa", "Stop");
    while (media === stream) {
      if (await scan(v, v.videoWidth, v.videoHeight)) break;
      await new Promise((r) => setTimeout(r, 450));
    }
  } finally {
    if (media === stream) stop();
  }
});
async function fragment() {
  $("audio").pause();
  $("player").hidden = true;
  msg("");
  if (location.hash)
    try {
      await play(parse(location.hash));
    } catch {
      msg(
        t(
          "Ogiltig eller äldre kod. Den här spelaren läser VW2 och VW2N.",
          "Invalid or legacy code. This player reads VW2 and VW2N.",
        ),
      );
    }
}
window.onhashchange = fragment;
fragment();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register(new URL("sw.js", base))
    .then(() => navigator.serviceWorker.ready)
    .then(
      () =>
        ($("offline").textContent = t(
          "✓ Offlinefiler klara",
          "✓ Offline files ready",
        )),
    )
    .catch(() => {});
