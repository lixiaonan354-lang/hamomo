# Hamomo · CARD-15 handoff

[Download the latest desktop release](https://github.com/lixiaonan354-lang/hamomo/releases/latest) from a signed-out computer. The [task board](TASK_BOARD.md) records the implementation and annotated checkpoint. The board-only child adds its SHA to the source ZIP. The application, runtime, browser limits, API and TypeScript contracts are unchanged.

## Desktop distribution

- [ADR 022](docs/DECISIONS.md) separates the choice of Mac targets from Windows and Linux. Use the same `mac_targets` in CI and draft transfer. The default `both` includes both Apple silicon and Intel. The equivalent of the earlier x64 option is `intel`. Use `none` for Windows and Linux only. The full independent website is in every edition.
- Every push still builds all four targets. Each file offered on the release page must pass its native browser test on the published revision. A hosted runner that was never assigned provides no test result. When capacity is unavailable, run a separate selection and label the platforms accurately.
- On main, check the independent manifest digest, exact successful jobs and native architecture. Transfer only into an empty draft via the manual workflow and compare all asset digests before publication. Verify each public URL signed out. See [packaging and verification](docs/STANDALONE.md).
- The launchers are unsigned. Extract a single matching ZIP, open the launcher and leave it running. Local history remains under `~/.hamomo`. Chrome, Edge or Chromium must be available. For distribution of a server URL, use the authenticated HTTPS configuration.
- Local workflow checks exercised 156 selection and transfer cases across all four Mac choices. They included mismatched architectures, unassigned hosts, missing jobs, wrong revisions, malformed inputs, modified archives and draft changes during transfer. Strict types, lint, formatting, 172 unit tests, build and browser smoke tests passed.

## Entry points

- [Open the galaxy](https://lixiaonan354-lang.github.io/hamomo/#sky) on Pages, append `/#sky` to your own running service, or open `dist/Hamomo.html` and use the Launchpad. A direct link survives refresh and the back arrow returns to `#launch`. Public Pages and the single HTML file have two 15-second simulations and the full galaxy. They do not contact the target entered in the form.
- The independent site and desktop builds use the same map and include the server. Only test authorized public sites. Public runs retain the single, two-minute and fifteen-minute inspection options, same-origin protections and read-only budget. A 10,000-person cohort is synthetic. The real browser panel reports the number of browser sessions and sampled evidence separately.
- Drag in any direction, pinch or scroll, tap a point or search for an ID. The zoom range is 0.24× to 256×. `6` links to six peers, `17` has none. Check the user’s text in the personality editor before saving inferred values. New settings apply to later runs.

## Galaxy rendering and interaction

- `apps/web/src/features/society/galaxy.ts` projects a tilted spiral, distant citizens and dust. `orbit.ts` shares a camera model with the front page and volumetric gas. `camera.ts` keeps travel unbounded while rendering a local neighbourhood. One profile can reappear after long travel but has only one projected point and hit target per frame. The depth layer and glints add motion at the rim. Ambient particles carry no profile and create no links.
- `volume.ts` projects up to 147,456 samples on a worker and corrects the crop on camera movement. `starlight.ts` batches points in WebGL 2. `raster.ts` is the CPU path. `quality.ts` adjusts pixel budgets after sustained frame drops and recovers when idle. `lightshow.ts` creates an optional second worker only during an effect. Each worker has one frame in flight and a single pending update. Shared random draws are available without importing the citizen pool. No URLs, credentials or profile text cross into a render worker.
- Holding for 455 ms creates the lens. Its shadow follows the input on the main thread, while light follows 67 differentially rotating rings. The minimum zoom engages steerable warp. Visit the first profile for a binary pulse and an unconnected one for the whale. The sparkle menu offers four replays and local progress. Pointer cancellation, a second finger and dismissal stop the hold. Reduced motion defaults to a still view. The pause button can override it.
- `tools/assign-portraits.mjs` computes deterministic atlas choices for immediate contacts. Run `node --import tsx tools/assign-portraits.mjs` if the pool or the contact graph changes. Faces may recur across the wider catalogue.

## Verification

- Strict type checks, lint and formatting, 172 tests in 42 files, production build, smoke, offline build and end-to-end suites passed. The local HTTPS owner test included two real Chromium profiles, SSE, screenshots, two-tab logout, SQLite backup and a clean restore. No additional public target was tested for this milestone.
- Local checks covered 15 browser and viewport combinations, the offline document, a disabled worker, touch, keyboard, a held lens, repeated travel, all four effects, contacts, a personality save and reset, and a direct-link reload. WebKit exercised WebGL 2. Chromium and headless Firefox exercised software rendering. The managed Chromium file navigation restriction and the offline test path are documented in [Benchmarks](docs/BENCHMARKS.md).
- Run `npm run benchmark` and `node tests/galaxy.mjs` sequentially after a production build. Read both the browser timings and distinct completed effect poses. These are emulated displays. Real phones, long-term hosting and thermal behaviour still need verification on the intended hardware.
- Public desktop distribution uses the native checks and manual draft upload described in [ADR 018](docs/DECISIONS.md). Keep the branch, implementation tag, SHA-256 manifest, native run and published artifacts tied to one source tree. Never commit credentials or publish an owner access link.

## Next card

CARD-16 is ready to claim after checking the preceding tag and tree. A useful follow-up is to verify downloads on additional native desktops as hosted runners become available. Keep the complete Windows and Linux edition available throughout. Check the latest public assets before sharing a link for a particular Mac CPU.
