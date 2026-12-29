# Architecture decisions

## 001 · One contract, two delivery targets

TypeScript and Zod schemas live in a source-only workspace. Vite and esbuild resolve those same types and validators, so a static web build needs no server and a production server never executes raw TypeScript. The web app uses hash navigation for subpaths, stable locale keys and a pre-paint theme bootstrap. The small inline theme script must be included in a future Content Security Policy. Motion is isolated from state and respects reduced motion.

## 002 · Deterministic people, indexed selection and luminous points

A seeded O(n) generator keeps numeric traits and narrative choices in memory. Localization happens on demand. SQLite stores only the last 50 named cohort definitions. The API returns cohort IDs, full representatives and complete segment counts. Browser and server resolve the same IDs without transferring 10,000 dossiers.

Rank by role (35), distance from the target age interval (25, losing 2.5 per year), device (20), style (15), literacy plus sensitivity (5). Break ties in stable seed order. Pick 1–2 outliers, cover available devices, then prefer distinct role/network pairs. Ranking takes O(n log n) time and O(n) space with a bounded squad. Search scans O(n), ID lookup is O(1).

A typed-array additive raster uses cached fractional light kernels. Only visible canvases animate. Pointer hit-testing uses the rendered coordinates and a filtered set. The 1.7 megapixel budget and reduced-motion path keep updates bounded.

## 003 · Transient submissions and replayable missions

A strict submission envelope holds files, headers, provider settings and optional flow hints in memory. Only the public configuration and reduced event state enter SQLite. Reconnecting SSE clients start with a current snapshot. Long missions keep an aggregate peak record plus the latest 180 ticks. The browser shares the reducer and demo timeline, so an offline showcase needs no API and stores at most five reports.

Accept loopback HTTP targets on non-reserved ports. Validate every DNS answer, reject private and metadata ranges, forbid credentialed public runs, and pass one approved address to the next card for connection pinning. External HTTP traffic has a 45-request budget at 1 request per second. Uploaded prototypes stay in memory and archive entries have strict name, count and expanded size bounds. Commands for local source trees are previews only.
