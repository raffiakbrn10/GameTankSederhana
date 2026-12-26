export const LOBBY_CONFIG = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 10,
  MAX_NAME_LENGTH: 16, // batas UI agar nametag nanti tidak terlalu panjang
};

/**
 * Statistik numerik hanya diisi jika ditentukan di dokumentasi.
 * Nilai lain (speed, maxHP, damage, dll.) diisi saat fase balancing.
 * `stats` dipakai untuk tampilan kartu di Lobby (deskripsi kualitatif).
 */
export const TANK_CLASSES = {
  SCOUT: {
    id: "scout",
    name: "Scout",
    description: "Tank kecil yang sangat lincah, tetapi mudah dihancurkan.",
    fireCooldown: 0.8,
    bulletCount: 1,
    maxBounces: 0,
    stats: [
      ["Kecepatan", "Paling tinggi"],
      ["Ukuran", "Kecil"],
      ["HP", "Rendah"],
      ["Cooldown", "0,8 detik"],
    ],
  },
  HEAVY: {
    id: "heavy",
    name: "Heavy",
    description:
      "Tank raksasa yang lambat, sangat tahan banting, dan berdamage besar.",
    maxBounces: 0,
    stats: [
      ["Ukuran", "Paling besar"],
      ["Kecepatan", "Rendah"],
      ["HP", "Sangat tinggi"],
      ["Damage", "Tinggi"],
    ],
  },
  SNIPER: {
    id: "sniper",
    name: "Sniper",
    description:
      "Penembak jarak jauh dengan peluru super cepat yang bisa memantul.",
    fireCooldown: 1.5,
    maxBounces: 2,
    stats: [
      ["Kecepatan peluru", "Sangat tinggi"],
      ["Pantulan", "Maks. 2 kali"],
      ["Cooldown", "1,5 detik"],
    ],
  },
  SHOTGUNNER: {
    id: "shotgunner",
    name: "Shotgunner",
    description: "Menembakkan tiga peluru sekaligus, mematikan di jarak dekat.",
    bulletCount: 3,
    maxBounces: 0,
    stats: [
      ["Peluru", "3 sekaligus"],
      ["Pola tembakan", "Menyebar"],
      ["Efektif", "Jarak dekat"],
    ],
  },
  STRIKER: {
    id: "striker",
    name: "Striker",
    description: "Tank serba bisa dengan statistik seimbang.",
    maxBounces: 1,
    stats: [
      ["Kecepatan", "Menengah"],
      ["HP", "Menengah"],
      ["Damage", "Menengah"],
      ["Pantulan", "Maks. 1 kali"],
    ],
  },
};

export const TANK_CLASS_LIST = Object.values(TANK_CLASSES);

export function getTankClass(id) {
  return TANK_CLASS_LIST.find((tankClass) => tankClass.id === id) ?? null;
}
/* ============================================================
   PHASE 3: konfigurasi game, arena, dan visual tank
   ============================================================ */

export const GAME_CONFIG = {
  MAX_DELTA_TIME: 0.05, // detik; batas lonjakan delta time saat tab/browser terjeda
};

/**
 * Koordinat logis arena (bukan piksel layar). Canvas diskalakan oleh GameManager.
 * wallThickness sebaiknya sama dengan gridSize agar dinding pas satu sel grid.
 */
export const ARENA_CONFIG = {
  width: 1200,
  height: 800,
  gridSize: 40,
  wallThickness: 40,
  spawnMargin: 12, // jarak aman tambahan antara tank dan obstacle saat spawn

  colors: {
    floor: "#14171d",
    grid: "rgba(255, 255, 255, 0.045)",
    wall: "#262c36",
    wallEdge: "#3a424f",
    block: "#2e2a26",
    blockEdge: "#ff7a1a",
  },

  /**
   * Pola obstacle satu kuadran (kiri-atas): [kolom, baris, lebar, tinggi] dalam sel grid.
   * ArenaManager mencerminkannya ke tiga kuadran lain agar arena simetris.
   * Seluruh celah antarblok minimal 2 sel (80 px).
   */
  obstaclePattern: [
    [5, 4, 2, 2],
    [10, 3, 1, 3],
    [11, 8, 2, 1],
  ],
  layout: {
    mode: "random", // "random" = pola baru tiap pertandingan, "classic" = obstaclePattern di atas
    blocksMin: 2,
    blocksMax: 4, // blok per kuadran (dicerminkan ke 4 kuadran => 8-16 blok)
    maxBlockSize: 3,
    minGap: 2,
    edgeGap: 2,
    maxAttempts: 60,
    probeRadius: 27, // radius tank terbesar (Heavy) untuk uji keterhubungan jalur
  },
};

