import { ARENA_CONFIG, MAP_CONFIG, SUDDEN_DEATH_CONFIG } from "../config.js";
import { createSeededRng } from "../utils/MathUtils.js";
import ArenaManager from "./ArenaManager.js";

/* ============================================================
   Helper kecil
   ============================================================ */

/** Jarak titik ke persegi panjang (0 jika titik berada di dalamnya). */
function distanceToRect(px, py, rect) {
  const dx = Math.max(rect.x - px, 0, px - (rect.x + rect.width));
  const dy = Math.max(rect.y - py, 0, py - (rect.y + rect.height));
  return Math.hypot(dx, dy);
}

/** Titik jangkar spawn dalam koordinat arena (simetris terhadap tengah arena). */
export function getSpawnAnchors(config = ARENA_CONFIG) {
  const t = config.wallThickness;
  const area = {
    x: t,
    y: t,
    width: config.width - 2 * t,
    height: config.height - 2 * t,
  };
  return MAP_CONFIG.spawn.anchors.map(([fx, fy]) => ({
    x: area.x + fx * area.width,
    y: area.y + fy * area.height,
  }));
}

/** Override dari URL (?map=dense&seed=123). Hanya berlaku di browser dan bila diizinkan config. */
function readUrlOverrides() {
  if (!MAP_CONFIG.allowUrlOverride || typeof location === "undefined")
    return {};
  const params = new URLSearchParams(location.search);
  const map = params.get("map");
  const seed = params.get("seed");
  const validMap =
    map === "random" ||
    map === "classic" ||
    (map !== null && map in MAP_CONFIG.presets);
  return {
    preset: validMap ? map : undefined,
    seed:
      seed !== null && seed !== "" && Number.isFinite(Number(seed))
        ? Number(seed) >>> 0
        : undefined,
  };
}

function resolveSeed(seed, rng) {
  if (seed !== null && seed !== undefined) return seed >>> 0;
  return Math.floor(rng() * 4294967296) >>> 0;
}

