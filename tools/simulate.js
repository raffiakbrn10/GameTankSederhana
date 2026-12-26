import { runBatch, formatReport } from "../js/systems/SimulationRunner.js";
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};
const matches = Number(arg("matches", 200));
const seed = Number(arg("seed", 1));
const sizes = arg("sizes", "2,5,10").split(",").map(Number);
const classes = arg("classes", "") ? arg("classes", "").split(",") : null;
const t0 = performance.now();
const report = runBatch({ matches, seed, sizes, classes });
console.log(formatReport(report));
console.log(
  `\nWaktu nyata: ${((performance.now() - t0) / 1000).toFixed(1)} dtk | langkah simulasi: ${report.summary.steps}`,
);
if (arg("json", ""))
  (await import("node:fs")).writeFileSync(
    arg("json", ""),
    JSON.stringify(report, null, 2),
  );
