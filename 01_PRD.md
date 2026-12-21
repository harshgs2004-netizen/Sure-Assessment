# Credit Score Improvement Solution: Product Requirements Document (PRD)

Version 2.0 | Status: Ready for build | Audience: coding agent and reviewers

---

## 1. Context and Purpose

This product is the submission for an interview assessment for a Product Engineer Intern role at Sure (sure.financial).

**The brief:** "Create a solution that helps users improve their credit score." The solution will be presented in the interview. A developed, working solution is a bonus.

**What the reviewers will likely look for:**
- Clear product thinking: a defined user, a real problem, sensible scope, honest trade-offs.
- A working, deployed product that can be tried without friction.
- Engineering judgment: correct logic, sensible architecture, safe handling of sensitive financial data.
- Fit with Sure's world, which is helping Indian borrowers stop overpaying on home loans.

### Why this solution fits Sure

Sure's public positioning is "never pay more on your home loans". Their public content links the credit score directly to money:

- A higher score places a borrower in a better home loan rate band.
- A higher rate on a long-tenure loan costs lakhs in extra interest.
- Existing EMIs reduce how much a borrower can be approved for (FOIR).
- Their customers' stories describe improving a score and then asking their bank to reprice the loan.
- Users value being told what to do next, not just shown numbers.

This product therefore frames score improvement as **rupees saved on a home loan**, not just points gained.

---

## 2. Overview

Credit Health Coach turns a credit report into a short, personalised, trackable action plan, and shows what the improvement is worth on a home loan.

**One-line pitch:** From "here is your score" to "here is what to do, and what it saves you."

---

## 3. Problem Statement

Many people know their credit score but do not understand:

- What drives it (payment history, utilisation, credit age, mix, enquiries).
- Whether their report has mistakes (unknown accounts, wrong balances, closed accounts shown as open, duplicates, incorrect late payments).
- How much of their card limit to use and what to pay down first.
- What a better score is actually worth in interest saved and loan eligibility.
- When a better score is enough to ask their lender for a lower rate.

Credit reports are dense and written for lenders. There is no simple, personalised tool that converts report data into clear corrective actions, shows their money value, and tracks whether the actions worked.

---

## 4. Goals and Non-Goals

### Goals

1. Load a credit report (PDF upload or sample persona) and show a plain-language breakdown immediately.
2. Detect common issues with deterministic rules.
3. Flag possible reporting errors and let the user confirm or dismiss them.
4. Produce a ranked plan of 3 to 5 actions with exact amounts computed from the report.
5. Let the user test decisions with a live "what if I pay this much" simulator.
6. **Show what the score is worth:** estimated home loan rate band, EMI, and total interest difference if the score moves up a band.
7. **Show FOIR and eligibility headroom:** how existing EMIs limit borrowing, and what clearing one adds.
8. **Reprice nudge:** when the user's current loan rate looks high relative to their score band, draft a request to the lender to reprice.
9. Help the user dispute a confirmed error with an AI-drafted letter.
10. Track action completion.
11. Be deployed and usable by reviewers without uploading personal data.

### Non-Goals

- Direct bureau API integration (CIBIL, Experian, Equifax, CRIF).
- Exact score prediction. All score and rate figures are estimates.
- Real lender quotes or rate comparison.
- Legal or regulated financial advice.
- Balance transfer execution, loan origination, or lender partnerships.
- Alerts, fraud monitoring, multi-bureau comparison.

---

## 5. Product Principles

1. **Rules decide, AI explains.** Every number and flag comes from code. The LLM only rewrites, explains, and drafts.
2. **Estimates are labelled.** Score impact, rate bands, and savings are always shown as estimates or ranges. Rate bands are illustrative, not lender quotes.
3. **The user confirms before any dispute.** The system suggests possible errors; only the user can say an account is not theirs.
4. **No invented facts.** Every claim traces to a field in the report or a user input.
5. **Guidance, not advice.** Plans and letters carry a short disclaimer.
6. **Money first.** Where possible, show the rupee value of an action.
7. **Fast first.** Deterministic output appears immediately; AI content streams in after.
8. **Try it without risk.** Personas are the default entry; real uploads are optional.

---

## 6. Users and Personas

### Target users

| User | Description | Need |
|---|---|---|
| First-time home loan applicant | 22 to 32, salaried, thin or low score | Understand what blocks a good rate and fix it first |
| Existing borrower | Has a home loan, improved their score | Know whether to ask the lender to reprice |
| Suspicious user | Sees an unfamiliar account or wrong late mark | Verify and dispute errors |

### Demo personas (synthetic data, no real people)

