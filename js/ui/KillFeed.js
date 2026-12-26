import { KILLFEED_CONFIG, getTankClass } from "../config.js";
import { formatTime } from "../utils/MathUtils.js";

function label(name, classId) {
  const className = getTankClass(classId)?.name ?? classId;
  return `${name} (${className})`;
}

function span(className, text) {
  const node = document.createElement("span");
  node.className = className;
  node.textContent = text; // textContent: nama peserta tidak pernah dieksekusi sebagai HTML
  return node;
}

/** Menampilkan catatan eliminasi. Hanya tampilan: riwayat asli ada di EliminationSystem. */
export default class KillFeed {
  constructor(root) {
    this.root = root;
    this.items = []; // terbaru di indeks 0
  }

  /** @param {object} record catatan dari EliminationSystem */
  add(record) {
    const element = document.createElement("div");
    element.className = "killfeed__item";

    element.append(span("killfeed__time", formatTime(record.time)));
    if (record.killerId) {
      element.append(
        span("killfeed__killer", label(record.killerName, record.killerClass)),
        span("killfeed__verb", "eliminated"),
        span("killfeed__victim", label(record.victimName, record.victimClass)),
      );
    } else {
      element.append(
        span("killfeed__victim", label(record.victimName, record.victimClass)),
        span("killfeed__verb", "eliminated by"),
        span("killfeed__zone", "Zone"),
      );
    }

    this.root.prepend(element);
    this.items.unshift({ element, age: 0 });

    while (this.items.length > KILLFEED_CONFIG.maxVisible) {
      this.items.pop().element.remove();
    }
  }

  /** dt = waktu nyata. */
  update(dt) {
    if (this.items.length === 0) return;
    const { lifetime, fadeTime } = KILLFEED_CONFIG;
    this.items = this.items.filter((item) => {
      item.age += dt;
      if (item.age >= lifetime) {
        item.element.remove();
        return false;
      }
      if (item.age >= lifetime - fadeTime)
        item.element.classList.add("killfeed__item--fading");
      return true;
    });
  }

  clear() {
    this.root.replaceChildren();
    this.items.length = 0;
  }
}
