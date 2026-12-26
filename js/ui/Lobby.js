import { LOBBY_CONFIG, TANK_CLASS_LIST, getTankClass } from "../config.js";

const { MIN_PLAYERS, MAX_PLAYERS, MAX_NAME_LENGTH } = LOBBY_CONFIG;

/* ---------- Validasi (juga dipakai GameManager) ---------- */

export function normalizeName(rawName) {
  return String(rawName).trim().replace(/\s+/g, " ");
}

export function validateName(rawName, players, ignoreId = null) {
  const name = normalizeName(rawName);
  if (!name) return "Nama peserta tidak boleh kosong.";
  if (name.length > MAX_NAME_LENGTH) {
    return `Nama maksimal ${MAX_NAME_LENGTH} karakter.`;
  }
  const key = name.toLowerCase();
  const isDuplicate = players.some(
    (player) => player.id !== ignoreId && player.name.toLowerCase() === key,
  );
  if (isDuplicate) return `Nama "${name}" sudah terdaftar.`;
  return null;
}

/** Mengembalikan pesan error, atau null jika seluruh daftar peserta valid. */
export function validateRoster(players) {
  if (!Array.isArray(players) || players.length < MIN_PLAYERS) {
    return `Minimal ${MIN_PLAYERS} peserta dibutuhkan untuk memulai pertandingan.`;
  }
  if (players.length > MAX_PLAYERS) {
    return `Maksimal ${MAX_PLAYERS} peserta.`;
  }
  const ids = new Set();
  for (let i = 0; i < players.length; i++) {
    const player = players[i];
    const others = players.filter((_, index) => index !== i);
    const nameError = validateName(player.name, others, player.id);
    if (nameError) return `Peserta #${i + 1}: ${nameError}`;
    if (!getTankClass(player.tankClass)) {
      return `Peserta #${i + 1}: kelas tank tidak valid.`;
    }
    if (!player.id || ids.has(player.id)) {
      return `Peserta #${i + 1}: ID tidak valid.`;
    }
    ids.add(player.id);
  }
  return null;
}

/* ---------- Data peserta (terpisah dari tampilan) ---------- */

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class PlayerRegistry {
  constructor() {
    this.players = [];
  }

  get count() {
    return this.players.length;
  }

  list() {
    return this.players.map((player) => ({ ...player }));
  }

  get(id) {
    const player = this.players.find((item) => item.id === id);
    return player ? { ...player } : null;
  }

  add({ name, tankClass }) {
    const player = { id: createId(), name, tankClass };
    this.players.push(player);
    return { ...player };
  }

  update(id, { name, tankClass }) {
    const player = this.players.find((item) => item.id === id);
    if (!player) return false;
    player.name = name;
    player.tankClass = tankClass;
    return true;
  }

  remove(id) {
    const before = this.players.length;
    this.players = this.players.filter((player) => player.id !== id);
    return this.players.length < before;
  }
}

/* ---------- Tampilan Lobby ---------- */

export default class Lobby {
  /**
   * @param {HTMLElement} root
   * @param {{ onStart?: (players: object[]) => void, onChange?: (players: object[]) => void }} handlers
   */
  constructor(root, { onStart, onChange } = {}) {
    if (!(root instanceof HTMLElement)) {
      throw new Error("Lobby: elemen root tidak valid.");
    }
    this.root = root;
    this.onStart = onStart;
    this.onChange = onChange;
    this.registry = new PlayerRegistry();
    this.selectedClassId = null;
    this.editingId = null;
    this.els = {};
    this.abortController = new AbortController();
  }

  init() {
    this.root.innerHTML = this.buildMarkup();
    this.cacheElements();
    this.bindEvents();
    this.refresh();
  }

  destroy() {
    this.abortController.abort();
    this.root.replaceChildren();
  }

  getPlayers() {
    return this.registry.list();
  }

  showNotice(message, type = "success") {
    this.els.notice.textContent = message;
    this.els.notice.className = `notice notice--${type}`;
    this.els.notice.hidden = false;
  }

  clearNotice() {
    this.els.notice.hidden = true;
    this.els.notice.textContent = "";
  }

  /* --- Markup (hanya data dari config yang dipercaya; nama peserta lewat textContent) --- */

