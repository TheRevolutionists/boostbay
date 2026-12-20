# Boostbay

Boostbay is a Rocket League coaching hub with a training roadmap, progress dashboard, shareable garage, and rank lookup. The rank roadmap covers Unranked through Supersonic Legend and uses drill targets and readiness checks to guide practice.

- Create player profiles, add a bio and photo, and keep multiple garages in one browser. Reimport a file to refresh a garage's inventory.
- Search items, filter by category and rarity, switch between list and grid, inspect export fields, and download the inventory as CSV.
- Open the player's Rocket League Tracker profile, enter ranks manually, import a rank snapshot, or connect an authorized rank feed.
- Private garages and their original files' fields stay in browser storage. Publishing a profile sends only the fields selected for sharing. Copy the original exports or download a CSV if you need a backup.

## Coaching and accounts

Choose a starting rank, preferred playlist, daily practice time, and optional skill focus. Follow the warmup, focused drill, ranked cue, and replay review in the daily plan. The training library includes Free Play exercises, replay review tasks, and credited Custom Training packs. Log completed sets and replay notes in **Progress**.

Guest coaching progress is stored in the browser. **Sign in with ChatGPT** opens the account-enabled Boostbay site. This version uses managed Sites identity and stores coaching plans, logged drill sets, and replay notes per signed-in account. It runs the same interface as GitHub Pages. Garage imports stay local to the site where you uploaded them, and **Open my original garage** takes you back to the existing GitHub Pages garage.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Run `npm test` for parser tests or `npm run build` for the production site in `dist/`. `npm run preview` serves the built site locally.

## Inventory files

