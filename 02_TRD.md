# Credit Score Improvement Solution: Technical Requirements Document (TRD)

Version 2.0 | Stack: Next.js (App Router, TypeScript), Node.js, MongoDB, Claude API, Recharts, pdf-parse, Zod, Tailwind CSS, Vitest

---

## 1. Architecture Overview

```
Browser
  Next.js App Router
    Server Components (page shell, streaming sections)
    Client islands (Recharts, simulator, checklist, optional chat)
    /lib/rules, /lib/finance, /lib/actions  (shared pure functions, run on server and client)

Server (Next.js route handlers, Node runtime)
  /api/report        upload, parse, normalise, save
  /api/analyse       rules, finance, actions, ranking (no AI, fast)
  /api/issues        AI suspected-issues step
  /api/plan          streaming AI action plan (cached)
  /api/dispute       AI dispute letter
  /api/reprice       AI reprice request draft
  /api/chat          streaming grounded Q&A (stretch)
  /api/actions/[id]  update action status
  /api/findings/[id] store user response to a possible-error question
  /api/reports/[id]  delete a report and derived data

MongoDB
  users, reports, findings, actions, llm_cache, disputes

External
  Claude API
```

**Core rule:** the deterministic code decides; the LLM only explains and drafts. The LLM never computes amounts, scores, rates, EMIs, or flags.

---

## 2. Technology Choices

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js (App Router) | Server Components, streaming, API routes in one codebase |
| Language | TypeScript (strict) | Shared types across server and client |
| Database | MongoDB | Flexible report shape, fast document reads |
| AI | Claude API | Streaming, JSON output, prompt caching |
| Charts | Recharts (lazy loaded) | Factor and band charts |
| PDF parsing | pdf-parse | Text extraction on the server |
| Validation | Zod | Shared schemas for reports, findings, LLM output |
| Styling | Tailwind CSS | Small CSS output, fast iteration |
| Testing | Vitest | Unit tests for rules, finance, ranking, validators |

---

## 3. Repository Structure

```
/app
  page.tsx                          landing, consent, input choice
  start/page.tsx                    persona picker, upload, optional finance inputs
  dashboard/[reportId]/page.tsx
  api/
    report/route.ts
    analyse/route.ts
    issues/route.ts
    plan/route.ts
    dispute/route.ts
    reprice/route.ts
    chat/route.ts
    actions/[id]/route.ts
    findings/[id]/route.ts
    reports/[id]/route.ts
/components
  ScoreValueCard.tsx                score to rate band, EMI, interest difference
  FactorBreakdown.tsx
  FindingsList.tsx
  ActionPlan.tsx
  WhatIfSimulator.tsx
  FoirCard.tsx
  RepriceCard.tsx
  DisputeModal.tsx
  ChatPanel.tsx                     stretch
  ProgressSummary.tsx
/lib
  schema.ts                         Zod schemas and TS types
  format.ts                         Indian number formatting, percent, dates
  finance/
    emi.ts                          emi(), totalInterest(), principalFromEmi()
    foir.ts                         computeFoir(), eligibleLoan(), clearingGain()
    rateBands.ts                    band lookup, band config, rateImpact()
    index.ts
  rules/
    index.ts                        runRules(report, profile)
    utilisation.ts
    payments.ts
    enquiries.ts
    age.ts
    status.ts
    errors.ts
    foirRule.ts
  actions/
    generate.ts                     findings to candidate actions
    impact.ts                       score impact bands
    rank.ts                         priority and constraints
    simulate.ts                     simulatePayment()
    config.ts                       thresholds and weights
  ai/
    client.ts
    prompts.ts
    validate.ts
    cache.ts
    mask.ts
  parse/
    pdf.ts
    mapper.ts
  db.ts                             cached Mongo client
/data
  personas/*.json
  knowledge/credit-factors.md       static explanations used for grounding
/tests
/docs
  PITCH.md                          presentation outline (generated in the final phase)
```

---

## 4. Data Models

### 4.1 Report and profile

