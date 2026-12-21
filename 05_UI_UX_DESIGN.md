# Credit Health Coach: UI/UX Design Specification

Version 2.0 | Audience: coding agent, designers, reviewers
Read with: `01_PRD.md` (what), `02_TRD.md` (logic and data), `03_APP_FLOW.md` (journeys), `04_IMPLEMENTATION_PLAN.md` (build order).

**Precedence rules for the agent**
- This document decides visual design, component names, dashboard section order, and copy.
- `02_TRD.md` decides calculations, data shapes, APIs, and validation.
- `03_APP_FLOW.md` decides journeys and edge cases.
- Where this document and another conflict on those topics, follow this document for UI and the TRD for logic. Log any decision in `docs/DECISIONS.md`.

---

## 1. Design Direction

Credit Health Coach should feel like a calm financial guide, not a credit-report utility and not a bank sales funnel. The interface answers one question fast:

> What should I do next, and what could that save me on my home loan?

The tone is informed by the plain-language, content-led approach visible in Sure's public site (a clear savings promise, calculators, borrower stories, explanatory articles). This is an independent assessment project. It does not copy Sure's brand assets and does not imply it is an official Sure product.

### 1.1 Branding rules
- Use a neutral text wordmark: **Credit Health Coach**. Do not use Sure's logo, name as a product mark, or links to Sure's website in the header.
- Show a small secondary label in the header: `Assessment project for Sure`.
- Footer line on every page: `Independent assessment project. Not an official Sure product. Figures are estimates, not lender quotes.`
- Colours and type below are a starting system defined here, not a claim about Sure's private brand tokens.

### 1.2 Experience goals
- **Oriented:** the first viewport shows the score, where it came from, and the best next step.
- **In control:** a short ordered plan, not an unprioritised report.
- **Respected:** sensitive data handled plainly, with no alarmist language.
- **Motivated by value:** every action links to an estimated rupee effect where one exists.
- **Safe to explore:** sample profiles and reversible simulators come before personal upload.

### 1.3 What to avoid
- A dashboard of equal-weight cards.
- Gamification: no points, badges, streaks, or confetti.
- Red treatment for every non-ideal item. Red is reserved for the few most serious items.
- Claims that a score will rise or a lender will reduce a rate.
- Unexplained bureau jargon.
- Pushing a balance transfer or a new loan before the user understands their current position.

---

## 2. Information Architecture

### 2.1 Routes (aligned with the App Flow, plus the new review step)

| Route | Purpose |
|---|---|
| `/` | Landing |
| `/start` | Persona picker, upload, consent modal |
| `/review/[reportId]` | Review what was parsed and add optional details (uploads only) |
| `/dashboard/[reportId]` | Dashboard |

Dispute, reprice, consent, delete confirmation, and privacy are **modals**, not routes.

### 2.2 Header

```text
[Credit Health Coach]  [Assessment project for Sure]      [Data source badge]  [Help] [Privacy] [Delete report / Reset sample]
```

- Data source badge: `Sample profile: Rohan` or `Uploaded report`.
- `Delete report` appears only for uploads and opens a confirmation modal. For personas it reads `Reset sample` and resets local statuses.
- On mobile the utilities collapse into a single menu button.

### 2.3 Dashboard section order (final)

| # | Section | Component | Anchor |
|---|---|---|---|
| 1 | Snapshot: score, source, best next step, factor strip | `ScoreSnapshot`, `FactorStrip` | `#snapshot` |
| 2 | What to do next | `ActionPlan` | `#plan` |
| 3 | What your score is worth | `LoanValueCard` | `#score-value` |
| 4 | What we found | `FindingsList` | `#findings` |
| 5 | What-if simulator | `Simulator` | `#simulator` |
| 6 | Eligibility and FOIR | `FoirCard` | `#foir` |
| 7 | Reprice opportunity (conditional) | `RepriceCard` | `#reprice` |
| 8 | Ask a question (stretch) | `ChatPanel` | `#chat` |
| 9 | Progress | `ProgressSummary` | `#progress` |

Local navigation lists sections 1 to 7 and 9. On desktop it is a sticky left rail. On smaller screens it becomes a horizontally scrollable tab row with a `Jump to` label.

---

## 3. Visual Foundation

### 3.1 Colour tokens

Define as CSS custom properties in `app/globals.css` and map them in the Tailwind theme (see 3.6). Values were checked for WCAG contrast.