Import an existing Rocket League inventory export as CSV or JSON. [Better Inventory Export](https://github.com/Bakkes/BetterInventoryExport) CSV and JSON are supported, along with CSV files with a name or product ID column. For category and variant grouping include slot or category, quality or rarity, quantity, paint, and certification when available. Legacy export files may omit titles and specific item data.

JSON can contain an array of items or an object with `inventory` or `items`, an optional `titles` array, and an optional `ranks` array. See the [example inventory](public/examples/inventory.json). Cards automatically match real previews from official announcements, the [itemshop.gg API](https://itemshop.gg/rocket-league/api), and the [Rocket League Wiki](https://rocketleague.fandom.com/). The browser sends the catalog the visible item names and checks exact paints before trying a labeled base-item preview. Items missing from the sources display the category illustration. An `image_url` or `thumbnail` field can supply an HTTPS image for each row in one import. The original file stays local.

For Steam, enter the SteamID64 in **Tracker identifier** if the display name doesn't resolve. For Epic Games, Xbox, and PlayStation, enter the matching display name or platform handle. Nintendo Switch opens Tracker's Rocket League home page.

## Share a profile

Use **Create profile** or import an inventory. From the profile overview, choose **Share profile**, select whether to include the collection, ranks, and uploaded item photos, then publish and copy the link. Anyone with the link can view the published profile without signing in. The published profile is a snapshot. Publish updates or unpublish from the browser that manages it. Clearing that browser's site data removes its local editing key. Raw inventory fields and the rank feed URL are excluded from public snapshots.

The front end runs on GitHub Pages. The [profile service](service/) is a Cloudflare Worker with D1 deployed through Sites. To run the front end against another compatible service, set `VITE_PROFILE_SERVICE` in the build environment.

## Competitive ranks

[Tracker Network says it does not provide a Rocket League developer API](https://feedback.tracker.gg/t/regarding-on-development-api/65636). Boostbay links to Rocket League Tracker for the player's public profile. The [official Rocket League Stats API](https://www.rocketleague.com/developer/stats-api?lang=en) is an in-match socket for gameplay events. The [official player profile](https://www.rocketleague.com/news/introducing-rocket-league-match-history-and-player-profiles) shows actual playlist ranks and stats after Epic sign-in.

Choose **Import ranks** to read an English screenshot or paste the text from the official profile's Current Season playlist cards. Review the detected rows and save the snapshot. Screenshot reading runs in the browser and supports the visible ranks, divisions, skill ratings, matches played, and win streaks.

You can also import [JSON](public/examples/ranks.json) or connect an authorized HTTPS URL returning the same JSON format. The ranks list uses `playlist`, `rank`, optional `division`, `mmr`, `matches`, and `winStreak`. The feed must allow cross-origin requests from the app's origin. Host private provider credentials on your own backend. The browser fetch sends no cookies or credentials. Rank updates are checked when opening a configured garage and every minute while the tab is visible. A failed refresh preserves the previous ranks and displays the error.

The **Ranks** page accepts a platform and username. It offers a direct Tracker profile link and BLAST search. For in-site live results, configure an authorized `RANK_PROVIDER_URL` on the Sites Worker and set `RANK_PROVIDER_TOKEN` there if the provider requires it. The server calls that fixed HTTPS endpoint with `platform` and `username` query parameters and expects `{ "ranks": [...], "updatedAt": "optional ISO timestamp" }` using the fields above. The provider's key stays on the server. Without approved access the page shows the direct links and leaves live ranks unavailable.

## GitHub Pages

The included workflow tests and builds on pull requests and publishes on pushes to `main`. In **Settings → Pages**, select **GitHub Actions** as the source. If the first push ran before Pages was enabled, run the **Build and deploy Boostbay** workflow again from Actions. A subdirectory-compatible build is configured for GitHub project Pages.

Build the account site after the frontend with `npm run build --prefix service`. Its archive contains the same frontend, the Worker, and the D1 migrations. Publish that build through Sites when updating the account site.

Boostbay is an independent community tool. Rocket League and its trademarks belong to their respective owners.

## Artwork

The built-in ImageGen tool produced the [garage backdrop](public/images/garage.webp) and six [demo item thumbnails](public/images).

The [original category illustrations](public/images/items) appear when a sourced preview or uploaded photo is unavailable. Official previews are displayed from Rocket League's [Birthday Ball](https://www.rocketleague.com/news/celebrate-7-years-of-rocket-league-with-birthday-ball) and [Frosty Fest 2024](https://www.rocketleague.com/news/frosty-fest-2024-brings-chills-and-thrills-to-rocket-league) announcements.

<details>
<summary>Image generation prompts</summary>

**Garage backdrop**

> Generate one cinematic website background image, very wide approximately 3:1 composition, for an original high-end esports car garage dashboard. A single original graphite violet compact futuristic rally car, heavily customized with wide tires, racing aero and violet LED highlights, facing left in dramatic low front three-quarter view. Parked in a dark industrial pit garage with violet light strips, violet haze and reflections on slightly wet polished graphite concrete. Car must be fully visible and concentrated on the right hand 55% of the composition, nothing important in leftmost 42%, near-black plum gradient with faint garage atmosphere on the left to overlay HTML text. Sleek tactile photoreal 3D videogame automotive rendering, cool grayscale with violet accents, clean silhouette, strong contrast. No letters, no symbols, no branding, no watermarks, no copied game asset.

**Demo item thumbnails**

> Create a website inventory thumbnail sprite sheet, exactly 3 columns by 2 rows of equal cells at aspect ratio 3:2, no grid lines, no card UI, no text. In each cell place one isolated original photorealistic 3D esports garage item centered with generous 14% padding, no item touches another cell. Each cell has individual dark charcoal tinted studio backdrop with a soft centered glow and slight floor reflection. Top row left to right: 1 compact red-orange rally car with oversized rear spoiler three quarter view, warm orange glow; 2 standalone violet luminous racing wheel tilted 3/4 view, rich purple glow; 3 dark futuristic car rear booster exhaust unit with aqua blue ion plume, aqua glow. Bottom row left to right: 4 low-slung pearlescent white violet race car 3/4 view, blue violet glow; 5 folded gold checkered racing decal plate tilted diagonally, golden glow; 6 small silver and teal angular ornamental metal badge with abstract lightning motif, mint glow. High quality studio videogame product rendering, crisp silhouettes with dramatic rimlight, standalone assets with accurate item placement. All six tiles exactly equally spaced, no writing or branding, no copied game assets.

</details>

<details>
<summary>Category artwork prompt</summary>

> Create a perfectly aligned square 4×4 contact sheet of original 3D garage inventory art, sixteen equal square tiles on near-black charcoal backgrounds. No gutters, lettering, branding, numbers, or copied game assets. Every subject is centered within its own tile, fully visible with 18 percent breathing room. Consistent photoreal esports product studio lighting, sleek metals, dark backdrop and small vivid violet, teal or amber accents. Row 1 left to right: (1) distinct orange compact rally buggy with angular fenders and short exposed roll cage, (2) different pearl silver low-slung boxy race coupe with squared nose, (3) detached racing wheel with asymmetrical spokes and pearlescent rim, (4) ceramic booster nozzle emitting a short concentrated blue ion plume. Row 2: (5) rectangular holographic decal film with abstract thin zigzag ribbons, (6) spherical explosive burst of fiery amber and purple particles suspended against black, (7) compact sculptural trophy plate and winged abstract star for player titles, (8) shiny small novelty racing helmet topper with dark visor. Row 3: (9) slim antenna stalk with little fluorescent pennant attached, diagonal composition, (10) two luminous curled cyan and magenta trail ribbons, (11) overlapping body-paint swatches in brushed iridescent metal, (12) a horizontal acrylic nameplate with an abstract glowing wave, no text. Row 4: (13) square forged metal avatar frame with open black center, (14) a glossy vinyl record alongside angular headphones, (15) rolled-open blue engineering schematic of an entirely original car with no readable labels, (16) closed gunmetal gear crate with purple edge lights. Every object is a fresh interpretation and uses an original design. Maintain strict 4 columns and 4 rows with exact equal square cells.

</details>
