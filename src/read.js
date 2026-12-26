import { field } from "./codec.js";
// Locate nested markers using two perpendicular 1:2:3:2:1 scans.
function markers(b, w, h) {
  const hits = [];
  function valid(a, c, d, e, f) {
    const t = (a + c + d + e + f) / 9;
    return (
      t >= 1.6 &&
      Math.min(a, f) > 0.35 * t &&
      Math.max(a, f) < 1.9 * t &&
      Math.min(c, e) > 1.1 * t &&
      Math.max(c, e) < 3 * t &&
      d > 2 * t &&
      d < 4 * t
    );
  }
  for (let y = 1; y < h - 1; y++) {
    let runs = [0, 0, 0, 0, 0, 0],
      start = 0;
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      if (b[i] === b[i - 1]) continue;
      runs.shift();
      runs.push(x - start);
      start = x;
      if (b[i] || !valid(...runs.slice(1))) continue;
      const r = runs.slice(1).reduce((a, v) => a + v) / 2,
        cx = x - r,
        X = Math.floor(cx);
      if (
        runs[0] < r * 0.38 ||
        cx + r * 1.35 >= w ||
        b[i + Math.floor(r * 0.35)]
      )
        continue;
      let top = y,
        bot = y;
      while (top > 0 && b[top * w + X]) top--;
      while (bot < h && b[bot * w + X]) bot++;
      let l = top,
        u = bot;
      while (l > 0 && !b[l * w + X]) l--;
      while (u < h && !b[u * w + X]) u++;
      let a = l,
        z = u;
      while (a > 0 && b[a * w + X]) a--;
      while (z < h && b[z * w + X]) z++;
      if (!valid(l - a, top - l, bot - top - 1, u - bot, z - u)) continue;
      const cy = (a + 1 + z) / 2,
        ry = (z - a - 1) / 2;
      if (Math.abs(cy - y) > 0.4 * ry || ry / r < 0.55 || ry / r > 1.8)
        continue;
      let hit = hits.find((m) => Math.hypot(m.x - cx, m.y - cy) < r * 0.5);
      if (hit) {
        hit.x += (cx - hit.x) / ++hit.count;
        hit.y += (cy - hit.y) / hit.count;
      } else if (hits.length < 500)
        hits.push({ x: cx, y: cy, r: (r + ry) / 2, count: 1 });
    }
  }
  return hits
    .filter((m) => m.count >= Math.max(2, m.r * 0.23))
    .sort((a, b) => b.count - a.count)
    .slice(0, 65);
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function* quads(points) {
  for (const a of points) {
    const near = points.filter(
      (b) =>
        dist(a, b) > 13 * a.r &&
        dist(a, b) < 26 * a.r &&
        Math.abs(a.r - b.r) < 0.45 * a.r,
    );
    for (const b of near)
      for (const d of near) {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          ex = d.x - a.x,
          ey = d.y - a.y;
        if (
          dx * ey - dy * ex <= 0 ||
          Math.abs(dx * ex + dy * ey) > 0.38 * dist(a, b) * dist(a, d)
        )
          continue;
        const c = points.find(
          (p) => dist(p, { x: b.x + ex, y: b.y + ey }) < 4 * a.r,
        );
        if (c) yield [a, b, c, d];
      }
  }
}
// Unit square to camera quadrilateral homography
function sample(bits, w, h, [a, b, c, d], p) {
  const dx = b.x - c.x,
    dy = b.y - c.y,
    ex = d.x - c.x,
    ey = d.y - c.y;
  const sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y;
  const det = dx * ey - dy * ex,
    g = (sx * ey - sy * ex) / det,
    k = (dx * sy - dy * sx) / det;
  const n = 24 * (4 + p),
    bytes = new Uint8Array((n * n) / 8);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (2.5 + (x + 0.5) / (p + 4)) / 29,
        v = (1.5 + (y + 0.5) / (p + 4)) / 27;
      const den = 1 + g * u + k * v;
      const X = Math.floor(
        (a.x + (b.x * (1 + g) - a.x) * u + (d.x * (1 + k) - a.x) * v) / den,
      );
      const Y = Math.floor(
        (a.y + (b.y * (1 + g) - a.y) * u + (d.y * (1 + k) - a.y) * v) / den,
      );
      bytes[(y * n + x) >> 3] |=
        (bits[Y * w + X] ^ ((x + y) & 1)) << (7 - (x % 8));
    }
  return field(bytes, p);
}
export function readGrid({ data, width: w, height: h }) {
  const bits = new Uint8Array(w * h),
    hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < bits.length; i++) {
    const j = i * 4,
      t = (data[j] + 2 * data[j + 1] + data[j + 2]) >> 2;
    bits[i] = t;
    hist[t]++;
    sum += t;
  }
  let count = 0,
    s = 0,
    max = 0,
    threshold = 128;
  for (let i = 0; i < 255; i++) {
    count += hist[i];
    s += i * hist[i];
    const score =
      (sum * count - s * bits.length) ** 2 / (count * (bits.length - count));
    if (score > max) {
      threshold = i;
      max = score;
    }
  }
  for (let i = 0; i < bits.length; i++) bits[i] = +(bits[i] <= threshold);
  const points = markers(bits, w, h),
    result = [],
    seen = new Set();
  let attempts = 0,
    profile;
  for (const q of quads(points)) {
    const key = q
      .map((v) => points.indexOf(v))
      .sort()
      .join();
    if (seen.has(key)) continue;
    if (++attempts > 120) break;
    for (const p of profile === undefined ? [0, 1, 2, 3] : [profile]) {
      try {
        const f = sample(bits, w, h, q, p);
        result.push(f);
        seen.add(key);
        profile = p;
        break;
      } catch {}
    }
  }
  return result;
}
