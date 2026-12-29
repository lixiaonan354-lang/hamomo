# CARD-04 · Browser evidence and bandwidth

Live targets now run the Playwright explorer and bounded load worker pool. Uploaded files are served through an in-memory, same-origin intercept. The evidence API, model adapter, filmstrip and chart have been added. For development run npx playwright install chromium or set HAMOMO_CHROMIUM to a compatible executable.

All four checks passed with 28 tests. Controlled HTTP/DOM fixtures exercised 500 responses, slow responses, console and page errors, overflows, broken images, screenshots, cancellation, API samples, ZIP and screenshot prototypes. A full rapid run took 117.4 s with 106 ticks, peak 34.8 QPS, maximum interval P95 of 134 ms and a clean server exit. These are host-specific numbers. Malformed boundary examples are confined to the disposable fixture.

Next is CARD-05 [L]. Use the common telemetry snapshot and exact aligned cohort to stream synthetic reactions, experience metrics and the filterable plaza. Keep model predictions visibly separate from observed evidence.