/**
 * Konfigurasi VISUAL saja (bukan statistik gameplay).
 * radius dalam satuan koordinat arena; length/width/trackWidth/barrel* adalah kelipatan radius.
 */
export const TANK_VISUALS = {
  scout: {
    color: "#4fd1ff",
    radius: 14,
    length: 1.6,
    width: 1.2,
    trackWidth: 0.28,
    barrelLength: 1.3,
    barrelWidth: 0.28,
    muzzle: "plain",
  },
  heavy: {
    color: "#e5484d",
    radius: 27,
    length: 1.8,
    width: 1.5,
    trackWidth: 0.34,
    barrelLength: 1.4,
    barrelWidth: 0.5,
    muzzle: "wide",
  },
  sniper: {
    color: "#46c37b",
    radius: 18,
    length: 1.7,
    width: 1.2,
    trackWidth: 0.28,
    barrelLength: 2.5,
    barrelWidth: 0.22,
    muzzle: "brake",
  },
  shotgunner: {
    color: "#f5c542",
    radius: 22,
    length: 1.6,
    width: 1.4,
    trackWidth: 0.3,
    barrelLength: 1.5,
    barrelWidth: 0.36,
    muzzle: "triple",
    spread: 0.38, // sudut visual ujung tiga laras (radian), bukan nilai gameplay
  },
  striker: {
    color: "#6c8cff",
    radius: 20,
    length: 1.7,
    width: 1.3,
    trackWidth: 0.3,
    barrelLength: 1.6,
    barrelWidth: 0.3,
    muzzle: "plain",
  },
};

/** Warna identitas per peserta (urut sesuai daftar Lobby). */
export const PLAYER_COLORS = [
  "#ff7a1a",
  "#4fd1ff",
  "#46c37b",
  "#f5c542",
  "#c084fc",
  "#ff5d8f",
  "#2dd4bf",
  "#a3e635",
  "#f87171",
  "#94a3b8",
];

/* ============================================================
   PHASE 4: pergerakan dan AI gerak
   Semua angka di bawah adalah PARAMETER SEMENTARA untuk implementasi,
   bukan nilai final dari dokumentasi. Disesuaikan saat fase balancing.
   ============================================================ */

export const MOVEMENT_CONFIG = {
  // Kecepatan gerak (satuan arena per detik). Urutan: Scout tercepat, Heavy paling lambat.
  speeds: {
    scout: 170,
    shotgunner: 135,
    striker: 120,
    sniper: 105,
    heavy: 70,
  },
  defaultSpeed: 100,
  turnRate: 5, // radian per detik (kecepatan badan tank berputar)
  startDelay: 1, // detik jeda setelah arena tampil sebelum tank mulai bergerak
};

export const AI_CONFIG = {
  decisionInterval: 0.15, // detik antar keputusan AI per tank
  distanceTolerance: 40, // toleransi di sekitar jarak ideal
  tankAvoidDistance: 70, // jarak tambahan untuk menjauh dari tank lain
  lookAheadFactor: 2.2, // jarak probe rintangan = radius tank * nilai ini
  obstacleMargin: 6, // ruang aman tambahan saat probe rintangan
  stuckCheckInterval: 0.5, // detik
  stuckDistance: 8, // jika berpindah kurang dari ini dalam interval, dianggap macet
  unstuckDuration: 0.8, // detik

  // Jarak ideal ke target per kelas (perilaku gerak sementara).
  preferredDistance: {
    scout: 180,
    heavy: 150,
    sniper: 420,
    shotgunner: 110,
    striker: 240,
  },
  defaultPreferredDistance: 200,
};

/* ============================================================
   PHASE 5: combat dan projectile
   Cooldown Scout/Sniper, jumlah peluru, dan batas pantulan dibaca dari TANK_CLASSES.
   SEMUA angka lain di bawah adalah PARAMETER SEMENTARA untuk balancing nanti.
   ============================================================ */

