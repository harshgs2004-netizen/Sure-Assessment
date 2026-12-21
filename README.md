# Credit Health Coach

Credit Health Coach turns a credit report into a reviewable action plan. It combines deterministic credit findings and loan calculations with optional Gemini explanations and drafts. The dashboard shows how an illustrative score band could affect a home loan payment; it does not predict bureau or lender decisions.

## What it does

- Explore five synthetic borrower profiles or upload a PDF report.
- Review score factors, possible report errors, utilisation, FOIR, and estimated loan value.
- Try a local payment simulator and track plan actions.
- Draft a dispute after explicitly confirming a possible error, or draft a lender repricing request when the calculated precondition is met.
- Save uploaded report details and progress encrypted in MongoDB, detect duplicate PDFs, and delete an uploaded report from its dashboard.
- Use Gemini for wording only. Finance values, findings, and action parameters are computed and validated by app code.

## Run locally

Requirements: Node.js 20 or later and npm.

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI`, `MONGODB_DB_NAME`, `GEMINI_API_KEY`, and a unique `APP_ENCRYPTION_KEY` (32 random bytes encoded as base64 or 64 hex characters). Keep `.env.local` private.
3. Install and run:

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. Persona profiles work without MongoDB. PDF uploads and persisted progress need a reachable MongoDB database and the encryption key. Gemini wording falls back to deterministic templates if its API is unavailable.

## Commands

```sh
npm test       # unit and route tests
npm run lint   # TypeScript check
npm run build  # production build
npm run seed   # warm synthetic persona plan cache in MongoDB
```

## Architecture

- Next.js App Router, TypeScript, Tailwind CSS, Zod, MongoDB, `pdf-parse`, and Google GenAI SDK.
- `lib/finance` contains EMI, FOIR, eligibility, and illustrative rate-band calculations.
- `lib/rules` and `lib/actions` produce deterministic findings, action candidates, and priorities.
- `lib/parse` extracts PDF text and maps known report fields; the original file is discarded after parsing.
- `lib/ai` masks prompt inputs, validates generated language and numbers, and caches outputs.
- Uploaded report state is AES-256-GCM encrypted before MongoDB storage. The report and analysis snapshot restore dashboard progress with one report read.

## Privacy and safety

The included personas are synthetic. Do not commit real reports, personal information, encryption keys, database credentials, or API keys. PDF upload requires consent; the PDF bytes are processed in memory and are not stored. Parsed report details remain until the user deletes the report. API rate limits are process-local for this demo and should be replaced with a shared limiter for a multi-instance deployment. The app has no account authentication and is intended as an interview demonstration, not a public consumer credit service.

Estimates are educational. Rate bands are illustrative, not lender quotes. The app is not a credit bureau, lender, legal adviser, or guarantee of approval or score changes.

## Current limitations

- Parser mapping was exercised with synthetic CIBIL-style PDFs; real-report accuracy has not been measured.
- Illustrative rate bands do not represent a lender offer.
- Upload ownership is not protected by user authentication. Do not expose the demo as a public service with real user reports until authentication and per-user authorization are added.
- A public deployment is not configured in this repository yet.

See [`docs/DECISIONS.md`](docs/DECISIONS.md) for implementation choices and [`docs/PITCH.md`](docs/PITCH.md) for the presentation outline.
