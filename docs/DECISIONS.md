# Architecture decisions

## 001 · One contract, two delivery targets

TypeScript and Zod schemas live in a source-only workspace. Vite and esbuild resolve those same types and validators, so a static web build needs no server and a production server never executes raw TypeScript. The web app uses hash navigation for subpaths, stable locale keys and a pre-paint theme bootstrap. The small inline theme script must be included in a future Content Security Policy. Motion is isolated from state and respects reduced motion.

## 002 · Deterministic people, indexed selection and luminous points

A seeded O(n) generator keeps numeric traits and narrative choices in memory. Localization happens on demand. SQLite stores only the last 50 named cohort definitions. The API returns cohort IDs, full representatives and complete segment counts. Browser and server resolve the same IDs without transferring 10,000 dossiers.

Rank by role (35), distance from the target age interval (25, losing 2.5 per year), device (20), style (15), literacy plus sensitivity (5). Break ties in stable seed order. Pick 1–2 outliers, cover available devices, then prefer distinct role/network pairs. Ranking takes O(n log n) time and O(n) space with a bounded squad. Search scans O(n), ID lookup is O(1).

A typed-array additive raster uses cached fractional light kernels. Only visible canvases animate. Pointer hit-testing uses the rendered coordinates and a filtered set. The 1.7 megapixel budget and reduced-motion path keep updates bounded.
