# Sampul — design brief

Read this before touching any UI file. Status: **direction C (Kampung Piksel) is the committed world** — see the last
section. The shared rules below hold on every screen.

## What the page must do

- **Who:** a person in Malaysia (or anywhere) who already gives duit raya / ang pao / gifts in packets, and the family or
  group chat who receive the link. Mostly on a phone, often in WhatsApp's in-app browser.
- **Mechanism to make felt:** a packet is *sealed until one second* that everyone shares (Raya morning, New Year's Eve), opened
  together, split in equal shares, and kept afterwards as a keepsake in an album.
- **Mode:** home page = Persuade; `/buat`, `/p/:id`, `/w/:address` = Operate (precision, native controls, no decoration that
  slows a signature).
- **Proof on the page:** real data only — the contract address, the deploy block, the demo packet #1 (labelled demo), and the
  honest user count from `/api/stats` (demo excluded). No invented numbers.

## Shared tokens (owner taste file, `~/hackathon/data/citarasa.json`)

| Token | Value |
|---|---|
| Display + body | Figtree (400/600/800/900), self-hosted in the app |
| Data (addresses, amounts, countdown, dates) | Geist Mono — data only, never as a costume |
| Type scale phone | h1 53.2 · h2 26 · h3 22 · body 16 · small 11 px |
| Type scale desktop | h1 96 · h2 35 · h3 22 · body 17.6 · small 12 px |
| Spacing | 8 px unit · 65 px between sections · 1280 px content max |
| Light | ground `#fffcf6` · text `#181818` · soft accent `#ffdfd4` · line `#e3e1db` |
| Dark | ground `#0b1010` · text `#fafafa` · soft accent `#2d140e` · line `#282c2c` |
| Accent | `#ff2f00` — one primary button, the seal, the live count; at most two accents per page |

The festive colours (paper / ink / accent per design) live in `config/designs.json` and are used **inside packet art only**,
never for buttons, links or headings.

## Shared rules

- Brand mark = the SVG envelope with the seal (`docs/rupa/*.html` header), left of a short nav. No glass header.
- One filled accent button + one outlined button; labels are verbs ("Buat sampul", "Make a packet").
- Flat cards, one level (border *or* shadow); no card in a card. Device frames hold the real product screens.
- A moving world in the hero (canvas), drawn with `transform`/`opacity`/canvas only. **No animated `filter: blur` or
  `backdrop-filter`** (WebKit crash on this host's measured devices). Respect `prefers-reduced-motion` (canvas draws one frame).
- No eyebrow labels, no 01/02 numbering, no purple gradients, no emoji icons, no "please try / click / follow".
- Every string in `apps/web/src/i18n/{ms,en}.json`; BM is the default language.
- The disclaimer (testnet, test tokens with no value, no rights in any company, not advice, no affiliation) sits on every page.
- Check every screen on WebKit iPhone 13 and at 320 px: `scrollWidth <= clientWidth`, including menus opened after scrolling.

## Committed world: C · Kampung Piksel (chosen 9 Dec 2026, D8)

Mockup: `docs/rupa/arah-c-album.html`. A pixel kampung at dusk (canvas, 4–5 px world pixels, no smoothing): night sky in five
flat bands, stars, a crescent, houses on stilts with two windows each. Packets fall and a window lights where one lands.
The other two directions are archived in `docs/arkib/DESIGN-arah-9dis.md`.

How the world carries into the app (S4):

- **Home `/`** — the ambient kampung (packets keep falling) above the night title block, which ends in the live count
  (Geist Mono numbers, the first in accent, labels in Figtree, link to `/stats`). Then, on cream: the three packet states
  beside the demo packet running live in a CSS phone frame (`/p/<home.showcasePacketId>` in an iframe, scaled, not
  interactive; a link under it), the six designs as real sealed packets, the wall of recent openings (open packets as in the
  album, shortened opener address, demo tag), and the questions as plain disclosure rows. No cards, no numbering.
- **Stats `/stats`** — Read mode: five counts over a rule (first rule in accent), the demo note, the excluded wallets and the
  recount facts as label/value rows.
- **Link preview** — `apps/web/public/og.png` is drawn by `scripts/og-card.mjs` in the kampung's own pixels (night bands,
  houses with lit windows, falling packets, the Raya packet with the seal, the wordmark in a pixel face).
- **Packet `/p/:id`** — the kampung strip becomes data: one window per share of this packet, lit for every opening read
  from the chain; a new opening arrives as a falling packet in the packet's own colour. Below it, Operate mode on the
  cream ground: the packet (sealed with the red seal, closed, or open with the share card standing out), the greeting,
  then one state at a time — countdown in Geist Mono, the open button, or the "now in your wallet" note.
- **Make `/buat`** — Operate: the live packet preview beside the form (sticky on desktop, a small row on phones), design
  picker drawn as the six real packets, native inputs. Done screen = the sealed packet + the link box + WhatsApp / copy.
- **Album `/w/:address`** — keepsakes as open packets with the share card showing, newest first; sent packets as rows.
- Opening motion: the card rises out of the packet and the flap settles (transform + opacity, 1.1 s ease-out); reduced
  motion shows the end state. The canvas draws one still frame under reduced motion.
- Header and footer are night (`#0b1010`), flat; the page ground is cream. The accent (`#ff2f00`) is used for the one
  filled button, the seal and the countdown label.
