<p align="center"><img src="apps/web/public/mark.svg" width="68" alt=""></p>

<h1 align="center">Hamomo · 灰模</h1>

<p align="center">Trace a release risk from a browser failure to a citizen’s experience, then try a fix.</p>
<p align="center">
  <a href="https://lixiaonan354-lang.github.io/hamomo/"><b>Open the interactive demo ↗</b></a> &nbsp; · &nbsp;
  <a href="README.zh-CN.md">简体中文</a> &nbsp; · &nbsp;
  <a href="docs/SHOWCASE_SCRIPT.md">60-second walkthrough</a> &nbsp; · &nbsp;
  <a href="docs/BENCHMARKS.md">Benchmarks</a>
</p>

<p align="center">
  <a href="https://github.com/lixiaonan354-lang/hamomo/actions/workflows/ci.yml"><img src="https://github.com/lixiaonan354-lang/hamomo/actions/workflows/ci.yml/badge.svg" alt="Hamomo CI"></a>
  <a href="https://github.com/lixiaonan354-lang/hamomo/actions/workflows/deploy.yml"><img src="https://github.com/lixiaonan354-lang/hamomo/actions/workflows/deploy.yml/badge.svg" alt="Pages deployment"></a>
  <img src="https://img.shields.io/badge/Node.js-24-217345" alt="Node.js 24">
  <img src="https://img.shields.io/badge/TypeScript-strict-415abb" alt="Strict TypeScript">
</p>

