// Benchmark performa logika simulasi (tanpa render). Jalankan: node --expose-gc tools/benchmark.js
import { PerformanceObserver } from "node:perf_hooks";
import { createRng } from "../js/systems/SimulationRunner.js";
import MatchSimulation from "../js/systems/MatchSimulation.js";

const IDS = ["scout", "heavy", "sniper", "shotgunner", "striker"];
const DT = 1 / 60;
let gcCount = 0,
  gcMs = 0;
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    gcCount++;
    gcMs += e.duration;
  }
}).observe({ entryTypes: ["gc"] });

function makePlayers(n, rng) {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    tankClass: IDS[Math.floor(rng() * IDS.length)],
  }));
}

function wrapProfile(sim, acc) {
  for (const [key, methods] of Object.entries({
    ai: ["update"],
    movement: ["update"],
    collision: ["resolveTankCollisions", "resolveProjectileCollisions"],
    combat: ["update"],
    projectiles: ["update", "removeInactive"],
    suddenDeath: ["update", "applyZoneDamage"],
  })) {
    for (const m of methods) {
      const orig = sim[key][m].bind(sim[key]);
      const name = `${key}.${m}`;
      sim[key][m] = (...a) => {
        const t = performance.now();
        const r = orig(...a);
        acc[name] = (acc[name] ?? 0) + (performance.now() - t);
        return r;
      };
    }
  }
}

async function bench(n, matches, profile) {
  const original = Math.random;
  const acc = {};
  let steps = 0,
    simSeconds = 0,
    bulletPeak = 0;
  globalThis.gc?.();
  gcCount = 0;
  gcMs = 0;
  const t0 = performance.now();
  for (let m = 0; m < matches; m++) {
    const rng = createRng(777 + m);
    Math.random = rng;
    const sim = new MatchSimulation(makePlayers(n, rng));
    if (profile) wrapProfile(sim, acc);
    while (!sim.finished && sim.matchTime < 600) {
      sim.step(DT);
      steps++;
      bulletPeak = Math.max(bulletPeak, sim.projectiles.count);
    }
    simSeconds += sim.matchTime;
    sim.dispose();
    await new Promise((r) => setImmediate(r)); // beri kesempatan observer GC mengirim data
  }
  Math.random = original;
  const ms = performance.now() - t0;
  return {
    n,
    matches,
    steps,
    usPerStep: (ms * 1000) / steps,
    simPerReal: simSeconds / (ms / 1000),
    gcCount,
    gcMs,
    bulletPeak,
    acc,
    ms,
  };
}

const matches = Number(process.argv[2] ?? 40);
await bench(10, 3, false); // pemanasan JIT
const rows = [];
for (const n of [2, 5, 10]) rows.push(await bench(n, matches, false));
console.log(
  "Peserta | langkah | µs/langkah | detik-sim per detik-nyata | GC (jumlah / ms) | peluru aktif maks",
);
for (const r of rows)
  console.log(
    `${String(r.n).padStart(7)} | ${String(r.steps).padStart(7)} | ${r.usPerStep.toFixed(1).padStart(10)} | ${r.simPerReal.toFixed(0).padStart(25)} | ${r.gcCount} / ${r.gcMs.toFixed(0)} | ${r.bulletPeak}`,
  );

const p = await bench(10, matches, true);
const total = Object.values(p.acc).reduce((a, b) => a + b, 0);
console.log("\nPorsi waktu per sistem (10 peserta, dengan profiling ringan):");
for (const [k, v] of Object.entries(p.acc).sort((a, b) => b[1] - a[1]))
  console.log(
    `${k.padEnd(34)} ${((v / p.steps) * 1000).toFixed(2).padStart(7)} µs/langkah  ${((v / total) * 100).toFixed(1).padStart(5)}%`,
  );

// Uji kebocoran: heap setelah GC, sebelum vs sesudah banyak pertandingan
globalThis.gc?.();
const h0 = process.memoryUsage().heapUsed;
const original = Math.random;
for (let m = 0; m < 150; m++) {
  const rng = createRng(9000 + m);
  Math.random = rng;
  const sim = new MatchSimulation(makePlayers(10, rng));
  while (!sim.finished && sim.matchTime < 600) sim.step(DT);
  sim.dispose();
}
Math.random = original;
globalThis.gc?.();
const h1 = process.memoryUsage().heapUsed;
console.log(
  `\nHeap setelah GC: ${(h0 / 1048576).toFixed(1)} MB -> ${(h1 / 1048576).toFixed(1)} MB setelah 150 pertandingan 10 peserta (selisih ${((h1 - h0) / 1048576).toFixed(2)} MB)`,
);
