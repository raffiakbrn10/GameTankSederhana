<div align="center">

# 🪖 TANK BATTLE ROYALE

**Simulasi pertempuran tank otomatis 2D top-down. Kamu yang mengatur peserta, AI yang bertarung sampai tinggal satu tank.**

![Vanilla JS](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
![Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?logo=html5&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Build_Tool-646CFF?logo=vite&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

[▶ **Mainkan Sekarang**](https://game-tank-sederhana.vercel.app/) · [Fitur](#-fitur-utama) · [Kelas Tank](#-lima-kelas-tank) · [Cara Menjalankan](#-cara-menjalankan) · [Konfigurasi](#-konfigurasi)

<!-- Tambahkan screenshot atau GIF gameplay di sini:
![Gameplay](docs/gameplay.gif)
-->

</div>

---

## 🎮 Tentang Game

Tank Battle Royale adalah **auto-battler** berbasis browser. Kamu berperan sebagai *pengatur pertandingan*: masukkan nama peserta (2 sampai 10), pilih kelas tank masing-masing, lalu saksikan mereka bertarung sendiri. Setiap tank dikendalikan AI yang mencari target, membidik, menembak, menghindari peluru, mengambil power-up, dan bertahan dari zona maut.

Pemenangnya adalah **tank terakhir yang masih hidup**.

Tanpa framework, tanpa library AI, tanpa instalasi bagi pemain. Cukup buka di browser desktop atau HP.

---

## ✨ Fitur Utama

| | Fitur | Keterangan |
|---|---|---|
| 🧑‍🤝‍🧑 | **Lobby peserta** | 2 sampai 10 peserta, isi nama lalu pilih kelas, bisa ubah dan hapus, validasi nama duplikat |
| 🚜 | **5 kelas tank** | Masing-masing punya ukuran, kecepatan, HP, damage, dan gaya tembak berbeda |
| 🧠 | **AI otomatis** | Memilih target, membidik 360°, menghindari peluru, rintangan, dan tank lain |
| 🎭 | **AI Personality acak** | Aggressive, Defensive, atau Sniper Camper, diacak sistem tiap pertandingan |
| 💥 | **Ricochet** | Peluru Sniper memantul hingga 2 kali, Striker 1 kali |
| 🛡️ | **Power-Up** | Shield, Repair, dan Rapid Fire muncul di arena |
| 🗺️ | **Arena acak** | Preset Open, Balanced, Dense dengan seed, selalu valid dan terhubung |
| ☠️ | **Sudden Death** | Zona aman menyusut dan memaksa pertandingan selesai |
| 📊 | **HUD real-time** | Timer, jumlah tank hidup, eliminasi, status zona, power-up |
| 📰 | **Kill Feed** | Catatan eliminasi langsung di layar |
| ⏩ | **Kecepatan simulasi** | 1x, 2x, dan 4x |
| 🏆 | **Result Screen** | Podium, peringkat, durasi, kill, dan personality, plus tombol Rematch |
| 🎆 | **Efek visual** | Ledakan partikel, screen shake, countdown 3-2-1-FIGHT! |

---

## 🚜 Lima Kelas Tank

| Kelas | Ciri khas |
|---|---|
| **Scout** | Paling cepat, ukuran kecil, HP rendah, cooldown tembakan 0,8 detik |
| **Heavy** | Paling besar dan lambat, HP sangat tinggi, damage besar |
| **Sniper** | Peluru sangat cepat, ricochet maksimal 2 kali, cooldown 1,5 detik, suka menjaga jarak |
| **Shotgunner** | Menembakkan 3 peluru menyebar, mematikan di jarak dekat |
| **Striker** | Statistik seimbang, ricochet 1 kali |

> Seluruh statistik dikelola di `js/config.js` dan dapat disesuaikan tanpa menyentuh logika permainan.

---

## 🎭 AI Personality

Pemain hanya memilih **Tank Class**. **Personality ditentukan sistem secara acak** untuk tiap tank saat pertandingan dimulai (dan diacak ulang saat Rematch). Semua kombinasi kelas dan personality diperbolehkan. Personality hanya memengaruhi perilaku, bukan statistik tank.

| Personality | Gaya bermain |
|---|---|
| 🟠 **AGGRESSIVE** | Mengejar lawan dari dekat, memburu target yang lemah, jarang mundur, berani mengambil item berisiko |
| 🔵 **DEFENSIVE** | Menjaga jarak aman, mundur saat HP rendah, sering menghindar, memprioritaskan Repair dan Shield |
| 🟣 **SNIPER CAMPER** | Mencari posisi strategis, bertahan, menembak dari jauh, pindah hanya jika terancam |

Label personality tampil di bawah nama pemain pada setiap tank dan di daftar peringkat Result Screen.

---

## 🛡️ Power-Up

| Item | Efek (nilai awal) |
|---|---|
| 🔵 **Shield** | Damage yang masuk berkurang 70% selama 6 detik (damage zona tidak dikurangi) |
| 🟢 **Repair** | Memulihkan 30% HP maksimum, tidak muncul saat Sudden Death |
| 🟠 **Rapid Fire** | Cooldown tembakan 2x lebih cepat selama 6 detik |

Item muncul di posisi acak yang valid, punya batas jumlah dan masa hidup, dan dikejar AI hanya bila aman dan berguna.

---

## 🗺️ Arena Acak

Setiap pertandingan baru mendapat susunan blok yang berbeda. Susunan selalu **simetris** dan **divalidasi**: seluruh area yang bisa dilalui tank terbesar harus terhubung, area spawn untuk 10 tank harus bebas, dan jalur sempit ditolak.

| Preset | Karakter |
|---|---|
| **Open Arena** | Sedikit blok, ruang terbuka luas, cocok untuk tembak jarak jauh |
| **Balanced Arena** | Blok sedang, campuran jarak dekat dan jauh |
| **Dense Arena** | Banyak blok kecil, banyak tempat berlindung |

**Seed dan preset lewat URL** (berguna untuk mengulang peta tertentu):

```text
http://localhost:5173/?map=dense&seed=12345
```

Nilai `map`: `random`, `open`, `balanced`, `dense`, `classic`. Seed tiap peta tampil di bar info atas arena.

---

## ☠️ Sudden Death

Jika pertandingan berlangsung lama, zona aman mulai menyusut ke posisi akhir yang diacak. Tank di luar zona menerima damage berkala sampai tinggal satu pemenang. Waktu mulai, durasi penyusutan, ukuran akhir, dan damage dapat diatur di `SUDDEN_DEATH_CONFIG`.

---

## 🔄 Alur Pertandingan

```mermaid
stateDiagram-v2
    [*] --> LOBBY
    LOBBY --> GAME_READY: Mulai Pertandingan
    GAME_READY --> COUNTDOWN
    COUNTDOWN --> PLAYING: FIGHT!
    PLAYING --> SUDDEN_DEATH: waktu habis
    PLAYING --> FINISHED: tinggal 1 tank
    SUDDEN_DEATH --> FINISHED
    FINISHED --> GAME_READY: Rematch
    FINISHED --> LOBBY: Kembali ke Lobby
```

---

## 🚀 Cara Menjalankan

Prasyarat: **Node.js 18 atau lebih baru**.

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev
# buka http://localhost:5173

# 3. Build untuk produksi
npm run build

# 4. Pratinjau hasil build
npm run preview
```

### Kontrol

Game ini auto-battler, jadi tidak ada kontrol tank.

| Aksi | Cara |
|---|---|
| Kecepatan simulasi | Tombol **1x / 2x / 4x** di HUD |
| Mode debug (garis target, arah, status) | Tekan **D** |
| Mulai ulang dengan peserta sama | **Rematch** di Result Screen |

---

## ⚙️ Konfigurasi

Semua parameter terpusat di **`js/config.js`**, jadi kamu bisa menyetel game tanpa mengubah logika.

| Konfigurasi | Mengatur |
|---|---|
| `TANK_CLASSES`, `COMBAT_CONFIG` | Statistik kelas: HP, damage, kecepatan peluru, cooldown, ricochet |
| `MOVEMENT_CONFIG`, `AI_CONFIG` | Kecepatan gerak dan jarak ideal AI |
| `AI_PERSONALITY_CONFIG` | Bobot dan parameter tiap personality |
| `POWERUP_CONFIG` | Durasi, efek, interval, dan jumlah power-up |
| `ARENA_CONFIG`, `MAP_CONFIG` | Ukuran arena, preset peta, seed, posisi zona akhir |
| `SUDDEN_DEATH_CONFIG` | Waktu mulai, penyusutan, ukuran akhir, damage zona |
| `SIM_CONFIG`, `COUNTDOWN_CONFIG` | Kecepatan simulasi dan hitung mundur |

---

## 🏗️ Arsitektur

Vanilla JavaScript dengan **ES Modules**. Tiap file punya satu tanggung jawab, dan `GameManager` menjadi pusat koordinasi.

```text
tank-battle-royale/
├── index.html
├── css/style.css
├── js/
│   ├── main.js                 # entry point
│   ├── config.js               # seluruh konfigurasi terpusat
│   ├── GameManager.js          # state aplikasi, game loop, siklus hidup match
│   ├── entities/               # Tank, Bullet, Obstacle, PowerUp
│   ├── systems/
│   │   ├── MatchSimulation.js  # inti logika satu pertandingan (tanpa DOM/Canvas)
│   │   ├── AIController.js     # keputusan AI (target, gerak, tembak, evasion)
│   │   ├── AIPersonality.js    # pengacakan dan profil personality
│   │   ├── MovementSystem.js   # eksekusi pergerakan
│   │   ├── CombatSystem.js     # bidikan, cooldown, damage
│   │   ├── ProjectileSystem.js # peluru aktif (object pool)
│   │   ├── CollisionSystem.js  # tabrakan dan ricochet
│   │   ├── ArenaManager.js     # arena, dinding, spawn
│   │   ├── MapGenerator.js     # peta acak, preset, validasi, zona akhir
│   │   ├── PowerUpSystem.js    # kemunculan dan pengambilan item
│   │   ├── SuddenDeathSystem.js
│   │   ├── EliminationSystem.js
│   │   ├── WinnerSystem.js
│   │   ├── EffectsManager.js   # partikel dan screen shake
│   │   └── ObjectPool.js
│   ├── ui/                     # Lobby, HUD, KillFeed, ResultScreen, Countdown
│   └── utils/                  # MathUtils, CollisionUtils
└── tools/                      # alat pengembangan (Node), tidak ikut build
```

**Prinsip desain:**
- **Update dan render terpisah.** Logika simulasi tidak menyentuh Canvas.
- **Satu game loop** (`requestAnimationFrame`) dengan delta time dan substep, sehingga peluru cepat tidak menembus dinding.
- **Satu sumber logika.** `MatchSimulation` dipakai oleh game di browser dan oleh simulasi tanpa tampilan di `tools/`.
- **Object pooling** untuk peluru, partikel, dan power-up.

---

## 🧰 Alat Pengembangan (opsional)

Folder `tools/` berisi skrip Node untuk pengembang. Skrip ini tidak ikut build.

```bash
npm run simulate -- --matches 600 --seed 7   # jalankan banyak pertandingan tanpa tampilan
npm run tune -- --matches 600 --bysize 1     # bandingkan keseimbangan kelas
npm test                                     # suite uji logika game
```

---

## ☁️ Deploy ke Vercel

1. Unggah project ke GitHub.
2. Di [vercel.com](https://vercel.com), **Add New → Project** lalu import repository.
3. Preset **Vite** terdeteksi otomatis (`npm run build`, output `dist`).
4. Klik **Deploy**.

> Vercel berjalan di Linux yang membedakan huruf besar-kecil pada nama file. Pastikan setiap `import` memakai nama file dan folder yang sama persis.

---

## 🗺️ Status Pengembangan

- [x] Project setup, Lobby, Arena, dan Entity
- [x] Pergerakan, AI, Combat, Projectile, dan Ricochet
- [x] Collision dan AI Evasion
- [x] Health, Eliminasi, dan Sudden Death
- [x] HUD, Countdown, Kill Feed, Result Screen, dan Podium
- [x] Testing, balancing, dan optimasi
- [x] Deployment
- [x] **12.1** Power-Up System
- [x] **12.2** Random Arena dan Map Variation
- [x] **12.4** Random AI Personalities
- [ ] **12.3** Audio dan efek visual lanjutan
- [ ] **12.5** Obstacle yang bisa dihancurkan
- [ ] **12.6** Mode prediksi
- [ ] **12.7** Spectator dan Replay
- [ ] **12.8** Fitur tambahan

---

## 🤝 Kontribusi

Ide dan perbaikan sangat diterima. Silakan buka *issue* atau kirim *pull request*.

## 📄 Lisensi

Belum ditentukan. Tambahkan file `LICENSE` sesuai kebutuhan (misalnya MIT).

---

<div align="center">

Dibuat oleh **[Nama Kamu]** · Dibangun dengan HTML5 Canvas, JavaScript, dan Vite

</div>
