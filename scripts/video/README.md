# Demo video source

The demo video is a composed film built from real captures of the live app, not a raw screen recording. Every frame is a pure
function of time (`work/stage.html`, `window.seek(t)`), so a render gives the same frames on any host load. Built with the host kit
`vp`; the reasons are in `docs/DECISIONS.md` D18. Measurements of the current render: `evidence/video-v1.md`.

| File | What |
|---|---|
| `skrip.json` | narration lines: `sari` = burned subtitle, `baca` = text sent to the voice when the spoken form differs |
| `garis.json` | scene times, voice start per line, events tied to spoken words, sound effects, length, on-screen text (`teks`) |
| `tangkap.py` | captures the live site into `work/aset/` with GET requests only (no wallet, nothing signed or sent): home, `/buat` filled in the browser, demo packet on an iPhone 13 (WebKit), `/stats`, the demo packet's keepsake art, its transaction on Blockscout, the transaction input from `https://sepolia.base.org` (asserts the packet contract and the builder-code suffix), live numbers, and the "How Sampul differs" table from `README.md` |
| `work/stage.html` | the stage: eight scenes over the captures, subtitles |
| `finish.sh` | loudness to -16.5 LUFS, true peak under -2 dBTP, prints the measurements |
| `kongsi.txt` | post caption and music credit |

The demo packet shown is a project-wallet packet labelled demo (`config/project-wallets.json`); `tangkap.py` refuses any other.

## Rebuild

```bash
~/ops/autopilot/bin/ujian-pelayar.sh python3 scripts/video/tangkap.py
F=node_modules/.pnpm/@fontsource+figtree@5.3.1/node_modules/@fontsource/figtree/files
M=$(ls -d node_modules/.pnpm/@fontsource+geist-mono@*/node_modules/@fontsource/geist-mono/files)
cp $F/figtree-latin-{400,600,800,900}-normal.woff2 $M/geist-mono-latin-{400,600}-normal.woff2 scripts/video/work/
cp apps/web/public/icon.svg scripts/video/work/aset/
vp suara scripts/video        # narration, cached by text hash; regenerating changes the take
vp data scripts/video && berat --hanya hos --cpu 2 --mem-gb 3 -- 'cd <repo> && vp render scripts/video l --selari 2 && vp bunyi scripts/video && vp gabung scripts/video'
berat --resepi ffmpeg ... bash scripts/video/finish.sh <in> <out>   # PRE=sampul- NAME=demo-v1 when the runner has no python3
```

Numbers on screen come from the live API at capture time (`work/aset/live.js`). When they change, capture again and render again;
the narration does not name any count, so the voice does not need regenerating.
