# Sampul

**Sampul hadiah token saham, dimeterai sehingga detik anda membukanya bersama.** · [English](README.md)

Status: **sedang dibina.** Dibina untuk Stocks Maxxing Season (Base Builder Quest), trek Meme and Community Economies.

Sampul ialah sampul hadiah yang dikongsi sebagai pautan. Pengirim memilih token saham, jumlah, bilangan orang yang boleh membukanya,
reka bentuk perayaan (Hari Raya, Tahun Baru Cina, Deepavali, Krismas, hari jadi, graduasi) dan ucapan. Sampul boleh **dimeterai**
hingga satu masa, contohnya pagi Hari Raya atau malam Tahun Baru Cina, supaya satu keluarga atau kumpulan membukanya serentak. Setiap
orang yang membukanya menerima bahagian yang sama, dan sampul yang sudah dibuka kekal dalam album mereka sebagai kenangan (NFT).

Ia berjalan di **Base Sepolia (testnet)**. Sampul berisi **token saham ujian tanpa nilai**: ia tidak boleh dijual dan tidak memberi
apa-apa hak dalam mana-mana syarikat. Sampul tidak berkaitan dengan dan tidak disokong oleh Base, Coinbase atau mana-mana syarikat yang
sahamnya dinamakan. Ini bukan nasihat pelaburan.

## Isi repositori

| Folder | Apa |
| --- | --- |
| `contracts/` | Solidity (Foundry, OpenZeppelin 5 dari npm): kontrak sampul dan token saham ujian |
| `apps/api/` | Pelayan kecil Node 22: relay tanpa gas, bacaan sampul, seni sampul, statistik jujur |
| `apps/web/` | Aplikasi web (BM dan English) |
| `config/` | Semua nilai yang boleh berubah: rantaian, had, saham ujian, reka bentuk perayaan, dompet projek yang ditolak dari statistik |
| `docs/` | [Keputusan](docs/DECISIONS.md) dan [log binaan](docs/BUILD-LOG.md) bertarikh |

## Jalankan semakan

Node 22, pnpm dan Foundry:

```sh
pnpm install
bash scripts/gerbang-ujian.sh   # lint, typecheck, ujian unit, binaan dan ujian Foundry
```

## Lesen

MIT, lihat [LICENSE](LICENSE).
