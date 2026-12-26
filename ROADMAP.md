# ROADMAP PENGEMBANGAN
# TANK BATTLE ROYALE

## 1. TUJUAN ROADMAP

Dokumen ini menjadi pedoman tahapan pengembangan Tank Battle Royale dari persiapan proyek sampai tahap deployment.

Pengembangan dilakukan secara bertahap menggunakan pendekatan modular. Setiap tahap wajib diselesaikan dan diuji sebelum melanjutkan ke tahap berikutnya.

## 2. TAHAP PENGEMBANGAN

### PHASE 1 — PROJECT SETUP

Tujuan:
Mempersiapkan lingkungan pengembangan dan struktur dasar proyek.

Pekerjaan:
- Membuat folder utama proyek.
- Menginisialisasi Vite.
- Membuat package.json.
- Membuat index.html.
- Membuat style.css.
- Membuat struktur direktori JavaScript.
- Mengatur ES Modules.
- Membuat main.js sebagai entry point.

Target:
Proyek dapat dijalankan menggunakan development server Vite tanpa error.

Kriteria pengujian:
- Halaman berhasil dibuka.
- CSS berhasil dimuat.
- JavaScript berhasil dijalankan.
- Seluruh struktur file dapat diakses.

### PHASE 2 — LOBBY DAN USER INTERFACE

Tujuan:
Membangun antarmuka sebelum pertandingan dimulai.

Pekerjaan:
- Membuat halaman lobby.
- Membuat form input nama peserta.
- Membatasi jumlah peserta maksimal 10.
- Membuat validasi minimal 2 peserta.
- Membuat 5 kartu kelas tank.
- Menampilkan statistik setiap kelas.
- Membuat fitur edit dan hapus peserta.
- Membuat tombol mulai pertandingan.

Target:
Pengguna dapat mendaftarkan peserta dan menentukan kelas tank masing-masing.

Kriteria pengujian:
- Nama peserta dapat ditambahkan.
- Nama kosong ditolak.
- Jumlah peserta dibatasi.
- Setiap peserta memiliki satu kelas tank.
- Data peserta dapat diubah dan dihapus.

### PHASE 3 — ARENA DAN ENTITY SYSTEM

Tujuan:
Membuat dasar visual dan objek permainan.

Pekerjaan:
- Membuat HTML Canvas.
- Mengatur ukuran arena.
- Membuat sistem koordinat.
- Membuat sistem grid.
- Membuat dinding pembatas.
- Membuat blok rintangan.
- Membuat class Tank.
- Membuat class Bullet.
- Membuat class Obstacle.
- Membuat sistem rendering.

Target:
Arena dapat ditampilkan dan objek tank dapat dimunculkan di dalamnya.

Kriteria pengujian:
- Arena tampil dengan benar.
- Tank muncul pada posisi yang valid.
- Objek tidak muncul di luar batas arena.
- Rintangan dapat dirender.

### PHASE 4 — MOVEMENT SYSTEM

Tujuan:
Mengembangkan pergerakan tank secara otomatis.

Pekerjaan:
- Membuat AIController.
- Membuat MovementSystem.
- Mengatur kecepatan berdasarkan kelas.
- Membuat sistem rotasi tank.
- Membuat sistem pencarian target.
- Membuat sistem penghindaran rintangan.
- Membuat sistem penghindaran tabrakan antartank.

Target:
Tank dapat bergerak otomatis tanpa kontrol langsung dari pemain.

Kriteria pengujian:
- Setiap tank bergerak sesuai statistiknya.
- Tank tidak menembus dinding.
- Tank tidak terus-menerus menabrak rintangan.
- Tank mampu menentukan arah pergerakan.

### PHASE 5 — COMBAT DAN PROJECTILE SYSTEM

Tujuan:
Mengembangkan mekanisme pertempuran.

Pekerjaan:
- Membuat CombatSystem.
- Membuat ProjectileSystem.
- Mengembangkan sistem penargetan.
- Menghitung sudut bidikan 360 derajat.
- Membuat sistem cooldown.
- Membuat sistem damage.
- Membuat peluru Shotgunner dengan pola spread.
- Membuat sistem ricochet.
- Membatasi jumlah peluru aktif secara wajar.

Target:
Tank mampu mencari lawan, membidik, dan menyerang sesuai kelasnya.

Kriteria pengujian:
- Tank dapat menembak.
- Cooldown berjalan sesuai konfigurasi.
- Peluru bergerak sesuai arah bidikan.
- Peluru Sniper dapat memantul maksimal 2 kali.
- Peluru kelas lainnya mengikuti batas pantulan.
- Shotgunner menembakkan 3 proyektil menyebar.
- Damage mengurangi HP target dengan benar.

### PHASE 6 — COLLISION DAN AI EVASION

Tujuan:
Menyempurnakan interaksi fisika dan kemampuan bertahan tank.

Pekerjaan:
- Mengembangkan CollisionSystem.
- Mengembangkan CollisionUtils.
- Membuat deteksi tank terhadap rintangan.
- Membuat deteksi peluru terhadap tank.
- Membuat deteksi peluru terhadap dinding.
- Membuat deteksi peluru terhadap blok.
- Membuat AI mendeteksi peluru yang mendekat.
- Mengembangkan mekanisme menghindar.

