# Credit Score Improvement Solution: Implementation Plan (for a coding agent)

Version 2.0 | Read `01_PRD.md`, `02_TRD.md`, and `03_APP_FLOW.md` first. This plan sequences the work.

---

## 1. Instructions for the Agent

### Goal
Build and deploy a working web app that helps users improve their credit score, showing the money value of improvement on a home loan. It is an interview assessment submission, so correctness, clarity, and a smooth demo matter more than breadth.

### Operating rules
1. Work phase by phase in the order below. Do not start a phase until the previous phase's acceptance checks pass.
2. Write tests alongside the code. Finance, rules, ranking, and validators must have unit tests before UI work depends on them.
3. Deterministic code computes every number. The LLM never calculates amounts, scores, rates, EMIs, or flags.
4. Every estimate shown in the UI is labelled "estimated"; rate bands are labelled "illustrative".
5. Never commit real personal data or real credit reports. Use synthetic personas only.
6. Never put API keys in client code or in the repository. Use environment variables and `.env.example`.
7. Keep functions small, typed (TypeScript strict), and documented where the logic is non-obvious.
8. If something in the docs is ambiguous, choose the simplest option consistent with the PRD, note the decision in `docs/DECISIONS.md`, and continue.
9. Commit after each phase with a clear message. Keep the app runnable at the end of every phase.
10. Stretch items (chat, trend chart) are built only after everything else passes.

### Commands the repo must support
```
npm run dev        start the app
npm run build      production build
npm test           run all unit tests
npm run seed       load personas, findings, finance results, and cached plans into MongoDB
npm run lint       lint and type check
```

### Stop conditions (ask for human input)
- A required credential (MongoDB URI, Anthropic API key) is missing.
- A test vector in the TRD fails and the cause cannot be found in the implementation.
- A requirement in the PRD conflicts with another.

---

## 2. Phase Overview

| Phase | Name | Output |
|---|---|---|
| 0 | Foundation | Running Next.js app, DB connection, shared types and formatting |
| 1 | Schema and personas | Zod schemas, five persona files, knowledge block, validator |
| 2 | Finance modules | EMI, FOIR, rate bands, with test vectors |
| 3 | Rules engine | Findings and factor statuses, with tests |
| 4 | Actions, ranking, simulator | Ranked plan with rupee impact, simulator function, template plan |
| 5 | Dashboard UI | Full dashboard on personas, no AI yet |
| 6 | AI layer | Streaming plan, suspected issues, validator, cache |
| 7 | Dispute and reprice | Both letter flows with user confirmation and drafts |
| 8 | PDF upload | Upload, parse, map, fallback, optional details form |
| 9 | Persistence and progress | Saved reports, action status, progress summary, delete-my-data |
| 10 | Hardening, deployment, presentation assets | Public deployment, README, pitch outline |
| 11 | Stretch | Chat panel, trend chart |

---

## 3. Phase 0: Foundation

**Goal:** a clean running foundation.

Tasks
- [ ] Create the Next.js app (App Router, TypeScript strict, Tailwind).
- [ ] Install: `mongodb`, `zod`, `pdf-parse`, `recharts`, `@anthropic-ai/sdk`, `vitest`.
- [ ] Create the folder structure from TRD section 3.
- [ ] Add `.env.example` with the variables in TRD section 15.
- [ ] Implement `lib/db.ts` with a Mongo client cached on `globalThis`.
- [ ] Implement `lib/format.ts`: Indian currency formatting (lakh and crore grouping), percent, dates.
- [ ] Add a `/api/health` route and an `npm test` script with one passing placeholder test.
- [ ] Create `docs/DECISIONS.md`.

Acceptance
- `npm run dev` starts; `/api/health` returns OK; `npm test` passes; formatting helper has tests (for example 5000000 formats as ₹50,00,000).

---

## 4. Phase 1: Schema and Personas

**Goal:** a stable data contract and realistic test data.

Tasks
- [ ] `lib/schema.ts`: Zod schemas and inferred types for Report, Profile, HomeLoanContext, Account, Enquiry, Finding, Action (TRD section 4).
- [ ] `data/personas/` with five JSON files matching the PRD persona table:

