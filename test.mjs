import { build } from "esbuild";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
const dir = mkdtempSync("./.test-");
try {
  await build({
    entryPoints: ["src/codec.js"],
    bundle: true,
    format: "esm",
    external: ["node:module"],
    outfile: dir + "/codec.mjs",
  });
  const { pack, unpack, parse, symbol, grid, join, sizes } = await import(
    dir + "/codec.mjs"
  );
  for (const k of [6, 8, 12, 16]) {
    const s = Float32Array.from(
      { length: 16000 },
      (_, i) => 0.15 * Math.sin(0.11 * i),
    );
    const a = await pack(s, k),
      out = await unpack(a);
    assert.equal(out.length, s.length);
    assert(out.some((v) => Math.abs(v) > 0.03));
    for (const numeric of [true, false]) {
      const code = symbol(a, numeric);
      assert(
        code.url.startsWith("https://spladder87.github.io/VoiceWood/q/#VW2"),
      );
      assert.deepEqual(parse(code.url), a);
    }
    a[30] ^= 1;
    await assert.rejects(unpack(a));
  }
  for (const [p, size] of sizes.entries()) {
    const a = Uint8Array.from({ length: 11 * size }, (_, i) => (i * 17) & 255);
    assert(grid(a, p).svg.includes("180mm"));
    assert.throws(() => grid(new Uint8Array(a.length + 1), p));
  }
  console.log("Opus, CRC, QR, Grid capacity OK");
} finally {
  rmSync(dir, { recursive: true });
}
