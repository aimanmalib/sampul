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

## D5 — Server: relay, reads, stats and art (9 Dec 2026)

- **Plain `node:http` + viem, no framework and no database.** One small server (`apps/api`) answers `/api/health`, `/api/config`
  (public config for the web app: limits, designs, test stocks with their addresses), `/api/stats`, `/api/packet/:id`,
  `/meta/:id` (ERC-721 metadata, the contract's `tokenURI`), `/art/:id.svg`, `POST /api/relay/create|claim`, and the built web
  app with a fallback to `index.html` for client routes. HTML is sent `no-cache, no-transform`; hashed assets are immutable.
- **Chain is the only store (KP3).** An in-memory index reads `PacketCreated` / `PacketOpened` / `PacketReclaimed` logs from
  `config/sepolia.json deployBlock` in chunks of `chain.getLogsChunkBlocks`, at most once per `statsCacheSeconds` (stats) or
  `packetCacheSeconds` (packet pages); live packet state comes from `packet(id)`. The block number is read uncached (viem caches
  it for a few seconds by default, which hid new events; regression test in `chain-index.test.ts`).
- **Honest counts.** `/api/stats` counts distinct sender and recipient wallets, packets and openings; a packet created by any wallet in
  `config/project-wallets.json` is a demo packet, and its openings, and any opening by a project wallet, are left out and shown
  separately under `demo`. The excluded wallets are listed in every answer.
- **Relay.** Requests are checked against `config/app.json limits` (slots, amount per slot in whole tokens, packet total, greeting
  bytes and hash, seal and expiry window, signature deadline) and the deployed test shares before any RPC call; then the user's
  EIP-712 signature is checked with `verifyTypedData` (plain keys and deployed smart wallets), the call is simulated, and it is
  sent from the relayer through one serial nonce queue with the ERC-8021 builder-code suffix. Contract refusals come back as
  snake_case codes (`already_opened`, `still_sealed`, …) for the language files. Per-IP and per-wallet hourly limits come from
  `config/app.json relay`; behind the host proxy (`SAMPUL_TRUST_PROXY=1`) the client IP is the Cloudflare header, then `X-Real-IP`.
- **Before deployment.** Without `config/sepolia.json` the chain routes answer 503 `not_deployed`; without
  `SAMPUL_RELAYER_KEY_FILE` the relay answers 503 `relay_off`. The site and config routes keep working. The key file is read once at
  start, checked against `config/app.json relayer`, and never logged.
- **Art.** One parametrised SVG (envelope, flap closed for a packet and folded back for a keepsake, seal, amount, test-share symbol,
  design name) coloured from `config/designs.json`; all text is escaped and the SVG is sent with `default-src 'none'`.
- **Build.** The server is compiled with `tsc` (`pnpm --filter api build`, `node dist/main.js`). `tsx` was tried and dropped: its
  `esbuild` install script is refused by the lockfile build policy on CI.
- **Tests:** 66 offline unit tests (input rules read from config, stats, chunked log reading, art, routes, static path traversal, key
  file) and 7 chain tests on a local anvil against the compiled contract (relay create with builder suffix, claim, named contract
  errors, forged creator signature, packet read, art and metadata for packets and keepsakes, demo packet excluded from stats).
- Way back: the server holds no state, so a redeploy of the previous image restores it (`deploy/deploy.sh --rollback`, S6).

## D6 — Base Sepolia deployment (S2), 9 Dec 2026

- **Funding.** The faucets reachable without the owner (Superchain, Google Cloud) either refused or only paid Ethereum Sepolia. The
  relayer (a project test wallet) bridged 0.04 test ETH from Ethereum Sepolia through the Base Sepolia `L1StandardBridge`
  (`config/funding.json`, checked on chain: `OTHER_BRIDGE()` = `0x4200…0010`). L1 tx
  `0xd731e42c8b442859f0bdcbd21c6694d58c2fee45582c1781ce090747f029cc60`; the deposit arrived on Base Sepolia within ~5 minutes.
- **Deploy tool.** `apps/api/src/sepolia-cli.ts` (`status | bridge | deploy | demo`) sends the creation transaction itself so the
  ERC-8021 builder-code suffix rides on it (`forge script` cannot append calldata — same reason as Pegang). Constructor arguments
  come from `chain-deploy.ts constructorArgs`, which the anvil test now also uses, so the test and the real deploy cannot drift.
  `deploy` refuses to run twice (existing `config/sepolia.json`).
- **Result.** SampulPacket `0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5`, block 69509807, tx
  `0x4614af061a4278dc7c86ee80c99905f8a1d23b5d688e51c8f58b0832700a5dd3`, nine TestShares. Sourcify: all ten contracts `exact_match`
  on runtime bytecode. The creation-bytecode match is absent because of the builder-code suffix after the constructor arguments;
  that is expected and harmless.
- **Demo packet.** Packet #1 was relayed through the real API (`/api/relay/create`) by the relayer, a listed project wallet, so
  `/api/stats` counts it under `demo` only. Its link private key was discarded at creation, so nobody (including us) can open it.
- **RPC order.** `sepolia.base.org` now caps `eth_getLogs` at 200 blocks (HTTP 413, measured 9 Dec). `config/app.json rpc` puts
  publicnode and Tenderly first (both served 10 000-block ranges) and keeps `sepolia.base.org` as the last fallback.
- Way back: the contracts are immutable; a new deploy means deleting `config/sepolia.json` and running `deploy` again (old
  packets stay readable on chain at the old address).

## D7 — Look direction first: three static mockups (S4, 9 Dec 2026)

- The first UI slice does not build the app. Three static HTML mockups in `docs/rupa/` (A Malam Meterai, B Meja Sampul,
  C Kampung Piksel) use the real data (six designs from `config/designs.json`, contract `0xBE82…5BA5`, deploy block, demo
  packet #1, honest count 0) in BM with an EN switch. `docs/rupa/bersama.js` is a static snapshot of the designs for the
  mockups only; the app will read `/api/config`.
- Each passes the owner taste check (`rupa citarasa semak`, no findings) and has no horizontal overflow on WebKit at 1440,
  iPhone 13 and 320 px. The owner picks one letter; silence = **C** (album as product proof, lit windows as the
  "opened together" world). `docs/DESIGN.md` holds the shared rules now and the chosen world after the pick.
- `eslint.config.js` lints `docs/rupa/**/*.js` as browser scripts (narrow file glob, no rule switched off).
- Way back: the mockups are inert files under `docs/`; deleting `docs/rupa/` removes them with no effect on the app.

## D8 — Web app in direction C: make, open, album (S4, 9 Dec 2026)

- **Direction C (Kampung Piksel) is the committed world.** The pick came by the default rule on 9 Dec (C, recorded in the
  hackathon taste board); the owner may still change the letter before hand-in. `docs/DESIGN.md` now holds C only; the other
  two directions are in `docs/arkib/DESIGN-arah-9dis.md`.
- **Stack:** Vite 8 + React 19, `@wagmi/core` + `@wagmi/connectors` (window.ethereum, EIP-6963 wallets, Coinbase Wallet SDK),
  viem; Figtree and Geist Mono self-hosted through `@fontsource`. A small history router (`/`, `/buat`, `/p/:id`, `/w/:addr`)
  — no router package for four routes. The server serves `apps/web/dist`.
- **The wallet only signs.** The page asks for EIP-712 signatures (Create, Open) and the server relays them; there is no
  transaction from the user's wallet and no gas prompt. Wrong network = switch before signing (the domain carries chainId).
- **Link key.** Made in the browser with `generatePrivateKey`; only its address goes on chain as `claimSigner`. The key rides in
  the URL fragment `#k=` (never sent to a server) and signs `Claim{packetId, recipient}` on the opener's device. The done
  screen says plainly that the link is the key and is stored nowhere.
- **One type definition for both sides.** The web app imports the server's response types and EIP-712 definitions
  (type-only, erased at build) instead of re-declaring them.
- **New read: `GET /api/wallet/:address`** — the album from the event index (sent packets with their opening count, keepsakes
  newest first, demo packets flagged); `/api/config` now also returns the first RPC URL for the wallet's chain entry.
- **The kampung is data on `/p/:id`:** one window per share, lit per opening read from the chain. Canvas only (no CSS
  filters, WebKit-safe); reduced motion draws one still frame.
- **Browser tests** (`e2e/`, Playwright 1.65.1, run in the Depot gate): WebKit iPhone 13, WebKit 320 px and Chromium 1440 drive
  the built app against a fake API that verifies every signature with the contract's EIP-712 definitions (creator over
  Create, link key over Claim, recipient over Open), with an injected test wallet. Flow: make → open from a second wallet
  with the shared link → keepsake in the album; a sealed packet counts down and offers no open button; no horizontal
  overflow on any screen, including after scrolling and in English.
- Way back: the app is static files; reverting this commit removes it and the server keeps answering the API.

## D9 — Home page, wall, stats page, link preview (S5, 9 Dec 2026)

- **Home `/` = Persuade, in world C.** Under the kampung and title: the live count (packets sent, shares opened, distinct
  wallets) straight from `/api/stats`, hidden when the chain cannot be read rather than showing an unmeasured zero; how a
  packet travels drawn with the real packet art (sealed → ready → open with its share card); the six festive designs; the
  wall; the questions (native `<details>`); the disclaimer stays in the footer of every page.
- **Product in a phone frame = the live demo packet.** The frame holds an `<iframe>` of `/p/<home.showcasePacketId>` (the demo
  packet sent by the project wallet, labelled demo on its own page) — real data, not a picture. `config/app.json home`
  holds the id (`null` hides the frame) and `wallSize`. S6 must allow `frame-ancestors 'self'` in its CSP.
- **New read: `GET /api/wall`** — the newest openings (at most `home.wallSize`), each with the packet, opener, design,
  amount and a demo flag (demo packet or project-wallet opener). Demo openings are labelled on the wall, never counted.
  `/api/config` also returns `deployBlock` and the `home` settings.
- **`/stats`** — the five counts, the demo items left out, every excluded project wallet with an explorer link, and what a
  reader needs to recount (contract, deploy block, last block read). Linked from the home count and the footer, not the
  header (four items do not fit the 320 px header).
- **Link preview without a browser.** `scripts/og-card.mjs` draws the 1200×630 card and the 180×180 home-screen icon in the
  kampung's own pixels with a small PNG encoder over `node:zlib` (no Playwright, no image tools; 8 KB). A test checks the
  committed files are byte-equal to the generator and under 300 KB. `index.html` meta (title, description, absolute
  `og:image`) is filled at build from `config/app.json url` and `ms.json meta`, so no URL or text is written in HTML.
  `robots.txt` allows every crawler, so WhatsApp/Facebook/X previews work.
- **Browser tests:** `e2e/home.spec.ts` (WebKit iPhone 13, WebKit 320, Chromium 1440): count, steps, phone frame source,
  designs, wall order, a question opens, English, `/stats` numbers, the empty wall; no sideways overflow before and after
  scrolling. Test timeout raised to 120 s: the home page loads the app a second time inside the frame.
- Way back: revert this commit; `/api/wall` and the home sections go, the S4 pages are untouched.

## D10 — Review fixes on S5: wallet roles in both languages, phone frame fade (S5r, 9 Dec 2026)

- **`/stats` names each excluded wallet by `role`**, through `stats.role.<role>` in `ms.json` / `en.json`. The config's
  `label` stays as an internal English note and is never shown. `tests/i18n.test.ts` fails when a role in
  `config/project-wallets.json` has no text in either language; `e2e/home.spec.ts` checks the Malay and English role text
  on `/stats` and that the English note does not appear in Malay.
- **Phone frame:** the live packet page is taller than the screen, so its title fell exactly on the bezel and looked
  broken. A static gradient (`.phone-screen::after`, theme `--bg`, no animation, no blur) now ends the screen softly over
  its lower 30 %. Scaling the page further was rejected: the packet would shrink below a readable size at 320 px.
- Way back: revert this commit.

## D11 — Live deploy: one container, CSP from config, rollback holder, uptime watch (S6, 9 Dec 2026)

- **One image, one container `sampul-app`** (`Dockerfile`: node 22 alpine, multi-stage, user `node`). The build stage
  installs only `api` and `web` (`pnpm install --filter`): the contract toolchain (forge-std from GitHub) is not needed to
  serve the site. Images are built from a clean `git archive` of HEAD through `BUILD_CMD` (the host's remote builder).
- **The relayer key is mounted read-only** at `/run/sampul/relayer.json` from the file named in `deploy/hos.env`; it is
  never copied into the image, printed or logged. No key file = the relay answers 503 `relay_off`, the site still runs.
- **Content-Security-Policy lives in `config/app.json csp`**, sent on HTML answers only; every `rpc[]` origin is added to
  `connect-src` at start (`apps/api/src/csp.ts`), so changing an RPC needs no code change. `frame-src` / `frame-ancestors
  'self'` keep the live packet inside the home page's phone frame working; `font-src` allows `data:` because the web build
  inlines small font files — the first live run of `scripts/smoke-live.mjs` caught the browser refusing them.
- **Host name from `config/app.json url`**, not from `hos.env` (one place). The proxy route is a file in the proxy's
  dynamic folder (`deploy/traefik.yaml.tmpl`), with HTML compressed by the proxy because the CDN is told `no-transform`.
- **Rollback:** the image the replaced container ran is kept in a stopped `sampul-undur` container (`--network none`);
  `deploy.sh --rollback` runs it again. Only this project's images are removed, keeping the current and previous tags.
- **Uptime:** `deploy/uptime.sh` every 5 minutes (cron `# SAMPUL-UPTIME`): two failed checks in a row = one warning,
  recovery = one note, each at most once per UTC day.
- Way back: `deploy/deploy.sh --rollback`; to take the site off, remove the route file and the container.

## D12 — Health and stats field names (S6r, 9 Dec 2026)

- **`/api/health` answers `"status": "ok"`** next to the existing `ok: true` (the deploy and uptime scripts still read
  `ok`); **`/api/stats` names the project-wallet list `excludedWallets`** (was `excluded`). Both are the names the
  project's live check reads; the web page, tests and e2e fake API follow the new name.
- Way back: `deploy/deploy.sh --rollback` returns the previous image with the old names.

## D13 — Submission material, read-only Bankr skill, missing packet = 404 (S7, 9 Dec 2026)

- **README in both languages is the judge's page:** logo, live link, real screenshots from the live site (`docs/img/`, copied
  from the S6 live browser check), how a packet works, a "How Sampul differs" table against Stockings, Many Happy Returns and
  Pocket Stocks built only from what their pages said on 9 Dec 2026 ("not stated" where a page said nothing), contracts,
  how to recount `/api/stats` from events, limits, tests, licence, and the house "Work with Sasa Teguh" card.
- **Bankr skill (`content/bankr/sampul/`)** in the catalog format (SKILL.md front matter, `catalog.json` schemaVersion 1,
  `logo.svg` = the site mark). It names only the public GET routes (`/api/packet/<id>`, `/api/wallet/<address>`, `/api/wall`,
  `/api/stats`); it never names the relay, never asks for or repeats the `#k=` link key. `tests/bankr-skill.test.ts` reads
  the server's route table, so a route renamed in the server fails the skill test. `content/bankr/PR.md` + `README-row.md`
  are the text for the single catalog PR (S7b), with no trailer.
- **Missing packet = 404, not 502.** The contract reverts `UnknownPacket` for an id it never issued; the server mapped every
  read failure to 502 `chain_error`, so the live site answered 502 for `/api/packet/999`. `Packets.live` now treats that one
  revert as "no packet" (null → 404) and rethrows everything else; `apps/api/test/packets.test.ts` is red on the old code.
- **Submission form (`docs/hantar/BORANG.md`)** follows the real form fields read 9 Dec; Final Partner = Bankr (KP9: no coin);
  counts, post links and the owner's personal details stay as `{braces}` filled on submission day, never stored here.
- **gilap warnings accepted:** `komuniti` (CONTRIBUTING/CODE_OF_CONDUCT/CHANGELOG/.github are outside this project's file
  scope; Pegang, the main entry repo, carries the same warning) and `deskripsi` (the D148 public door writes the GitHub
  description itself through `gilap meta --tulis`). No ✗.
- **Demo video split out (S7v):** the video is its own slice so the written material and the repo registration land first.
- Way back: `git revert` of the S7 commits; the 404 change is one `try/catch` in `apps/api/src/packets.ts`.

## D14 — gilap community files and repo description (S7 fix, 9 Dec 2026)

Menindih: D13 (bullet "gilap warnings accepted").

- The S7 review refused the "warnings accepted" note: the plan requires `gilap readme --profil kod` at ⚠0 before the repo
  is registered, and `SECURITY.md` and `CHANGELOG.md` are inside this project's file scope. Both are now in the repo
  (`SECURITY.md` = scope, private reporting, safe testing on anvil or Base Sepolia; `CHANGELOG.md` = dated summary that
  points to BUILD-LOG and DECISIONS, no invented version numbers).
- Repo description comes from `package.json` `description` (gilap meta reads manifests first; the README's first sentence is
  a numbers line, not a definition) and is written with `gilap meta --repo aimanmalib/sampul --tulis`.
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `.github/` templates are outside `skop.txt`; the builder does not edit the
  scope file. A scope job is raised for the planner; until it lands the `komuniti` warning stays and S7 is not marked done.
- The repo was registered with `repo-lain` before ⚠0 (D13). It is left registered: removing it is not one of the hackathon
  commands this project may run, and the planner decides with the scope job.
- Way back: `git revert` of this commit.

## D15 — community files; S7 condition kept at ⚠0 (S7 fix, 10 Dec 2026)

Menindih: D14 (bullets "outside `skop.txt`" and "repo left registered").

- Planner decision #6939 (option a): the S7 condition `gilap readme --profil kod` ⚠0 stays as written; the scope file now
  allows `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md`.
- Added: `CONTRIBUTING.md` (setup, the gate command, testnet-only rule, no keys), `CODE_OF_CONDUCT.md` (Contributor Covenant
  2.1 summary with a link to the full text; reports go privately through the Security tab), issue forms `bug.yml` +
  `idea.yml` + `config.yml` (security link to private advisories; the bug form warns never to paste a `#k=` link), and a
  pull request checklist. Result: `gilap readme --profil kod ~/sampul` = `LULUS ⚠0`.
- `repo-lain` stays registered (planner, measured 10 Dec): the D148 public door only needs `gilap readme` rc 0, which held
  before (⚠1) and holds now (⚠0); removing the registration is not a command this project runs.
- Way back: `git revert` of this commit (the warning returns as ⚠1 komuniti).

## D16 — Submission form text follows the reviewed wording; no private repo links (10 Dec 2026, S9a)

- `docs/hantar/BORANG.md`: One liner, Project Details, Core metrics and Support needed now carry the reviewed submission text
  (planner #6977, round 4 review, Langkah 6 Sampul) word for word. Metrics are filled with today's `/api/stats` reading
  (0 packets, 0 openings, 0 wallets from real wallets; 2 demo packets from the project wallet, shown apart); on submission
  day only changed numbers and the date are replaced.
- The repo is private until the submission gate opens it, so the three links to it (socials, test token list, repo field)
  were removed: test tokens point to `https://sampul.sasateguh.com/api/config`, the "Github Repo / technical docs link" field
  takes the verified source on Sourcify. A repo link is allowed only when `gh repo view` reports PUBLIC at fill time.
- Guard: `scripts/semak-borang.mjs` (live visibility via `gh`; `--teks <file>` compares pasted fields with the reviewed text)
  and `tests/borang.test.ts` (offline; a planted repo link turns it red). The old form gave 3 link problems and 3 wording
  differences under the checker.
- Final Partner stays Bankr: the coin task `k-65fb458c` is still open (K1 condition rc 1, 10 Dec 15:53 UTC).
- Way back: `git revert` of this commit.

## D17 — A "Judges in 2 minutes" path and a two-page judge pack (10 Dec 2026, S9b)

- `README.md` and `README.ms.md` carry a "Judges in 2 minutes" / "Juri dalam 2 minit" section within the first 60 lines: the
  problem in one sentence, the gasless `/buat` path, the contract with its Sourcify match, the `/api/stats` reading of
  10 Dec 2026 16:04 UTC (0 real senders, recipients and packets; 2 demo packets left out), what was built during the Quest,
  and the testnet limits. The header link row (first 25 lines) links the section and the PDF.
- `docs/judge-pack.pdf` (A4, two pages, English) is printed by `scripts/judge-pack.mjs` from `docs/judge-pack/judge-pack.html`.
  The template holds the text only; the script fills the counts from live `/api/stats`, the contract and block from
  `config/sepolia.json`, the site from `config/app.json`, the Foundry test count from `contracts/test`, and the first commit
  from git. Rerun it (through the browser queue) whenever the counts or the screenshots change.
- No video line yet: there is no public Sampul video URL (`~/.local/share/pegang/j4/youtube.json` holds none for Sampul).
  The "▶︎ Demo video (N s)" line is added by S9e from that file, never typed by hand.
- `README.ms.md`: a blocked Malay phrase became "sumber kontrak" / "sumbernya" (the public-text checker blocks that phrase).
- Guard: `tests/judge-pack.test.ts` (section position, contract address, PDF link and page count, placeholders only).
- Way back: `git revert` of this commit.

## D18 — Narrated demo video v1, 75 s, built from live captures (10 Dec 2026, S9c)

- A composed film, not a screen recording: `scripts/video/` with the host kit `vp` (the same method as Pegang's demo video).
  Every frame is a function of time over real captures of the live site, so a render is the same on any host load.
- What it shows: the home page, `/buat` filled in the browser and NOT sent (labelled on screen), the project's demo packet #1
  on an iPhone 13 (WebKit) with the keepsake art read from its token URI, that packet's transaction on Blockscout with the
  input read from `https://sepolia.base.org` (ends with the ERC-8021 builder code), `/stats`, the README "How Sampul differs"
  table as a card (read from `README.md` at capture time, including the line that Stockings moves real shares today), and an
  end card with the limits, the no-endorsement line and the counts read that day.
- No packet was made, opened or relayed for the video: the capture aborts every non-GET request and refuses any packet that is
  not a demo packet from a wallet in `config/project-wallets.json`. No opening exists on chain, so the opening is narrated and the
  keepsake design is shown from the token URI; the video does not show a fake opening.
- Narration: English, 200 words, the owner's voice (the same voice as Pegang's video), no label on screen,
  per the owner's rule D366 for public text. Three lines were rewritten once because the transcription did not match ("gas" heard as
  "guest", "Economies track"); the final transcription is in `evidence/video-v1.md`.
- Loudness -16.5 LUFS target (entry standard -16 to -17), true peak under -2 dBTP, `scripts/video/finish.sh`.
- The MP4s are in the owner file drop (`sampul-demo-v1-final.mp4` with music, `-final-tanpa-muzik.mp4` without), not in git.
- Guard: `tests/video.test.ts` (60 to 90 s, 1920x1080, at most 200 words, scenes back to back, every line voiced and subtitled,
  limits and no-endorsement text, no banned words, capture is read-only and demo-only).
- Way back: `git revert` of this commit; the MP4s can be deleted from the file drop.

## D19 — Submission post on X queued with the demo video; every post source checked for length and tags (10 Dec 2026, S9d)

- The submission post is queued in the hand lane as soon as the video exists (10 Dec), not on submission day, so the form can
  carry its link with time to spare. The builder writes the text and the item; the hand lane posts from @aimanmalib_. The builder
  does not post.
- Text: version B of `docs/hantar/POS-HANTAR.md` in `docs/hantar/pos-hantar.md`, because `/api/stats` reported 0 real senders on
  10 Dec (the demo packets from the project wallet are excluded) and the post must not claim usage it does not have.
- Video: the version without music, attached directly, so the post needs no music credit (the music is CC BY 4.0).
- Measured problem fixed: the two daily post sources were over the X limit (287 and 293 weighted characters, links count 23).
  Both were shortened without changing any fact. Guard: `tests/x-posts.test.ts` (one text block per source, X weighted length
  at most 280, only @buildonbase tagged, #StocksMaxxing, Base Sepolia named, no AI, incentive, trading, mainnet or backing wording;
  red on the old texts).
- Way back: `git revert` of this commit; the hand-lane item is set to `dilangkau` before it runs.

## D20 — Bankr catalog pull request opened from the owner's fork; its link is in the form and the README (10 Dec 2026, S7b)

- One pull request, BankrBot/skills#919 (`aimanmalib:add-sampul`, 4 files: `sampul/SKILL.md`, `sampul/catalog.json`,
  `sampul/logo.svg`, one README row placed after the last table row). The files are copied unchanged from `content/bankr/`; the
  body is `content/bankr/PR.md` without its title line. Commit author is the GitHub noreply address of `aimanmalib`, with no
  trailer (catalog CLAUDE.md, D366); the contribution check (`gilap sumbang --periksa`) passed before the push.
