# Contributing to Sampul

Thank you for taking a look. Sampul is a small project for the Stocks Maxxing Season hackathon: gift packets of test
stock tokens on Base Sepolia (testnet). Issues and pull requests are welcome.

## Before you start

- Read [README.md](README.md) for what the app does and [docs/DECISIONS.md](docs/DECISIONS.md) for why it is built this way.
- Security problems go through [SECURITY.md](SECURITY.md), not a public issue.
- Sampul stays on testnet. Changes that add trading, swaps, prices, on-ramps or mainnet deployment will not be merged.

## Set up

You need Node 22, pnpm and Foundry.

```bash
pnpm install
bash scripts/gerbang-ujian.sh   # lint, typecheck, unit tests, web build, browser tests, Foundry tests, anvil tests
```

Run the gate before opening a pull request. Test against a local anvil chain or your own Base Sepolia deployment; do not
create or open packets on the live site to test a change.

## Pull requests

- One change per pull request, with a short description of what changed and how you checked it.
- A bug fix comes with a test that fails on the old code.
- User-facing text lives in the language files in Malay and English; add both.
- Values that may change (limits, lists, addresses) belong in `config/`, not in code.
- Never commit keys, `.env` files or wallet files.

## Code of conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
