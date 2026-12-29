# Hamomo performance measurements

Measured on 29 December 2026 UTC on a Linux x64 cloud development machine with four available logical CPUs. Node.js 24.22.3, headless Chromium 156.0.8078.79. The default production build was served by Vite Preview under `/hamomo/`. Browser language was Simplified Chinese. Frame timing, HTTP performance and profile generation are separate experiments.

## Current build · OPT-PASS-V1

The comparison uses the same four-CPU environment, production assets and demo data. The reference is the mobile follow-up at `589111c`. These are individual runs. Absolute times vary with scheduling, JIT compilation, power mode and garbage collection. The seeded population generator is unchanged.

| Operation                           | Previous median | Current median | Current P95 |
| ----------------------------------- | --------------: | -------------: | ----------: |
| Generate 10,000 profiles            |         9.99 ms |       10.13 ms |    67.59 ms |
| Full Campus AI alignment            |         7.64 ms |        4.52 ms |     7.89 ms |
| Resize an existing education cohort |     5,015.04 µs |        4.53 µs |    16.35 µs |

The directory now ranks once per targeting change and slices the sorted array for count-only edits. The Launchpad separately caches prefix sums for its role count. For the resize comparison, run the `resizeAudience` loop in [the benchmark](../tests/benchmark.mjs) with four warmups and 120 timed sizes. The reference expression was `align({ ...profile, cohortSize: size }, pool).societyCohort`. The new expression is `ranked.slice(0, size)`. The reference P95 was 10,495.57 µs. We compared all returned IDs and their order for the same input sizes. This measures list selection only. React, filtering and Canvas rendering take additional time.

| Surface         | Viewport · DPR | Backing buffer | Frames/s | P95 interval | P95 draw callback | Intervals over 22 ms |
| --------------- | -------------- | -------------- | -------: | -----------: | ----------------: | -------------------: |
| Portrait wave   | 1380 × 930 · 1 | 872 × 239      |    60.00 |      16.8 ms |            5.4 ms |                    0 |
| 10k galaxy      | 1380 × 930 · 1 | 847 × 390      |    59.51 |      16.8 ms |            3.8 ms |                    2 |
| Bandwidth chart | 1380 × 930 · 1 | 693 × 185      |    59.01 |      16.8 ms |            0.4 ms |                    3 |
| Portrait wave   | 1380 × 930 · 2 | 1391 × 381     |    58.51 |      16.8 ms |            8.9 ms |                    5 |
| 10k galaxy      | 1380 × 930 · 2 | 1289 × 594     |    58.76 |      16.8 ms |            7.7 ms |                    3 |
| Portrait wave   | 390 × 836 · 3  | 378 × 374      |    58.51 |      16.8 ms |            2.0 ms |                    5 |
| 10k galaxy      | 390 × 836 · 3  | 712 × 550      |    58.76 |      16.8 ms |            5.8 ms |                    3 |

The measured path was Canvas 2D in Chromium. The baseline galaxy ran at 59.01–60.00 frames/s in the three emulated viewports. Frame timings use requestAnimationFrame, which does not measure a physical panel or GPU presentation. The largest tested browser viewport was 1380 × 930 for this motion sample.

| Production assets            | Reference bytes | Current bytes |
| ---------------------------- | --------------: | ------------: |
| Initial JavaScript, gzip     |         194,318 |       205,446 |
| Initial CSS, gzip            |           9,381 |        10,362 |
| All JavaScript, gzip         |         281,695 |       414,378 |
| All CSS, gzip                |          21,602 |        22,948 |
| Images and fonts, as shipped |         240,270 |       240,270 |

The initial JS and CSS together grew by 11.8 KiB gzip for the targeting interface, validation and localized guidance. The inline Worker, archive inspection and parser fallback are loaded on demand. The self-contained file includes them for offline use.

### Repeatability and UI checks

An earlier pass on the same machine recorded 59.75, 59.50 and 59.26 frames/s for the galaxy across the three viewports. Generation median and P95 were 19.07 and 29.65 ms in that pass. Repeating the same 10,000-person generator creates allocation pressure. The application caches the pool for the session. The final run above had a slower generation P95 than the prior mobile checkpoint (44.86 ms). No speedup is claimed for generation or frame rate.

