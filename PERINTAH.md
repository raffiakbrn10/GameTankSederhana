# PERINTAH PENGEMBANGAN
# TANK BATTLE ROYALE

## 1. IDENTITAS PROYEK

Nama Proyek: Tank Battle Royale

Genre: 2D Top-Down Tank Auto-Battler / Last Man Standing

Platform: Web Browser

Teknologi:
- HTML5
- CSS3
- Vanilla JavaScript
- HTML Canvas
- ES Modules
- Vite sebagai development server

## 2. DESKRIPSI PROYEK

Buat sebuah game simulasi pertandingan tank otomatis berbasis 2D dengan perspektif Top-Down.

Pemain berperan sebagai pengatur pertandingan yang bertugas memasukkan nama peserta dan menentukan kelas tank masing-masing peserta.

Setiap tank dikendalikan oleh AI secara otomatis. Tank dapat bergerak, mencari target, membidik, menembak, menghindari peluru, dan bertahan hidup selama pertandingan.

Pertandingan berlangsung sampai hanya tersisa satu tank yang masih hidup. Peserta yang memiliki tank terakhir akan dinyatakan sebagai pemenang.

Game harus memiliki tampilan modern, responsif, interaktif, serta dapat dijalankan melalui browser desktop maupun perangkat mobile.

## 3. SPESIFIKASI UTAMA

### 3.1 Lobby Pertandingan

Buat halaman lobby dengan ketentuan:

- Maksimal 10 peserta.
- Minimal 2 peserta untuk memulai pertandingan.
- Setiap peserta wajib memasukkan nama.
- Setiap peserta wajib memilih satu kelas tank.
- Satu peserta hanya boleh menggunakan satu tank.
- Tampilkan kartu pilihan kelas tank.
- Tampilkan informasi statistik setiap kelas.
- Sediakan fitur menghapus dan mengubah data peserta.
- Validasi nama kosong dan jumlah peserta.
- Tombol mulai pertandingan hanya aktif jika persyaratan terpenuhi.

### 3.2 Kelas Tank

Sediakan lima kelas tank:

1. Scout
   - Kecepatan paling tinggi.
   - Ukuran relatif kecil.
   - HP rendah.
   - Cooldown tembakan 0.8 detik.

2. Heavy
   - Ukuran paling besar.
   - Kecepatan rendah.
   - HP sangat tinggi.
   - Damage tinggi.

3. Sniper
   - Kecepatan peluru tinggi.
   - Mampu memantulkan peluru maksimal 2 kali.
   - Cooldown tembakan 1.5 detik.

4. Shotgunner
   - Menembakkan 3 peluru sekaligus.
   - Memiliki pola tembakan menyebar.
   - Efektif dalam jarak dekat.

5. Striker
   - Memiliki statistik seimbang.
   - Kecepatan, HP, dan damage menengah.
   - Memiliki kemampuan pantulan peluru 1 kali.

Seluruh statistik harus dikelola melalui config.js agar mudah disesuaikan tanpa mengubah logika utama permainan.

### 3.3 Arena Pertandingan

- Gunakan HTML Canvas sebagai media rendering.
- Arena menggunakan sistem grid.
- Sediakan dinding pembatas di seluruh sisi arena.
- Tambahkan blok rintangan dengan susunan yang bervariasi.
- Tank tidak boleh menembus dinding atau rintangan.
- Peluru dapat memantul pada permukaan yang ditentukan.
- Pastikan arena tidak terlalu padat sehingga tank tetap memiliki ruang bergerak.

### 3.4 Sistem Pertempuran

Setiap tank harus memiliki kemampuan:

- Bergerak secara otomatis.
- Mendeteksi tank lawan.
- Memilih target berdasarkan jarak dan kondisi.
- Memutar laras hingga 360 derajat.
- Menembakkan peluru sesuai kelasnya.
- Menghindari peluru yang mendekat.
- Menghindari tabrakan dengan rintangan.
- Menerima damage dan kehilangan HP.
- Tereliminasi ketika HP mencapai nol.

### 3.5 Sistem Visual

Tampilkan elemen berikut:

- Floating Nametag di atas tank.
- Health Bar.
- Animasi pergerakan tank.
- Efek proyektil.
- Efek ledakan partikel.
- Kill Feed secara real-time.
- Timer pertandingan.
- Indikator jumlah tank yang masih bertahan.
- Layar hasil pertandingan.
- Podium pemenang.

### 3.6 Sudden Death

Jika pertandingan berlangsung terlalu lama, aktifkan mekanisme Sudden Death.

- Gunakan batas waktu awal sekitar 60 detik.
- Arena mulai menyusut atau zona pinggir berubah menjadi zona bahaya.
- Tank yang berada di zona berbahaya menerima damage secara berkala.
- Area aman semakin kecil sampai pertandingan selesai.

Durasi dan damage Sudden Death harus dapat dikonfigurasi.

