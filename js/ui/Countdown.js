import { COUNTDOWN_CONFIG } from "../config.js";

/**
 * Hitung mundur 3-2-1-FIGHT! digambar di Canvas. Memakai waktu nyata.
 * onGo dipanggil tepat satu kali saat angka terakhir selesai (gameplay dimulai);
 * teks FIGHT! masih tampil sebentar sesudahnya.
 */
export default class Countdown {
  constructor({ onGo } = {}) {
    this.onGo = onGo;
    this.elapsed = 0;
    this.running = false;
    this.went = false;
    this.done = false;
  }

  start() {
    this.elapsed = 0;
    this.running = true;
    this.went = false;
    this.done = false;
  }

  update(dt) {
    if (!this.running) return;
    const { from, stepDuration, fightDuration } = COUNTDOWN_CONFIG;
    const goTime = from * stepDuration;

    this.elapsed += dt;
    if (!this.went && this.elapsed >= goTime) {
      this.went = true;
      this.onGo?.();
    }
    if (this.elapsed >= goTime + fightDuration) {
      this.running = false;
      this.done = true;
    }
  }

  render(ctx, width, height) {
    if (!this.running) return;
    const { from, stepDuration, fightDuration } = COUNTDOWN_CONFIG;
    const goTime = from * stepDuration;

    let label;
    let t;
    let color;
    let size;
    if (this.elapsed < goTime) {
      const index = Math.floor(this.elapsed / stepDuration);
      label = String(from - index);
      t = (this.elapsed - index * stepDuration) / stepDuration;
      color = "#ffffff";
      size = 190;
    } else {
      label = "FIGHT!";
      t = Math.min(1, (this.elapsed - goTime) / fightDuration);
      color = "#ff7a1a";
      size = 120;
    }

    const scale = 1 + 0.45 * (1 - t) * (1 - t);
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

    ctx.save();
    if (label !== "FIGHT!") {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.22 * alpha})`;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
}