export const COMBAT_CONFIG = {
  maxActiveBullets: 150, // jika penuh, peluru tertua dibuang
  hpMultiplier: 5, // pengali HP semua kelas; naikkan untuk pertempuran lebih lama
  turretTurnRate: 7, // radian per detik
  fireAngleTolerance: 0.1, // radian; laras harus searah bidikan sebelum menembak
  leadTargets: true, // bidik sedikit ke depan dari arah gerak target
  maxLeadTime: 1, // detik, batas prediksi
  muzzleOffset: 4, // jarak peluru muncul di depan ujung laras

  stats: {
    scout: {
      maxHP: 85,
      damage: 15,
      bulletSpeed: 450,
      bulletRadius: 4,
      lifetime: 2.5,
      spreadAngle: 0,
      detectionRange: 520,
    },
    heavy: {
      maxHP: 200,
      damage: 40,
      bulletSpeed: 380,
      bulletRadius: 8,
      lifetime: 2.5,
      spreadAngle: 0,
      detectionRange: 600,
      fireCooldown: 1.3,
    },
    sniper: {
      maxHP: 75,
      damage: 14,
      bulletSpeed: 900,
      bulletRadius: 4,
      lifetime: 3,
      spreadAngle: 0,
      detectionRange: 1400,
    },
    shotgunner: {
      maxHP: 145,
      damage: 12,
      bulletSpeed: 420,
      bulletRadius: 4,
      lifetime: 0.9,
      spreadAngle: 0.24,
      detectionRange: 280,
      fireCooldown: 1.0,
    },
    striker: {
      maxHP: 110,
      damage: 18,
      bulletSpeed: 480,
      bulletRadius: 5,
      lifetime: 2.5,
      spreadAngle: 0,
      detectionRange: 600,
      fireCooldown: 1.0,
    },
  },
};

/** Statistik tempur satu kelas: gabungan TANK_CLASSES (nilai dari dokumentasi) dan COMBAT_CONFIG. */
export function getCombatStats(id) {
  const tankClass = getTankClass(id);
  const stats = COMBAT_CONFIG.stats[id];
  if (!tankClass || !stats) {
    throw new Error(`getCombatStats: kelas "${id}" tidak dikenal.`);
  }
  return {
    ...stats,
    maxHP: Math.round(stats.maxHP * COMBAT_CONFIG.hpMultiplier),
    fireCooldown: tankClass.fireCooldown ?? stats.fireCooldown,
    bulletCount: tankClass.bulletCount ?? 1,
    maxBounces: tankClass.maxBounces ?? 0,
  };
}

/* ============================================================
   PHASE 6: AI evasion (parameter sementara untuk balancing)
   ============================================================ */

export const EVASION_CONFIG = {
  predictionHorizon: 0.9, // detik; peluru yang tiba lebih lama dari ini diabaikan
  threatMargin: 8, // jarak aman tambahan di luar radius tank + peluru
  scanInterval: 0.05, // detik antar pemindaian ancaman per tank
  commitTime: 0.35, // detik arah menghindar dipertahankan
  dodgeLookAhead: 2.5, // jarak cek jalur menghindar = radius tank * nilai ini
  reactionChance: 0.7, // peluang AI menyadari satu peluru (1 = selalu)
};

/* ============================================================
   PHASE 7: eliminasi (parameter visual sementara)
   ============================================================ */

export const ELIMINATION_CONFIG = {
  explosionDuration: 0.5, // detik
  explosionScale: 2.2, // radius ledakan maksimal = radius tank * nilai ini
};

/* ============================================================
   PHASE 8: Sudden Death (parameter sementara untuk balancing)
   ============================================================ */

export const SUDDEN_DEATH_CONFIG = {
  triggerTime: 60, // detik sejak pertandingan berjalan
  shrinkDuration: 100, // detik dari ukuran penuh sampai ukuran minimum
  minWidth: 360, // ukuran minimum Safe Zone (satuan arena)
  minHeight: 240,
  damage: 10, // damage per tick bagi tank di luar zona
  damageInterval: 1, // detik antar tick damage
  warningDuration: 3, // detik banner peringatan tampil

  aiInset: 30, // AI mengincar titik sedalam ini (di luar radius tank) dari tepi zona
  aiEdgeBand: 40, // lebar pita dekat tepi tempat AI mulai didorong ke dalam

  colors: {
    danger: "rgba(255, 40, 40, 0.16)",
    border: "#ff4d4d",
    warning: "#ff4d4d",
  },
};

