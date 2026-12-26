import Lobby, { validateRoster } from "./ui/Lobby.js";
import HUD from "./ui/HUD.js";
import KillFeed from "./ui/KillFeed.js";
import ResultScreen from "./ui/ResultScreen.js";
import Countdown from "./ui/Countdown.js";
import MatchSimulation from "./systems/MatchSimulation.js";
import EffectsManager from "./systems/EffectsManager.js";
import {
  COUNTDOWN_CONFIG,
  GAME_CONFIG,
  RESULT_CONFIG,
  SIM_CONFIG,
} from "./config.js";

const IN_GAME_STATES = new Set([
  "GAME_READY",
  "COUNTDOWN",
  "PLAYING",
  "SUDDEN_DEATH",
  "FINISHED",
]);

/**
 * Pusat koordinasi: state aplikasi, game loop (satu requestAnimationFrame), UI, dan siklus hidup
 * pertandingan (mulai, rematch, kembali ke lobby). Seluruh logika simulasi ada di MatchSimulation
 * (modul yang sama dipakai simulasi headless), sehingga tampilan dan pengujian tidak bisa menyimpang.
 */
export default class GameManager {
  constructor() {
    this.state = "MENU";

    // Elemen DOM
    this.statusEl = null;
    this.lobbyRoot = null;
    this.gameRoot = null;
    this.arenaWrap = null;
    this.canvas = null;
    this.ctx = null;
    this.backButton = null;
    this.gameInfo = null;
    this.hudRoot = null;
    this.killfeedRoot = null;
    this.resultRoot = null;

    // UI dan efek yang hidup selama aplikasi (listener dipasang sekali)
    this.lobby = null;
    this.hud = null;
    this.killFeed = null;
    this.resultScreen = null;
    this.effects = null;

    // Pertandingan aktif (null di lobby)
    this.sim = null;
    this.countdown = null;

    // Data pertandingan
    this.players = [];
    this.simSpeed = 1;
    this.readyTimer = 0;
    this.resultTimer = 0;
    this.resultShown = false;
    this.result = null;
    this.debug = false;

    // Render loop
    this.rafId = null;
    this.lastTime = null;
    this.viewScale = 1;
    this.renderScale = 1;

    this.tick = this.tick.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  /* ---------- Akses ke pertandingan aktif ---------- */

  get arena() {
    return this.sim?.arena ?? null;
  }
  get tanks() {
    return this.sim?.tanks ?? [];
  } // HANYA tank hidup
  get projectiles() {
    return this.sim?.projectiles ?? null;
  }
  get elimination() {
    return this.sim?.elimination ?? null;
  }
  get suddenDeath() {
    return this.sim?.suddenDeath ?? null;
  }
  get ai() {
    return this.sim?.ai ?? null;
  }
  get matchTime() {
    return this.sim?.matchTime ?? 0;
  }

  /** Jumlah tank yang benar-benar masih hidup. */
  get activeCount() {
    return this.tanks.filter((tank) => tank.alive && !tank.isEliminated).length;
  }

  init() {
    const byId = (id) => document.getElementById(id);
    this.statusEl = byId("status");
    this.lobbyRoot = byId("lobby-root");
    this.gameRoot = byId("game-root");
    this.arenaWrap = byId("arena-wrap");
    this.canvas = byId("game-canvas");
    this.backButton = byId("btn-back-lobby");
    this.gameInfo = byId("game-info");
    this.hudRoot = byId("hud-root");
    this.killfeedRoot = byId("killfeed-root");
    this.resultRoot = byId("result-root");

    const required = [
      this.statusEl,
      this.lobbyRoot,
      this.gameRoot,
      this.arenaWrap,
      this.canvas,
      this.backButton,
      this.gameInfo,
      this.hudRoot,
      this.killfeedRoot,
      this.resultRoot,
    ];
    if (required.some((element) => !element)) {
      console.error(
        "GameManager: elemen wajib tidak lengkap di index.html (#status, #lobby-root, #game-root, #arena-wrap, #game-canvas, #btn-back-lobby, #game-info, #hud-root, #killfeed-root, #result-root).",
      );
      return false;
    }

    this.ctx = this.canvas.getContext("2d");
    if (!this.ctx) {
      console.error("GameManager: Canvas 2D tidak didukung browser ini.");
      return false;
    }

    this.lobby = new Lobby(this.lobbyRoot, {
      onStart: (players) => this.startMatch(players),
    });
    this.lobby.init();

    this.hud = new HUD(this.hudRoot, {
      onSpeedChange: (speed) => this.setSimSpeed(speed),
    });
    this.hud.init();
    this.killFeed = new KillFeed(this.killfeedRoot);
    this.effects = new EffectsManager();
    this.resultScreen = new ResultScreen(this.resultRoot, {
      onRematch: () => this.rematch(),
      onLobby: () => this.backToLobby(),
    });

    this.backButton.addEventListener("click", () => this.backToLobby());
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleKeyDown);

    this.state = "LOBBY";
    this.setStatus("Aplikasi berhasil diinisialisasi · Lobby siap", true);
    return true;
  }

