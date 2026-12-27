# Release checklist and implementation backlog

## 1. Foundation

- [x] Keep the existing Vite project, GitHub Pages workflow, Worker, D1, managed ChatGPT sign-in, and public profile format.
- [x] Rebrand the site, build a responsive dashboard, and add original artwork.
- [x] Add private data fields with backwards-compatible normalization and optimistic account revisions.
- [x] Add scoped founder access using a verified sign-in and a managed environment secret.
- [ ] Add automated D1 backup and restore rehearsals, error monitoring, expanded admin metrics, public SEO pages, and comprehensive privacy/account deletion across all records. Current export and deletion operate on private progress. Public snapshots are managed by the publishing browser.

## 2. Player tools

- [x] Manage multiple Rocket League profiles and a primary Ledger selection. Link to Tracker.
- [x] Log individual results, grouped sessions, rank observations and supported replay results.
- [x] Filter performance by profile, playlist, season, and time. Compare rating graphs, playlist win rates, session size, time of day, practice-day results, and recurring mistakes. Export CSV, JSON, and printable reports.
- [x] Use existing screenshot OCR and authorized rank-feed support. Confirm reviewed observations before recording. Use configurable season/playlist thresholds.
- [x] Add manual Garage items with quantity, paint, rarity, certification, series, dates, notes, favorites, wishlist, pictures, and combined views. Save two-team presets and publish selected snapshots. Keep previously saved Garage records.
- [ ] Integrate a licensed catalog with collection-completion goals. Add hosted Garage sync, profile verification, title classifications, and item variants where a licensed data source exists.
- [ ] Enable live in-site MMR after approved provider access. Expand season summaries, goal automation, coaching milestones, and official achievement verification. Authenticated user-supplied figures remain self-reported.
- [ ] Populate the professional-settings database with current, source-dated data. The editable personal and reference settings library is available.

## 3. Education and replay center

- [x] Provide 12 practice stages from Unranked to Professional, playlist cues, rank targets, scheduled practice days, pause/resume, favorites, drill timers, and recorded completion.
- [x] Provide the requested skill branches and seven-level assessments. Require evidence from level four.
- [x] Credit official packs and three creator-linked PC workshop maps with in-game alternatives.
- [x] Store private replay metadata, local replay files, links, seasons, and timestamped notes. Extract final scores and available individual statistics via a local Web Worker and allow reviewed Ledger import.
- [ ] Expand long-form lessons, diagrams, authorized video demonstrations, multiweek plans, lesson authoring, certifications, and coach assignments.
- [ ] Build original playable Workshop maps using compatible map-authoring tooling. Start with a low-boost recovery route, a progressive aerial gate course, and a shot-placement benchmark. Creator maps are linked directly.
- [ ] Add network-frame telemetry, heatmaps, comparisons, coach-scoped replay sharing, and optional authorized replay provider access. The local parser currently processes replay headers.

## 4. Consigliere

- [x] Provide a global entry point, dedicated chat, compatible browser voice input, preferences, audit history, natural-language proposals for match and practice logging, deterministic training suggestions, and results summaries.
- [x] Confirm data changes before saving. Undo confirmed assistant logs. Record unknown per-game MMR as unknown.
- [x] Add founder-only Claude requests, configurable model and daily usage cap, token accounting, and validation of match and training plan tools. Match entries and training plans require review before saving.
- [x] Use scoped Ledger stats, extracted replay scoreboards, and timestamped notes to build timed sessions with existing Academy drills. Save plans to the user's private progress.
- [ ] Verify an authenticated Claude provider call after the founder adds the hosting secret. Video and network-frame analysis, streaming, managed memory, and more scoped tools remain on the roadmap.

## 5. Syndicate and monetization

- [x] Persist coach applications, founder approvals, public directory search, private 30-minute coaching requests and role-scoped bookings. Reject overlapping accepted sessions.
- [x] Implement opt-in Stripe Connect sandbox onboarding, server-priced test Checkout, authenticated test webhooks, duplicate handling, sandbox charges and founder test refunds. Keep payments disabled without sandbox configuration. Reject live secrets and events.
- [ ] Run sandbox acceptance tests against a configured Stripe account. Expand availability, session packages, rescheduling, private student plans and coach feedback, service reviews, receipts, disputes, payouts and earnings.
- [ ] Implement membership entitlements and billing only after approval of pricing, policies, and production configuration.

## 6. Journal and community

- [x] Provide a founder publishing form, draft and timestamped publication, categories, resource links, guest reading, and private bookmarks.
- [x] Provide a member discussion board, teammate and training challenge posts, reporting, blocking, and founder moderation.
- [ ] Add rich text and media uploads, tags, notification preferences, post comments, moderation appeals and safety controls, private teams, scrims, tournaments, and community replay review.

## 7. Verification and releases

- [x] Node tests cover prior import support, matching ratings and images, account isolation, MMR handling, CSV, replay result validation, founder rights, bookings and moderation with real SQLite, and Stripe webhook verification.
- [x] Vite and Worker builds succeed. Manual-scripted desktop and mobile browser checks cover the dashboard, Ledger, assistant confirm/undo, replay extraction using an upstream fixture, evidence entry, Garage edits, presets, training, and layout.
- [x] Published GitHub Pages from commit `2d5bdb9` and verified the new homepage. [GitHub Actions release](https://github.com/TheRevolutionists/boostbay/actions/runs/52188824050)
- [x] Published account-site version 5. Verified the live dashboard, replay parser asset, Journal and Syndicate endpoints, signed-in status, and founder publishing, coach review, and moderation controls. [Account site](https://boostbay-profile-service.peacefullatch3.chatgpt.site/)
- [ ] Live Claude and Stripe sandbox tests require approved configuration.
- [ ] Complete accessibility audits with assistive technology, uptime and error reporting, extensive device testing, and full backup and recovery validation.
