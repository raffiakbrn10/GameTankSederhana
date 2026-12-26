// Suite uji headless: menjalankan logika game yang sebenarnya (tanpa DOM/Canvas). Jalankan: npm test
import {
  ARENA_CONFIG,
  COMBAT_CONFIG,
  SUDDEN_DEATH_CONFIG,
  TANK_CLASS_LIST,
  getCombatStats,
} from "../js/config.js";
import MatchSimulation from "../js/systems/MatchSimulation.js";
import ArenaManager from "../js/systems/ArenaManager.js";
import CollisionSystem from "../js/systems/CollisionSystem.js";
import ProjectileSystem from "../js/systems/ProjectileSystem.js";
import SuddenDeathSystem from "../js/systems/SuddenDeathSystem.js";
import WinnerSystem from "../js/systems/WinnerSystem.js";
import {
  createArena,
  generatePattern,
  validateArena,
} from "../js/systems/MapGenerator.js";
import { createRng, runBatch } from "../js/systems/SimulationRunner.js";

const IDS = TANK_CLASS_LIST.map((c) => c.id);
const DT = 1 / 60;
let passed = 0,
  failed = 0;
const failures = [];
const original = Math.random;

function check(name, ok, detail = "") {
  if (ok) passed++;
  else {
    failed++;
    failures.push(`${name} ${detail}`);
  }
}
function group(title, fn) {
  const before = failed;
  try {
    fn();
  } catch (err) {
    failed++;
    failures.push(`${title}: EXCEPTION ${err.stack}`);
  }
  console.log(`${failed === before ? "PASS" : "FAIL"}  ${title}`);
}
const players = (classes) =>
  classes.map((c, i) => ({ id: `p${i}`, name: `P${i}`, tankClass: c }));
const seeded = (seed) => {
  const r = createRng(seed);
  Math.random = r;
  return r;
};
const classicArena = (pattern = ARENA_CONFIG.obstaclePattern) =>
  new ArenaManager(ARENA_CONFIG, { pattern }).init();

group("Pertandingan 2, 5, dan 10 peserta selesai dengan hasil valid", () => {
  for (const n of [2, 5, 10])
    for (let s = 0; s < 6; s++) {
      const rng = seeded(100 * n + s);
      const sim = new MatchSimulation(
        players(Array.from({ length: n }, () => IDS[Math.floor(rng() * 5)])),
      );
      const pts = sim.tanks.map((t) => [t.x, t.y, t.radius]);
      check(
        `spawn ${n}p#${s} bebas`,
        sim.tanks.every((t) => sim.arena.isPositionFree(t.x, t.y, t.radius)),
      );
      let minSep = Infinity;
      for (let i = 0; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++)
          minSep = Math.min(
            minSep,
            Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) -
              pts[i][2] -
              pts[j][2],
          );
      check(`spawn ${n}p#${s} tidak bertumpuk`, minSep > 0, `sep=${minSep}`);
      while (!sim.finished && sim.matchTime < 600) sim.step(DT);
      check(`${n}p#${s} selesai`, sim.finished);
      check(
        `${n}p#${s} hasil win/draw`,
        sim.result && ["win", "draw"].includes(sim.result.outcome),
      );
      check(
        `${n}p#${s} eliminasi = n-1 (win)`,
        sim.result.outcome !== "win" || sim.result.totalEliminations === n - 1,
        `${sim.result.totalEliminations}`,
      );
      sim.dispose();
    }
});

group("Kombinasi kelas: kelima kelas bersama dan 10 tank satu kelas", () => {
  const combos = [IDS, ...IDS.map((id) => Array(10).fill(id))];
  combos.forEach((classes, i) => {
    seeded(500 + i);
    const sim = new MatchSimulation(players(classes));
    while (!sim.finished && sim.matchTime < 600) sim.step(DT);
    check(`kombinasi #${i} selesai`, sim.finished);
    sim.dispose();
  });
});