function weightedPreset(random, ids) {
  const weights = ids.map((id) =>
    Math.max(0, MAP_CONFIG.randomWeights[id] ?? 0),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return ids[0];
  let roll = random() * total;
  for (let i = 0; i < ids.length; i++) {
    roll -= weights[i];
    if (roll < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

/** Urutan preset yang dicoba: yang diminta/terpilih acak, lalu fallbackPreset. */
function presetOrder(requested, random) {
  const ids = Object.keys(MAP_CONFIG.presets);
  const primary = ids.includes(requested)
    ? requested
    : weightedPreset(random, ids);
  const order = [primary];
  if (
    MAP_CONFIG.fallbackPreset !== primary &&
    ids.includes(MAP_CONFIG.fallbackPreset)
  ) {
    order.push(MAP_CONFIG.fallbackPreset);
  }
  return order;
}

/* ============================================================
   Pembentukan layout dan validasi penempatan blok
   ============================================================ */

/** Empat persegi (px) yang dihasilkan satu blok kuadran setelah dicerminkan oleh ArenaManager. */
function mirroredRects(block, cols, rows, g) {
  const { col, row, w, h } = block;
  const mc = cols - col - w;
  const mr = rows - row - h;
  return [
    [col, row],
    [mc, row],
    [col, mr],
    [mc, mr],
  ].map(([c, r]) => ({
    x: c * g,
    y: r * g,
    width: w * g,
    height: h * g,
  }));
}

/**
 * Alasan sebuah blok TIDAK boleh ditempatkan (atau null jika valid):
 * - "bounds": keluar dari area kuadran yang diizinkan
 * - "overlap": bertumpuk/terlalu dekat dengan blok yang sudah ada (jarak minimum minGap)
 * - "spawn": terlalu dekat dengan area aman spawn
 * - "reserved": menutupi titik yang dicadangkan (misalnya lokasi power-up yang sudah ada)
 */
function placementProblem(block, placed, preset, limits, anchors, reserved, g) {
  const { col, row, w, h } = block;
  if (
    col < limits.colMin ||
    row < limits.rowMin ||
    col + w > limits.colEnd ||
    row + h > limits.rowEnd
  ) {
    return "bounds";
  }

  for (const b of placed) {
    const sepX = Math.max(col - (b[0] + b[2]), b[0] - (col + w));
    const sepY = Math.max(row - (b[1] + b[3]), b[1] - (row + h));
    if (Math.max(sepX, sepY) < preset.minGap) return "overlap";
  }

  // Semua cermin diperiksa, karena titik cadangan tidak harus simetris.
  const rects = mirroredRects(block, limits.cols, limits.rows, g);
  for (const rect of rects) {
    for (const a of anchors) {
      if (distanceToRect(a.x, a.y, rect) < MAP_CONFIG.spawn.safeRadius)
        return "spawn";
    }
    for (const r of reserved) {
      if (distanceToRect(r.x, r.y, rect) < r.radius) return "reserved";
    }
  }
  return null;
}

/**
 * Susun blok satu kuadran untuk preset tertentu. Setiap blok divalidasi saat akan ditempatkan;
 * jika posisi tidak valid dicoba posisi lain sampai MAP_CONFIG.placementAttempts. Jumlah blok
 * tidak dipaksakan: yang tertempatkan bisa kurang dari target bila ruang tidak memungkinkan.
 * @returns {{ blocks: number[][], target: number }} blocks = [kolom, baris, lebar, tinggi] dalam sel grid
 */
function buildLayout(
  config,
  random,
  presetId,
  { anchors = [], reserved = [] } = {},
) {
  const preset = MAP_CONFIG.presets[presetId];
  const g = config.gridSize;
  const cols = Math.floor(config.width / g);
  const rows = Math.floor(config.height / g);
  const wallCells = Math.ceil(config.wallThickness / g);
  const limits = {
    cols,
    rows,
    colMin: wallCells + preset.edgeGap,
    rowMin: wallCells + preset.edgeGap,
    // Blok tidak boleh melewati batas ini, sehingga jarak ke cerminnya minimal minGap sel.
    colEnd: cols / 2 - Math.ceil(preset.minGap / 2),
    rowEnd: rows / 2 - Math.ceil(preset.minGap / 2),
  };
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));

  const target = int(preset.blocksMin, preset.blocksMax);
  const placed = [];
  for (
    let attempt = 0;
    attempt < MAP_CONFIG.placementAttempts && placed.length < target;
    attempt++
  ) {
    const w = int(1, preset.maxBlockSize);
    const h = int(1, preset.maxBlockSize);
    if (limits.colMin + w > limits.colEnd || limits.rowMin + h > limits.rowEnd)
      continue;
    const block = {
      col: int(limits.colMin, limits.colEnd - w),
      row: int(limits.rowMin, limits.rowEnd - h),
      w,
      h,
    };
    if (placementProblem(block, placed, preset, limits, anchors, reserved, g))
      continue; // coba posisi lain
    placed.push([block.col, block.row, block.w, block.h]);
  }
  return { blocks: placed, target };
}

/** Pola satu kuadran (kompatibel dengan versi sebelumnya): [kolom, baris, lebar, tinggi] dalam sel grid. */
export function generatePattern(
  config = ARENA_CONFIG,
  rng = Math.random,
  presetId = "balanced",
  context = {},
) {
  const id = presetId in MAP_CONFIG.presets ? presetId : "balanced";
  return buildLayout(config, rng, id, {
    anchors: getSpawnAnchors(config),
    ...context,
  }).blocks;
}

/* ============================================================
   Validasi arena (keterhubungan, ruang gerak, spawn)
   ============================================================ */

/**
 * Validasi arena dengan data yang sama dengan gameplay (ArenaManager.isPositionFree):
 * 1. Seluruh area yang bisa dilalui tank terbesar saling terhubung (flood fill, grid 10 px,
 *    radius = probeRadius), jadi tidak ada kantong terisolasi atau jalur yang terputus.
 *    Dipakai radius tank, bukan hanya sel grid, sehingga jalur yang terlalu sempit dianggap tertutup.
 * 2. Rasio ruang bebas terhadap area yang mungkin dilalui >= minFreeRatio (ruang gerak cukup).
 * 3. Setiap titik jangkar spawn bebas dan berada di area yang terhubung.
 * 4. Tersedia titik spawn untuk spawnCount tank.
 */
export function validateArena(
  arena,
  {
    probeRadius = MAP_CONFIG.probeRadius,
    step = 10,
    spawnCount = MAP_CONFIG.spawn.count,
    spawnClearance = MAP_CONFIG.spawn.clearance,
    minFreeRatio = 0,
    anchors = null,
  } = {},
) {
  const area = arena.playArea;
  const nx = Math.floor(area.width / step) + 1;
  const ny = Math.floor(area.height / step) + 1;
  const free = new Uint8Array(nx * ny);
  let freeCount = 0;
  let boundsCount = 0; // node yang secara geometri muat tank (tanpa memperhitungkan blok)
  let start = -1;

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = area.x + i * step;
      const y = area.y + j * step;
      const inside =
        x - probeRadius >= area.x &&
        x + probeRadius <= area.x + area.width &&
        y - probeRadius >= area.y &&
        y + probeRadius <= area.y + area.height;
      if (!inside) continue;
      boundsCount++;
      if (arena.isPositionFree(x, y, probeRadius)) {
        free[j * nx + i] = 1;
        freeCount++;
        if (start < 0) start = j * nx + i;
      }
    }
  }
  if (freeCount === 0) return { ok: false, reason: "tidak ada ruang bebas" };

  // Flood fill 4 arah dari node bebas pertama.
  const seen = new Uint8Array(nx * ny);
  const stack = [start];
  seen[start] = 1;
  let reached = 0;
  while (stack.length) {
    const idx = stack.pop();
    reached++;
    const i = idx % nx;
    const j = (idx - i) / nx;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const n = nj * nx + ni;
      if (free[n] && !seen[n]) {
        seen[n] = 1;
        stack.push(n);
      }
    }
  }
  if (reached !== freeCount)
    return { ok: false, reason: `jalur terpisah (${reached}/${freeCount})` };

  const freeRatio = freeCount / boundsCount;
  if (freeRatio < minFreeRatio)
    return {
      ok: false,
      reason: `ruang gerak kurang (${freeRatio.toFixed(2)} < ${minFreeRatio})`,
    };

  for (const a of anchors ?? getSpawnAnchors(arena.config)) {
    if (!arena.isPositionFree(a.x, a.y, spawnClearance))
      return { ok: false, reason: "area spawn tertutup" };
    const i = Math.round((a.x - area.x) / step);
    const j = Math.round((a.y - area.y) / step);
    if (!seen[j * nx + i])
      return { ok: false, reason: "area spawn terisolasi" };
  }

  const spawns = arena.getSpawnPoints(spawnCount, spawnClearance);
  if (spawns.length < spawnCount)
    return { ok: false, reason: `spawn hanya ${spawns.length}/${spawnCount}` };
  return { ok: true, freeNodes: freeCount, freeRatio };
}

