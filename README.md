# Tangsel Life

Game 3D open-world di browser HP tentang orang IT hybrid yang tinggal di Ciater, Tangerang Selatan.

![Hujan di Jl. Ciater Raya](docs/hujan.jpg)

<img src="docs/nyelip.jpg" width="260" alt="Nyelip di antara mobil macet">

## Menjalankan

```bash
npm install
npm start          # buka http://localhost:3000
```

Buka dari HP di Wi-Fi yang sama lewat `http://IP-KOMPUTER:3000`. Teman yang membuka alamat yang sama otomatis muncul di dunia kamu.

Buat main dari mana saja, deploy repo ini ke layanan Node yang mendukung WebSocket (Render, Railway, Fly.io, VPS). Perintah start: `npm start`, port dari env `PORT`. Kalau halaman ditaruh di hosting statis, arahkan ke server dengan `?server=wss://alamat-server/ws`.

## Isi game

- **Peta**: Jl. Raya Puspitek, Jl. Ciater Raya, Buaran, Kawasan Puspitek, Tandon Ciater, Stasiun Serpong dan Rawa Buntu, Kali Cisadane. Skalanya dipadatkan jadi 1 x 1 km.
- **Jadwal hybrid**: WFH Senin, Rabu, Jumat. WFO Selasa dan Kamis naik KRL ke Sudirman. Tugas harian berganti tiap hari.
- **Keluarga**: Rani (istri) dan Dafa (kelas 3 SD). Antar jemput sekolah, bantu PR, titipan belanja, piknik.
- **Kerja**: cari bug, deploy, pulihkan server, urutkan tiket, meeting.
- **Warga**: 20 NPC bernama dengan jadwal sendiri, plus orang lewat. Bisa ngobrol, bertanya, bercanda, memberi barang, atau mengetik bebas (balasan berdasarkan kata kunci).
- **Misi**: 9 misi cerita dan permintaan warga acak tanpa batas.
- **Macet**: jam sibuk di Puspitek dan Ciater. Naik motor untuk nyelip, dapat skor dan struk perjalanan.
- **Online**: lihat pemain lain, chat, berteman, traktir, nebeng, joget.

## Kontrol

| | HP | Komputer |
|---|---|---|
| Jalan / setir | stik kiri | WASD |
| Lihat sekeliling | geser layar, cubit untuk zoom | mouse, scroll |
| Interaksi | Aksi | E |
| Naik / turun | Naik | F |
| Lari / rem | Lari / Rem | Shift / Spasi |
| HP, peta, chat | HP | P, M, T |

## Struktur

```
server.js            server file + relay WebSocket
public/js/core.js    material, shader, tabrakan
public/js/gfx.js     langit, cahaya, SSR, bloom, AO, motion blur, color grade
public/js/world.js   peta, bangunan, interior
public/js/chars.js   manusia dan kendaraan
public/js/data.js    warga, dialog, barang, misi, jadwal  <- paling enak diedit
public/js/main.js    aturan permainan
test/alur.py         tes alur otomatis (Playwright)
```

Tingkat grafik (Hemat, Seimbang, Cantik) ada di layar awal dan menu Setelan. AO aktif di Seimbang (versi ringan) dan Cantik (GTAO). Hemat mematikan AO, pantulan jalan basah, bloom, motion blur, dan color grade.