  isInGame() {
    return IN_GAME_STATES.has(this.state);
  }

  /** Simulasi pertempuran berjalan. */
  isSimulating() {
    return this.state === "PLAYING" || this.state === "SUDDEN_DEATH";
  }

  getEliminationRecords() {
    return this.elimination
      ? this.elimination.records.map((record) => ({ ...record }))
      : [];
  }

  getResult() {
    return this.result;
  }

  setSimSpeed(speed) {
    if (SIM_CONFIG.speeds.includes(speed)) this.simSpeed = speed;
  }

  /* ---------- Transisi state ---------- */

  startMatch(players) {
    const error = validateRoster(players);
    if (error) {
      this.lobby.showNotice(error, "error");
      return false;
    }

    this.players = players.map((player) => ({ ...player }));

    try {
      this.prepareMatch();
    } catch (err) {
      console.error(err);
      this.releaseMatch();
      this.lobby.showNotice(`Gagal menyiapkan arena: ${err.message}`, "error");
      return false;
    }

    this.lobbyRoot.hidden = true;
    this.gameRoot.hidden = false;
    this.enterGameReady();
    this.resizeCanvas();
    this.startLoop();
    return true;
  }

  /** Buat pertandingan baru (peta acak baru, tank baru) dan reset seluruh UI/efek pertandingan sebelumnya. */
  prepareMatch() {
    this.sim = new MatchSimulation(this.players, {
      onEliminated: (record, tank) => this.handleEliminated(record, tank),
      onSuddenDeath: () => this.handleSuddenDeathStart(),
      onStep: (dt) => this.effects.update(dt),
      onPowerUpCollect: (item) => this.effects.pickup(item.x, item.y, item.color),
      onFinished: (result) => this.handleFinished(result),
    });
    this.countdown = new Countdown({ onGo: () => this.handleCountdownGo() });

    this.effects.clear();
    this.killFeed.clear();
    this.resultScreen.hide();
    this.result = null;
    this.resultShown = false;
    this.readyTimer = 0;
    this.resultTimer = 0;
  }

  enterGameReady() {
    this.state = "GAME_READY";
    this.readyTimer = 0;
    const meta = this.arena?.meta;
    const mapInfo = meta ? ` · ${meta.label} (seed ${meta.seed})` : "";
    this.gameInfo.textContent = `${this.players.length} tank${mapInfo} · tekan D untuk debug`;
    this.setStatus(
      `Arena siap · ${this.players.length} tank (GAME_READY)`,
      true,
    );
  }

  beginCountdown() {
    if (!this.countdown) return;
    this.state = "COUNTDOWN";
    this.countdown.start();
    this.setStatus("Pertandingan segera dimulai (COUNTDOWN)", true);
  }

  handleCountdownGo() {
    if (this.state !== "COUNTDOWN") return;
    this.state = "PLAYING";
    this.setStatus(
      `Pertempuran berlangsung · ${this.activeCount} tank (PLAYING)`,
      true,
    );
  }

  handleSuddenDeathStart() {
    if (this.state !== "PLAYING") return;
    this.state = "SUDDEN_DEATH";
    this.setStatus(
      `SUDDEN DEATH · arena menyusut · ${this.activeCount} tank`,
      true,
    );
  }

  /** Dipanggil MatchSimulation sekali per eliminasi (peluru dan state AI sudah dibersihkan di sana). */
  handleEliminated(record, tank) {
    this.killFeed.add(record);
    this.effects.explode(tank.x, tank.y, tank.radius);
  }

  /** Dipanggil MatchSimulation sekali saat ada pemenang atau seri. */
  handleFinished(result) {
    this.state = "FINISHED";
    this.result = result;
    this.resultTimer = 0;
    this.resultShown = false;
    this.setStatus(
      result.outcome === "win"
        ? `Pertandingan selesai · pemenang: ${result.winner.name} (FINISHED)`
        : "Pertandingan selesai · seri (FINISHED)",
      true,
    );
  }

