// Uji Power-Up (Shield, Repair, Rapid Fire, spawn, pickup, AI, reset). Jalankan: npm run test:powerups
import {
  ARENA_CONFIG,
  POWERUP_CONFIG,
  TANK_CLASS_LIST,
  getCombatStats,
} from "../js/config.js";
import MatchSimulation from "../js/systems/MatchSimulation.js";
import ArenaManager from "../js/systems/ArenaManager.js";
import PowerUpSystem from "../js/systems/PowerUpSystem.js";
import { createRng, runBatch } from "../js/systems/SimulationRunner.js";

const IDS = TANK_CLASS_LIST.map((c) => c.id);
const DT = 1 / 60;
let passed = 0,
  failed = 0;
const failures = [];
const original = Math.random;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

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
/** Pertandingan kecil dengan arena klasik dan spawn acak power-up dimatikan (spawnTimer sangat besar). */
function makeSim(classes, arenaPattern) {
  const sim = new MatchSimulation(
    players(classes),
    {},
    { arena: classicArena(arenaPattern), powerUps: true },
  );
  sim.powerUps.spawnTimer = 1e9;
  return sim;
}
const addItem = (sim, type, x, y, lifetime = 18) => {
  const cfg = POWERUP_CONFIG;
  const item = sim.powerUps.pool.acquire(
    type,
    x,
    y,
    cfg.spawn.radius,
    lifetime,
    cfg.types[type].color,
  );
  sim.powerUps.items.push(item);
  return item;
};
const place = (tank, x, y) => {
  tank.x = x;
  tank.y = y;
};
const hit = (sim) => {
  sim.projectiles.update(DT);
  sim.collision.resolveProjectileCollisions(sim.projectiles.bullets, sim.tanks);
  sim.projectiles.removeInactive();
};

group(
  "Shield: mengurangi damage sekali per peluru, berakhir, tidak menumpuk",
  () => {
    seeded(1);
    const sim = makeSim(["striker", "heavy", "scout"]);
    const [a, b] = sim.tanks;
    const stats = getCombatStats("striker");
    const mult = POWERUP_CONFIG.types.shield.damageMultiplier;
    place(a, 200, 400);
    place(b, 600, 400);
    const hp0 = b.hp;
    sim.projectiles.spawn(a.id, b.x, b.y, 0, stats, "#fff");
    hit(sim);
    check(
      "tanpa shield: damage penuh",
      near(b.hp, hp0 - stats.damage),
      `${hp0 - b.hp}`,
    );
    b.hp = b.maxHP;
    b.applyEffect("shield", 6);
    for (let i = 0; i < 3; i++)
      sim.projectiles.spawn(a.id, b.x, b.y, 0, stats, "#fff");
    hit(sim);
    check(
      "shield: 3 peluru = 3 x damage x pengali (tiap peluru sekali)",
      near(hp0 - b.hp, 3 * stats.damage * mult),
      `${hp0 - b.hp}`,
    );
    check(
      "takeDamage mengembalikan damage yang benar-benar masuk",
      near(b.takeDamage(10, a.id), 10 * mult),
    );
    b.hp = b.maxHP;
    b.effects.shield = 0;
    b.applyEffect("shield", 6);
    b.applyEffect("shield", 6);
    check("shield tidak menumpuk (durasi tetap 6)", b.effects.shield === 6);
    for (let i = 0; i < 355; i++) b.updateEffects(DT);
    check("masih aktif di detik ~5,9", b.effects.shield > 0);
    for (let i = 0; i < 10; i++) b.updateEffects(DT);
    check("berakhir setelah durasi", b.effects.shield === 0);
    b.hp = b.maxHP;
    const before = b.hp;
    b.takeDamage(20, a.id);
    check("setelah berakhir damage penuh lagi", near(before - b.hp, 20));
    // damage zona tidak dikurangi shield (zona tetap memaksa pertandingan selesai)
    b.hp = b.maxHP;
    b.applyEffect("shield", 6);
    sim.combat.applyEnvironmentDamage(b, 10);
    check(
      "damage zona tidak dikurangi shield",
      near(b.maxHP - b.hp, 10),
      `${b.maxHP - b.hp}`,
    );
    // tank gugur tidak menerima efek
    b.hp = 1;
    sim.combat.applyEnvironmentDamage(b, 99);
    check(
      "tank gugur: efek dibersihkan",
      b.isEliminated && b.effects.shield === 0 && b.effects.rapidFire === 0,
    );
    b.applyEffect("shield", 6);
    b.applyEffect("rapidFire", 6);
    check(
      "tank gugur tidak bisa diberi efek",
      b.effects.shield === 0 &&
        b.effects.rapidFire === 0 &&
        !b.canCollectPowerUp("shield"),
    );
    sim.dispose();
  },
);

