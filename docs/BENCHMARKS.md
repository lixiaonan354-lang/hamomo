# Hamomo performance measurements

## Interactive galaxy · CARD-14

Measured on 30 December 2026 UTC using Linux x64, four logical CPUs, Node 24.22.3 and headless Chromium 156.0.8078.79. Build with `npm run build` before running either benchmark. Both use loopback, the production bundle and the 10,000-person catalogue. Browser timing varies with CPU load. These measurements cover touch emulation and software Canvas 2D. They cannot predict display refresh, power use or thermal throttling on a physical phone.

### Touch and animation

Run [`node tests/galaxy.mjs`](../tests/galaxy.mjs) from the repository root. The viewport is 390 × 844 CSS pixels at DPR 3. Each CDP touch sequence lasts about 5.7 seconds. Each replay uses a 4.12-second sample after its entrance. The first rate counts browser animation intervals, independent of CDP event delivery. The worker column counts distinct scene times acknowledged after drawing. The compositor may present fewer images. A dash indicates that the effect uses the main rendering loop.

| Operation            | Touch moves | Frames/s | P95 interval | Intervals over 35 ms | Worker poses/s |
| -------------------- | ----------: | -------: | -----------: | -------------------: | -------------: |
| Pinch                |         160 |    55.23 |      16.8 ms |                    6 |              — |
| Pan                  |         140 |    49.11 |      33.4 ms |                    9 |              — |
| Pinch while panning  |         158 |    56.00 |      33.3 ms |                    2 |              — |
| Hold and drag a lens |         159 |    55.69 |      33.3 ms |                    2 |          49.83 |
| Warp drive           |           — |    33.87 |      49.9 ms |                    9 |          32.42 |
| Binary pulse         |           — |    57.57 |      16.8 ms |                    1 |              — |
| Celestial whale      |           — |    59.03 |      16.8 ms |                    0 |          58.55 |

An earlier build of this card drew the light effects on the main thread. With the same gestures it averaged 26.69 frames/s dragging the lens, 40.32 during warp and 39.51 for the whale. Ordinary pans already averaged 58.43 frames/s. Moving the effects to a worker initially improved the browser clock while the moving disc still repeated frames. Transferring its display canvas once and updating the lens position independently reduced that delay. Worker completions can straddle the sampling window, so a worker rate can slightly exceed the frame clock.

### Panorama and grouping

`npm run benchmark` measures the production page for about four seconds per surface and counts actual canvas updates. The regrouping test switches modes once per second. The connections test selects HM-00006. Values are frames per second and the P95 time between frames.

| Viewport   | DPR | Embedded regrouping |     Full screen |       Six beams |
| ---------- | --: | ------------------: | --------------: | --------------: |
| 1380 × 930 |   1 |     59.75 / 16.8 ms | 56.27 / 33.3 ms | 58.76 / 16.8 ms |
| 1380 × 930 |   2 |     59.01 / 16.7 ms | 39.84 / 50.1 ms | 58.51 / 16.8 ms |
| 390 × 836  |   3 |     54.28 / 33.3 ms | 48.35 / 33.4 ms | 60.00 / 16.8 ms |

The compact map previously used a desktop-sized pixel budget on a 2× display. One complete run dropped to 29.88 frames/s during frequent regrouping. Four isolated repetitions of that stage ranged from 50.79 to 59.01 frames/s. With a separate 510,000-pixel CPU budget and unchanged group labels left in place, the next four reached 58.76, 57.26, 58.26 and 59.26 frames/s. The full-screen budget is separate.

On the same build, generating 10,000 profiles took a median of 18.64 ms and a P95 of 29.47 ms. Campus AI alignment took a median of 3.85 ms. The initial bundles were 236,883 bytes of JavaScript and 13,266 bytes of CSS after gzip. The live chart averaged 58.51 frames/s with a P95 interval of 16.8 ms.

### Quality recovery

One pass before automatic recovery recorded 44.07 frames/s over the first four seconds of the 390 × 836 panorama. Four additional starts with diagnostic timings reached 55.52–57.27 frames/s in the first four seconds and 56.50–59.56 in the next four. We could not reproduce the slowest pass consistently. The old pixel budget could decrease but could never increase within the same visit.

