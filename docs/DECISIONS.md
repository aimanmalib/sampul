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

## D4 — Packet contract model (9 Dec 2026)

- **One ERC-721, two kinds of token.** `SampulPacket` mints a *packet* token to the creator when a packet is made and a *keepsake*
  token to each recipient who opens it (`keepsakeOf(id)` names the packet). Both share one increasing id counter, so ids are never
  reused. `tokenURI` is `baseURI + id`; the server draws the art from `config/designs.json`. The design index is not checked on chain
  so new designs need no new contract; the server falls back to a default for an unknown index.
- **Equal shares only.** Every slot pays `amountPerSlot`; there is no random split. After expiry anyone may trigger the return of the
  unopened slots, and the payment always goes to the creator. Before expiry the creator may take a packet back only while nobody has
  opened it.
- **Sealed until a moment.** `sealedUntil` blocks opening until that second; `expiresAt` must leave an open window between the min and
  max expiry after the seal. Seal length, expiry window, slots, packet total and greeting length come from `config/app.json`
  (`limits`) through the deploy script into the constructor; they are fixed per deployment.
- **Link key.** The share link carries a random key (`claimSigner`). It signs `Claim{packetId, recipient}`, so a leaked opening
  cannot be replayed for another wallet. The recipient's wallet signs `Open{packetId, deadline}`, and the creator signs
  `Create{…}` / `Reclaim{…}` (EIP-712, domain `Sampul` v`1`). Signatures are checked with OpenZeppelin `SignatureChecker`, so
  deployed smart wallets (ERC-1271) work as well as plain keys. Undeployed smart wallets (ERC-6492) are not supported yet.
- **Gasless relay.** `createFor` / `claimFor` / `reclaimFor` let the project relayer pay gas while every event still records the
  user's own address. The greeting is in calldata and in `PacketCreated` (public on chain); only its hash is signed.
- **Share tokens.** On test net the constructor deploys one `TestShare` per entry in `config/stocks.json`; only the packet contract
  can mint them, and it mints exactly what a packet holds. The escrow path (pull an existing ERC-20 with `transferFrom`, refuse
  fee-on-transfer under-funding) is in the code and tested for a later mainnet version, but the test-net deployment allows no escrow
  token. The allowed list is fixed at construction.
- **Admin.** The owner (the relayer) can only change the metadata base URI and pause *creation*. Opening and reclaiming keep working
  while paused, and no function lets the owner move tokens held for packets. No `payable`, `selfdestruct` or `delegatecall`.
- **Tests:** 42 Forge tests (unit, revert cases, four fuzz properties, EIP-712 digest checked against `vm.eip712HashStruct`, deploy
  script against the real config); line coverage of `contracts/src` 119 of 119.
- Way back: a new deployment with a new address in `config/sepolia.json`; old packets stay readable on the old address.
