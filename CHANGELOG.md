# Changelog

Sampul ships from `main`; each live deploy is a tag in `deploy/CURRENT_TAG` (commit and time). The step-by-step history is in
[`docs/BUILD-LOG.md`](docs/BUILD-LOG.md) and the reasons behind each choice in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Unreleased

- Security policy (`SECURITY.md`) and this changelog.
- Contributing guide, code of conduct, and issue and pull request templates.

## 9 Dec 2026 — live on Base Sepolia

### Added

- Packet contract (`SampulPacket`) and nine test share tokens on Base Sepolia, source verified on Sourcify; a packet holds
  equal shares of one test stock token, can be sealed until a set moment and leaves a keepsake token with each opener.
- Gasless relay: the sender signs the packet terms, the project relayer sends the transaction and pays the test-net gas.
- Web app at https://sampul.sasateguh.com in Malay and English: make a packet, share the link, open it from another wallet,
  keep it in the album; six festive designs; a pixel kampung that lights one window per opened share.
- `/stats` page and `/api/stats`, counted from chain events with the project's own wallets left out.
- Read-only Bankr skill in `content/bankr/sampul/`.
- README in English and Malay with a comparison against Stockings, Many Happy Returns and Pocket Stocks.

### Fixed

- Asking for a packet that does not exist answers 404 `not_found` instead of a 502 server error.
- The health check answers `status: ok`; the stats answer names its left-out wallets `excludedWallets`.
- The page's content security policy allowed embedded fonts after the live browser check caught them blocked.
