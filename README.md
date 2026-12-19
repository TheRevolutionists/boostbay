# Boostbay

Boostbay is a browser-based Rocket League garage. Enter a player's name and platform, import an inventory export, and browse the items, titles, painted variants, and competitive ranks available for that account.

- Keep multiple garages on the same browser. Reimport a file to refresh a garage's inventory.
- Search items, filter by category and rarity, switch between list and grid, inspect export fields, and download the inventory as CSV.
- Open the player's Rocket League Tracker profile, enter ranks manually, import a rank snapshot, or connect an authorized rank feed.
- Inventory files and garage profiles are stored locally in IndexedDB. Copy the original exports or download a CSV if you need a backup. The demo uses sample data and original illustrative artwork.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Run `npm test` for parser tests or `npm run build` for the production site in `dist/`. `npm run preview` serves the built site locally.

## Inventory files

Import an existing Rocket League inventory export as CSV or JSON. [Better Inventory Export](https://github.com/Bakkes/BetterInventoryExport) CSV and JSON are supported, along with CSV files with a name or product ID column. For category and variant grouping include slot or category, quality or rarity, quantity, paint, and certification when available. Legacy export files may omit titles and specific item data.

JSON can contain an array of items or an object with `inventory` or `items`, an optional `titles` array, and an optional `ranks` array. See the [example inventory](public/examples/inventory.json). Demo item artwork is illustrative. Imported items use category icons.

For Steam, enter the SteamID64 in **Tracker identifier** if the display name doesn't resolve. For Epic Games, Xbox, and PlayStation, enter the matching display name or platform handle. Nintendo Switch opens Tracker's Rocket League home page.

## Competitive ranks

[Tracker Network says it does not provide a Rocket League developer API](https://feedback.tracker.gg/t/regarding-on-development-api/65636). Boostbay links to Rocket League Tracker for the player's public profile. The [official Rocket League Stats API](https://www.rocketleague.com/developer/stats-api?lang=en) is an in-match socket for gameplay events.

For on-site ranks, enter a snapshot in **Rank settings**, import [JSON](public/examples/ranks.json), or connect an authorized HTTPS URL returning the same JSON format. The ranks list uses `playlist`, `rank`, optional `division`, and optional integer `mmr`. The feed must allow cross-origin requests from the app's origin. Host private provider credentials on your own backend. The browser fetch sends no cookies or credentials. Rank updates are checked when opening a configured garage and every minute while the tab is visible. A failed refresh preserves the previous ranks and displays the error.

## GitHub Pages

The included workflow tests and builds on pull requests and publishes on pushes to `main`. In **Settings → Pages**, select **GitHub Actions** as the source. If the first push ran before Pages was enabled, run the **Build and deploy Boostbay** workflow again from Actions. A subdirectory-compatible build is configured for GitHub project Pages.

Boostbay is an independent community tool. Rocket League and its trademarks belong to their respective owners.

## Artwork

The built-in ImageGen tool produced the [garage backdrop](public/images/garage.webp) and six [demo item thumbnails](public/images).

<details>
<summary>Image generation prompts</summary>

**Garage backdrop**

> Generate one cinematic website background image, very wide approximately 3:1 composition, for an original high-end esports car garage dashboard. A single original graphite violet compact futuristic rally car, heavily customized with wide tires, racing aero and violet LED highlights, facing left in dramatic low front three-quarter view. Parked in a dark industrial pit garage with violet light strips, violet haze and reflections on slightly wet polished graphite concrete. Car must be fully visible and concentrated on the right hand 55% of the composition, nothing important in leftmost 42%, near-black plum gradient with faint garage atmosphere on the left to overlay HTML text. Sleek tactile photoreal 3D videogame automotive rendering, cool grayscale with violet accents, clean silhouette, strong contrast. No letters, no symbols, no branding, no watermarks, no copied game asset.

**Demo item thumbnails**

> Create a website inventory thumbnail sprite sheet, exactly 3 columns by 2 rows of equal cells at aspect ratio 3:2, no grid lines, no card UI, no text. In each cell place one isolated original photorealistic 3D esports garage item centered with generous 14% padding, no item touches another cell. Each cell has individual dark charcoal tinted studio backdrop with a soft centered glow and slight floor reflection. Top row left to right: 1 compact red-orange rally car with oversized rear spoiler three quarter view, warm orange glow; 2 standalone violet luminous racing wheel tilted 3/4 view, rich purple glow; 3 dark futuristic car rear booster exhaust unit with aqua blue ion plume, aqua glow. Bottom row left to right: 4 low-slung pearlescent white violet race car 3/4 view, blue violet glow; 5 folded gold checkered racing decal plate tilted diagonally, golden glow; 6 small silver and teal angular ornamental metal badge with abstract lightning motif, mint glow. High quality studio videogame product rendering, crisp silhouettes with dramatic rimlight, standalone assets with accurate item placement. All six tiles exactly equally spaced, no writing or branding, no copied game assets.

</details>