| Persona | Key data |
|---|---|
| rohan | score 662; 3 cards, overall utilisation about 80%; 2 missed EMIs in last 12 months; net income 90,000; car loan EMI 14,000; planned home loan 50,00,000 over 240 months |
| meera | score 790; 1 card at about 12%; clean history; oldest account about 6 years; net income 1,20,000; existing home loan outstanding 40,00,000 at 8.9% with 216 months left |
| arjun | score 705; 6 enquiries in last 4 months; accounts under 1 year old; net income 75,000; planned home loan 35,00,000 over 240 months |
| sana | score 720; a closed loan with a non-zero balance; a duplicate card entry; net income 1,00,000; planned home loan 45,00,000 over 240 months |
| vikram | score 610; active overdue amount; one settled account; several EMIs; net income 70,000 |

- [ ] A loader that validates every persona against the schema and fails with a readable error.
- [ ] `data/knowledge/credit-factors.md`: short plain-language explanations of payment history, utilisation, credit age, mix, enquiries, FOIR, and what a rate band means.
- [ ] Use realistic lender names, dates, and payment histories (month-by-month DPD).

Acceptance
- All five personas validate; a deliberately malformed persona fails with a clear message.

---

## 5. Phase 2: Finance Modules

**Goal:** correct, tested money maths.

Tasks
- [ ] `lib/finance/emi.ts`: `emi`, `totalInterest`, `principalFromEmi` exactly as in TRD section 5.1.
- [ ] `lib/finance/foir.ts`: `computeFoir`, `emiCapacity`, `eligibleLoan`, `clearingGain`, plus obligation aggregation (loan EMIs plus card minimum dues at `CARD_MIN_DUE_PCT`).
- [ ] `lib/finance/rateBands.ts`: `RATE_BANDS`, `REPRICE_MIN_GAP_PCT`, `bandFor`, `nextBand`, `rateImpact`, `rateImpactRange`, `repriceOpportunity`.
- [ ] Tests using the TRD test vectors:
  - EMI(50,00,000, 8.5%, 240) about 43,391; at 8.0% about 41,822; at 9.5% about 46,607.
  - Eligible loan at 1,00,000 income, 50% cap, 15,000 obligations, 8.5%, 240 months: about 40.3 lakh; with no obligations about 57.6 lakh.
  - Clearing 10,000 of EMI at 8.5% over 240 months adds roughly 11 to 12 lakh.
- [ ] Edge tests: zero rate, zero income (FOIR is NaN and handled), tenure of one month, score on band boundaries (649, 650, 699, 700, 749, 750, 799, 800).
- [ ] Reprice tests: returns `null` when the gap is below the minimum; non-null for Meera's persona.

Acceptance
- All finance tests pass within stated tolerances.

---

## 6. Phase 3: Rules Engine

**Goal:** deterministic findings and factor statuses for every persona.

Tasks
- [ ] Implement every rule in TRD section 6 under `lib/rules/`, returning `Finding[]` with evidence.
- [ ] `lib/actions/config.ts`: all thresholds, `CARD_MIN_DUE_PCT`, weights.
- [ ] `runRules(report, profile)` returning `{ findings, factors }`.
- [ ] Tests per rule, and per persona against this table:

| Persona | Must produce |
|---|---|
| rohan | UTIL_OVERALL critical, UTIL_CARD for each card above 30%, LATE_RECENT, FOIR_HIGH or tight |
| meera | No high or critical findings; factors Good or Needs work |
| arjun | ENQ_RECENT high, AGE_SHORT |
| sana | ERR_CLOSED_BALANCE and ERR_DUPLICATE, both `possible` |
| vikram | OVERDUE_NOW critical, NEG_STATUS high, FOIR_HIGH |

Acceptance
- All persona tests pass; each report runs in under 50 ms.

---

## 7. Phase 4: Actions, Ranking, Simulator

**Goal:** a ranked, computed plan with rupee impact and no AI.

Tasks
- [ ] `generate.ts`: finding to candidate action with computed params (TRD section 7.1).
- [ ] `impact.ts`: score impact bands (TRD section 7.3).
- [ ] Attach `rupeeImpact` using `rateImpactRange` when the user has a home loan context and the estimated range crosses a band.
- [ ] `rank.ts`: priority formula with `bandUnlockBonus`, overdue first, reprice only when no critical payment issue, conflict removal, cap at 5, optional surplus splitting.
- [ ] `simulate.ts`: `simulatePayment` with the edge cases in TRD section 7.5.
- [ ] A template-based plan generator used as the AI fallback.
- [ ] Tests: expected order per persona, hand-written in the test file.