After assigning separate budgets, a run recorded 56.77, 59.01 and 59.50 frames/s in the three panoramas. For a comparison under the same touch protocol, that pass reached 53.74 frames/s during pan, 57.24 during the combined gesture, and 58.44 while dragging a lens. The tables above show the later run after the recovery adjustment.

The renderer now checks groups of 42 animation intervals. Seven or more above 23 ms lower the budget by one step. After at least four seconds of stable pacing, a quiet interval restores one step. Zoom, pan and discoveries defer restoration. The visible gas buffer stays intact until its replacement is ready. The first recovery check discarded all progress after three late frames in a window. The browser remained at low resolution for the full 24-second observation twice. The final controller counts windows with up to four late frames toward recovery. Windows with five or six late frames subtract half their duration.

A separate browser experiment delayed every second frame callback and removed the delay once the mobile canvas dropped from 513 × 1,111 to 447 × 967. It recovered to 513 × 1,111. The gas canvas contained light at both transitions. Pausing switched to 780 × 1,688. These are backing pixels on the same CSS viewport. This experiment checks transitions only and contributes no frame-rate data to the tables.

### Coverage and limits

A separate browser check covered Chromium 156, Firefox 162 and WebKit 27.2 in five viewport configurations per engine. It exercised the direct link, long press, pan, person search, unconnected and linked profiles, rotation, reduced motion and worker fallback. WebKit used WebGL 2. Headless Firefox reported unavailable WebGL acceleration and used Canvas 2D. The 375-pixel Firefox and WebKit cases opened the standalone file. Managed Chromium blocked a direct `file:` navigation, so its offline test loaded the same HTML with networking disabled. Automated WCAG checks covered the map, discovery menu, grouping, search, linked person and editor in three language and viewport combinations. They do not cover every assistive technology.

## Independent site · CARD-13

The owner sign-in entry uses 7,161 bytes of gzip HTML, JavaScript and CSS plus 257,110 bytes of WebP art. The form does not load the application bundle. Two CI checks cap the entry code at 20,000 bytes and its textures at 280,000. The signed-in application contains 225,222 bytes of initial JavaScript and 13,207 bytes of CSS after gzip, up 1,816 and 113 bytes respectively from CARD-12. The QR renderer loads only when opened. All application routes total 454,116 bytes of JS and 30,772 bytes of CSS after gzip.

### Sign-in motion

Linux x64, headless Chromium 156, local Caddy HTTPS, 180 frame intervals after warm-up. The first three viewports used mobile emulation at a device scale factor of two. The desktop used scale one. The frame rate is the observed rate of browser animation callbacks. Physical phones, display refresh and power draw were outside this measurement.

| Viewport   | Canvas backing pixels | Frames/s | P95 interval |
| ---------- | --------------------- | -------: | -----------: |
| 390 × 844  | 780 × 802             |    59.34 |      16.8 ms |
| 320 × 568  | 640 × 404             |    59.67 |      16.7 ms |
| 844 × 390  | 948 × 780             |    57.76 |      16.8 ms |
| 1440 × 920 | 957 × 920             |    58.07 |      16.8 ms |

The first implementation used full-screen blending and 446,532 bytes of dust textures. It reached 28.13 frames/s at 1440 × 920 in the same four-viewport sequence. A first pass with precomputed transparency reached 47.16. Cropping out the form reduced the desktop canvas from 1,324,800 to 880,440 pixels. Two separate 120-interval desktop checks then averaged 60.00 and 59.02 frames/s. Use `node tools/render-nebula.mjs entry` with FFmpeg and libwebp to reproduce the feathered spiral. The interactive society uses its own renderer.

### Browser workers

We measured a local in-memory HTML prototype with an intentional overflow, five real profiles and 10,000 synthetic citizens. These are sampled process PSS totals from Linux `/proc` for the application container, including Chromium and its children. The sampling probe and the external Caddy proxy were excluded. All variants completed 23 steps with five loaded profiles, screenshots and two layout findings.

| Runtime · Chromium 156.0.8078.159          | Peak sampled PSS |
| ------------------------------------------ | ---------------: |
| Chromium, up to three local contexts       |       699.26 MiB |
| Chromium, one local context                |       551.89 MiB |
| Chromium Headless Shell, one local context |       357.46 MiB |