/* ============================================================
   Safe Zone akhir acak (Sudden Death)
   ============================================================ */

/** Rasio titik di dalam `rect` yang bisa ditempati tank berradius `radius` (sampling grid 20 px). */
function freeRatioInRect(arena, rect, radius, step = 20) {
  let total = 0;
  let free = 0;
  for (let y = rect.y + step / 2; y < rect.y + rect.height; y += step) {
    for (let x = rect.x + step / 2; x < rect.x + rect.width; x += step) {
      total++;
      if (arena.isPositionFree(x, y, radius)) free++;
    }
  }
  return total ? free / total : 0;
}

/**
 * Pilih posisi akhir Safe Zone. Ukuran mengikuti SUDDEN_DEATH_CONFIG (minWidth/minHeight) dan
 * zona selalu di dalam area bermain. Beberapa posisi acak dinilai; yang diterima adalah yang
 * cukup lapang (bukan didominasi blok) dan tidak terlalu jauh dari titik jangkar spawn, sehingga
 * tidak ada tank yang langsung dirugikan oleh penempatan zona. Dari yang diterima dipilih satu secara acak.
 * Jika tidak ada yang memenuhi, dipakai yang paling lapang, atau tengah arena sebagai pilihan terakhir.
 */
export function pickSafeZone(
  arena,
  random,
  anchors = getSpawnAnchors(arena.config),
) {
  const Z = MAP_CONFIG.zone;
  const area = arena.playArea;
  const width = Math.max(1, Math.min(SUDDEN_DEATH_CONFIG.minWidth, area.width));
  const height = Math.max(
    1,
    Math.min(SUDDEN_DEATH_CONFIG.minHeight, area.height),
  );
  const centered = {
    x: area.x + (area.width - width) / 2,
    y: area.y + (area.height - height) / 2,
    width,
    height,
  };
  if (!Z.randomize) return centered;

  const maxOffsetX = ((area.width - width) / 2) * Z.offsetFraction;
  const maxOffsetY = ((area.height - height) / 2) * Z.offsetFraction;
  const diagonal = Math.hypot(area.width, area.height);

  const accepted = [];
  let roomiest = null;
  let roomiestRatio = -1;
  for (let i = 0; i < Z.candidates; i++) {
    const rect = {
      x: centered.x + (i === 0 ? 0 : (random() * 2 - 1) * maxOffsetX), // kandidat pertama = tengah arena
      y: centered.y + (i === 0 ? 0 : (random() * 2 - 1) * maxOffsetY),
      width,
      height,
    };
    const ratio = freeRatioInRect(arena, rect, Z.probeRadius);
    if (ratio > roomiestRatio) {
      roomiestRatio = ratio;
      roomiest = rect;
    }
    if (ratio < Z.minFreeRatio) continue;

    let farthest = 0;
    for (const a of anchors)
      farthest = Math.max(farthest, distanceToRect(a.x, a.y, rect));
    if (farthest / diagonal > Z.maxAnchorDistance) continue;
    accepted.push(rect);
  }

  if (accepted.length > 0)
    return accepted[Math.floor(random() * accepted.length)];
  return roomiest && roomiestRatio >= Z.minFreeRatio ? roomiest : centered;
}