group(
  "Repair: memulihkan HP, dijepit di maxHP, tidak terpakai saat HP penuh",
  () => {
    seeded(2);
    const sim = makeSim(["scout", "heavy", "sniper"]);
    const [a, b] = sim.tanks;
    const frac = POWERUP_CONFIG.types.repair.healFraction;
    place(a, 200, 400);
    place(b, 900, 600);
    a.hp = a.maxHP * 0.2;
    const item = addItem(sim, "repair", a.x, a.y);
    sim.powerUps.update(DT, sim.tanks);
    check(
      "HP bertambah tepat healFraction x maxHP",
      near(a.hp, a.maxHP * 0.2 + a.maxHP * frac, 1e-6),
      `${a.hp}`,
    );
    check(
      "item hilang setelah diambil",
      sim.powerUps.items.length === 0 && item.active === false,
    );
    check(
      "tidak ada pengambilan ganda",
      sim.powerUps.stats.collected.repair === 1,
    );
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tidak ada efek berulang",
      sim.powerUps.stats.collected.repair === 1 &&
        near(a.hp, a.maxHP * 0.2 + a.maxHP * frac, 1e-6),
    );
    a.hp = a.maxHP * 0.9;
    addItem(sim, "repair", a.x, a.y);
    sim.powerUps.update(DT, sim.tanks);
    check("HP tidak melebihi maxHP", a.hp === a.maxHP);
    addItem(sim, "repair", a.x, a.y);
    sim.powerUps.update(DT, sim.tanks);
    check(
      "HP penuh: repair tidak diambil dan tetap di arena",
      sim.powerUps.items.length === 1 &&
        sim.powerUps.stats.collected.repair === 2,
    );
    sim.powerUps.items[0].x = b.x;
    sim.powerUps.items[0].y = b.y;
    b.hp = 1;
    b.alive = false;
    b.isEliminated = true;
    sim.powerUps.update(DT, [b]);
    check(
      "tank gugur tidak bisa mengambil",
      sim.powerUps.items.length === 1 && b.hp === 1,
    );
    sim.dispose();
  },
);