## 4. TEKNOLOGI DAN IMPLEMENTASI

Gunakan Vanilla JavaScript dengan sistem ES Modules.

Ketentuan implementasi:

- Gunakan requestAnimationFrame untuk game loop.
- Gunakan delta time agar pergerakan konsisten.
- Pisahkan game logic dan rendering.
- Gunakan sistem modular berdasarkan tanggung jawab masing-masing file.
- Hindari penggunaan framework frontend.
- Hindari duplikasi fungsi dan kode yang tidak diperlukan.
- Gunakan event listener secara terorganisasi.
- Pastikan tidak terjadi memory leak dari objek peluru dan partikel yang sudah tidak digunakan.
- Optimalkan rendering untuk mempertahankan performa.

## 5. STRUKTUR FILE PROYEK

Buat struktur direktori berikut:

tank-battle-royale/
│
├── index.html
├── package.json
├── vite.config.js
│
├── css/
│   └── style.css
│
├── js/
│   ├── main.js
│   ├── config.js
│   ├── GameManager.js
│   │
│   ├── entities/
│   │   ├── Tank.js
│   │   ├── Bullet.js
│   │   └── Obstacle.js
│   │
│   ├── systems/
│   │   ├── AIController.js
│   │   ├── MovementSystem.js
│   │   ├── CombatSystem.js
│   │   ├── CollisionSystem.js
│   │   ├── ProjectileSystem.js
│   │   ├── ArenaManager.js
│   │   ├── SuddenDeathSystem.js
│   │   └── EffectsManager.js
│   │
│   ├── ui/
│   │   ├── Lobby.js
│   │   ├── HUD.js
│   │   ├── KillFeed.js
│   │   └── ResultScreen.js
│   │
│   └── utils/
│       ├── Vector2.js
│       ├── MathUtils.js
│       └── CollisionUtils.js
│
├── assets/
│   ├── images/
│   ├── sounds/
│   └── fonts/
│
├── README.md
├── PERINTAH.md
├── ROADMAP.md
└── LOGIKA.md

Jangan menggabungkan seluruh kode ke dalam satu file JavaScript.

Setiap file wajib memiliki tanggung jawab yang jelas dan hanya menangani bagian sistem yang sesuai dengan fungsinya.

## 6. STANDAR UI/UX

Gunakan pendekatan desain:

- Modern dan minimalis.
- Dark mode sebagai tema utama.
- Kontras warna yang jelas.
- Layout rapi dan mudah dipahami.
- Kartu pemilihan tank yang interaktif.
- Animasi transisi yang halus.
- HUD tidak mengganggu area permainan.
- Responsif untuk desktop, tablet, dan mobile.

Prioritaskan keterbacaan informasi dan kemudahan penggunaan.

## 7. STANDAR PENGERJAAN

Ikuti ketentuan berikut:

1. Pelajari seluruh isi PERINTAH.md, ROADMAP.md, dan LOGIKA.md sebelum memulai implementasi.
2. Bangun proyek secara bertahap berdasarkan ROADMAP.md.
3. Pahami hubungan antarmodul sebelum membuat implementasi.
4. Jangan membuat seluruh fitur sekaligus tanpa pengujian.
5. Pastikan setiap modul dapat bekerja dengan modul lainnya.
6. Jangan membuat fitur yang bertentangan dengan spesifikasi.
7. Jika terdapat kebutuhan teknis yang belum ditentukan, gunakan keputusan yang konsisten dan dokumentasikan.
8. Setelah menyelesaikan setiap tahap, lakukan pengujian.
9. Perbaiki error sebelum melanjutkan ke tahap berikutnya.
10. Pastikan seluruh file terhubung dengan benar menggunakan ES Modules.

## 8. KRITERIA HASIL AKHIR

Proyek dianggap selesai apabila:

- Lobby dapat menerima 2–10 peserta.
- Kelima kelas tank memiliki karakteristik berbeda.
- Tank dapat bertarung secara otomatis.
- AI dapat mencari target dan menghindari serangan.
- Peluru dapat memantul sesuai kelas tank.
- Collision berjalan dengan benar.
- HP dan sistem eliminasi bekerja.
- Sudden Death berjalan sesuai konfigurasi.
- Kill Feed diperbarui secara real-time.
- Pemenang ditampilkan secara otomatis.
- Game berjalan stabil di browser desktop dan mobile.
- Tidak terdapat error JavaScript yang mengganggu permainan.

## 9. INSTRUKSI PENUTUP

Prioritaskan fungsionalitas dan kestabilan sistem sebelum menambahkan dekorasi visual.

Jangan hanya menghasilkan tampilan antarmuka yang terlihat seperti game, tetapi pastikan seluruh mekanisme permainan benar-benar dapat dijalankan.

Gunakan ROADMAP.md sebagai urutan pengerjaan dan LOGIKA.md sebagai acuan implementasi mekanisme internal game.