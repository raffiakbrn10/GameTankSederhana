// Alat balancing: jalankan batch dengan override sementara (tanpa mengubah config.js).
// Contoh: node tools/tune.js --matches 600 --seed 7 --set '{"stats":{"striker":{"damage":12}},"speeds":{"scout":180}}'
import {
  COMBAT_CONFIG,
  MOVEMENT_CONFIG,
  AI_CONFIG,
  POWERUP_CONFIG,
} from "../js/config.js";
import { runBatch, formatReport } from "../js/systems/SimulationRunner.js";
const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 ? process.argv[i + 1] : d;
};
const set = JSON.parse(arg("set", "{}"));
for (const [id, v] of Object.entries(set.stats ?? {}))
  Object.assign(COMBAT_CONFIG.stats[id], v);
Object.assign(MOVEMENT_CONFIG.speeds, set.speeds ?? {});
Object.assign(AI_CONFIG.preferredDistance, set.preferred ?? {});
// Override power-up: {"powerups":{"spawn":{"interval":25},"types":{"shield":{"damageMultiplier":0.5}}}}; "off":true mematikan fitur
const merge = (target, src) => {
  for (const [k, v] of Object.entries(src))
    v && typeof v === "object" ? merge(target[k], v) : (target[k] = v);
};
if (set.powerups) merge(POWERUP_CONFIG, set.powerups);
if (set.hpMultiplier) COMBAT_CONFIG.hpMultiplier = set.hpMultiplier;
const t0 = performance.now();
const report = runBatch({
  matches: Number(arg("matches", 600)),
  seed: Number(arg("seed", 7)),
  powerUps: set.off ? false : undefined,
});
if (arg("full", "0") === "1") console.log(formatReport(report));
else if (arg("bysize", "0") === "1") {
  const f = (o) =>
    Object.entries(o)
      .map(([id, v]) => `${id.slice(0, 5)} ${v.toFixed(2)}`)
      .join(" ");
  const all = report.perClass
    .map((c) => `${c.id.slice(0, 5)} ${c.winShare.toFixed(2)}`)
    .join(" ");
  const pu = report.powerUps,
    mm = report.summary.matches;
  console.log(
    `dur ${report.summary.avgDuration.toFixed(0)}s timeout ${report.summary.timeouts} | power-up/laga: muncul ${(pu.spawned / mm).toFixed(1)} diambil ${((pu.shield + pu.repair + pu.rapidFire) / mm).toFixed(1)}`,
  );
  console.log(
    `ALL ${all}\n  2p ${f(report.bySizeClass[2])}\n  5p ${f(report.bySizeClass[5])}\n 10p ${f(report.bySizeClass[10])}`,
  );
} else {
  const row = report.perClass
    .map(
      (c) =>
        `${c.id.slice(0, 5)} ${c.winShare.toFixed(2)}±${c.winShareCI.toFixed(2)}`,
    )
    .join(" | ");
  const s = report.summary;
  console.log(
    `${row} || dur ${s.avgDuration.toFixed(0)}s draw ${s.draws} timeout ${s.timeouts}`,
  );
}
console.log(`(${((performance.now() - t0) / 1000).toFixed(0)}s)`);