  buildMarkup() {
    const classCards = TANK_CLASS_LIST.map(
      (tankClass) => `
        <label class="class-card">
          <input class="class-card__input" type="radio" name="tankClass" value="${tankClass.id}" />
          <span class="class-card__body">
            <strong class="class-card__name">${tankClass.name}</strong>
            <span class="class-card__desc">${tankClass.description}</span>
            <dl class="class-card__stats">
              ${tankClass.stats
                .map(
                  ([label, value]) =>
                    `<div><dt>${label}</dt><dd>${value}</dd></div>`,
                )
                .join("")}
            </dl>
          </span>
        </label>`,
    ).join("");

    return `
      <form class="panel" data-role="form" novalidate>
        <h2 class="panel__title" data-role="form-title">1. Tambah Peserta</h2>

        <label class="field-label" for="player-name">Nama peserta</label>
        <input class="field-input" id="player-name" name="playerName" type="text"
               maxlength="${MAX_NAME_LENGTH * 2}" autocomplete="off" placeholder="Contoh: Raffi" />
        <p class="field-error" data-role="name-error" role="alert"></p>

        <h3 class="form__subtitle" id="class-title">Pilih kelas tank</h3>
        <div class="class-grid" data-role="class-grid" role="radiogroup" aria-labelledby="class-title">
          ${classCards}
        </div>
        <p class="field-error" data-role="class-error" role="alert"></p>
        <p class="field-error" data-role="form-error" role="alert"></p>

        <div class="form__actions">
          <button class="btn btn--primary" type="submit" data-role="submit">Tambahkan Peserta</button>
          <button class="btn btn--ghost" type="button" data-role="cancel" hidden>Batal</button>
        </div>
      </form>

      <section class="panel" aria-labelledby="roster-title">
        <div class="panel__header">
          <h2 class="panel__title" id="roster-title">2. Daftar Peserta</h2>
          <span class="counter" data-role="count"></span>
        </div>
        <p class="empty" data-role="empty">Belum ada peserta yang terdaftar.</p>
        <ol class="roster" data-role="list"></ol>
      </section>

      <section class="panel start-panel">
        <button class="btn btn--primary btn--large" type="button" data-role="start" aria-describedby="start-hint">
          Mulai Pertandingan
        </button>
        <p class="start-hint" id="start-hint" data-role="start-hint"></p>
        <p class="notice" data-role="notice" role="status" hidden></p>
      </section>`;
  }

  cacheElements() {
    const find = (role) => this.root.querySelector(`[data-role="${role}"]`);
    this.els = {
      classGrid: find("class-grid"),
      classError: find("class-error"),
      form: find("form"),
      formTitle: find("form-title"),
      nameInput: this.root.querySelector("#player-name"),
      nameError: find("name-error"),
      formError: find("form-error"),
      submit: find("submit"),
      cancel: find("cancel"),
      count: find("count"),
      empty: find("empty"),
      list: find("list"),
      start: find("start"),
      startHint: find("start-hint"),
      notice: find("notice"),
      classInputs: [...this.root.querySelectorAll(".class-card__input")],
    };
  }

  bindEvents() {
    const { signal } = this.abortController;
    const { form, nameInput, classGrid, list, cancel, start } = this.els;

    form.addEventListener(
      "submit",
      (event) => {
        event.preventDefault();
        this.handleSubmit();
      },
      { signal },
    );

    nameInput.addEventListener(
      "input",
      () => {
        this.els.nameError.textContent = "";
        this.els.formError.textContent = "";
      },
      { signal },
    );

    classGrid.addEventListener(
      "change",
      (event) => {
        if (event.target.matches(".class-card__input")) {
          this.selectedClassId = event.target.value;
          this.els.classError.textContent = "";
        }
      },
      { signal },
    );

    list.addEventListener(
      "click",
      (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const { action, id } = button.dataset;
        if (action === "edit") this.enterEditMode(id);
        if (action === "delete") this.handleDelete(id);
      },
      { signal },
    );

    cancel.addEventListener("click", () => this.resetForm(), { signal });
    start.addEventListener("click", () => this.handleStart(), { signal });
  }

  /* --- Aksi --- */

  handleSubmit() {
    const players = this.registry.list();
    const isEditing = this.editingId !== null;

    const nameError = validateName(
      this.els.nameInput.value,
      players,
      this.editingId,
    );
    const classError =
      this.selectedClassId && getTankClass(this.selectedClassId)
        ? ""
        : "Pilih satu kelas tank terlebih dahulu.";
    const formError =
      !isEditing && players.length >= MAX_PLAYERS
        ? `Jumlah peserta sudah mencapai ${MAX_PLAYERS} orang.`
        : "";

    this.els.nameError.textContent = nameError ?? "";
    this.els.classError.textContent = classError;
    this.els.formError.textContent = formError;

    if (nameError || classError || formError) {
      if (nameError) this.els.nameInput.focus();
      return;
    }

    const data = {
      name: normalizeName(this.els.nameInput.value),
      tankClass: this.selectedClassId,
    };

    if (isEditing) this.registry.update(this.editingId, data);
    else this.registry.add(data);

    this.resetForm();
    this.commitChange();
  }