/* ============================================================
   PHASE 9: countdown, kecepatan simulasi, HUD, efek, hasil
   ============================================================ */

export const COUNTDOWN_CONFIG = {
  readyDelay: 0.5, // detik di GAME_READY sebelum countdown (waktu nyata)
  from: 3, // hitung mundur dari angka ini
  stepDuration: 1, // detik per angka (waktu nyata)
  fightDuration: 0.9, // detik teks FIGHT! tampil
};

export const SIM_CONFIG = {
  speeds: [1, 2, 4],
  maxStep: 0.02, // detik; batas langkah simulasi agar collision tetap akurat di 4x
};

export const KILLFEED_CONFIG = {
  maxVisible: 5,
  lifetime: 6, // detik (waktu nyata)
  fadeTime: 0.6,
};

export const RESULT_CONFIG = {
  showDelay: 1.5, // detik setelah FINISHED sebelum Result Screen tampil
};

export const EFFECTS_CONFIG = {
  maxParticles: 400, // ukuran pool; partikel baru diabaikan jika pool penuh
  fireCount: 18,
  smokeCount: 10,
  sparkCount: 12,
  shakeIntensity: 5, // satuan arena
  shakeDuration: 0.35, // detik
};

/* ============================================================
   PHASE 11.1: Power-Up (parameter sementara untuk balancing)
   ============================================================ */
export const POWERUP_CONFIG = {
  enabled: true, // false = tidak ada power-up sama sekali (perilaku sama persis dengan Phase 10)

  spawn: {
    firstDelay: 10, // detik sejak pertandingan berjalan sebelum power-up pertama
    interval: 25, // detik antar kemunculan (dengan variasi +-jitter)
    jitter: 0.2,
    maxActive: 2, // batas power-up yang ada di arena sekaligus
    lifetime: 15, // detik sebelum power-up yang tidak diambil lenyap
    radius: 14, // radius visual dan radius pickup power-up
    clearance: 10, // jarak aman ekstra dari blok/dinding saat memilih posisi
    minTankDistance: 90, // tidak boleh muncul dekat tank
    minItemDistance: 140, // jarak minimum antar power-up
    attempts: 40, // percobaan posisi acak per kemunculan
    stopInSuddenDeath: false, // true = berhenti muncul saat Sudden Death
  },

  types: {
    shield: {
      weight: 1, // peluang relatif muncul
      duration: 6, // detik
      damageMultiplier: 0.3, // damage yang masuk dikalikan nilai ini (0.3 = berkurang 70%)
      blocksZoneDamage: false, // false = damage zona Sudden Death tidak berkurang (zona tetap memaksa pertandingan selesai)
      color: "#4fd1ff",
    },
    repair: {
      weight: 1,
      healFraction: 0.3, // pulihkan 30% dari HP maksimum kelas tank
      spawnInSuddenDeath: false, // tidak muncul saat Sudden Death: pemulihan tidak boleh menunda akhir pertandingan
      color: "#3ddc84",
    },
    rapidFire: {
      weight: 1,
      duration: 6,
      cooldownMultiplier: 0.5, // cooldown tembakan dikalikan nilai ini (0.5 = dua kali lebih cepat)
      color: "#ff9f1a",
    },
  },

  ai: {
    seekRange: 420, // AI hanya mengejar power-up dalam jarak ini (1.5x jika HP rendah)
    lowHpRatio: 0.5, // HP di bawah rasio ini dianggap rendah
    engagedRange: 220, // sedang berduel jarak dekat dengan garis pandang: abaikan power-up (kecuali HP rendah)
    itemDangerRadius: 150, // power-up dianggap berbahaya jika ada lawan sedekat ini darinya
    rivalFactor: 0.6, // lawan yang jaraknya < faktor x jarak saya ke power-up dianggap pesaing
    commitBonus: 1.3, // bonus skor untuk tujuan yang sama agar tidak berpindah-pindah
    giveUpAfter: 7, // detik; menyerah mengejar satu power-up (misalnya terhalang blok)
    zoneMargin: 24, // power-up harus berada sejauh ini di dalam Safe Zone
    value: { shield: 1.0, rapidFire: 0.8, repairBase: 0.5, repairLowHp: 2.5 },
  },
};

