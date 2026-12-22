# Decisions

## Phase 0

- Use Google's `@google/genai` SDK and the provided Gemini model environment variables instead of Anthropic. The user explicitly requested Gemini, overriding the Anthropic references in the original TRD and implementation plan.
- Keep the MongoDB connection lazy and cached on `globalThis`; health checks report application availability without requiring a database ping.
- Use the UI/UX design specification's neutral text identity and CSS variable palette as the initial foundation.

## Phase 2

- For an active loan missing `emiAmount`, estimate its monthly EMI as 2% of the current balance. This is a simple placeholder because the report model contains no rate or remaining tenure for that account; keep the value visibly described as estimated when it reaches the UI.
- The Phase 3 persona acceptance criteria require Rohan's FOIR to be tight or high, while the originally listed car EMI and card minimum dues produce a comfortable ratio. Added a synthetic ₹16,000 personal-loan EMI to preserve the specified ₹90,000 income and ₹14,000 car EMI while making that expected FOIR state true.

## Phase 6

- Use Next.js Webpack mode for development and production builds on this Windows workspace. Turbopack cannot create the junction it needs while tracing pnpm's MongoDB package link, so the default build fails with an access-denied error.
- Keep Google's fixed credit knowledge reference at the start of every Gemini prompt. Gemini 2.5 handles implicit prompt-prefix caching automatically; the short reference is below the explicit cache size floor, so a separate provider cache object would add setup without caching this content. Generated plan and issue output still use the app's SHA-256 MongoDB cache.
- Stream a deterministic plan immediately, followed by a complete validated Gemini plan if available. The model response is buffered and validated server-side before any model-authored wording is sent to the browser.
- Treat the optional monthly debt-reduction amount as one shared budget. Schedule overdue and card payments sequentially in their deterministic priority order, and leave the plan budget-free when the user has not supplied an amount. This avoids implying that the same monthly surplus can fund several accounts at once.
- Keep plan evidence and payment schedules deterministic in the interface even when Gemini supplies alternate wording. Use the report date, account balance, limit, masked account suffix, and observed payment facts to show why each step appears.
- Use `gemini-3.5-flash-lite` as the fast and strong default after live validation: the supplied key returned 404 for `gemini-2.5-flash` and generated text successfully with `gemini-3.5-flash-lite`.

## Phase 7

- A dispute's sent date and completed action are tracked in the current dashboard session. Cross-reload persistence is left to Phase 9, which owns action status and derived-record persistence.

## Phase 8

- Use synthetic CIBIL-style PDF fixtures for parser checks because no real sample report was provided and the project rules prohibit committing personal credit data. Real-report mapping accuracy remains unmeasured until a safe sample is supplied.
- The original PDF is processed in memory and discarded. Parsed fields are stored in MongoDB for dashboard use; the consent text says self-service deletion is not available yet, with that control scheduled for Phase 9.

## Phase 9

- Uploaded report data and its latest computed analysis are stored together as AES-256-GCM encrypted JSON. Indexed findings and action collections hold encrypted per-report snapshots, while the single encrypted report document is the dashboard reload source.
- Duplicate uploads are detected by SHA-256 of the PDF bytes and reuse the existing report. The PDF bytes themselves are never persisted.
- Deleting an uploaded report cascades through findings, actions, disputes, and cache links. Shared cached wording remains while another report still references it.
- The progress tracker persists finding responses and action statuses for uploaded reports. Sample persona progress remains session-local.

## Phase 10

- Add a process-local fixed-window API limiter with stricter limits on report upload and AI draft routes. This provides a small demo guard without introducing a Redis dependency; a public multi-instance deployment needs a shared limiter.
- Public deployment is deferred because no hosting target or deployment credentials are configured. The app also has no account authentication, so public use with real reports requires per-user authorization first.
- Keep `pdf-parse` external to the Next.js server bundle because its bundled module initialization fails in the development route. Version the deterministic mapper so duplicate uploads are reprocessed after parser improvements while retaining the same report ID and optional profile inputs.
