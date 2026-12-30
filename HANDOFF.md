# Hamomo · CARD-14-DISTRIBUTION handoff

[The board](TASK_BOARD.md) records the implementation tag and the following board-only commit. [CARD-14](https://github.com/lixiaonan354-lang/hamomo/tree/checkpoint/card-14) contains the live galaxy. The release revision added native CPU checks. This distribution revision adds an explicit x64 selection. The application, self-hosting contracts, individual desktop binaries and browser budgets are unchanged.

## Distribution checks

- [ADR 021](docs/DECISIONS.md) describes the manual x64 edition. Use the same `x64_only` selection in both workflows. Unchecked builds include Apple silicon. The three x64 systems still require fresh successful tests. One missing job, changed archive or mismatched revision must block transfer. Publish only the files in a matching draft. The independent site is complete in both editions.
- The source ZIP includes the board. On a push, CI builds all four desktop ZIPs on Linux and hands the actual files to the native jobs. Linux runs the extracted app locally. On Windows, macOS 15 for Apple silicon and macOS 26 for Intel, compare the runner architecture and the packaged runtime before the real browser check. See [ADR 020](docs/DECISIONS.md).
- A job with no runner has not executed any test. On CARD-14, Linux, Windows and Intel Mac passed. GitHub cancelled both Apple silicon attempts before assignment. The next revision confirmed the same capacity issue on macOS 15. Check the latest run on main before using a release. Preserve the native checks and the independent SHA-256 comparison when transferring files to a draft. See [Hosting and migration](docs/STANDALONE.md).
- Locally, the extracted Linux ZIP opened Chromium and wrote a test database. Negative fixtures rejected a mismatched target, runner architecture and bundled runtime. The CARD-14 source ZIP rebuilt without a Git checkout from the local dependency cache. The resulting web assets and offline file matched the main build byte for byte.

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

CARD-15 is ready to claim. Verify the preceding tag, task board and clean checkout first. A useful follow-up is a physical-phone pass on an owner-controlled HTTPS host when available. Check prolonged dragging, memory and temperature, Safari background/resume, and a backup restore before relying on that deployment for stored reports.