group(
  "Invarian fisika dan eliminasi di setiap langkah (10 tank, peta acak)",
  () => {
    for (let s = 0; s < 12; s++) {
      const rng = seeded(900 + s);
      const sim = new MatchSimulation(
        players(Array.from({ length: 10 }, () => IDS[Math.floor(rng() * 5)])),
      );
      const area = sim.arena.playArea;
      let bad = null,
        maxBullets = 0,
        elimSeen = new Set();
      while (!sim.finished && sim.matchTime < 600 && !bad) {
        sim.step(DT);
        maxBullets = Math.max(maxBullets, sim.projectiles.count);
        const live = sim.tanks;
        for (const t of live) {
          if (!Number.isFinite(t.x) || !Number.isFinite(t.y))
            bad = "NaN posisi";
          if (
            t.x - t.radius < area.x - 0.01 ||
            t.x + t.radius > area.x + area.width + 0.01 ||
            t.y - t.radius < area.y - 0.01 ||
            t.y + t.radius > area.y + area.height + 0.01
          )
            bad = `tank keluar arena ${t.tankClass}`;
          for (const o of sim.arena.obstacles) {
            const nx = Math.max(o.x, Math.min(t.x, o.x + o.width)),
              ny = Math.max(o.y, Math.min(t.y, o.y + o.height));
            if (t.radius - Math.hypot(t.x - nx, t.y - ny) > 0.5)
              bad = `tank menembus blok ${t.tankClass}`;
          }
          if (t.hp < 0 || t.hp > t.maxHP) bad = "HP di luar 0..maxHP";
          if (!t.alive || t.isEliminated)
            bad = "tank mati masih di daftar aktif";
        }
        for (let i = 0; i < live.length; i++)
          for (let j = i + 1; j < live.length; j++)
            if (
              live[i].radius +
                live[j].radius -
                Math.hypot(live[i].x - live[j].x, live[i].y - live[j].y) >
              2
            )
              bad = "tank saling menembus > 2px";
        const dead = new Set(sim.elimination.records.map((r) => r.victimId));
        for (const b of sim.projectiles.bullets)
          if (dead.has(b.ownerId)) bad = "peluru milik tank gugur masih aktif";
        for (const r of sim.elimination.records) {
          if (elimSeen.has(r.victimId) && !dead.has(r.victimId))
            bad = "catatan hilang";
          elimSeen.add(r.victimId);
        }
      }
      check(`invarian laga #${s}`, !bad, bad ?? "");
      check(
        `peluru aktif <= ${COMBAT_CONFIG.maxActiveBullets} (maks ${maxBullets})`,
        maxBullets <= COMBAT_CONFIG.maxActiveBullets,
      );
      const ids = sim.elimination.records.map((r) => r.victimId);
      check(
        `catatan eliminasi unik laga #${s}`,
        new Set(ids).size === ids.length,
      );
      sim.dispose();
    }
  },
);

group(
  "Peluru tidak menembus dinding/blok (sweep) pada kecepatan dan dt besar",
  () => {
    const arena = classicArena();
    let tunneled = 0,
      shots = 0;
    const rng = seeded(31);
    for (const speed of [450, 900, 1500])
      for (const dt of [1 / 60, 0.02, 0.05]) {
        const proj = new ProjectileSystem();
        const col = new CollisionSystem(arena, { onTankHit() {} });
        const stats = {
          bulletSpeed: speed,
          damage: 1,
          bulletRadius: 4,
          maxBounces: 0,
          lifetime: 5,
        };
        for (let k = 0; k < 150; k++) {
          let x, y;
          do {
            x = 60 + rng() * 1080;
            y = 60 + rng() * 680;
          } while (!arena.isPositionFree(x, y, 6));
          const b = proj.spawn(
            "shooter",
            x,
            y,
            rng() * Math.PI * 2,
            stats,
            "#fff",
          );
          shots++;
          for (let i = 0; i < 400 && b.active; i++) {
            proj.update(dt);
            col.resolveProjectileCollisions(proj.bullets, []);
          }
          if (b.x < 0 || b.x > arena.width || b.y < 0 || b.y > arena.height)
            tunneled++;
          proj.removeInactive();
        }
        proj.clear();
      }
    check(
      `0 dari ${shots} tembakan menembus`,
      tunneled === 0,
      `tunnel=${tunneled}`,
    );
  },
);

group(
  "Ricochet: jumlah pantulan tepat sesuai kelas dan kecepatan konstan",
  () => {
    const arena = classicArena([]); // arena kosong: hanya dinding
    for (const id of IDS) {
      const stats = getCombatStats(id);
      const proj = new ProjectileSystem();
      const col = new CollisionSystem(arena, { onTankHit() {} });
      const long = { ...stats, lifetime: 60 };
      const b = proj.spawn("s", 600, 400, 0, long, "#fff");
      let bounces = 0,
        px = b.vx,
        py = b.vy,
        speedOk = true;
      for (let i = 0; i < 3000 && b.active; i++) {
        proj.update(DT);
        col.resolveProjectileCollisions(proj.bullets, []);
        if (b.active && (b.vx !== px || b.vy !== py)) {
          bounces++;
          px = b.vx;
          py = b.vy;
          if (Math.abs(Math.hypot(b.vx, b.vy) - stats.bulletSpeed) > 1e-6)
            speedOk = false;
        }
      }
      check(
        `${id}: ${bounces} pantulan == maks ${stats.maxBounces}`,
        bounces === stats.maxBounces && !b.active,
      );
      check(`${id}: kecepatan konstan`, speedOk);
      proj.clear();
    }
    // Batas jumlah peluru + kebijakan peluru tertua dibuang
    const proj = new ProjectileSystem();
    const stats = getCombatStats("scout");
    const firstId = proj.spawn("a", 100, 100, 0, stats, "#fff").id; // id tidak pernah dipakai ulang (objeknya bisa)
    for (let i = 0; i < COMBAT_CONFIG.maxActiveBullets + 40; i++)
      proj.spawn("a", 100, 100, 0, stats, "#fff");
    check(
      "jumlah peluru dibatasi 150",
      proj.count === COMBAT_CONFIG.maxActiveBullets,
    );
    check("peluru tertua dibuang", !proj.bullets.some((b) => b.id === firstId));
    const ids = proj.bullets.map((b) => b.id);
    check(
      "urutan peluru = dari tertua ke terbaru",
      ids.every((id, i) => i === 0 || id > ids[i - 1]),
    );
    proj.clear();
  },
);

