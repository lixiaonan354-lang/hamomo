# Architecture decisions

## 001 · One contract, two delivery targets

TypeScript and Zod schemas live in a source-only workspace. Vite and esbuild resolve those same types and validators, so a static web build needs no server and a production server never executes raw TypeScript. The web app uses hash navigation for subpaths, stable locale keys and a pre-paint theme bootstrap. The small inline theme script must be included in a future Content Security Policy. Motion is isolated from state and respects reduced motion.

## 002 · Deterministic people, indexed selection and luminous points

A seeded O(n) generator keeps numeric traits and narrative choices in memory. Localization happens on demand. SQLite stores only the last 50 named cohort definitions. The API returns cohort IDs, full representatives and complete segment counts. Browser and server resolve the same IDs without transferring 10,000 dossiers.

Rank by role (35), distance from the target age interval (25, losing 2.5 per year), device (20), style (15), literacy plus sensitivity (5). Break ties in stable seed order. Pick 1–2 outliers, cover available devices, then prefer distinct role/network pairs. Ranking takes O(n log n) time and O(n) space with a bounded squad. Search scans O(n), ID lookup is O(1).

A typed-array additive raster uses cached fractional light kernels. Only visible canvases animate. Pointer hit-testing uses the rendered coordinates and a filtered set. The 1.7 megapixel budget and reduced-motion path keep updates bounded.

## 003 · Transient submissions and replayable missions

A strict submission envelope holds files, headers, provider settings and optional flow hints in memory. Only the public configuration and reduced event state enter SQLite. Reconnecting SSE clients start with a current snapshot. Long missions keep an aggregate peak record plus the latest 180 ticks. The browser shares the reducer and demo timeline, so an offline showcase needs no API and stores at most five reports.

Accept loopback HTTP targets on non-reserved ports. Validate every DNS answer, reject private and metadata ranges, forbid credentialed public runs, and pass one approved address to the next card for connection pinning. External HTTP traffic has a 45-request budget at 1 request per second. Uploaded prototypes stay in memory and archive entries have strict name, count and expanded size bounds. Commands for local source trees are previews only.

## 004 · One guarded transport for evidence and load

A browser process hosts no more than three local contexts or one public context at once. Chromium traffic is intercepted, isolated to the validated origin, and fetched through the same pinned-address transport as the bounded HTTP workers. Screenshots mask form fields and are disabled on requests with custom headers. SQLite limits JPEG artifacts to 5 MiB per mission and removes them with their parent. Unavailable Chromium yields a setup notice. Model providers receive categorical and numeric signals only.

Local test intensity ramps up to eight workers and 36 requests per second. Simulated user counts are separate from physical workers. Timing percentiles measure the response, while modeled P95 adds bandwidth delivery, delay and jitter. A circuit breaker stops persistent errors. Only repeatable reads enter the ramp. An explicit local JSON POST sample is sent once with read-only mode disabled. Negative contract cases run against an in-process disposable test fixture only. They are never generated against submitted servers.

## 005 · Reproducible community projections

The same shared scoring functions consume a completed telemetry window and the exact aligned citizen IDs for online and static missions. Scoring is linear in cohort size, then the UI receives one aggregate and a bounded stream of localized discussion posts. Simulated intent, NPS and return counts are clearly labeled as forecasts. Only explorers have a recorded action history. Storing aggregates and references keeps the snapshot small without serializing 10,000 profiles.

## 006 · Separate evidence, recommendations and scenarios

A bounded fix list is derived from validated findings and measured thresholds. Only syntactically restricted identifiers can enter templates. An explicitly selected provider can add one untrusted draft for the highest-ranked issue, with no target text in the request. The simulator preserves the report, caps additive lift, scores engineering and experience equally, and changes readiness thresholds independently of evidence. Export uses a whitelisted localized data transfer object with a second redaction pass.

## 007 · Keep the static demo independent and initialize the production engine eagerly

Publish only the Vite client under the repository subpath. A live service identifies itself through the same-origin HTML or an explicit development configuration, so a static page never needs a failed API probe. The standalone file inlines the client. Heavy workspaces load on demand. WebGL 2 batches all stars in one point draw, with a bounded Canvas 2D path for software rendering or lost contexts. A shared animation policy suspends obscured surfaces and honors reduced motion.

Keep the fix rules statically imported within the lazy demo module. A mixed static and dynamic import in the original production bundle could leave the rules uninitialized when the first mission was real. The fresh-process smoke test now runs an uploaded fixture before any demo and verifies redaction, screenshots and fixes. A single-origin, loopback-only Docker deployment keeps browser execution and SQLite separate from public hosting.