/* ============================================================
   Titik masuk: buat arena
   ============================================================ */

/**
 * Buat arena baru. Urutan: pilih seed -> pilih preset -> susun layout (dengan validasi penempatan)
 * -> validasi arena -> (jika gagal) preset cadangan -> pola klasik -> pilih Safe Zone akhir.
 * Hasilnya ArenaManager dengan `arena.meta` = { preset, label, seed, attempts, fallback, blocks, safeZone }.
 *
 * Seed: options.seed > URL ?seed > MAP_CONFIG.seed > diambil dari rng. Seed yang sama (dengan preset
 * yang sama) selalu menghasilkan peta dan Safe Zone yang sama.
 *
 * @param {object} config ARENA_CONFIG
 * @param {() => number} rng sumber angka acak untuk seed (default Math.random)
 * @param {{ preset?: string, seed?: number, reserved?: {x:number,y:number,radius:number}[] }} options
 *   reserved: titik yang tidak boleh tertutup blok (misalnya lokasi power-up yang sudah ada)
 */
export function createArena(
  config = ARENA_CONFIG,
  rng = Math.random,
  options = {},
) {
  const url = readUrlOverrides();
  const seed = resolveSeed(options.seed ?? url.seed ?? MAP_CONFIG.seed, rng);
  const random = createSeededRng(seed);
  const requested = options.preset ?? url.preset ?? MAP_CONFIG.preset;
  const classicOnly =
    config.layout?.mode === "classic" || requested === "classic";
  const anchors = getSpawnAnchors(config);
  const reserved = options.reserved ?? [];

  let arena = null;
  let presetId = "classic";
  let attempts = 0;
  let fallback = false;

  if (!classicOnly) {
    const order = presetOrder(requested, random);
    for (const id of order) {
      const preset = MAP_CONFIG.presets[id];
      const minBlocks = Math.max(
        1,
        Math.ceil(preset.blocksMin * MAP_CONFIG.minAcceptRatio),
      );
      for (let n = 0; n < MAP_CONFIG.attemptsPerPreset && !arena; n++) {
        attempts++;
        const layout = buildLayout(config, random, id, { anchors, reserved });
        if (layout.blocks.length < minBlocks) continue; // terlalu sedikit untuk preset ini
        const candidate = new ArenaManager(config, {
          pattern: layout.blocks,
        }).init();
        if (
          validateArena(candidate, {
            minFreeRatio: preset.minFreeRatio,
            anchors,
          }).ok
        ) {
          arena = candidate;
          presetId = id;
          fallback = id !== order[0];
        }
      }
      if (arena) break;
    }
    if (!arena) fallback = true; // semua percobaan gagal: pola klasik
  }

  if (!arena) arena = new ArenaManager(config).init(); // pola klasik

  arena.meta = {
    preset: presetId,
    label: MAP_CONFIG.presets[presetId]?.label ?? "Classic Arena",
    seed,
    attempts,
    fallback,
    blocks: arena.obstacles.length,
    safeZone: pickSafeZone(arena, random, anchors),
  };
  return arena;
}
