import { TANK_CLASS_LIST } from "../config.js";
import MatchSimulation from "./MatchSimulation.js";

/** PRNG kecil dengan seed (mulberry32) agar simulasi dapat diulang persis. */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLASS_IDS = TANK_CLASS_LIST.map((c) => c.id);

/** Satu pertandingan headless memakai MatchSimulation (logika yang sama dengan game). */
export function runMatch(
  players,
  { dt = 1 / 60, maxTime = 600, powerUps = undefined } = {},
) {
  const sim = new MatchSimulation(
    players,
    {},
    powerUps === undefined ? {} : { powerUps },
  );
  let steps = 0;
  while (!sim.finished && sim.matchTime < maxTime) {
    sim.step(dt);
    steps++;
  }
  const result = sim.finished ? sim.result : null;
  const aliveAtEnd = sim.tanks.filter((t) => t.alive).length;
  const pu = sim.powerUps
    ? {
        spawned: sim.powerUps.stats.spawned,
        expired: sim.powerUps.stats.expired,
        collected: { ...sim.powerUps.stats.collected },
      }
    : null;
  const out = {
    powerUps: pu,
    finished: sim.finished,
    result,
    steps,
    time: sim.matchTime,
    aliveAtEnd,
    records: sim.elimination.records.length,
  };
  sim.dispose();
  return out;
}

/**
 * Jalankan banyak pertandingan acak.
 * options: { matches, sizes: [2,5,10], seed, classes?: string[] (komposisi tetap per pertandingan), maxTime, dt, powerUps, onProgress }
 * powerUps: undefined = ikuti POWERUP_CONFIG.enabled, true/false = paksa.
 * Math.random digantikan sementara oleh PRNG ber-seed agar hasil dapat direproduksi, lalu dikembalikan.
 */