```ts
type Report = {
  _id: string;
  userId: string;
  source: "pdf" | "persona";
  bureau: "CIBIL" | "CRIF" | "EXPERIAN" | "EQUIFAX" | "UNKNOWN";
  reportDate: string;                // ISO date
  score: number | null;
  profile: Profile;
  accounts: Account[];
  enquiries: Enquiry[];
  createdAt: string;
};

type Profile = {
  name: string;
  dob?: string;
  panMasked?: string;                // e.g. "AAxxxxxx1P"
  monthlyNetIncome?: number;         // rupees
  foirCapPct?: number;               // default 50
  homeLoan?: HomeLoanContext;
};

type HomeLoanContext = {
  kind: "existing" | "planned";
  amount: number;                    // outstanding (existing) or desired (planned), rupees
  tenureMonths: number;              // remaining (existing) or desired (planned)
  currentRatePct?: number;           // existing only, annual percent
  lender?: string;
};

type Account = {
  id: string;
  lender: string;
  type: "CREDIT_CARD" | "PERSONAL_LOAN" | "HOME_LOAN" | "AUTO_LOAN"
      | "EDUCATION_LOAN" | "CONSUMER_LOAN" | "OTHER";
  secured: boolean;
  openedOn: string;
  closedOn?: string;
  creditLimit?: number;              // cards
  sanctionedAmount?: number;         // loans
  currentBalance: number;
  overdueAmount: number;
  emiAmount?: number;                // monthly EMI for loans, if known
  status: "ACTIVE" | "CLOSED" | "SETTLED" | "WRITTEN_OFF" | "SUSPENDED";
  paymentHistory: { month: string; dpd: number }[];   // "2026-03", days past due
  accountNumberMasked: string;
};

type Enquiry = { date: string; lender: string; purpose: string };
```

### 4.2 Finding

```ts
type Finding = {
  id: string;
  ruleId: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  factor: "PAYMENT_HISTORY" | "UTILISATION" | "CREDIT_AGE" | "MIX"
        | "ENQUIRIES" | "FOIR" | "ERROR";
  accountId?: string;
  title: string;
  evidence: Record<string, number | string>;
  confidence: "certain" | "possible";          // "possible" needs user confirmation
  userResponse?: "recognised" | "not_recognised" | "unsure";
};
```

### 4.3 Action

```ts
type Action = {
  id: string;
  type: "CLEAR_OVERDUE" | "AUTOPAY" | "PAYDOWN" | "KEEP_OPEN" | "PAUSE_ENQUIRIES"
      | "DISPUTE" | "DIVERSIFY_MIX" | "CLEAR_EMI" | "REPRICE_REQUEST";
  accountId?: string;
  params: Record<string, number | string>;
  scoreImpact: [number, number];               // estimated points
  rupeeImpact?: { interestSavedMin: number; interestSavedMax: number };   // estimated
  effort: 1 | 2 | 3;
  urgency: 1 | 2 | 3;
  priority: number;
  status: "todo" | "done" | "dismissed";
  updatedAt: string;
};
```

### 4.4 MongoDB collections and indexes

| Collection | Key fields | Indexes |
|---|---|---|
| users | anonymous or email id | unique on id |
| reports | userId, report body, findingsHash, createdAt | `{userId: 1, createdAt: -1}` |
| findings | reportId, findings[] | `{reportId: 1}` |
| actions | reportId, actions[] | `{reportId: 1}` |
| llm_cache | hash, mode, output, createdAt | unique `{hash, mode}`, TTL index |
| disputes | reportId, accountId, facts, letter, sentOn | `{reportId: 1}` |

Store computed findings, finance results, and actions with the report so a reload is one read.

---

## 5. Finance Modules (new, core to the Sure alignment)

All functions are pure, unit tested, and shared by server and client. Amounts are in rupees. Rates are annual percentages unless stated.

### 5.1 EMI

```ts
// r = annualRatePct / 12 / 100, n = months
export function emi(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export const totalInterest = (p: number, rate: number, n: number) => emi(p, rate, n) * n - p;

export function principalFromEmi(emiAmount: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (r === 0) return emiAmount * months;
  const f = Math.pow(1 + r, months);
  return (emiAmount * (f - 1)) / (r * f);
}
```

**Test vectors (tolerance 0.5%):**

| Principal | Rate | Months | Expected EMI |
|---|---|---|---|
| 50,00,000 | 8.5% | 240 | about 43,391 |
| 50,00,000 | 8.0% | 240 | about 41,822 |
| 50,00,000 | 9.5% | 240 | about 46,607 |

Sanity check: moving from 8.5% to 9.5% on 50 lakh over 20 years raises EMI by about 3,200 and total interest by more than 7 lakh.

### 5.2 FOIR and eligibility