Target:
Seluruh interaksi fisik berjalan konsisten.

Kriteria pengujian:
- Tank tidak menembus objek.
- Peluru mengenai target secara akurat.
- Peluru memantul sesuai permukaan.
- Tank dapat menghindari ancaman yang terdeteksi.

### PHASE 7 — HEALTH DAN ELIMINATION SYSTEM

Tujuan:
Mengembangkan mekanisme HP dan eliminasi peserta.

Pekerjaan:
- Membuat Health Bar.
- Mengatur HP berdasarkan kelas.
- Mengimplementasikan damage.
- Membuat status alive dan eliminated.
- Menghapus tank tereliminasi dari interaksi pertempuran.
- Membuat sistem pencatatan eliminasi.

Target:
Tank dapat menerima damage dan tereliminasi ketika HP mencapai nol.

Kriteria pengujian:
- HP berkurang ketika terkena peluru.
- Tank dengan HP nol tidak dapat menyerang.
- Tank tereliminasi tidak menjadi target.
- Jumlah tank aktif diperbarui.

### PHASE 8 — SUDDEN DEATH SYSTEM

Tujuan:
Mengatasi pertandingan yang berlangsung terlalu lama.

Pekerjaan:
- Membuat timer pertandingan.
- Mengatur batas aktivasi Sudden Death.
- Membuat zona aman.
- Membuat arena menyusut.
- Memberikan damage pada tank di zona bahaya.
- Mengatur batas akhir zona aman.

Target:
Pertandingan dipaksa menuju penyelesaian ketika berlangsung terlalu lama.

Kriteria pengujian:
- Sudden Death aktif sesuai timer.
- Zona aman mengalami penyusutan.
- Damage zona berjalan.
- Tank diarahkan menuju area aman.
- Pertandingan tetap dapat berakhir dengan satu pemenang.

### PHASE 9 — HUD DAN RESULT SYSTEM

Tujuan:
Menyelesaikan seluruh informasi pertandingan.

Pekerjaan:
- Membuat HUD.
- Menampilkan timer.
- Menampilkan jumlah tank tersisa.
- Membuat Kill Feed real-time.
- Membuat efek ledakan.
- Membuat layar kemenangan.
- Membuat podium juara.
- Menampilkan nama dan kelas tank pemenang.

Target:
Seluruh informasi pertandingan dapat dilihat dengan jelas.

Kriteria pengujian:
- HUD diperbarui secara real-time.
- Kill Feed mencatat eliminasi.
- Pemenang ditentukan secara otomatis.
- Layar podium muncul ketika pertandingan berakhir.

### PHASE 10 — TESTING DAN OPTIMIZATION

Tujuan:
Memastikan game stabil dan berjalan dengan performa baik.

Pekerjaan:
- Menguji pertandingan dengan 2 peserta.
- Menguji pertandingan dengan 10 peserta.
- Menguji kombinasi kelima kelas tank.
- Menguji berbagai kondisi collision.
- Menguji ricochet.
- Menguji Sudden Death.
- Mengoptimalkan rendering Canvas.
- Mengelola objek peluru dan partikel.
- Menguji responsivitas.
- Memperbaiki bug.

Target:
Game dapat berjalan secara stabil dalam berbagai kondisi pertandingan.

### PHASE 11 — DEPLOYMENT

Tujuan:
Mempublikasikan game agar dapat diakses secara online.

Pekerjaan:
- Melakukan build menggunakan Vite.
- Memeriksa folder hasil build.
- Menguji hasil production.
- Mengunggah proyek ke GitHub.
- Melakukan deployment ke Vercel atau GitHub Pages.
- Menguji akses melalui browser desktop dan mobile.

Target:
Game memiliki URL publik dan dapat dimainkan tanpa instalasi.

## 3. PRIORITAS PENGEMBANGAN

Urutan prioritas:

1. Struktur proyek.
2. Lobby.
3. Arena.
4. Entity.
5. Movement.
6. AI.
7. Combat.
8. Collision.
9. Health dan eliminasi.
10. Sudden Death.
11. HUD dan podium.
12. Optimasi.
13. Deployment.

## 4. ATURAN PENYELESAIAN SETIAP PHASE

Setiap phase wajib memenuhi ketentuan:

- Seluruh pekerjaan pada phase tersebut sudah diimplementasikan.
- Tidak ada error yang menghambat fungsi utama.
- Fitur sudah diuji secara langsung.
- Integrasi dengan modul sebelumnya berjalan.
- Dokumentasi diperbarui apabila terdapat perubahan arsitektur.

Jangan melanjutkan phase apabila fitur inti pada phase sebelumnya belum berfungsi.

## 5. TARGET AKHIR

Menghasilkan game Tank Battle Royale yang memiliki sistem lobby, lima kelas tank, AI otomatis, arena berbasis grid, mekanisme pertempuran, sistem eliminasi, Sudden Death, HUD, dan podium juara.

Game harus dapat dimainkan melalui browser dengan performa yang stabil dan struktur kode yang mudah dikembangkan lebih lanjut.