## 008 · Split the tagline where each language pauses

A fixed character width left one Chinese character on the second line and put the English sentence against an avatar at 681 pixels. Automatic balancing also split words in Japanese and Chinese. Let each translation choose two phrases and let CSS place them on separate lines below 760 pixels. The browser tests check the actual line count and the text and avatar rectangles on both sides of the breakpoints. This avoids a JavaScript resize listener and leaves the particle animation independent of layout.

## 009 · Separate targeting and forecasts from measured readiness

Match a fixed trilingual vocabulary locally, let manual choices take precedence and use an explicit single-page read for authorized live previews. Rank a 10,000-person pool once per targeting change. A count-only list update now slices the cached order. Median selection time fell from 5,015.04 to 4.53 µs across 120 sizes. The production entry grew from 194,318 to 205,446 gzip JS bytes and 9,381 to 10,362 CSS bytes. The Worker and archive parsers load on demand. Galaxy frame pacing stayed close to 60 Hz, with 58.76–59.51 frames/s in the final run and 59.01–60.00 at the prior checkpoint.

Require a completed interactive loopback run and usable local load evidence for a measured score. Give engineering and observed browser checks equal weight. Keep synthetic taste, votes and optional AI advice out of that baseline. Public runs skip load. Report format 2 preserves individual observations and exports null scores when evidence is insufficient. The suite grew from 62 to 108 tests, including metadata invariance, single-person cohorts, bounded previews, interrupted streams and unavailable storage. See [measurements](BENCHMARKS.md) and [scoring](SCORING.md).

## 010 · Give the low end of the audience slider more room

One phone screen cannot offer 10,000 distinct horizontal pixels. A segmented rail dedicates half its width to the first thousand citizens. A fixed local window, six full-range shortcuts, direct typing and single-person steps preserve exact integer selection. The visible rail owns touch and mouse input because some browsers can overwrite the selected count with native linear interpolation on release. A native range retains keyboard controls and accessibility semantics. Pointer movement is coalesced once per animation frame. Cancellation restores the starting value.

Each starfield keeps a selection mask alongside cached geometry. It reuses the mask for lighting and picking, leaving the orbital motion running during count changes. This trades a small per-canvas lookup table for fewer allocations while dragging. The public demo still launches a synthetic scenario and the local backend retains its own browser and request limits.

## 011 · Preserve the tap after a fast drag

On a touch screen, Chromium may use the next tap to stop an inertial scroll even after a horizontal swipe on a rail with vertical panning enabled. A local, non-passive touch listener cancels the browser default only for an active single-finger drag. This adds a small synchronous check on the rail. It leaves vertical scrolling, pinch zoom and normal button activation to the browser. The regression test releases at seven and immediately taps the plus button to require eight.

## 012 · Preserve validated destinations on managed networks

An operator may enable an environment proxy for public website reads. CONNECT carries the validated IP for HTTP and HTTPS, while Host and TLS identify the original site. This requires a trusted proxy that accepts IP destinations. A refusal stops the mission without retrying directly or blaming the target. The same timeout and request ceiling apply. Loopback and uploads stay outside this path. A separate authenticated gateway protects mobile access to the single-user service.

## 013 · Separate the installed edition from connection state

The production service marker selects the full client before its first health response. A temporary outage keeps the form in place and disables launch. One shared monitor bounds automatic retries, ignores stale replies and rechecks on foreground or network restoration. Reconnection reads health and history only. This adds a short wait on slow networks while protecting real test requests from silent simulation or duplicate submission. Static builds skip this monitor entirely.

## 014 · Verify the public test mode by its visible name

One internal preset covers timed loopback checks and a single public inspection. The launchpad test now asserts the selected display text before and after entering a public URL and reconnecting. This keeps the mobile instructions aligned with the interface while retaining the shared submission contract.

## 015 · Keep a citizen's identity stable across missions

A seeded, reciprocal graph gives the galaxy real edges within the simulated population. Isolated citizens keep zero edges. The renderer draws only the selected citizen's neighborhood. The server translates a description into bounded numerical traits with local multilingual rules, discards the text and snapshots confirmed changes for each mission. Automatic targeting may refine an uncertain website classification once from the first successful render. Explicit choices and prior reports remain intact. This limits language coverage but makes the inputs inspectable and keeps synthetic preferences outside the measured score. Optional timed public observations use the existing read-only request budget and remain separate from load telemetry.