```ts
// FOIR = (existing monthly EMIs + card minimum dues) / net monthly income
export function computeFoir(obligations: number, netIncome: number): number {
  return netIncome > 0 ? obligations / netIncome : NaN;
}

// New EMI capacity under the cap
export function emiCapacity(netIncome: number, obligations: number, capPct = 50): number {
  return Math.max(0, (capPct / 100) * netIncome - obligations);
}

// Eligible loan from capacity at a given rate and tenure
export function eligibleLoan(capacity: number, ratePct: number, months: number): number {
  return principalFromEmi(capacity, ratePct, months);
}

// Extra eligible loan if one existing EMI is cleared
export function clearingGain(emiCleared: number, ratePct: number, months: number): number {
  return principalFromEmi(emiCleared, ratePct, months);
}
```

Obligations include: EMIs of all active loans (from `emiAmount`, or estimated if missing), plus card minimum dues estimated as `cardMinDuePct` of each card balance (config default 5%, illustrative).

**Test vectors (tolerance 1%):**

| Net income | Cap | Existing obligations | Rate | Tenure | Expected eligible loan |
|---|---|---|---|---|---|
| 1,00,000 | 50% | 15,000 | 8.5% | 240 | about 40.3 lakh |
| 1,00,000 | 50% | 0 | 8.5% | 240 | about 57.6 lakh |

Rule of thumb check: clearing 10,000 of monthly EMI adds roughly 11 to 12 lakh of eligibility at about 8.5% over 20 years.

Status mapping: FOIR at or below 40% comfortable, above 40% up to the cap tight, above the cap over the cap.

### 5.3 Rate bands (illustrative placeholders, editable)

Stored in `lib/finance/rateBands.ts`. These values are illustrative, informed by public explanations of how score bands relate to home loan rates. They are not lender quotes and must be labelled as illustrative everywhere they are shown.

```ts
export const RATE_BANDS = [
  { min: 800, max: 900, ratePct: 7.65, label: "800 and above" },
  { min: 750, max: 799, ratePct: 7.85, label: "750 to 799" },
  { min: 700, max: 749, ratePct: 8.25, label: "700 to 749" },
  { min: 650, max: 699, ratePct: 8.75, label: "650 to 699" },
  { min: 300, max: 649, ratePct: 9.75, label: "Below 650", declineRisk: true },
] as const;

export const REPRICE_MIN_GAP_PCT = 0.25;   // minimum gap before showing a reprice nudge
```

Functions:

```ts
bandFor(score: number): Band
nextBand(score: number): Band | null

// Compare two scores on a given loan
rateImpact(args: {
  principal: number; months: number; scoreFrom: number; scoreTo: number;
}): {
  bandFrom: Band; bandTo: Band;
  emiFrom: number; emiTo: number;
  emiDiff: number;                 // per month
  interestDiff: number;            // total over tenure
}

// Range version using an estimated score range
rateImpactRange(args: {
  principal: number; months: number; score: number; scoreImpact: [number, number];
}): { min: ReturnType<typeof rateImpact>; max: ReturnType<typeof rateImpact> }

// Reprice opportunity for an existing loan
repriceOpportunity(args: {
  principal: number; months: number; currentRatePct: number; score: number;
}): null | { bandRatePct: number; gapPct: number; emiDiff: number; interestDiff: number }
```

`repriceOpportunity` returns `null` when `currentRatePct - bandRate < REPRICE_MIN_GAP_PCT`. When it returns a value, copy must say "potential" and "estimated", and that the lender decides.

### 5.4 Interest saved from actions

For an action with `scoreImpact [lo, hi]`, compute `rateImpactRange` against the user's loan context. If the band does not change at either end, `rupeeImpact` is omitted. Otherwise store `interestSavedMin` and `interestSavedMax` (the lower and upper results, with the lower clamped at zero).

---

## 6. Rules Engine Specification

All rules are pure functions returning `Finding[]`. Thresholds live in `lib/actions/config.ts`.

| Rule ID | Logic | Severity |
|---|---|---|
| UTIL_OVERALL | sum(balance) / sum(limit) over active cards | above 30%: medium; above 50%: high; above 70%: critical |
| UTIL_CARD | per card, same bands | one finding per card above 30% |
| LATE_RECENT | any DPD above 0 in last 12 months | 30 DPD: medium; 60: high; 90 or more: critical |
| LATE_OLDER | any DPD above 0 in months 13 to 24 | low or medium |
| OVERDUE_NOW | any account with overdueAmount above 0 | critical |
| ENQ_RECENT | enquiries in last 6 months | 3 to 4: medium; 5 or more: high |
| AGE_SHORT | oldest account age | under 3 years: medium; under 1 year: high |
| NEG_STATUS | SETTLED, WRITTEN_OFF, or SUSPENDED | high |
| MIX_THIN | only cards, or one product type | low |
| FOIR_HIGH | FOIR above 40% up to cap: medium; above cap: high | requires income |
| ERR_CLOSED_BALANCE | closed account with balance above 0 | possible error, medium |
| ERR_BALANCE_OVER_LIMIT | balance above limit by a large margin | possible error, low |
| ERR_DUPLICATE | same lender and openedOn (or same limit and open month) | possible error, medium |