| Persona | Profile | Showcases |
|---|---|---|
| Rohan | Score 662, 3 cards at about 80% utilisation, 2 missed EMIs, net income 90,000, car loan EMI 14,000, planned home loan 50 lakh over 20 years | Utilisation paydown, autopay, band movement and interest saved, FOIR |
| Meera | Score 790, clean history, one card at 12%, net income 1,20,000, existing home loan 40 lakh outstanding at 8.9% with 18 years left | Reprice nudge (current rate above her band), maintain behaviour |
| Arjun | Score 705, 6 enquiries in 4 months, accounts under 1 year old, net income 75,000, planned home loan 35 lakh | Enquiry pause, thin credit age |
| Sana | Score 720 with a closed loan still showing a balance and a duplicate card entry, net income 1,00,000, planned home loan 45 lakh | Error detection, dispute flow, score recovery value |
| Vikram | Score 610, active overdue amount, one settled account, net income 70,000, several EMIs | Overdue-first priority, FOIR breach, eligibility headroom |

---

## 7. User Stories

| ID | As a... | I want to... | So that... |
|---|---|---|---|
| US1 | User | try a sample profile | I can see the product without sharing my data |
| US2 | User | upload my credit report PDF | I do not have to type my data |
| US3 | User | see my score broken into factors | I understand what helps or hurts |
| US4 | User | see what my score is worth on a home loan | I understand why improving it matters |
| US5 | User | see automatic flags for risky behaviour | I know what to fix |
| US6 | User | be asked whether I recognise a suspicious account | I only dispute real errors |
| US7 | User | get a short ranked list of actions with amounts | I know exactly what to do |
| US8 | User | drag a slider to see the effect of a payment | I can plan it, including the estimated interest effect |
| US9 | User | see my FOIR and how much more I could borrow by clearing a loan | I understand my eligibility |
| US10 | Borrower | get a draft message asking my lender to reprice | I can act on a better score |
| US11 | User | generate a dispute letter from confirmed facts | I can contact the bureau and lender |
| US12 | User | tick off actions and see progress | I stay motivated |
| US13 | User | know my data is handled safely | I trust the product |

---

## 8. Functional Requirements

### F1. Report Input

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F1.1 | Select a sample persona | Five personas on the landing page; loads quickly with no upload |
| F1.2 | Upload a PDF credit report | Accepts PDF up to 10 MB; rejects other types with a clear message |
| F1.3 | Optional finance inputs | Net monthly income, existing EMIs (if not in report), and home loan context (planned or existing: amount, tenure, current rate, lender) |
| F1.4 | Show parse progress | Steps shown: reading, detecting accounts, running checks |
| F1.5 | Handle parse failure | Offers retry, a sample persona, or format guidance |
| F1.6 | Consent screen | Required before any real upload; not required for personas |

### F2. Factor Breakdown

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F2.1 | Five factors: payment history, utilisation, credit age, credit mix, enquiries | Each has a status (good, needs work, hurting) with icon and one-line explanation |
| F2.2 | Show the reported score | Displayed with bureau and report date |
| F2.3 | Explain terms on demand | Short tooltips for jargon |

### F3. Issue Detection

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F3.1 | Rule-based flags | Utilisation, late payments, enquiries, credit age, negative status, overdue amounts, high FOIR |
| F3.2 | Possible-error candidates | Closed with balance, balance above limit, duplicate lender and open date |
| F3.3 | AI suspected-issues step | Confidence label and a question for the user per candidate |
| F3.4 | Severity ordering | Sorted by severity then impact |
| F3.5 | Evidence shown | Each finding shows the data it came from |

### F4. Action Plan

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F4.1 | Candidate actions from findings | Every action has computed parameters (amounts, counts) |
| F4.2 | Ranking | Overdue first, then priority formula; conflicts removed |
| F4.3 | Cap at 5 actions | Never more than 5 |
| F4.4 | Optional monthly surplus | Large paydowns are split across months |
| F4.5 | Rupee impact | Where an action can move the score band, show estimated interest saved as a range |
| F4.6 | AI wording | Title, reason, 2 to 3 steps, timeframe wording; uses only provided numbers |
| F4.7 | Fallback | If AI output fails validation twice, show a template plan |

### F5. What-If Simulator

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F5.1 | Payment slider on a chosen card | Updates utilisation, estimated score range, and rate band outcome with no network call |
| F5.2 | Before and after | Utilisation, estimated score range, band, estimated EMI and interest difference (if home loan context exists) |
| F5.3 | Estimate labelling | "Estimated, not a bureau or lender figure" always visible |

### F6. Score Value (Rate Impact)

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F6.1 | Map score to an illustrative rate band | Uses the configurable band table in the TRD |
| F6.2 | Show EMI and total interest at the current band | Requires loan amount and tenure; otherwise prompt to add them |
| F6.3 | Show the next band and the difference | EMI per month and total interest difference to the next band |
| F6.4 | Show an estimated range | If the plan's estimated score range crosses a band boundary, show the savings as a range |
| F6.5 | Disclaimer | "Illustrative bands. Actual lender pricing varies." |

### F7. FOIR and Eligibility

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F7.1 | Compute FOIR | (existing EMIs plus card minimum dues) divided by net monthly income |
| F7.2 | Show status | Comfortable, tight, or over the cap (cap configurable, default 50%) |
| F7.3 | Show eligible loan estimate | Based on remaining EMI capacity, rate band, and tenure |
| F7.4 | Clearing-a-loan insight | For each existing EMI, show the extra eligible loan amount if cleared |