group(
  "Damage hanya sekali, HP dijepit, eliminasi sekali, tanpa friendly fire",
  () => {
    seeded(7);
    const sim = new MatchSimulation(
      players(["striker", "heavy", "scout"]),
      {},
      { arena: classicArena() },
    );
    const [a, b] = sim.tanks;
    const stats = getCombatStats("striker");
    const hp0 = b.hp;
    const hit = () => {
      sim.projectiles.update(DT);
      sim.collision.resolveProjectileCollisions(
        sim.projectiles.bullets,
        sim.tanks,
      );
    };
    sim.projectiles.spawn(a.id, b.x, b.y, 0, stats, "#fff");
    hit();
    check("1 peluru = 1 damage", b.hp === hp0 - stats.damage, `${b.hp}`);
    const bullet = sim.projectiles.bullets[0];
    check("peluru nonaktif setelah kena", bullet.active === false);
    hit();
    check("tidak ada damage kedua", b.hp === hp0 - stats.damage);
    sim.projectiles.removeInactive();
    const ownHp = a.hp;
    sim.projectiles.spawn(a.id, a.x, a.y, 0, stats, "#fff");
    hit();
    check("tidak melukai pemilik sendiri", a.hp === ownHp);
    sim.projectiles.removeInactive();
    b.hp = 1;
    for (let i = 0; i < 3; i++)
      sim.projectiles.spawn(a.id, b.x, b.y, 0, stats, "#fff");
    hit();
    check("HP tidak negatif", b.hp === 0);
    check(
      "eliminasi tepat sekali",
      sim.elimination.records.filter((r) => r.victimId === b.id).length === 1,
    );
    check("killer tercatat", sim.elimination.records[0].killerId === a.id);
    check("tank gugur tidak alive", !b.alive && b.isEliminated);
    sim.projectiles.removeInactive();
    sim.step(DT);
    check("tank gugur keluar dari daftar aktif", !sim.tanks.includes(b));
    sim.dispose();
  },
);

group("Sudden Death: pemicu sekali, penyusutan, damage berkala, 2x/4x", () => {
  for (const speed of [1, 2, 4]) {
    const arena = classicArena();
    let started = 0,
      dmg = 0;
    const widths = [];
    const sd = new SuddenDeathSystem(arena, {
      onStart: () => started++,
      onDamage: () => dmg++,
    });
    let t = 0,
      startedAt = null;
    while (t < 175) {
      const sim = speed * DT;
      const steps = Math.ceil(sim / 0.02);
      const dt = sim / steps;
      for (let i = 0; i < steps; i++) {
        sd.update(dt);
        t += dt;
        if (started === 1 && startedAt === null) startedAt = t;
        widths.push(sd.zone.width);
      }
    }
    check(`${speed}x mulai sekali`, started === 1);
    check(
      `${speed}x mulai di detik ~60`,
      Math.abs(startedAt - SUDDEN_DEATH_CONFIG.triggerTime) < 0.05,
      `${startedAt}`,
    );
    check(
      `${speed}x zona menyusut monoton`,
      widths.every((w, i) => i === 0 || w <= widths[i - 1] + 1e-9),
    );
    check(
      `${speed}x ukuran akhir 360x240`,
      Math.abs(sd.zone.width - 360) < 1e-6 &&
        Math.abs(sd.zone.height - 240) < 1e-6 &&
        sd.state === "finished",
    );
    const area = arena.playArea;
    const z = sd.zone;
    check(
      `${speed}x zona di dalam arena`,
      z.x >= area.x &&
        z.y >= area.y &&
        z.x + z.width <= area.x + area.width &&
        z.y + z.height <= area.y + area.height,
    );
    // damage: tank di luar zona 5 detik => ~5 tick, tank di dalam => 0
    dmg = 0;
    const out = { id: "o", alive: true, isEliminated: false, x: 60, y: 60 },
      inside = { id: "i", alive: true, isEliminated: false, x: 600, y: 400 };
    for (let i = 0; i < 300; i++) sd.applyZoneDamage([out, inside], DT);
    check(
      `${speed}x damage zona ${dmg} tick / 5 dtk (bukan tiap frame)`,
      dmg === 5 || dmg === 4,
      `${dmg}`,
    );
  }
});

