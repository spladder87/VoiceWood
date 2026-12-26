import {
  createDecoder,
  createEncoder,
  Application,
  Signal,
} from "libopus-wasm";
import qr from "qrcode-generator";
import GF from "@zxing/library/esm/core/common/reedsolomon/GenericGF.js";
import Encoder from "@zxing/library/esm/core/common/reedsolomon/ReedSolomonEncoder.js";
import Decoder from "@zxing/library/esm/core/common/reedsolomon/ReedSolomonDecoder.js";
const enc = new Encoder(GF.QR_CODE_FIELD_256),
  dec = new Decoder(GF.QR_CODE_FIELD_256);
export const sizes = [808, 1280, 1876, 2556],
  player = "https://spladder87.github.io/VoiceWood/q/";
const options = { channels: 1, sampleRate: 16000 };
const view = (b) => new DataView(b.buffer, b.byteOffset, b.length);
function crc(bytes) {
  let c = -1;
  for (let b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}
function check(x) {
  if (!x) throw Error("Invalid data");
}
export async function pack(samples, k) {
  const n = Math.ceil((samples.length + 104) / 960),
    len = k * 7.5;
  const a = new Uint8Array(12 + n * len);
  a.set([86, 87, 2, k]);
  view(a).setUint32(4, samples.length);
  const e = await createEncoder({
    ...options,
    application: Application.Voip,
    signal: Signal.Voice,
    frameSize: 960,
    bitrate: k * 1000,
    vbr: false,
  });
  try {
    for (let i = 0; i < n; i++) {
      let f = new Float32Array(960);
      f.set(samples.subarray(i * 960, i * 960 + 960));
      const p = e.encodeFloat(f);
      check(p.length === len);
      a.set(p, 8 + i * len);
    }
  } finally {
    e.free();
  }
  view(a).setUint32(a.length - 4, crc(a.subarray(0, -4)));
  return a;
}
export async function unpack(a) {
  const k = a[3],
    len = k * 7.5,
    count = view(a).getUint32(4),
    n = Math.ceil((count + 104) / 960);
  check(
    a[0] === 86 &&
      a[1] === 87 &&
      a[2] === 2 &&
      [6, 8, 12, 16].includes(k) &&
      count > 0 &&
      count <= 960000 &&
      12 + n * len === a.length &&
      crc(a.subarray(0, -4)) === view(a).getUint32(a.length - 4),
  );
  const d = await createDecoder(options),
    s = new Float32Array(n * 960);
  try {
    for (let i = 0; i < n; i++) {
      let p = d.decodeFloat(a.slice(8 + i * len, 8 + (i + 1) * len));
      check(p.length === 960);
      s.set(p, i * 960);
    }
  } finally {
    d.free();
  }
  return s.slice(104, 104 + count);
}
export function symbol(a, numeric) {
  const prefix = player + (numeric ? "#VW2N." : "#VW2.");
  const q = qr(0, "L");
  let body = "";
  if (numeric) {
    for (let i = 0; i < a.length; i += 2)
      body += String(i + 1 < a.length ? a[i] * 256 + a[i + 1] : a[i]).padStart(
        i + 1 < a.length ? 5 : 3,
        "0",
      );
    q.addData(prefix);
    q.addData(body, "Numeric");
  } else {
    body = btoa(String.fromCharCode(...a))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
    q.addData(prefix + body);
  }
  q.make();
  const w = q.getModuleCount() + 8;
  return {
    url: prefix + body,
    svg: svg(
      75,
      75,
      w,
      w,
      paths(
        w,
        w,
        (x, y) =>
          x >= 4 && y >= 4 && x < w - 4 && y < w - 4 && q.isDark(y - 4, x - 4),
      ),
    ),
    width: w * 8,
    height: w * 8,
  };
}
export function parse(url) {
  const [id, s] = url.split("#").pop().split(".");
  check(s && s.length < 7200);
  if (id === "VW2")
    return Uint8Array.from(
      atob(s.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
  check(id === "VW2N" && /^\d+$/.test(s) && [0, 3].includes(s.length % 5));
  const a = [];
  for (let i = 0; i < s.length; i += 5) {
    const x = +s.slice(i, i + 5);
    if (i + 5 <= s.length) a.push(x >> 8);
    a.push(x & 255);
  }
  return Uint8Array.from(a);
}
function paths(w, h, black) {
  let d = "";
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w;) {
      if (!black(x, y)) {
        x++;
        continue;
      }
      let start = x++;
      while (x < w && black(x, y)) x++;
      d += "M" + start + " " + y + "h" + (x - start) + "v1H" + start + "Z";
    }
  return d;
}
function svg(mm, h, w, v, d) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    mm +
    'mm" height="' +
    h +
    'mm" viewBox="0 0 ' +
    w +
    " " +
    v +
    '"><path fill="black" d="' +
    d +
    '"/></svg>'
  );
}
// Split into shortened RS words, interleaved by symbol.
function rs(input, p, read) {
  const total = 72 * (p + 4) ** 2,
    data = sizes[p] + 12,
    n = Math.ceil(total / 255);
  const out = new Uint8Array(read ? data : total);
  for (let i = 0; i < n; i++) {
    const l = Math.ceil((total - i) / n),
      m = Math.ceil((data - i) / n),
      w = new Int32Array(l);
    for (let j = 0; j < (read ? l : m); j++) w[j] = input[i + j * n];
    if (read) dec.decode(w, l - m);
    else enc.encode(w, l - m);
    for (let j = 0; j < (read ? m : l); j++) out[i + j * n] = w[j];
  }
  return out;
}
export function grid(a, p) {
  const size = sizes[p],
    n = 24 * (4 + p),
    scale = 12 * (4 + p);
  check(a.length <= size * 11);
  let d = "";
  function rect(x, y, w, h) {
    d += "M" + x + " " + y + "h" + w + "v" + h + "H" + x + "Z";
  }
  const parity = new Uint8Array(size);
  for (let i = 0; i < a.length; i++) parity[i % size] ^= a[i];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 7; i++) {
      const x = (3 + 29 * i) * scale,
        y = (3 + 27 * j) * scale,
        t = scale / 3;
      // 3 mm nested square marker
      for (let r = -4; r <= 4; r++)
        for (let c = -4; c <= 4; c++)
          if (
            Math.max(Math.abs(r), Math.abs(c)) === 4 ||
            Math.max(Math.abs(r), Math.abs(c)) <= 1
          )
            rect(x + c * t - t / 2, y + r * t - t / 2, t, t);
    }
  for (let i = 0; i < 12; i++) {
    let b = new Uint8Array(size + 12);
    b.set([87, 71, 3, i]);
    view(b).setUint32(4, crc(a));
    view(b).setUint16(8, a.length);
    b.set(i === 11 ? parity : a.slice(i * size, (i + 1) * size), 10);
    view(b).setUint16(size + 10, crc(b.subarray(0, -2)) & 65535);
    let w = rs(b, p, false);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n;) {
        const black = (u) =>
          ((w[(y * n + u) >> 3] >> (7 - (u % 8))) & 1) ^ ((u + y) & 1);
        if (!black(x)) {
          x++;
          continue;
        }
        let l = x++;
        while (x < n && black(x)) x++;
        rect(
          (5.5 + 29 * (i % 6)) * scale + l * 12,
          (4.5 + 27 * Math.floor(i / 6)) * scale + y * 12,
          12 * (x - l),
          12,
        );
      }
  }
  return {
    svg: svg(180, 60, 180 * scale, 60 * scale, d),
    width: (180 * scale) / 3,
    height: (60 * scale) / 3,
  };
}
export function field(w, p) {
  const b = rs(w, p, true),
    size = sizes[p];
  check(
    b[0] === 87 &&
      b[1] === 71 &&
      b[2] === 3 &&
      b[3] < 12 &&
      view(b).getUint16(size + 10) === (crc(b.subarray(0, -2)) & 65535),
  );
  return {
    p,
    id: view(b).getUint32(4),
    length: view(b).getUint16(8),
    index: b[3],
    bytes: b.slice(10, -2),
  };
}
export function join(fields) {
  const { id, length, p } = fields.values().next().value,
    size = sizes[p];
  const a = new Uint8Array(11 * size);
  for (let i = 0; i < 11; i++) {
    if (fields.has(i)) a.set(fields.get(i).bytes, i * size);
    else
      for (const f of fields.values())
        for (let j = 0; j < size; j++) a[i * size + j] ^= f.bytes[j];
  }
  const result = a.slice(0, length);
  check(crc(result) === id);
  return result;
}
