# Hamomo · CARD-10-COPY handoff

The private mobile client, managed server connections and bilingual setup guide are complete. See [the board](TASK_BOARD.md) for the implementation revisions of `checkpoint/card-09`, `checkpoint/card-10` and `checkpoint/card-10-copy`.

## Entry points

- [GitHub Pages](https://lixiaonan354-lang.github.io/hamomo/) and the single-file `dist/Hamomo.html` use the synthetic showcase. They send no backend probes. Starting a demo does not contact an entered target.
- `docker compose up --build` serves the live application on `http://127.0.0.1:4100`. A phone can use an authenticated owner-only gateway to the full service. Configure the precise external origin, keep the upstream private and preserve the Host, Origin and event stream. See [mobile instructions](README.md#test-a-website-from-a-phone) and [security boundaries](SECURITY.md#private-mobile-access).
- Production Fastify serves the compiled frontend with a service marker. Only the full client checks health. It shares one connection state across pages, limits each check to five seconds and retries after 1.5 and 4 seconds. Manual reconnect, a return to the foreground and network restoration can recheck health. Stale results cannot replace the current state. The launchpad retains its form during outages. Changing a URL still clears permission. No recovery path submits a job.
- A public website shows **Test mode → Single inspection** (测试方式 → 单次检查). The internal preset `rapid` has a different label on loopback. **Read page once** only inspects text for suggestions. Choose **Launch mission** to start a live check.
- The 1–10,000 person editor controls a deterministic cohort. A representative Chromium squad supplies observations. Public tests require explicit permission, stay read-only and share a single worker, one request start per second and a 45-request budget. Optional managed proxy support preserves the vetted IP and TLS name. A proxy failure stops the run without reporting a site defect.
- SQLite stores mission snapshots and screenshots. SSE supports reconnecting to active runs. Check browser evidence separately from synthetic forecasts. Public checks have no load samples or overall release score. See [scoring](docs/SCORING.md).

## Verification

- TypeScript, ESLint, Prettier, 132 tests across 31 files, production builds, compiled-server smoke, offline packaging and browser scenarios passed. Recovery tests cover signed-out HTML, HTTP failures, cancellation, timeouts, stale responses, preservation of draft values and zero submissions on reconnect.
- The Compose smoke test passed with the current builds and locked production dependencies mounted read-only into the existing Hamomo Chromium image. A fresh multi-stage Docker build exceeded the available space on the VFS storage driver.
- A separate emulation matrix covered 320, 360, 375, 390 and 430 CSS pixels on WebKit, Chromium and Firefox. All 15 cases retained the URL and 2,357-person cohort through network changes. No horizontal overflow or unsolicited submission was observed. The matrix verified the display label for a public URL in Chinese, English and Japanese and sampled both themes. It did not establish physical-device performance.
- A separate authorized browser run against the project's own public showcase recorded HTTP 200 with screenshot evidence. The report separated an observed page visit from unverified business flows and withheld an overall score.

## Next handoff

The next scoped change can start at CARD-11. Keep owner-specific gateway URLs and data out of Git. Preserve separate static and live behavior, run `npm run check`, `npm run test:smoke`, `npm run build:offline` and `npm run test:e2e`, then record a new annotated checkpoint. GitHub CI publishes the static showcase only.
