# Hamomo v1.0.0 · Release handoff

All seven cards are complete. [Try the static demo](https://lixiaonan354-lang.github.io/hamomo/) or run `docker compose up --build` for a local live service on port 4100. The annotated release tag is `v1.0.0-hamomo-showcase`. Resolve the release revision with `git rev-parse 'v1.0.0-hamomo-showcase^{commit}'`. The board records the same revision in the follow-up metadata commit.

## Architecture

- React and Vite serve English, Simplified Chinese and Japanese, two scenarios, four guided steps and independent report languages. The public site runs synthetic data only. The offline artifact is built with `npm run build:offline`.
- The shared package generates 10,000 deterministic profiles, aligns a representative squad and projects evidence into segmented experiences, discussion, recommendations and an optional what-if score.
- Fastify controls Playwright and the bounded HTTP transport. Snapshots stream through SSE and persist in SQLite WAL. Keys and uploads remain transient. The default advisor works locally.
- The public deployment contains static assets only. Keep the live edition on a trusted loopback interface. See [security](SECURITY.md) for request caps, local sample POST rules, retention and evidence limitations.

## Verified for release

- TypeScript, lint with zero warnings, formatting, 62 tests in 21 files and production builds passed. The dependency audit reported no known advisories at release time.
- The production subpath and a network-disabled standalone document passed the two scenarios, cohort formation, citizen profile, discussion, patch copy, projections, report downloads, reduced motion and mobile tour checks with no browser errors or warnings.
- A fresh compiled service processed a real Chromium prototype. The two-minute loopback run exercised all three traffic phases, the terminal event, image readback and graceful shutdown. Compose configuration, non-root runtime, health, a fresh smoke run, exit code zero and a persistent report after restart were verified. The cloud build used a transient BuildKit CA mount for the environment's npm proxy.
- The [benchmark record](docs/BENCHMARKS.md) separates measured frame pacing and HTTP samples from scenario data. A software WebGL test exercised context loss. Physical GPU and phone performance will vary.

## Mobile presentation check

The `checkpoint/card-final-mobile` follow-up keeps each translated tagline in two phrases through 759 CSS pixels. The desktop wording and the simulation are unchanged. The browser suite checks phrase count, line count and avatar separation for all three languages at seven widths, including both sides of the layout changes. An additional 54-case sweep from 320 to 1440 pixels found no collisions or horizontal overflow. Type checking, lint, formatting, all 62 tests, the production build, the offline artifact, the live smoke run and both demonstration scenarios passed.

## Maintaining the release

Run `npm ci`, install Chromium, then run `npm run check`, `npm run test:smoke`, `npm run build:offline` and `npm run test:e2e`. CI packages the offline file and the Pages workflow publishes the current main revision after checks. Use the [walkthrough](docs/SHOWCASE_SCRIPT.md) for a one-minute presentation. No further relay card is pending.
