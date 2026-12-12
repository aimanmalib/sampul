# Build log

One dated line per build step (newest last).

- **9 Dec 2026** — Repository scaffold: pnpm workspace (api, web, contracts), Foundry with OpenZeppelin 5 from npm, config files for
  the chain, limits, 9 test stocks and 6 festive designs, Malay and English language files, and the test gate on Depot CI.
- **9 Dec 2026** — Relayer wallet created for gasless test-net transactions, Sampul's own Base builder code registered, and the
  config now refuses to start if the relayer is not excluded from the public usage counts.
- **9 Dec 2026** — Packet contracts written: a packet holds equal shares of a test stock token, can be sealed until a set moment,
  and leaves a keepsake token with each person who opens it. 42 contract tests pass with every line of the contracts covered.
- **9 Dec 2026** — Server written: gasless relay for creating and opening packets (the user signs, the project pays the test-net
  gas), packet pages, keepsake art and metadata, and usage numbers counted from the chain with the project's own wallets left out.
  66 unit tests and 7 tests on a local chain against the real contract pass.
- **9 Dec 2026** — Contracts live on Base Sepolia (SampulPacket `0xBE82…5BA5`, nine test share tokens), source verified on
  Sourcify. First packet relayed through the real server as a labelled demo from the project wallet, counted apart from users.
- **9 Dec 2026** — Three look directions for the web app drawn as static pages with real data (a dark night countdown, a
  light paper table, a pixel kampung where windows light up as packets open). One will be picked before the app is built.
- **9 Dec 2026** — The web app works end to end against a test chain: make a packet, share the link, open it from another
  wallet, see it kept in the album. The pixel kampung on each packet page lights one window per share as people open it.
- **9 Dec 2026** — The home page is complete: a live count read from the chain, how a packet travels with the demo packet
  running inside a phone frame, the six designs, a wall of the latest openings and plain answers to common questions. A
  `/stats` page shows how the count is made and which project wallets are left out. Link previews get a pixel kampung card.
- **9 Dec 2026** — Review fixes: the stats page now names the project's own wallets in Malay or English to match the page,
  and the phone frame on the home page ends in a soft fade instead of cutting the packet's title at the edge.
- **9 Dec 2026** — Sampul is live at https://sampul.sasateguh.com on Base Sepolia, with the gas relay on. A second labelled
  demo packet was made through the live site. The page now sends a content security policy, and a browser check of the
  live site in iPhone and desktop sizes, light and dark, runs clean.
- **9 Dec 2026** — The health check now answers `status: ok`, and the stats answer names its list of left-out project
  wallets `excludedWallets`; redeployed.
- **9 Dec 2026** — The README now explains Sampul end to end in English and Malay, with screenshots from the live site and an
  honest comparison with three other stock-gifting projects. Added a read-only Bankr skill for asking about packets, and the
  submission form text. Fixed: asking for a packet that does not exist now answers "not found" instead of a server error.
- **9 Dec 2026** — Added a security policy and a changelog, and a one-line project description for the repository page.
- **10 Dec 2026** — Added a contributing guide, a code of conduct, and issue and pull request templates.
- **10 Dec 2026** — Submission form text updated to the reviewed wording with today's counts; it no longer links the private repository, and a check guards that.
- **10 Dec 2026** — The README opens with a two-minute path for judges and links a two-page judge pack (PDF) printed from live counts.
- **10 Dec 2026** — A narrated 75-second demo video, built from captures of the live site: making a packet, the demo packet and its keepsake, its transaction on Base Sepolia, the stats, and how Sampul differs.
- **10 Dec 2026** — The submission post with the demo video is written and queued for X; every post text is now checked against the X length limit, and two over-long texts were shortened.
- **10 Dec 2026** — The read-only Sampul skill is offered to the Bankr skills catalog in a pull request, and the form and README link it.
- **10 Dec 2026** — The Malay README now links the Bankr pull request and matches the English test table; a test keeps the two in step.
- **10 Dec 2026** — Sampul stays without its own coin: a stock-paired coin would be open to U.S. traders, which the quest puts out of scope.
- **10 Dec 2026** — Sampul's application to Stocks Maxxing Season was received (application form confirmation, 02:04 UTC).
- **10 Dec 2026** — The READMEs gain a "Build in public" list and a link to the demo video post; the form's post fields are filled. Post links are copied from the posting records by a script, and a test refuses any post link typed by hand.
- **11 Dec 2026** — The second progress post (11 Dec) is added to the Build in public lists and to the form's top three posts, copied from the posting record.
- **11 Dec 2026** — The demo video link at the top of both READMEs is now written by the same copy script as the post lists: it opens the YouTube video once it is recorded, and the submission post with the video on X until then.
- **11 Dec 2026** — Real use is now measured by a script, not typed: it reads the live counts and their block, writes a dated record in `evidence/`, and fills the form's metrics from it. Reading at 12:54 UTC: 0 packets and 0 openings from people outside the project; the 2 demo packets stay left out. A new test fails if any project wallet is ever counted.
- **11 Dec 2026** — The demo video is now on YouTube (75 s). The copy script moved the link at the top of both READMEs from the post on X to the video, and added it to the Build in public lists.
- **12 Dec 2026** — Form numbers read again from the live stats at 07:46 UTC: still 0 packets and 0 openings from people outside the project, 2 demo packets left out. The form's top 3 posts field now lists the newest progress posts first.
- **12 Dec 2026** — A packet can now be opened or made without a wallet: the phone keeps its own key and signs the same two messages a wallet would. The wallet button stays beside it. A contract test shows why a brand-new smart wallet could not be used instead.
- **12 Dec 2026** — On a phone, the packet now sits beside its title so the open button is on the first screen without scrolling.
- **12 Dec 2026** — The 12 Dec progress post is now in the README post list and leads the form's top 3 posts field. Form numbers read again at 09:55 UTC: still 0 packets and 0 openings from people outside the project.
- **12 Dec 2026** — Deployed the wallet-free flow and checked it live on Base Sepolia from an iPhone-sized WebKit browser: one test phone made a packet sealed for two minutes, a second test phone opened it after the seal and found the keepsake in its album. Both test phones are listed project wallets, so the outside counts stayed at 0 and the packet shows as a demo.
- **12 Dec 2026** — The form's metrics field now uses the reviewed wording ("wallets outside the project"), and the live product link opens the English site. A line about who the users are is added only when the owner has shared a packet from their own phone and someone outside the project has opened one. Read again at 10:35 UTC: still 0 outside packets and openings.
- **12 Dec 2026** — Sampul was submitted to the Meme and Community Economies track at 17:08 UTC, from the owner's account (one response for this track; final partner Bankr; network Base Sepolia testnet). Form numbers read again at 17:31 UTC: still 0 packets and 0 openings from wallets outside the project, 3 demo packets.
