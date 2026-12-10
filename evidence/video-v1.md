# Demo video v1: measurements (2026-12-10)

Built from `scripts/video/` (D18). The MP4s are in the owner file drop, not in the repo.

| File | Video | Audio | Integrated | True peak | sha256 (first 12) |
|---|---|---|---|---|---|
| `sampul-demo-v1-final.mp4` (music) | 1920x1080, 75.0 s | 74.993 s | -16.5 LUFS | -2.3 dBFS | d548ec2455e7 |
| `sampul-demo-v1-final-tanpa-muzik.mp4` (no music) | 1920x1080, 75.0 s | 74.993 s | -16.5 LUFS | -3.4 dBFS | 0bd6e79ba3a9 |

Frames were rendered through `berat` on the capped host route (2 CPU, 3 GB, 691 s), because frames need a browser.
`scripts/video/finish.sh` ran through `berat --resepi ffmpeg` (89 s, capped host route) and printed the stream lengths and
`ebur128` figures above. Frames read back at 20 s (`/buat` filled, subtitle "Choose a festive design,"), 44 s (the transaction on
Blockscout and its input with the builder-code suffix lit) and 70 s (end card with the URL and the limits).

## Numbers on screen and where they came from

Read by `scripts/video/tangkap.py` on 2026-12-10 16:46 UTC from the live site:

- **Stats** (`/api/stats`): 0 senders, 0 recipients, 0 packets and 0 openings from people outside the project; 2 demo packets left out.
- **Demo packet #1** (`/api/packet/1`): created by the project relayer `0xd727…fb6F` (listed in `config/project-wallets.json`), labelled
  demo, 1 tNVDAc, Hari Raya design. Keepsake art from `/art/1.svg`.
- **Transaction** `0x44882513c76a7aa0f4832eeed9ec5c66fc09a2a5f7e4439a2bd9376d7419106f`, Base Sepolia block 69,510,826, sent to SampulPacket
  `0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5`, read from `https://sepolia.base.org`. `tangkap.py` asserts the destination and that the
  input ends with the ERC-8021 suffix of `config/app.json builderCode` (`bc_nmi2r86g`). Blockscout is shown cropped above its sponsored row.
- **How Sampul differs**: the README table, read from `README.md` at capture time.

No packet was made, opened or relayed for the video; the capture aborts every non-GET request.

## Narration

The owner's voice, the same voice as Pegang's video. 200 words in `skrip.json`. Final transcription
(speech-to-text on the mixed audio):

> At Hari Raya, Malaysian families give money in small packets and open them together. A stock gift today is a transfer, one person, anytime, nothing left behind. Sampul is a gift packet you share as a link with a test stock token inside. Pick a test stock, an amount, and how many people. Choose a festive design and write a greeting. Seal it until a set time, like the morning of Hari Raya, so everyone opens it together. You sign once, and the project pays the gas fee. This is a demo packet from the project's own wallet, labeled Demo. Whoever opens the link gets an equal share and a keepsake NFT in the same design. Every packet is one transaction on Base Sepolia, a test network tagged with the builder code. Until the seal lifts, the smart contract refuses every opening. Stats count only people outside the project. Demo packets and project wallets are left out. Other projects in this track give stock tokens too. Sampul adds the shared moment, a seal on chain, equal shares with no chance, and a keepsake that stays. Test tokens, no value, no trading. Sampul, made for meme and community economies. sampul.sastego.com.

Every line matches `scripts/video/skrip.json`. "labeled Demo", "anytime" and "sampul.sastego.com" are the transcriber's spellings.

## Scenes

1. 0 to 10.4 s: the kampung at night from the live home page; Raya packets are opened together, a stock gift is just a transfer.
2. 10.4 to 15.7 s: the home page in a browser, the Sampul mark.
3. 15.7 to 29.8 s: `/buat` filled in the browser (labelled "Form filled for this video. Not sent."), the seal time ringed.
4. 29.8 to 39.2 s: demo packet #1 on an iPhone 13 (WebKit), labelled demo, and its keepsake art.
5. 39.2 to 48.3 s: the packet's transaction on Blockscout and its input with the builder-code suffix.
6. 48.3 to 54.3 s: `/stats`, counts outside the project only.
7. 54.3 to 63.9 s: the "How Sampul differs" table.
8. 63.9 to 75.0 s: end card: URL, track, limits, no-endorsement line, counts read on the capture day.
