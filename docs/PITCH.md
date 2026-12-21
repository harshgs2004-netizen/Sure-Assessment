# Credit Health Coach — pitch outline

## 1. Problem

People often know their credit score but cannot tell which actions might improve their profile or what a stronger score band could mean for a home loan.

## 2. User

The first user is a first-time home-loan applicant trying to understand readiness. A second is an existing borrower who wants to review a possible repricing opportunity.

## 3. Insight

A score can influence the rate band a lender considers. Showing a transparent EMI and interest comparison gives users a practical way to understand the possible value of improvement, as long as the rate examples are clearly labelled illustrative.

## 4. Walkthrough

- **Rohan:** high card utilisation and recent late payments lead to prioritised paydown and payment consistency steps. The home-loan panel translates an illustrative band change into an estimated EMI and interest comparison.
- **Meera:** a stronger profile and existing loan context expose a possible repricing request. The user reviews and copies a draft; the lender remains responsible for any offer.
- **Sana:** possible closed-balance and duplicate-account errors are shown for review. A dispute draft requires the user to say the item is not recognised and enter evidence first.

## 5. How it works

Typed report data feeds deterministic rules, finance functions, and action ranking. Code computes all scores, amounts, EMI, FOIR, and flags. Gemini can explain findings and draft wording, but its output is validated and cannot set calculations.

## 6. Guardrails

The dashboard labels estimates and illustrative rate bands. PDF upload is consent-based; the source file is discarded after parsing, and stored report details are encrypted. Prompt inputs are masked. Generated text is checked against known facts and number constraints. A person confirms a possible error before a dispute draft is available.

## 7. Trade-offs and cuts

There is no bureau API integration, and rate bands are illustrative rather than lender quotes. Real-report parser accuracy has not been measured. Chat and historical trend charts remain stretch work. Authentication is not included, so the current app is a synthetic interview demo and is not ready for public use with real user reports.

## 8. Success measures and roadmap

The first success measure is whether users can identify their top next action and understand its estimated loan value. Follow-up measures should include report mapping accuracy, time to a useful plan, action completion, and dispute-draft usefulness. Next: validate mapping with safely supplied samples, add authentication and account-level deletion, use a shared rate limiter, then consider bureau integrations and saved report trends.

## 9. Likely questions

**How accurate are the estimates?** EMI uses the standard repayment formula, while the score-to-rate comparisons use clearly labelled illustrative bands. They are not a score prediction or lender quote.

**How would you get real data?** Start with user-provided reports and measure field-level mapping against consented, de-identified examples; add bureau integrations only through authorised partnerships.

**How is privacy handled?** The uploaded PDF is parsed in memory and discarded. Extracted report data is encrypted in MongoDB and can be deleted from the dashboard. Before public use, add authentication and enforce ownership checks.

**Why use rules instead of asking an LLM?** Credit flags and every financial number must be reproducible and testable. AI helps make the results easier to understand and draft communications, but it does not decide the maths.