A separate Playwright sweep used 16 states per language, three languages, five light-theme widths (320, 390, 768, 1024 and 1440 CSS pixels) and seven dark-theme widths (320, 390, 560, 768, 960, 1280 and 1728). Across the 576 states checked, the sweep found no page overflow or clipped controls among the checked elements. Scrollable strips and code blocks were excluded. Automated accessibility checks with axe-core covered six screens in both themes. We adjusted the red text/background pair from 4.32 to 5.14, corrected the demo card accessible name and exposed the consensus chart as an image. Rechecking those screens reported zero violations for the WCAG 2.0 and 2.1 level A and AA tags. These checks do not establish full accessibility conformance.

### Loopback verification

A separate 119.63-second run used only the local fixture. Six contexts emitted 27 steps. The engine detected the intentional console error, exception, HTTP 500 and two viewport overflows. It returned an 11,829-byte JPEG. The 113 load windows included warm-up, steady and spike phases with 3,010 completed requests, zero failed load requests, 26.64 requests per sample and 34.0 peak QPS. Worst-window raw P95 was 67 ms, shaped P95 was 435 ms, and peak throughput was 31.3 KB/s. The social model generated 31 posts for 10,000 profiles. The load path targets the successful root, so its error count differs from the browser findings. This benchmark makes no claim about third-party capacity.

## Run it yourself

```sh
npm ci
npx playwright install --with-deps chromium
npm run build
npm run benchmark
npm run benchmark -- --load
```

The last command repeats the first set of measurements and also launches the loopback test. To avoid CPU contention, stop other builds and tests before measuring. Output consists of JSON records. The optional load fixture picks ephemeral loopback ports for both the server and target. It accepts no external target URL. No model provider is involved.

## Tagged v1.0.0 reference measurements

### Tagged v1.0.0 reference measurements

### Population and alignment

The script records the first call, then takes 20 timed samples of each function in Node using `performance.now()`. The median is the lower middle value and P95 uses the nearest rank. The alignment step ranks an existing pool, chooses a representative squad and computes distributions.

| Operation                          | First call |   Median |      P95 |
| ---------------------------------- | ---------: | -------: | -------: |
| Generate 10,000 seeded citizens    |   20.86 ms | 13.72 ms | 35.85 ms |
| Align 10,000 citizens to Campus AI |   14.09 ms |  7.36 ms |  9.38 ms |

These timings exclude React rendering, browser startup, network requests and model calls. The Launchpad generates just the first 128 profiles for its portraits. The full population is built on demand.

### Motion and frame pacing

The benchmark waits for fonts and a short settling interval. It records a 4.02-second window per surface. On the galaxy it switches between four groupings once per second. On the chart it observes the live Campus AI scenario. Display dimensions below are CSS pixels. DPR is emulated pixel density.

| Surface         | Viewport · DPR | Backing buffer | Frames/s | P95 interval | P95 draw callback | Intervals over 22 ms |
| --------------- | -------------- | -------------- | -------: | -----------: | ----------------: | -------------------: |
| Portrait wave   | 1380 × 930 · 1 | 882 × 239      |    60.00 |      16.8 ms |            4.1 ms |                    0 |
| 10k galaxy      | 1380 × 930 · 1 | 858 × 390      |    59.50 |      16.7 ms |            4.7 ms |                    2 |
| Bandwidth chart | 1380 × 930 · 1 | 703 × 185      |    59.75 |      16.8 ms |            0.2 ms |                    1 |
| Portrait wave   | 1380 × 930 · 2 | 1399 × 379     |    60.00 |      16.7 ms |            8.6 ms |                    0 |
| 10k galaxy      | 1380 × 930 · 2 | 1297 × 590     |    58.76 |      16.8 ms |           10.3 ms |                    4 |
| Portrait wave   | 390 × 836 · 3  | 378 × 374      |    59.75 |      16.7 ms |            1.9 ms |                    1 |
| 10k galaxy      | 390 × 836 · 3  | 712 × 550      |    60.00 |      16.8 ms |            5.2 ms |                    0 |