```css
:root {
  /* Ink */
  --ink-950: #121212;   /* 18.7:1 on surface */
  --ink-800: #2a2a2a;   /* 14.4:1 */
  --ink-600: #606060;   /* 6.3:1, secondary text */
  --ink-500: #6b6b6b;   /* 5.3:1, helper text */
  --ink-400: #909090;   /* 3.2:1, DECORATIVE ONLY, never for text */

  /* Surfaces and lines */
  --surface: #ffffff;
  --surface-soft: #f7f7f5;
  --surface-warm: #f4f1eb;
  --line: #e4e4e4;            /* decorative dividers only */
  --control-border: #8a8a8a;  /* 3.45:1, inputs, checkboxes, sliders */

  /* Brand */
  --brand-blue: #0a66c2;       /* 5.7:1 on surface, white text on it 5.7:1 */
  --brand-blue-dark: #084d91;
  --brand-blue-soft: #eaf3fc;

  /* Status (each has a strong text colour and a soft background) */
  --positive: #147a52;         /* 4.8:1 on positive-soft */
  --positive-soft: #e9f6ef;
  --attention: #8a5200;        /* 5.9:1 on attention-soft */
  --attention-soft: #fff4df;
  --danger: #b42318;           /* 5.9:1 on danger-soft */
  --danger-soft: #fff0ee;

  /* Focus */
  --focus: #0a66c2;            /* 2px ring plus 2px white offset */
}
```

Rules
- `--ink-950` for the score, headings, and primary figures. `--ink-600` for secondary text. Never use `--ink-400` for text.
- `--brand-blue` only for the main action in a view, links, selected controls, focus, and the reprice card.
- Status colours carry meaning only with a label and an icon beside them.
- `--line` is decorative. Any border that is the only boundary of a control uses `--control-border`.
- Sections alternate between `--surface` and `--surface-soft`. No gradients, blobs, or shadows on cards.
- Light theme only for the first release.

### 3.2 Typography

Load Inter with `next/font/google` (latin subset, `display: swap`). System fallback stack:

```css
--font-sans: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
```

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 48 / 56 | 600 | Landing headline, large desktop only (36 / 44 below 1024) |
| H1 | 32 / 38 | 600 | Page title |
| H2 | 24 / 30 | 600 | Section title |
| H3 | 18 / 24 | 600 | Card and action title |
| Body large | 17 / 26 | 400 | Lead copy |
| Body | 15 / 23 | 400 | Default |
| Label | 13 / 18 | 500 | Field labels, metadata |
| Caption | 12 / 17 | 400 | Sources, disclaimers, helper text |
| Number | 36 / 42 | 600 | Score and primary rupee values |

- Apply `font-variant-numeric: tabular-nums` to all figures.
- Minimum text size is 12 px (captions only). Body copy is never below 15 px.

### 3.3 Spacing and shape
- Base unit 4 px. Page gutter 32 px (desktop), 20 px (mobile).
- Section gap 48 px (desktop), 40 px (mobile). Card padding 24 px (desktop), 20 px (mobile).
- Minimum control height 44 px. Radius: 12 px cards, 8 px inputs and badges.
- Card border: 1 px solid `--line` on `--surface`. Shadow only on modals and the mobile sticky bar.

### 3.4 Icons
Use `lucide-react` (add to dependencies in Phase 0), stroke width 1.75, 20 px default. An icon always sits beside a text label.

| Meaning | Lucide icon |
|---|---|
| Payment history | `CalendarCheck` |
| Utilisation | `Gauge` |
| Credit age | `Clock` |
| Credit mix | `Layers` |
| Enquiries | `Search` |
| Possible error | `CircleHelp` |
| Needs attention | `Flag` |
| Fix first | `TriangleAlert` |
| Good, done | `CircleCheck` |
| Estimate | `Calculator` |
| Privacy | `Lock` |
| Reprice | `MessageSquareText` |

### 3.5 Motion
- Only functional motion: expand and collapse, fade swap, focus ring. 150 ms, ease-out.
- Honour `prefers-reduced-motion`: replace motion with instant state changes.
- Never hide information behind animation.

### 3.6 Tailwind integration