### F8. Reprice Nudge

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F8.1 | Show only when relevant | Existing home loan with a current rate, and current rate exceeds the band rate by at least the configured gap |
| F8.2 | Show the potential gap | Estimated monthly EMI and total interest difference as a range, labelled as potential |
| F8.3 | Draft message | AI drafts a polite request to the lender using only confirmed facts; placeholders for anything missing |
| F8.4 | Review and export | User can edit, copy, or print |
| F8.5 | No promises | Copy states the lender decides; no guarantee of a lower rate |

### F9. Dispute Helper

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F9.1 | User confirmation gate | Dispute starts only after "I do not recognise this" or "this is incorrect" |
| F9.2 | Evidence form | What is wrong, what is correct, dates, notes on documents |
| F9.3 | Letter generation | Uses only confirmed facts and user evidence; placeholders for missing items |
| F9.4 | Review and export | Edit, copy, or print to PDF |
| F9.5 | Follow-up marker | Stores the date marked as sent |

### F10. Grounded Q&A (stretch)

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F10.1 | Chat panel | Streams answers using only the user's findings and the knowledge block |
| F10.2 | Out-of-scope handling | Declines guarantees, legal advice, and investment advice |

### F11. Progress Tracking

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F11.1 | Action checklist | Each action has todo, done, or dismissed; saved to the database |
| F11.2 | Completion summary | Percentage complete and which findings are resolved |
| F11.3 | Trend (stretch) | Score trend across saved snapshots, if more than one exists |

---

## 9. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Performance | Findings on screen within 300 ms; first AI text within 2 s; full plan within 6 s; personas within 500 ms; simulator instant |
| Reliability | AI failure never blocks the dashboard; template fallback always available |
| Privacy | Consent before real upload; PAN and account numbers masked before any AI call; encrypted storage; minimal retention; delete-my-data supported |
| Accuracy | Zero invented figures in AI output (validated); all estimates labelled |
| Accessibility | Keyboard navigable, sufficient contrast, status never conveyed by colour alone |
| Responsiveness | Works on mobile and desktop |
| Availability | Deployed at a public URL with seeded personas |

---

## 10. UX Requirements

- Single dashboard, low text density, scannable quickly.
- Green, amber, red status plus icon and label.
- A prominent "What your score is worth" card near the top.
- Skeleton loaders while AI content streams.
- Plain language; a tooltip for every technical term.
- Clear empty and error states with a next step.
- All rupee figures use Indian number formatting (lakh and crore grouping).

---

## 11. Success Metrics

**Product (to discuss in the interview, measured in a real rollout):**
- Share of users who complete their first action.
- Share of users whose plan crosses a rate band.
- Estimated interest saved per user (sum of range midpoints).
- Dispute started to letter exported conversion.
- Reprice nudge shown to drafted message conversion.

**Quality (verified before submission):**

| Metric | Target |
|---|---|
| Time to first findings | within 300 ms |
| Invented-figure rate in AI output | 0 (validator blocks) |
| Persona end-to-end completion | 100% across five personas |
| PDF parse success on a real sample | at least 80% of accounts mapped correctly |
| Finance function accuracy | matches published test vectors in the TRD |

---

## 12. Assumptions

- Users can obtain their own report (for example, one free report per year from a bureau) and upload it as a PDF.
- Rate bands are illustrative placeholders informed by public explanations of score-to-rate patterns, not real lender data.
- Score impact bands are heuristics, not bureau outputs.
- The submission is demonstrated with synthetic data.

---

## 13. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| PDF layouts vary across bureaus | Parse failures | Section-marker parser first, AI fallback, personas as the default path |
| AI invents numbers | Loss of trust | Structured input, number validator, template fallback |
| Rate and score impact look unreliable | Credibility | Ranges, "estimated" and "illustrative" labels, configurable bands |
| Sensitive data exposure | Privacy harm | Masking, encryption, synthetic demo data, minimal retention |
| Users over-trust output | Bad decisions | Disclaimer, no guarantees, user confirmation for disputes, reprice copy states lender decides |
| Scope too broad | Incomplete build | Build in the phase order in the implementation plan; chat and trend are stretch |

---

## 14. Roadmap (beyond the submission)

1. Direct bureau and account aggregator integration with a consent flow.
2. Real lender rate comparison and balance transfer guidance.
3. Alerts for due dates, utilisation spikes, and new enquiries or accounts.
4. Goal tracking ("reach a target score").
5. Lender-specific reprice and dispute templates, with response tracking.

---

## 15. Open Questions

- Which bureau format should the PDF parser target first? Default: CIBIL consumer report.
- Retention period for stored reports? Default: delete uploaded PDFs after parsing; keep derived data until the user deletes it.
- Should monthly surplus be asked by default or only on request? Default: optional field.

---

## 16. Disclaimer Copy

> This tool provides educational guidance based on the data you provide. Score impact, rate band, EMI, and savings figures are estimates and are not produced by any credit bureau or lender. Rate bands are illustrative. This is not financial or legal advice. Always verify details with your lender or credit bureau.
