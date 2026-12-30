# Hamomo · CARD-09 handoff

The full service now supports private mobile access on networks that require a trusted outbound proxy. Resolve `checkpoint/card-09^{commit}` or consult [the board](TASK_BOARD.md) for the implementation revision.

## Current architecture

- [GitHub Pages](https://lixiaonan354-lang.github.io/hamomo/) and `dist/Hamomo.html` are synthetic demos. The live edition serves Vite assets, Fastify APIs, SQLite history, screenshots and SSE from one origin. Start it locally with `docker compose up --build` at `http://127.0.0.1:4100`. A phone needs a private authenticated gateway to that service. See [private mobile access](SECURITY.md#private-mobile-access).
- `HAMOMO_PUBLIC_ORIGIN` allows one gateway origin. The gateway owns access control. `HAMOMO_USE_ENV_PROXY=1` enables an operator-managed HTTP(S) proxy for eligible public reads. The proxy receives the validated IP on CONNECT. Host and TLS retain the submitted name. Each request has one deadline for connection setup and reading. No target controls the proxy.
- Public preview requires explicit permission. Remote missions stay read-only, use one worker, start at most one request per second and share a 45-request ceiling. Failed proxy connections stop the run without assigning a site defect. A real public report includes observed browser steps and skips load testing and overall release scores. See [scoring](docs/SCORING.md).
- The multilingual React launchpad retains local intake analysis, the 1–10,000 person editor, continuous starfield and touch controls. The alignment model selects a small representative squad for Chromium. Forecasts remain separate from observed evidence.

## Verification

- Strict types, ESLint, Prettier, 127 tests across 30 files, production builds, compiled-server smoke, the offline build and browser scenarios passed.
- A loopback proxy fixture covered default-off behavior, bypasses, destination pinning, cancellation, deadlines and gateway refusals. Browser and API failures produced no website defect or prediction. The gateway check rejected foreign origins and public previews without authorization.
- A separate 390 × 844 touch emulation run submitted an authorized check of the project's own public showcase through the built server. It recorded one Chromium page load, HTTP 200, five steps, a screenshot, no clicks, no load samples and no overall score. This was a controlled service check. It did not verify a physical phone or a business workflow.

## Next handoff

CARD-10 can address connection recovery in the full web client. A failed initial health request currently leaves the client in demo mode even after the network recovers. Preserve the static edition's zero-backend behavior and never replay a submission automatically. Run `npm run check`, `npm run test:smoke`, `npm run build:offline` and `npm run test:e2e`. CI publishes only the static showcase from main.