```ts
// tailwind.config.ts (excerpt)
extend: {
  colors: {
    ink: { 950: "var(--ink-950)", 800: "var(--ink-800)", 600: "var(--ink-600)", 500: "var(--ink-500)" },
    surface: { DEFAULT: "var(--surface)", soft: "var(--surface-soft)", warm: "var(--surface-warm)" },
    brand: { DEFAULT: "var(--brand-blue)", dark: "var(--brand-blue-dark)", soft: "var(--brand-blue-soft)" },
    positive: { DEFAULT: "var(--positive)", soft: "var(--positive-soft)" },
    attention: { DEFAULT: "var(--attention)", soft: "var(--attention-soft)" },
    danger: { DEFAULT: "var(--danger)", soft: "var(--danger-soft)" },
    line: "var(--line)",
    control: "var(--control-border)",
  },
  borderRadius: { card: "12px", control: "8px" },
  fontFamily: { sans: ["var(--font-sans)"] },
}
```

### 3.7 Money, number, and date formatting
Implemented once in `lib/format.ts` and used everywhere.

| Function | Example output | Use |
|---|---|---|
| `formatInr(n)` | `₹6,00,000` | Tables, inputs, exact amounts |
| `formatInrShort(n)` | `₹6 lakh`, `₹1.2 crore` | Headlines and summaries (trim trailing zeros, max 2 decimals) |
| `formatRange(a, b)` | `₹1.2 lakh to ₹1.8 lakh` | Estimated ranges. Use the word "to", not a dash |
| `formatPct(x)` | `82.3%` | One decimal for utilisation and FOIR; two for interest rates (`8.25%`) |
| `formatDate(d)` | `21 Dec 2026` | Display dates |

EMI is always shown with its unit: `₹43,391 per month`. Tenure is shown as years and months (`18 years 0 months` or `18 years`).

---

## 4. Layout System

### 4.1 Desktop (1,024 px and up)
12-column grid inside a 1,200 px maximum container.

```text
┌──────────────────────────────────────────────────────────────┐
│ Header                                                       │
├───────────────┬──────────────────────────────────────────────┤
│ Section rail  │ Main content                                 │
│ 2 columns     │ 10 columns                                   │
│ sticky        │ Snapshot, plan, value, findings, simulator,  │
│               │ eligibility, reprice, progress                │
└───────────────┴──────────────────────────────────────────────┘
```

### 4.2 Tablet (640 to 1,023 px)
No rail; use the horizontal section tab row (sticky under the header). Factor and finance cards use two columns.

### 4.3 Mobile (below 640 px)
One column in the same order. Score and best next step are visible before the first long scroll. Sliders are full width. The factor strip scrolls horizontally with a visible fade at the edge, and each card stays readable at 390 px.

---

## 5. Screens

### 5.1 Landing (`/`)
- Header: wordmark, assessment label, `Privacy`.
- Hero, two columns on desktop (copy left, product preview right), stacked on mobile.
  - Headline: `Improve your credit score. See what it could save.`
  - Supporting copy: `Try a sample profile or upload a report to find the few actions that matter most for your next home loan decision.`
  - Primary CTA: `Try a sample profile`. Secondary CTA: `Upload my report`.
  - Under the CTAs, in caption size: `Sample profiles use made-up data. Figures are estimates, not lender quotes.`
- Product preview: a static card showing a score, one action, and a rupee estimate (not a generic chart). Marked `Example`.
- Three-step strip: `Load your report` then `Find what is costing you` then `Follow a clear plan`.
- Trust row: `Try without personal data`, `Estimates are labelled`, `Your lender decides rate changes`.
- Warm neutral band (`--surface-warm`) behind the preview only.

### 5.2 Start (`/start`)
Two choices, safest first.
1. `Use a sample profile` (recommended badge).
2. `Upload my credit report` (opens the consent modal first).

**PersonaCard** shows: initials avatar (no photos), name, one-line situation, score, lesson.

| Persona | Situation line | Lesson line |
|---|---|---|
| Rohan | `Score 662, high card use, two missed EMIs` | `See how paying down a card can change the picture.` |
| Meera | `Score 790, existing home loan at 8.9%` | `See when asking your current bank to review the rate may be worth exploring.` |
| Arjun | `Score 705, six recent enquiries` | `See how pausing new applications can help.` |
| Sana | `Score 720, possible report errors` | `See how to check and prepare a dispute.` |
| Vikram | `Score 610, overdue balance` | `See why overdue amounts come first.` |

Selecting a persona goes straight to the dashboard with no consent.