/* ============================================================
   PHASE 12.2: Random Arena dan Map Variation
   ============================================================ */
export const MAP_CONFIG = {
  preset: "random", // "random" | "open" | "balanced" | "dense" | "classic"
  seed: null, // angka = map yang sama tiap pertandingan (debug); null = acak (seed tiap map dicatat di arena.meta.seed)
  allowUrlOverride: true, // URL ?map=dense&seed=12345 mengganti preset/seed (hanya di browser)
  randomWeights: { open: 1, balanced: 2, dense: 1 }, // peluang relatif saat preset "random"

  attemptsPerPreset: 40, // percobaan layout per preset sebelum fallback
  placementAttempts: 200, // percobaan posisi blok untuk satu layout
  minAcceptRatio: 0.6, // layout diterima jika memuat >= rasio ini x blocksMin (jumlah tidak dipaksakan)
  fallbackPreset: "balanced", // dicoba jika preset terpilih gagal; setelah itu pola klasik
  probeRadius: 27, // radius tank terbesar (Heavy), untuk uji keterhubungan jalur

  spawn: {
    count: 10, // jumlah tank maksimum yang harus selalu dapat di-spawn
    clearance: 39, // radius tank terbesar + spawnMargin
    safeRadius: 64, // blok tidak boleh lebih dekat dari ini ke titik jangkar spawn
    // Titik jangkar spawn (pecahan area bermain). Harus simetris terhadap tengah arena
    // karena pola blok dicerminkan ke empat kuadran.
    anchors: [
      [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9],
      [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5],
      [0.3, 0.5], [0.7, 0.5],
    ],
  },

  // Posisi akhir Safe Zone (Sudden Death). Ukurannya tetap dari SUDDEN_DEATH_CONFIG (minWidth/minHeight).
  zone: {
    randomize: true, // false = selalu di tengah arena (perilaku lama)
    candidates: 16, // jumlah posisi acak yang dinilai
    offsetFraction: 0.5, // geser maksimum dari tengah, sebagai pecahan ruang sisa (0 = tengah, 1 = menempel dinding)
    minFreeRatio: 0.45, // minimal rasio ruang bebas di dalam zona akhir
    maxAnchorDistance: 0.6, // jarak terjauh jangkar spawn ke zona akhir (pecahan diagonal arena)
    probeRadius: 27,
  },

  // Parameter pola per kuadran (satuan sel grid 40 px); pola dicerminkan ke empat kuadran.
  presets: {
    open: {
      label: "Open Arena",
      blocksMin: 1, blocksMax: 2, // blok per kuadran
      maxBlockSize: 3, // sisi terpanjang blok (sel)
      minGap: 2, // jarak minimum antarblok (sel); 2 sel = 80 px, lebih lebar dari Heavy (54 px)
      edgeGap: 2, // jarak minimum blok dari dinding (sel)
      minFreeRatio: 0.7, // rasio ruang bebas minimum arena
    },
    balanced: {
      label: "Balanced Arena",
      blocksMin: 2, blocksMax: 4,
      maxBlockSize: 3,
      minGap: 2,
      edgeGap: 2,
      minFreeRatio: 0.5,
    },
    dense: {
      label: "Dense Arena",
      blocksMin: 5, blocksMax: 8, // banyak blok kecil: lebih banyak perlindungan
      maxBlockSize: 2,
      minGap: 2,
      edgeGap: 2,
      minFreeRatio: 0.4,
    },
  },
};

/* ============================================================
   PHASE 12.4: AI Personality (diacak sistem; pemain hanya memilih Tank Class)
   `base` = profil netral (sama dengan perilaku AI Phase 6-11). Tiap jenis hanya menimpa parameter yang berbeda.
   enabled: false = semua tank memakai profil netral dan tidak ada label personality.
   ============================================================ */