  handleDelete(id) {
    this.registry.remove(id);
    if (this.editingId === id) this.resetForm();
    this.commitChange();
  }

  handleStart() {
    const players = this.registry.list();
    const error = validateRoster(players);
    if (error) {
      this.showNotice(error, "error");
      return;
    }
    this.onStart?.(players);
  }

  enterEditMode(id) {
    const player = this.registry.get(id);
    if (!player) return;
    this.editingId = id;
    this.selectedClassId = player.tankClass;
    this.els.nameInput.value = player.name;
    this.els.classInputs.forEach((input) => {
      input.checked = input.value === player.tankClass;
    });
    this.clearErrors();
    this.refresh();
    this.els.nameInput.focus();
  }

  resetForm() {
    this.els.form.reset();
    this.selectedClassId = null;
    this.editingId = null;
    this.clearErrors();
    this.refresh();
  }

  clearErrors() {
    this.els.nameError.textContent = "";
    this.els.classError.textContent = "";
    this.els.formError.textContent = "";
  }

  commitChange() {
    this.clearNotice();
    this.refresh();
    this.onChange?.(this.registry.list());
  }

  /* --- Render --- */

  refresh() {
    this.renderRoster();
    this.renderFormMode();
    this.renderStartState();
  }

  renderRoster() {
    const players = this.registry.list();
    this.els.count.textContent = `Peserta: ${players.length}/${MAX_PLAYERS}`;
    this.els.empty.hidden = players.length > 0;
    this.els.list.replaceChildren(
      ...players.map((player, index) => this.createRosterItem(player, index)),
    );
  }

  createRosterItem(player, index) {
    const item = document.createElement("li");
    item.className = "roster__item";
    if (player.id === this.editingId)
      item.classList.add("roster__item--editing");

    const number = document.createElement("span");
    number.className = "roster__number";
    number.textContent = String(index + 1);

    const info = document.createElement("div");
    info.className = "roster__info";

    const name = document.createElement("span");
    name.className = "roster__name";
    name.textContent = player.name;

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent =
      getTankClass(player.tankClass)?.name ?? player.tankClass;

    info.append(name, badge);

    const actions = document.createElement("div");
    actions.className = "roster__actions";
    actions.append(
      this.createActionButton(
        "edit",
        player,
        "Ubah",
        `Ubah peserta ${player.name}`,
      ),
      this.createActionButton(
        "delete",
        player,
        "Hapus",
        `Hapus peserta ${player.name}`,
        true,
      ),
    );

    item.append(number, info, actions);
    return item;
  }

  createActionButton(action, player, label, ariaLabel, danger = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = danger
      ? "btn btn--small btn--danger"
      : "btn btn--small btn--ghost";
    button.dataset.action = action;
    button.dataset.id = player.id;
    button.textContent = label;
    button.setAttribute("aria-label", ariaLabel);
    return button;
  }

  renderFormMode() {
    const editing = this.editingId !== null;
    const isFull = this.registry.count >= MAX_PLAYERS;
    this.els.formTitle.textContent = editing
      ? "1. Ubah Peserta"
      : "1. Tambah Peserta";
    this.els.submit.textContent = editing
      ? "Simpan Perubahan"
      : "Tambahkan Peserta";
    this.els.submit.disabled = !editing && isFull;
    this.els.cancel.hidden = !editing;
    if (!editing && isFull) {
      this.els.formError.textContent = `Jumlah peserta sudah mencapai ${MAX_PLAYERS} orang.`;
    } else if (
      !editing &&
      this.els.formError.textContent.includes("mencapai")
    ) {
      this.els.formError.textContent = "";
    }
  }

  renderStartState() {
    const count = this.registry.count;
    const error = validateRoster(this.registry.list());
    this.els.start.disabled = error !== null;
    this.els.startHint.textContent =
      count < MIN_PLAYERS
        ? `Minimal ${MIN_PLAYERS} peserta dibutuhkan untuk memulai (kurang ${MIN_PLAYERS - count}).`
        : `${count} peserta siap bertanding.`;
  }
}