### 5.3 Consent (modal over `/start`)
Single-column reading layout with three short sections:
- `What we read`: score, accounts, balances, payment history, enquiries.
- `What we do with it`: check for patterns and create a plan. Personal identifiers are hidden before any AI step.
- `What you control`: skip upload, delete the report any time, dismiss any finding.

Checkbox: `I understand what will be processed and want to continue.` The `Continue` button stays disabled until checked. A `Privacy details` link opens the privacy modal. Do not lead with legal text.

### 5.4 Upload and parsing
`UploadDropzone` states: idle, drag over, uploading, rejected (wrong type or size), success.

Parsing panel (centred, indeterminate bar, no fake percentage):

```text
Reading your report                      Done
Finding accounts and enquiries           In progress
Checking for patterns                    Next
```

A `Cancel` link returns to the upload step. Failure uses `InlineError` with `Try again` and `Use a sample profile`.

### 5.5 Review (`/review/[reportId]`, uploads only)
Purpose: let the user catch parser mistakes before analysis, and add optional details.

Layout: two columns on desktop, stacked on mobile.
- **Left, `What we found`:**
  - Summary line: `We found 6 accounts and 4 enquiries. Please check they look right.`
  - Score, bureau, and report date.
  - Compact table of accounts: lender, type, limit or amount, balance, status.
  - If `parseWarnings` exist, a calm list: `We were not sure about: [field]`.
- **Right, `Add details for better results (optional)`** (`FinanceInputsForm`):
  - Net monthly income.
  - Existing monthly EMIs not shown in the report.
  - Home loan: `Planned` or `Existing`, amount, tenure, current rate and lender (existing only).
  - Amount you can put towards debt each month.
  - Helper text under each field explaining why it helps.
- Actions: primary `Looks right, continue`, tertiary `Try a different file`, tertiary `Skip details`.

Editing parsed values is out of scope for the first release.

### 5.6 Dashboard

#### 5.6.1 Snapshot (`ScoreSnapshot` and `FactorStrip`)

```text
┌──────────────────────────────────────────────────────────────┐
│ Your credit health                                           │
│ Rohan's sample profile · CIBIL · 21 Dec 2026                 │
├───────────────────────┬──────────────────────────────────────┤
│ Score                 │ Your best next step                  │
│ 662                   │ Bring Card A below 30% use           │
│ Needs work            │ Estimated: 15 to 30 points           │
│                       │ Estimated interest: ₹X to ₹Y         │
│                       │ [See the steps]                      │
└───────────────────────┴──────────────────────────────────────┘
```

- Score uses the Number token in `--ink-950`, with a plain status label (not a coloured dial).
- Best next step is the top-ranked action. `See the steps` scrolls to `#plan` and expands the first `ActionCard`.
- If the score is missing (for example `NH`): `Score not available`, with an explanation and the factors still shown.
- Below it, `FactorStrip` shows five `FactorCard`s: icon, name, `StatusBadge`, one line of explanation, `TermHint`. On mobile it scrolls horizontally.

#### 5.6.2 What to do next (`ActionPlan`, `ActionCard`)
- Numbered vertical list, one `ActionCard` per action (maximum five).
- Header line: `2 of 5 complete`.
- Each card contains: rank number, action title, reason linked to a finding, exact computed amount or threshold, estimated score range, estimated rupee effect (only if a band change is possible), two to three steps, completion control.
- The first card is expanded. Others are collapsed (title, amount, and one-line reason visible). Expansion is a disclosure button with `aria-expanded`.
- **Wording rule:** show the deterministic template wording immediately. When validated AI wording arrives, swap it in with a 150 ms fade. Never render partly streamed AI text for the plan, because it has not passed number validation. Do not swap wording inside a card the user is currently interacting with; apply it on blur or collapse.
- Completion: checkbox labelled `Mark as done`. Feedback appears inline: `Saved. Undo`. Completing a card updates the count without navigation.
- Titles are actions the user can do (`Bring Card A below 30% use`), never jargon.

States: todo, expanded, done, dismissed, estimate unavailable (`Estimate not available for this step`).

Fallback: if the plan used template text only, no error is shown. A caption may say `Plain wording shown`.

#### 5.6.3 What your score is worth (`LoanValueCard`)
Two-column comparison:

| Current illustrative band | Next illustrative band |
|---|---|
| Band label, rate | Band label, rate |
| EMI per month | EMI per month |
| Total interest | Total interest |

