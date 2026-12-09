Add sampul skill: read-only data on Sampul gift packets of test stock tokens on Base Sepolia

## What it answers

Sampul is a gift packet of test stock tokens shared as a link, which can be sealed until a set time so a group opens it together. The
opened packet stays in the opener's album as a keepsake. The skill lets a user ask:

- what a packet holds, whether it is sealed and until when, and how many people opened it
- which packets a wallet sent and which keepsakes it kept
- how many real people used Sampul, with the project's own wallets left out and named

Each answer links the public page on https://sampul.sasateguh.com so the user can check it.

## Safety

- Read-only: every route is a `GET` on https://sampul.sasateguh.com/api, with no key, no account and no wallet signature.
- The skill never builds, signs or sends a transaction, never asks for a private key, and never asks for or repeats the secret part of a packet link.
- Base Sepolia testnet only. The tokens are test tokens with no value and give no rights in any company. No trading, prices or advice.
- Sampul is not affiliated with or endorsed by Bankr, Coinbase, Base or any company whose shares are named.

## Files

- `sampul/SKILL.md`: front matter, routes, how to answer, what the skill does not do, two examples (a packet and a wallet)
- `sampul/catalog.json`: provider, demo, setup and install
- `sampul/logo.svg`: the Sampul mark
- `README.md`: one row in the Available Skills table
