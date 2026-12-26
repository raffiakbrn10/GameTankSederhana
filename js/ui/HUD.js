import { SIM_CONFIG } from "../config.js";
import { formatTime } from "../utils/MathUtils.js";

const STATE_LABELS = {
  GAME_READY: "BERSIAP",
  COUNTDOWN: "HITUNG MUNDUR",
  PLAYING: "BERTANDING",
  SUDDEN_DEATH: "SUDDEN DEATH",
  FINISHED: "SELESAI",
};

/** HUD berbasis DOM. Data dikirim GameManager lewat update(); DOM hanya ditulis saat nilainya berubah. */
export default class HUD {
  constructor(root, { onSpeedChange } = {}) {
    this.root = root;
    this.onSpeedChange = onSpeedChange;
    this.cache = {};
    this.els = {};
  }

  /** Dipanggil sekali (listener tidak dipasang ulang saat rematch). */
  init() {
    const speedButtons = SIM_CONFIG.speeds
      .map(
        (speed) =>
          `<button type="button" class="hud__speed" data-speed="${speed}" aria-pressed="false">${speed}x</button>`,
      )
      .join("");

    this.root.innerHTML = `
      <div class="hud__item"><span class="hud__label">WAKTU</span><span class="hud__value" data-hud="timer">00:00</span></div>
      <div class="hud__item"><span class="hud__label">ALIVE</span><span class="hud__value" data-hud="alive">0/0</span></div>
      <div class="hud__item"><span class="hud__label">ELIMINASI</span><span class="hud__value" data-hud="kills">0</span></div>
      <div class="hud__item hud__item--wide"><span class="hud__label" data-hud="status">BERSIAP</span><span class="hud__value hud__value--small" data-hud="zone"></span></div>
      <div class="hud__item hud__item--wide"><span class="hud__label">POWER-UP</span><span class="hud__value hud__value--small" data-hud="powerups">-</span></div>
      <div class="hud__item hud__item--speed"><span class="hud__label">KECEPATAN</span><span class="hud__speeds">${speedButtons}</span></div>`;

    for (const node of this.root.querySelectorAll("[data-hud]")) {
      this.els[node.dataset.hud] = node;
    }
    this.speedButtons = [...this.root.querySelectorAll(".hud__speed")];

    this.root.addEventListener("click", (event) => {
      const button = event.target.closest(".hud__speed");
      if (button) this.onSpeedChange?.(Number(button.dataset.speed));
    });
  }

  setText(key, text) {
    if (this.cache[key] === text) return;
    this.cache[key] = text;
    this.els[key].textContent = text;
  }

  /**
   * @param {{ state: string, matchTime: number, alive: number, total: number, eliminations: number,
   *   sdState: string, sdCountdown: number, sdProgress: number, speed: number }} data
   */
  update(data) {
    this.setText("timer", formatTime(data.matchTime));
    this.setText("alive", `${data.alive}/${data.total}`);
    this.setText("kills", String(data.eliminations));
    this.setText("status", STATE_LABELS[data.state] ?? data.state);
    if (data.powerUps !== undefined)
    this.setText("powerups", data.powerUps);

    let zoneText;
    if (data.sdState === "waiting") {
      zoneText = `Sudden Death dalam ${formatTime(data.sdCountdown)}`;
    } else if (data.sdState === "active") {
      zoneText = `Zona menyusut ${Math.round(data.sdProgress * 100)}%`;
    } else {
      zoneText = "Zona minimum";
    }
    this.setText("zone", zoneText);

    const danger = data.sdState !== "waiting";
    if (this.cache.danger !== danger) {
      this.cache.danger = danger;
      this.root.classList.toggle("hud--danger", danger);
    }

    if (this.cache.speed !== data.speed) {
      this.cache.speed = data.speed;
      for (const button of this.speedButtons) {
        button.setAttribute(
          "aria-pressed",
          String(Number(button.dataset.speed) === data.speed),
        );
      }
    }
  }
}