- Headline (qualified): `Moving into the next illustrative band could reduce estimated interest by ₹X to ₹Y over the selected tenure.`
- If the plan's estimated range crosses a band, add: `Completing your plan could move you to [band].`
- Persistent label inside the card: `Illustrative rate bands. Actual lender pricing varies.`
- Disclosure `How is this estimated?` shows the EMI formula, the loan amount and tenure used, and the full illustrative band table.
- Missing inputs: replace the comparison with an inline form (loan amount, tenure) and the copy `Add your planned or existing home loan to see the rupee impact.` Submitting updates the card without leaving the page.
- Lowest band: add a plain note `Some lenders may decline applications in this range. Fixing overdue amounts and late payments comes first.`
- Optional Recharts bar comparing EMI for the two bands, with a text equivalent (see 8).

#### 5.6.4 What we found (`FindingsList`, `FindingRow`)
Two groups, in this order:
1. `Please confirm` (shown only if possible-error findings exist): rows needing the user's answer.
2. `What we found`: certain findings, sorted by severity.

Row anatomy: status icon and badge, plain title, one evidence line, `Why it matters` disclosure, and a control.

Example:

```text
Needs attention   Card A is using 82% of its limit
                  ₹41,000 used of ₹50,000
                  Why it matters ▸
                  [See the paydown plan]
```

Possible-error rows use a question and three buttons: `Yes, it is mine`, `No, something is wrong`, `I am not sure`. Do not show a dispute control before the user answers. After `No, something is wrong`, show `Prepare a dispute draft` which opens the `DisputeModal`.

Severity to badge mapping:

| Finding severity | Badge label | Style |
|---|---|---|
| critical | `Fix first` | danger |
| high | `Needs attention` | attention |
| medium | `Worth fixing` | attention |
| low | `Worth a look` | neutral |
| info | `Good to know` | neutral |
| possible (needs confirmation) | `Please confirm` | brand-soft |

Row states: certain, possible, confirmed (user said recognised), disputed (draft created), dismissed.

#### 5.6.5 What-if simulator (`Simulator`)
Controls: account selector (credit cards only, plus `All cards`), payment slider, numeric amount input (kept in sync), `Reset`, optional `Add this to my plan`.

Outputs, always in this order, as a before and after table:
1. New balance.
2. New card utilisation.
3. Estimated score impact range.
4. Illustrative band outcome.
5. Estimated EMI and interest difference (only if home loan inputs exist).

- Calculations run in the browser with the shared functions; no network request.
- Slider range 0 to current balance. Input clamps to that range and shows `Maximum is ₹X`.
- Output region has `aria-live="polite"`, updated at most once per 400 ms.
- A small bar for utilisation before and after may support the table but never replaces it.
- States: no payment, partial, full, no card accounts (`No card accounts found in this report`), no loan context (rows 5 hidden with the prompt to add details).
- Caption: `Estimated, not a bureau or lender figure.`

#### 5.6.6 Eligibility and FOIR (`FoirCard`)
- Large status meter with three labelled zones and a marker at the configured cap:
  - `Comfortable`: at or below 40%.
  - `Tight`: above 40% and within the cap.
  - `Over the cap`: above the cap (default 50%).
- Beside the meter: monthly income, existing obligations (including card minimum dues), remaining estimated EMI capacity, estimated eligible loan.
- Table of existing EMIs, each with `Clearing this EMI could add about ₹X of estimated eligibility.`
- Missing income: show the structure with dashes and an inline `Add your monthly income` field.
- Labelled `Estimated` wherever a derived figure appears.

#### 5.6.7 Reprice opportunity (`RepriceCard`)
- Shown only when the TRD's `finance.reprice` is non-null (existing home loan, current rate entered, gap at or above the configured minimum).
- Calm brand-blue treatment, not a warning style.
- Heading: `Your current rate may be above the illustrative rate for your score band.`
- Shows current rate, illustrative band rate, estimated monthly difference, estimated remaining-tenure difference (labelled `Potential, estimated`).
- Primary button: `Draft a message to my lender`. Always-visible line: `Your lender decides whether to change the rate. This is not a promise.`
- Hidden entirely when not relevant. No placeholder card.
- Not shown if a critical payment issue exists (the TRD ranking rule).

