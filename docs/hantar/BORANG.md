# Submission form: Stocks Maxxing Season (Sampul)

One section for each field of the final submission form, in the order the form asks for them (form read on 9 December 2026).
The form is filled once, in a browser, from the owner's own Google account, the same identity as the Apply form and X @aimanmalib_.
This is a separate submission from Pegang: Sampul goes to the Meme and Community Economies track only.

Values in braces, such as `{legal_name}`, are filled on submission day: post links from the hand-lane task list, and the
owner's legal name and Telegram handle from the owner's fact register. The owner's details are never stored in this file. Counts
are read from https://sampul.sasateguh.com/api/stats; only numbers read that day go in, nothing is guessed.

A section that opens with a fenced block is pasted as written, line breaks kept; otherwise the first paragraph is the value and the
rest is guidance for the person filling the form. `(empty)` means the field is left blank.

## Legal name

{legal_name}

Read from the owner's fact register on submission day. Never stored in the repo.

## Telegram handle

{telegram_handle}

Read from the owner's fact register on submission day. Never stored in the repo.

## Twitter handle

@aimanmalib_

## Project name

Sampul

## One liner

Sampul sends gift packets of test stock tokens on Base Sepolia as one link. Each packet stays sealed until a set time, so a family opens it together on Hari Raya morning and keeps it as a keepsake.

## Project socials

https://x.com/aimanmalib_

## Builder Code

bc_nmi2r86g

## Entry type

Build New

## Primary Base track

Meme and Community Economies

## Final Partner

Bankr

Sampul ships a read-only Bankr skill in `content/bankr/sampul/` (catalog format: `SKILL.md`, `catalog.json`, `logo.svg`), offered to the
BankrBot/skills catalog in pull request https://github.com/BankrBot/skills/pull/919. Sampul has no coin, so no other partner applies. Pick "Feel.cash" instead
only if the owner has launched a Sampul coin there by submission day and its address is recorded.

## Deployment status

Base Sepolia Testnet (not judged less favorably)

Never tick "Live on Base Mainnet": nothing of Sampul is on mainnet.

## Tokenized Stocks Integrated

```
NVDAc, AAPLc, METAc, GOOGLc, AMZNc, TSLAc, MSFTc, SNDKc, MSTRc
```

Tick these nine boxes: they are the stocks in `config/stocks.json`. On Base Sepolia each is a test version (symbol `tNVDAc` and so on)
with no value, minted only into packets. Leave SPXCc and the empty "Other" box unticked.

## Contract Address

```
Base Sepolia (testnet): SampulPacket 0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5 (packets and keepsake NFTs). Verified source: https://repo.sourcify.dev/84532/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5. Test share tokens and their addresses: https://sampul.sasateguh.com/api/config. Not deployed on Base mainnet.
```

The form field is "App / Protocol Contract Address(es) on Base".

## Project token and pool

N/A. No coin launched; Sampul is a gifting app on Base Sepolia.

## Token launch date

(empty)

Optional field. Sampul has no token.

## Project Details

```
(i) Families in Malaysia already give money in envelopes. We call it duit raya at Hari Raya and angpau at Chinese New Year. A stock gift today is a private transfer that lands whenever someone presses send. Sampul turns it into a moment the family shares.

(ii) A packet can be sealed until a set time. The contract refuses every opening before it, so the whole family opens on the same morning. Shares are equal, with no random split. Each opening mints a keepsake NFT with the festive design and greeting, and it stays in the album after the packet is empty. The sender signs once and our relayer pays the gas. The key that opens a packet sits after the # in the link, so it never reaches our server. The app is in Malay and English.

(iii) I built it during the Quest, alone. 9 Dec: the SampulPacket contract with tests at 100% line coverage, deployed on Base Sepolia and verified on Sourcify. The same day the gas relay with our builder code went live, and so did the web app in Malay and English at sampul.sasateguh.com.

(iv) A packet holds one stock token, split equally across its places. On Base Sepolia these are test versions of nine stocks, such as NVDAc and TSLAc, with no value. The contract takes any allowed ERC-20 share token, so it can hold Coinbase tokenized stocks on mainnet later as a config change. That step is outside this build.
```

## Core metrics and analytics source

```
Measured on 12 Dec 2026 at 17:31 UTC from the contract's events, blocks 69,509,807 to 70,874,254, with no database and no third-party analytics:
- packets sent by wallets outside the project: 0
- openings by wallets outside the project: 0
- distinct wallets: 0
- volume: test tokens only, so there is no volume in money
Project wallets are left out and listed by address. Their 3 demo packets are shown apart.
Live counts: https://sampul.sasateguh.com/stats
Chain source: https://base-sepolia.blockscout.com/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5
```

This block is written by `node scripts/traction.mjs` from `/api/stats` and the time of its synced block; the same reading is
kept in `evidence/traction-<date>.md`. On submission day run it again (`--semak` exits 1 when the counts moved). Never type,
round or estimate a number here.

## Live product URL

https://sampul.sasateguh.com/?lang=en

## Github Repo

https://repo.sourcify.dev/84532/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5

The form field is "Github Repo / technical docs link". The repo is private, so this field takes the contract's verified source on
Sourcify. Put the GitHub repo URL here only if `gh repo view --json visibility` reports `PUBLIC` when the form is filled;
`node scripts/semak-borang.mjs` refuses a repo link in this file while the repo is not public.

## X submission post

https://x.com/aimanmalib_/status/2131083251293040645

The form field is "Public X submission post URL tagging @buildonbase": the post made from `docs/hantar/pos-hantar.md` (version B of `POS-HANTAR.md`) with the
demo video attached.

## Top 3 Build in Public progress posts

```
https://x.com/aimanmalib_/status/2131660776524177575
https://x.com/aimanmalib_/status/2131212002949570881
https://x.com/aimanmalib_/status/2130846882700386609
```

The form field is "Share your top 3 Build in Public progress Tweets": the newest Sampul progress posts from @aimanmalib_ first;
while fewer than three exist, the submission post fills the last place. `node scripts/salin-url.mjs` copies them from the hand-lane
records (`docs/hantar/posts.json`); fewer than three lines means fewer posts exist yet, so paste the lines that are there.

## Support needed

Moving to Base mainnet with real Coinbase tokenized stocks. I need a review of the packet contract first. I would also like intros to Malaysian community groups that give packets at Hari Raya and Chinese New Year.

The form field is "If you win, what support do you need the most in order to continue scaling your project?".

## Contact details consent

Yes

## Official Rules read

Yes

## Conditions accepted

Yes