export function runBatch(options = {}) {
  const {
    matches = 100,
    sizes = [2, 5, 10],
    seed = 1,
    classes = null,
    maxTime = 600,
    dt = 1 / 60,
    powerUps = undefined,
    onProgress,
  } = options;
  const original = Math.random;
  const stats = Object.fromEntries(
    CLASS_IDS.map((id) => [
      id,
      {
        appearances: 0,
        wins: 0,
        expectedWins: 0,
        rankSum: 0,
        normRankSum: 0,
        kills: 0,
        survivalSum: 0,
        zoneDeaths: 0,
      },
    ]),
  );
  const bySizeClass = {};
  const puTotals = {
    spawned: 0,
    expired: 0,
    shield: 0,
    repair: 0,
    rapidFire: 0,
  };
  const summary = {
    matches: 0,
    finished: 0,
    timeouts: 0,
    draws: 0,
    errors: 0,
    durationSum: 0,
    elimSum: 0,
    steps: 0,
    bySize: {},
  };

  try {
    for (let m = 0; m < matches; m++) {
      const rng = createRng(seed * 1000003 + m);
      Math.random = rng;
      const n = classes ? classes.length : sizes[m % sizes.length];
      const players = Array.from({ length: n }, (_, i) => ({
        id: `p${i}`,
        name: `P${i}`,
        tankClass: classes
          ? classes[i]
          : CLASS_IDS[Math.floor(rng() * CLASS_IDS.length)],
      }));

      let run;
      try {
        run = runMatch(players, { dt, maxTime, powerUps });
      } catch (err) {
        summary.errors++;
        summary.lastError = String(err.stack ?? err);
        continue;
      }

      summary.matches++;
      if (run.powerUps) {
        puTotals.spawned += run.powerUps.spawned;
        puTotals.expired += run.powerUps.expired;
        for (const k of ["shield", "repair", "rapidFire"])
          puTotals[k] += run.powerUps.collected[k];
      }
      summary.steps += run.steps;
      const size = (summary.bySize[n] ??= {
        matches: 0,
        durationSum: 0,
        timeouts: 0,
        draws: 0,
      });
      size.matches++;
      size.durationSum += run.time;

      if (!run.finished) {
        summary.timeouts++;
        size.timeouts++;
        continue;
      }
      summary.finished++;
      summary.durationSum += run.result.duration;
      summary.elimSum += run.result.totalEliminations;
      if (run.result.outcome === "draw") {
        summary.draws++;
        size.draws++;
      }

      const sizeStats = (bySizeClass[n] ??= Object.fromEntries(
        CLASS_IDS.map((id) => [
          id,
          { appearances: 0, wins: 0, expectedWins: 0 },
        ]),
      ));
      for (const s of run.result.standings) {
        const st = stats[s.tankClass];
        const ss = sizeStats[s.tankClass];
        ss.appearances++;
        ss.expectedWins += 1 / n;
        if (s.status === "winner") ss.wins++;
        st.appearances++;
        st.expectedWins += 1 / n;
        if (s.status === "winner") st.wins++;
        st.rankSum += s.rank;
        st.normRankSum += n > 1 ? (s.rank - 1) / (n - 1) : 0; // 0 = juara, 1 = terakhir
        st.kills += s.kills;
        st.survivalSum += s.eliminatedAt ?? run.result.duration;
        if (s.byZone) st.zoneDeaths++;
      }
      onProgress?.(m + 1, matches);
    }
  } finally {
    Math.random = original;
  }

  const perClass = CLASS_IDS.map((id) => {
    const s = stats[id];
    const a = s.appearances || 1;
    return {
      id,
      appearances: s.appearances,
      wins: s.wins,
      winShare: s.expectedWins ? s.wins / s.expectedWins : 0, // 1.00 = seimbang
      winShareCI: s.expectedWins
        ? (1.96 * Math.sqrt(Math.max(s.wins, 1))) / s.expectedWins
        : 0, // +- perkiraan 95% (Poisson)
      avgRank: s.rankSum / a,
      avgNormRank: s.normRankSum / a,
      killsPerMatch: s.kills / a,
      avgSurvival: s.survivalSum / a,
      zoneDeathRate: s.zoneDeaths / a,
    };
  });
  const f = summary.finished || 1;
  return {
    powerUps: puTotals,
    config: { matches, sizes, seed, classes, maxTime, dt },
    summary: {
      ...summary,
      avgDuration: summary.durationSum / f,
      avgEliminations: summary.elimSum / f,
    },
    perClass,
    bySizeClass: Object.fromEntries(
      Object.entries(bySizeClass).map(([n, byClass]) => [
        n,
        Object.fromEntries(
          Object.entries(byClass).map(([id, v]) => [
            id,
            v.expectedWins ? v.wins / v.expectedWins : 0,
          ]),
        ),
      ]),
    ),
  };
}

export function formatReport(report) {
  const { summary: s, perClass } = report;
  const pad = (v, n) => String(v).padEnd(n);
  const lines = [];
  lines.push(
    `Pertandingan: ${s.matches} | selesai: ${s.finished} | timeout: ${s.timeouts} | draw: ${s.draws} | error: ${s.errors}`,
  );
  lines.push(
    `Rata-rata durasi: ${s.avgDuration.toFixed(1)} dtk | rata-rata eliminasi: ${s.avgEliminations.toFixed(2)}`,
  );
  lines.push("");
  lines.push(
    pad("Kelas", 12) +
      pad("Muncul", 8) +
      pad("Menang", 8) +
      pad("WinShare", 15) +
      pad("RankNorm", 10) +
      pad("AvgRank", 9) +
      pad("Kill/Mch", 10) +
      pad("Survival", 10) +
      "Zone%",
  );
  for (const c of perClass) {
    lines.push(
      pad(c.id, 12) +
        pad(c.appearances, 8) +
        pad(c.wins, 8) +
        pad(`${c.winShare.toFixed(2)}±${c.winShareCI.toFixed(2)}`, 15) +
        pad(c.avgNormRank.toFixed(3), 10) +
        pad(c.avgRank.toFixed(2), 9) +
        pad(c.killsPerMatch.toFixed(2), 10) +
        pad(c.avgSurvival.toFixed(1), 10) +
        (c.zoneDeathRate * 100).toFixed(1),
    );
  }
  return lines.join("\n");
}