#### 5.6.8 Progress (`ProgressSummary`)
- `2 of 5 actions complete`, a thin progress bar, and a list of completed actions and resolved findings.
- Empty state: `Complete your first step to see progress here.`
- No points, badges, streaks, or confetti.
- Trend chart is a stretch item, shown only when more than one snapshot exists.

#### 5.6.9 Ask a question (`ChatPanel`, stretch)
Collapsed by default. Suggested prompts: `Why is my score low?`, `What should I pay first?`, `Will closing a card hurt?`. Streams answers. Footer: `Answers use only your report and are not financial advice.`

### 5.7 Dispute modal (`DisputeModal`)
Four steps in one modal with a step indicator.
1. **Confirm:** summary of the finding and the user's answer.
2. **Evidence:** what is wrong, what is correct, dates, notes on documents.
3. **Draft:** generated letter with placeholders highlighted in `--attention-soft`. `Edit`, `Copy`, `Print or save as PDF`.
4. **Track:** `Mark as sent` with a date.

Footer on every step: `Drafts are suggestions, not legal advice. This is not a guarantee of correction.`

### 5.8 Reprice modal (`RepriceModal`)
1. **Check the facts:** lender, masked loan reference, current rate, score, report date.
2. **Draft:** polite email with placeholders (`[TARGET RATE]`, `[BORROWER NAME]`). `Edit`, `Copy`, `Print`.
3. Closing line: `Your lender decides. This does not guarantee a lower rate.`

### 5.9 Delete and reset
Confirmation modal: `Delete this report and everything derived from it? This cannot be undone.` Destructive button `Delete report`, tertiary `Cancel`. On success return to `/start` with an inline note `Your report was deleted.`

### 5.10 Error and empty states

| Situation | Treatment |
|---|---|
| Invalid file | Inline rejection in the dropzone: `Please upload a PDF under 10 MB.` |
| Parse failure | `InlineError`: `We could not read this report.` with `Try again` and `Use a sample profile` |
| Analysis failure | `We could not analyse this report.` with `Retry` |
| AI unavailable | Keep deterministic content. Caption `Plain wording shown.` |
| Report not found | `We could not find this report.` with `Start again` |
| Report older than 90 days | Calm banner: `This report is more than 90 days old. A fresh report may change the picture.` |
| Service unavailable | `Something went wrong on our side. Your data was not changed.` |

---

## 6. Components

### 6.1 Naming map (this document wins on names)

| Use this name | Replaces TRD name | File |
|---|---|---|
| `ScoreSnapshot` | part of `ScoreValueCard` | `components/ScoreSnapshot.tsx` |
| `FactorStrip` and `FactorCard` | `FactorBreakdown` | `components/FactorStrip.tsx`, `FactorCard.tsx` |
| `ActionPlan` and `ActionCard` | `ActionPlan` | `components/ActionPlan.tsx`, `ActionCard.tsx` |
| `LoanValueCard` | `ScoreValueCard` | `components/LoanValueCard.tsx` |
| `FindingsList` and `FindingRow` | `FindingsList` | `components/FindingsList.tsx`, `FindingRow.tsx` |
| `Simulator` | `WhatIfSimulator` | `components/Simulator.tsx` |
| `FoirCard` | `FoirCard` | `components/FoirCard.tsx` |
| `RepriceCard` and `RepriceModal` | `RepriceCard` | `components/RepriceCard.tsx`, `RepriceModal.tsx` |
| `ProgressSummary` | `ProgressSummary` | `components/ProgressSummary.tsx` |
| `DisputeModal` | `DisputeModal` | `components/DisputeModal.tsx` |
| `ChatPanel` (stretch) | `ChatPanel` | `components/ChatPanel.tsx` |

Shared components: `SiteHeader`, `SiteFooter`, `SectionNav`, `StatusBadge`, `TermHint`, `Disclosure`, `Modal`, `InlineError`, `EstimateLabel`, `PersonaCard`, `UploadDropzone`, `ConsentPanel`, `ParsingProgress`, `ReviewPanel`, `FinanceInputsForm`, `LetterPreview`.

### 6.2 Data each component reads (from `/api/analyse` and the report)