  /** Bersihkan seluruh data pertandingan; daftar peserta dipertahankan. */
  disposeMatch() {
    this.sim?.dispose(); // peluru kembali ke pool
    this.sim = null;
    this.countdown = null;
    this.effects?.clear();
    this.killFeed?.clear();
    this.resultScreen?.hide();
    this.result = null;
    this.resultShown = false;
  }

  releaseMatch() {
    this.disposeMatch();
    this.players = [];
    this.debug = false;
    this.simSpeed = 1;
  }

  /** Mulai ulang dengan peserta dan kelas yang sama. Hanya berlaku dari FINISHED (klik ganda diabaikan). */
  rematch() {
    if (this.state !== "FINISHED" || this.players.length === 0) return;

    const players = this.players;
    this.disposeMatch();
    this.players = players;

    try {
      this.prepareMatch();
    } catch (err) {
      console.error(err);
      this.backToLobby();
      this.lobby.showNotice(
        `Gagal menyiapkan rematch: ${err.message}`,
        "error",
      );
      return;
    }

    this.enterGameReady();
    this.resizeCanvas();
  }

  backToLobby() {
    this.stopLoop();
    this.gameRoot.hidden = true;
    this.lobbyRoot.hidden = false;

    this.releaseMatch();
    this.state = "LOBBY";
    this.setStatus("Aplikasi berhasil diinisialisasi · Lobby siap", true);
  }

  handleKeyDown(event) {
    if (event.code !== "KeyD" || event.repeat || !this.isInGame()) return;
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    this.debug = !this.debug;
  }

  /* ---------- Canvas ---------- */

  handleResize() {
    if (this.isInGame()) this.resizeCanvas();
  }

  resizeCanvas() {
    if (!this.arena) return;
    const { width, height } = this.arena;

    this.arenaWrap.style.maxWidth = `min(100%, max(20rem, calc((100vh - 21rem) * ${width / height})))`;
    this.canvas.style.aspectRatio = `${width} / ${height}`;

    const cssWidth = this.canvas.clientWidth;
    if (!cssWidth) return;

    const cssHeight = (cssWidth * height) / width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);