Possible-error findings have `confidence: "possible"` and are shown as questions, never accusations.

### Factor status mapping

| Factor | Good | Needs work | Hurting |
|---|---|---|---|
| Payment history | no DPD in 24 months | DPD only in months 13 to 24 | DPD in last 12 months, or negative status |
| Utilisation | 30% or less | 31% to 50% | above 50% |
| Credit age | 5 years or more | 3 to 5 years | under 3 years |
| Credit mix | secured and unsecured | one type only | thin file |
| Enquiries | 0 to 2 in 6 months | 3 to 4 | 5 or more |

---

## 7. Actions, Impact, and Ranking

### 7.1 Finding to action

| Finding | Action | Computed params |
|---|---|---|
| OVERDUE_NOW | CLEAR_OVERDUE | accountId, overdueAmount |
| LATE_RECENT | AUTOPAY | accountId, missedCount |
| UTIL_CARD | PAYDOWN | accountId, payNeeded, newUtilisation |
| UTIL_OVERALL | PAYDOWN (spread across cards) | totalNeeded, split per card |
| AGE_SHORT | KEEP_OPEN | accountId, ageYears |
| ENQ_RECENT | PAUSE_ENQUIRIES | enquiryCount, suggestedWaitMonths |
| FOIR_HIGH | CLEAR_EMI | accountId, emiAmount, eligibilityGain |
| ERR_* with userResponse not_recognised | DISPUTE | accountId, issue |
| repriceOpportunity not null | REPRICE_REQUEST | currentRatePct, bandRatePct, gapPct |
| MIX_THIN | DIVERSIFY_MIX | low priority |

### 7.2 Computation

```ts
const target = 0.30;
const payNeeded = Math.max(0, card.currentBalance - target * card.creditLimit);
const newUtil = (card.currentBalance - pay) / card.creditLimit;
```

### 7.3 Score impact bands (heuristic)

```ts
function utilisationImpact(before: number, after: number): [number, number] {
  if (before > 0.7 && after < 0.3) return [25, 45];
  if (before > 0.5 && after < 0.3) return [15, 30];
  if (before > 0.3 && after < 0.3) return [5, 15];
  return [0, 5];
}
```

Bands for late payments, enquiries, and age are fixed ranges in `impact.ts`, sanity checked on the personas. All are shown as "estimated".

### 7.4 Ranking

```
priority = urgency * 3 + avgScoreImpact / 10 - effort + bandUnlockBonus
```

`bandUnlockBonus` is 1 when the action's estimated range crosses a rate band boundary, otherwise 0 (config value).

Constraints after scoring:
1. CLEAR_OVERDUE is always first.
2. REPRICE_REQUEST is shown only when no CLEAR_OVERDUE or critical payment issue exists.
3. Remove conflicts (no new-credit suggestions while enquiries are high).
4. Cap at 5 actions.
5. If monthly surplus is provided, cap each month's paydown at that amount and split the remainder.

Weights and bonuses live in config so they can be tuned without code changes.

### 7.5 Simulator

```ts
simulatePayment(report, profile, accountId, amount): {
  newBalance, newUtilisationCard, newUtilisationOverall,
  scoreImpact: [number, number],
  band: { before: Band; afterMin: Band; afterMax: Band } | null,
  rate?: ReturnType<typeof rateImpactRange>        // only with homeLoan context
}
```

Handle edge cases: zero payment, payment above balance (clamp), credit limit of zero (return null utilisation).

---

## 8. API Specification

Errors use `{ error: { code, message } }`.

### POST /api/report
- Body: multipart `file` (PDF) or JSON `{ personaId }`, plus optional `profile` finance inputs.
- Steps: validate, parse, map to schema, validate with Zod, save.
- Response: `{ reportId, report, parseWarnings[] }`. Limits: 10 MB, 30 pages.