| Component | Reads |
|---|---|
| `ScoreSnapshot` | `report.score`, `report.bureau`, `report.reportDate`, `actions[0]` |
| `FactorCard` | `factors[]` |
| `ActionCard` | `actions[]` and the validated plan JSON (wording only) |
| `LoanValueCard` | `finance.scoreValue`, `actions[].rupeeImpact` |
| `FindingRow` | `findings[]` |
| `Simulator` | `report.accounts`, `report.profile`, `simulatePayment()` (client-side) |
| `FoirCard` | `finance.foir`, `finance.foirStatus`, `finance.capacity`, `finance.eligibleLoan`, loan accounts' `emiAmount` |
| `RepriceCard` | `finance.reprice` |
| `ProgressSummary` | `actions[].status`, `findings[]` |

### 6.3 Component states to implement

| Component | States |
|---|---|
| `SiteHeader` | desktop, mobile menu, sample badge, upload badge |
| `SectionNav` | rail, tab row, selected, focus |
| `ScoreSnapshot` | ready, score missing, loading, error |
| `FactorCard` | good, needs work, hurting, empty |
| `StatusBadge` | positive, attention, danger, neutral, brand-soft |
| `ActionCard` | collapsed, expanded, done, dismissed, estimate unavailable |
| `FindingRow` | certain, possible, confirmed, disputed, dismissed |
| `LoanValueCard` | populated, range, missing inputs, lowest band |
| `FoirCard` | comfortable, tight, over cap, missing income |
| `RepriceCard` | hidden, relevant, generating, generated |
| `Simulator` | no payment, partial, full, no card, no loan context |
| `ProgressSummary` | empty, in progress, complete |
| `ConsentPanel` | unchecked, checked |
| `UploadDropzone` | idle, drag over, uploading, rejected, success |
| `Modal` | open, loading, error, print view |
| `ReviewPanel` | ready, with warnings, missing details |
| `InlineError` | parse, analysis, service, validation |

### 6.4 `StatusBadge`
A pill with an icon and a text label, 8 px radius, Label token, never colour alone.

| Variant | Background | Text | Icon |
|---|---|---|---|
| positive | `--positive-soft` | `--positive` | `CircleCheck` |
| attention | `--attention-soft` | `--attention` | `Flag` |
| danger | `--danger-soft` | `--danger` | `TriangleAlert` |
| neutral | `--surface-soft` | `--ink-600` | none |
| brand-soft | `--brand-blue-soft` | `--brand-blue-dark` | `CircleHelp` |

Factor status labels: `Good`, `Needs work`, `Hurting`.

### 6.5 `EstimateLabel`
A small caption with a `Calculator` icon: `Estimated`. Required beside every heuristic number (see 7.4). Rate bands use the label `Illustrative`.

### 6.6 Charts (Recharts, lazy loaded)
- Allowed: EMI comparison bars in `LoanValueCard`, utilisation before and after in `Simulator`, trend in `ProgressSummary` (stretch).
- Each chart has `role="img"` with an `aria-label` summarising it, and a `View as table` disclosure with the same values.
- Colours come from tokens. Series are distinguished by label and pattern, not colour alone.
- A chart never hides the underlying numbers.

---

## 7. Interaction and Content

### 7.1 Buttons

| Type | Use | Style |
|---|---|---|
| Primary | One per view (`Try a sample profile`, `Continue`, `Looks right, continue`) | `--brand-blue` background, white text |
| Secondary | Reversible support (`See the steps`, `Add details`) | White, `--control-border` outline, `--ink-950` text |
| Tertiary | Low emphasis (`Skip details`, `Cancel`) | Text only |
| Destructive | Delete report only | `--danger` background, white text, with confirmation |

Sentence case. No promotional wording (`Get started now`, `Unlock`).

### 7.2 Forms
- Labels above inputs. Units in the label or a trailing affordance.
- Currency inputs: `type="text"` with `inputMode="numeric"`. Format with Indian grouping on blur, keep editable as a number on focus.
- Errors appear under the field with an icon and text, linked with `aria-describedby`.
- Each optional field says why it helps (`Used to estimate how much you could borrow`).
- Keep the first form short; details can be added later from the dashboard.

### 7.3 Tooltips and disclosure
- `TermHint` opens on hover, focus, and tap (popover, not hover-only). It has a visible title and a one or two sentence explanation, and closes with `Escape`.
- Glossary terms: utilisation, days past due, FOIR, EMI, enquiry, credit age, credit mix, rate band, reprice, tenure.
- Example: `Utilisation: how much of your available card limit you are using. Lower is generally better for a credit profile.`

### 7.4 Required labels