The image uses Headless Shell. `HAMOMO_LOW_MEMORY=1` runs profiles sequentially and can take longer. Public requests were already serial. These samples cannot measure short spikes, filesystem cache or arbitrary sites. The rootless test daemon exposed a 16 GiB parent cgroup and could not enforce a per-container 512 MiB limit. Run `docker build -t hamomo-site:smoke .` followed by `npm run test:site -- --docker` to check the observed cgroup value and a two-profile fixture on a Docker host with memory controls. A successful run does not establish a general minimum memory requirement.

A separate [Ubuntu CI job](https://github.com/lixiaonan354-lang/hamomo/actions/runs/52726243330/job/163184174907) reported `memory.max = 536870912` bytes and completed the two-profile Docker fixture with that 512 MiB limit, including signed-in task streaming, JPEG access and logout.

## Visual evidence · CARD-12

After the capture viewer and translated notices, the production bundle contained 223,406 bytes of initial JavaScript and 13,094 bytes of initial CSS after gzip. Initial markup references grew by 419 gzip bytes of JavaScript. Across all routes the JS and CSS totals were 446,278 and 30,659 gzip bytes. The galaxy renderer and art are unchanged from the measurements below. The public capture wait belongs to the browser worker. It adds at most six seconds per profile and does not change navigation timing or the public request ceiling.

## Full-screen galaxy · CARD-11

Measured on 30 December 2026 UTC on Linux x64 with four logical CPUs, Node 24.22.3 and headless Chromium 156.0.8078.79. The production bundle ran under `/hamomo/` in Simplified Chinese. See [how to reproduce the tests](#run-it-yourself).

The [benchmark](../tests/benchmark.mjs) samples `requestAnimationFrame` for four seconds per surface after loading the font and allowing 570 ms for setup. The embedded map changes group each second. Full screen uses the rotating 10,000-person spiral. The connection test selects `HM-00006` and tracks the transparent layer with six animated beams. Once the selection settles, the background can be reused. These runs used the Canvas 2D fallback. The P95 callback measures JavaScript time for animation callbacks that drew on the indicated canvas. Frame timing includes the rest of the page. These measurements cannot predict physical display timing, battery life or every phone's performance.

| Surface         | CSS viewport · DPR | Backing buffer | Frames/s | P95 interval | P95 draw callback | Intervals over 22 ms |
| --------------- | ------------------ | -------------- | -------: | -----------: | ----------------: | -------------------: |
| Launchpad       | 1380 × 930 · 1     | 908 × 239      |    60.00 |      16.8 ms |            1.2 ms |                    0 |
| Regrouping      | 1380 × 930 · 1     | 847 × 390      |    60.00 |      16.7 ms |            2.6 ms |                    0 |
| Full screen     | 1380 × 930 · 1     | 1133 × 764     |    57.26 |      16.8 ms |            4.2 ms |                    7 |
| Six connections | 1380 × 930 · 1     | 1380 × 930     |    59.51 |      16.8 ms |            0.8 ms |                    1 |
| Live chart      | 1380 × 930 · 1     | 693 × 185      |    59.26 |      16.7 ms |            0.4 ms |                    2 |
| Launchpad       | 1380 × 930 · 2     | 1419 × 374     |    58.76 |      16.7 ms |            1.7 ms |                    3 |
| Regrouping      | 1380 × 930 · 2     | 1371 × 631     |    58.26 |      16.8 ms |            6.3 ms |                    7 |
| Full screen     | 1380 × 930 · 2     | 1133 × 764     |    58.51 |      16.8 ms |            4.6 ms |                    6 |
| Six connections | 1380 × 930 · 2     | 1467 × 989     |    59.26 |      16.8 ms |            0.7 ms |                    3 |
| Launchpad       | 390 × 836 · 3      | 486 × 374      |    59.75 |      16.8 ms |            1.1 ms |                    1 |
| Regrouping      | 390 × 836 · 3      | 712 × 780      |    57.27 |      16.8 ms |            5.7 ms |                    8 |
| Full screen     | 390 × 836 · 3      | 516 × 1105     |    58.76 |      16.7 ms |            4.7 ms |                    2 |
| Six connections | 390 × 836 · 3      | 644 × 1379     |    58.76 |      16.7 ms |            0.5 ms |                    3 |

The desktop panorama had seven intervals over 22 ms at 1×. This is why the table includes slow intervals alongside average frame rates. The renderer caps pixel counts per layer and reduces the star buffer when sustained delays are detected. Selecting a profile leaves the contact layer active. Pausing and enabling reduced motion both stop continuous redraws.

### Continuous touch input

A separate Chromium check used a 390 × 844 CSS viewport at 3× scale, the full application and the Canvas 2D renderer. With all 10,000 people visible at the start, we sent one- and two-finger input with the Chromium DevTools Protocol. Each gesture ran for about 5.7 seconds in two trials. The pinch changed the half-span from 37 to 127 CSS pixels and back, three times, and the visible magnification moved from 1× to 3.4×. A combined gesture also shifted the midpoint horizontally and vertically. No gesture opened a profile by mistake.

| Gesture                | FPS, trial 1 / 2 | P95 interval, trial 1 / 2 | Intervals above 35 ms, trial 1 / 2 |
| ---------------------- | ---------------: | ------------------------: | ---------------------------------: |
| Pinch                  |    58.09 / 59.65 |            16.8 / 16.8 ms |                              4 / 0 |
| Pan                    |    59.83 / 59.13 |            16.8 / 16.7 ms |                              0 / 1 |
| Pan and pinch together |    59.30 / 59.83 |            16.8 / 16.8 ms |                              0 / 0 |

The gesture trials are separate from `npm run benchmark`. [The end-to-end suite](../tests/e2e.mjs) verifies pinch scaling, contact selection and small-screen bounds without setting a machine-dependent FPS threshold.

### Population and bytes

| Operation                        |   Median |      P95 |
| -------------------------------- | -------: | -------: |
| Generate 10,000 profiles         | 16.10 ms | 28.50 ms |
| Align the campus audience        |  4.67 ms |  8.06 ms |
| Slice a previously ranked cohort |  4.37 µs |  7.53 µs |

The generation and alignment figures use twenty timed repetitions after a first run. Slicing uses 120 samples and excludes UI work. HTML-referenced JS and CSS total 222,987 and 13,094 bytes respectively after gzip. All JS and CSS total 445,047 and 30,252 gzip bytes. Assets other than JS and CSS, including portraits, background textures and the font, total 1,016,002 bytes as shipped.

### Comparison with fff407e

The preceding revision was built separately using the same lockfile and measured on the same host. Timings vary across runs. During an earlier CARD-11 pass, the phone-size panorama and network both measured 60.00 fps. For the final build, the same surfaces measured 58.76 fps. Both passes used synthetic profiles and emulated displays.

| Measurement                                 |           fff407e |           CARD-11 |
| ------------------------------------------- | ----------------: | ----------------: |
| Launchpad callback P95, phone size          |            3.5 ms |            1.1 ms |
| Launchpad callback P95, desktop 1× / 2×     |     10.6 / 8.1 ms |      1.2 / 1.7 ms |
| Embedded galaxy regrouping, phone size      |         60.00 fps |         57.27 fps |
| Embedded galaxy regrouping, desktop 1× / 2× | 56.02 / 57.76 fps | 60.00 / 58.26 fps |
| Median generation of 10,000 profiles        |           9.35 ms |          16.10 ms |
| Initial JS and CSS, gzip combined           |     220,701 bytes |     236,081 bytes |
| Other assets in the build                   |     240,270 bytes |   1,016,002 bytes |

The Launchpad takes less callback time, while the taller embedded galaxy on a phone now updates more pixels (712 × 780 versus 712 × 550) and regrouped a little more slowly in this trial. The generator is unchanged and cached at runtime. The scene adds art and code. The public bundle includes the still textures for dust and faces. Star positions, picking, beams, camera motion and particle effects run live.

## Historical measurements · OPT-PASS-V1

Measured on 29 December 2026 UTC on a Linux x64 cloud development machine with four available logical CPUs. Node.js 24.22.3, headless Chromium 156.0.8078.79. The default production build was served by Vite Preview under `/hamomo/`. Browser language was Simplified Chinese. Frame timing, HTTP performance and profile generation are separate experiments.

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