group(
  "Rapid Fire: cooldown sementara, semua kelas (termasuk Shotgunner), statistik permanen utuh",
  () => {
    const mult = POWERUP_CONFIG.types.rapidFire.cooldownMultiplier;
    for (const id of IDS) {
      seeded(3);
      const sim = makeSim([id, "heavy"], []);
      const [a, b] = sim.tanks;
      place(a, 300, 400);
      place(b, 900, 400);
      a.rotation = a.turretRotation = 0;
      b.hp = b.maxHP = 1e9;
      const base = a.combat.fireCooldown;
      const volleys = (rapid) => {
        a.clearEffects();
        if (rapid) a.applyEffect("rapidFire", 1e6);
        let shots = 0,
          bullets = 0;
        const spawn = sim.projectiles.spawn.bind(sim.projectiles);
        sim.projectiles.spawn = (...args) => {
          bullets++;
          return spawn(...args);
        };
        a.cooldownTimer = 0;
        a.attackCommand = { target: b, fire: true };
        let lastCd = 0,
          minCd = Infinity;
        for (let i = 0; i < 60 * 12; i++) {
          const before = bullets;
          sim.combat.update([a, b], DT);
          if (bullets > before) {
            shots++;
            lastCd = a.cooldownTimer;
          }
          minCd = Math.min(minCd, a.cooldownTimer);
          sim.projectiles.update(DT);
          sim.collision.resolveProjectileCollisions(sim.projectiles.bullets, [
            a,
            b,
          ]);
          sim.projectiles.removeInactive();
          a.updateEffects(DT);
        }
        sim.projectiles.spawn = spawn;
        return { shots, bullets, lastCd, minCd };
      };
      const normal = volleys(false),
        rapid = volleys(true);
      check(
        `${id}: cooldown normal = ${base}`,
        near(normal.lastCd, base, 1e-9),
        `${normal.lastCd}`,
      );
      check(
        `${id}: cooldown rapid = ${base * mult}`,
        near(rapid.lastCd, base * mult, 1e-9),
        `${rapid.lastCd}`,
      );
      check(
        `${id}: tembakan ~${(1 / mult).toFixed(1)}x lebih banyak (${rapid.shots}/${normal.shots})`,
        rapid.shots / normal.shots > 1 / mult - 0.35 &&
          rapid.shots / normal.shots < 1 / mult + 0.35,
      );
      check(
        `${id}: cooldown tidak pernah negatif`,
        normal.minCd >= 0 && rapid.minCd >= 0,
      );
      check(
        `${id}: jumlah peluru per tembakan tetap (${a.combat.bulletCount})`,
        rapid.bullets === rapid.shots * a.combat.bulletCount,
      );
      check(
        `${id}: statistik permanen tidak berubah`,
        a.combat.fireCooldown === getCombatStats(id).fireCooldown,
      );
      a.clearEffects();
      check(
        `${id}: efek berakhir => cooldown normal`,
        near(a.getFireCooldown(), base),
      );
      sim.dispose();
    }
    seeded(4);
    const t = makeSim(["scout", "heavy"]).tanks[0];
    t.applyEffect("rapidFire", 6);
    t.applyEffect("rapidFire", 6);
    check(
      "rapid fire tidak menumpuk (pengali tetap, durasi 6)",
      t.effects.rapidFire === 6 &&
        near(t.getFireCooldown(), t.combat.fireCooldown * mult),
    );
  },
);