Compared with `fff407e`, the phone-size Launchpad draw callback P95 fell from 3.5 to 1.1 ms while the larger embedded map regrouped at 57.27 versus 60.00 fps. Initial JS and CSS increased by 15.0 KiB gzip. The suite grew from 132 to 147 tests. See [measurements and limits](BENCHMARKS.md).

## 016 · Distinguish missing visual evidence from website defects

A public browser could capture the page after its load event but before a script requested its images. Hamomo now observes the browser's own visual requests and waits for 240 ms without activity, up to six seconds per public profile. No extra probe is issued. A timeout or a policy exclusion is described separately from a website error. The report opens masked captures for this mission on demand. Exported rows contain the limitation and omit image URLs. The tradeoff is a longer public inspection on asset-heavy sites. The suite grew from 147 to 153 tests.

## 017 · Run an independent single-owner site

The full application serves a separate 7,161-byte gzip login entry behind HTTPS. An opaque in-memory session protects both the API and already-open streams. This keeps credentials out of static builds and browser workers, at the cost of single-instance operation and sign-in after restart. SQLite volumes and verified snapshots preserve evidence across upgrades. Headless Shell with serial local profiles reduced the sampled peak from 699.26 to 357.46 MiB on one controlled prototype. Precomputed transparency and a smaller canvas raised the desktop login sample from 28.13 to 58.07 frames/s. The suite grew from 153 to 160 tests. See [measurements and limits](BENCHMARKS.md).

## 018 · Verify the files users download

CI tests the ZIPs assembled by one Linux build, including native extraction on Windows and macOS. Windows uses .NET because the standard runner lacked `unzip`. The exact source ZIP and SHA-256 manifest travel with those binaries. A maintainer can transfer them to a matching draft using the existing manual deployment command. Only that explicit transfer has release write access. Its shell checks the independent manifest digest and never executes the downloaded application. This keeps hundreds of megabytes of generated binaries out of Git history and leaves publication under operator control.

## 019 · Separate camera travel, the citizen catalogue and emitted light

The observer may pan without a boundary. Each of the 10,000 profiles has one projected position for both drawing and picking. Periods exceed the viewport, while depth, orbital shear, parallax and continuous haze change the scene as the observer travels. The same people can reappear. Dust never creates identities or relationships. One worker projects a bounded gas volume and an optional second worker draws a discovery to its own canvas. Each keeps at most one active frame and the latest pending state. Moving the lens stays on the input thread. This trades some extra memory for fewer stalls without sending any profile data to a worker. Reduced motion, unsupported workers and WebGL loss retain local drawing paths.

In the [touch benchmark](BENCHMARKS.md), moving the lens rose from 26.69 to 55.69 browser frames/s, with 49.83 distinct poses/s drawn in the worker. Warp dropped from 40.32 to 33.87 frames/s on the last software-rendered run. The initial gzip JavaScript grew from 225,222 to 236,883 bytes. The test suite grew from 160 to 172 cases.

## 020 · Match the desktop test to its actual CPU

GitHub reported insufficient hosted ARM64 capacity on both attempts for [the galaxy build](https://github.com/lixiaonan354-lang/hamomo/actions/runs/52754800310). No Apple silicon test ran on those attempts. The Apple ZIP now targets GitHub’s standard macOS 15 ARM64 image for verification. The Intel check stays on macOS 26 x64. The test verifies the requested archive, runner CPU and packaged Node runtime before it opens Chromium. This catches an Intel build running through translation. A queued or cancelled job cannot count as a pass. The application, package contents and release permissions stay the same.

## 021 · Publish the exact set of verified desktop builds

GitHub did not assign ARM64 hosts on two macOS images. Keep all four targets for every push. A maintainer can request an independent x64 run on main. The same target list selects the Node archives, native jobs and checksum entries. The draft transfer requires a successful matching run, its exact job set, an independently checked manifest and an empty draft at the expected revision. An unavailable platform cannot be relabelled as tested. The tradeoff is a fresh build to publish a smaller desktop set. The website and its mobile features are identical.

## 022 · Make desktop downloads independent of unrelated runner queues

Native macOS capacity can delay distribution to Windows and Linux users. On a manual build, maintainers choose both, one or neither Mac architecture. Every edition contains the same full application, Windows and Linux packages and independent site. A push still exercises all four targets. The upload job independently enumerates the same selection and rejects a different target set, an unsuccessful run or a digest mismatch. Its write permission stays confined to a manual transfer into an empty draft. This keeps the desktop downloads small and tested, at the cost of a separate full run for each release selection.
