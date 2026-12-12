<p align="center"><img src="docs/img/logo.svg" width="96" height="96" alt="Sampul logo"></p>

<h1 align="center">Sampul</h1>

<p align="center"><a href="https://sampul.sasateguh.com"><img src="https://img.shields.io/website?url=https%3A%2F%2Fsampul.sasateguh.com&label=live%20app" alt="Live app status"></a> <img src="https://img.shields.io/badge/Stocks%20Maxxing%20Season-Meme%20and%20Community%20Economies-ff2f00" alt="Stocks Maxxing Season, Meme and Community Economies track"> <img src="https://img.shields.io/badge/network-Base%20Sepolia-0b1010" alt="Base Sepolia testnet"></p>

<p align="center"><b>Gift packets of stock tokens, sealed until the moment you open them together.</b> · <i>Sampul hadiah token saham, dimeterai hingga saat dibuka bersama.</i><br>
<!-- video:start (scripts/salin-url.mjs) --><a href="https://youtu.be/JZS4QBe5d1w">▶︎ Demo video (75 s)</a> · <!-- video:end --><a href="https://sampul.sasateguh.com">Live app</a> · <a href="#judges-in-2-minutes">Judges in 2 minutes</a> · <a href="docs/judge-pack.pdf">Judge pack (PDF, 2 pages)</a> · <a href="#try-it">Try it</a> · <a href="#how-sampul-differs">How Sampul differs</a> · <a href="#count-it-yourself">Count it yourself</a> · <a href="README.ms.md">Bahasa Melayu</a><br>
Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a> · <a href="https://sasateguh.com">Sasa Teguh</a></p>

One packet contract on Base Sepolia, 9 test stocks, 6 festive designs, 42 contract tests at 100% line coverage.

<p align="center"><img src="docs/img/home-desktop.png" width="720" alt="Sampul home page: a pixel kampung at night where each window lights when a packet is opened"></p>

Live: **https://sampul.sasateguh.com** · Network: Base Sepolia (testnet) · Track: Meme and Community Economies, Stocks Maxxing Season

## Judges in 2 minutes

**The problem.** Families in Malaysia give money in small packets at Hari Raya and Chinese New Year and open them together. A
stock gift today is a transfer that lands whenever it lands, to one person, and leaves nothing behind.