- Before the PR, every route the skill names was called on the live site and answered 200 (`/api/packet/1`, `/api/wall`,
  `/api/stats`, `/api/wallet/<address>`).
- Idempotent: an intent file outside the repo records the branch and the PR link; a rerun lists PRs by `aimanmalib` first and
  only records the link when `add-sampul` already has one.
- Guard: `tests/borang.test.ts` checks the form has no `{bankr_pr_url}` placeholder left and links the same BankrBot/skills
  pull request as the README (red on the old form text).
- Final Partner stays "Bankr" (KP9 #6862) unless the owner launches a coin. If maintainers ask for changes before 12 Dec, they
  are made on the same branch. A closed PR keeps "Bankr" with the skill in this repository.
- Way back: `git revert` of this commit; the pull request can be closed from GitHub by the owner.

## D21 — The Malay README carries the Bankr pull request and the same test table as the English one (10 Dec 2026, S7b fix)

- Review of S7b found `README.ms.md` behind `README.md`: no link to BankrBot/skills#919 and the test table still on an older gate
  run and count. Both now link the same pull request and quote the same gate run (`bj89s040sx`) and counts.
- Guard: `tests/borang.test.ts` checks that `README.ms.md` links the same pull request as the form, and that the "Tests" and "Ujian"
  sections name the same gate run and the same leading count on every row (red when either README falls behind).
- The new test raises the repository checks from 60 to 61; the counts are read from the Depot log of run `bj89s040sx`.

## D22 — No Sampul coin from the project; the Feel.cash launch stays the owner's call, and the advice is not to launch (10 Dec 2026, S9g)

- A launch kit for a stock-paired Sampul coin on Feel.cash was prepared for the owner outside this repository (name, ticker,
  1:1 image from `apps/web/public/apple-touch-icon.png`, AAPLc pairing, the launch steps and costs read from docs.feel.cash).
  The project signs nothing: a launch is the owner's own wallet and money.
- Checks in the kit, each with its source: (a) the quest FAQ says "Any teams that have previously launched tokens are not eligible
  by default"; the owner wallets on record have no contract creation on Base or Ethereum (nonces 0, 3 and 0 on Base; the three Base
  transactions are a swap and two transfers). (b) The submission form says "Any projects that enable trading for U.S. users are not
  in scope"; the Feel.cash terms exclude U.S. residents only from Trader Prizes and one campaign, not from trading coins, so a coin
  would be tradable by U.S. users. (c) Malaysia's 2019 prescription order makes a traded token with expected returns a security,
  and the SC Guidelines on Digital Assets allow an offering only through a registered IEO platform.