Frames/s is the browser animation clock rate during the test. The probe also requires actual canvas paints. The chart interpolates for 220 ms after a sample and sleeps between updates. In this run it recorded 196 draw calls. The galaxy recorded 236, 233 and 238 in viewport order. Draw callback time measures JavaScript up to submission and excludes compositor latency. It is useful next to the 16.67 ms nominal budget for a 60 Hz display.

All measured runs used the Canvas 2D fallback. WebGL 2 shader rendering and recovery from simulated context loss were checked separately in software. These figures do not characterize a physical GPU or phone. The renderer caps backing pixels, reuses sample kernels and pauses hidden or covered canvases. Reduced motion uses stable positions.

### Local browser and load run

`tests/local-load.mjs` starts a real Fastify production bundle, Chromium, a temporary SQLite database and an in-memory HTTP fixture. The fixture intentionally includes a console message, thrown exception, HTTP 500 subresource, slow response and a fixed-width section. Load workers request only its successful root document. The two parts therefore have different error counts.

| Observation                           |                   Measured value |
| ------------------------------------- | -------------------------------: |
| End-to-end duration                   |                         119.95 s |
| Browser profiles and steps            |             6 profiles, 27 steps |
| Findings                              | 5, including two viewport widths |
| JPEG read back via the evidence route |                     11,829 bytes |
| Warm-up, steady state and spike       |           114 one-second samples |
| Completed load requests               |                            3,063 |
| Load failures                         |                                0 |
| Mean requests per sample              |                            26.87 |
| Highest one-second QPS                |                             34.3 |
| Highest one-second raw P95            |                            87 ms |
| Highest one-second modeled P95        |                           431 ms |
| Peak payload transfer                 |                       31.6 KiB/s |
| Projected population, posts and fixes |                 10,000, 31 and 6 |

The run used 1,000 modeled users, six browser profiles, a 10 Mbps delivery cap and at most eight HTTP workers. The local transport spaces starts at 36 per second or slower. QPS reflects completed requests. Raw time-to-body excludes the modeled per-profile delay. Throughput counts body bytes divided by 1024, displayed in the UI as KB/s. The highest one-second P95 is different from a percentile of all requests in the run.

The benchmark verifies all three phases, JPEG signature, completion event, sample count parity with the stored report, request totals and a clean SIGTERM exit. It measures a bounded toy target and should never be presented as production capacity or 10,000 simultaneous browsers.

### Bundle audit

Sizes use Node's default `gzipSync` on each production asset. Initial assets are the module scripts, preload links and CSS referenced directly by `index.html`. All chunks include the lazy mission, society, verdict, demo and optional parsing paths.

| Assets                                               |   Bytes |
| ---------------------------------------------------- | ------: |
| Initial JavaScript, gzip                             | 194,298 |
| Initial CSS, gzip                                    |   9,370 |
| All JavaScript, gzip                                 | 281,678 |
| All CSS, gzip                                        |  21,591 |
| Images and fonts in the assets directory, as shipped | 240,270 |

HTML, the favicon, protocol overhead and caching are excluded. The optional single-file build inlines assets and is larger than the initial route. The repository CI also tests a fresh compiled server without running a demo first, a nested static path, offline content, exports and a mobile reduced-motion tour.

A repeat with the release bundle completed in 119.94 s, with 114 samples, 3,029 load requests, 34.0 peak QPS and 53 ms worst-window raw P95. It reproduced the five findings and six recommendations. The variation illustrates why this fixture is a regression check rather than a fixed-throughput target.

### Mobile typography follow-up

The same machine ran `npm run benchmark` after the small-screen line break change. The 10,000-point galaxy averaged 59.01, 59.50 and 60.00 frames/s in the three viewports above. The P95 frame interval was 16.7 ms in each. The portrait wave ranged from 59.26 to 59.75 frames/s. The chart averaged 59.26 frames/s. The initial JavaScript and CSS grew by 20 and 11 gzip bytes to 194,318 and 9,381 bytes. The measurements above remain the reference for the tagged 1.0.0 release.