export const AI_PERSONALITY_CONFIG = {
  enabled: true,
  weights: { aggressive: 1, defensive: 1, camper: 1 }, // peluang relatif; tiap tank diacak independen

  base: {
    decisionIntervalFactor: 1, // pengali AI_CONFIG.decisionInterval (lebih besar = lebih jarang mengubah keputusan)

    // --- Jarak dan pergerakan ---
    preferredFactor: 1, // pengali jarak ideal kelas (AI_CONFIG.preferredDistance)
    bandFactor: 1, // pengali toleransi jarak
    minContactGap: 30, // jarak ideal tidak boleh lebih kecil dari (radius tank + radius target + nilai ini)
    approachWeight: 1, // 1 = langsung mendekat saat terlalu jauh; <1 = bercampur gerak menyamping (chase priority)
    retreatWeight: 1, // 1 = langsung mundur saat terlalu dekat; <1 = bercampur gerak menyamping
    strafeMin: 1.5, // detik minimum sebelum arah memutar (strafe) boleh berganti
    strafeMax: 3,
    strafeFlipChance: 0.4,
    finisherHpRatio: 0, // target dengan HP di bawah rasio ini diburu lebih dekat (0 = nonaktif)
    finisherFactor: 1, // pengali jarak ideal terhadap target lemah
    retreatHpRatio: 0, // HP sendiri di bawah rasio ini + lawan dekat => mundur (0 = tidak pernah)
    retreatRange: 0, // lawan lebih dekat dari ini memicu mundur

    // --- Pemilihan target dan menembak ---
    weaknessBias: 0, // target ber-HP rendah terlihat lebih dekat (0..1)
    inRangeBias: 0, // target dalam jangkauan tembak terlihat lebih dekat (0..1)
    visibleBias: 0, // target dengan garis pandang terlihat lebih dekat (0..1)
    fireRangeFactor: 1, // pengali detectionRange kelas untuk batas menembak
    fireWhileEvading: true, // false = tidak menembak saat sedang menghindar

    // --- Evasion ---
    reactionChance: null, // null = EVASION_CONFIG.reactionChance
    dodgeCommitFactor: 1, // pengali EVASION_CONFIG.commitTime

    // --- Camper (hanya dipakai jika holdPosition: true) ---
    holdPosition: false,
    minEnemyDistance: 0, // lawan lebih dekat dari ini = posisi tidak aman, pindah
    vantageSamples: 24, // jumlah kandidat posisi yang dinilai saat mencari posisi strategis
    vantageMin: 90, // jarak kandidat dari posisi sekarang
    vantageMax: 320,
    visibilityWeight: 1, // bobot jumlah lawan yang terlihat dari posisi itu
    distanceFitWeight: 1.5, // bobot kecocokan jarak ke lawan terdekat dengan jarak tembak ideal
    coverBonus: 0.8, // bonus posisi yang berdekatan dengan blok (perlindungan)
    ricochetCoverFactor: 1, // pengali coverBonus untuk kelas yang punya ricochet
    coverRange: 70,
    travelPenalty: 0.004, // penalti per piksel perpindahan (menghindari berpindah tanpa alasan)
    arriveRadius: 28, // dianggap tiba di posisi jika sedekat ini
    holdMin: 3, // detik bertahan di satu posisi (movement frequency)
    holdMax: 7,
    repickCooldown: 1.5, // jeda minimum antar pencarian posisi baru
    noLosRelocate: 2.5, // detik tanpa garis pandang sebelum pindah posisi

    // --- Power-up (pengali atas POWERUP_CONFIG.ai) ---
    powerUp: {
      lowHpRatio: null, // null = POWERUP_CONFIG.ai.lowHpRatio (ambang HP untuk mencari Repair/Shield)
      rangeFactor: 1, // pengali jangkauan mengejar power-up
      engagedFactor: 1, // pengali jarak "sedang berduel" (lebih besar = lebih sering mengabaikan item saat bertarung)
      dangerFactor: 1, // pengali radius bahaya item (lebih kecil = berani mengambil item berisiko / risk tolerance)
      needBoost: 1, // pengali nilai Repair/Shield saat HP rendah
      weights: { shield: 1, repair: 1, rapidFire: 1 },
    },
  },

  types: {
    aggressive: {
      label: "AGGRESSIVE",
      color: "#F59E0B",
      decisionIntervalFactor: 0.8,
      preferredFactor: 0.6, // mendekat jauh lebih rapat dari jarak ideal kelas (target engagement distance)
      bandFactor: 0.8,
      approachWeight: 1, // chase priority tinggi
      retreatWeight: 0.5,
      strafeMin: 1,
      strafeMax: 2.2,
      strafeFlipChance: 0.5,
      finisherHpRatio: 0.4,
      finisherFactor: 0.75, // menekan target yang sudah lemah
      retreatHpRatio: 0.12, // hampir tidak pernah mundur (risk tolerance tinggi)
      retreatRange: 220,
      weaknessBias: 0.45, // memilih target yang menguntungkan (HP rendah)
      inRangeBias: 0.3, // dan yang sudah dalam jangkauan serang
      fireRangeFactor: 1,
      fireWhileEvading: true, // tekanan serangan tetap berjalan saat menghindar
      reactionChance: 0.6, // lebih sering menerima tembakan
      dodgeCommitFactor: 0.8,
      powerUp: {
        lowHpRatio: 0.35,
        rangeFactor: 0.9,
        engagedFactor: 1.3, // tetap fokus bertarung saat berduel
        dangerFactor: 0.6, // berani mengambil item berisiko
        needBoost: 1,
        weights: { shield: 1.1, repair: 0.7, rapidFire: 1.7 }, // item yang menambah daya serang
      },
    },

    defensive: {
      label: "DEFENSIVE",
      color: "#38BDF8",
      decisionIntervalFactor: 1,
      preferredFactor: 1.35, // preferred safe distance
      bandFactor: 1.2,
      approachWeight: 0.55, // mendekat pelan, bercampur gerak menyamping
      retreatWeight: 1,
      strafeMin: 1.5,
      strafeMax: 3.5,
      strafeFlipChance: 0.4,
      retreatHpRatio: 0.5, // retreat threshold
      retreatRange: 380,
      weaknessBias: 0.15,
      inRangeBias: 0,
      visibleBias: 0.15,
      fireRangeFactor: 0.85,
      fireWhileEvading: false, // menyerang hanya saat situasi aman
      reactionChance: 0.92, // evasion priority tinggi
      dodgeCommitFactor: 1.3,
      powerUp: {
        lowHpRatio: 0.7, // HP threshold untuk mencari Repair/Shield
        rangeFactor: 1.3,
        engagedFactor: 0.7,
        dangerFactor: 1.4, // menghindari item yang berisiko
        needBoost: 1.6,
        weights: { shield: 1.4, repair: 1.5, rapidFire: 0.6 },
      },
    },

    camper: {
      label: "SNIPER CAMPER",
      color: "#A78BFA",
      decisionIntervalFactor: 1.6, // jarang mengubah keputusan
      preferredFactor: 1.6, // preferred shooting distance (dibatasi 85% detectionRange kelas)
      bandFactor: 1.5,
      approachWeight: 0.8,
      retreatWeight: 1,
      retreatHpRatio: 0.35,
      retreatRange: 320,
      weaknessBias: 0.3,
      inRangeBias: 0.1,
      visibleBias: 0.4, // memilih target yang terlihat dari posisinya
      fireRangeFactor: 1,
      fireWhileEvading: true,
      reactionChance: 0.78,
      dodgeCommitFactor: 1.1,
      holdPosition: true,
      minEnemyDistance: 200, // minimum distance dari lawan
      vantageSamples: 24,
      visibilityWeight: 1, // positioning priority
      distanceFitWeight: 1.5,
      coverBonus: 0.8,
      ricochetCoverFactor: 1.3, // kelas dengan ricochet lebih suka posisi dekat blok
      holdMin: 3, // movement frequency: bertahan 3-7 detik sebelum mempertimbangkan pindah
      holdMax: 7,
      powerUp: {
        lowHpRatio: 0.4,
        rangeFactor: 0.6, // enggan meninggalkan posisi untuk item
        engagedFactor: 1,
        dangerFactor: 1.2,
        needBoost: 1,
        weights: { shield: 1, repair: 1, rapidFire: 1 },
      },
    },
  },
};