- Advice: do not launch. Unless the owner launches before Fri 11 Dec 23:59 MYT, the form keeps Final Partner "Bankr" (D20) and
  the token field "N/A". Nothing in this repository changes either way until a coin address exists.
- Way back: if the owner launches, the coin address goes into the form and README in a new decision that overrides this one.

## D23 — Post links come from the posting records, never typed by hand (10 Dec 2026, S9e)

- The posts about Sampul are made outside this repository (the progress post of 10 Dec and the submission post with the 75-second
  demo video). `scripts/salin-url.mjs` reads the posting records on the build host and writes `docs/hantar/posts.json`, then
  renders from it: the "Build in public" list in both READMEs (between `posts:start` / `posts:end` markers) and the form fields
  "X submission post" and "Top 3 Build in Public progress posts". `--semak` exits 1 when the repo is behind the records.
- `tests/posts.test.ts` (offline, runs on CI without the records) fails when any X, YouTube or Loom link in the READMEs, the form
  text or the build log is not in `posts.json`, or when a rendered block differs from what the record renders.
- The form takes the first progress posts and then the submission post, up to three. On 10 Dec only two posts exist, so the field
  has two lines; the 11 Dec progress post is added by running the script again when it is published.
- No YouTube video exists for Sampul yet; the README header's play link opens the submission post, which carries the video.
- Way back: delete the markers and the script; the form fields go back to placeholders filled by hand.

