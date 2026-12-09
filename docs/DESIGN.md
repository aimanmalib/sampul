# Sampul — design brief

Read this before touching any UI file. Status: **look direction pending the owner's pick** between three static mockups in
`docs/rupa/` (A, B, C). Until a letter is chosen, the shared rules below hold; the chosen direction's section then becomes the
committed world and the other two sections are moved to `docs/arkib/`.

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

## The three directions (mockups, 9 Dec 2026)

- **A · Malam Meterai** (`docs/rupa/arah-a-malam.html`) — dark night before Raya. Pixel pelita rows flicker under a huge
  ticking countdown; the sealed packet sits in a phone frame. The shared second is the hero.
- **B · Meja Sampul** (`docs/rupa/arah-b-meja.html`) — light, paper-and-table. Festive packets drift on a canvas behind the
  real create form (browser frame) and an opened keepsake (phone frame); a timeline follows one packet's life.
- **C · Kampung Piksel** (`docs/rupa/arah-c-album.html`) — a pixel kampung at dusk where packets fall and each window lights
  as it opens; below it, the album (phone + browser) is the product proof.

Measured 9 Dec 2026: all three pass `rupa citarasa semak` with no findings, and have no horizontal overflow at 1440, iPhone 13
and 320 px (WebKit). Choice sheet: `~/portal/uploads/hackathon-stocks-sampul-arah-{A,B,C}.png`.

**Recommended: C**, because the album is the one thing the competing gift apps in this track do not show, and the lit-window
world carries the "opened together" mechanism without words. Silence from the owner = C.