[![Launchpad with two runnable scenarios](docs/images/launch.jpg)](https://lixiaonan354-lang.github.io/hamomo/)

## Try it in 15 seconds

<img src="docs/images/demo-qr.png" width="145" align="right" alt="QR code for the public demo">

Open [Hamomo](https://lixiaonan354-lang.github.io/hamomo/) or scan the code. Choose **Campus AI** or **Indie checkout**. Follow the live progress pill, select a citizen's comment and open its linked finding. Copy the suggested patch, then try Quick Wins. Switch languages at any point.

The public demo runs entirely in the browser. It uses labeled, synthetic telemetry and two fictional products. No account, API key or installation is required. Real browser tests run in the local edition.

<br clear="right">

## Choose the audience before starting

On a phone, the public demo puts the audience slider above the scenario cards. Tap `1` and drag to `7`. Tap any labeled tick to jump there. For a large group, drag close to the target and tap **Fine** to spread about 100 people across the rail. **Full** restores the 1–10,000 scale and keeps the selected count. Open **10k Society** to see the selected citizens light up.

[Phone controls](docs/images/mobile-count.png) · [Audience preview](docs/images/audience-zh.jpg) · [Optimization audit in Chinese](docs/OPTIMIZATION.md)

1. Try **Campus timetable for students and teachers on mobile** on the Launchpad. The preview shows a category, roles, devices and the number of matching roles in the selected cohort. Expand **Matched terms** to inspect the evidence.
2. Enter `2357` and use `+`, `−` or the arrow keys to adjust one person at a time. Values from 1 to 10,000 are valid. Paste grouped or full-width digits. Press `Esc` to discard an invalid draft. The two demo cards keep the chosen count and use their own fictional scenario profiles.
3. Use **Edit audience** to change roles, devices and age. Manual edits take precedence until you turn **Auto apply** back on. These are ranking preferences. Additional profiles fill the requested size when the matching group is smaller.

The preview uses a fixed English, Chinese and Japanese vocabulary and leaves uncertain categories open. It can inspect a description, a URL host and path, an HTML or ZIP entry point, or supported API definitions locally. Image previews use filenames and thumbnails only. In the local edition, **Read page once** optionally requests a single inert HTML preview. A public URL requires authorization first. Client-rendered content may need a short product description.

## What does the score mean?

A green HTTP response can hide a checkout button that is off the screen on a phone. A spike in latency can matter more to commuters than to a team testing on fiber. Hamomo gathers engineering evidence, estimates which groups may struggle, and shows how those estimates change under a proposed fix.

Check the browser log first. Eight successful page loads with zero clicks and no load samples establish only what happened during those visits. Public, read-only, API-only, static and incomplete runs withhold a release score. Their exports omit speculative scores, projected funnels and modeled reactions.

For qualified interactive loopback missions, engineering and measured browser checks count equally. The sender, aesthetic preferences, simulated votes and optional AI advice have no direct scoring weight. Demo scores remain illustrative. A simulated fix preserves the measured baseline. See the [evidence requirements and scoring rules](docs/SCORING.md).

## Run the full stack

From this repository with Docker Compose installed, run

```sh
docker compose up --build
```

Open [127.0.0.1:4100](http://127.0.0.1:4100). Chromium, a non-root service and SQLite storage are included. The published port is loopback-only. Use `HAMOMO_PORT=4410 docker compose up --build` if 4100 is busy. `docker compose down` keeps the named data volume.

**First real run** · Choose Prototype and upload a trusted HTML file or static ZIP. For a tested example, run `npm run test:smoke` after a local build. To check an already running container with Node 24, run `HAMOMO_URL=http://127.0.0.1:4100 npm run test:smoke`. The script creates a local mission and checks a recorded exception, mobile overflow, screenshot and CSS fix.

**Testing a host app** · Loopback in Docker points into the container. For a service on your computer, run Hamomo on the same host using the development instructions below. A repository path or Git URL produces a command preview. Hamomo never clones or executes it.

### Test a website from a phone

Open the full service through an authenticated, owner-only HTTPS gateway. The phone needs only a browser. The public Pages site and Instant demo use synthetic data.

1. Look for **Live tests available** under **New mission**.
2. Choose **Website** and paste the final HTTPS URL after redirects. Confirm permission only for a site you own or are authorized to test.
3. For an optional audience suggestion, tap **Read page once**. This reads the page without starting a mission.
4. Choose a cohort size. Keep **Test mode** set to **Single inspection**, then tap **Launch mission**.
5. Open **Verdict & Fixes** to check page loads, HTTP status, recorded steps and screenshots. A successful page load alone cannot confirm a login or checkout flow.

**If you lose the connection**, keep the page open and wait for a retry or tap **Reconnect**. The form keeps your URL and cohort size in memory. Reconnecting never submits a task. Check **Mission history** before starting another run if the network dropped after you tapped launch.

Chromium runs on the server. The phone controls the test and displays results. Loopback refers to the server, and a 10,000-person cohort does not send 10,000 requests. Keep the API private. See [private mobile access and managed networks](SECURITY.md#private-mobile-access).

## Inside a mission

```mermaid
flowchart TD
    U["Launchpad · URL, local app, API or prototype"] --> G["Schema, ownership, origin and budget checks"]
    G --> A["Audience selection"]
    A --> B["1 · Playwright squad<br/>Isolated Chromium sessions"]
    A --> L["2 · Load swarm<br/>Bounded HTTP workers"]
    B --> E["Steps, screenshots, failures and timing"]
    L --> E
    E --> C["3 · Synthetic society<br/>Up to 10,000 individual projections"]
    C --> P["Discussion, segments and experience radar"]
    E --> V["Readiness and proposed fixes"]
    P --> V
    V --> X["What-if simulation · Markdown, JSON and print"]
    E --> S["SQLite snapshots and live SSE"]
    S --> M["Mission Control"]
```

| Layer   | Observable output                                                                              | Limits                                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Browser | Steps, console exceptions, failed requests, accessibility signals and viewport screenshots     | 1–20 browser profiles, capped by cohort size. Up to three concurrent local contexts or one public context. |
| HTTP    | Requests, failures, QPS, latency percentiles, transfer rate, warm-up, steady and spike phases  | 1–10,000 virtual users describe the demand curve. Real workers and requests are capped separately.         |
| Society | Seeded profiles, group comparisons, projected NPS, five experience axes and threaded reactions | Predictions from the recorded signals. No human panel or observed retention is implied.                    |

Loopback targets support a two-minute Rapid Pulse, a 15-minute standard run and a bounded local soak. Budgets, cancellation and failure protection can end a phase early. Public checks and static uploads skip the load phase. The 15-second sandbox accelerates twenty illustrative samples.

## Gallery

| [10,000 individual profiles](docs/images/society.jpg)                       | [Group by visual taste or network](docs/images/sky.jpg)            |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Dark galaxy with a searchable citizen directory](docs/images/society.jpg) | ![Six interactive clusters](docs/images/sky.jpg)                   |
| **Live measurements and thresholds**                                        | **Trace a reaction back to the evidence**                          |
| ![Animated bandwidth and latency chart](docs/images/mission.jpg)            | ![Society discussion and experience scores](docs/images/plaza.jpg) |
| **Review a focused fix**                                                    | **Compare a proposed release**                                     |
| ![Overflow evidence and a CSS example](docs/images/fix.jpg)                 | ![Readiness and projected change](docs/images/verdict.jpg)         |

The starfield batches points in WebGL 2 and falls back to a CPU renderer when needed. Motion respects the operating system's reduced-motion setting. The English, Simplified Chinese and Japanese UI can change mid-run. Report language is independent.

Use `1`–`4` for the four workspaces, `T` for theme, `H` for mission history, `?` for shortcuts and `Esc` to close a dialog. Press `/` to focus citizen search by name or ID. Filters persist, search text stays in memory. Open a linked discussion from a recommendation and return without losing the selected simulated fixes.

## Performance

| Measurement                  | Linux x64, Chromium 156                             |
| ---------------------------- | --------------------------------------------------- |
| Generate 10,000 profiles     | 10.13 ms median, 67.59 ms P95                       |
| Align Campus AI              | 4.52 ms median                                      |
| 10k galaxy during regrouping | 58.76–59.51 frames/s across three emulated displays |
| Live chart                   | 59.01 frames/s, 16.8 ms P95 frame interval          |
| Two-minute local run         | 3,010 load requests, 34.0 peak QPS                  |
| Initial JavaScript and CSS   | 200.6 KiB and 10.1 KiB, gzip                        |

Measurements and reproduction instructions are in [Benchmarks](docs/BENCHMARKS.md). Frame rates vary by device, browser and power mode.

## Security and responsible testing

Use only trusted, disposable targets you own or have permission to test. Keep the live edition on loopback. It is a single-operator tool with no multi-user authentication. Public hosting should contain only the static demo.

- Public testing requires an ownership declaration. Only default HTTP(S) ports, same-origin reads, one in-flight request, one request per second and 45 requests total are allowed. No custom headers, POST, load phase or soak runs. An explicitly requested one-page preview is separate from the mission budget.
- DNS answers are checked before a connection is pinned. Private network ranges, metadata endpoints and redirects are excluded. Explicit loopback targets have a separate policy and a shared ceiling of eight HTTP workers and 36 starts per second.
- API checks use supplied GET or HEAD operations. A sample JSON POST runs once only on loopback with read-only mode disabled. Samples are excluded from the load phase. Malformed inputs are tested against in-process fixtures only.
- The default advisor runs locally. Optional OpenAI, Gemini, Anthropic and local Ollama adapters receive selected categorical and numeric signals only when configured for live runs. Never enter production credentials. Inspect logs, screenshots and exported snippets before sharing.
- Code samples and forecasts are suggestions. No patches are applied automatically.

See [Security boundaries and data lifetime](SECURITY.md).

## Development and deployment

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npx playwright install --with-deps chromium
npm run dev
```

Open [localhost:5173](http://localhost:5173). The Fastify health check is at [127.0.0.1:4100/api/health](http://127.0.0.1:4100/api/health). For a production-style single origin, stop development mode and run `npm run build && npm start`.

| Command                       | Purpose                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run check`               | Strict types, lint, formatting, tests and production builds                               |
| `npm run test:smoke`          | Start the compiled server with a temporary database, run real Chromium and verify cleanup |
| `npm run build:offline`       | Produce the self-contained `dist/Hamomo.html` for local demos                             |
| `npm run test:e2e`            | After the web and offline builds, test the subpath site and the offline file's contents   |
| `npm run benchmark`           | Measure the production build, frame timing, population generation and alignment           |
| `npm run benchmark -- --load` | Also run a two-minute benchmark against an ephemeral loopback fixture                     |

The React/Vite client lives in `apps/web`. `apps/server` contains Chromium orchestration, HTTP transport, SQLite and server-sent events. `packages/shared` holds runtime schemas, the population, simulation and recommendation models.

**Static deployment** · GitHub Pages uses GitHub Actions as its source. After successful checks on `main`, [the workflow](.github/workflows/deploy.yml) builds with the repository subpath and deploys the static assets. In a fork, select Settings → Pages → GitHub Actions, then run the workflow. Vercel uses [vercel.json](vercel.json). For another subpath run `BASE_PATH=/my-path/ npm run build -w @hamomo/web` and serve `apps/web/dist` there. Leave `VITE_API_BASE` unset for the static showcase.

[Architecture decisions](docs/DECISIONS.md) · [Milestones](TASK_BOARD.md) · [Release handoff](HANDOFF.md) · [演示与部署中文说明](README.zh-CN.md)