| Information | Required label |
|---|---|
| Score impact, eligibility, EMI or interest effect | `Estimated` beside the number |
| Rate bands and band-based figures | `Illustrative` |
| Reprice | `Your lender decides` |
| Generated letters and plans | `Not a guarantee` or the disclaimer line |

### 7.5 Voice
- Direct: `Your card is using 82% of its limit.`
- Helpful: `Paying it below 30% may improve this factor.`
- Qualified: `Estimated impact: 15 to 30 points.`
- Respectful: `We found a possible mismatch. Do you recognise this account?`

Prefer: `estimated`, `illustrative`, `could`, `may`, `possible`, `current lender`, `review`, `confirm`, `next step`, `what we found`.
Avoid: `guaranteed`, `instant approval`, `fix your score`, `hack`, `secret`, `bad borrower`, `pre-approved`, `lowest rate`, `will save`, `must switch`.

### 7.6 Loading
- Skeletons match final layout dimensions to keep cumulative layout shift low.
- Deterministic content (factors, findings, finance, template plan) appears first. Never replace the dashboard with a full-page spinner.
- Inline feedback near the changed object (`Saved. Undo`). Do not rely on toasts for financial state changes.

### 7.7 Print
Letter modals use a `.print-area` wrapper. A print stylesheet hides everything except it and removes background colours.

---

## 8. Accessibility

Target WCAG 2.2 AA.
- Text contrast at least 4.5:1, large text and UI components at least 3:1 (tokens above were checked).
- Never use colour alone for status. Always pair with text and an icon.
- Visible focus on all interactive elements: 2 px `--focus` outline with a 2 px white offset.
- All inputs have programmatic labels and linked error text.
- Sliders have a synced numeric input and announce value changes.
- Modals trap focus, close with `Escape`, and return focus to the trigger.
- Disclosures use `aria-expanded` and `aria-controls`.
- Tables remain readable at 200% zoom, with proper header cells.
- Use one `h1` per page, ordered headings, and landmarks (`header`, `nav`, `main`, `footer`).
- Respect `prefers-reduced-motion`.
- Tap targets at least 44 by 44 px.

---

## 9. Responsive Acceptance Criteria

| Width | Must hold |
|---|---|
| 1,280 px | No horizontal scroll. Score, source, and next step visible above the fold. Rail does not overlap content |
| 834 px | Rail replaced by tab row. Factor and finance cards in two columns. Modals usable without a separate page |
| 390 px | No page-level horizontal scroll. Primary action visible after the first content block. Currency and percentages do not clip. Slider at least 44 px high with a numeric input |

---

## 10. Analytics (optional, no personal data)

Implement as a tiny `track(event, props)` helper that logs to the console in development and is a no-op unless an endpoint is configured. Never log report content, PAN, account numbers, names, or letter text.

| Event | Properties |
|---|---|
| `sample_profile_selected` | persona id |
| `report_upload_started` | file type, size bucket |
| `report_analysis_completed` | source, account count bucket, warning count |
| `review_confirmed` | had warnings (boolean) |
| `action_viewed` | action type, rank |
| `action_completed` | action type, rank |
| `simulator_used` | account type, payment bucket |
| `possible_error_answered` | issue type, response |
| `dispute_draft_created` | issue type |
| `reprice_draft_created` | current-rate bucket, band-rate bucket |
| `report_deleted` | source |

---

## 11. Design QA Checklist

- [ ] First viewport on the dashboard shows the score, source, and best next step.
- [ ] A sample persona reaches a useful dashboard with no consent and no personal data.
- [ ] Every heuristic number has `Estimated` beside it. Every rate band says `Illustrative`.
- [ ] A possible error asks for confirmation before any dispute control appears.
- [ ] The reprice card never appears without an existing home loan and current rate.
- [ ] No Sure logo, no Sure links in the header, and the not-affiliated footer line is present.
- [ ] Plan wording never shows unvalidated AI text; template wording appears first.
- [ ] Empty, loading, error, and success states exist for every async section.
- [ ] Keyboard-only run completes the sample journey including both modals.
- [ ] Screen at 390 px, 834 px, and 1,280 px passes section 9.
- [ ] Page at 200% zoom stays usable.
- [ ] Automated accessibility scan (for example axe) reports no serious or critical violations.
- [ ] Layout does not jump when AI wording swaps in or when the simulator updates.
- [ ] Forbidden words in 7.5 do not appear anywhere in the UI copy.
- [ ] The interface stays understated: remove any decoration that competes with the next action.
