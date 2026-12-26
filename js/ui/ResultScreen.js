import { AI_PERSONALITY_CONFIG, getTankClass } from "../config.js";
import { formatTime } from "../utils/MathUtils.js";

const className = (id) => getTankClass(id)?.name ?? id;

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Label personality berwarna; tersembunyi jika data tidak ada (fitur personality dimatikan). */
function personalityTag(id) {
  const info = id ? AI_PERSONALITY_CONFIG.types[id] : null;
  const node = el("span", "personality", info ? info.label : "");
  if (info) node.style.color = info.color;
  else node.hidden = true;
  return node;
}

/**
 * Layar hasil (overlay DOM). Kerangka dibuat sekali di constructor sehingga
 * listener tombol tidak bertambah setiap rematch; show() hanya mengisi data.
 */
export default class ResultScreen {
  constructor(root, { onRematch, onLobby } = {}) {
    this.root = root;
    this.onRematch = onRematch;
    this.onLobby = onLobby;
    this.build();
  }

  build() {
    this.root.hidden = true;
    this.root.replaceChildren();

    const card = el("div", "result__card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "result-title");

    this.titleEl = el("h2", "result__title");
    this.titleEl.id = "result-title";
    this.subtitleEl = el("p", "result__subtitle");
    this.podiumEl = el("div", "podium");
    this.summaryEl = el("div", "result__summary");
    this.listEl = el("ol", "result__list");

    const actions = el("div", "result__actions");
    this.rematchBtn = el("button", "btn btn--primary", "Rematch");
    this.rematchBtn.type = "button";
    this.lobbyBtn = el("button", "btn btn--ghost", "Kembali ke Lobby");
    this.lobbyBtn.type = "button";
    actions.append(this.rematchBtn, this.lobbyBtn);

    this.rematchBtn.addEventListener("click", () => this.onRematch?.());
    this.lobbyBtn.addEventListener("click", () => this.onLobby?.());

    card.append(
      this.titleEl,
      this.subtitleEl,
      this.podiumEl,
      this.summaryEl,
      this.listEl,
      actions,
    );
    this.root.append(card);
  }

  show(result) {
    const isWin = result.outcome === "win";

    this.titleEl.textContent = isWin ? "MATCH FINISHED" : "MATCH DRAW";
    this.titleEl.classList.toggle("result__title--draw", !isWin);
    this.subtitleEl.textContent = isWin
      ? `${result.winner.name} (${className(result.winner.tankClass)}) memenangkan pertandingan`
      : "Tidak ada pemenang: semua tank tereliminasi bersamaan.";

    this.renderPodium(result.standings);
    this.renderSummary(result);
    this.renderList(result.standings);

    this.root.hidden = false;
    this.rematchBtn.focus();
  }

  hide() {
    this.root.hidden = true;
  }

  renderPodium(standings) {
    const columns = [2, 1, 3]
      .map((rank) => ({
        rank,
        entries: standings.filter((item) => item.rank === rank),
      }))
      .filter((column) => column.entries.length > 0);

    this.podiumEl.replaceChildren(
      ...columns.map((column) => {
        const col = el("div", `podium__col podium__col--${column.rank}`);
        const names = el("div", "podium__names");
        for (const entry of column.entries) {
          names.append(
            el("div", "podium__name", entry.name),
            el("div", "podium__class", className(entry.tankClass)),
          );
        }
        col.append(names, el("div", "podium__block", String(column.rank)));
        return col;
      }),
    );
  }

  renderSummary(result) {
    const stat = (label, value) => {
      const box = el("div", "result__stat");
      box.append(
        el("span", "result__stat-value", value),
        el("span", "result__stat-label", label),
      );
      return box;
    };
    this.summaryEl.replaceChildren(
      stat("Durasi", formatTime(result.duration)),
      stat("Total eliminasi", String(result.totalEliminations)),
      stat("Peserta", String(result.totalPlayers)),
    );
  }

  renderList(standings) {
    this.listEl.replaceChildren(
      ...standings.map((entry) => {
        const row = el("li", "result__row");
        if (entry.status === "winner") row.classList.add("result__row--winner");

        let status;
        if (entry.status === "winner") status = "Pemenang";
        else if (entry.status === "draw") status = "Seri";
        else {
          const by = entry.byZone ? "Zone" : entry.killedBy;
          status = `Gugur ${formatTime(entry.eliminatedAt ?? 0)}${by ? ` oleh ${by}` : ""}`;
        }

        const info = el("div", "result__info");
        info.append(
          el("span", "result__name", entry.name),
          el("span", "badge", className(entry.tankClass)),
          personalityTag(entry.personality),
          el("span", "result__status", status),
        );
        row.append(
          el("span", "result__rank", `#${entry.rank}`),
          info,
          el("span", "result__kills", `${entry.kills} kill`),
        );
        return row;
      }),
    );
  }
}
