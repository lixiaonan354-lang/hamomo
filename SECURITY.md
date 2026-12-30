# Operating Hamomo safely

The public showcase is a static, synthetic demonstration. It does not run a browser on a submitted site. Host the static build if you want to share Hamomo. Keep the full service for a single trusted operator.

## Before you run

1. Choose a staging environment you control. Use disposable data and a clean operating environment. Ask the service owner about rate limits and maintenance windows.
2. Start with the smallest representative cohort and read-only mode. Confirm that GET and HEAD are safe on the application. Stop the mission if errors or latency rise.
3. Treat uploaded HTML, ZIPs and websites as executable content. Use trusted inputs. Do not mix test runs with production services, secrets or personal documents.
4. Keep the API on loopback or an isolated container network. Local mode relies on machine access. HTTPS site mode requires one owner password. Every authenticated device can start missions, change personalities and read all history and screenshots. There is no per-user isolation.

## Private mobile access

Use the [standalone site](docs/STANDALONE.md#english) for an owner-operated HTTPS deployment. Its reverse proxy forwards the original Host and Origin to an unpublished upstream and streams live events. Only the login page and its static assets, login handler, icons, web manifest and `/healthz` readiness text are available before sign-in. A signed-out `GET /api/missions` must return 401 at the public origin. Verify that check before entering private data. Disable shared caches and response buffering for HTML, API routes, images of target pages and event streams.

- Set `HAMOMO_STANDALONE=1`, one canonical HTTPS origin and a private `HAMOMO_OWNER_PASSWORD`. Never put credentials in URLs, Git, frontend variables, command-line arguments or a shared Compose dump. People with Docker or hosting administrator access can inspect configured secrets. Keep `.env.site` owner-readable only. Restart the service after rotating the password. Make sure the old sessions have stopped working.
- Verification uses a fresh salt and scrypt at startup. The application removes the password from its environment before launching browser workers. One check can be active at a time and eight attempts are allowed across the site in a rolling minute. Consider additional edge limits to keep a noisy client from blocking the owner.
- Random session identifiers live only in memory and an HttpOnly, Secure, SameSite=Lax host cookie. Up to eight devices or browser profiles can sign in, with a 12-hour expiry. Sign-out revokes that session and its open event streams. Restarting the application ends every session. The QR code contains the bare site URL. Backups contain private user data. Protect the volume and encrypt backup storage.
- If using a separate authenticated gateway with the legacy private client, require authentication on every route, preserve Host and Origin and set `HAMOMO_PUBLIC_ORIGIN`. This variable alone only allowlists an origin. Never expose the raw API port directly. Keep TLS verification enabled.

**Managed outbound connections** are optional. Set `HAMOMO_USE_ENV_PROXY=1` on the server only if a trusted HTTP(S) proxy is required. Configure the server's `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY` settings. Lowercase variables take precedence and `ALL_PROXY` is a fallback. If needed, set `NODE_EXTRA_CA_CERTS` in the launch environment before starting Node. Keep TLS verification enabled.

For public targets, the proxy must accept CONNECT to the validated IP on the default port. The request retains the original Host and TLS name. Proxies that require hostname resolution may reject the connection. The operator will see a connection failure without a direct retry or a finding against the website. The existing eight-second request timeout includes connection setup. The setting does not route loopback tests, uploaded files or model calls through this transport. Only use proxies you trust with test traffic.

## Guardrails

| Area            | Behavior                                                                                                                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intake          | Strict schemas, up to three active jobs with one live run at a time, up to 32 concurrent event streams.                                                                                                                                                             |
| Public URLs     | An explicit ownership declaration, default HTTP(S) ports, one concurrent same-origin request, one start per second, 45 requests shared across the mission. No POST, custom headers, load testing or soak. This declaration does not independently verify ownership. |
| Local targets   | Explicit `localhost`, `127.0.0.1` or `[::1]`. Sensitive ports and the configured service port are blocked. The shared HTTP transport allows eight concurrent requests at most, spaced at no more than 36 starts per second.                                         |
| Routing         | Validate DNS results and pin the address. Reject mixed/private answers and embedded credentials. Keep the hostname for TLS. No redirect following, ambient cookies or external OpenAPI references. Unsupported resources can reduce coverage.                       |
| Browser         | Separate contexts and explicit interception. Third-party resources and service workers are blocked. Scripts can still change a page locally. The local exploration option exercises selected controls. Browser automation is not an isolation boundary.             |
| API             | Only declared routes. Local JSON samples require read-only mode off and run once. The load phase excludes POST. No automated discovery or malformed traffic against user targets.                                                                                   |
| Circuit breaker | End load testing after five consecutive nonempty one-second windows at or above 95% failures. The lower threshold used to annotate charts is independent.                                                                                                           |
| Static inputs   | Up to six supported images or a static prototype, 8 MiB total uploaded content. ZIP expansion is limited to 100 entries and 16 MiB. Serve assets from memory. No install, shell or repository execution.                                                            |
| Container       | The Compose configurations run Chromium as a non-root user with a read-only root, temporary working directory, dropped capabilities and a separate data volume. The local edition publishes a loopback port. Site mode exposes only Caddy.                          |

The local intake preview is informational. You start any trusted build yourself. Avoid running Hamomo next to sensitive loopback services. Its guards limit accidental misuse and do not replace network isolation.

When timed observations are enabled, the browser shares its 45-request budget with three scheduled GETs. The clock starts after inspection. These readings measure reachability at three instants. They cannot establish uptime, concurrent capacity or completion of a user flow.

## Preview boundaries

Typing a URL runs a local vocabulary match on the hostname and path. It does not contact the destination. On the full service, confirming ownership with **Auto** enabled triggers one `POST /api/preview` after a short debounce. Manual mode offers **Read page once**. Public reads require authorization and share the mission transport's address and origin checks. Each invocation permits one GET without credentials, query, fragment, custom headers, redirects or script execution. The server accepts only a successful HTML response, bounds the body, inspects at most 256 KiB and returns terms from a fixed vocabulary. One preview can be in flight. Public previews have a 1.2-second cooldown and a separate budget from missions. Avoid previewing paths containing private data.

If the authorized public preview was inconclusive, automatic targeting can reuse the first successful browser render during inspection. It reads a bounded set of visible headings and navigation controls, skips form fields and marked private subtrees, and discards text after matching. No extra navigation is made for this step. The first visitor remains associated with the original evidence. Manual product types stay fixed.

File and API previews use a local Worker where available, with cancellation on replacement. No preview uploads the selected file to the service. Launching a local mission separately sends the configured inputs to that local server. The draft remains in page memory across tabs within the application. Language, theme, sensitivity and allowlisted directory filters can persist. Search text, raw files, product descriptions and preview HTML are excluded from those preferences.

## Evidence and privacy

The default configuration uses deterministic local rules. Model adapters run only after opt-in on a live mission. The provider sees a constrained prompt and a small set of numeric or categorical signals. A remote provider can retain those inputs and may charge for the request. Review its terms. No raw DOM, request body, screenshot or user-supplied free text is included in the model prompt.

Keys, custom headers and uploaded bodies are transient. Redaction strips query values, common secret formats and configured literal credentials from text evidence. Browser captures are suppressed for custom headers or target query strings. Images and uncommon application-specific strings can still contain personal information. Use fake data and inspect results manually. Changing the language does not translate raw exceptions or source code.

The public explorer tracks pending image, font, script and stylesheet requests in memory. It allows up to six additional seconds for them to settle. This does not change the set of allowed origins, the rate limit or request ceiling. The viewer loads an image on demand from the selected mission. A capture may be incomplete. Input fields and marked private regions are masked, but text elsewhere on the page can still identify a person. Capture URLs and image files are excluded from report exports.

Personality descriptions can contain private information. Use only invented traits. The full client sends the text (up to 500 characters) and the current values to the same-origin analysis route. Built-in rules run there without an external model. Confirmation saves nine numerical fields in SQLite. Restoring defaults removes the current override. Missions keep the numerical settings they started with. Static builds keep changes in browser storage. Avoid personal information even when using a private gateway.

The SQLite database is stored in `~/.hamomo/hamomo.sqlite` by default. Compose uses `/data` in a named volume. The app retains 30 terminal missions plus active work, up to 50 saved cohorts, and at most 5 MiB of JPEG evidence per mission. A single JPEG is limited to 500,000 bytes. Long runs preserve the latest 180 samples and aggregate peaks. Interrupted work is marked failed at startup. The offline showcase stores up to five recent mock reports in the browser when allowed. Clear the site's local storage to remove them.

Markdown, JSON and print use an allowlist. They omit raw credentials, image URLs and model responses. They can contain product names, sanitized paths, selectors, user-visible errors and suggested code. Check before sharing. Patches and model outputs are untrusted review material. Never apply them blindly.

## Reporting an issue

Use a private channel to the repository owner, or GitHub private vulnerability reporting if enabled. Include the affected revision, expected and observed behavior and a small synthetic reproduction. Keep credentials, private URLs, databases and unredacted screenshots out of public issues.