group("Kecepatan simulasi: waktu simulasi akurat di 1x/2x/4x", () => {
  for (const speed of [1, 2, 4]) {
    seeded(3);
    const sim = new MatchSimulation(players(IDS));
    for (let i = 0; i < 120; i++) sim.advance(DT, speed);
    check(
      `${speed}x: 2 dtk nyata = ${2 * speed} dtk simulasi`,
      Math.abs(sim.matchTime - 2 * speed) < 1e-6 || sim.finished,
      `${sim.matchTime}`,
    );
    sim.dispose();
  }
});

group("Penentu pemenang dan seri", () => {
  const w = new WinnerSystem();
  check("2 hidup => lanjut", w.evaluate([{}, {}]) === "continue");
  check("1 hidup => menang", w.evaluate([{}]) === "win");
  check("0 hidup => seri", w.evaluate([]) === "draw");
  seeded(9);
  const sim = new MatchSimulation(
    players(["scout", "heavy"]),
    {},
    { arena: classicArena() },
  );
  const [a, b] = sim.tanks;
  sim.elimination.eliminate(a, 5, null);
  sim.elimination.eliminate(b, 5, null);
  sim.step(DT);
  check(
    "dua gugur bersamaan => seri",
    sim.finished && sim.result.outcome === "draw" && sim.result.winner === null,
  );
  check(
    "seri: peringkat setara",
    sim.result.standings.every((s) => s.rank === 1),
  );
  const r1 = sim.result;
  sim.step(DT);
  check("hasil dinyatakan sekali", sim.result === r1);
  sim.dispose();
});

group("Reproduksibilitas dan pool tidak bocor", () => {
  const r1 = runBatch({ matches: 20, seed: 5 }),
    r2 = runBatch({ matches: 20, seed: 5 });
  check(
    "seed sama => hasil sama",
    JSON.stringify(r1.perClass) === JSON.stringify(r2.perClass),
  );
  seeded(13);
  const poolBefore = new ProjectileSystem().pool.stats();
  const sim = new MatchSimulation(players(IDS));
  while (!sim.finished) sim.step(DT);
  sim.dispose();
  const poolAfter = sim.projectiles.pool.stats();
  check(
    "semua peluru kembali ke pool (inUse sama seperti sebelum laga)",
    poolAfter.inUse === poolBefore.inUse,
    JSON.stringify({ poolBefore, poolAfter }),
  );
  check(
    "objek peluru dipakai ulang",
    poolAfter.reused > 0 &&
      poolAfter.created <= COMBAT_CONFIG.maxActiveBullets * 2,
  );
});

group("Variasi peta: valid, bervariasi, dan spawn aman (500 peta)", () => {
  const rng = createRng(77);
  const seen = new Set();
  let invalid = 0,
    tooFewSpawn = 0,
    minB = 99,
    maxB = 0;
  for (let i = 0; i < 500; i++) {
    const arena = createArena(ARENA_CONFIG, rng);
    seen.add(
      JSON.stringify(arena.obstacles.map((o) => [o.x, o.y, o.width, o.height])),
    );
    if (!validateArena(arena).ok) invalid++;
    if (arena.getSpawnPoints(10, 39).length < 10) tooFewSpawn++;
    minB = Math.min(minB, arena.obstacles.length);
    maxB = Math.max(maxB, arena.obstacles.length);
  }
  check("semua peta valid", invalid === 0);
  check("spawn 10 tank selalu ada", tooFewSpawn === 0);
  check(`peta bervariasi (${seen.size} unik / 500)`, seen.size > 400);
  check(`jumlah blok wajar (${minB}-${maxB})`, minB >= 4 && maxB <= 16);
  const sym = createArena(ARENA_CONFIG, createRng(1));
  const s = new Set(
    sym.obstacles.map((o) => `${o.x},${o.y},${o.width},${o.height}`),
  );
  check(
    "peta simetris",
    sym.obstacles.every(
      (o) =>
        s.has(
          `${ARENA_CONFIG.width - o.x - o.width},${o.y},${o.width},${o.height}`,
        ) &&
        s.has(
          `${o.x},${ARENA_CONFIG.height - o.y - o.height},${o.width},${o.height}`,
        ),
    ),
  );
});

Math.random = original;
console.log(`\n${passed} cek lulus, ${failed} gagal`);
if (failed) {
  console.log(failures.map((f) => " - " + f).join("\n"));
  process.exit(1);
}
