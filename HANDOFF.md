# CARD-03 · Intake and orchestration

Implemented all four intake modes, YAML/JSON and endpoint parsing, local source previews, guarded upload handling, session-only provider settings and a SQLite/SSE mission lifecycle. The two 15-second scenarios work server-side and in static builds. Live measurements wait for CARD-04 and return an explicit notice in this checkpoint.

All four gates passed with 18 tests. Headless Chromium verified invalid inputs, authorization, both scenarios, cancellation, history and completion in local and connected modes. npm audit reported no known issues.

Next is CARD-04 [H]. Attach a bounded real runner to the existing Job interface. Enforce the validated address and quotas for all browser and protocol requests, restrict API validation to controlled fixtures, capture evidence safely, and extend Mission Control. Do not persist the submission envelope.
