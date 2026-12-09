# Submission form: Stocks Maxxing Season (Sampul)

One section for each field of the final submission form, in the order the form asks for them (form read on 9 December 2026).
The form is filled once, in a browser, from the owner's own Google account, the same identity as the Apply form and X @aimanmalib_.
This is a separate submission from Pegang: Sampul goes to the Meme and Community Economies track only.

Values in braces, such as `{senders}`, are filled on submission day: counts from https://sampul.sasateguh.com/api/stats read that
day, post links from the hand-lane task list, and the owner's legal name and Telegram handle from the owner's fact register. The
owner's details are never stored in this file. A number that was not measured is left out, not guessed.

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

Gift packets of test stock tokens on Base, shared as a link and sealed until a set time, so a family opens them together on Hari Raya morning or Chinese New Year eve and keeps the packet as a keepsake.

## Project socials

https://x.com/aimanmalib_ · https://github.com/aimanmalib/sampul

## Builder Code

bc_nmi2r86g

## Entry type

Build New

## Primary Base track

Meme and Community Economies

## Final Partner

Bankr

Sampul ships a read-only Bankr skill in `content/bankr/sampul/` (catalog format: SKILL.md, catalog.json, logo.svg), offered to the
BankrBot/skills catalog in pull request {bankr_pr_url}. Sampul has no coin, so no other partner applies. Pick "Feel.cash" instead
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
Base Sepolia (testnet): SampulPacket 0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5 (packets and keepsake NFTs, verified on Sourcify). Test share tokens: listed in https://github.com/aimanmalib/sampul/blob/main/config/sepolia.json. Not deployed on Base mainnet.
```

The form field is "App / Protocol Contract Address(es) on Base".

## Project token and pool

N/A — no coin launched; Sampul is a gifting app on Base Sepolia.

## Token launch date

(empty)

Optional field. Sampul has no token.

## Project Details

```
(i) Who is the user, what problem do you solve?
Families and friend groups in Malaysia who already give money in envelopes: duit raya at Hari Raya, angpau at Chinese New Year, packets at Deepavali, birthdays and graduations. Today a stock gift is a private transfer that arrives whenever someone presses send. Sampul makes it a shared moment: one packet, many people, opened at the same time.

(ii) What is unique about your build?
A packet can be sealed until a set time and the contract refuses every opening before it, so a whole family opens on Hari Raya morning together. Shares are always equal, with no random split. Every opening mints a keepsake NFT with the festive design and greeting, and the album keeps it after the packet is empty. The app is in Malay and English. The sender signs once; the project relayer pays the gas, and the packet is still recorded under the sender's address. The opening key lives after # in the link and never reaches the server.

(iii) What have you shipped and when?
All shipped on 9 December 2026: the SampulPacket contract with tests at 100% line coverage, deployed on Base Sepolia and verified on Sourcify; a gas relay that adds our builder code to every transaction; the web app (make, open, album, stats) in Malay and English, tested in iPhone and desktop browsers; a live site at sampul.sasateguh.com; and a read-only Bankr skill. The dated build log is in the repo.

(iv) How does your project integrate tokenized stocks and utilize them?
A packet holds one stock token (NVDAc, AAPLc, TSLAc and six more), split equally across its places. On Base Sepolia these are test versions with no value. The contract takes any allowed ERC-20 share token, so it can hold Coinbase tokenized stocks on mainnet later as a configuration change; that step is outside this build.
```

## Core metrics and analytics source

```
Measured {measured_on} from the contract's events since block 69509807 (no database, no third-party analytics):
- packets sent by real wallets: {packets}
- openings by real wallets: {openings}
- distinct senders: {senders}; distinct recipients: {recipients}; distinct wallets: {wallets}
- volume: test tokens only, no value, so no volume in money
Project wallets are left out of every count and listed by address; their demo packets are shown apart ({demo_packets} demo packets).
Live counts: https://sampul.sasateguh.com/stats (JSON: https://sampul.sasateguh.com/api/stats)
Chain source: https://base-sepolia.blockscout.com/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5?tab=logs
```

Re-read `/api/stats` on submission day and fill every brace from it. Do not round, add or estimate.

## Live product URL

https://sampul.sasateguh.com

## Github Repo

https://github.com/aimanmalib/sampul

The form field is "Github Repo / technical docs link". The repo becomes public before submission.

## X submission post

{submission_post_url}

The form field is "Public X submission post URL tagging @buildonbase": the post made from `docs/hantar/POS-HANTAR.md` with the
demo video attached.

## Top 3 Build in Public progress posts

```
{bip_post_1}
{bip_post_2}
{bip_post_3}
```

The form field is "Share your top 3 Build in Public progress Tweets": the Sampul posts from @aimanmalib_ (10 and 11 December, then
the submission post), as recorded in the hand-lane task list.

## Support needed

Moving from testnet to Base mainnet with real Coinbase tokenized stocks: a review of the packet contract, guidance on which regions can receive stock gifts, and an introduction to Malaysian community groups who give packets at Hari Raya and Chinese New Year.

The form field is "If you win, what support do you need the most in order to continue scaling your project?".

## Contact details consent

Yes

## Official Rules read

Yes

## Conditions accepted

Yes
