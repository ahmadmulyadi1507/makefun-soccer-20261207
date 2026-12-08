# Kampung Kickoff — Sepak Bola 5v5

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ahmadmulyadi1507/makefun-soccer-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ahmadmulyadi1507/makefun-soccer-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D22-339933)](https://nodejs.org)

Lima lawan lima di lapangan kampung, langsung di browser — tanpa unduhan,
tanpa koneksi internet. Kamu memimpin tim **Biru** melawan tim **Merah** yang
digerakkan AI. Laga berjalan 2 menit; siapa mencetak gol terbanyak, dia menang.

## Cara main

- **Gerak:** WASD atau tombol panah. Kamu mengendalikan pemain Biru yang paling
  dekat dengan bola — cincin putih menandainya, dan kendali pindah otomatis ke
  pemain terdekat saat bola bergulir.
- **Tembak:** Spasi (atau klik di lapangan)
- **Umpan:** X
- **Jeda:** P atau Esc — **Suara:** M
- **Mulai / main lagi:** Spasi atau klik

Kiper menjaga gawangnya sendiri, rekan setim menjaga bentuk formasi dan ikut
menyerang, sementara lawan mengejar bola, menggiring, lalu menembak begitu
dekat dengan gawangmu. Setiap gol disambut spanduk perayaan singkat sebelum
kick-off berikutnya. Begitu waktu habis, layar Full Time menampilkan hasil akhir
dan kemenangan terbesarmu sejauh ini.

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Tidak ada library, tidak ada build step, tidak ada permintaan jaringan:
`game/` hanya file statis (HTML + modul ES + suara yang disintesis Web Audio).

## Entri make.fun

Entri untuk bounty [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
($100, 50 tempat berbayar). `main.ts` menyerahkan `game/` dan `screenshots/`
serta menulis `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
