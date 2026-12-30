# Hamomo · CARD-12 handoff

See [the board](TASK_BOARD.md) for the tagged implementation, [the Chinese guide](README.zh-CN.md#用手机实测网站) for the full client and [the release walkthrough](docs/SHOWCASE_SCRIPT.md) for the showcase.

## Entry points and boundaries

- Run `docker compose up --build` and open `http://127.0.0.1:4100` for the full application. Only the production Fastify client receives the service marker. Keep the upstream private. For a phone, use an authenticated gateway with the exact external origin. Forward Host, Origin and server-sent events. [Security](SECURITY.md#private-mobile-access) describes the requirements. A phone controls browser tests running on the server.
- [GitHub Pages](https://lixiaonan354-lang.github.io/hamomo/) and `dist/Hamomo.html` run the synthetic 15-second scenarios. The live client preserves the launch form on disconnect and never resubmits on reconnect. The static client skips backend calls.
- A public website has a single inspection or an inspection followed by 2 or 15 minutes of observation. The timed phase reserves three reads within the same 45-request ceiling. One worker, one start per second, explicit permission, validated addresses, same-origin read-only transport. No public load tests. Loopback tests keep their separate rapid, standard and soak modes.
- In automatic mode, authorization enables one script-free page preview. An uncertain general category can be refined on the first successful browser render from a small set of heading and navigation labels. No extra navigation. The first visitor stays in the evidence. The stream and exports show the refinement. Manual choices take priority. See [scoring](docs/SCORING.md) for the evidence thresholds. Missing evidence withholds the release score.

## Galaxy and citizens

- `features/society/Observatory.tsx` owns the modal, keyboard and inspector. `Starfield.tsx` coordinates the camera, gesture handlers, WebGL 2 / Canvas 2D stars and separate effects layer. Layer budgets, visibility and reduced motion control redraws. The camera frames contacts outside the inspector. Portrait artwork is reused for different citizens. Each ID is stable.
- `packages/shared/src/personas/relations.ts` generates reciprocal, bounded synthetic groups independently of screen position. Try IDs 6, 17 and 1 with the full cohort, then zoom out completely. A citizen with no contacts has no beams. `tools/render-nebula.mjs` reproduces the background textures.
- `personality.ts` handles local English, Chinese and Japanese text rules and nine bounded traits. Only confirmed values persist. Static storage stays in the browser, live storage uses SQLite. Server-side mission snapshots protect prior results. Clear a manual override to allow contextual adaptation again. No model key is required.

## Visual evidence

- `apps/server/src/engines/visualAssets.ts` waits for public browser resources already being requested. The quiet interval is 240 ms with a six-second deadline. The request policy remains unchanged. Policy-blocked images are excluded from site findings. The optional `ExplorerStep.visualLimit` records an incomplete view and is compatible with earlier reports.
- The mobile report offers masked captures within the browser log. The viewer validates the mission path, opens the image on demand and supports point-centered zoom. When available, early and late captures can be compared. Exports retain the limitation and omit image URLs.

## Verification

- TypeScript, ESLint, formatting, 153 tests in 38 files, all production workspaces, compiled server smoke, offline packaging, Compose configuration and the browser suite passed. The browser suite covers pinch, touch target sizes, reciprocal and isolated contacts, all three discoveries, editing citizen 10,000, persistence and reset.
- A controlled transport fixture completed full 120 s and 900 s observation windows with three reads each and no load samples. A separate mobile walkthrough used the live engine on our project website. A successful page load by itself does not verify checkout or login.
- Chromium, Firefox and WebKit passed 15 mobile form scenarios and 33 orientation checks. axe-core reported no violations in 24 tested states under selected WCAG tags. See [benchmarks](docs/BENCHMARKS.md) for measured frame intervals and limitations. Nine additional browser and screen combinations verified screenshot access, zoom and restore. Physical phone timing remains unverified.
- The existing Compose Chromium runtime passed with freshly compiled artifacts and matching locked dependencies mounted read-only, including the personality API and a 23-step prototype smoke run. No fresh image build on the space-limited VFS host. The isolated test container and temporary volume were removed.

## Next card

CARD-13 is unclaimed. Start with a clean checkout, verify the last milestone against the board, and confirm scope before implementation. Hardware validation on iOS Safari and Android Chrome would complement the browser emulation. Keep deployment URLs, local databases and target evidence outside the public tree.
