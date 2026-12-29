# Hamomo · CARD-08-TOUCH handoff

The mobile audience controls, starfield and fast swipe follow-up are complete. Resolve the annotated checkpoint with `git rev-parse 'checkpoint/card-08-touch^{commit}'`. The [board](TASK_BOARD.md) records the same revision in a metadata follow-up. Earlier checkpoints include `checkpoint/card-08`, `checkpoint/opt-pass-v1` and `v1.0.0-hamomo-showcase`.

## Entry points and boundaries

- [GitHub Pages](https://lixiaonan354-lang.github.io/hamomo/) serves the static, synthetic demo. `npm run build:offline` embeds it in `dist/Hamomo.html`. For real browser tests, start the local edition with `docker compose up --build` and open `http://127.0.0.1:4100`. To target a development service on the host loopback, use the Node 24 instructions in the [README](README.md).
- The React and Vite Launchpad shares an integer cohort size with the citizen directory. On narrow static screens the editor appears above the demo cards. The setup form can return to it. A manual draft survives breakpoint changes. Full-range ticks, a fixed fine window and the numeric field update the same value. The two scenarios, guided tour and quick demo use the selected size with their own fictional preferences.
- The slider batches horizontal moves into animation frames and commits the final pointer position on release. A native listener on each rail blocks the default action only during a one-finger horizontal drag. Keeping this listener scoped preserves scrolling and zoom while preventing a fast swipe from swallowing the next button tap.
- The starfield caches geometry by population and view. A per-canvas mask controls picking and illumination. Count changes leave the orbit running. Global search opens the directory. A manual directory filter can narrow the visible group independently of the chosen cohort.
- The shared domain ranks 10,000 deterministic profiles for the chosen target. A local Worker inspects HTML, ZIP and API inputs. Image previews use names and thumbnails. The optional live page preview requires an explicit request. Raw preview text stays outside advisor prompts.
- Fastify runs browser checks and the loopback load engine. The representative squad has 1–20 members. Modeled load, actual browser concurrency and cohort size are independent. Public targets require authorization and skip load. SQLite stores missions and SSE reconnects to current snapshots. Follow [security and data lifetime](SECURITY.md).
- Measured scores still require qualified browser and local load evidence. Format 2 exports null scores when evidence is insufficient and preserves individual browser records. See [scoring](docs/SCORING.md).

## Verification

- Strict workspace types, ESLint and Prettier, 119 tests across 29 files, production builds, compiled-server smoke, offline build and the browser scenarios passed. The mobile regression covers release, cancel, vertical scrolling, a fast swipe followed immediately by a one-person step, invalid drafts across a resize, two-way count sync and exported audience totals. The automated guide exported seven citizens, then the checkout scenario ran at the full scale.
- The scale tests cover all 10,000 input values and coarse plus fine reachability on six rail widths from 200 to 617 CSS pixels. One-off browser probes exercised 15 viewport widths, three languages, light and dark themes, and both scales on Chromium, Firefox and WebKit. The headless Firefox host disabled WebGL 2 and used the Canvas fallback. These probes used emulation. An additional Chromium check confirmed a two-finger pinch changed the viewport scale and preserved the count. Physical device feel is still a useful follow-up.
- Existing [audit](docs/OPTIMIZATION.md) and [measurements](docs/BENCHMARKS.md) describe their respective earlier checkpoints. No changes were made to public target access, scoring or backend limits in this card.

## Next handoff

No card is open. The next scoped change can start at CARD-09. Read the board and this handoff, preserve the static and live boundaries, and run `npm run check`, `npm run test:smoke`, `npm run build:offline` and `npm run test:e2e`. A successful CI push to `main` publishes the static subpath. Keep real target records, credentials and private artifacts outside the public repository.