    this.viewScale = cssWidth / width;
    this.renderScale = this.canvas.width / width;
  }

  /* ---------- Game loop ---------- */

  startLoop() {
    if (this.rafId !== null) return; // pastikan hanya satu loop aktif
    this.lastTime = null;
    this.rafId = requestAnimationFrame(this.tick);
  }

  stopLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.lastTime = null;
  }

  tick(timestamp) {
    if (this.lastTime === null) this.lastTime = timestamp;
    const deltaTime = Math.min(
      (timestamp - this.lastTime) / 1000,
      GAME_CONFIG.MAX_DELTA_TIME,
    );
    this.lastTime = timestamp;

    this.update(deltaTime);
    this.render();

    if (this.rafId !== null) this.rafId = requestAnimationFrame(this.tick);
  }

  /**
   * deltaTime = waktu NYATA (dibatasi). Countdown, Kill Feed, dan Result Screen memakai waktu nyata;
   * simulasi memakai waktu nyata x kecepatan (MatchSimulation.advance memecahnya menjadi langkah kecil).
   */
  update(deltaTime) {
    if (!this.sim) return;

    switch (this.state) {
      case "GAME_READY":
        this.readyTimer += deltaTime;
        if (this.readyTimer >= COUNTDOWN_CONFIG.readyDelay)
          this.beginCountdown();
        break;
      case "COUNTDOWN":
        this.countdown.update(deltaTime); // memanggil handleCountdownGo saat selesai
        break;
      case "PLAYING":
      case "SUDDEN_DEATH":
        this.countdown?.update(deltaTime); // hanya menganimasikan teks FIGHT!
        this.sim.advance(deltaTime, this.simSpeed);
        break;
      case "FINISHED":
        this.updateFinished(deltaTime);
        break;
      default:
        break;
    }

    this.killFeed.update(deltaTime);
    this.syncHud();
  }

  /** Gameplay berhenti; hanya efek visual yang diselesaikan, lalu Result Screen tampil. */
  updateFinished(realDt) {
    this.elimination.update(realDt);
    this.effects.update(realDt);

    if (this.resultShown || !this.result) return;
    this.resultTimer += realDt;
    if (this.resultTimer >= RESULT_CONFIG.showDelay) {
      this.resultShown = true;
      this.resultScreen.show(this.result);
    }
  }

  syncHud() {
    const sd = this.suddenDeath;
    this.hud.update({
      state: this.state,
      matchTime: this.matchTime,
      alive: this.activeCount,
      total: this.players.length,
      eliminations: this.elimination.records.length,
      sdState: sd.state,
      sdCountdown: sd.timeUntilStart,
      sdProgress: sd.progress,
      speed: this.simSpeed,
      powerUps: this.powerUpText(),
    });
  }

  /** Ringkasan power-up untuk HUD: jumlah di arena dan jumlah tank yang sedang mendapat efek. */
  powerUpText() {
    const pu = this.sim?.powerUps;
    if (!pu) return "Nonaktif";
    let shield = 0;
    let rapid = 0;
    for (const tank of this.tanks) {
      if (tank.effects.shield > 0) shield++;
      if (tank.effects.rapidFire > 0) rapid++;
    }
    return `Di arena ${pu.count} · Shield ${shield} · Rapid ${rapid}`;
  }

  /* ---------- Render ---------- */

  render() {
    if (!this.arena) return;
    const { ctx, canvas } = this;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);

    // Screen shake hanya menggeser gambar; posisi objek dan collision tidak berubah.
    const shake = this.effects.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    this.arena.render(ctx);
    this.suddenDeath.render(ctx);
    this.sim.powerUps?.render(ctx);
    this.projectiles.render(ctx);
    for (const tank of this.tanks) tank.render(ctx);
    for (const tank of this.tanks) tank.renderEffects(ctx, this.matchTime);
    this.elimination.render(ctx);
    this.effects.render(ctx);
    this.renderWinnerRing(ctx);
    if (this.debug) this.renderDebug(ctx);
    for (const tank of this.tanks) tank.renderOverlay(ctx, this.viewScale);
    this.suddenDeath.renderWarning(ctx);

    ctx.restore();

    this.countdown?.render(ctx, this.arena.width, this.arena.height);
  }

  renderWinnerRing(ctx) {
    if (this.state !== "FINISHED" || !this.result?.winner) return;
    const winner = this.tanks.find((tank) => tank.id === this.result.winner.id);
    if (!winner) return;

    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 250);
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffd24d";
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.beginPath();
    ctx.arc(winner.x, winner.y, winner.radius + 8 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Alat uji: garis ke target, arah badan, cincin biru saat menghindar, dan penghitung. */
  renderDebug(ctx) {
    ctx.save();
    ctx.lineWidth = 1.5;

    for (const tank of this.tanks) {
      if (!tank.alive) continue;

      const target = this.ai?.getTarget(tank);
      if (target?.alive) {
        const canFire = tank.attackCommand?.fire;
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = canFire
          ? "rgba(255, 122, 26, 0.8)"
          : "rgba(160, 168, 180, 0.4)";
        ctx.beginPath();
        ctx.moveTo(tank.x, tank.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      }

      ctx.setLineDash([]);
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(tank.x, tank.y);
      ctx.lineTo(
        tank.x + Math.cos(tank.rotation) * tank.radius * 2.2,
        tank.y + Math.sin(tank.rotation) * tank.radius * 2.2,
      );
      ctx.stroke();

      if (this.ai?.isEvading(tank)) {
        ctx.strokeStyle = "#4fd1ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tank.x, tank.y, tank.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.5;
      }
    }

    const pool = this.projectiles?.pool.stats();
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `State: ${this.state} · ${this.simSpeed}x · Peluru: ${this.projectiles?.count ?? 0} (pool: ${pool?.created ?? 0} dibuat, ${pool?.reused ?? 0} dipakai ulang)`,
      52,
      20,
    );
    ctx.fillText(
      `Tank aktif: ${this.activeCount} · Eliminasi: ${this.elimination?.records.length ?? 0} · Efek tank: ${this.elimination?.pendingCount ?? 0} · Partikel: ${this.effects?.activeCount ?? 0}`,
      52,
      40,
    );

    const sd = this.suddenDeath;
    if (sd) {
      const info =
        sd.state === "waiting"
          ? `mulai dalam ${sd.timeUntilStart.toFixed(0)} dtk`
          : `${sd.state} · menyusut ${(sd.progress * 100).toFixed(0)}%`;
      ctx.fillText(`Sudden Death: ${info}`, 52, 60);
    }

    ctx.restore();
  }

  /* ---------- Util ---------- */

  getPlayers() {
    return this.players.map((player) => ({ ...player }));
  }

  setStatus(message, ok) {
    this.statusEl.textContent = message;
    this.statusEl.classList.toggle("status--ok", ok);
  }
}
