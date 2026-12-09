# Sampul

**Gift packets of stock tokens, sealed until the moment you open them together.** · [Bahasa Melayu](README.ms.md)

Status: **in progress.** Built for Stocks Maxxing Season (Base Builder Quest), Meme and Community Economies track.

Sampul is a gift packet you share as a link. The sender picks a stock token, an amount, how many people can open it, a festive design
(Hari Raya, Chinese New Year, Deepavali, Christmas, birthday, graduation) and a greeting. A packet can be **sealed** until a set time,
such as the morning of Hari Raya or the eve of Chinese New Year, so a family or a group opens it at the same moment. Each person who
opens it gets an equal share, and the opened packet stays in their album as a keepsake (an NFT).

It runs on **Base Sepolia (testnet)**. The packets hold **test stock tokens with no value**: they cannot be sold and give no rights in
any company. Sampul is not affiliated with or endorsed by Base, Coinbase or any company whose shares are named. This is not investment
advice.

## What is in this repository

| Folder | What |
| --- | --- |
| `contracts/` | Solidity (Foundry, OpenZeppelin 5 from npm): the packet contract and the test share tokens |
| `apps/api/` | Small Node 22 server: gasless relay, packet reads, packet art, honest stats |
| `apps/web/` | The web app (Malay and English) |
| `config/` | Every value that may change: chain, limits, test stocks, festive designs, project wallets left out of stats |
| `docs/` | [Decisions](docs/DECISIONS.md) and the dated [build log](docs/BUILD-LOG.md) |

## Run the checks

Node 22, pnpm and Foundry:

```sh
pnpm install
bash scripts/gerbang-ujian.sh   # lint, typecheck, unit tests, Foundry build and tests
```

## Licence

MIT, see [LICENSE](LICENSE).
