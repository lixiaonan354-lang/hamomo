# Hamomo · OPT-PASS-V1 handoff

The seven original cards, mobile follow-up and optimization pass are complete. The annotated checkpoint is `checkpoint/opt-pass-v1`. Resolve it with `git rev-parse 'checkpoint/opt-pass-v1^{commit}'`. The [board](TASK_BOARD.md) records the same revision in the metadata follow-up. The previous stable tag remains `v1.0.0-hamomo-showcase`.

## Entry points and boundaries

- [GitHub Pages](https://lixiaonan354-lang.github.io/hamomo/) serves a static, synthetic showcase. `npm run build:offline` builds `dist/Hamomo.html`. Only the local edition performs live browser tests. Start it from the repository root with `docker compose up --build` and open `http://127.0.0.1:4100`. To reach another development service on the host loopback, use the Node 24 instructions in the [README](README.md).
- The React and Vite Launchpad supports exact integer counts, previews and manual targeting. The directory stores allowlisted filters. A local Worker inspects HTML, ZIP and API definitions. Image previews use file names and thumbnails only. The optional live page preview is an explicit single request. No raw preview text goes to an advisor.
- The shared domain provides trilingual vocabulary, 10,000 deterministic profiles, stable cohort ranking and a representative squad of 1–20. The demo keeps the selected cohort count and its own fictional scenario. Modeled virtual users and concurrent workers are separate.
- Fastify runs the browser and loopback load engine. SSE reconnects to current snapshots. SQLite holds mission history. Public targets require authorization and skip load. Keep browser execution local and isolated. See [security and data lifetime](SECURITY.md).
- Measured reports require qualified browser and local load evidence. Report format 2 uses null overall and component scores for limited scopes and includes per-browser records. Legacy timings remain readable without imputing missing fields. See [scoring](docs/SCORING.md).

## Verification

- Clean `npm ci` and dependency audit, strict workspace types, lint and formatting, 108 tests across 28 files, production builds, compiled-server smoke, standalone build and end-to-end scenarios passed.
- The two-minute synthetic loopback fixture completed 3,010 load requests and exposed all five expected browser findings. Docker ran as the non-root user with a read-only root filesystem. Health, smoke, exit code zero and SQLite plus JPEG recovery after restart passed. The cloud build mounted its npm proxy CA transiently with BuildKit. No build secret is part of the repository or runtime image.
- The production subpath and network-disabled standalone checks covered precise counts, reversible targeting, local parsing, discussion links, simulated fixes, downloads, reduced motion and three languages. See the [audit](docs/OPTIMIZATION.md), [measurements](docs/BENCHMARKS.md) and [showcase script](docs/SHOWCASE_SCRIPT.md) for limitations.

## Next handoff

No further card is open. For the next scoped change, claim its ID, read this handoff and the task board, and preserve the static/live boundary. Re-run `npm run check`, `npm run test:smoke`, `npm run build:offline` and `npm run test:e2e`. Pushes to `main` run CI, then publish the static subpath after success. Keep real target records, credentials and private artifacts outside this public repository.
