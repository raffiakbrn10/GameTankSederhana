import { AI_PERSONALITY_CONFIG, EVASION_CONFIG } from "../config.js";

/**
 * Acak personality satu tank. Dipanggil SEKALI per tank saat pertandingan dibuat
 * (MatchSimulation.createTanks), jadi hasilnya tetap selama pertandingan dan diacak ulang saat Rematch.
 * Tiap tank diacak independen: boleh kembar, tidak harus semua jenis muncul.
 * @returns {string|null} id personality, atau null jika fitur dimatikan
 */
export function pickPersonality(random = Math.random) {
  const cfg = AI_PERSONALITY_CONFIG;
  if (!cfg.enabled) return null;

  const ids = Object.keys(cfg.types);
  const weights = ids.map((id) => Math.max(0, cfg.weights[id] ?? 1));
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return ids[0];

  let roll = random() * total;
  for (let i = 0; i < ids.length; i++) {
    roll -= weights[i];
    if (roll < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

/**
 * Profil lengkap (base + penimpa jenis) yang dibaca AIController.
 * id null/tidak dikenal atau fitur nonaktif => profil netral = perilaku AI sebelum Phase 12.4.
 */
export function getProfile(id) {
  const { base, types, enabled } = AI_PERSONALITY_CONFIG;
  const type = enabled && id && types[id] ? types[id] : {};
  const profile = {
    ...base,
    ...type,
    powerUp: {
      ...base.powerUp,
      ...type.powerUp,
      weights: { ...base.powerUp.weights, ...type.powerUp?.weights },
    },
  };
  if (profile.reactionChance === null)
    profile.reactionChance = EVASION_CONFIG.reactionChance;
  return profile;
}

/** { label, color } untuk tampilan, atau null jika id tidak dikenal. */
export function getPersonalityInfo(id) {
  return AI_PERSONALITY_CONFIG.types[id] ?? null;
}