1. Open https://sampul.sasateguh.com/buat and connect any wallet on Base Sepolia. No test ETH is needed: the project pays the gas.
2. Make a packet, sign once, and open its link in a second wallet: you get an equal share and a keepsake NFT.
3. Check the contract: SampulPacket [`0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5`](https://base-sepolia.blockscout.com/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5), source [verified on Sourcify](https://sourcify.dev/#/lookup/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5) (exact match).
4. Check real use on [/stats](https://sampul.sasateguh.com/stats). On 12 December 2026 at 10:35 UTC (block 70749426), `/api/stats` read 0 senders,
   0 recipients and 0 packets from people outside the project. The project's own 3 demo packets are left out of every count
   ([dated reading](evidence/traction-20261212.md)).

**Built during the Quest.** The first commit was made on 9 December 2026. The contract, the gas relay and stats server, the web app
and the Bankr skill were all written from then on; every day is in the [build log](docs/BUILD-LOG.md).

**Limits.** Testnet only, test stock tokens with no value, gas paid by the project within hourly limits. The full list is under
[Limitations](#limitations). The same path on two printed pages: [judge pack (PDF)](docs/judge-pack.pdf).

Sampul is a gift packet you share as a link. In Malaysia a *sampul* is the small envelope that carries money at Hari Raya, and
the red packet at Chinese New Year works the same way. Sampul keeps that habit and puts a stock token inside.

The sender picks a test stock token, an amount, how many people can open it, a festive design (Hari Raya, Chinese New Year,
Deepavali, Christmas, birthday, graduation) and a short greeting. A packet can be **sealed** until a set time, such as the morning
of Hari Raya or the eve of Chinese New Year, so a family or a group opens it at the same moment. Each person who opens it gets an
equal share, and the opened packet stays in their album as a keepsake (an NFT).

It runs on **Base Sepolia (testnet)**. The packets hold **test stock tokens with no value**: they cannot be sold and give no rights
in any company. Sampul is not affiliated with or endorsed by Base, Coinbase, Bankr or any company whose shares are named. This is
not investment advice.

## Build in public

Every post about Sampul from [@aimanmalib_](https://x.com/aimanmalib_), dates in UTC. Day-by-day work is in the [build log](docs/BUILD-LOG.md).

<!-- posts:start (written by scripts/salin-url.mjs from the hand-lane records; do not edit) -->
- **10 Dec 2026**: [Progress post on X](https://x.com/aimanmalib_/status/2130846882700386609)
- **10 Dec 2026**: [▶︎ Submission post on X with the 75-second demo video](https://x.com/aimanmalib_/status/2131083251293040645)
- **11 Dec 2026**: [Progress post on X](https://x.com/aimanmalib_/status/2131212002949570881)
- **11 Dec 2026**: [▶︎ Demo video (75 s)](https://youtu.be/JZS4QBe5d1w)
- **12 Dec 2026**: [Progress post on X](https://x.com/aimanmalib_/status/2131660776524177575)
<!-- posts:end -->

## Try it

1. Open https://sampul.sasateguh.com/buat and connect a wallet on Base Sepolia. You do not need test ETH: the project pays the gas.
2. Pick a test stock, an amount per person, the number of people, a design and a greeting. Seal it until a time, or leave it open.
3. Sign once in your wallet. Share the link it gives you, by WhatsApp or by copying it.
4. Whoever opens the link with another wallet gets an equal share and a keepsake. A sealed packet shows a countdown until then.
5. Your album is at `/w/<your address>`: the packets you sent and the keepsakes you kept.

The page is in Malay and English, light and dark.

<p align="center"><img src="docs/img/create-phone.png" width="260" alt="Making a packet on a phone: test stock, amount, places, design, greeting and seal time"> <img src="docs/img/packet-phone.png" width="260" alt="A packet page on a phone in dark mode, showing who has opened it"></p>

## How a packet works

- **One signature from the sender.** The sender signs the packet terms (EIP-712). The project relayer sends the transaction and
  pays the gas; the contract checks the sender's signature, so the packet is recorded under the sender's address, not the relayer's.
- **The link carries the opening key.** The link ends in `#k=…`, a one-off key made in the sender's browser. The part after `#`
  never reaches the server. Opening needs a signature from that key and one from the person opening.
- **Sealed means sealed.** Before `sealedUntil` the contract refuses every opening. There is no early-open switch.
- **Equal shares.** Every place in a packet holds the same amount. There is no random split and no game of chance.
- **Keepsakes stay.** Opening mints a keepsake NFT to the person who opened it, with the design and greeting. The sender cannot
  open their own packet.
- **Nothing left behind.** After the expiry time the sender can take back what was not opened.

## How Sampul differs

Three other projects in the same track also gift stock tokens. I read their pages on 9 December 2026.

| | [Stockings](https://stocking.live/) | [Many Happy Returns](https://manyhappyreturns.vercel.app/) | [Pocket Stocks](https://pocketstocks.xyz/) | Sampul |
| --- | --- | --- | --- | --- |
| Tokens | Coinbase tokenized stocks on Base, paid in USDC | Demo stocks, stated to have no value | Not stated on the page I could read | Test stock tokens on Base Sepolia |
| Several people per gift | Yes, with a random "lucky split" option | Not stated | Not stated | Yes, always equal shares |
| Opening at a set time | Not stated (has an expiry) | "Open it on the day", method not stated | Listing: piggy banks "hold stocks until recipients smash them open" | Sealed on chain until a set time, then everyone opens together |
| Kept after opening | Not stated | Not stated | Not stated | Keepsake NFT in an album |
| Languages | Page in English | Page in English | Not stated | Malay and English |

Stockings is ahead on the thing that matters most: it moves real tokenized shares on Base mainnet today. Sampul does not. What
Sampul adds is the shared moment (a seal the contract enforces, made for Hari Raya mornings and Chinese New Year eves), local
festive designs in Malay and English, equal shares with no chance element, and a keepsake that stays after the packet is empty.
The packet contract accepts any allowed ERC-20 share token, so pointing it at real tokens later is a configuration change, not a
rewrite; that step is out of scope for this testnet build.

## Contracts (Base Sepolia, chain id 84532)

| Contract | Address |
| --- | --- |
| SampulPacket (packets and keepsakes) | [`0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5`](https://base-sepolia.blockscout.com/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5) |
| Test share tokens (one per stock) | listed in [`config/sepolia.json`](config/sepolia.json) |

Deployed at block 69509807. Source verified on Sourcify (exact match). Every relayed transaction ends with the builder code
suffix (ERC-8021) set in [`config/app.json`](config/app.json).

## Count it yourself

The numbers on [/stats](https://sampul.sasateguh.com/stats) and at [`/api/stats`](https://sampul.sasateguh.com/api/stats) come
only from the contract's events, read from block 69509807:

- a **sender** is a distinct `creator` in `PacketCreated`; a **recipient** is a distinct `recipient` in `PacketOpened`;
- packets and openings are the counts of those events;
- every wallet in [`config/project-wallets.json`](config/project-wallets.json) is left out of all counts. Its packets are shown
  apart as **demo** and the wallets are named in `excludedWallets`.

To check: open the contract's [logs on Blockscout](https://base-sepolia.blockscout.com/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5?tab=logs),
drop the project wallets, and count. There is no database and no third-party analytics.

## Ask about a packet from Bankr

[`content/bankr/sampul/`](content/bankr/sampul/) is a read-only skill in the Bankr skills format. It answers what a packet holds,
whether it is sealed and until when, which keepsakes a wallet kept, and the real-use counts. It uses public `GET` routes only: no
key, no signature, no transactions. It is offered to the Bankr skills catalog in
[BankrBot/skills pull request 919](https://github.com/BankrBot/skills/pull/919).

## What Sampul does not do

- No trading, swaps, prices or links to trading venues. Test tokens have no price.
- No rewards, draws or chance. Shares are equal.
- No custody of anyone's own funds: the only tokens are the test tokens the contract mints into packets.
- No accounts and no personal data. The server keeps no database.

## Limitations

- Testnet only. Mainnet and real tokenized stocks are not part of this build.
- The project relayer pays the gas, with hourly limits per IP address and per wallet from `config/app.json`.
- A packet holds up to 50 places and a seal of up to 60 days; these limits live in `config/app.json`.
- Whoever holds the link can open it. Share it only with the people the packet is for.

## Tests

Counts from the full gate (`bash scripts/gerbang-ujian.sh`) on Depot CI, run `kdrqnjp9gt`, 10 December 2026. Every test runs offline.

| What | Result |
| --- | --- |
| Server unit tests (Vitest) | 98 passed |
| Repository checks: config, both language files, public text, Bankr skill, judge path, posts, video (Vitest) | 67 passed |
| Browser tests: make, open, album, home, stats in WebKit iPhone 13, WebKit 320 px and Chromium 1440 (Playwright) | 12 passed |
| Contract tests, including fuzz tests at 1000 runs (Foundry) | 42 passed, 100% line coverage of `contracts/src` |
| Relay and stats against the compiled contract on a local chain (anvil) | 7 passed |

## What is in this repository

| Folder | What |
| --- | --- |
| `contracts/` | Solidity (Foundry, OpenZeppelin 5 from npm): the packet contract and the test share tokens |
| `apps/api/` | Small Node 22 server: gas relay, packet reads, packet art, stats from chain events |
| `apps/web/` | The web app (Malay and English) |
| `config/` | Every value that may change: chain, limits, test stocks, festive designs, project wallets left out of stats |
| `content/bankr/` | The read-only Bankr skill |
| `deploy/` | Container, deploy and rollback scripts |
| `docs/` | [Decisions](docs/DECISIONS.md), the dated [build log](docs/BUILD-LOG.md) and the [design notes](docs/DESIGN.md) |

## Run the checks

Node 22, pnpm and Foundry:

```sh
pnpm install
bash scripts/gerbang-ujian.sh   # lint, typecheck, unit tests, web build, browser tests, Foundry tests and coverage, anvil tests
```

## Licence

MIT, see [LICENSE](LICENSE).

## Work with Sasa Teguh

I built this project. I run [Sasa Teguh](https://sasateguh.com), a studio in Malaysia that builds websites found on Google and in AI answers, and sets up systems like this one for businesses.

[Book a call](https://sasateguh.com/book) · hello@sasateguh.com · [More from Sasa Teguh](https://github.com/sasateguh)