## D24 — The 11 Dec progress post joins the lists by re-running the copy script (11 Dec 2026, S9e2)

- The second progress post about Sampul (11 Dec, 02:18 UTC) is now in the posting records, so `node scripts/salin-url.mjs` was run
  again. It added the post to `docs/hantar/posts.json`, to the "Build in public" list in both READMEs and to the form's "Top 3"
  field, which now has three lines: the two progress posts, then the submission post with the demo video.
- Nothing was typed by hand; `--semak` exits 0 afterwards and `tests/posts.test.ts` still refuses any link outside the records.
- No YouTube video exists for Sampul yet, so the README header link still opens the submission post (S10a changes it).
- Way back: revert this commit; the lists go back to two posts.

## D25 — The README header's demo link is rendered from the records too (11 Dec 2026, S10a)

- The header link (first 25 lines of both READMEs) was the last post link typed by hand. It now sits in an inline block
  (`<!-- video:start … -->`) that `scripts/salin-url.mjs` rewrites with the lists, from `docs/hantar/posts.json`.
- Choice: the newest YouTube record (`youtube.json` key `sampul`, written by the hand lane) wins; until it exists the link opens
  the submission post on X that carries the 75-second video, labelled "on X". The label always carries the length in seconds.
- Measured 11 Dec 12:50 UTC: the YouTube record for Sampul is still empty (the upload task is waiting in the hand lane), so the
  header keeps the X post. Re-running the script once the record lands swaps the link with no other edit (PELAN row S10a2).
