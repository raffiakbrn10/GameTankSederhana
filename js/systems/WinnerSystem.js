/**
 * Menentukan hasil pertandingan dari tank yang BENAR-BENAR hidup, dan menyusun
 * data hasil (pemenang/seri, peringkat, statistik) dari catatan eliminasi.
 * Tidak menyimpan referensi Tank, jadi hasil tetap valid setelah tank dihapus.
 */
export default class WinnerSystem {
  /** @returns {"continue" | "win" | "draw"} */
  evaluate(aliveTanks) {
    if (aliveTanks.length > 1) return "continue";
    return aliveTanks.length === 1 ? "win" : "draw";
  }

  /**
   * @param {{ players: object[], alive: object[], records: object[], duration: number }} input
   */
  buildResult({ players, alive, records, duration }) {
    const outcome = alive.length === 1 ? "win" : "draw";
    const aliveIds = new Set(alive.map((tank) => tank.id));

    const kills = new Map();
    for (const record of records) {
      if (record.killerId)
        kills.set(record.killerId, (kills.get(record.killerId) ?? 0) + 1);
    }

    // Peringkat dari eliminasi terakhir ke pertama. Waktu sama = seri (berbagi peringkat).
    const ordered = [...records].sort((a, b) => a.time - b.time);
    const ranks = new Map();
    let ahead = alive.length;
    let i = ordered.length - 1;
    while (i >= 0) {
      const time = ordered[i].time;
      let j = i;
      while (j >= 0 && ordered[j].time === time) {
        ranks.set(ordered[j].victimId, ahead + 1);
        j--;
      }
      ahead += i - j;
      i = j;
    }

    const standings = players
      .map((player) => {
        const isAlive = aliveIds.has(player.id);
        const record =
          records.find((item) => item.victimId === player.id) ?? null;
        const rank = isAlive ? 1 : (ranks.get(player.id) ?? players.length);
        return {
          id: player.id,
          name: player.name,
          tankClass: player.tankClass,
          personality: player.personality ?? null,
          rank,
          kills: kills.get(player.id) ?? 0,
          status: isAlive
            ? "winner"
            : outcome === "draw" && rank === 1
              ? "draw"
              : "eliminated",
          eliminatedAt: record ? record.time : null,
          killedBy: record?.killerName ?? null,
          byZone: record ? record.killerId === null : false,
        };
      })
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));

    const winnerStanding =
      outcome === "win"
        ? standings.find((item) => item.status === "winner")
        : null;

    return {
      outcome,
      winner: winnerStanding
        ? {
            id: winnerStanding.id,
            name: winnerStanding.name,
            tankClass: winnerStanding.tankClass,
          }
        : null,
      duration,
      totalEliminations: records.length,
      totalPlayers: players.length,
      standings,
      podium: standings.filter((item) => item.rank <= 3),
    };
  }
}