| Persona | Expected first action |
|---|---|
| rohan | PAYDOWN or AUTOPAY on the highest-risk card (AUTOPAY if late payments are most severe) |
| meera | REPRICE_REQUEST or maintain behaviour (no negative actions) |
| arjun | PAUSE_ENQUIRIES |
| sana | DISPUTE (only after the possible-error finding is marked not recognised) |
| vikram | CLEAR_OVERDUE |

Acceptance
- Plans match expectations; the simulator is correct for zero, partial, full, over-payment, and zero-limit inputs.

---

## 8. Phase 5: Dashboard UI

**Goal:** a complete, fast dashboard on personas, with a template plan.

Tasks
- [ ] Landing page and `/start` (persona tiles first, upload second).
- [ ] `/api/analyse` returning factors, findings, finance block, actions (TRD section 8).
- [ ] Dashboard page as a Server Component with `Suspense` per section.
- [ ] Components: ScoreValueCard, FactorBreakdown, FindingsList (with possible-error buttons), ActionPlan (template version), WhatIfSimulator (client-side), FoirCard, RepriceCard (conditional), ProgressSummary (stub).
- [ ] Wire simulator and score value card to the shared pure functions in the browser.
- [ ] Lazy load Recharts with `next/dynamic`; skeleton loaders; responsive layout; accessible status badges (icon and label, not colour only).
- [ ] Show "estimated" and "illustrative" labels and the disclaimer footer.

Acceptance
- Each persona dashboard renders findings within 300 ms; the simulator updates with no network request; Rohan shows a band improvement and interest difference after a sufficient paydown; Meera shows the reprice card; Vikram shows the FOIR breach; the layout works on mobile.

---

## 9. Phase 6: AI Layer

**Goal:** friendly, validated, fast AI output.

Tasks
- [ ] `lib/ai/client.ts` with model names from environment variables.
- [ ] `lib/ai/mask.ts`: replace PAN, account numbers, names, and addresses; keep a local unmask map.
- [ ] `lib/ai/prompts.ts`: plan, suspected issues, dispute, reprice, chat (TRD section 9.3).
- [ ] `lib/ai/validate.ts`: Zod parsing, actionId check, number-in-input check, promise-word check, one retry, then fallback to the template plan.
- [ ] `lib/ai/cache.ts`: SHA-256 hash of mode, findings, finance, surplus, and prompt version; MongoDB `llm_cache` with TTL.
- [ ] `/api/plan` (streaming, cache first) and `/api/issues`.
- [ ] Run plan and issues in parallel with `Promise.all`.
- [ ] Use prompt caching for the static knowledge block.
- [ ] Update `npm run seed` to precompute and cache plans for all five personas.
- [ ] Tests with a mocked LLM:
  - Invented amount is rejected.
  - Unknown actionId is rejected.
  - Two consecutive failures produce the template plan.

Acceptance
- First AI text within 2 s on a cache miss; cached personas within 500 ms; zero invented numbers across all persona runs.

---

## 10. Phase 7: Dispute and Reprice

**Goal:** the two draft-and-export flows, both with human confirmation.

Tasks
- [ ] `PATCH /api/findings/[id]`: store `userResponse`. When `not_recognised`, create a DISPUTE action.
- [ ] DisputeModal: confirm, evidence form, letter, track (App Flow 3.6).
- [ ] `/api/dispute`: reject unless confirmed; use placeholders for missing details; unmask account details on the server for the final text.
- [ ] RepriceCard and RepriceModal (App Flow 3.7).
- [ ] `/api/reprice`: reject unless `finance.reprice` is non-null; uses only facts from TRD section 9.3; includes the "lender decides" statement; no promise language.
- [ ] Export: copy to clipboard and a print-friendly view for save as PDF.
- [ ] Tests: dispute blocked without confirmation; reprice blocked when there is no opportunity; outputs contain no number that is not in the input facts.

Acceptance
- Sana can complete the dispute flow end to end; Meera can draft and copy a reprice message; neither route works without its precondition.

---

## 11. Phase 8: PDF Upload

**Goal:** real reports can be loaded, with a safe fallback.

