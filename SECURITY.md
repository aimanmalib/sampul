# Security policy

Sampul runs on Base Sepolia (testnet) only. The stock tokens inside a packet are test tokens with no value. The project
relayer pays test-net gas for creating and opening packets; it never holds a sender's tokens and never trades.

## What is in scope

- The contracts in `contracts/src` and the deployment listed in `config/sepolia.json`.
- The server in `apps/api` (gas relay, packet reads, packet art, `/api/stats`) and the web app at https://sampul.sasateguh.com.
- The opening key carried after `#k=` in a packet link: it must never reach the server, logs or the Bankr skill.
- The scripts in `scripts/` and the deploy files in `deploy/`.

Third-party services the app reads (the public Base Sepolia RPC, block explorers) are out of scope; please report problems
with them to their owners.

## Supported versions

Only the `main` branch and the deploy tag recorded in `deploy/CURRENT_TAG` are supported. The packet contract cannot be
upgraded: a fix ships as a new deployment, and `config/sepolia.json` then points to the new address.

## How to report

Please report privately and do not put details in a public issue.

1. Use **Report a vulnerability** under this repository's Security tab (GitHub private vulnerability reporting).
2. If that button is not shown, open an issue titled `Security contact` with no details. The maintainer will reply with
   a private channel.

Include the affected file or route, the steps to reproduce and what an attacker gains. Expect a first reply within three
working days. Please give a reasonable time for a fix before any public disclosure.

## Safe testing

Test against a local anvil chain (`pnpm --filter api test:anvil`) or your own deployment on Base Sepolia. Do not load the live relay
beyond the hourly limits in `config/app.json`, and do not create or open packets on the live site to inflate its counts.