group("Spawn: posisi valid, batas jumlah, interval, lifetime, pool", () => {
  seeded(5);
  const arena = classicArena();
  const s = POWERUP_CONFIG.spawn;
  const inset = s.radius + s.clearance;
  const fakeTanks = [
    {
      alive: true,
      isEliminated: false,
      x: 150,
      y: 150,
      radius: 20,
      updateEffects() {},
      canCollectPowerUp: () => false,
    },
  ];
  const sys = new PowerUpSystem(arena);
  let t = 0,
    maxSeen = 0,
    bad = null,
    firstAt = null;
  const spawned = [];
  sys.onSpawn = (item) => {
    spawned.push({ x: item.x, y: item.y, type: item.type, at: t });
    if (firstAt === null) firstAt = t;
    if (!arena.isPositionFree(item.x, item.y, inset))
      bad = "di dalam blok/dinding atau di luar arena";
    if (
      Math.hypot(item.x - fakeTanks[0].x, item.y - fakeTanks[0].y) <
      s.minTankDistance + 20
    )
      bad = "terlalu dekat tank";
    for (const o of sys.items)
      if (
        o !== item &&
        Math.hypot(o.x - item.x, o.y - item.y) < s.minItemDistance
      )
        bad = "terlalu dekat power-up lain";
  };
  const poolBefore = sys.pool.stats().inUse;
  let expireAges = [];
  sys.onExpire = (item) => expireAges.push(item.age);
  for (; t < 600; t += DT) {
    sys.update(DT, fakeTanks, null, false);
    maxSeen = Math.max(maxSeen, sys.count);
  }
  check("posisi selalu valid", !bad, bad ?? "");
  check(
    `power-up pertama muncul di ~${s.firstDelay} dtk`,
    firstAt !== null &&
      firstAt >= s.firstDelay - 0.05 &&
      firstAt <= s.firstDelay + 0.1,
    `${firstAt}`,
  );
  check(
    `jumlah aktif <= ${s.maxActive} (maks ${maxSeen})`,
    maxSeen <= s.maxActive,
  );
  const expected = (600 - s.firstDelay) / s.interval;
  check(
    `jumlah kemunculan sesuai interval (${spawned.length}, diharapkan ~${expected.toFixed(0)})`,
    spawned.length >= expected * 0.75 && spawned.length <= expected * 1.25,
  );
  check(
    "power-up kedaluwarsa pada lifetime",
    expireAges.length > 0 &&
      expireAges.every((a) => a >= s.lifetime && a < s.lifetime + 0.1),
  );
  check("ketiga jenis muncul", new Set(spawned.map((x) => x.type)).size === 3);
  sys.clear();
  check(
    "pool kembali seimbang setelah clear",
    sys.pool.stats().inUse === poolBefore && sys.count === 0,
    JSON.stringify(sys.pool.stats()),
  );

  // Sudden Death: posisi harus di dalam Safe Zone
  const zone = { x: 420, y: 280, width: 360, height: 240 };
  const zs = new PowerUpSystem(arena);
  let outside = 0,
    n = 0;
  const sdTypes = new Set();
  zs.onSpawn = (it) => {
    n++;
    sdTypes.add(it.type);
    if (
      it.x < zone.x + inset - 1e-9 ||
      it.x > zone.x + zone.width - inset + 1e-9 ||
      it.y < zone.y + inset - 1e-9 ||
      it.y > zone.y + zone.height - inset + 1e-9
    )
      outside++;
  };
  for (let k = 0; k < 120; k++) {
    zs.spawnTimer = 0;
    zs.items.length = 0;
    zs.update(DT, [], zone, true);
  }
  check(
    `spawn saat Sudden Death di dalam zona (${n} item)`,
    n > 100 && outside === 0,
    `${outside} di luar`,
  );
  check(
    "Repair tidak muncul saat Sudden Death (spawnInSuddenDeath: false)",
    !sdTypes.has("repair") && sdTypes.has("shield") && sdTypes.has("rapidFire"),
    [...sdTypes].join(),
  );
  zs.clear();
  s.stopInSuddenDeath = true;
  const zs2 = new PowerUpSystem(arena);
  zs2.spawnTimer = 0;
  zs2.update(DT, [], zone, true);
  check("stopInSuddenDeath menghentikan spawn", zs2.count === 0);
  s.stopInSuddenDeath = false;
});

group(
  "Pickup: sekali, oleh tank terdekat, hanya tank hidup yang memenuhi syarat",
  () => {
    seeded(6);
    const sim = makeSim(["striker", "scout", "heavy"]);
    const [a, b] = sim.tanks;
    place(a, 500, 400);
    place(b, 510, 400);
    let collects = 0,
      who = null;
    sim.powerUps.onCollect = (item, tank) => {
      collects++;
      who = tank.id;
    };
    const item = addItem(sim, "shield", 503, 400); // jarak ke A = 3, ke B = 7
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tepat satu tank mengambil (yang terdekat)",
      collects === 1 && who === a.id,
      `${collects} ${who}`,
    );
    check(
      "efek diberikan sekali ke pengambil saja",
      a.effects.shield > 0 && b.effects.shield === 0,
    );
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tidak diambil lagi",
      collects === 1 && !item.active && sim.powerUps.count === 0,
    );
    const it2 = addItem(sim, "shield", a.x, a.y); // A masih ber-shield, B belum dan berada di sebelahnya
    place(b, 700, 400);
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tank dengan shield aktif tidak mengambil shield lain",
      collects === 1 && sim.powerUps.items.includes(it2),
    );
    place(b, it2.x + 5, it2.y);
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tank tanpa shield boleh mengambilnya",
      collects === 2 && who === b.id && b.effects.shield > 0,
    );
    const it3 = addItem(sim, "rapidFire", 300, 200);
    const c = sim.tanks[2];
    place(c, it3.x, it3.y);
    c.alive = false;
    c.isEliminated = true;
    sim.powerUps.update(DT, sim.tanks);
    check(
      "tank gugur tidak mengambil",
      collects === 2 &&
        sim.powerUps.items.includes(it3) &&
        c.effects.rapidFire === 0,
    );
    sim.dispose();
  },
);