Tasks
- [ ] `/api/report` with file type and size limits (10 MB, 30 pages).
- [ ] `lib/parse/pdf.ts`: text extraction with pdf-parse.
- [ ] `lib/parse/mapper.ts`: detect bureau, split sections, map fields with regex and markers.
- [ ] Validate with Zod; collect `parseWarnings`.
- [ ] LLM fallback for failing sections only, using masked text.
- [ ] Consent step before upload; parsing progress UI; parse failure screen.
- [ ] Optional details form (income, EMIs, home loan context, surplus).
- [ ] Delete the uploaded file after parsing.
- [ ] Tests: official sample PDFs, truncated PDFs, wrong file types.

Acceptance
- At least 80% of accounts on a real sample are mapped correctly; failures show clear warnings and offer a persona or retry.

---

## 12. Phase 9: Persistence and Progress

**Goal:** state survives a reload.

Tasks
- [ ] Save reports, findings, finance results, and actions in MongoDB with the indexes in TRD section 4.4.
- [ ] `PATCH /api/actions/[id]`.
- [ ] ProgressSummary: completion percentage, resolved findings, completed actions.
- [ ] Duplicate report detection by hash.
- [ ] `DELETE /api/reports/[id]` removes the report and all derived data.

Acceptance
- Reloading a dashboard restores the plan, finding responses, and action statuses with one database read; deleting a report removes it and its derived records.

---

## 13. Phase 10: Hardening, Deployment, Presentation Assets

**Goal:** a reliable public build and materials to present it.

Tasks
- [ ] Error and empty states for every section (App Flow section 5).
- [ ] Copy pass: plain language, tooltips for jargon, disclaimers on the dashboard, plan, and both letters.
- [ ] Accessibility pass: keyboard navigation, contrast, labels.
- [ ] Performance pass against the TRD budget; fix any miss.
- [ ] Rate limiting on API routes; verify masking and that no raw report content is logged.
- [ ] Deploy to a public URL; run `npm run seed` on the deployed database; confirm a persona dashboard loads with no login.
- [ ] Write `README.md`: what it does, how it fits the brief, setup, environment variables, how to run tests, architecture sketch, known limitations.
- [ ] Write `docs/PITCH.md` with this outline, filled in from the actual build:
  1. Problem: people know their score, not what to do or what it is worth.
  2. User: first-time home loan applicant, existing borrower with a better score.
  3. Insight: the score moves the rate band and eligibility, so improvement has a rupee value.
  4. Solution walkthrough using Rohan, Meera, and Sana.
  5. How it works: deterministic rules and finance maths; AI only explains and drafts; user confirms disputes.
  6. Guardrails: estimates and illustrative bands labelled, PII masked, validator blocks invented numbers.
  7. Trade-offs and what was cut: no bureau API, illustrative rate bands, chat and trend are stretch.
  8. Success metrics and roadmap (PRD sections 11 and 14).
  9. Likely questions and short answers: accuracy of estimates, getting real data, privacy and consent, why rules instead of an LLM.

Acceptance
- Public URL works; all five personas run end to end; README and pitch outline are complete.

---

## 14. Phase 11: Stretch (only after everything above passes)

- [ ] ChatPanel and `/api/chat` (streaming, grounded in findings, finance, and the knowledge block; declines guarantees and legal advice).
- [ ] Trend chart across saved snapshots when more than one exists.

---

## 15. Test Matrix (summary)

| Area | What must be tested |
|---|---|
| Finance | EMI, FOIR, eligibility, band lookup on all boundaries, rate impact range, reprice gap |
| Rules | Every rule on every persona; severity bands |
| Actions | Candidate generation, rupee impact, ranking order, caps, overdue-first, band-unlock bonus |
| Simulator | Zero, partial, full, over-payment, zero limit, with and without home loan context |
| AI validators | Malformed JSON, invented numbers, unknown IDs, promise words |
| Parser | Sample PDFs, truncated, wrong type |
| API | `/api/analyse` and `/api/plan` per persona with a mocked LLM; dispute and reprice preconditions |

---

## 16. Definition of Done

- [ ] All five personas run end to end with the expected findings, first action, and finance outputs.
- [ ] Finance tests pass against the published test vectors.
- [ ] No invented figures in AI output (validator tested).
- [ ] Dispute flow requires explicit user confirmation; reprice flow appears only when relevant.
- [ ] Every estimate labelled "estimated"; rate bands labelled "illustrative"; disclaimers present.
- [ ] Performance targets in TRD section 11 met.
- [ ] No secrets or real personal data in the repository.
- [ ] Deployed at a public URL with seeded personas.
- [ ] README and `docs/PITCH.md` complete.
