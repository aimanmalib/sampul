# Decisions

One record per decision. A later record that replaces an earlier one says `Replaces: D<n>`; earlier records are not edited.

## D1 — Name, concept and scope (9 Dec 2026)

- **Name:** Sampul (Malay for envelope; the festive money packet). Live host `sampul.sasateguh.com`.
- **Concept:** giftable stock collectibles. A sender fills a packet with stock tokens, picks a festive design and a greeting, and shares
  it as a link. Three things set it apart from other gift-link projects in the track:
  1. **Sealed until a moment**: a packet cannot be opened before `sealedUntil`, so a family or group opens it together.
  2. **Local festive series and an album**: Hari Raya, Chinese New Year, Deepavali, Christmas, birthday, graduation; each opened packet
     stays as a keepsake NFT in the recipient's album.
  3. **Equal shares only**: no random split, so there is no element of chance.
  It is bilingual (Malay and English) from the first commit.
- **Network:** Base Sepolia (testnet) with test share tokens that have no value. Mainnet, real stock tokens, trading, swaps and prices
  are out of scope.
- **No database, no third-party analytics:** the chain is the record; stats are counted from contract events and leave out the
  project's own wallets (`config/project-wallets.json`), which are listed next to the numbers.
- **Gas paid by a project relayer**; users still sign every packet and every opening themselves, so each action is tied to the user's
  address on chain.

## D2 — Repository layout and toolchain (9 Dec 2026)

- pnpm workspace: `apps/api`, `apps/web`, `contracts`. Node 22, strict TypeScript, ESLint, Vitest.
- Foundry with **OpenZeppelin 5 and forge-std as npm packages** remapped from `contracts/node_modules` (no git submodules), so one
  `pnpm install` brings every dependency, pinned in `pnpm-lock.yaml`.
- Every value that may change lives in `config/*.json` and is checked by `apps/api/src/config.ts` (shape, ranges, both languages,
  unique on-chain design indexes, test tokens marked `t…` and named "no value"). Code reads config; it does not keep values.
- Words users see live in `apps/web/src/i18n/{ms,en}.json` with identical keys and placeholders (tested).
- The web app gets its first page together with its visual direction (chosen from mockups); until then `apps/web` holds only the
  language files and their loader, and the gate skips the web build.
- Heavy checks (`scripts/gerbang-ujian.sh`) run on Depot CI, not on the shared host. A runner that collects zero tests fails the gate.
- Way back: the scaffold has no runtime yet; reverting the commit removes it cleanly.

## D3 — Relayer wallet, builder code and project-wallet exclusion (9 Dec 2026)

- One project wallet, the **relayer** `0xd727d5a7ddb28102D02482feC332FD1e760afb6F`, pays gas for relayed transactions, deploys the
  contracts and sends the labelled demo packets. Its key lives outside the repository (`~/.config/sampul/keys/`, mode 0600) and is read
  at run time only; it is never printed, logged, committed or copied into an image. It holds only Base Sepolia test ETH.
- Builder code `bc_nmi2r86g` was registered for that wallet with `POST https://api.base.dev/v1/agents/builder-codes` (no account,
  same wallet always returns the same code). Every relayed transaction carries it as an ERC-8021 calldata suffix. It is Sampul's own
  code; no other project's code is reused.
- `config/project-wallets.json` lists the relayer, and loading the config now fails when `app.json` names a relayer that this list
  leaves out, so `/api/stats` can never count the project's own wallet as a user (Rules §13).
- The track link for the event entry is recorded together with the repository registration at submission time, not now: the entry
  tool only links a project folder that is already a registered entry repository, and that registration waits until the README and
  history checks pass.
- Way back: a new relayer means a new key file, a new code from the same endpoint, and the two config values replaced; the old wallet
  stays listed in `project-wallets.json` so it is still excluded.
