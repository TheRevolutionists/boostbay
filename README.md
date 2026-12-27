# The Godfather’s Academy

Master the Game. Build Your Legacy.

An independent Rocket League training and performance platform, built from the existing Boostbay project. Open the [Academy with sign-in](https://boostbay-profile-service.peacefullatch3.chatgpt.site/) or the [GitHub Pages edition](https://therevolutionists.github.io/boostbay/).

- **Dashboard and Ledger** support multiple player profiles, playlist ratings, results, MMR observations, season filters, a calendar, and CSV, JSON and print exports. Manual, screenshot-reviewed, CSV and replay sources have distinct labels. Only supplied ratings contribute to MMR calculations.
- **The Academy and Training Grounds** offer an Unranked-to-Professional roadmap, playlist cues, configurable practice plans, timed drills, creator-sourced packs and maps, and evidence-based skill assessments.
- **Replay Center** stores timestamps and extracts scoreboards locally from supported Rocket League files. Select the player you controlled to import a match result. The extraction uses [Boxcars](https://github.com/nickbabcock/boxcars).
- **The Consigliere** prepares Ledger or practice entries from text, supports voice on compatible browsers, and offers a confirmation, history, and undo. Local mode is available without third-party AI.
- **The Garage and Legacy** support manual inventory, item photos, car presets, and public snapshots. Existing saved garages and old public links retain their format. Players choose whether to share collection, rank, item photos, car presets, or self-reported progress totals.
- **The Journal and Syndicate** support founder articles, draft and timed publication, bookmarks, coach applications and review, private booking requests, coach acceptance, and a member board with reporting and blocking.

Private training, performance, saved player profiles, and replay metadata sync after ChatGPT sign-in. Guest progress and Garage records live on the current browser and address. Replay binaries remain on the device that added them. Public legacy profiles are snapshots that the publishing browser can update or remove.

## Run locally

Use Node.js 24 for the test suite.

```sh
npm ci
npm test
npm run dev
```

Open [localhost:5173](http://localhost:5173). The Vite preview serves built assets following `npm run build`. Local development uses guest storage and the configured public API origin. Local role and database tests use in-memory SQLite.

The replay parser is built separately and checked in as `public/replay-parser.wasm`. To rebuild it, install the Rust target and copy the built binary from `replay-parser/target/wasm32-unknown-unknown/release/academy_replay.wasm` to `public/replay-parser.wasm`.

```sh
rustup target add wasm32-unknown-unknown
cargo build --locked --manifest-path replay-parser/Cargo.toml --release --target wasm32-unknown-unknown
```

## Deploy and configure

GitHub Actions tests and builds on pull requests and pushes to `main`. In GitHub repository settings, select **GitHub Actions** as the Pages deployment source.

The sign-in site runs the same frontend with a Cloudflare Worker and D1. Run `npm run build` followed by `npm run build --prefix service`. Publish the service source and built archive through Sites. Keep `service/drizzle` in the release source so Sites can apply forward-only migrations. See the [release checklist](ROADMAP.md).

All runtime configuration belongs in the managed Worker environment.

| Environment variable | Function |
| --- | --- |
| `ACADEMY_FOUNDER_EMAIL` | Grants founder tools to the matching verified ChatGPT sign-in. Keep the email in the hosting secret store. |
| `RANK_PROVIDER_URL`, `RANK_PROVIDER_TOKEN` | Optional authorized HTTPS rank provider. It receives `platform` and `username` and returns `{ranks, updatedAt}`. The token stays server-side. |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `CLAUDE_DAILY_LIMIT`, `CLAUDE_ENABLED` | Claude is available to the founder after adding the API key as a hosting secret. Defaults are `claude-haiku-5-5` and five requests per UTC day. Set `CLAUDE_ENABLED=false` to disable use. |
| `STRIPE_TEST_ENABLED`, `STRIPE_TEST_KEY`, `STRIPE_TEST_WEBHOOK_SECRET`, `STRIPE_TEST_CENTS`, `STRIPE_TEST_FEE_CENTS` | Optional Stripe Connect sandbox in USD. Use a test account and route test events to `/api/stripe/webhook`. Subscribe to `checkout.session.completed`, `checkout.session.expired`, and `charge.refunded`. Hosted Checkout and onboarding collect information directly on Stripe. |

Tracker Network offers a player page and currently provides no public developer API for Rocket League. The ranks page links to it. In-site alternatives include manual observations, CSV, browser-local screenshot recognition, and local replay results. When an authorized provider becomes available, set the fixed URL above. [Tracker Network’s API statement](https://feedback.tracker.gg/t/regarding-on-development-api/65636)

### Connect Claude

1. In the [Claude Console](https://platform.claude.com/settings/keys), create a developer API key for the Academy workspace.
2. In [ChatGPT Sites](https://chatgpt.com/sites), select **The Godfather’s Academy → More actions → Settings → Environment variables**. Add `ANTHROPIC_API_KEY`, enable **Secret**, paste the value in that field, and save. Deploy the current saved Site version to apply the updated runtime environment. Store the key only in hosting secrets. [Anthropic key guidance](https://platform.claude.com/docs/en/manage-claude/api-keys)
3. Sign in with the Academy founder account and open **The Consigliere**. Select **Claude** and send a message. Claude requests use the API workspace’s balance. The local assistant uses browser and account records without an API call.

Use **Log a match** to get a preview you can confirm in the Ledger. Use **Build a training plan** to get a timed session with drill links and save it in The Academy. **Replay evidence for Claude** can select a specific replay, including older replays with no saved profile association. The default gathers recent replays associated with the selected profile or linked through a Ledger import. Relevant note excerpts, existing scoreboards, timestamps, and selected profile stats can be sent to Claude. Replay binaries, replay URLs, and scoreboard player names stay out of provider requests. A match-logging request sends your message and the list of known playlists.

## Sources and attribution

The curriculum and skill assessments are original. The general product reference was [The Next Rank](https://www.thenextrank.com/). Training cards credit individual pack authors and link to Rocket League or the map creator. The automotive backdrops and category art are original generated illustrations. `replay-parser/BOXCARS-LICENSE.txt` carries the Boxcars license.

Rocket League and associated marks belong to Epic Games and Psyonix.