- `tests/posts.test.ts` checks the header link equals the record's choice, that a YouTube record replaces the X link, and that a
  header link not in the record is caught and overwritten.
- Way back: revert this commit; the header goes back to the typed X link.

## D26 — Traction is read by a script into a dated record and the form (11 Dec 2026, S10b)

- `scripts/traction.mjs` reads `/api/stats` and the time of its `syncedTo` block, refuses an answer that does not list every
  wallet in `config/project-wallets.json` as excluded, then writes `evidence/traction-<YYYYMMDD>.md` and the "Core metrics and
  analytics source" block of `docs/hantar/BORANG.md`. `--semak` compares the counts only (the dated first line moves every block).
- `apps/api/test/stats.test.ts` now drives every configured project wallet through sending and opening (both address cases)
  and expects zero real counts; a sabotaged counter that drops the exclusion must make that check fail.
- No outreach, reward or request for use is part of this step (quest rules §13, juri round 5 #11). Reach stays with the
  posts and the shared message already made by the posting lane. The honest reading is 0 real wallets; it is shown as 0.
- S10c re-runs the script on 12 Dec before the form text is frozen.

## D27 — The header demo link moves to YouTube from the record (11 Dec 2026, S10a2)

- The YouTube record for Sampul arrived (unlisted, 75 s). `node scripts/salin-url.mjs` alone rewrote the header link in
  `README.md` / `README.ms.md` and added a `video` entry to `docs/hantar/posts.json`; nothing was typed by hand.
- The form has no video field, so `docs/hantar/BORANG.md` keeps the submission post on X (the post carries the video).
- `tests/posts.test.ts` built its YouTube case on the committed record, which now holds a video; the case now starts from the
  X posts only, so it checks the fallback rule whatever the record holds (the old case failed on the new record).

## D28 — Form numbers read again on 12 Dec; Top 3 posts newest first (12 Dec 2026, S10c)

- `node scripts/traction.mjs` read `/api/stats` at 07:46 UTC (block 70,698,535): 0 packets, 0 openings and 0 wallets from outside
  the project, 2 demo packets left out. The counts did not move since 11 Dec, so only the time and block changed in the form's
  Core metrics, the README reading line and the new `evidence/traction-20261212.md`. The judge pack is not printed again: its
  numbers are the same.
- The form's "top 3 Build in Public" field now lists the newest progress posts first, and the submission post fills the last place
  only while fewer than three exist. The old rule took the oldest two and the submission post, so the 12 Dec post would never
  have reached the form. `tests/posts.test.ts` covers both cases; the old code fails it.
- Final Partner stays Bankr with Token N/A: neither coin record on the owner's list is closed with an address (checked 07:47 UTC).
- The reviewed texts of rounds 5 and 6 rewrite no Sampul form field, so One liner, Project Details and Support needed stay as
  checked in S9a (unchanged since `27dfbb0`).

## D29 — Open and make a packet without a wallet: a key kept by the phone (12 Dec 2026, S11a)

- **Why not a passkey smart wallet.** A first-time smart wallet has no code yet and signs with an ERC-6492 wrapper (factory,
  deploy call, inner signature, magic suffix `0x6492…6492`). `contracts/test/Erc6492.t.sol` shows the deployed contract refuses
  it in `claimFor` with `BadSignature` (OpenZeppelin `SignatureChecker.isValidSignatureNow` neither unwraps nor deploys), and that
  the same wallet opens once deployed. The relay's `verifyTypedData` would accept the wrapper, so the refusal would only show up
  on chain. The contract is not changed during the event (`contracts/src` untouched), so this path stays closed.
- **What we do instead.** `apps/web/src/device.ts`: the browser makes one private key (viem `generatePrivateKey`) on first use and
  keeps it in `localStorage` under `config/app.json` `device.storageKey`. Storage that throws (`SecurityError`,
  `QuotaExceededError`) or is missing falls back to memory for that visit. The key signs the same EIP-712 `Open` / `Create` as a
  wallet and goes through the same relay routes; the phone's address is the recipient or creator on chain. Nothing about the
  contract, the relay or the wallet path changed: the wallet button stays beside the new one ("Use my wallet").
- **Buttons.** Without a connected wallet the main button is "Open on this phone" / "Make one on this phone", the wallet button is
  the second, outlined one, and one sentence under them says the phone keeps its own key and the shares are test shares with no
  money value. The album at `/w` opens the phone's own album when no wallet is connected.
- **Limit.** `relay.perIpPerHour` 30 → 120 in `config/app.json`: a family on one home network opening the same packet must not hit
  the limit. Per-wallet limit unchanged.
- **Tests.** `tests/device.test.ts` (kept across a reload, memory fallback for both errors and no storage, signatures recover to
  the phone's address, one changed field fails); the anvil relay test makes and opens a packet with phone keys through the real
  server and contract, and the same signature over one changed field is refused with `bad_signature`; `e2e/flow.spec.ts` makes on
  phone A and opens on phone B in WebKit iPhone 13, WebKit 320 px and Chromium 1440, reloads, and finds the keepsake in phone B's
  album with no overflow.
- **Risk stated plainly.** Clearing the browser's storage loses the key, and the keepsake with it stays at that address. These are
  test shares with no value, so a lost key costs nothing; a mainnet version would need a passkey wallet and an ERC-6492-aware
  contract.
- Way back: set `device.storageKey` aside and remove the two buttons (one commit revert); the wallet path never depended on them.

## D30 — Phone packet page: the open button on the first screen (12 Dec 2026, S11a fix)

- **Problem (measured by review, WebKit iPhone 13).** On `/p/<id>#k=…` the packet art (viewBox 160 × 310, 240 px wide on a phone)
  stacked above the title, so «Open on this phone» ended at y = 1081 px (BM) / 1050 px (EN): a first-time visitor saw only the
  village strip and the top of the packet.
- **Decision.** At ≤ 600 px the packet sits small (104 px column) beside the title and sender, and the info column dissolves into
  the grid (`display: contents`); greeting, action, openers run full width beneath. The art's empty top band (70/160 of its width,
  room for the rising card) overlaps the page padding instead of pushing content down, so the opening animation keeps its room.
  The village strip drops to 132 px on phones. Desktop and tablet layout unchanged. Rejected: moving the action above the art
  (the packet is the gift; it should be seen before the button) and shrinking the art alone (still below the fold with a greeting).
- **Test.** `e2e/flow.spec.ts` (WebKit iPhone 13, new context, full 108-byte greeting): the button's bottom edge ≤ viewport height
  before any scroll, plus a first-screen screenshot. Red on the old CSS (1108 px > 664 px viewport), green now (~610 px).
- Way back: drop the `@media (max-width: 600px)` block after «.greeting { font-size: 20px; }» in `apps/web/src/styles.css`.

## D31 — 12 Dec progress post copied into the form and README (12 Dec 2026, S10c2)

- **What.** The 12 Dec Sampul progress post (x.com/aimanmalib_/status/2131660776524177575, sent 08:01 UTC) was recorded in the
  shared post record; `node scripts/salin-url.mjs` wrote it into README EN/BM, `docs/hantar/posts.json` and the form's Top 3 field
  (newest first: 12 Dec, 11 Dec, 10 Dec progress posts — the submission post now drops out, per D28). No hand edits.
- **Numbers.** `node scripts/traction.mjs` read `/api/stats` again (09:55 UTC, block 70,737,257): 0 packets, 0 openings,
  0 outside wallets, 2 demo packets excluded — unchanged; `traction.mjs --semak` rc 0.
- Way back: revert this commit; the generated files are rewritten from the record on the next `salin-url.mjs` run.

## D32 — Live check after deploy with two test phones that are project wallets (12 Dec 2026, S11b)

- **What.** Two fixed phone keys live outside the repo (`~/.config/sampul/e2e-peranti-{a,b}.key`, mode 0600, never printed). Their
  addresses are listed in `config/project-wallets.json` with role `device-test` (text in BM and EN under `stats.role.device-test`), so
  every count in `/api/stats` leaves them out and the packet they make is a labelled demo (Rules §13). `scripts/live-flow.mjs` drives the
  live site in WebKit iPhone 13: phone A makes a 1-place packet sealed about 2 minutes ahead, phone B sees it sealed, opens it after
  the seal, and finds the keepsake in its album. It prints both transaction hashes.
- **Guards.** The script refuses a key file others can read, a key whose address is not listed, and a live site that does not yet
  exclude it (so it can only run after a deploy that lists the keys). It fails when any outside count (senders, recipients, wallets,
  packets, openings) moves, and when the demo counts do not each move by one. `tests/live-flow.test.ts` covers the refusals and the count check.
- **Measured.** Deploy `a6f2c24-202612121011` (rollback holder `7562f6b-202612092020`). Run 10:17–10:20 UTC: packet #3 made by
  0x6c74…c190, tx `0x030814c3…75bd04` (block 70743817); opened by 0xB654…652B, tx `0xe7c8195f…67fd` (block 70744711), keepsake #4;
  both Blockscout `ok`, input ends with the builder code suffix. `/api/stats` outside counts 0/0/0/0/0 before and after; demo 2/0 → 3/1.
  The form's Core metrics block and the dated reading were read again at 10:21 UTC (block 70745191) so they list the new wallets.
- **Why not a passkey or a fresh key per run.** A fresh key per run would leave unlisted wallets on the chain that later look like
  outside users; fixed listed keys keep every run out of the counts by construction.
- **Way back.** `bash deploy/deploy.sh --rollback`; removing the two entries from `config/project-wallets.json` would make their one
  packet count as outside use, so they stay listed.

## D33 — Form metrics block from config, «Who these are» only when true, Live URL in English (12 Dec 2026)

- **What.** `scripts/traction.mjs` now renders the form's "Core metrics and analytics source" block from `config/form.json`
  (the reviewed §6-C wording of the round-7 pre-submission review, word for word), writes "Live product URL" as
  `config/app.json url` + `/?lang=` + `config/form.json liveUrlLang` (`https://sampul.sasateguh.com/?lang=en`, so judges land
  on English), and gains `--form-block --out <file>`, which writes the block alone to a file outside the repo for the hand lane
  that fills the form. A path inside the repo is refused before anything is written.
- **The disclosure line.** "Who these are: I made the first packet myself…" goes in only when BOTH hold: the owner's own-phone
  packet item (`ownerPacket` in `config/form.json`) is closed on the owner's list, AND `/api/stats` counts at least one opening by a
  wallet outside the project. Either missing = the line is left out (`shouldDisclose`; `tests/traction.test.ts` covers both
  branches and goes red when either condition is dropped). A checker that is not installed (CI) counts as not done.
- **Wording change.** "real wallets" → "wallets outside the project" in the form block (the reviewed text). The demo count stays a
  live number (`{demoPackets}`; the review text froze it at 2, the chain now shows 3).
- **Measured.** 10:35 UTC, block 70749426: 0 packets, 0 openings, 0 wallets outside the project, 3 demo packets; owner item open →
  no disclosure line. `--semak` rc 0. Three style findings in the form notes (em dash in the token field, two upper-case words) fixed
  so `gilap sumbang --gaya` passes on the whole file.
- **Way back.** Revert the commit; the block text lives in `config/form.json`, so wording changes need no code.

## D34 — Submitted to the Meme and Community Economies track (12 Dec 2026, S8)

- **What happened.** The Sampul response was the third response in the owner's one hand-lane session for this event (Pegang, then
  Sharefeed, then Sampul; one Google account). Submitted 2026-12-12 17:08:30 UTC; the page answered "Your final submission has been
  received." The saved answers, read back from the response's own edit link, show Sampul · Meme and Community Economies · Bankr ·
  Base Sepolia testnet. A receipt mail arrived for each of the three responses. Confirmation and saved-answer screenshots stay
  outside the repo with the hand lane.
- **One response per track.** This repo wrote no submit item of its own; the form was filled once, from `docs/hantar/BORANG.md` at
  `4bd227f`. The event record now marks the Meme track as entered with this repo as its project.
- **After submitting.** The metrics reading was refreshed at 17:31 UTC, block 70874254 (`node scripts/traction.mjs`): 0 packets,
  0 openings, 0 wallets outside the project, 3 demo packets, so the disclosure line stays out. Same counts as the submitted text.
- **Way back.** None needed for the submission itself; any edit to the response is an owner step through the edit link.