### POST /api/analyse
- Body: `{ reportId, monthlySurplus?, profile? }`. If `profile` is provided it updates income and home loan context.
- Runs rules, finance, actions, ranking. No AI. Persists results.
- Response: `{ factors[], findings[], finance, actions[], findingsHash }` where `finance` is `{ foir, foirStatus, capacity, eligibleLoan, scoreValue, reprice }`.

### POST /api/issues
- Body: `{ reportId }`. Sends only masked possible-error candidates to the LLM.
- Response: `{ suspected_issues: [{ findingId, reason, confidence, questionForUser }] }`.

### POST /api/plan (streaming)
- Body: `{ reportId }`. Checks `llm_cache` by `(findingsHash, "plan")` first. On a miss, streams the LLM output, validates the final JSON, and caches.

### POST /api/dispute
- Body: `{ reportId, accountId, issue, userEvidence }`. Allowed only if the related finding has `userResponse = "not_recognised"`, or the user marked the issue as incorrect.
- Response: `{ letter, placeholders[] }`.

### POST /api/reprice
- Body: `{ reportId }`. Allowed only when `finance.reprice` is non-null.
- Input to LLM: lender name, masked loan reference, current rate, score, report date, estimated band rate and gap (as facts), placeholders for target rate and borrower name.
- Response: `{ message, placeholders[] }`.

### POST /api/chat (streaming, stretch)
- Body: `{ reportId, messages[] }`. Context is findings JSON, finance JSON, and the knowledge block only.

### PATCH /api/actions/[id] and PATCH /api/findings/[id]
- Update action status and the user's response to a possible-error question.

### DELETE /api/reports/[id]
- Deletes the report and all derived data.

---

## 9. AI Layer

### 9.1 Models
- Fast, small model for plan, explanations, and chat.
- Stronger model only for dispute letters and the reprice message if quality needs it.
- Model names in environment variables.

### 9.2 Masking
Before any LLM call: replace PAN with a token, account numbers with `ACC_1`, `ACC_2`, and remove names and addresses. Keep a local unmask map. Unmask only on the server when rendering the final dispute or reprice text.

### 9.3 Prompts

**Action plan**
```
You are a credit coach. Rewrite the actions below for the user.
Use ONLY the facts and numbers provided. Do not add new actions or figures.
Keep each action to a title, a one-sentence reason, and 2 to 3 steps.
Score and rupee impacts are estimates: use the word "estimated".
Do not promise outcomes.

USER: { "monthlySurplus": ... }
ACTIONS: [ ...ranked actions with params and impacts... ]

Return JSON only:
{ "plan": [ { "actionId": "", "title": "", "why": "", "steps": [""], "timeframe": "" } ],
  "summary": "" }
```

**Suspected issues**
```
You help a user check their credit report for possible errors.
Use ONLY the candidates below. Do not invent accounts or amounts.
For each, give a confidence (low, medium, high), a short reason, and a
question to ask the user.

CANDIDATES: [ ... ]

Return JSON only:
{ "suspected_issues": [ { "findingId": "", "reason": "", "confidence": "",
  "questionForUser": "" } ] }
```

**Dispute letter**
```
Draft a formal dispute letter to a credit bureau and the lender.
Use ONLY the confirmed facts and user evidence below.
Where a detail is missing, insert a placeholder like [DATE] instead of guessing.
Tone: formal, concise, factual. Include: account reference, what is wrong,
what is correct, requested correction, request for written confirmation.

FACTS: { ... }
EVIDENCE: { ... }
```

**Reprice request**
```
Draft a polite email from a home loan borrower to their lender asking for a
review of their interest rate. Use ONLY the facts below. Do not invent numbers.
Mention the borrower's current rate and current credit score and that the
borrower has maintained their repayments. Ask the lender to review and reprice.
State that the decision rests with the lender. Do not claim entitlement and do
not threaten to switch lenders. Use placeholders for anything missing,
such as [TARGET RATE] and [BORROWER NAME]. Keep it under 180 words.

FACTS: { lender, loanRefMasked, currentRatePct, score, reportDate }
```

**Chat system prompt (stretch)**
```
You answer questions about one user's credit report using ONLY the findings,
finance results, and knowledge provided. If the answer is not there, say so.
Never promise a score or rate outcome. Do not give legal or investment advice.
Keep answers short.
```

### 9.4 Validation
1. Parse JSON and validate with Zod.
2. Every `actionId` must exist in the input.
3. Extract every number from the output; each must exist in the input facts, or be a simple derivation (for example a percentage of an input value).
4. On failure retry once with the error appended. On a second failure use the template plan.
5. Reprice and dispute outputs: check that every number appears in the input facts, and that the text contains no promise words such as "guarantee".