group(
  "AI: mempertimbangkan kondisi, ancaman, zona, dan tidak membabi buta",
  () => {
    seeded(7);
    const sim = makeSim(["striker", "heavy", "scout"]);
    const [a, b] = sim.tanks;
    const ai = sim.ai;
    const cfg = POWERUP_CONFIG.ai;
    const setup = ({
      ax = 300,
      ay = 400,
      bx = 1000,
      by = 600,
      hp = 1,
      zone = null,
      los = false,
    } = {}) => {
      place(a, ax, ay);
      place(b, bx, by);
      place(sim.tanks[2], 1100, 100); // tank ketiga disingkirkan agar tidak memengaruhi skenario
      a.hp = a.maxHP * hp;
      a.clearEffects();
      ai.zone = zone;
      const st = ai.getState(a);
      st.hasLineOfSight = los;
      st.powerUpGoal = null;
      st.skipUntil.clear();
      st.clock = 0;
      sim.powerUps.items.length = 0;
      return st;
    };
    const decide = (st, items, targetOverride = b) => {
      ai.powerUps = items;
      return ai.pickPowerUp(a, sim.tanks, targetOverride, st);
    };

    let st = setup({ hp: 0.3 });
    let item = addItem(sim, "repair", 500, 400);
    let dir = decide(st, sim.powerUps.items);
    check(
      "HP rendah + repair aman => mengejar ke arah item",
      dir && dir.x > 0.9,
    );
    st = setup({ hp: 1 });
    addItem(sim, "repair", 500, 400);
    check(
      "HP penuh => mengabaikan repair",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({});
    addItem(sim, "shield", 500, 400);
    check(
      "belum punya shield => mengejar shield",
      decide(st, sim.powerUps.items) !== null,
    );
    a.applyEffect("shield", 6);
    check(
      "shield sudah aktif => tidak mencari shield lain",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({});
    addItem(sim, "rapidFire", 500, 400);
    a.applyEffect("rapidFire", 6);
    check(
      "rapid fire sudah aktif => tidak mencari rapid fire lain",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({ bx: 540, by: 400 });
    addItem(sim, "shield", 500, 400);
    check(
      "lawan dekat item => item dianggap berbahaya",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({ bx: 950, by: 400 });
    addItem(sim, "shield", 710, 400); // saya 410 dari item, lawan 240 (< 0,6 x 410) tapi di luar radius bahaya
    check(
      "pesaing jauh lebih dekat ke item => diabaikan",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({ bx: 450, by: 400, los: true });
    addItem(sim, "shield", 300, 300);
    check(
      "sedang berduel jarak dekat (HP tinggi) => abaikan power-up",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({ bx: 450, by: 400, los: true, hp: 0.25 });
    addItem(sim, "repair", 300, 300);
    check(
      "berduel tapi HP rendah => tetap boleh mengejar repair",
      decide(st, sim.powerUps.items) !== null,
    );
    st = setup({});
    addItem(sim, "shield", 800, 400);
    check(
      "di luar seekRange => diabaikan",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({ hp: 0.2, bx: 1100, by: 700 });
    addItem(sim, "repair", 300 + cfg.seekRange * 1.3, 400);
    check(
      "HP rendah memperluas jangkauan (1,5x)",
      decide(st, sim.powerUps.items) !== null,
    );
    st = setup({ zone: { x: 420, y: 280, width: 360, height: 240 } });
    addItem(sim, "shield", 405, 400);
    check(
      "item di luar Safe Zone => diabaikan",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({});
    addItem(sim, "shield", 500, 400);
    decide(st, sim.powerUps.items);
    st.clock = cfg.giveUpAfter + 1;
    check(
      "menyerah setelah giveUpAfter (terhalang/terlalu lama)",
      decide(st, sim.powerUps.items) === null,
    );
    st = setup({});
    sim.powerUps.items.length = 0;
    check("tanpa power-up => null", decide(st, []) === null);

    // Perilaku nyata: tank HP rendah berjalan ke repair dan mengambilnya
    seeded(8);
    const real = makeSim(["striker", "heavy"]);
    const [r1, r2] = real.tanks;
    place(r1, 100, 250);
    place(r2, 1000, 650);
    r1.hp = r1.maxHP * 0.2;
    r1.rotation = 0; // koridor kiri bebas blok
    check(
      "posisi uji valid",
      real.arena.isPositionFree(r1.x, r1.y, r1.radius) &&
        real.arena.isPositionFree(100, 450, 14),
    );
    addItem(real, "repair", 100, 450);
    const hp0 = r1.hp;
    for (let i = 0; i < 60 * 6 && real.powerUps.count > 0; i++) real.step(DT);
    check(
      "perilaku nyata: HP rendah mengambil repair",
      r1.hp > hp0 || r1.hp === 0,
      `${hp0}->${r1.hp}, item=${real.powerUps.count}`,
    );
    real.dispose();
    sim.dispose();
  },
);

group("Reset: tidak ada sisa antar pertandingan; fitur bisa dimatikan", () => {
  seeded(9);
  const poolBefore = new PowerUpSystem(classicArena()).pool.stats().inUse;
  const sim = new MatchSimulation(players(IDS));
  while (!sim.finished && sim.matchTime < 600) sim.step(DT);
  const stats = sim.powerUps.stats;
  sim.dispose();
  check("arena dikosongkan saat dispose", sim.powerUps.count === 0);
  check(
    "pool power-up tidak bocor",
    sim.powerUps.pool.stats().inUse === poolBefore,
    JSON.stringify(sim.powerUps.pool.stats()),
  );
  check(
    "semua efek tank bersih",
    sim.tanks.every((t) => t.effects.shield === 0 && t.effects.rapidFire === 0),
  );
  check(
    `pertandingan menghasilkan power-up (${stats.spawned} muncul)`,
    stats.spawned > 0,
  );
  const next = new MatchSimulation(players(IDS));
  check(
    "pertandingan baru mulai bersih",
    next.powerUps.count === 0 &&
      next.tanks.every(
        (t) => t.effects.shield === 0 && t.effects.rapidFire === 0,
      ) &&
      next.powerUps.stats.spawned === 0,
  );
  next.dispose();
  const off = new MatchSimulation(players(IDS), {}, { powerUps: false });
  for (let i = 0; i < 60 * 30; i++) off.step(DT);
  check(
    "dimatikan: powerUps null dan tidak ada efek",
    off.powerUps === null &&
      off.tanks.every(
        (t) => t.effects.shield === 0 && t.effects.rapidFire === 0,
      ),
  );
  off.dispose();
});

group(
  "Stabilitas: 300 pertandingan dengan power-up selesai, deterministik, AI tidak terjebak",
  () => {
    const a = runBatch({ matches: 300, seed: 12 }),
      b = runBatch({ matches: 300, seed: 12 });
    check(
      "tidak ada timeout/error",
      a.summary.timeouts === 0 && a.summary.errors === 0,
      `timeout=${a.summary.timeouts} error=${a.summary.errors}`,
    );
    check(
      "seed sama => hasil sama (dengan power-up)",
      JSON.stringify(a.perClass) === JSON.stringify(b.perClass) &&
        JSON.stringify(a.powerUps) === JSON.stringify(b.powerUps),
    );
    const p = a.powerUps;
    const taken = p.shield + p.repair + p.rapidFire;
    check(
      `power-up benar-benar diambil (${taken} dari ${p.spawned} muncul)`,
      taken > 0.3 * p.spawned,
      `${taken}/${p.spawned}`,
    );
    check(
      "semua jenis diambil",
      p.shield > 0 && p.repair > 0 && p.rapidFire > 0,
      JSON.stringify(p),
    );
  },
);

Math.random = original;
console.log(`\n${passed} cek lulus, ${failed} gagal`);
if (failed) {
  console.log(failures.map((f) => " - " + f).join("\n"));
  process.exit(1);
}