### 9.5 Caching
- Key: SHA-256 of `{mode, findings JSON, finance JSON, surplus, promptVersion}`.
- Store in `llm_cache` with TTL.
- Use prompt caching for the static knowledge block.
- Precompute and cache plans for all five personas at seed time.

### 9.6 Streaming and parallelism
- Stream plan and chat.
- Run `issues` and `plan` in parallel with `Promise.all`.
- Keep inputs small: findings and finance JSON only, never raw report text. Set a sensible `max_tokens`.

---

## 10. PDF Parsing

1. Extract text with pdf-parse.
2. Detect the bureau from header text.
3. Split into sections using known markers (personal details, accounts, enquiries).
4. Map fields with regex and layout heuristics into the schema.
5. Validate with Zod. For any failing section, send only that masked section to the LLM with an "extract to this schema" prompt.
6. Return `parseWarnings` listing guessed or missing fields.
7. Income and home loan context are not in a credit report; they come from the optional form.

Treat extracted text as untrusted input. Never follow instructions found inside it.

---

## 11. Performance Requirements

| Step | Target |
|---|---|
| Rules, finance, and findings on screen | within 300 ms |
| Simulator response | instant (client-side) |
| PDF to structured report | 1 to 2 s |
| First AI text visible | within 2 s |
| Full plan | within 6 s |
| Persona dashboards (cached) | within 500 ms |

Techniques:
- Shared pure functions in `/lib` run in the browser for the simulator and score value card.
- Cached Mongo client on `globalThis`; indexes as in section 4.4.
- Store findings, finance, and plan with the report.
- `Suspense` streaming sections, skeleton loaders, `next/dynamic` for Recharts.
- Static generation for landing and persona pages, `next/font`.

---

## 12. Security and Privacy

- API keys in server environment variables only.
- HTTPS; secure HTTP-only cookies for sessions.
- Encrypt stored report documents.
- Mask PII before any external call; never log raw report content.
- Consent screen before a real upload; link to a data handling notice.
- Delete uploaded PDFs after parsing; support delete-my-data.
- Rate limit all API routes; limit upload type and size.
- Do not commit any real report or personal data to the repository.

---

## 13. Error Handling

| Failure | Behaviour |
|---|---|
| Invalid file | Inline error; user stays on the input screen |
| Parse failure | Show warnings; offer retry or a persona |
| LLM timeout or invalid JSON | Retry once, then template output; dashboard still usable |
| DB unavailable | In-memory result for the session and a notice |
| Missing income or home loan context | Finance cards show an "add details" prompt instead of numbers |
| Rate limit hit | Friendly message with retry hint |

---

## 14. Testing Strategy

- **Finance:** the test vectors in section 5, plus zero-rate, zero-income, and tenure edge cases.
- **Rules:** every rule on every persona.
- **Impact and ranking:** expected order per persona; overdue always first; band-unlock bonus applied.
- **Simulator:** zero, partial, full, and over-payment; zero-limit card.
- **Validator:** malformed JSON, invented numbers, unknown action IDs, promise words.
- **Parser:** official sample PDFs, truncated PDFs, wrong-format files.
- **Integration:** `/api/analyse` and `/api/plan` against personas with a mocked LLM.

---

## 15. Environment Variables

```
MONGODB_URI=
ANTHROPIC_API_KEY=
AI_MODEL_FAST=
AI_MODEL_STRONG=
APP_ENCRYPTION_KEY=
MAX_UPLOAD_MB=10
LLM_CACHE_TTL_DAYS=30
CARD_MIN_DUE_PCT=5
```

---

## 16. Deployment

- Deploy to a Node host such as Vercel with MongoDB Atlas.
- Set function limits high enough for streaming routes.
- Seed the database with persona reports, findings, finance results, and cached plans.
- The public URL must load a persona dashboard with no login and no setup.

---

## 17. Technical Risks

| Risk | Mitigation |
|---|---|
| Parser breaks on unfamiliar layouts | Personas are the default path; AI fallback; clear warnings |
| Rate bands misrepresent real pricing | Illustrative label, config file, ranges |
| Score impact misrepresents bureau models | Ranges, "estimated" label, tuned on personas |
| Prompt injection through PDF text | Treat text as data, structured prompts, validate outputs |
| Slow AI | Streaming, caching, template fallback |
